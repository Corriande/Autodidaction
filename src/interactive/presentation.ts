import { z } from 'zod';
import type { TutorRequest, TutorResponse } from '../domain';
import { ComponentSchema, IntroSchema, QuizSchema, type Part } from './contracts';
import { ChartSchema, illustrative } from './chart';
import { PlotSchema, GeometrySchema } from './planes';

const definitions = [
  [
    'present_multiple_choice',
    'quiz',
    QuizSchema,
    'Ask one question with 2–6 unique {id,label} options. No correct answer field. Supply practiceId only for the exact saved question.',
  ],
  [
    'plot_functions',
    'plot',
    PlotSchema,
    'Plot real functions of x. Use explicit multiplication, e.g. a*x^2. Declare any parameters. Trig uses radians.',
  ],
  [
    'visualize_vectors',
    'geometry',
    GeometrySchema,
    'Show 2D points, arrows from [x,y] to [x,y], segments or polygons on equal axes.',
  ],
  [
    'present_chart',
    'chart',
    ChartSchema,
    'Bar (nominal x), line or scatter (numeric x). Use numeric y, short inline rows, and accurate provenance.',
  ],
] as const;

// A new component is bound to the observed source, never to a book or page selected by the model.
export const presentations = definitions.map(([name, kind, schema, description]) => {
  const input = z.strictObject({
    spec: schema,
    intro: IntroSchema.optional(),
    ...(kind === 'quiz' ? { practiceId: z.string().uuid().optional() } : {}),
  });
  const parameters = z.toJSONSchema(input, { target: 'draft-7', io: 'input' });
  delete parameters.$schema;
  return {
    operation: 'presentation' as const,
    definition: { name, description, parameters },
    allowed: (r: TutorRequest) => r.purpose === 'chat',
    async dispatch(r: TutorRequest, value: unknown, signal: AbortSignal) {
      signal.throwIfAborted();
      const result = input.safeParse(value);
      if (!result.success) return;
      const { spec, intro, practiceId } = result.data;
      const part = ComponentSchema.safeParse({
        id: crypto.randomUUID(),
        bookId: r.bookId,
        kind: 'component',
        version: 1,
        page: r.pageContext.pageNumber,
        sectionId: r.sectionContext?.id,
        practiceId,
        callId: 'pending',
        spec: { kind, data: spec },
      });
      if (!part.success) return;
      const c = part.data;
      if (
        practiceId &&
        !r.practiceContext?.some(
          (p) =>
            p.id === practiceId &&
            p.page === c.page &&
            c.spec.kind === 'quiz' &&
            p.question === c.spec.data.question,
        )
      )
        return;
      if (c.spec.kind === 'chart' && c.spec.data.provenance !== illustrative) {
        const text =
          c.spec.data.provenance === 'Textbook transcription' ? r.pageContext.text : r.userMessage;
        if (
          !text ||
          !c.spec.data.data.every((row) =>
            Object.values(row).every((v) => text.includes(String(v))),
          )
        )
          return;
      }
      return { component: c, intro };
    },
  };
});
export function withParts(response: TutorResponse, parts: Part[]) {
  if (!parts.length) return response;
  const ordered: Part[] = [...parts, { kind: 'text', text: response.message, version: 1 }];
  return {
    ...response,
    parts: ordered,
    message: ordered
      .filter((p) => p.kind === 'text')
      .map((p) => p.text)
      .join('\n\n'),
  };
}
