import { z } from 'zod';
import type { ChatBook, Thread } from './chatModel';
import { continuityCandidates, validateSummary, type projectChat } from './chatContext';
import { runPrompt, type PromptId } from './prompts';
import { traceEvent } from './meter';

type Input = ReturnType<typeof projectChat>;
const text = z.string().trim().min(1).max(12000);
export function modules(t: Thread, input: Input): PromptId[] {
  const ids: PromptId[] = ['P01', 'P02'];
  // An unresolved exercise never receives unbounded free text, including after a scope change.
  if (t.attempt || t.memory === 'independent')
    ids.push(/hint|help|suggest|next step/i.test(input.question) ? 'P04' : 'P05');
  else if (input.passage) ids.push('P03');
  return ids;
}
function sample(q: string) {
  if (/\bbasis\b/i.test(q))
    return 'A basis is a linearly independent set of vectors that spans the space. Each vector in that space has exactly one representation using the basis.';
  if (/independen|span|vector/i.test(q))
    return 'A span contains all linear combinations of the vectors. Which directions can you reach with the vectors you have?';
  if (/tuve|tener/i.test(q))
    return 'Tuve is a past form of tener. Ayer places the event in the past.';
  return 'Offline example · What is one concrete case that fits your question? Try varying just one detail. For a tailored explanation, connect a tutor in Models.';
}
export async function tutorTurn(t: Thread, input: Input, signal: AbortSignal, activity: string) {
  const ids = modules(t, input);
  const fields = { signal, activity, subject: t.subject, ids };
  traceEvent({
    surface: 'chat',
    action: 'lookup',
    activity,
    eligible: input.context.length,
    excluded: input.omitted,
  });
  if (ids.includes('P04') || ids.includes('P05')) {
    const hint = ids.includes('P04');
    const geometry = /diagram|geometric|vector|plane|picture|independen/i.test(
      input.question + ' ' + input.context.map((c) => c.text).join(' '),
    );
    const options = hint
      ? [
          'Write down one condition the problem asks you to show. Which definition describes it?',
          'Sketch the directions and label the vectors. What does one nonzero coefficient change in the drawing?',
        ]
      : [
          'Your step is a starting point. Which assumption justifies it? The argument is still open.',
          'A picture can suggest a direction. To check your reasoning, translate the picture into one algebraic condition and explain why it holds.',
        ];
    const attempt = t.attempt ?? null;
    return runPrompt({
      ...fields,
      data: { ...input, attempt, options },
      task: 'Select one permitted coaching option. Return {"choice":0 or 1,"attempt":supplied attempt ID or null}. Do not write a solution, assessment, or completion.',
      offline: () => ({ choice: geometry ? 1 : 0, attempt }),
      validate: (raw) => {
        const x = z
          .strictObject({ choice: z.int().min(0).max(1), attempt: z.string().uuid().nullable() })
          .parse(raw);
        if (x.attempt !== attempt) throw Error('The exercise changed. Retry.');
        return options[x.choice];
      },
    });
  }
  const passage = input.passage;
  if (passage) {
    return runPrompt({
      ...fields,
      data: input,
      task: 'Explain from the supplied excerpt only. Return {"locator":the supplied locator ID,"explanation":string}. Do not invent quotations or page numbers.',
      offline: () => ({ locator: passage.locator, explanation: sample(passage.text) }),
      validate: (raw) => {
        const x = z
          .strictObject({ locator: z.literal(passage.locator), explanation: text })
          .parse(raw);
        if (/\b(?:page|p\.)\s*\d+/i.test(x.explanation))
          throw Error('The excerpt has no verified page reference.');
        return 'Selected excerpt only · Tutor interpretation\n\n' + x.explanation;
      },
    });
  }
  return runPrompt({
    ...fields,
    data: input,
    offline: () => sample(input.question),
    validate: (raw) => text.parse(raw),
  });
}
export async function summarize(
  book: ChatBook,
  t: Thread,
  cross: boolean,
  signal: AbortSignal,
  activity: string,
) {
  const rows = continuityCandidates(book, t, cross);
  if (!rows.length)
    throw Error(
      'No eligible statements in this scope. Check prior learning and retrieval controls.',
    );
  const cutoff = cross ? undefined : t.turns.at(-1);
  traceEvent({ surface: 'chat', action: 'lookup', activity, eligible: rows.length });
  return runPrompt({
    ids: [cross ? 'P19' : 'P18'],
    subject: t.subject,
    signal,
    activity,
    task: 'Select up to four useful statements or unresolved questions for continuity. Return {"ids":[supplied original message IDs]} in priority order. Use only the supplied rows, no new claims or duplicates.',
    data: { cutoff, rows },
    offline: () => ({ ids: rows.slice(0, 4).map((m) => m.id) }),
    validate: (raw) => validateSummary(raw, rows),
  });
}
