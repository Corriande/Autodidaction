import type { IncomingMessage, ServerResponse } from 'node:http';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';
import { z } from 'zod';
import { ProviderError, ProviderService, type ProviderServiceOptions } from './provider';

const BASE = '/api/provider/';
const MAX_BODY = 20_000_000;
function json(response: ServerResponse, status: number, value: unknown) {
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
export function createProviderMiddleware(service: ProviderService) {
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
    void (async () => {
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
      if (route === 'respond' && request.method === 'POST') {
        const body = z
          .object({ request: z.unknown(), model: z.string().min(1).max(200) })
          .strict()
          .parse(await readBody(request));
        json(response, 200, await service.respond(body.request, body.model));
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
    });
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
