import { z } from 'zod';

const term = z
  .string()
  .min(1)
  .max(300)
  .refine((s) => !!s.trim());
export const AnalysisSchema = z
  .strictObject({
    start: z.number().int().nonnegative(),
    end: z.number().int().positive(),
    surface: term,
    lemma: term,
    pos: term.optional(),
    expression: z.boolean().optional(),
    sense: term.optional(),
    reading: term.optional(),
    surfaceReading: term.optional(),
    grammar: z.array(term).max(12).default([]),
    alternatives: z.array(term).max(12).default([]),
    attributes: z
      .record(z.string().regex(/^[a-z][a-zA-Z0-9_-]{0,39}$/), term)
      .refine((r) => Object.keys(r).length <= 16)
      .optional(),
  })
  .refine((a) => a.end - a.start === a.surface.length, 'Surface and UTF-16 range must agree.');
export type Analysis = z.infer<typeof AnalysisSchema>;
