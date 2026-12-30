import { z } from 'zod';
import { type Subject, allowed, readable, current } from '../subjects/model';
import { type Problem } from './library';
import { runPrompt } from './prompts';
import { options } from './actions';
import { planReview } from '../subjects/concepts';
const field = z.string().trim().min(1).max(300);
export const labels = [
  'Goal',
  'Experience',
  'Strength',
  'Challenge',
  'Teaching style',
  'Interests',
  'Resources',
] as const;
export type Label = (typeof labels)[number];
export const questions: Record<Label, string> = {
  Goal: 'What would you like to be able to do?',
  Experience: 'What have you already tried?',
  Strength: 'What comes easily so far?',
  Challenge: 'Where did you last get stuck?',
  'Teaching style': 'How would you like the tutor to help?',
  Interests: 'Which examples would hold your attention?',
  Resources: 'Which materials or tools do you have?',
};
export function interview(revisit: boolean, label: Label, goal: string, signal: AbortSignal) {
  return runPrompt({
    ids: [revisit ? 'P10' : 'P07'],
    data: { label, goal: revisit ? goal : undefined },
    signal,
    task: 'Ask a single focused interview question about the selected field. Return {"question":"..."}. No profile change.',
    offline: () => ({
      question: revisit && label === 'Goal' ? 'Has your current goal changed?' : questions[label],
    }),
    validate: (value) => z.strictObject({ question: field }).parse(value).question,
  });
}
export type Input = Partial<Record<Label, string>>;
export function profile(input: Input, signal: AbortSignal) {
  const items = Object.entries(input)
    .filter(([, s]) => s.trim())
    .map(([label, value]) => ({ label, value }));
  return runPrompt({
    ids: ['P08'],
    signal,
    data: { items },
    task: 'Select only explicitly stated preferences, preserving verbatim values and labels. Return {"items":[{"label":"...","value":"..."}]}.',
    offline: () => ({ items }),
    validate: (value) => {
      const result = z
        .strictObject({
          items: z
            .array(
              z.strictObject({ label: z.enum(labels), value: z.string().trim().min(1).max(1000) }),
            )
            .max(7),
        })
        .parse(value);
      if (
        new Set(result.items.map((x) => x.label)).size !== result.items.length ||
        result.items.some((x) => input[x.label]?.trim() !== x.value)
      )
        throw Error('Unknown or changed statement. Review the fields manually.');
      return result.items;
    },
  });
}
export function setup(goal: string, signal: AbortSignal) {
  return runPrompt({
    ids: ['P09'],
    signal,
    data: { goal },
    task: 'Suggest one new subject, objective and first tool for this goal. Return {name:string,goal:string,first:"Sources"|"Problem"|"Discuss"}.',
    validate: (x) =>
      z
        .strictObject({
          name: field,
          goal: field,
          first: z.enum(['Sources', 'Problem', 'Discuss']),
        })
        .parse(x),
    offline: () => ({
      name: /spanish|español/i.test(goal)
        ? 'Spanish'
        : /linear|basis|algebra/i.test(goal)
          ? 'Linear algebra'
          : goal.slice(0, 42),
      goal: goal.slice(0, 300),
      first: 'Sources',
    }),
  });
}
export function plan(s: Subject, objective: string, signal: AbortSignal) {
  const tools = options(s)
    .filter((x) => x.available)
    .map((x) => x.tab);
  const materials = s.sources
    .filter((t) => t.enabled && !t.removed)
    .slice(0, 8)
    .map((t) => ({ id: t.id, title: t.title }));
  return runPrompt({
    ids: ['P16'],
    subject: s.id,
    signal,
    data: { objective, tools, materials },
    task: 'Draft 1 to 4 short, feasible study steps with uncertain prerequisites explicit. Only use available tools and listed source IDs. Return {steps:[{goal:string,tool:string,source:string|null}]}.',
    offline: () => ({
      steps: [
        {
          goal: 'Describe the starting point for ' + objective.slice(0, 120),
          tool: 'Notes',
          source: materials[0]?.id ?? null,
        },
        {
          goal: 'Try a fresh example and explain your reasoning',
          tool: 'Problem',
          source: materials[1]?.id ?? null,
        },
      ],
    }),
    validate: (value) => {
      const { steps } = z
        .strictObject({
          steps: z
            .array(
              z.strictObject({ goal: field, tool: field, source: z.string().uuid().nullable() }),
            )
            .min(1)
            .max(4),
        })
        .parse(value);
      if (
        steps.some(
          (x) =>
            !tools.some((k) => k === x.tool) ||
            (x.source && !materials.some((m) => m.id === x.source)),
        )
      )
        throw Error('Unavailable learning step. Choose another material.');
      return steps;
    },
  });
}
export function suggestLink(s: Subject, source: string, signal: AbortSignal) {
  const choices = s.concepts
    .filter((c) => !c.mergedInto)
    .slice(0, 30)
    .map((c) => ({ id: c.id, label: c.label }));
  const title = s.sources.find((t) => t.id === source && t.enabled && !t.removed)?.title;
  if (!title || !choices.length)
    throw Error('Choose an available material and add a concept first.');
  return runPrompt({
    ids: ['P12'],
    subject: s.id,
    signal,
    data: { choices, title },
    task: 'Suggest at most one candidate within these concepts. Return {id:string|null} and abstain if ambiguous.',
    offline: () => {
      const matches = choices.filter((x) => title.toLowerCase().includes(x.label.toLowerCase()));
      return { id: matches.length === 1 ? matches[0].id : null };
    },
    validate: (x) =>
      z
        .strictObject({
          id: z
            .string()
            .uuid()
            .nullable()
            .refine((id) => !id || choices.some((c) => c.id === id)),
        })
        .parse(x).id,
  });
}
export function selectedExample(s: Subject) {
  return s.notes.find((n) => n.kind === 'sentence' && readable(s, n) && allowed(s, n.anchor));
}
export function discovery(a: Subject, b: Subject, signal: AbortSignal) {
  const pair = [a, b].map(selectedExample);
  const rows = pair.flatMap((n) => (n ? [{ id: n.id, example: current(n).slice(0, 400) }] : []));
  if (a.id === b.id || rows.length !== 2 || rows[0].id === rows[1].id)
    throw Error('Choose separate subjects with two distinct, permitted sentences.');
  return runPrompt({
    ids: ['P24'],
    signal,
    data: rows,
    task: 'Select an exploratory comparison, never a factual link. Return {angle:"compare"|"contrast"|"none",examples:[firstId,secondId]}.',
    offline: () => ({ angle: 'contrast', examples: rows.map((x) => x.id) }),
    validate: (value) => {
      const x = z
        .strictObject({
          angle: z.enum(['compare', 'contrast', 'none']),
          examples: z.array(z.string()).length(2),
        })
        .parse(value);
      if (!x.examples.every((id, i) => rows[i].id === id)) throw Error('Unrecognized example.');
      return x.angle === 'none'
        ? ''
        : (x.angle === 'contrast'
            ? 'Where does the analogy break down'
            : 'What relationship could I test') +
            ' between these examples? ' +
            rows.map((x) => x.example).join(' / ');
    },
  });
}
export function submitWork(
  s: Subject,
  p: Problem,
  text: string,
  assisted: boolean,
  at: string,
  reason: string,
) {
  if (!text.trim() || s.id !== p.subject || !s.concepts.some((c) => c.id === p.concept))
    throw Error('Choose an active question and enter your reasoning.');
  const old = s.attempts.find((a) => a.id === p.id);
  if (old) {
    if (old.answer !== text || old.assisted !== assisted)
      throw Error('This attempt was already submitted.');
    return;
  }
  const skill = 'Written reasoning';
  s.attempts.push({
    id: p.id,
    concept: p.concept,
    answer: text,
    at,
    assisted,
    outcome: 'Submitted for reflection',
    skill,
  });
  if (reason.trim()) {
    const target = s.reviews.find((r) => r.concept === p.concept && r.skill === skill);
    planReview(s, { concept: p.concept, skill, reason, priority: 0.6, at }, target?.id);
    const review = s.reviews.find((r) => r.concept === p.concept && r.skill === skill)!;
    review.attempt = p.id;
  }
}
