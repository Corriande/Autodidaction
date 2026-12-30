import {localLibrary} from './library'
import {dispatches} from './usage';
import { createSearchSessions } from './searchSessions';
import { createExtractionService } from './extraction';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';
import { z } from 'zod';
import { createAdapter, testConnection, type ConfiguredTutor } from './adapters';
import {
  ProviderError,
  ProviderService,
  TransportRequestSchema,
  type ProviderServiceOptions,
} from './provider';

const BASE = '/api/provider/';
const MAX_BODY = 20_000_000;
function json(response: ServerResponse, status: number, value: unknown) {
  const meter=dispatches.getStore();
  if(meter)response.setHeader('X-Autodidaction-Meter',JSON.stringify(meter))
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  response.end(JSON.stringify(value));
}
async function readBody(request: IncomingMessage): Promise<unknown> {
  if (!request.headers['content-type']?.startsWith('application/json'))
    throw new ProviderError('Expected a JSON request.', 415);
  let total = 0;
  const parts: Buffer[] = [];
  for await (const part of request) {
    const bytes = Buffer.isBuffer(part) ? part : Buffer.from(part as string);
    total += bytes.byteLength;
    if (total > MAX_BODY) throw new ProviderError('Provider context is too large.', 413);
    parts.push(bytes);
  }
  try {
    return JSON.parse(Buffer.concat(parts).toString('utf8'));
  } catch {
    throw new ProviderError('Invalid JSON request.');
  }
}

/** Same-origin, loopback API; no external web page may drive the credential owner. */
export function createProviderMiddleware(service: ProviderService, environmentKey?: string) {
  // Browser tabs receive a random handle, never a saved API key. Handles cannot
  // be retargeted to a different endpoint by a later request.
  const library=process.env.AUTODIDACTION_LIBRARY_ROOT?localLibrary(process.env.AUTODIDACTION_LIBRARY_ROOT):undefined
  const extract = createExtractionService();
  const sessions = new Map<string, { tutor: ConfiguredTutor; timer: NodeJS.Timeout }>();
  function resolveSession(handle: string) {
    const session = sessions.get(handle);
    if (!session)
      throw new ProviderError('Provider session expired. Choose the provider again.', 401);
    session.timer.refresh();
    return session.tutor;
  }
  const search = createSearchSessions(resolveSession);
  return (request: IncomingMessage, response: ServerResponse, next: () => void) => {
    let path: string;
    try {
      path = decodeURIComponent(new URL(request.url ?? '/', 'http://127.0.0.1').pathname);
    } catch {
      json(response, 400, { error: 'Invalid path.' });
      return;
    }
    if (path.includes('.autodidaction-private')) {
      json(response, 403, { error: 'Private provider storage is not served.' });
      return;
    }
    if (!path.startsWith(BASE)) {
      next();
      return;
    }
    void dispatches.run([],()=> (async () => {
      const host = request.headers.host ?? '';
      if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host))
        throw new ProviderError('The provider service is available only on localhost.', 403);
      const remote = request.socket.remoteAddress;
      if (remote && !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(remote))
        throw new ProviderError('The provider service accepts only local connections.', 403);
      const origin = `http://${host}`;
      if (request.headers.origin && request.headers.origin !== origin)
        throw new ProviderError('Cross-origin provider requests are not allowed.', 403);
      if (request.method === 'POST' && request.headers.origin !== origin)
        throw new ProviderError('A same-origin browser request is required.', 403);
      const route = path.slice(BASE.length);
      const controller = new AbortController();
      response.once('close', () => {
        if (!response.writableEnded) controller.abort();
      });
      if(route.startsWith('library/')&&request.method==='POST'){
       if(!library)throw new ProviderError('Set AUTODIDACTION_LIBRARY_ROOT before starting Desktop.',404)
       const body=await readBody(request)
       try{
        if(route==='library/list'){
         json(response,200,await library.list(controller.signal))
         return
        }
        if(route==='library/read'){
         const {generation,path}=z.strictObject({generation:z.string().uuid(),path:z.string().max(2048)}).parse(body)
         const bytes=await library.read(generation,path,controller.signal)
         response.writeHead(200,{'Content-Type':'application/octet-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'})
         response.end(bytes)
         return
        }
       } catch{throw new ProviderError('Cannot access this library. Check its folder, file and permissions and rescan.',403)}
      }
      if (route.startsWith('search/') && request.method === 'POST') {
        json(
          response,
          200,
          await search(route.slice('search/'.length), await readBody(request), controller.signal),
        );
        return;
      }
      if (route.startsWith('extraction/') && request.method === 'POST') {
        json(
          response,
          200,
          await extract(
            route.slice('extraction/'.length),
            await readBody(request),
            controller.signal,
          ),
        );
        return;
      }
      if (route === 'status' && request.method === 'GET') {
        json(response, 200, await service.status());
        return;
      }
      if (route === 'connect' && request.method === 'POST') {
        const body = z
          .object({
            mode: z.enum(['chatgpt', 'api-key']),
            clientId: z.string().max(300).optional(),
          })
          .strict()
          .parse(await readBody(request));
        json(response, 200, await service.connect(body.mode, origin, body.clientId));
        return;
      }
      if (route === 'callback' && request.method === 'GET') {
        // Both outcomes return to the app; status contains the error, never callback credentials.
        await service.callback(new URL(request.url!, origin).searchParams).catch(() => undefined);
        response.writeHead(303, {
          Location: '/',
          'Cache-Control': 'no-store',
          'Referrer-Policy': 'no-referrer',
        });
        response.end();
        return;
      }
      if (route === 'disconnect' && request.method === 'POST') {
        await readBody(request);
        json(response, 200, await service.disconnect());
        return;
      }
      if (route === 'models' && request.method === 'GET') {
        json(response, 200, { models: await service.models() });
        return;
      }
      if (request.method === 'POST' && ['test', 'use', 'release', 'respond'].includes(route)) {
        const data = await readBody(request);
        const byHandle = z.strictObject({ handle: z.string().uuid() });
        if (route === 'release') {
          const { handle } = byHandle.parse(data);
          clearTimeout(sessions.get(handle)?.timer);
          sessions.delete(handle);
          json(response, 200, { ok: true });
          return;
        }
        if (route === 'respond') {
          const body = z
            .union([
              byHandle.extend({ request: TransportRequestSchema }),
              z.strictObject({
                request: TransportRequestSchema,
                model: z.string().min(1).max(200),
              }),
            ])
            .parse(data);
          const result =
            'handle' in body
              ? await resolveSession(body.handle).respond(body.request, controller.signal)
              : await service.respond(body.request, body.model);
          json(response, 200, result);
          return;
        }
        const existing = byHandle.safeParse(data);
        if (route === 'test' && existing.success) {
          json(response, 200, await testConnection(resolveSession(existing.data.handle)));
          return;
        }
        const tutor = createAdapter(data, { subscription: service, environmentKey });
        if (route === 'test') {
          json(response, 200, await testConnection(tutor));
          return;
        }
        const handle = randomUUID();
        const timer = setTimeout(() => sessions.delete(handle), 12 * 60 * 60 * 1000).unref();
        sessions.set(handle, { tutor, timer });
        json(response, 200, {
          id: tutor.id,
          model: tutor.model,
          capabilities: tutor.capabilities,
          handle,
        });
        return;
      }
      throw new ProviderError('Provider route or method not found.', 404);
    })().catch((error) => {
      if (response.headersSent) {
        response.end();
        return;
      }
      const message =
        error instanceof ProviderError
          ? error.message
          : error instanceof z.ZodError
            ? 'Invalid provider request or response data.'
            : 'The provider service failed. Retry or reconnect; your learning state is unchanged.';
      json(
        response,
        error instanceof ProviderError ? error.status : error instanceof z.ZodError ? 400 : 502,
        { error: message },
      );
    }));
  };
}
export function providerPlugin(options: Partial<ProviderServiceOptions> = {}): Plugin {
  const create = () =>
    createProviderMiddleware(
      new ProviderService({
        storageDir: resolve('.autodidaction-private'),
        apiKey: process.env.OPENAI_API_KEY,
        apiModel: process.env.OPENAI_MODEL,
        ...options,
      }),
      options.apiKey ?? process.env.OPENAI_API_KEY,
    );
  return {
    name: 'autodidaction-local-provider',
    configureServer(server) {
      server.middlewares.use(create());
    },
    configurePreviewServer(server) {
      server.middlewares.use(create());
    },
  };
}
