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
    this.session = session;
    this.provider = session ? new LocalTutorProvider(session) : this.mock;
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
  async respond(request: TutorRequest, signal?: AbortSignal): Promise<TutorResponse> {
    if (
      !this.getCapabilities().vision &&
      (request.purpose === 'highlight-description' || request.pageContext.image)
    )
      throw new Error(noVisionMessage);
    this.lastRequest = structuredClone(request);
    const active = AbortSignal.any([this.connection.signal, ...(signal ? [signal] : [])]);
    const perform = async () => {
      active.throwIfAborted();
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
