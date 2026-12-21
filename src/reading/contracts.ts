import { z } from 'zod';

const page = z.number().int().positive();
export const MarkerSchema = z.strictObject({
  kind: z.enum(['heading', 'concept', 'definition', 'example', 'visual', 'highlight']),
  text: z.string().trim().min(1).max(500),
});
export const MapToolSchema = z.strictObject({ page, items: z.array(MarkerSchema).min(1).max(8) });
export const SectionContextSchema = z.strictObject({
  id: z.string().max(300),
  title: z.string().max(1000),
  start: page,
  end: page,
  cursor: page,
  provisional: z.boolean(),
  progress: z.enum(['reading', 'skipped', 'finished']),
  prepared: z.number().int().nonnegative(),
  limitations: z.array(z.string().max(300)).max(8),
  items: z.array(MarkerSchema).max(8),
  questions: z
    .array(
      z.strictObject({
        number: z.string().max(60),
        question: z.string().max(2000),
        page,
        solutionStatus: z.string().max(40),
      }),
    )
    .max(4),
});
export type SectionContext = z.infer<typeof SectionContextSchema>;
export type Markers = z.infer<typeof MapToolSchema>;
