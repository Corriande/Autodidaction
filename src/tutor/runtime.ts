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
  select(session?: ProviderSession) {
    this.selectionVersion++;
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
    return this.session?.capabilities ?? { text: true, vision: true, structuredOutput: true };
  }
  async respond(request: TutorRequest): Promise<TutorResponse> {
    if (
      !this.getCapabilities().vision &&
      (request.purpose === 'highlight-description' || request.pageContext.image)
    )
      throw new Error(noVisionMessage);
    this.lastRequest = structuredClone(request);
    return validateTutorResponse(await this.provider.respond(request));
  }
}
export const tutorRuntime = new TutorRuntime();
