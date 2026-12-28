import { z } from 'zod';
import { ExerciseSourceSchema } from '../learning/practiceSchema';
import { cardSkill, eligible } from './cardRules';
import type { Anchor, Attempt, Subject } from './model';

const id = z.string().uuid();
export const problemResultSchema = z.strictObject({
  session: id,
  number: ExerciseSourceSchema.shape.number,
  exercise: id.optional(),
});

// Refer to a question in an immutable textbook. Never store a solution
// or an editable copy of a verified question in the session.
export const mixedSchema = (anchor: typeof import('./model').AnchorSchema) =>
  problemResultSchema.extend({
    anchor,
    card: id,
    revision: z.number().int().positive(),
    concept: id.optional(),
    phase: z.enum(['prompt', 'revealed', 'exercise']),
    draft: z.string().max(8000),
    assisted: z.boolean(),
  });
export const problemSkill = 'Textbook application';
export const problemOutcomes = ['Needs practice', 'Completed'] as const;
export const ratings = ['Again', 'Hard', 'Good', 'Easy'] as const;

export function validOutcome(result: NonNullable<Attempt['cardResult']>, outcome: string) {
  const { mode, rating, errors } = result;
  return (
    Number.isSafeInteger(errors) &&
    errors >= 0 &&
    (outcome === 'skipped'
      ? mode !== 'matching' && rating === undefined
      : mode === 'standard'
        ? outcome === 'rated' && ratings.some((v) => v === rating)
        : outcome === 'correct' && rating === undefined)
  );
}

export function validateMixed(s: Subject, check: (a: Anchor) => void, fail: (msg: string) => void) {
  const m = s.mixed;
  const seen = new Set<string>();
  const sessions = new Map<string, number>();
  const rated = new Set<string>();
  const removed = new Set(s.sources.filter((t) => t.removed).map((t) => t.id));
  for (const a of s.attempts) {
    if (a.cardResult) {
      const r = a.cardResult;
      sessions.set(r.session, (sessions.get(r.session) ?? 0) + 1);
      if (r.mode === 'standard' && r.side === 'front' && a.outcome === 'rated')
        rated.add(r.session);
      const origin = r.card.anchor;
      if (
        !validOutcome(r, a.outcome) ||
        eligible(r.card, r.mode, r.side) ||
        a.skill !== cardSkill(r.card, r.mode, r.side) ||
        a.concept !== r.card.concepts[0] ||
        (!(origin && removed.has(origin.source) && !a.anchor) &&
          JSON.stringify(a.anchor) !== JSON.stringify(origin))
      )
        fail('Invalid activity result.');
    }
    const p = a.problemResult;
    if (!p) continue;
    if (
      seen.has(p.session) ||
      a.cardResult ||
      a.skill !== problemSkill ||
      !a.answer.trim() ||
      !problemOutcomes.some((value) => a.outcome === value) ||
      !a.anchor?.page ||
      a.anchor.quote ||
      a.anchor.region
    )
      fail('Invalid textbook submission.');
    seen.add(p.session);
  }
  for (const session of seen)
    if (!rated.has(session) || sessions.get(session) !== 1) fail('Missing mixed card result.');
  if (!m) return;
  check(m.anchor);
  const card = s.cards.find((c) => c.id === m.card);
  const submissions = s.attempts.filter((a) => a.cardResult?.session === m.session);
  const first = submissions[0]?.cardResult;
  const validCard =
    first?.mode === 'standard' &&
    first.side === 'front' &&
    first.card.id === m.card &&
    first.card.revision === m.revision;
  if (
    seen.has(m.session) ||
    !card ||
    card.revision < m.revision ||
    !m.anchor.page ||
    m.anchor.region ||
    m.anchor.quote ||
    (m.concept && !s.concepts.some((c) => c.id === m.concept)) ||
    (m.phase === 'exercise'
      ? !validCard || submissions.length !== 1
      : submissions.length !== 0 || m.assisted || m.draft)
  )
    fail('Invalid mixed session.');
}
