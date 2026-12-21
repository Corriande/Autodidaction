import {
  TutorResponseSchema,
  type TutorProvider,
  type TutorRequest,
  type TutorResponse,
  type ConnectionState,
} from '../domain';

import type { ProviderConfig, ProviderSession } from './providers';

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

async function api<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`/api/provider/${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.any([AbortSignal.timeout(310_000), ...(signal ? [signal] : [])]),
    redirect: 'error',
  }).catch((error: unknown) => {
    if (signal?.aborted) throw new Error('Request cancelled. Retry when ready.');
    throw new Error(
      error instanceof Error && error.name === 'TimeoutError'
        ? 'The provider timed out. Allow the model to load, then retry.'
        : 'Cannot reach the local provider service. Open the app from the local server.',
    );
  });
  const result: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const detail =
      result && typeof result === 'object' && 'error' in result && typeof result.error === 'string'
        ? result.error
        : 'The local provider service is unavailable.';
    throw new Error(detail);
  }
  if (!result || typeof result !== 'object')
    throw new Error(
      'The local provider service is unavailable. Run the desktop server to use live models.',
    );
  return result as T;
}
export const getProviderStatus = () => api<ProviderStatus>('status');
export const connectProvider = (mode: ProviderMode, clientId?: string) =>
  api<{ authorizationUrl?: string }>('connect', { mode, clientId });
export const disconnectProvider = () => api<ProviderStatus>('disconnect', {});
export const getProviderModels = async () =>
  (await api<{ models: ProviderModel[] }>('models')).models;

export async function openProviderSession(config: ProviderConfig): Promise<ProviderSession> {
  const session = await api<ProviderSession>('use', config);
  return config.id === 'compatible' ? { ...session, baseUrl: config.baseUrl } : session;
}
export const testProvider = (config: ProviderConfig | { handle: string }) =>
  api<{ ok: true }>('test', config);
export const releaseProvider = (handle: string) => api('release', { handle });

/** Credentials never enter this adapter. It talks only to the same-origin local runtime. */
export class LocalTutorProvider implements TutorProvider {
  constructor(private readonly selection: string | ProviderSession) {}
  async respond(request: TutorRequest, signal?: AbortSignal): Promise<TutorResponse> {
    const target =
      typeof this.selection === 'string'
        ? { model: this.selection }
        : { handle: this.selection.handle };
    return TutorResponseSchema.parse(await api<unknown>('respond', { request, ...target }, signal));
  }
}
