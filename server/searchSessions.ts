import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import type { ConfiguredTutor } from './adapters';
import { ProviderError } from './provider';
import { retrieve } from './search';
import { SearchArgs, type SearchResult } from '../src/search/contracts';

const setup = z.discriminatedUnion('mode', [
  z.strictObject({
    mode: z.literal('brave'),
    apiKey: z
      .string()
      .trim()
      .min(1)
      .max(4096)
      .regex(/^[!-~]+$/),
  }),
  z.strictObject({ mode: z.literal('native'), tutorHandle: z.string().uuid() }),
]);
const handleOnly = z.strictObject({ handle: z.string().uuid() });
type Runner = (query: string, maxResults: number, signal: AbortSignal) => Promise<SearchResult>;
export function createSearchSessions(
  resolve: (id: string) => ConfiguredTutor,
  http: typeof fetch = fetch,
) {
  const sessions = new Map<
    string,
    { timer: NodeJS.Timeout; run: Runner; active?: AbortController }
  >();
  function release(handle: string) {
    const entry = sessions.get(handle);
    if (entry) {
      entry.active?.abort();
      clearTimeout(entry.timer);
      sessions.delete(handle);
    }
  }
  return async (action: string, body: unknown, signal: AbortSignal) => {
    signal.throwIfAborted();
    if (action === 'test' || action === 'use') {
      const config = setup.parse(body);
      if (config.mode === 'native' && !resolve(config.tutorHandle).nativeSearch)
        throw new ProviderError(
          'This model or sign-in route does not offer verified isolated search.',
          400,
        );
      const run: Runner = (query, maxResults, signal) => {
        if (config.mode === 'brave')
          return retrieve(
            { route: 'brave', apiKey: config.apiKey, query, maxResults },
            signal,
            http,
          );
        const native = resolve(config.tutorHandle).nativeSearch;
        if (!native) throw new ProviderError('Choose a supported native search model.', 400);
        return native(query, maxResults, signal);
      };
      if (action === 'test') {
        const result = await run('linear algebra vector addition', 1, signal);
        if (!result.sources.length)
          throw new ProviderError('Search returned no usable citations.', 502);
        return { verified: true };
      }
      if (sessions.size >= 32)
        throw new ProviderError('Too many search sessions. Release an unused connection.', 429);
      const handle = randomUUID();
      const timer = setTimeout(() => release(handle), 12 * 60 * 60 * 1000).unref();
      sessions.set(handle, { timer, run });
      return { handle };
    }
    if (action === 'release') {
      release(handleOnly.parse(body).handle);
      return { ok: true };
    }
    if (action !== 'run') throw new ProviderError('Unknown search operation.', 404);
    const { handle, query, maxResults } = SearchArgs.extend(handleOnly.shape).parse(body);
    const entry = sessions.get(handle);
    if (!entry) throw new ProviderError('Search session expired. Reconnect in Models.', 401);
    if (entry.active) throw new ProviderError('A search is already in progress.', 409);
    const ctrl = (entry.active = new AbortController());
    entry.timer.refresh();
    const scoped = AbortSignal.any([signal, ctrl.signal]);
    try {
      const result = await entry.run(query, maxResults, scoped);
      scoped.throwIfAborted();
      return result;
    } finally {
      entry.active = undefined;
    }
  };
}
