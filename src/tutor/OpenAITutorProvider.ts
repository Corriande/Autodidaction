import {
  TutorResponseSchema,
  type TutorProvider,
  type TutorRequest,
  type TutorResponse,
  type ConnectionState,
} from '../domain';

export type ProviderMode = 'chatgpt' | 'api-key';
export interface ProviderStatus {
  state: ConnectionState;
  mode: ProviderMode | null;
  accounts: { clientId: string; label: string }[];
  activeClientId?: string;
  apiKeyAvailable: boolean;
  error?: string;
}
export interface ProviderModel {
  id: string;
  label: string;
}

async function api<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api/provider/${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(125_000),
  });
  const result: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const detail =
      result && typeof result === 'object' && 'error' in result && typeof result.error === 'string'
        ? result.error
        : 'The local provider service is unavailable.';
    throw new Error(detail);
  }
  return result as T;
}
export const getProviderStatus = () => api<ProviderStatus>('status');
export const connectProvider = (mode: ProviderMode, clientId?: string) =>
  api<{ authorizationUrl?: string }>('connect', { mode, clientId });
export const disconnectProvider = () => api<ProviderStatus>('disconnect', {});
export const getProviderModels = async () =>
  (await api<{ models: ProviderModel[] }>('models')).models;

/** Credentials never enter this adapter. It talks only to the same-origin local runtime. */
export class OpenAITutorProvider implements TutorProvider {
  constructor(private readonly model: string) {}
  async respond(request: TutorRequest): Promise<TutorResponse> {
    return TutorResponseSchema.parse(await api<unknown>('respond', { request, model: this.model }));
  }
}
