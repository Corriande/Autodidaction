import { z } from 'zod';
import type { Anchor, Subject } from './model';
const id = z.string().uuid();
const count = z.number().int().positive().max(1_000_000);
const text = z.string().trim().min(1).max(2000);
export const generatedPair = z.strictObject({
  front: text,
  back: text,
  quote: z
    .string()
    .min(1)
    .max(500)
    .refine((t) => !!t.trim()),
});
export function jobSchema(anchor: typeof import('./model').AnchorSchema) {
  return z.strictObject({
    id,
    source: id,
    version: z.string().regex(/^[0-9a-f]{64}$/),
    first: count,
    last: count,
    route: z.string().trim().min(1).max(300),
    sections: z
      .array(
        z.strictObject({
          page: count,
          part: count,
          total: count,
          status: z.enum(['ready', 'skipped', 'failed']),
          rows: z.array(generatedPair.extend({ id, anchor })).max(4),
          accepted: z.array(id).max(4),
        }),
      )
      .max(50_000),
  });
}
export type Job = z.infer<ReturnType<typeof jobSchema>>;
export type Section = Job['sections'][number];

export function validateJobs(s: Subject, check: (a: Anchor) => void, fail: (msg: string) => void) {
  const used = new Set([
    s.id,
    ...[s.cards, s.notes, s.concepts, s.sources, s.goals, s.attempts, s.reviews].flatMap((list) =>
      list.map((t) => t.id),
    ),
  ]);
  const cards = new Set(s.cards.map((c) => c.id)),
    accepted = new Set<string>();
  const sources = new Map(s.sources.map((t) => [t.id, t]));
  for (const j of s.jobs) {
    const source = sources.get(j.source);
    if (
      used.has(j.id) ||
      source?.kind !== 'pdf' ||
      source.version !== j.version ||
      j.first > j.last ||
      j.last > source.pages
    )
      fail('Invalid PDF draft scope.');
    used.add(j.id);
    const parts = new Set<string>(),
      counts = new Map<number, number>();
    for (const step of j.sections) {
      const key = step.page + '/' + step.part;
      if (
        parts.has(key) ||
        step.page < j.first ||
        step.page > j.last ||
        step.part > step.total ||
        (counts.get(step.page) ?? step.total) !== step.total
      )
        fail('Invalid PDF draft range.');
      parts.add(key);
      counts.set(step.page, step.total);
      const size = step.rows.length + step.accepted.length;
      if (size > 4 || (step.status !== 'ready' && size))
        fail('Unexpected drafts in a PDF section.');
      for (const row of step.rows) {
        check(row.anchor);
        if (
          used.has(row.id) ||
          row.anchor.source !== j.source ||
          row.anchor.version !== j.version ||
          row.anchor.page !== step.page ||
          row.anchor.quote !== row.quote
        )
          fail('Invalid PDF draft reference.');
        used.add(row.id);
      }
      for (const k of step.accepted) {
        if (!cards.has(k) || accepted.has(k)) fail('Invalid approved card reference.');
        accepted.add(k);
      }
    }
  }
}
