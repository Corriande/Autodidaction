import { z } from 'zod';
import { AnalysisSchema } from './linguistic';
import type { Anchor, Subject } from './model';

const id = z.string().uuid();
const term = z.string().trim().min(1).max(300);
const language = term.max(80);
const refs = z
  .array(id)
  .max(500)
  .refine((ids) => new Set(ids).size === ids.length);
const form = z.strictObject({
  id,
  item: AnalysisSchema,
  grammar: refs,
  familiar: z.boolean(),
});
export const EntrySchema = z.strictObject({
  concept: id,
  kind: z.enum(['lemma', 'expression', 'grammar']),
  language,
  lemma: term,
  pos: term.optional(),
  description: z.string().trim().min(1).max(1000).optional(),
  familiar: z.boolean(),
  forms: z.array(form).max(10000),
});
export type Entry = z.infer<typeof EntrySchema>;
export const OccurrenceSchema = z.strictObject({
  language,
  concepts: refs,
  forms: refs,
  proposals: z.array(AnalysisSchema).min(1).max(100),
  corrections: z.array(AnalysisSchema).max(100),
});

export function locationKey(o: Subject['occurrences'][number]) {
  return tokenLocation(o.language, o.anchor, o.proposals[0]?.start);
}
export function tokenLocation(language: string, a: Anchor, start: number) {
  // PDF navigation is page-based. Keep repeated tokens distinct within that page.
  return JSON.stringify([language, a.source, a.version, a.page, start, a.region, a.quote]);
}

export function validateLexicon(
  s: Subject,
  keys: Set<string>,
  concepts: Set<string>,
  check: (a: Anchor) => void,
  fail: (message: string) => void,
) {
  const entries = new Map(s.lexicon.map((e) => [e.concept, e]));
  if (entries.size !== s.lexicon.length) fail('Duplicate vocabulary identity.');
  const owners = new Map<string, Entry>();
  for (const e of s.lexicon) {
    if (!concepts.has(e.concept)) fail('Missing vocabulary concept.');
    if (e.kind === 'grammar' && e.forms.length) fail('A grammar concept cannot own forms.');
    for (const f of e.forms) {
      if (keys.has(f.id)) fail('Duplicate form ID.');
      keys.add(f.id);
      owners.set(f.id, e);
      if (
        f.grammar.some(
          (id) => entries.get(id)?.kind !== 'grammar' || entries.get(id)?.language !== e.language,
        )
      )
        fail('Invalid grammar reference.');
    }
  }
  const seen = new Set<string>();
  for (const o of s.occurrences) {
    check(o.anchor);
    const k = locationKey(o);
    if (seen.has(k)) fail('Repeated token location.');
    seen.add(k);
    if (o.concepts.some((id) => entries.get(id)?.language !== o.language))
      fail('Invalid occurrence concept.');
    if (o.forms.some((id) => !o.concepts.includes(owners.get(id)?.concept ?? '')))
      fail('Invalid occurrence form.');
    for (const a of [...o.proposals, ...o.corrections]) {
      if (
        o.anchor.quote !== a.surface ||
        a.start !== o.proposals[0]?.start ||
        (o.anchor.start !== undefined && o.anchor.start !== a.start)
      )
        fail('Analysis does not match its token.');
    }
  }
}
