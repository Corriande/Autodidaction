import { z } from 'zod';
import type { BundleState } from '../domain';

const privateToken =
  /(?:https?:|:\/\/|www\.|@|(?:^|\s)[~/.\\]|[\\/]|\b(?:token|secret|api[ _-]?key|bearer|password|authorization|sk-[\w-]+|localhost|private note|my (?:name|email|address|phone|preference))\b|\d{7,}|(?:\d[\s().+-]*){9}|[\da-f]{8}-[\da-f-]{20,}|[a-z0-9_-]{36,})/iu;
export const QuerySchema = z
  .string()
  .trim()
  .min(3)
  .max(140)
  .refine(
    (q) =>
      !privateToken.test(q) &&
      !/[\p{Cc}\p{Cf}<>{}`"=|]/u.test(q) &&
      q.split(/\s+/).length <= 18 &&
      /\p{L}/u.test(q),
    'Use a short public topic without names, pasted passages, paths, credentials or links.',
  );
export const SearchArgs = z.strictObject({
  query: QuerySchema,
  maxResults: z.number().int().min(1).max(5),
});
export function safeExternalUrl(input: string) {
  if (!/^https?:\/\/[^/]/i.test(input) || /[\s\p{Cc}\p{Cf}<>"\\]|%(?:0a|0d|00)/iu.test(input))
    return false;
  try {
    const u = new URL(input),
      h = u.hostname.replace(/\.$/, '');
    return (
      !u.username &&
      !u.password &&
      h.includes('.') &&
      !h.endsWith('.local') &&
      !h.endsWith('.localhost') &&
      !/^(?:127\.|0\.|169\.254\.|10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[0-1])\.|22[4-9]\.|23\d\.|24\d\.|25\d\.)/.test(
        h,
      ) &&
      !Array.from(u.searchParams.keys()).some((k) =>
        /^(?:key|access_token|token|api_?key|authorization|password|secret|sig|signature)$/i.test(
          k,
        ),
      )
    );
  } catch {
    return false;
  }
}
const id = z.string().regex(/^S[1-5]$/);
const plain = (max: number) =>
  z
    .string()
    .min(1)
    .max(max)
    .refine((s) => s.trim().length > 0 && !/\p{Cf}/u.test(s));
export const SourceSchema = z.strictObject({
  id,
  title: plain(250).optional(),
  url: z.string().max(2048).refine(safeExternalUrl),
  snippet: plain(700).optional(),
  date: plain(80).optional(),
});
export const SearchResultSchema = z
  .strictObject({
    version: z.literal(1),
    id: z.string().uuid(),
    route: z.enum(['brave', 'openai', 'claude', 'gemini']),
    at: z.string().datetime(),
    status: z.enum(['ok', 'empty']),
    sources: z.array(SourceSchema).max(5),
    synthesis: plain(4000).optional(),
    limitation: plain(300).optional(),
    spans: z
      .array(
        z.strictObject({
          sourceId: id,
          start: z.number().int().nonnegative(),
          end: z.number().int().positive(),
        }),
      )
      .max(30)
      .optional(),
  })
  .refine(
    (r) =>
      new Set(r.sources.map((x) => x.id)).size === r.sources.length &&
      (r.status === 'ok') === r.sources.length > 0 &&
      (!r.spans ||
        r.spans.every(
          (s) =>
            !!r.synthesis &&
            s.start < s.end &&
            s.end <= r.synthesis.length &&
            r.sources.some((x) => x.id === s.sourceId),
        )),
    'Invalid external source or citation range.',
  );
export type SearchResult = z.infer<typeof SearchResultSchema>;
const callId = z.string().regex(/^\S{1,256}$/);
export const RetrievalSchema = z.strictObject({
  callId,
  query: QuerySchema,
  maxResults: z.number().int().min(1).max(5),
  result: SearchResultSchema.optional(),
});
export const WebEvidenceSchema = z
  .strictObject({ callId, result: SearchResultSchema, citedIds: z.array(id).max(5) })
  .refine(
    (w) =>
      new Set(w.citedIds).size === w.citedIds.length &&
      w.citedIds.every((id) => w.result.sources.some((s) => s.id === id)),
  );
export type WebEvidence = z.infer<typeof WebEvidenceSchema>;

const normalize = (v: string) =>
  v
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
export function checkQuery(input: string, state: BundleState, source: string) {
  const parsed = QuerySchema.safeParse(input);
  if (!parsed.success)
    throw Error(
      'Use a short public topic without names, copied passages, links, paths or credentials.',
    );
  const q = normalize(parsed.data);
  const sensitive = [
    ...state.notes.flatMap((n) => [n.title, n.body]),
    ...state.preferences.map((p) => p.text),
    ...state.highlights.map((h) => h.userNote),
    ...(state.practice ?? []).flatMap((e) => e.attempts.map((a) => a.answer)),
  ];
  const shared = (a: string, b: string, n: number) => {
    const words = a.split(' ');
    return words.some(
      (_, i) =>
        i + n <= words.length &&
        (' ' + b + ' ').includes(' ' + words.slice(i, i + n).join(' ') + ' '),
    );
  };
  if (
    !q ||
    sensitive.some((v) => {
      const s = normalize(v ?? '');
      return s.length >= 5 && (q.includes(s) || shared(q, s, 5));
    }) ||
    shared(q, normalize(source), 9) ||
    state.chat.slice(-30).some((m) => shared(q, normalize(m.content.slice(0, 4000)), 10))
  )
    throw Error(
      'This looks like private learning data or a copied passage. Choose a shorter public topic.',
    );
  return parsed.data;
}
export function citations(message: string, result: SearchResult) {
  const tags = new Set(Array.from(message.matchAll(/\[(S[1-5])\]/g), (m) => m[1]));
  return result.sources.filter((s) => tags.has(s.id)).map((s) => s.id);
}
export function validateWeb(state: BundleState, issue: (message: string) => void) {
  const seen = new Set<string>();
  for (const m of state.chat) {
    const w = m.web;
    if (!w) continue;
    if (
      m.role !== 'assistant' ||
      !m.replyToMessageId ||
      seen.has(w.callId) ||
      seen.has(w.result.id) ||
      citations(m.content, w.result).join() !== w.citedIds.join()
    )
      issue('Invalid retrieval reference.');
    seen.add(w.callId);
    seen.add(w.result.id);
  }
}
