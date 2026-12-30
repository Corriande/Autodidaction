import { measuredFetch } from '../workspace/meter';
import { z } from 'zod';
import { tutorRuntime } from '../tutor/runtime';
import { SearchArgs, SearchResultSchema, type SearchResult } from './contracts';
import { nativeCapability } from './native';

export type SearchMode = 'off' | 'native' | 'brave';
type Snapshot = { mode: SearchMode; version: number; verified: boolean };
type Session = { handle: string; route: SearchResult['route']; tutorHandle?: string };
const configured = z.strictObject({ handle: z.string().uuid() });
const tested = z.strictObject({ verified: z.literal(true) });
const cancelled = 'Search cancelled. Check your settings before trying again.';
function failure(status: number) {
  switch (status) {
    case 400:
      return 'Search settings or query rejected. Check your selection and use a short public topic.';
    case 401:
    case 403:
      return 'Search authorization denied. Check your credentials and plan.';
    case 409:
      return cancelled;
    case 410:
    case 404:
      return 'Search session unavailable. Apply search settings again.';
    case 429:
      return 'Search quota or rate limit reached. Check your plan or try later.';
    case 408:
    case 504:
      return 'Search timed out. Try again later.';
    case 502:
      return 'The search provider was unreachable or returned an invalid response.';
    default:
      return 'Search service unavailable. Check the local server and try again.';
  }
}

// Only fixed, same-origin actions. Error bodies can include secrets and must never reach chat.
async function post(
  action: 'test' | 'use' | 'run' | 'release',
  body: object,
  signal?: AbortSignal,
): Promise<unknown> {
  const timeout = AbortSignal.timeout(25_000);
  const abort = signal ? AbortSignal.any([signal, timeout]) : timeout;
  const response = await measuredFetch(
    action === 'test' || action === 'run'
      ? {
          route: 'search',
          location: 'network',
          surface: 'chat',
          feature: action === 'test' ? 'Search test' : 'Authorized search',
        }
      : undefined,
    '/api/provider/search/' + action,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      redirect: 'error',
      cache: 'no-store',
      signal: abort,
    },
  ).catch(() => {
    throw new Error(signal?.aborted ? cancelled : timeout.aborted ? failure(504) : failure(503));
  });
  if (!response.ok) throw new Error(failure(response.status));
  const result: unknown = await response.json().catch(() => undefined);
  if (abort.aborted) throw new Error(signal?.aborted ? cancelled : failure(504));
  return result;
}

export function selectionIssue(mode: SearchMode) {
  if (mode === 'off') return;
  const tutor = tutorRuntime.getSession();
  if (mode === 'native') {
    const capability = nativeCapability(tutor?.id ?? 'mock', tutor?.model ?? '');
    if (capability === 'unknown')
      return 'Native search support is unknown for this model. Choose a documented model or independent search.';
    if (capability === 'unsupported')
      return 'Native search is unsupported on this tutor connection. You can configure independent search separately.';
  }
  if (!tutorRuntime.getCapabilities().tools)
    return 'The selected tutor cannot use search tools. Choose a tool-capable connection.';
}

function settings(mode: SearchMode, apiKey: string) {
  const issue = selectionIssue(mode);
  if (issue) throw Error(issue);
  if (mode === 'native') return { mode, tutorHandle: tutorRuntime.getSession()!.handle };
  if (mode !== 'brave' || !/^\S{1,4096}$/.test(apiKey) || /[^!-~]/.test(apiKey))
    throw Error('Enter a valid Brave API key without spaces.');
  return { mode, apiKey };
}

class SearchClient {
  private listeners = new Set<() => void>();
  private active: Snapshot = { mode: 'off', version: 0, verified: false };
  private session?: Session;
  private generation = new AbortController();
  private running?: AbortSignal;
  private attached = false;
  // Register lazily so importing domain and tool schemas does not initialize a tutor.
  private attach() {
    if (this.attached) return;
    this.attached = true;
    tutorRuntime.subscribe(() => {
      const { mode, verified } = this.active;
      if (mode === 'native') this.release();
      this.replace(mode, mode === 'brave' && verified);
    });
  }
  private replace(mode: SearchMode, verified: boolean) {
    this.generation.abort();
    this.generation = new AbortController();
    this.running = undefined;
    this.active = { mode, version: this.active.version + 1, verified };
    for (const listener of this.listeners) listener();
  }
  private release() {
    if (this.session)
      void post('release', { handle: this.session.handle }).catch(() => {
        /* Server expiry remains in effect. */
      });
    this.session = undefined;
  }
  getSnapshot = () => this.active;
  subscribe = (listener: () => void) => {
    this.attach();
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  unavailable() {
    const { mode } = this.active;
    if (mode === 'off') return 'Web search is off. Choose a search mode in Models.';
    const issue = selectionIssue(mode);
    if (issue) return issue;
    if (mode === 'native' && this.session?.tutorHandle !== tutorRuntime.getSession()?.handle)
      return 'Tutor connection changed. Apply native search again for this session.';
    if (!this.session) return 'Apply search settings in Models first.';
  }
  async test(mode: SearchMode, apiKey: string, signal: AbortSignal) {
    this.attach();
    const active = AbortSignal.any([this.generation.signal, signal]);
    const result = await post('test', settings(mode, apiKey), active);
    if (active.aborted) throw Error(cancelled);
    if (!tested.safeParse(result).success) throw Error('Search support could not be verified.');
  }
  async apply(mode: SearchMode, apiKey: string, verified: boolean) {
    this.attach();
    const body = mode === 'off' ? undefined : settings(mode, apiKey);
    this.release();
    this.replace('off', false);
    if (!body) return;
    const signal = this.generation.signal;
    const route = mode === 'brave' ? 'brave' : tutorRuntime.getSession()?.id;
    if (route !== 'openai' && route !== 'claude' && route !== 'brave')
      throw Error('Native search unavailable for this tutor.');
    const result = configured.safeParse(await post('use', body, signal));
    if (!result.success) throw Error('The local search service returned an invalid session.');
    if (signal.aborted) throw Error(cancelled);
    this.session = { handle: result.data.handle, route, tutorHandle: body.tutorHandle };
    this.replace(mode, verified);
  }
  async run(query: string, maxResults: number, signal: AbortSignal): Promise<SearchResult> {
    const issue = this.unavailable();
    const session = this.session;
    if (issue || !session) throw Error(issue ?? 'Configure search first.');
    if (this.running)
      throw Error('A search is already running. Wait or cancel it before trying again.');
    const args = SearchArgs.safeParse({ query, maxResults });
    if (!args.success) throw Error('Use a short public topic and request one to five results.');
    const active = (this.running = AbortSignal.any([signal, this.generation.signal]));
    try {
      if (active.aborted) throw Error(cancelled);
      const result = SearchResultSchema.safeParse(
        await post('run', { handle: session.handle, ...args.data }, active),
      );
      if (active.aborted || this.session !== session) throw Error(cancelled);
      if (
        !result.success ||
        result.data.route !== session.route ||
        result.data.sources.length > maxResults
      )
        throw Error('Invalid search evidence. No sources were accepted.');
      return result.data;
    } finally {
      if (this.running === active) this.running = undefined;
    }
  }
}
export const webSearch = new SearchClient();
