import { z } from 'zod';
import { ChartSchema, validateChart } from './chart';
import { PlotSchema, GeometrySchema, validatePlane } from './planes';
import type { BundleState, ChatMessage } from '../domain';

const uuid = z.string().uuid();
const safe = (n: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(n)
    .refine(
      (s) => !/(?:<[/!]?[a-z][^>]*>|(?:javascript|data|https?):|(?![\n\t\r])\p{Cc})/iu.test(s),
      'Unsafe caption',
    );
const option = z.string().regex(/^[a-zA-Z0-9_-]{1,40}$/);
export const QuizSchema = z
  .strictObject({
    question: safe(2000),
    options: z
      .array(z.strictObject({ id: option, label: safe(500) }))
      .min(2)
      .max(6),
  })
  .refine(
    ({ options }) =>
      new Set(options.map((o) => o.id)).size === options.length &&
      new Set(options.map((o) => o.label.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ')))
        .size === options.length,
    'Choose distinct options.',
  );
export const SpecSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('quiz'), data: QuizSchema }),
  z.strictObject({ kind: z.literal('plot'), data: PlotSchema }),
  z.strictObject({ kind: z.literal('geometry'), data: GeometrySchema }),
  z.strictObject({ kind: z.literal('chart'), data: ChartSchema }),
]);
export const ComponentSchema = z
  .strictObject({
    version: z.literal(1),
    kind: z.literal('component'),
    id: uuid,
    callId: z.string().min(1).max(256).regex(/^\S+$/),
    bookId: uuid,
    page: z.number().int().positive(),
    sectionId: uuid.optional(),
    practiceId: uuid.optional(),
    spec: SpecSchema,
  })
  .refine((c) => !c.practiceId || c.spec.kind === 'quiz');
export type Component = z.infer<typeof ComponentSchema>;
export const IntroSchema = safe(1000);
export const PartSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('text'),
    version: z.literal(1),
    text: z.string().trim().min(1).max(100000),
  }),
  ComponentSchema,
]);
export type Part = z.infer<typeof PartSchema>;
export const PartsSchema = z
  .array(PartSchema)
  .min(2)
  .max(13)
  .refine(
    (parts) =>
      parts.some((p) => p.kind === 'component') &&
      parts.at(-1)?.kind === 'text' &&
      parts.filter((p) => p.kind === 'component').length <= 6,
  );
export const InteractionSchema = z.strictObject({
  id: uuid,
  componentId: uuid,
  version: z.literal(1),
  kind: z.enum(['quiz', 'plot', 'geometry', 'chart']),
  at: z.string().datetime(),
  attempt: z.number().int().min(1).max(1000),
  answer: option.optional(),
  values: z
    .record(
      z
        .string()
        .regex(/^[\w.-]{1,60}$/)
        .refine((k) => !['__proto__', 'prototype', 'constructor'].includes(k)),
      z.number().finite().min(-1e9).max(1e9),
    )
    .refine((v) => Object.keys(v).length <= 40)
    .optional(),
});
export type Interaction = z.infer<typeof InteractionSchema>;
export function validEvent(c: Component, e: Interaction) {
  const s = c.spec;
  if (e.componentId !== c.id || s.kind !== e.kind) return false;
  if (s.kind === 'quiz') return !e.values && s.data.options.some((o) => o.id === e.answer);
  return (
    !!e.values &&
    !e.answer &&
    (s.kind === 'chart' ? validateChart(s.data, e.values) : validatePlane(s.data, e.values))
  );
}
export const FeedbackSchema = z
  .strictObject({ component: ComponentSchema, event: InteractionSchema })
  .refine(({ component, event }) => validEvent(component, event));
export function eventSummary(c: Component, e: Interaction) {
  const s = c.spec;
  if (s.kind === 'quiz')
    return 'Answer ' + e.attempt + ' · ' + s.data.options.find((o) => o.id === e.answer)!.label;
  return (
    'Discuss ' +
    (s.data.title ?? s.kind) +
    ' · ' +
    (Object.entries(e.values ?? {})
      .map(([key, v]) => key + ' = ' + v)
      .join(', ') || 'current view')
  );
}
export function findComponent(chat: ChatMessage[], id: string) {
  return chat
    .flatMap((m) => m.parts ?? [])
    .find((p): p is Component => p.kind === 'component' && p.id === id);
}
export function validateInteractions(s: BundleState, issue: (reason: string) => void) {
  const seen = new Set(s.chat.map((m) => m.id)),
    components = new Map<string, Component>(),
    counts = new Map<string, number>();
  for (const m of s.chat) {
    const calls = new Set<string>();
    if (
      m.parts &&
      (m.role !== 'assistant' ||
        !m.replyToMessageId ||
        m.parts
          .filter((p) => p.kind === 'text')
          .map((p) => p.text)
          .join('\n\n') !== m.content)
    )
      issue('Invalid ordered tutor reply.');
    for (const c of m.parts ?? []) {
      if (c.kind !== 'component') continue;
      if (
        c.bookId !== s.book.id ||
        c.page !== m.pageNumber ||
        c.page > s.book.pageCount ||
        seen.has(c.id) ||
        calls.has(c.callId)
      )
        issue('Invalid or duplicate educational component.');
      if (
        c.practiceId &&
        !s.practice?.some(
          (p) =>
            p.id === c.practiceId &&
            p.page === c.page &&
            c.spec.kind === 'quiz' &&
            p.question === c.spec.data.question,
        )
      )
        issue('Invalid component exercise.');
      calls.add(c.callId);
      seen.add(c.id);
      components.set(c.id, c);
    }
    const e = m.interaction;
    if (!e) continue;
    const c = components.get(e.componentId),
      attempt = (counts.get(e.componentId) ?? 0) + 1;
    if (
      !c ||
      m.role !== 'user' ||
      m.pageNumber !== c.page ||
      m.createdAt !== e.at ||
      seen.has(e.id) ||
      e.attempt !== attempt ||
      !validEvent(c, e) ||
      m.content !== eventSummary(c, e)
    )
      issue('Invalid submitted interaction.');
    if (
      c?.practiceId &&
      !s.practice
        ?.find((p) => p.id === c.practiceId)
        ?.attempts.some((a) => a.messageId === m.id && a.answer === m.content)
    )
      issue('Missing linked practice attempt.');
    counts.set(e.componentId, attempt);
    seen.add(e.id);
  }
}
