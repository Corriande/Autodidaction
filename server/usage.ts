import { AsyncLocalStorage } from 'node:async_hooks';
import { z } from 'zod';

type Pass = {
  at: number;
  input?: number;
  output?: number;
  cached?: number;
  tools: number;
  refused: number;
};
export const dispatches = new AsyncLocalStorage<Pass[]>();
export function beginDispatch() {
  dispatches.getStore()?.push({ at: Date.now(), tools: 0, refused: 0 });
}
export function toolOutcome(ok: boolean) {
  const last = dispatches.getStore()?.at(-1);
  if (last) {
    last.tools++;
    if (!ok) last.refused++;
  }
}
const count = z.int().nonnegative().max(1_000_000_000).optional();
const reported = z.object({
  usage: z.object({
    input_tokens: count,
    output_tokens: count,
    prompt_tokens: count,
    completion_tokens: count,
    total_input_tokens: count,
    total_output_tokens: count,
    input_tokens_details: z.object({ cached_tokens: count }).optional(),
    prompt_tokens_details: z.object({ cached_tokens: count }).optional(),
    cache_read_input_tokens: count,
    cache_creation_input_tokens: count,
  }),
});
// Keep the metric allowlist independent from response parsing. A malformed usage
// report cannot inject diagnostics or destroy an otherwise good reply.
export function observeUsage<T>(value: T): T {
  const last = dispatches.getStore()?.at(-1);
  if (!last) return value;
  const parsed = reported.safeParse(value);
  if (!parsed.success) return value;
  const u = parsed.data.usage;
  let input = u.input_tokens ?? u.prompt_tokens ?? u.total_input_tokens;
  const output = u.output_tokens ?? u.completion_tokens ?? u.total_output_tokens;
  const cached =
    u.input_tokens_details?.cached_tokens ??
    u.prompt_tokens_details?.cached_tokens ??
    u.cache_read_input_tokens;
  if (input !== undefined && u.input_tokens !== undefined)
    input += (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0);
  if (input !== undefined && output !== undefined && (cached === undefined || cached <= input))
    Object.assign(last, { input, output, cached });
  return value;
}
