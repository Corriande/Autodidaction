import { beginDispatch, toolOutcome } from './usage';
import { RetrievalSchema } from '../src/search/contracts';
import { FeedbackSchema, type Part } from '../src/interactive/contracts';
import { withParts } from '../src/interactive/presentation';
import { SectionContextSchema } from '../src/reading/contracts';
import { fixedRules, guidanceSchema } from '../src/workspace/promptRegistry';
import { INSTRUCTIONS } from '../src/tutor/policy';
export { INSTRUCTIONS };
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { mkdir, readFile, writeFile, rename, chmod } from 'node:fs/promises';
import { join } from 'node:path';
import { createRemoteJWKSet, customFetch, jwtVerify } from 'jose';
import { z } from 'zod';
import { runToolLoop, type ToolStep, type ToolLoopOptions } from '../src/tutor/tools';
import { responsesStep, type ResponseEvent } from './toolTransport';
import {
  ChatMessageSchema,
  HighlightSchema,
  IndexEntrySchema,
  LearnerPreferenceSchema,
  LearningNoteSchema,
  PageContextSchema,
  ReviewItemSchema,
  SubjectContextSchema,
  TOCNodeSchema,
  TutorResponseSchema,
  TutorStateProposalSchema,
  type TutorRequest,
  type TutorResponse,
} from '../src/domain';
import type { ProviderMode, ProviderModel, ProviderStatus } from '../src/tutor/ProviderClient';

const AUTH = 'https://auth.openai.com';
const TOKEN_URL = `${AUTH}/api/accounts/oauth/token`;
const RESOURCE = 'https://api.openai.com/v1';
const SCOPES = 'openid profile email offline_access resource.invoke chatgpt.tokens.use.direct';
const imageSchema = z
  .string()
  .max(12_000_000)
  .regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/);
const pageSchema = PageContextSchema.extend({
  text: z.string().max(100_000).optional(),
  image: imageSchema.optional(),
  selectedText: z.string().max(20_000).optional(),
}).strict();
const selectedSchema = z
  .object({
    highlight: HighlightSchema,
    image: imageSchema.or(z.literal('')).default(''),
  })
  .strict();
export const TransportRequestSchema = z
  .object({
    guidance: guidanceSchema.optional(),
    subjectContext: SubjectContextSchema.optional(),
    bookId: z.string().uuid().optional(),
    requestId: z.string().uuid().optional(),
    pageCount: z.number().int().positive().optional(),
    retrieval: RetrievalSchema.optional(),
    interaction: FeedbackSchema.optional(),
    practiceContext: z
      .array(
        z.strictObject({
          id: z.string().uuid(),
          page: z.number().int().positive(),
          number: z.string().max(200),
          question: z.string().max(2000),
          attempts: z.number().int().nonnegative(),
          completed: z.boolean(),
        }),
      )
      .max(4)
      .optional(),
    dueReviewIds: z.array(z.string().uuid()).max(6).optional(),
    allowSuggestions: z.boolean().optional(),
    sectionContext: SectionContextSchema.optional(),
    userMessage: z.string().trim().min(1).max(20_000),
    pageContext: pageSchema,
    sourceContext: z
      .object({
        title: z.string().max(1000),
        section: TOCNodeSchema.optional(),
        neighborhood: z.array(TOCNodeSchema).max(10),
        indexEntries: z.array(IndexEntrySchema).max(20),
      })
      .strict(),
    learnerContext: z
      .object({
        preferences: z.array(LearnerPreferenceSchema).max(50),
        notes: z.array(LearningNoteSchema).max(20),
        reviews: z.array(ReviewItemSchema).max(20),
      })
      .strict(),
    recentChat: z.array(ChatMessageSchema).max(30),
    selectedHighlights: z.array(selectedSchema).max(5).optional(),
    purpose: z
      .enum([
        'chat',
        'subject',
        'note',
        'review-proposal',
        'review-practice',
        'review-reassessment',
        'highlight-description',
        'section-map',
      ])
      .optional(),
    reviewContext: z
      .object({
        reviewId: z.string().uuid(),
        pages: z.array(pageSchema).max(10),
        highlights: z.array(selectedSchema).max(5),
        notes: z.array(LearningNoteSchema).max(20),
        chat: z.array(ChatMessageSchema).max(30),
      })
      .strict()
      .optional(),
  })
  .strict();

const credentialsSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string().optional(),
  idToken: z.string(),
  expiresAt: z.number(),
  scopes: z.array(z.string()),
});
const accountSchema = z.object({
  clientId: z.string().min(1),
  subject: z.string().optional(),
  email: z.string().optional(),
  credentials: credentialsSchema.optional(),
});
const storeSchema = z.object({
  hostId: z.string().startsWith('urn:uuid:'),
  accounts: z.array(accountSchema),
  activeClientId: z.string().optional(),
  mode: z.enum(['chatgpt', 'api-key']).nullable(),
});
type CredentialStore = z.infer<typeof storeSchema>;
interface Pending {
  state: string;
  nonce: string;
  verifier: string;
  clientId?: string;
  redirectUri: string;
  expiresAt: number;
  epoch: number;
}
export interface ProviderServiceOptions {
  storageDir: string;
  fetch?: typeof fetch;
  now?: () => number;
  apiKey?: string;
  apiModel?: string;
}
export class ProviderError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}
const random = () => randomBytes(32).toString('base64url');
const tokenSchema = z.object({
  access_token: z.string().min(1),
  id_token: z.string().min(1),
  refresh_token: z.string().optional(),
  expires_in: z.number().positive(),
  scope: z.string(),
  token_type: z.string().optional(),
});
const refreshSchema = tokenSchema
  .omit({ id_token: true })
  .extend({ id_token: z.string().optional() });

/** A localhost-only credential owner. It cannot read or mutate the learner's IndexedDB/bundle. */
export class ProviderService {
  private store: CredentialStore = { hostId: `urn:uuid:${randomUUID()}`, accounts: [], mode: null };
  private ready: Promise<void>;
  private writes = Promise.resolve();
  private pending = new Map<string, Pending>();
  private epoch = 0;
  private refreshing = new Map<string, Promise<string>>();
  private error: string | undefined;
  private readonly http: typeof fetch;
  private readonly now: () => number;
  private readonly jwks: ReturnType<typeof createRemoteJWKSet>;
  constructor(private readonly options: ProviderServiceOptions) {
    this.http = options.fetch ?? fetch;
    this.now = options.now ?? Date.now;
    this.jwks = createRemoteJWKSet(new URL(`${AUTH}/.well-known/jwks.json`), {
      [customFetch]: this.http,
    });
    this.ready = this.load();
  }
  private async load() {
    try {
      this.store = storeSchema.parse(
        JSON.parse(await readFile(join(this.options.storageDir, 'credentials.json'), 'utf8')),
      );
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        this.error = 'Local provider credentials could not be read. Reconnect the provider.';
      }
    }
  }
  private async save() {
    const content = JSON.stringify(this.store);
    this.writes = this.writes
      .catch(() => undefined)
      .then(async () => {
        await mkdir(this.options.storageDir, { recursive: true, mode: 0o700 });
        await chmod(this.options.storageDir, 0o700);
        const target = join(this.options.storageDir, 'credentials.json');
        const temporary = `${target}.${random()}.tmp`;
        await writeFile(temporary, content, { mode: 0o600, flag: 'wx' });
        await rename(temporary, target);
        await chmod(target, 0o600);
      });
    await this.writes;
  }
  private prunePending() {
    for (const [key, value] of this.pending)
      if (value.expiresAt <= this.now()) this.pending.delete(key);
  }
  async status(): Promise<ProviderStatus> {
    await this.ready;
    this.prunePending();
    const account = this.store.accounts.find((a) => a.clientId === this.store.activeClientId);
    const connected =
      this.store.mode === 'api-key'
        ? Boolean(this.options.apiKey)
        : this.store.mode === 'chatgpt' &&
          Boolean(account?.credentials?.scopes.includes('chatgpt.tokens.use.direct'));
    return {
      state: this.pending.size
        ? 'connecting'
        : this.error
          ? 'error'
          : connected
            ? 'connected'
            : 'not-connected',
      mode: this.store.mode,
      accounts: this.store.accounts.map((a) => ({
        clientId: a.clientId,
        label: `${a.email ?? 'ChatGPT account'} · ${a.clientId.slice(-6)}`,
      })),
      ...(this.store.activeClientId ? { activeClientId: this.store.activeClientId } : {}),
      apiKeyAvailable: Boolean(this.options.apiKey),
      ...(this.error ? { error: this.error } : {}),
    };
  }
  async connect(
    mode: ProviderMode,
    origin: string,
    clientId?: string,
  ): Promise<{ authorizationUrl?: string }> {
    await this.ready;
    this.error = undefined;
    this.prunePending();
    if (mode === 'api-key') {
      if (!this.options.apiKey)
        throw new ProviderError(
          'No server API key is configured. Use Continue with ChatGPT or configure OPENAI_API_KEY locally.',
          503,
        );
      this.epoch++;
      this.pending.clear();
      this.store.mode = 'api-key';
      await this.save();
      return {};
    }
    if (new URL(origin).hostname !== '127.0.0.1')
      throw new ProviderError('ChatGPT sign-in requires opening this app on 127.0.0.1.');
    const account = clientId ? this.store.accounts.find((a) => a.clientId === clientId) : undefined;
    if (clientId && !account) throw new ProviderError('Unknown ChatGPT account registration.');
    if (this.pending.size >= 5)
      throw new ProviderError('A sign-in is already pending. Finish it or disconnect first.');
    const pending: Pending = {
      state: random(),
      nonce: random(),
      verifier: random(),
      clientId,
      redirectUri: `${origin}/api/provider/callback`,
      expiresAt: this.now() + 600_000,
      epoch: this.epoch,
    };
    this.pending.set(pending.state, pending);
    await this.save();
    const query = new URLSearchParams({
      client_id: clientId ?? 'dynamic_agent_client',
      ext_agent_host_id: this.store.hostId,
      response_type: 'code',
      redirect_uri: pending.redirectUri,
      scope: SCOPES,
      resource: RESOURCE,
      state: pending.state,
      nonce: pending.nonce,
      code_challenge_method: 'S256',
      code_challenge: createHash('sha256').update(pending.verifier).digest('base64url'),
    });
    if (!clientId) query.set('agent_name_hint', 'AutoDidaction');
    // Omit the optional ID-token hint: keep retained identity tokens inside the runtime.
    return { authorizationUrl: `${AUTH}/api/accounts/authorize?${query}` };
  }
  async callback(query: URLSearchParams): Promise<void> {
    await this.ready;
    const state = query.get('state') ?? '',
      pending = this.pending.get(state);
    this.pending.delete(state);
    if (!pending || pending.expiresAt <= this.now() || pending.epoch !== this.epoch) {
      this.error = 'Sign-in expired or state did not match. Start a new sign-in.';
      throw new ProviderError(this.error);
    }
    let committedEpoch: number | undefined;
    try {
      if (query.has('error'))
        throw new ProviderError('ChatGPT sign-in was declined. Your learning state is unchanged.');
      const clientId = query.get('client_id') ?? pending.clientId;
      if (
        !clientId ||
        clientId === 'dynamic_agent_client' ||
        (pending.clientId && clientId !== pending.clientId)
      )
        throw new ProviderError('ChatGPT registration did not return the expected client.');
      const code = query.get('code');
      if (!code) throw new ProviderError('ChatGPT sign-in did not return an authorization code.');
      let account = this.store.accounts.find((a) => a.clientId === clientId);
      if (!account) {
        account = { clientId };
        this.store.accounts.push(account);
        await this.save();
      }
      const response = await this.http(TOKEN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          client_id: clientId,
          code,
          code_verifier: pending.verifier,
          redirect_uri: pending.redirectUri,
          resource: RESOURCE,
        }),
        signal: AbortSignal.timeout(20_000),
      });
      if (!response.ok)
        throw new ProviderError(
          `ChatGPT token exchange failed (${response.status}). Start sign-in again.`,
          502,
        );
      const tokens = tokenSchema.parse(await response.json());
      const { payload } = await jwtVerify(tokens.id_token, this.jwks, {
        issuer: AUTH,
        audience: clientId,
        currentDate: new Date(this.now()),
        algorithms: ['RS256', 'ES256'],
        requiredClaims: ['exp', 'sub'],
      });
      if (
        payload.nonce !== pending.nonce ||
        !payload.sub ||
        (account.subject && payload.sub !== account.subject)
      )
        throw new ProviderError('ChatGPT identity validation failed.');
      if (pending.epoch !== this.epoch) throw new ProviderError('This sign-in was cancelled.');
      committedEpoch = ++this.epoch;
      this.pending.clear();
      account.subject = payload.sub;
      account.email = typeof payload.email === 'string' ? payload.email : undefined;
      account.credentials = {
        accessToken: tokens.access_token,
        idToken: tokens.id_token,
        refreshToken: tokens.refresh_token,
        expiresAt: this.now() + tokens.expires_in * 1000,
        scopes: tokens.scope.split(/\s+/),
      };
      this.store.activeClientId = clientId;
      this.store.mode = 'chatgpt';
      if (!account.credentials.scopes.includes('chatgpt.tokens.use.direct'))
        this.error =
          'Signed in, but ChatGPT plan usage was not authorized. Reconnect to grant it or select another provider.';
      else this.error = undefined;
      await this.save();
    } catch (error) {
      const message =
        error instanceof ProviderError
          ? error.message
          : 'ChatGPT sign-in could not be validated. Start sign-in again.';
      if (pending.epoch === this.epoch || committedEpoch === this.epoch) this.error = message;
      throw new ProviderError(message, error instanceof ProviderError ? error.status : 400);
    }
  }
  async disconnect(): Promise<ProviderStatus> {
    await this.ready;
    const epoch = ++this.epoch;
    this.pending.clear();
    this.error = undefined;
    const account =
      this.store.mode === 'chatgpt'
        ? this.store.accounts.find((a) => a.clientId === this.store.activeClientId)
        : undefined;
    const refresh = account?.credentials?.refreshToken;
    this.store.mode = null;
    // Clear locally before awaiting revocation; an older disconnect must never erase a new sign-in.
    if (account) account.credentials = undefined;
    await this.save();
    if (account && refresh) {
      try {
        const discovery = await this.http(`${AUTH}/.well-known/openid-configuration`, {
          signal: AbortSignal.timeout(10_000),
        });
        const metadata = z
          .object({ revocation_endpoint: z.string().url() })
          .parse(await discovery.json());
        if (new URL(metadata.revocation_endpoint).origin !== AUTH)
          throw new Error('Invalid revocation endpoint');
        const result = await this.http(metadata.revocation_endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            token: refresh,
            token_type_hint: 'refresh_token',
            client_id: account.clientId,
          }),
          signal: AbortSignal.timeout(10_000),
        });
        if (!result.ok) throw new Error('Revocation failed');
      } catch {
        if (epoch === this.epoch)
          this.error =
            'Disconnected locally. Remote revocation could not be confirmed; you can revoke access in ChatGPT Settings.';
      }
    }
    return this.status();
  }
  private assertConnection(epoch: number) {
    if (epoch !== this.epoch)
      throw new ProviderError(
        'Provider connection changed. Please retry with the selected account.',
        409,
      );
  }
  private async accessToken(): Promise<string> {
    await this.ready;
    if (this.store.mode === 'api-key' && this.options.apiKey) return this.options.apiKey;
    const account =
      this.store.mode === 'chatgpt'
        ? this.store.accounts.find((a) => a.clientId === this.store.activeClientId)
        : undefined;
    if (!account?.credentials?.scopes.includes('chatgpt.tokens.use.direct'))
      throw new ProviderError('Connect a provider and authorize inference first.', 401);
    if (account.credentials.expiresAt > this.now() + 60_000) return account.credentials.accessToken;
    const epoch = this.epoch,
      key = `${account.clientId}:${epoch}`;
    const existing = this.refreshing.get(key);
    if (existing) return existing;
    const refresh = (async () => {
      const previous = account.credentials!;
      if (!previous.refreshToken)
        throw new ProviderError('ChatGPT authorization expired. Sign in again.', 401);
      const response = await this.http(TOKEN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'refresh_token',
          client_id: account.clientId,
          refresh_token: previous.refreshToken,
          resource: RESOURCE,
        }),
        signal: AbortSignal.timeout(20_000),
      });
      this.assertConnection(epoch);
      if (!response.ok) {
        const detail = (await response.json().catch(() => null)) as { error?: string } | null;
        this.assertConnection(epoch);
        if (
          [
            'invalid_grant',
            'invalid_refresh_token',
            'token_expired',
            'refresh_token_expired',
            'refresh_token_invalidated',
            'refresh_token_reused',
          ].includes(detail?.error ?? '')
        ) {
          account.credentials = undefined;
          await this.save();
        }
        throw new ProviderError(
          `ChatGPT token refresh failed (${response.status}). Reconnect if authorization has expired.`,
          401,
        );
      }
      const tokens = refreshSchema.parse(await response.json());
      this.assertConnection(epoch);
      if (tokens.id_token) {
        const { payload } = await jwtVerify(tokens.id_token, this.jwks, {
          issuer: AUTH,
          audience: account.clientId,
          currentDate: new Date(this.now()),
          algorithms: ['RS256', 'ES256'],
          requiredClaims: ['exp', 'sub'],
        });
        if (payload.sub !== account.subject)
          throw new ProviderError('Refreshed ChatGPT identity did not match.', 401);
      }
      this.assertConnection(epoch);
      const scopes = tokens.scope.split(/\s+/);
      if (!scopes.includes('chatgpt.tokens.use.direct'))
        throw new ProviderError('ChatGPT plan usage permission is no longer granted.', 401);
      account.credentials = {
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token ?? previous.refreshToken,
        idToken: tokens.id_token ?? previous.idToken,
        expiresAt: this.now() + tokens.expires_in * 1000,
        scopes,
      };
      await this.save();
      this.assertConnection(epoch);
      return account.credentials.accessToken;
    })()
      .catch((error) => {
        if (epoch === this.epoch)
          this.error =
            error instanceof ProviderError
              ? error.message
              : 'ChatGPT token renewal failed. Try again.';
        throw error;
      })
      .finally(() => {
        this.refreshing.delete(key);
      });
    this.refreshing.set(key, refresh);
    return refresh;
  }
  async models(): Promise<ProviderModel[]> {
    await this.ready;
    const epoch = this.epoch,
      mode = this.store.mode;
    const token = await this.accessToken();
    this.assertConnection(epoch);
    if (this.store.mode === 'api-key' && this.options.apiModel)
      return [{ id: this.options.apiModel, label: this.options.apiModel }];
    const response = await this.http(`${RESOURCE}/models`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok)
      throw new ProviderError(
        `OpenAI model discovery failed (${response.status}).`,
        response.status === 401 ? 401 : 502,
      );
    const result: unknown = await response.json();
    this.assertConnection(epoch);
    if (mode === 'chatgpt') {
      const catalog = z
        .object({
          models: z.array(
            z.object({ slug: z.string(), display_name: z.string(), visibility: z.string() }),
          ),
        })
        .parse(result);
      return catalog.models
        .filter((m) => m.visibility === 'list')
        .map((m) => ({ id: m.slug, label: m.display_name }));
    }
    const catalog = z.object({ data: z.array(z.object({ id: z.string() })) }).parse(result);
    return catalog.data
      .filter(
        (m) => /^(gpt-|o[134])/.test(m.id) && !/(audio|realtime|transcribe|tts|image)/.test(m.id),
      )
      .map((m) => ({ id: m.id, label: m.id }));
  }
  async respond(
    input: unknown,
    model: string,
    expectedClient?: string,
    vision = true,
    tools = false,
    outerSignal?: AbortSignal,
  ): Promise<TutorResponse> {
    await this.ready;
    if (
      expectedClient &&
      (this.store.mode !== 'chatgpt' || this.store.activeClientId !== expectedClient)
    )
      throw new ProviderError('The ChatGPT connection changed. Select the account again.', 409);
    const epoch = this.epoch;
    const request = TransportRequestSchema.parse(input);
    if (!model || model.length > 200) throw new ProviderError('Choose an available model.');
    const token = await this.accessToken();
    this.assertConnection(epoch);
    const step = responsesStep(
      buildOpenAIInput(request, model, vision),
      true,
      async (body, signal, observe) => {
        this.assertConnection(epoch);
        beginDispatch();
        const response = await this.http(`${RESOURCE}/responses`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal,
          redirect: 'manual',
        });
        if (!response.ok)
          throw new ProviderError(
            `OpenAI request failed (${response.status}). Check the provider connection or usage limits.`,
            response.status === 401 ? 401 : 502,
          );
        return readResponseStream(response, observe);
      },
    );
    try {
      const { text, previews, mapping, parts } = await runTutorLoop(request, step, {
        enabled: tools,
        signal: outerSignal,
        timeoutMs: 120_000,
        isCurrent: () => this.epoch === epoch,
      });
      this.assertConnection(epoch);
      return parseTutorOutput(text, { secret: token, previews, mapping, parts });
    } catch (error) {
      throw error instanceof ProviderError
        ? error
        : new ProviderError(
            'The tutor response was invalid. Your learning state is unchanged.',
            502,
          );
    }
  }
}

export function tutorContent(request: TutorRequest, vision = true) {
  const images: string[] = [];
  const text = JSON.stringify(request, (key, value: unknown) => {
    if (key !== 'image' || typeof value !== 'string') return value;
    if (!vision || !value) return undefined;
    if (!images.includes(value)) images.push(value);
    return '[original source image supplied separately]';
  });
  return { text, images };
}

export const policyFor = (request: TutorRequest) =>
  request.guidance ? INSTRUCTIONS + '\n' + fixedRules(request.guidance) : INSTRUCTIONS;

export function buildOpenAIInput(request: TutorRequest, model: string, vision = true) {
  const content = tutorContent(request, vision);
  const text = content.text;
  const images = content.images.map((image_url) => ({
    type: 'input_image',
    image_url,
    detail: 'auto',
  }));
  return {
    model,
    store: false,
    stream: true,
    instructions: policyFor(request),
    input: [{ role: 'user', content: [{ type: 'input_text', text }, ...images] }],
  };
}
// Strict by default. A live adapter may keep a validated message if one
// proposed record is invalid. Never recover broken JSON as conversation text.
export function parseTutorOutput(
  text: string,
  options?: {
    secret?: string;
    allowProse?: boolean;
    previews?: unknown[];
    mapping?: unknown;
    parts?: Part[];
  },
): TutorResponse {
  const clean = text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');
  const fail = () =>
    new ProviderError('The tutor returned an invalid response or proposal. Please retry.', 502);
  if (!clean || clean.length > 150_000) throw fail();
  let raw: unknown;
  try {
    raw = JSON.parse(clean);
  } catch {
    if (
      !options?.allowProse ||
      clean.startsWith('{') ||
      clean.startsWith('[') ||
      /^\s*```json/i.test(text)
    )
      throw fail();
    raw = { message: clean };
  }
  if (options && raw && typeof raw === 'object' && 'proposals' in raw) {
    raw.proposals = Array.isArray(raw.proposals)
      ? raw.proposals.flatMap((item) => {
          const parsed = TutorStateProposalSchema.safeParse(item);
          return parsed.success ? [parsed.data] : [];
        })
      : [];
  }
  if (options?.previews?.length && raw && typeof raw === 'object') {
    const prior = 'proposals' in raw && Array.isArray(raw.proposals) ? raw.proposals : [];
    raw = { ...raw, proposals: [...options.previews, ...prior].slice(0, 5) };
  }
  if (raw && typeof raw === 'object') {
    if ('parts' in raw) delete raw.parts;
    if ('mapping' in raw) delete raw.mapping;
    if (options?.mapping) raw = { ...raw, mapping: options.mapping };
  }
  if (
    options?.parts?.length &&
    raw &&
    typeof raw === 'object' &&
    'message' in raw &&
    typeof raw.message === 'string'
  )
    raw = withParts(raw as TutorResponse, options.parts);
  const result = TutorResponseSchema.safeParse(raw);
  if (!result.success) throw fail();
  // Even a successful compatible endpoint could echo its authorization header.
  if (
    options?.secret &&
    JSON.stringify(result.data).includes(JSON.stringify(options.secret).slice(1, -1))
  )
    throw fail();
  return result.data;
}

export async function readResponseStream(
  response: Response,
  observe?: (event: ResponseEvent) => void,
): Promise<string> {
  if (!response.body) throw new ProviderError('OpenAI returned no response stream.', 502);
  const reader = response.body.getReader(),
    decoder = new TextDecoder();
  let received = 0,
    buffer = '',
    text = '',
    completed = false;
  const consume = (block: string) => {
    const data = block
      .split(/\r?\n/)
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).trimStart())
      .join('\n');
    if (!data || data === '[DONE]') return;
    const event = z
      .object({ type: z.string(), delta: z.string().optional() })
      .passthrough()
      .parse(JSON.parse(data));
    if (event.type === 'response.output_text.delta') {
      text += event.delta ?? '';
      if (text.length > 150_000)
        throw new ProviderError('The tutor response exceeded the allowed size.', 502);
    }
    if (['error', 'response.failed', 'response.incomplete'].includes(event.type))
      throw new ProviderError(
        'The OpenAI response did not complete. Please retry; no partial answer was saved.',
        502,
      );
    if (completed) throw new ProviderError('Invalid event after stream completion.', 502);
    observe?.(event);
    if (event.type === 'response.completed') completed = true;
  };
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      received += value.byteLength;
      if (received > 8_000_000)
        throw new ProviderError('The provider stream exceeded the allowed size.', 502);
      buffer += decoder.decode(value, { stream: true });
      if (buffer.length > 2_000_000)
        throw new ProviderError('The provider sent an oversized stream event.', 502);
      let match: RegExpExecArray | null;
      while ((match = /\r?\n\r?\n/.exec(buffer))) {
        consume(buffer.slice(0, match.index));
        buffer = buffer.slice(match.index + match[0].length);
      }
    }
    buffer += decoder.decode();
    if (buffer.trim()) consume(buffer);
    if (!completed)
      throw new ProviderError('The OpenAI stream ended before completion. Please retry.', 502);
    return text;
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

export async function runTutorLoop(
  request: TutorRequest,
  step: ToolStep,
  options: ToolLoopOptions,
) {
  const parts: Part[] = [];
  let mapping: unknown;
  const previews: unknown[] = [];
  const text = await runToolLoop(request, step, {
    ...options,
    permitted: (op) =>
      op === 'source' ||
      op === 'proposal' ||
      op === 'section' ||
      op === 'presentation' ||
      op === 'retrieval',
    onPart: (p) => parts.push(p),
    onResult: (r) => {
      toolOutcome(r.ok);
      if (r.ok && r.name === 'map_source_page') mapping = r.output;
      if (r.ok && r.name === 'propose_memory') previews.push(r.output.preview);
    },
  });
  return { text, previews, mapping, parts };
}
