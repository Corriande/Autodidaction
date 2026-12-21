import { z } from 'zod';
import { BoundarySchema } from './boundary';
import { MapSchema } from './mapping';
import type { BundleState } from '../domain';
const page = z.number().int().positive();
export const PreparedSchema = z.strictObject({
  page,
  text: z.string().max(18000),
  method: z.enum(['embedded', 'primary', 'ocr', 'vision']),
  route: z.string().max(600),
  model: z.string().max(200).optional(),
  at: z.string().datetime(),
  mapVersion: z.literal(1),
  map: MapSchema,
  quality: z.enum(['partial', 'ready']),
  retryable: z.boolean().optional(),
});
export type Prepared = z.infer<typeof PreparedSchema>;
export const WINDOW = 24;
export const ReadingSchema = z.strictObject({
  version: z.literal(1),
  lastFinished: BoundarySchema.optional(),
  lastLeft: BoundarySchema.optional(),
  active: z.strictObject({
    boundary: BoundarySchema,
    cursor: page,
    progress: z.enum(['reading', 'finished', 'skipped']),
    pages: z.array(PreparedSchema).max(WINDOW),
    retiredThrough: z.number().int().nonnegative(),
    pause: z.string().max(500).optional(),
  }),
});
export type Reading = z.infer<typeof ReadingSchema>;
export function validateReading(state: BundleState, issue: (message: string) => void) {
  const r = state.reading;
  if (!r) return;
  const a = r.active,
    b = a.boundary,
    max = state.book.pageCount;
  for (const ref of [b, r.lastFinished, r.lastLeft])
    if (ref && (ref.bookId !== state.book.id || ref.end > max || ref.end < ref.start))
      issue('Invalid section boundary.');
  if (
    a.cursor < b.start ||
    a.cursor > b.end ||
    a.retiredThrough < b.start - 1 ||
    a.retiredThrough > b.end ||
    (a.progress === 'finished' && r.lastFinished?.id !== b.id) ||
    (a.progress === 'skipped' && r.lastLeft?.id !== b.id)
  )
    issue('Invalid reading position or transition.');
  for (const [i, p] of a.pages.entries()) {
    if (
      p.page !== a.retiredThrough + 1 + i ||
      p.page > b.end ||
      (!p.text.trim() && !p.map.limitations.length && !p.map.items.length)
    )
      issue('Invalid preparation coverage.');
    for (const e of p.map.exercises) {
      if (
        e.page < b.start ||
        e.page > p.page ||
        (e.endPage ?? e.page) < p.page ||
        (e.endPage ?? e.page) > max ||
        (e.solution && e.solution.page > max) ||
        (e.status === 'verified') !== !!e.solution
      )
        issue('Invalid exercise or answer reference.');
    }
  }
}
