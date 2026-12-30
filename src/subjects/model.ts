import { jobSchema, validateJobs } from './generationSchema';
import { mixedSchema, validateMixed, problemResultSchema } from './mixedSchema';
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
  detached: z.literal(true).optional(),
  units: z.number().int().positive().max(1000000).optional(),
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
  locatorOnly: z.literal(true).optional(),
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
  evidenceIds: z.array(id).max(3).optional(),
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
const distinct = (values: string[]) => new Set(values).size === values.length;
const side = z.strictObject({
  text: z.string().trim().min(1).max(8000),
  alternatives: z.array(title).max(24).refine(distinct),
  image: z
    .string()
    .max(700000)
    .regex(/^data:image\/(png;base64,iVBORw0KGgo|webp;base64,UklGR)[A-Za-z0-9+/]+=*$/)
    .optional(),
  open: z.boolean().optional(),
});
export const CardSchema = z.strictObject({
  id,
  revision: z.number().int().positive(),
  front: side,
  back: side,
  decks: z.array(title).max(40).refine(distinct),
  concepts: z.array(id).max(64).refine(distinct),
  forms: z.array(id).max(64).refine(distinct),
  notes: z.array(id).max(64).refine(distinct).optional(),
  anchor: AnchorSchema.optional(),
  origin: memo.optional(),
});
export type Card = z.infer<typeof CardSchema>;
export type Side = z.infer<typeof side>;
const attempt = z.strictObject({
  problemResult: problemResultSchema.optional(),
  cardResult: z
    .strictObject({
      session: id,
      card: CardSchema,
      mode: z.enum(['standard', 'matching', 'typed']),
      side: z.enum(['front', 'back']),
      errors: z.number().int().nonnegative(),
      rating: title.optional(),
      elapsedMs: z.number().nonnegative().optional(),
    })
    .optional(),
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
  mixed: mixedSchema(AnchorSchema).optional(),
  jobs: array(jobSchema(AnchorSchema)),
  cards: array(CardSchema),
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
  if (a.locatorOnly)
    return (
      source.kind === 'text' &&
      !!source.detached &&
      a.quote === undefined &&
      !a.page &&
      !a.region &&
      a.start !== undefined &&
      a.end !== undefined &&
      a.start < a.end &&
      a.end <= (source.units ?? 0)
    );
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
    (source.removed ||
      (source.detached && !source.text && a.end <= (source.units ?? 0)) ||
      source.text?.slice(a.start, a.end) === a.quote)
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
  for (const group of [s.sources, s.concepts, s.notes, s.cards, s.attempts, s.goals, s.reviews])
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
      (t.kind === 'text' && !t.removed && !t.text && !(t.detached && t.units)) ||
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
      n.evidenceIds?.some((k) => !attempts.has(k)) ||
      n.links?.some((k) => !concepts.has(k)) ||
      n.basis?.some((b) => !notes.has(b.note) || b.note === n.id)
    )
      fail('Invalid observation dependency.');
  const cards = new Map(s.cards.map((c) => [c.id, c]));
  const forms = new Map(s.lexicon.flatMap((e) => e.forms.map((f) => [f.id, e.concept] as const)));
  function validateCard(card: Card) {
    if (card.anchor) check(card.anchor);
    if (
      card.notes?.some((k) => !notes.has(k)) ||
      card.concepts.some((k) => !concepts.has(k)) ||
      card.forms.some((k) => !card.concepts.includes(forms.get(k) ?? ''))
    )
      fail('Invalid card reference.');
  }
  validateJobs(s, check, fail);
  validateMixed(s, check, fail);
  s.cards.forEach(validateCard);
  for (const a of s.attempts)
    if (a.cardResult) {
      const { card } = a.cardResult;
      validateCard(card);
      const live = cards.get(card.id);
      if (
        !live ||
        live.revision < card.revision ||
        (live.revision === card.revision && JSON.stringify(live) !== JSON.stringify(card))
      )
        fail('Missing or inconsistent card revision.');
    }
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
  reader?: import('../reader/PdfReader').PdfReader;
  book?: BundleData;
  commit: (edit: (draft: Subject) => void) => Promise<void>;
  jump: (a: Anchor) => void;
  ask: (message: string, concept?: string) => void;
  notify: (message: string) => void;
}

export function permittedAttempt(s: Subject, a: Attempt) {
  return (
    allowed(s, a.anchor) &&
    !a.cardResult?.card.notes?.some((k) => !s.notes.some((n) => n.id === k && readable(s, n)))
  );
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
    if (
      record.evidenceIds?.some((k) => {
        const entry = s.attempts.find((a) => a.id === k);
        return (
          !entry ||
          !allowed(s, entry.anchor) ||
          entry.cardResult?.card.notes?.some(
            (key) => !s.notes.some((n) => n.id === key && n.enabled && allowed(s, n.anchor)),
          )
        );
      })
    )
      return false;
    if (record.attempt) {
      const a = s.attempts.find((x) => x.id === record.attempt);
      if (!a || !allowed(s, a.anchor)) return false;
      for (const k of a.cardResult?.card.notes ?? []) {
        const linked = s.notes.find((row) => row.id === k);
        if (!linked) return false;
        pending.push(linked);
      }
    }
    for (const ref of record.basis ?? []) {
      const parent = byId?.get(ref.note) ?? s.notes.find((r) => r.id === ref.note);
      if (!parent || parent.corrections.length !== ref.revision) return false;
      pending.push(parent);
    }
  }
  return true;
}
