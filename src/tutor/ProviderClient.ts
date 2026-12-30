import { destination, measuredFetch } from '../workspace/meter';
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

async function api<T>(
  path: string,
  body?: unknown,
  signal?: AbortSignal,
  meter?: Parameters<typeof measuredFetch>[0],
): Promise<T> {
  if (path === 'test' && !meter) {
    const c = body as Partial<ProviderConfig>;
    meter = {
      route: c.id ?? 'compatible',
      surface: 'settings',
      feature: 'Connection test',
      model: c.model,
      location: destination(c.baseUrl),
    };
  }
  const response = await measuredFetch(meter, `/api/provider/${path}`, {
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
export const testProvider = (
  config: ProviderConfig | { handle: string },
  active?: ProviderSession,
) =>
  api<{ ok: true }>(
    'test',
    config,
    undefined,
    active
      ? {
          route: active.id,
          surface: 'settings',
          feature: 'Connection test',
          model: active.model,
          location: active.id === 'compatible' ? destination(active.baseUrl) : 'network',
        }
      : undefined,
  );
export const releaseProvider = (handle: string) => api('release', { handle });

/** Credentials never enter this adapter. It talks only to the same-origin local runtime. */
export class LocalTutorProvider implements TutorProvider {
  constructor(
    private readonly selection: string | ProviderSession,
    private readonly epoch?: number,
  ) {}
  async respond(request: TutorRequest, signal?: AbortSignal): Promise<TutorResponse> {
    const target =
      typeof this.selection === 'string'
        ? { model: this.selection }
        : { handle: this.selection.handle };
    const session = typeof this.selection === 'string' ? undefined : this.selection;
    const ids = request.guidance?.ids;
    const surface = ids?.includes('P22')
      ? 'refresh'
      : ids?.includes('P04') || ids?.includes('P05') || ids?.includes('P15')
        ? 'practice'
        : ids?.includes('P13') || ids?.includes('P14') || ids?.includes('P11')
          ? 'sources'
          : 'chat';
    return TutorResponseSchema.parse(
      await api<unknown>('respond', { request, ...target }, signal, {
        route: session?.id ?? 'openai',
        model: session?.model,
        selection: this.epoch,
        location: session?.id === 'compatible' ? destination(session.baseUrl) : 'network',
        surface,
        ids,
        version: request.guidance?.revision,
        activity: request.requestId,
        modality:
          request.pageContext.image ||
          request.selectedHighlights?.some((h) => h.image) ||
          request.reviewContext?.pages.some((p) => p.image) ||
          request.reviewContext?.highlights.some((h) => h.image)
            ? 'image'
            : 'text',
      }),
    );
  }
}
