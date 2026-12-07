import { afterEach, describe, expect, test, vi } from 'vitest';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer, type Server } from 'node:http';
import { generateKeyPair, exportJWK, SignJWT } from 'jose';
import {
  ProviderService,
  buildOpenAIInput,
  parseTutorOutput,
  readResponseStream,
  TransportRequestSchema,
} from '../server/provider';
import { createProviderMiddleware } from '../server/plugin';
import { OpenAITutorProvider } from '../src/tutor/OpenAITutorProvider';
import type { TutorRequest } from '../src/domain';
import { sampleBundle } from './sampleBundle';

const dirs: string[] = [];
const servers: Server[] = [];
afterEach(async () => {
  vi.unstubAllGlobals();
  await Promise.all(
    servers
      .splice(0)
      .map((server) => new Promise<void>((resolve) => server.close(() => resolve()))),
  );
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});
const storage = async () => {
  const dir = await mkdtemp(join(tmpdir(), 'autodidaction-provider-test-'));
  dirs.push(dir);
  return dir;
};
const json = (value: unknown, status = 200) =>
  new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } });
const stream = (events: unknown[], chunks = false) => {
  const text = events.map((event) => `data: ${JSON.stringify(event)}\r\n\r\n`).join('');
  return new Response(
    new ReadableStream({
      start(controller) {
        if (chunks) {
          for (let i = 0; i < text.length; i += 7)
            controller.enqueue(new TextEncoder().encode(text.slice(i, i + 7)));
        } else controller.enqueue(new TextEncoder().encode(text));
        controller.close();
      },
    }),
    { headers: { 'Content-Type': 'text/event-stream' } },
  );
};
const complete = (message = 'Grounded answer.') =>
  stream(
    [
      { type: 'response.output_text.delta', delta: JSON.stringify({ message, proposals: [] }) },
      { type: 'response.completed' },
    ],
    true,
  );
async function requestFixture(): Promise<TutorRequest> {
  const { state } = await sampleBundle();
  return {
    userMessage: 'Explain the condition.',
    pageContext: { pageNumber: 6, text: 'a = 0 and b = 0' },
    sourceContext: {
      title: state.book.title,
      section: state.sourceMap.toc[3],
      neighborhood: [],
      indexEntries: [],
    },
    learnerContext: { preferences: state.preferences, notes: state.notes, reviews: state.reviews },
    recentChat: state.chat,
  };
}

async function oauthFixture(
  options: { scope?: string; nonce?: string; subject?: string; omitExpiry?: boolean } = {},
) {
  let time = Date.parse('2026-01-15T12:00:00.000Z'),
    refreshes = 0,
    revocations = 0;
  const { privateKey, publicKey } = await generateKeyPair('ES256');
  const jwk = await exportJWK(publicKey);
  jwk.kid = 'test-key';
  const dir = await storage();
  let authorization: URL | undefined;
  const calls: { url: string; body?: unknown; authorization?: string | null }[] = [];
  const http: typeof fetch = async (input, init) => {
    const url = String(input);
    calls.push({
      url,
      body: init?.body,
      authorization: new Headers(init?.headers).get('Authorization'),
    });
    if (url.endsWith('/jwks.json')) return json({ keys: [jwk] });
    if (url.endsWith('/openid-configuration'))
      return json({ revocation_endpoint: 'https://auth.openai.com/revoke' });
    if (url.endsWith('/revoke')) {
      revocations++;
      return new Response(null, { status: 200 });
    }
    if (url.endsWith('/oauth/token')) {
      const fields = new URLSearchParams(String(init?.body));
      if (fields.get('grant_type') === 'refresh_token') {
        refreshes++;
        return json({
          access_token: 'refreshed-token',
          refresh_token: 'rotated-refresh',
          expires_in: 3600,
          scope: 'openid chatgpt.tokens.use.direct',
        });
      }
      const signed = new SignJWT({
        nonce: options.nonce ?? authorization?.searchParams.get('nonce'),
        email: 'learner@example.test',
      })
        .setProtectedHeader({ alg: 'ES256', kid: 'test-key' })
        .setIssuer('https://auth.openai.com')
        .setAudience('oaiapp_test')
        .setSubject(options.subject ?? 'learner-subject')
        .setIssuedAt(Math.floor(time / 1000));
      if (!options.omitExpiry) signed.setExpirationTime(Math.floor(time / 1000) + 3600);
      const token = await signed.sign(privateKey);
      return json({
        access_token: 'access-token',
        refresh_token: 'refresh-token',
        id_token: token,
        expires_in: 3600,
        scope:
          options.scope ??
          'openid profile email offline_access resource.invoke chatgpt.tokens.use.direct',
      });
    }
    if (url.endsWith('/models'))
      return json({
        models: [
          { slug: 'test-vision-model', display_name: 'Test model', visibility: 'list' },
          { slug: 'internal', display_name: 'Hidden', visibility: 'hidden' },
        ],
      });
    if (url.endsWith('/responses')) return complete();
    throw new Error(`Unexpected HTTP URL: ${url}`);
  };
  const service = new ProviderService({ storageDir: dir, fetch: http, now: () => time });
  const begin = async (clientId?: string) => {
    const result = await service.connect('chatgpt', 'http://127.0.0.1:5173', clientId);
    authorization = new URL(result.authorizationUrl!);
    return authorization;
  };
  const finish = async () => {
    await service.callback(
      new URLSearchParams({
        state: authorization!.searchParams.get('state')!,
        code: 'one-use-code',
        client_id: 'oaiapp_test',
      }),
    );
  };
  return {
    service,
    dir,
    http,
    calls,
    begin,
    finish,
    advance: () => {
      time += 3_601_000;
    },
    counts: () => ({ refreshes, revocations }),
    now: () => time,
  };
}

describe('local provider credential boundary', () => {
  test('starts offline even when an API key exists and requires explicit mode selection', async () => {
    const service = new ProviderService({
      storageDir: await storage(),
      apiKey: 'server-secret',
      apiModel: 'configured-model',
      fetch: async () => complete(),
    });
    expect(await service.status()).toMatchObject({
      state: 'not-connected',
      mode: null,
      apiKeyAvailable: true,
    });
    await expect(service.respond(await requestFixture(), 'configured-model')).rejects.toThrow(
      'Connect a provider',
    );
    await service.connect('api-key', 'http://127.0.0.1:5173');
    expect(await service.models()).toEqual([{ id: 'configured-model', label: 'configured-model' }]);
    expect(await service.respond(await requestFixture(), 'configured-model')).toEqual({
      message: 'Grounded answer.',
      proposals: [],
    });
    expect(JSON.stringify(await service.status())).not.toContain('server-secret');
  });
  test('OAuth validates signed identity, PKCE binding, scopes; restores protected credentials and refreshes once', async () => {
    const fixture = await oauthFixture();
    const authorization = await fixture.begin();
    expect(authorization.origin).toBe('https://auth.openai.com');
    expect(authorization.searchParams.get('client_id')).toBe('dynamic_agent_client');
    expect(authorization.searchParams.get('code_challenge_method')).toBe('S256');
    expect(authorization.searchParams.get('scope')).toContain('chatgpt.tokens.use.direct');
    expect(authorization.searchParams.get('ext_agent_host_id')).toMatch(/^urn:uuid:/);
    expect(await fixture.service.status()).toMatchObject({ state: 'connecting' });
    await fixture.finish();
    expect(await fixture.service.status()).toMatchObject({
      state: 'connected',
      mode: 'chatgpt',
      activeClientId: 'oaiapp_test',
    });
    const exchange = fixture.calls.find((c) => c.url.endsWith('/oauth/token'))!;
    const fields = new URLSearchParams(String(exchange.body));
    expect(fields.get('client_id')).toBe('oaiapp_test');
    expect(fields.get('redirect_uri')).toBe(authorization.searchParams.get('redirect_uri'));
    const { createHash } = await import('node:crypto');
    expect(createHash('sha256').update(fields.get('code_verifier')!).digest('base64url')).toBe(
      authorization.searchParams.get('code_challenge'),
    );
    const stored = JSON.parse(await readFile(join(fixture.dir, 'credentials.json'), 'utf8'));
    expect(stored.accounts[0].subject).toBe('learner-subject');
    expect((await stat(join(fixture.dir, 'credentials.json'))).mode & 0o777).toBe(0o600);
    expect((await stat(fixture.dir)).mode & 0o777).toBe(0o700);
    expect(JSON.stringify(await fixture.service.status())).not.toMatch(
      /access-token|refresh-token|idToken/,
    );
    const restored = new ProviderService({
      storageDir: fixture.dir,
      fetch: fixture.http,
      now: fixture.now,
    });
    expect(await restored.status()).toMatchObject({ state: 'connected' });
    fixture.advance();
    expect(await Promise.all([restored.models(), restored.models()])).toEqual([
      [{ id: 'test-vision-model', label: 'Test model' }],
      [{ id: 'test-vision-model', label: 'Test model' }],
    ]);
    expect(fixture.counts().refreshes).toBe(1);
    const rotated = JSON.parse(await readFile(join(fixture.dir, 'credentials.json'), 'utf8'));
    expect(rotated.accounts[0].credentials.refreshToken).toBe('rotated-refresh');
    await restored.disconnect();
    expect(fixture.counts().revocations).toBe(1);
    expect(await restored.status()).toMatchObject({ state: 'not-connected', mode: null });
    expect(await readFile(join(fixture.dir, 'credentials.json'), 'utf8')).not.toMatch(
      /access-token|refresh-token|rotated-refresh|idToken/,
    );
  });
  test('wrong state, replay, nonce, declined consent, and missing scope cannot authorize inference', async () => {
    const fixture = await oauthFixture();
    await fixture.begin();
    await expect(
      fixture.service.callback(new URLSearchParams({ state: 'wrong', code: 'code' })),
    ).rejects.toThrow('state did not match');
    await fixture.finish();
    await expect(fixture.finish()).rejects.toThrow('state did not match');
    const wrongNonce = await oauthFixture({ nonce: 'wrong' });
    await wrongNonce.begin();
    await expect(wrongNonce.finish()).rejects.toThrow('identity validation failed');
    expect((await wrongNonce.service.status()).state).toBe('error');
    const declined = await oauthFixture();
    const url = await declined.begin();
    await expect(
      declined.service.callback(
        new URLSearchParams({ state: url.searchParams.get('state')!, error: 'access_denied' }),
      ),
    ).rejects.toThrow('declined');
    expect(declined.calls).toHaveLength(0);
    const noExpiry = await oauthFixture({ omitExpiry: true });
    await noExpiry.begin();
    await expect(noExpiry.finish()).rejects.toThrow('could not be validated');
    const noScope = await oauthFixture({ scope: 'openid profile email' });
    await noScope.begin();
    await noScope.finish();
    expect(await noScope.service.status()).toMatchObject({ state: 'error' });
    await expect(noScope.service.models()).rejects.toThrow('authorize inference');
  });
  test('sign-in retains a stable host and issued client on reauthorization, and rejects client substitution', async () => {
    const fixture = await oauthFixture();
    const first = await fixture.begin();
    await fixture.finish();
    const second = await fixture.begin('oaiapp_test');
    expect(second.searchParams.get('ext_agent_host_id')).toBe(
      first.searchParams.get('ext_agent_host_id'),
    );
    expect(second.searchParams.get('client_id')).toBe('oaiapp_test');
    expect(second.searchParams.has('agent_name_hint')).toBe(false);
    expect(second.searchParams.has('id_token_hint')).toBe(false);
    await expect(
      fixture.service.callback(
        new URLSearchParams({
          state: second.searchParams.get('state')!,
          code: 'code',
          client_id: 'attacker',
        }),
      ),
    ).rejects.toThrow('expected client');
  });
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
async function switchingOAuthFixture() {
  const time = Date.parse('2026-01-15T12:00:00.000Z'),
    dir = await storage();
  const { privateKey, publicKey } = await generateKeyPair('ES256');
  const jwk = await exportJWK(publicKey);
  jwk.kid = 'switch-key';
  const attempts = new Map<string, URL>();
  const renewals = new Map<
    string,
    { started: ReturnType<typeof deferred<void>>; response: ReturnType<typeof deferred<Response>> }
  >();
  const modelTokens: string[] = [];
  let revoke:
    | {
        started: ReturnType<typeof deferred<void>>;
        response: ReturnType<typeof deferred<Response>>;
      }
    | undefined;
  const http: typeof fetch = async (input, init) => {
    const url = String(input);
    if (url.endsWith('/jwks.json')) return json({ keys: [jwk] });
    if (url.endsWith('/openid-configuration'))
      return json({ revocation_endpoint: 'https://auth.openai.com/revoke' });
    if (url.endsWith('/revoke')) {
      if (revoke) {
        revoke.started.resolve();
        return revoke.response.promise;
      }
      return new Response(null, { status: 200 });
    }
    if (url.endsWith('/oauth/token')) {
      const fields = new URLSearchParams(String(init?.body)),
        clientId = fields.get('client_id')!;
      if (fields.get('grant_type') === 'refresh_token') {
        const held = renewals.get(clientId);
        if (!held) throw new Error('Unexpected refresh');
        held.started.resolve();
        return held.response.promise;
      }
      const idToken = await new SignJWT({
        nonce: attempts.get(clientId)!.searchParams.get('nonce'),
        email: `${clientId}@example.test`,
      })
        .setProtectedHeader({ alg: 'ES256', kid: 'switch-key' })
        .setIssuer('https://auth.openai.com')
        .setAudience(clientId)
        .setSubject(`${clientId}-subject`)
        .setIssuedAt(time / 1000)
        .setExpirationTime(time / 1000 + 3600)
        .sign(privateKey);
      return json({
        access_token: `${clientId}-initial`,
        refresh_token: `${clientId}-refresh`,
        id_token: idToken,
        expires_in: 30,
        scope: 'openid chatgpt.tokens.use.direct',
      });
    }
    if (url.endsWith('/models')) {
      modelTokens.push(new Headers(init?.headers).get('Authorization')!);
      return json({
        models: [{ slug: 'account-model', display_name: 'Account model', visibility: 'list' }],
      });
    }
    throw new Error(`Unexpected URL ${url}`);
  };
  const service = new ProviderService({ storageDir: dir, fetch: http, now: () => time });
  const signIn = async (clientId: string) => {
    const known = (await service.status()).accounts.some(
      (account) => account.clientId === clientId,
    );
    const result = await service.connect(
      'chatgpt',
      'http://127.0.0.1:5173',
      known ? clientId : undefined,
    );
    const authorization = new URL(result.authorizationUrl!);
    attempts.set(clientId, authorization);
    await service.callback(
      new URLSearchParams({
        state: authorization.searchParams.get('state')!,
        code: `${clientId}-code`,
        client_id: clientId,
      }),
    );
  };
  const holdRefresh = (clientId: string) => {
    const held = { started: deferred<void>(), response: deferred<Response>() };
    renewals.set(clientId, held);
    return held;
  };
  const holdRevoke = () => {
    revoke = { started: deferred<void>(), response: deferred<Response>() };
    return revoke;
  };
  return { service, dir, signIn, holdRefresh, holdRevoke, modelTokens };
}

test('switching signed OAuth accounts isolates pending refreshes and rejects stale credentials before inference', async () => {
  const fixture = await switchingOAuthFixture();
  await fixture.signIn('oaiapp_A');
  const heldA = fixture.holdRefresh('oaiapp_A');
  const prior = fixture.service.models().then(
    (value) => ({ value, error: undefined }),
    (error) => ({ value: undefined, error }),
  );
  await heldA.started.promise;
  await fixture.signIn('oaiapp_B');
  const heldB = fixture.holdRefresh('oaiapp_B');
  const current = fixture.service.models();
  await heldB.started.promise;
  heldB.response.resolve(
    json({
      access_token: 'B-renewed',
      refresh_token: 'B-rotated',
      expires_in: 3600,
      scope: 'openid chatgpt.tokens.use.direct',
    }),
  );
  expect(await current).toEqual([{ id: 'account-model', label: 'Account model' }]);
  heldA.response.resolve(
    json({
      access_token: 'A-stale-renewal',
      refresh_token: 'A-stale-rotation',
      expires_in: 3600,
      scope: 'openid chatgpt.tokens.use.direct',
    }),
  );
  expect((await prior).error).toHaveProperty(
    'message',
    expect.stringContaining('Provider connection changed'),
  );
  expect(fixture.modelTokens).toEqual(['Bearer B-renewed']);
  const saved = JSON.parse(await readFile(join(fixture.dir, 'credentials.json'), 'utf8'));
  expect(saved.activeClientId).toBe('oaiapp_B');
  expect(
    saved.accounts.find((a: { clientId: string }) => a.clientId === 'oaiapp_B').credentials
      .refreshToken,
  ).toBe('B-rotated');
  expect(await fixture.service.status()).toMatchObject({
    state: 'connected',
    activeClientId: 'oaiapp_B',
  });
  expect((await fixture.service.status()).error).toBeUndefined();
});

test('late disconnect revocation failure cannot clear a new signed-in account or overwrite its status', async () => {
  const fixture = await switchingOAuthFixture();
  await fixture.signIn('oaiapp_A');
  const held = fixture.holdRevoke();
  const disconnect = fixture.service.disconnect();
  await held.started.promise;
  expect(await fixture.service.status()).toMatchObject({ state: 'not-connected', mode: null });
  await fixture.signIn('oaiapp_A');
  held.response.resolve(json({ error: 'unavailable' }, 503));
  await disconnect;
  expect(await fixture.service.status()).toMatchObject({
    state: 'connected',
    mode: 'chatgpt',
    activeClientId: 'oaiapp_A',
  });
  expect((await fixture.service.status()).error).toBeUndefined();
  const saved = JSON.parse(await readFile(join(fixture.dir, 'credentials.json'), 'utf8'));
  expect(saved.accounts[0].credentials.accessToken).toBe('oaiapp_A-initial');
});

describe('Responses boundary', () => {
  test('sends relevant context and actual image inputs without credentials, PDF, or duplicate base64 text', async () => {
    const request = await requestFixture();
    request.pageContext.image = 'data:image/png;base64,YQ==';
    const payload = buildOpenAIInput(request, 'test-model');
    expect(payload.store).toBe(false);
    expect(payload.stream).toBe(true);
    expect(payload.input[0].content).toContainEqual({
      type: 'input_image',
      image_url: request.pageContext.image,
      detail: 'auto',
    });
    const text = payload.input[0].content[0] as { type: string; text: string };
    expect(text.text).toContain('Use geometric explanations before symbolic ones.');
    expect(text.text).not.toContain('data:image');
    expect(TransportRequestSchema.safeParse({ ...request, pdf: 'not allowed' }).success).toBe(
      false,
    );
    expect(
      TransportRequestSchema.safeParse({
        ...request,
        pageContext: { ...request.pageContext, image: 'https://external.example/asset' },
      }).success,
    ).toBe(false);
    expect(
      TransportRequestSchema.safeParse({
        ...request,
        recentChat: Array(31).fill(request.recentChat[0]),
      }).success,
    ).toBe(false);
  });
  test('accepts split SSE only after completion and validates every proposal', async () => {
    expect(parseTutorOutput(await readResponseStream(complete('Readable.')))).toEqual({
      message: 'Readable.',
      proposals: [],
    });
    await expect(
      readResponseStream(stream([{ type: 'response.output_text.delta', delta: 'partial' }])),
    ).rejects.toThrow('before completion');
    for (const type of ['response.failed', 'response.incomplete', 'error'])
      await expect(
        readResponseStream(
          stream([{ type: 'response.output_text.delta', delta: 'partial' }, { type }]),
        ),
      ).rejects.toThrow('did not complete');
    expect(() =>
      parseTutorOutput(
        '{"message":"x","proposals":[{"type":"review-reassessment","priority":2,"reason":"bad"}]}',
      ),
    ).toThrow('invalid response');
    expect(() => parseTutorOutput('not JSON')).toThrow('invalid response');
  });
  test('browser provider adapter is same-origin and surfaces failure without mutating input', async () => {
    const request = await requestFixture();
    const saved = structuredClone(request);
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(json({ message: 'Answer.', proposals: [] }));
    vi.stubGlobal('fetch', fetchMock);
    expect(await new OpenAITutorProvider('test-model').respond(request)).toEqual({
      message: 'Answer.',
      proposals: [],
    });
    expect(fetchMock.mock.calls[0][0]).toBe('/api/provider/respond');
    expect(request).toEqual(saved);
    fetchMock.mockResolvedValue(json({ error: 'Intentional transport failure.' }, 502));
    await expect(new OpenAITutorProvider('test-model').respond(request)).rejects.toThrow(
      'Intentional transport failure',
    );
  });
});

test('HTTP service rejects remote origins, private paths and malformed requests; preserves safe status', async () => {
  const service = new ProviderService({
    storageDir: await storage(),
    apiKey: 'never-browser-secret',
    apiModel: 'test-model',
    fetch: async () => complete(),
  });
  const middleware = createProviderMiddleware(service);
  const server = createServer((req, res) =>
    middleware(req, res, () => {
      res.writeHead(404);
      res.end();
    }),
  );
  servers.push(server);
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('No port');
  const origin = `http://127.0.0.1:${address.port}`;
  const post = (path: string, body: unknown, source = origin) =>
    fetch(`${origin}/api/provider/${path}`, {
      method: 'POST',
      headers: { Origin: source, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  expect((await post('connect', { mode: 'api-key' }, 'https://evil.example')).status).toBe(403);
  const callback = await fetch(`${origin}/api/provider/callback?state=wrong&code=never-in-ui`, {
    redirect: 'manual',
  });
  expect(callback.status).toBe(303);
  expect(callback.headers.get('location')).toBe('/');
  expect(callback.headers.get('referrer-policy')).toBe('no-referrer');
  expect((await service.status()).error).toContain('state did not match');
  expect((await fetch(`${origin}/.autodidaction-private/credentials.json`)).status).toBe(403);
  expect((await post('connect', { mode: 'api-key' })).status).toBe(200);
  expect(await (await fetch(`${origin}/api/provider/status`)).text()).not.toContain(
    'never-browser-secret',
  );
  expect(
    (await post('respond', { model: 'test-model', request: { pdf: 'entire source' } })).status,
  ).toBe(400);
  const response = await post('respond', { model: 'test-model', request: await requestFixture() });
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ message: 'Grounded answer.', proposals: [] });
});
