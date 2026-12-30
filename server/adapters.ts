import { beginDispatch } from './usage';
import { nativeCapability } from '../src/search/native';
import type { SearchResult } from '../src/search/contracts';
import { retrieve } from './search';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { type ToolStep } from '../src/tutor/tools';
import {
  claudeStep,
  compatibleStep,
  geminiStep,
  responsesStep,
  readBoundedText,
} from './toolTransport';
import type { TutorProvider, TutorRequest } from '../src/domain';
import { noVisionMessage, type ProviderCapabilities } from '../src/tutor/providers';
import {
  runTutorLoop,
  buildOpenAIInput,
  policyFor,
  parseTutorOutput,
  ProviderError,
  readResponseStream,
  tutorContent,
  type ProviderService,
} from './provider';

const options = {
  model: z.string().trim().min(1).max(200),
  vision: z.boolean(),
  tools: z.boolean().optional(),
};
const key = z
  .string()
  .trim()
  .min(1)
  .max(4096)
  .regex(/^[!-~]+$/);
const configSchema = z.discriminatedUnion('id', [
  z.strictObject({ ...options, id: z.literal('chatgpt'), clientId: z.string().min(1).max(300) }),
  z.strictObject({
    ...options,
    id: z.literal('openai'),
    apiKey: key.optional(),
    useEnvironmentKey: z.literal(true).optional(),
  }),
  z.strictObject({ ...options, id: z.literal('claude'), apiKey: key }),
  z.strictObject({ ...options, id: z.literal('gemini'), apiKey: key }),
  z.strictObject({
    ...options,
    id: z.literal('compatible'),
    apiKey: key.optional(),
    baseUrl: z.string().trim().min(1).max(2048),
  }),
]);
type Config = z.infer<typeof configSchema>;

export function compatibleUrl(base: string) {
  const url = URL.parse(base);
  const localHost =
    url &&
    (['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
      /^(?:10\.\d+|192\.168|172\.(?:1[6-9]|2\d|3[01]))\.\d+\.\d+$/.test(url.hostname));
  if (
    !url ||
    url.username ||
    url.password ||
    /[?#\\]/.test(base) ||
    !(url.protocol === 'https:' || (url.protocol === 'http:' && localHost))
  ) {
    throw new ProviderError(
      'Enter an HTTPS base URL or an HTTP localhost/private LAN IP URL, without credentials, query or fragment.',
    );
  }
  url.pathname = url.pathname.replace(/\/+$/, '') + '/chat/completions';
  return url.href;
}

// Never return upstream response bodies, headers, URLs or SDK error messages to the UI.
function providerFailure(status: number, diagnostic: string, hasImages: boolean) {
  if (status === 401 || /invalid_api_key|api_key_invalid|api key not valid/i.test(diagnostic))
    return new ProviderError('The API key was rejected. Check the key for this provider.', 401);
  if (
    status === 402 ||
    /billing|insufficient_quota|credit balance|quota exceeded/i.test(diagnostic)
  )
    return new ProviderError(
      'The provider reports a quota or billing problem. Check your account.',
      402,
    );
  if (status === 403)
    return new ProviderError('Access denied. Check the API key and model permissions.', 403);
  if (status === 429)
    return new ProviderError('Provider rate limit reached. Wait before retrying.', 429);
  if (status === 404 || /model_not_found|model .*not found/i.test(diagnostic))
    return new ProviderError(
      'Model or endpoint not found. Check the model name and base URL.',
      404,
    );
  if (status === 408 || status === 504) return timeoutError();
  if (hasImages && [400, 415, 422].includes(status))
    return new ProviderError(
      'The model rejected image input. Try text only or select a vision model.',
      400,
    );
  if (status >= 500)
    return new ProviderError('The model server is unavailable. Try again later.', 502);
  return new ProviderError(
    'The endpoint rejected the request. Check the API format, model and context size.',
    400,
  );
}
const timeoutError = () =>
  new ProviderError('The model timed out. Allow it to load, then retry.', 504);
const invalid = () =>
  new ProviderError(
    'Invalid or incomplete model response. Check the selected endpoint and model.',
    502,
  );
function imageParts(url: string) {
  const [mime, data] = url.slice(5).split(';base64,');
  return { mime, data };
}
interface Dependencies {
  subscription: Pick<ProviderService, 'respond'>;
  environmentKey?: string;
  http?: typeof fetch;
  timeoutMs?: number;
}
export interface ConfiguredTutor extends TutorProvider {
  nativeSearch?: (query: string, maxResults: number, signal: AbortSignal) => Promise<SearchResult>;
  respond(request: TutorRequest, signal?: AbortSignal): ReturnType<TutorProvider['respond']>;
  id: Config['id'];
  model: string;
  capabilities: ProviderCapabilities;
}

export function createAdapter(input: unknown, deps: Dependencies): ConfiguredTutor {
  const parsed = configSchema.safeParse(input);
  if (!parsed.success)
    throw new ProviderError('Check the model, provider, API key and endpoint settings.');
  const config = parsed.data;
  const { id, model, vision } = config;
  const capabilities = {
    text: true,
    vision,
    structuredOutput: id === 'gemini' || id === 'openai',
    tools: config.tools === true,
  };
  const endpoint = id === 'compatible' ? compatibleUrl(config.baseUrl) : '';
  const apiKey =
    id === 'chatgpt'
      ? undefined
      : id === 'openai' && config.useEnvironmentKey
        ? deps.environmentKey
        : config.apiKey;
  if (id !== 'compatible' && id !== 'chatgpt' && !apiKey)
    throw new ProviderError('Enter an API key for this provider.');
  const timeout = deps.timeoutMs ?? (id === 'compatible' ? 300_000 : 120_000);

  async function respond(request: TutorRequest, outerSignal?: AbortSignal) {
    if (!vision && (request.purpose === 'highlight-description' || request.pageContext.image))
      throw new ProviderError(noVisionMessage);
    if (id === 'chatgpt') {
      const args = [request, model, config.clientId, vision] as const;
      return capabilities.tools || outerSignal
        ? deps.subscription.respond(...args, capabilities.tools, outerSignal)
        : deps.subscription.respond(...args);
    }
    const { text, images } = tutorContent(request, vision);

    const post = async (
      url: string,
      headers: Record<string, string>,
      body: unknown,
      signal: AbortSignal,
    ) => {
      beginDispatch();
      const res = await (deps.http ?? fetch)(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(body),
        signal,
        redirect: 'manual',
      });
      if (res.status >= 300 && res.status < 400)
        throw new ProviderError('Redirect refused. Enter the final API base URL.');
      if (!res.ok)
        throw providerFailure(
          res.status,
          await readBoundedText(res, 64_000).catch(() => ''),
          !!images.length,
        );
      return res;
    };
    try {
      let step: ToolStep;
      switch (id) {
        case 'openai': {
          step = responsesStep(
            buildOpenAIInput(request, model, vision),
            false,
            async (body, signal, observe) =>
              readResponseStream(
                await post(
                  'https://api.openai.com/v1/responses',
                  { Authorization: 'Bearer ' + apiKey },
                  { ...body, text: { format: { type: 'json_object' } } },
                  signal,
                ),
                observe,
              ),
          );
          break;
        }
        case 'claude': {
          const content = [
            { type: 'text', text },
            ...images.map((url) => {
              const { mime, data } = imageParts(url);
              return { type: 'image', source: { type: 'base64', media_type: mime, data } };
            }),
          ];
          step = claudeStep([{ role: 'user', content }], (body, signal) =>
            post(
              'https://api.anthropic.com/v1/messages',
              { 'x-api-key': apiKey!, 'anthropic-version': '2026-10-21' },
              { model, max_tokens: 4096, system: policyFor(request), ...body },
              signal,
            ),
          );
          break;
        }
        case 'gemini': {
          const client = new GoogleGenAI({
            apiKey,
            enterprise: false,
            httpOptions: { baseUrl: 'https://generativelanguage.googleapis.com', timeout },
          });
          step = geminiStep(
            client,
            model,
            policyFor(request),
            [
              { type: 'text', text },
              ...images.map((url) => {
                const { mime, data } = imageParts(url);
                return { type: 'image' as const, mime_type: mime, data };
              }),
            ],
            timeout,
          );
          break;
        }
        case 'compatible': {
          const content = images.length
            ? [
                { type: 'text', text },
                ...images.map((url) => ({ type: 'image_url', image_url: { url } })),
              ]
            : text;
          step = compatibleStep(
            [
              { role: 'system', content: policyFor(request) },
              { role: 'user', content },
            ],
            (body, signal) =>
              post(
                endpoint,
                apiKey ? { Authorization: 'Bearer ' + apiKey } : {},
                { model, ...body },
                signal,
              ),
          );
          break;
        }
      }
      const {
        text: answer,
        previews,
        mapping,
        parts,
      } = await runTutorLoop(request, step, {
        enabled: capabilities.tools,
        signal: outerSignal,
        timeoutMs: timeout,
      });
      return parseTutorOutput(answer, {
        secret: apiKey,
        previews,
        mapping,
        parts,
        allowProse: !capabilities.structuredOutput,
      });
    } catch (error) {
      if (error instanceof ProviderError) throw error;
      if (outerSignal?.aborted) throw new ProviderError('Tutor request cancelled.', 409);
      if (error instanceof Error && /Timeout|Abort/.test(error.name)) throw timeoutError();
      if (error instanceof SyntaxError || error instanceof z.ZodError) throw invalid();
      if (error instanceof Error && 'status' in error && typeof error.status === 'number')
        throw providerFailure(error.status, error.message, !!images.length);
      throw new ProviderError(
        'Cannot reach the provider. Check the server, base URL and network connection.',
        502,
      );
    }
  }
  const nativeSearch =
    apiKey &&
    capabilities.tools &&
    (id === 'openai' || id === 'claude') &&
    nativeCapability(id, model) === 'documented'
      ? (query: string, maxResults: number, signal: AbortSignal) =>
          retrieve({ route: id, apiKey, model, query, maxResults }, signal, deps.http)
      : undefined;
  return { id, model, capabilities, respond, nativeSearch };
}

export async function testConnection(provider: TutorProvider) {
  // No active textbook, history, images or other learner records enter a probe.
  await provider.respond({
    purpose: 'chat',
    userMessage: 'Connection test. Reply with Ready as the message and no proposals.',
    pageContext: { pageNumber: 1, text: 'Connection test.' },
    sourceContext: { title: 'Connection test', neighborhood: [], indexEntries: [] },
    learnerContext: { preferences: [], notes: [], reviews: [] },
    recentChat: [],
  });
  return { ok: true };
}
