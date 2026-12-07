import type { TutorProvider, TutorRequest, TutorResponse } from '../domain';
import { MockTutorProvider } from './MockTutorProvider';
import { OpenAITutorProvider } from './OpenAITutorProvider';
import { validateTutorResponse } from './context';
/** Transient provider selection and diagnostics. Never part of learner persistence. */
class TutorRuntime {
  readonly mock = new MockTutorProvider();
  private provider: TutorProvider = this.mock;
  mode: 'mock' | 'live' = 'mock';
  lastRequest?: TutorRequest;
  useMock() {
    this.provider = this.mock;
    this.mode = 'mock';
  }
  useLive(model: string) {
    if (!model) throw new Error('Choose a connected model.');
    this.provider = new OpenAITutorProvider(model);
    this.mode = 'live';
  }
  async respond(request: TutorRequest): Promise<TutorResponse> {
    this.lastRequest = structuredClone(request);
    return validateTutorResponse(await this.provider.respond(request));
  }
}
export const tutorRuntime = new TutorRuntime();
