import { z } from 'zod';

const page = z.number().int().positive();
const when = z.string().datetime({ offset: false });
const id = z.string().uuid();
const evidence = z.string().trim().min(1).max(12000);
export const ExerciseSourceSchema = z.strictObject({
  page,
  endPage: page.optional(),
  number: z.string().regex(/^\d{1,6}(?:\.\d{1,6}){0,3}[a-z]?$/i),
  question: evidence,
  solution: z.strictObject({ page, text: evidence }).optional(),
});
export const PracticeSchema = z
  .array(
    ExerciseSourceSchema.extend({
      version: z.literal(1),
      id,
      bookId: id,
      createdAt: when,
      completedAt: when.optional(),
      attempts: z
        .array(
          z.strictObject({
            id,
            answer: evidence,
            at: when,
            difficulty: z.number().int().min(1).max(5).optional(),
            messageId: id.optional(),
          }),
        )
        .max(1000),
    }),
  )
  .max(5000);
export type Exercise = z.infer<typeof PracticeSchema>[number];

export function validatePractice(state: {
  book: { id: string; pageCount: number };
  practice?: Exercise[];
  chat: { id: string; role: string }[];
  notes: { id: string }[];
  reviews: { id: string }[];
  highlights: { id: string }[];
  preferences: { id: string }[];
}): void {
  if (!state.practice) return;
  const seen = new Set(
    [
      ...state.chat,
      ...state.notes,
      ...state.reviews,
      ...state.preferences,
      ...state.highlights,
    ].map((r) => r.id),
  );
  const submitted = new Set<string>();
  const sources = new Set<string>();
  const users = new Set(state.chat.filter((m) => m.role === 'user').map((m) => m.id));
  for (const item of state.practice) {
    const ref = item.page + '#' + item.number.toLowerCase();
    if (
      item.bookId !== state.book.id ||
      item.page > state.book.pageCount ||
      (item.endPage !== undefined &&
        (item.endPage < item.page ||
          item.endPage > state.book.pageCount ||
          item.endPage - item.page > 3)) ||
      (item.solution && item.solution.page > state.book.pageCount)
    )
      throw new Error('Invalid practice source.');
    if (seen.has(item.id) || sources.has(ref)) throw new Error('Duplicate practice record.');
    seen.add(item.id);
    sources.add(ref);
    for (const attempt of item.attempts) {
      if (seen.has(attempt.id)) throw new Error('Duplicate practice attempt.');
      seen.add(attempt.id);
      if (attempt.messageId) {
        if (submitted.has(attempt.messageId) || !users.has(attempt.messageId))
          throw new Error('Invalid practice submission reference.');
        submitted.add(attempt.messageId);
      }
    }
  }
}
