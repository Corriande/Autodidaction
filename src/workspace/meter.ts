import { z } from 'zod';

export type PromptId =
  `P${`0${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9}` | `1${0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9}` | `2${0 | 1 | 2 | 3 | 4}`}`;
const moduleId = z.string().regex(/^P(0[1-9]|1[0-9]|2[0-4])$/);
const reduced = z.object({
  activity: z.string().uuid().optional(),
  operation: z.string().uuid().optional(),
  dispatch: z.string().uuid().optional(),
  action: z.enum([
    'lookup',
    'proposal',
    'refusal',
    'approval',
    'write',
    'invalidation',
    'local',
    'retry',
    'dispatch',
    'tool',
    'cancel',
    'failure',
    'response',
  ]),
  surface: z.enum(['home', 'chat', 'sources', 'knowledge', 'refresh', 'settings', 'practice']),
  eligible: z.int().nonnegative().optional(),
  excluded: z.int().nonnegative().optional(),
  reason: z.enum(['scope', 'stale', 'missing', 'budget', 'consent']).optional(),
  ids: z.array(moduleId).max(24).optional(),
  version: z
    .string()
    .regex(/^[0-9a-f.-]{1,40}$/)
    .optional(),
  route: z
    .enum([
      'chatgpt',
      'openai',
      'claude',
      'gemini',
      'compatible',
      'mock',
      'nlp',
      'ocr',
      'vision',
      'search',
    ])
    .optional(),
  inputTokens: z.int().nonnegative().optional(),
  outputTokens: z.int().nonnegative().optional(),
});
export type TraceEvent = z.input<typeof reduced>;
type RecordEvent = z.output<typeof reduced> & { order: number; time: number; trace: string };
let enabled = false,
  serial = 0,
  trace = '',
  events: RecordEvent[] = [];
let revision = 0;
const listeners = new Set<() => void>();
function emit() {
  revision++;
  for (const f of listeners) f();
}
export const watchMeter = (f: () => void) => {
  listeners.add(f);
  return () => {
    listeners.delete(f);
  };
};
export const meterRevision = () => revision;
export function enableTrace(value: boolean) {
  enabled = value;
  if (value) trace = crypto.randomUUID();
  emit();
}
export const tracing = () => enabled;
export const getTrace = () => structuredClone(events);
export function clearTrace() {
  events = [];
  emit();
}
export function traceEvent(input: TraceEvent) {
  if (!enabled) return;
  const parsed = reduced.safeParse(input);
  if (!parsed.success) return;
  events = [...events.slice(-399), { ...parsed.data, time: Date.now(), order: ++serial, trace }];
  emit();
}
export function operation(
  ids: PromptId[],
  version: string,
  activity = crypto.randomUUID() as string,
) {
  return { ids: [...ids], version, activity, operation: crypto.randomUUID() };
}

const passSchema = z.object({
  at: z.int().nonnegative(),
  tools: z.int().min(0).max(6),
  refused: z.int().min(0).max(6),
  input: z.int().nonnegative().optional(),
  output: z.int().nonnegative().optional(),
  cached: z.int().nonnegative().optional(),
});
type Pass = z.infer<typeof passSchema>;
type MeterSource = {
  route: NonNullable<TraceEvent['route']>;
  surface: TraceEvent['surface'];
  ids?: PromptId[];
  version?: string;
  activity?: string;
  selection?: number;
  model?: string;
  modality?: 'text' | 'image';
  feature?: string;
  location?: 'device' | 'network' | 'unknown';
};
type Status = 'complete' | 'error' | 'cancelled';
type Usage = Pick<
  MeterSource,
  'route' | 'surface' | 'model' | 'modality' | 'selection' | 'location'
> & {
  feature: string;
  started: number;
  elapsed: number;
  status: Status;
  dispatches: number;
  tools: number;
  refused: number;
  measured: number;
  input: number;
  output: number;
  cached: number;
  confirmed: boolean;
};
const usage: Usage[] = [];
export const snapshotUsage = () => structuredClone(usage);
export const resetUsage = () => {
  usage.length = 0;
  emit();
};
export function recordUsage(
  source: MeterSource,
  passes: Pass[],
  status: Status,
  elapsed: number,
  confirmed = true,
) {
  const {
    route,
    surface,
    ids = [],
    version = '1.1',
    selection,
    model,
    location,
    modality = 'text',
  } = source;
  const measured = passes.filter((p) => p.input !== undefined && p.output !== undefined);
  const feature = source.feature ?? (ids.join(' + ') || route);
  const totals: Usage = {
    route,
    surface,
    selection,
    model,
    modality,
    location,
    feature,
    started: Date.now() - elapsed,
    elapsed,
    status,
    confirmed,
    dispatches: passes.length,
    measured: measured.length,
    tools: passes.reduce((n, p) => n + p.tools, 0),
    refused: passes.reduce((n, p) => n + p.refused, 0),
    input: measured.reduce((n, p) => n + p.input!, 0),
    output: measured.reduce((n, p) => n + p.output!, 0),
    cached: measured.reduce((n, p) => n + (p.cached ?? 0), 0),
  };
  usage.push(totals);
  if (usage.length > 200) usage.shift();
  const task = { ...operation(ids, version, source.activity), surface, route };
  for (const pass of passes) {
    const attempt = { ...task, dispatch: crypto.randomUUID() };
    traceEvent({
      ...attempt,
      action: 'dispatch',
      inputTokens: pass.input,
      outputTokens: pass.output,
    });
    for (let i = 0; i < pass.tools; i++)
      traceEvent({ ...attempt, action: i < pass.refused ? 'refusal' : 'tool' });
  }
  traceEvent({
    ...task,
    action: status === 'cancelled' ? 'cancel' : status === 'error' ? 'failure' : 'response',
  });
  emit();
}
// No request body or upstream diagnostic is copied here. For a broken browser
// connection, upstream work may have been spent before the count arrived.
export async function measuredFetch(
  source: MeterSource | undefined,
  url: string,
  options: RequestInit,
) {
  if (!source) return fetch(url, options);
  const start = Date.now();
  let rows: Pass[] | undefined;
  const direct = source.route === 'nlp';
  if (direct) rows = [{ at: start, tools: 0, refused: 0 }];
  try {
    const response = await fetch(url, options);
    const summary = direct ? null : response.headers.get('X-Autodidaction-Meter');
    if (summary) {
      try {
        rows = z.array(passSchema).max(4).parse(JSON.parse(summary));
      } catch {
        /* no verified meter */
      }
    }
    recordUsage(source, rows ?? [], response.ok ? 'complete' : 'error', Date.now() - start, !!rows);
    return response;
  } catch (error) {
    recordUsage(
      source,
      rows ?? [],
      options.signal?.aborted ? 'cancelled' : 'error',
      Date.now() - start,
      !!rows,
    );
    throw error;
  }
}
export const destination = (base?: string) => {
  if (!base) return 'unknown' as const;
  try {
    return ['localhost', '127.0.0.1', '[::1]'].includes(new URL(base).hostname)
      ? ('device' as const)
      : ('network' as const);
  } catch {
    return 'unknown' as const;
  }
};
export function summarizeUsage(rows: Usage[]) {
  const sum = (key: 'input' | 'output' | 'cached' | 'dispatches' | 'measured' | 'tools') =>
    rows.reduce((n, r) => n + r[key], 0);
  return {
    dispatches: sum('dispatches'),
    unconfirmed: rows.filter((r) => !r.confirmed).length,
    input: sum('input'),
    output: sum('output'),
    cached: sum('cached'),
    measured: sum('measured'),
    tools: sum('tools'),
  };
}

export function allowanceText(
  active?: import('../tutor/providers').ProviderSession,
  now = Date.now(),
) {
  const allowance = active?.allowance;
  if (
    !allowance ||
    !Number.isSafeInteger(allowance.remaining) ||
    allowance.remaining < 0 ||
    !Number.isSafeInteger(allowance.observedAt) ||
    !Number.isSafeInteger(allowance.resetsAt) ||
    allowance.resetsAt <= now ||
    allowance.observedAt > now ||
    now - allowance.observedAt > 300000 ||
    !allowance.scope?.trim() ||
    !['requests', 'tokens'].includes(allowance.unit)
  )
    return 'Account allowance and reset time unavailable.';
  return (
    allowance.scope +
    ' · ' +
    allowance.remaining +
    ' ' +
    allowance.unit +
    ' remaining, observed ' +
    new Date(allowance.observedAt).toLocaleString() +
    ', reset ' +
    new Date(allowance.resetsAt).toLocaleString() +
    '.'
  );
}
