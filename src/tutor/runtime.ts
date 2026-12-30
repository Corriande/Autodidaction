import { traceEvent, operation } from '../workspace/meter';
import { compose } from '../workspace/promptPreferences';
import { selectModules } from '../workspace/promptRegistry';
import type { TutorProvider, TutorRequest, TutorResponse } from '../domain';
import { MockTutorProvider } from './MockTutorProvider';
import { LocalTutorProvider, releaseProvider } from './ProviderClient';
import { validateTutorResponse } from './context';
import { noVisionMessage, type ProviderSession } from './providers';

/** Device session only. No API keys, SDK objects or provider configuration enter learning state. */
class TutorRuntime implements TutorProvider {
  readonly mock = new MockTutorProvider();
  private provider: TutorProvider = this.mock;
  private session?: ProviderSession;
  private listeners = new Set<() => void>();
  selectionVersion = 0;
  lastRequest?: TutorRequest;
  getSession = () => this.session;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  private connection = new AbortController();
  select(session?: ProviderSession) {
    this.selectionVersion++;
    this.connection.abort();
    this.connection = new AbortController();
    const previous = this.session;
    this.lastRequest = undefined;
    this.session = session;
    this.provider = session ? new LocalTutorProvider(session, this.selectionVersion) : this.mock;
    if (previous && previous.handle !== session?.handle)
      void releaseProvider(previous.handle).catch(() => {
        /* Also expires in the local server. */
      });
    for (const listener of this.listeners) listener();
  }
  getCapabilities() {
    return (
      this.session?.capabilities ?? {
        text: true,
        vision: true,
        structuredOutput: true,
        tools: true,
      }
    );
  }
  private queue: Promise<unknown> = Promise.resolve();
  async respond(
    request: TutorRequest,
    signal?: AbortSignal,
    subject?: string,
  ): Promise<TutorResponse> {
    if (
      !this.getCapabilities().vision &&
      (request.purpose === 'highlight-description' || request.pageContext.image)
    )
      throw new Error(noVisionMessage);
    if (!request.guidance)
      request = {
        ...request,
        guidance: compose(selectModules(request, !!this.getCapabilities().tools), subject),
      };
    // The inherited browser test observer is absent from production builds.
    if (import.meta.env?.DEV) this.lastRequest = structuredClone(request);
    const active = AbortSignal.any([this.connection.signal, ...(signal ? [signal] : [])]);
    const perform = async () => {
      active.throwIfAborted();
      if (!this.session && request.guidance)
        traceEvent({
          ...operation(request.guidance.ids, request.guidance.revision, request.requestId),
          action: 'local',
          surface: 'chat',
          route: 'mock',
        });
      return this.provider.respond(request, active);
    };
    const response = this.queue.then(perform, perform);
    this.queue = response.catch(() => {});
    const result = await response;
    if (active.aborted) throw new Error('Tutor request cancelled. Retry when ready.');
    return validateTutorResponse(result);
  }
}
export const tutorRuntime = new TutorRuntime();
