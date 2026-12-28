import { z } from 'zod';
import { newId, RegionSchema, type BundleData } from '../domain';
import { scheduleReview } from '../learning/scheduler';
import { EntrySchema, OccurrenceSchema, validateLexicon } from './lexicalSchema';

export const id = z.string().uuid();
export const title = z.string().trim().min(1).max(300);
const hash = z.string().regex(/^[a-f0-9]{64}$/);
export const SourceSchema = z.strictObject({
  id,
  title,
  kind: z.enum(['pdf', 'text']),
  version: hash,
  enabled: z.boolean(),
  omitted: z.literal(true).optional(),
  removed: z.boolean().optional(),
  author: title.optional(),
  pages: z.number().int().positive().max(1000000),
  text: z.string().min(1).max(1000000).optional(),
  url: z
    .string()
    .url()
    .max(2048)
    .refine((s) => {
      if (!URL.canParse(s)) return false;
      const u = new URL(s);
      return (
        ['http:', 'https:'].includes(u.protocol) &&
        !u.username &&
        !u.password &&
        !u.search &&
        !u.hash
      );
    })
    .optional(),
});
export const AnchorSchema = z.strictObject({
  source: id,
  version: hash,
  page: z.number().int().positive().optional(),
  start: z.number().int().nonnegative().optional(),
  end: z.number().int().positive().optional(),
  quote: z.string().min(1).max(12000).optional(),
  region: RegionSchema.optional(),
});
const concept = z.strictObject({
  id,
  label: title,
  aliases: z.array(title).max(100),
  anchors: z.array(AnchorSchema),
  mergedInto: id.optional(),
});
const memo = z.string().trim().min(1).max(8000);
const note = z.strictObject({
  id,
  basis: z
    .array(z.strictObject({ note: id, revision: z.number().int().nonnegative() }))
    .max(6)
    .optional(),
  createdAt: z.string().datetime().optional(),
  text: memo,
  concept: id.optional(),
  anchor: AnchorSchema.optional(),
  links: z.array(id).max(24).optional(),
  kind: z.enum(['learner', 'interpretation', 'sentence']),
  corrections: z.array(memo),
  enabled: z.boolean(),
  attempt: id.optional(),
  origin: z.string().max(4000).optional(),
});
const goal = z.strictObject({ id, title, concepts: z.array(id), archived: z.boolean() });
const attempt = z.strictObject({
  id,
  concept: id.optional(),
  skill: title,
  answer: z.string().max(8000),
  outcome: title,
  assisted: z.boolean(),
  at: z.string().datetime(),
  anchor: AnchorSchema.optional(),
});
const review = z.strictObject({
  id,
  concept: id,
  skill: title,
  reason: memo,
  priority: z.number().min(0).max(1),
  at: z.string().datetime(),
  due: z.string().datetime().optional(),
  attempt: id.optional(),
});
const array = <T extends z.ZodType>(t: T) => z.array(t).max(50000).default([]);
const shape = z.strictObject({
  version: z.literal(1),
  id,
  name: title,
  rev: z.number().int().nonnegative(),
  sources: array(SourceSchema),
  concepts: array(concept),
  lexicon: array(EntrySchema),
  occurrences: array(OccurrenceSchema.extend({ anchor: AnchorSchema })),
  notes: array(note),
  goals: array(goal),
  attempts: array(attempt),
  reviews: array(review),
  receipts: array(z.string().min(1).max(500)),
});
export type Subject = z.infer<typeof shape>;
export type Source = z.infer<typeof SourceSchema>;
export type Anchor = z.infer<typeof AnchorSchema>;
export type Concept = z.infer<typeof concept>;
export type Observation = z.infer<typeof note>;
export type Goal = z.infer<typeof goal>;
export type Attempt = z.infer<typeof attempt>;
export type Review = z.infer<typeof review>;
export function canonical(s: Subject, key: string) {
  const seen = new Set<string>();
  while (true) {
    if (seen.has(key)) throw Error('Circular concept link.');
    seen.add(key);
    const next = s.concepts.find((c) => c.id === key)?.mergedInto;
    if (!next) return key;
    key = next;
  }
}
export const current = (n: Observation) => n.corrections.at(-1) ?? n.text;
export function validAnchor(source: Source | undefined, a: Anchor) {
  if (!source || source.version !== a.version || source.id !== a.source) return false;
  if (source.kind === 'pdf')
    return !!a.page && a.page <= source.pages && a.start === undefined && a.end === undefined;
  return (
    !a.page &&
    !a.region &&
    a.start !== undefined &&
    a.end !== undefined &&
    a.start < a.end &&
    !!a.quote &&
    a.end - a.start === a.quote.length &&
    (source.removed || source.text?.slice(a.start, a.end) === a.quote)
  );
}
export function allowed(s: Subject, a?: Anchor): boolean {
  if (!a) return true;
  const source = s.sources.find((t) => t.id === a.source);
  return !!source?.enabled && !source.removed && !!validAnchor(source, a);
}
export const SubjectSchema = shape.superRefine((s, ctx) => {
  const fail = (message: string) => ctx.addIssue({ code: 'custom', message });
  const keys = new Set([s.id]);
  for (const group of [s.sources, s.concepts, s.notes, s.attempts, s.goals, s.reviews])
    for (const item of group) {
      if (keys.has(item.id)) fail('Duplicate record ID.');
      keys.add(item.id);
    }
  if (new Set(s.receipts).size !== s.receipts.length) fail('Duplicate approval.');
  const sources = new Map(s.sources.map((r) => [r.id, r]));
  const concepts = new Set(s.concepts.map((r) => r.id)),
    attempts = new Set(s.attempts.map((r) => r.id));
  const check = (a: Anchor) => {
    if (!validAnchor(sources.get(a.source), a)) fail('Invalid source location.');
  };
  validateLexicon(s, keys, concepts, check, fail);
  for (const t of s.sources) {
    if (
      (t.omitted && !t.removed) ||
      (t.removed && (t.enabled || t.text || t.url || t.author)) ||
      (t.kind === 'text' && !t.removed && !t.text) ||
      (t.kind === 'pdf' && t.text)
    )
      fail('Invalid source contents.');
  }
  for (const c of s.concepts) {
    if (c.mergedInto) {
      if (!concepts.has(c.mergedInto)) fail('Missing merge target.');
      try {
        canonical(s, c.id);
      } catch {
        fail('Circular concept link.');
      }
    }
    c.anchors.forEach(check);
  }
  for (const g of s.goals)
    if (g.concepts.some((k) => !concepts.has(k))) fail('Missing goal concept.');
  for (const n of [...s.notes, ...s.reviews, ...s.attempts]) {
    if (n.concept && !concepts.has(n.concept)) fail('Missing concept.');
    if ('anchor' in n && n.anchor) check(n.anchor);
    if ('attempt' in n && n.attempt && !attempts.has(n.attempt)) fail('Missing attempt.');
  }
  const notes = new Set(s.notes.map((n) => n.id));
  for (const n of s.notes)
    if (
      n.links?.some((k) => !concepts.has(k)) ||
      n.basis?.some((b) => !notes.has(b.note) || b.note === n.id)
    )
      fail('Invalid observation dependency.');
  for (const r of s.reviews)
    if (scheduleReview(r.priority, r.at) !== r.due)
      fail('Review date does not match the priority.');
});
export const newSubject = (name: string): Subject =>
  SubjectSchema.parse({ version: 1, id: newId(), name, rev: 0 });
export interface SubjectProps {
  subject: Subject;
  anchor?: Anchor;
  passage: string;
  source?: Source;
  book?: BundleData;
  commit: (edit: (draft: Subject) => void) => Promise<void>;
  jump: (a: Anchor) => void;
  ask: (message: string, concept?: string) => void;
  notify: (message: string) => void;
}

export function readable(s: Subject, n: Observation): boolean {
  const byId = n.basis?.length ? new Map(s.notes.map((r) => [r.id, r])) : undefined;
  const seen = new Set<string>();
  const pending = [n];
  while (pending.length) {
    const record = pending.pop()!;
    if (seen.has(record.id)) continue;
    seen.add(record.id);
    if (!record.enabled || !allowed(s, record.anchor)) return false;
    if (record.attempt) {
      const a = s.attempts.find((x) => x.id === record.attempt);
      if (!a || !allowed(s, a.anchor)) return false;
    }
    for (const ref of record.basis ?? []) {
      const parent = byId?.get(ref.note);
      if (!parent || parent.corrections.length !== ref.revision) return false;
      pending.push(parent);
    }
  }
  return true;
}
