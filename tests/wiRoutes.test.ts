import { readFileSync } from 'node:fs';
import { it, expect, afterEach, vi } from 'vitest';
import { registry, type Guidance } from '../src/workspace/promptRegistry';
import { tutorRuntime } from '../src/tutor/runtime';
import { newSubject } from '../src/subjects/model';
import { newId } from '../src/domain';
import { appendMessage, createThread, emptyChats } from '../src/workspace/chatModel';
import { projectChat } from '../src/workspace/chatContext';
import { summarize, tutorTurn } from '../src/workspace/chatTutor';
import { interview, profile, plan, suggestLink, discovery } from '../src/workspace/learning';
import { analyze, clearAnalysisCache } from '../src/subjects/analysis';
import { draftProblem } from '../src/workspace/ProblemDraft';
import { compose, blank, savePreset, currentPreset } from '../src/workspace/promptPreferences';
import { policyFor } from '../server/provider';

const file = (name: string) => readFileSync('src/' + name, 'utf8');
const path: Record<Guidance['ids'][number], [string, string, string, string]> = {
  P01: ['workspace/Chat.tsx', 'tutorTurn(', 'workspace/chatTutor.ts', 'text.parse'],
  P02: ['workspace/Chat.tsx', 'tutorTurn(', 'workspace/chatTutor.ts', 'text.parse'],
  P03: ['workspace/Chat.tsx', 'tutorTurn(', 'workspace/chatTutor.ts', 'z.literal(passage.locator)'],
  P04: ['workspace/Chat.tsx', 'tutorTurn(', 'workspace/chatTutor.ts', 'options[x.choice]'],
  P05: ['workspace/Chat.tsx', 'tutorTurn(', 'workspace/chatTutor.ts', 'x.attempt !== attempt'],
  P06: ['tutor/runtime.ts', 'selectModules(', 'tutor/tools.ts', 'runToolLoop('],
  P07: ['workspace/Interview.tsx', 'interview(', 'workspace/learning.ts', 'question: field'],
  P08: [
    'workspace/Interview.tsx',
    'profile(',
    'workspace/learning.ts',
    'Unknown or changed statement',
  ],
  P09: ['workspace/Interview.tsx', 'setup(', 'workspace/learning.ts', 'first: z.enum'],
  P10: ['workspace/Interview.tsx', 'interview(', 'workspace/learning.ts', 'question: field'],
  P11: ['reading/prepare.ts', "purpose: 'section-map'", 'tutor/tools.ts', 'map_source_page'],
  P12: ['workspace/Reflection.tsx', 'suggestLink(', 'workspace/learning.ts', 'choices.some('],
  P13: ['subjects/Prepare.tsx', 'analyze(', 'subjects/analysis.ts', 'responseSchema.safeParse('],
  P14: ['subjects/Prepare.tsx', 'rankReading(', 'subjects/Prepare.tsx', 'Reading priority'],
  P15: ['workspace/Chat.tsx', '<ProblemDraft', 'workspace/ProblemDraft.tsx', 'pair.parse('],
  P16: ['workspace/Interview.tsx', 'plan(', 'workspace/learning.ts', 'Unavailable learning step'],
  P17: ['workspace/Reflection.tsx', 'execute(', 'workspace/refresh.ts', 'r.focus'],
  P18: ['workspace/Chat.tsx', 'summarize(', 'workspace/chatContext.ts', 'validateSummary('],
  P19: ['workspace/Chat.tsx', 'summarize(', 'workspace/chatContext.ts', 'validateSummary('],
  P20: ['workspace/Reflection.tsx', 'execute(', 'workspace/refresh.ts', 'Unknown correction'],
  P21: ['workspace/Reflection.tsx', 'execute(', 'workspace/refresh.ts', 'origins.length < 2'],
  P22: ['workspace/Reflection.tsx', 'execute(', 'workspace/refresh.ts', 'data.tools.some('],
  P23: ['workspace/Reflection.tsx', 'execute(', 'workspace/refresh.ts', 'r.count !== data.total'],
  P24: ['workspace/Reflection.tsx', 'discovery(', 'workspace/learning.ts', 'Unrecognized example'],
};
const catalog = JSON.parse(
  readFileSync(
    'intelligent_experience/reference/intelligent_experience-prompt-catalog.json',
    'utf8',
  ),
);
const selectors = [
  'workspace/learning.ts',
  'workspace/chatTutor.ts',
  'workspace/refresh.ts',
  'workspace/ProblemDraft.tsx',
  'workspace/promptRegistry.ts',
  'subjects/Prepare.tsx',
]
  .map(file)
  .join('\n');
for (const m of registry)
  it('M15 binding · ' + m.id + ' ' + m.name, () => {
    const [entry, trigger, guard, check] = path[m.id];
    expect(file(entry)).toContain(trigger);
    expect(file(guard)).toContain(check);
    expect(selectors).toContain("'" + m.id + "'");
    expect(
      catalog.modules.find((x: { id: string }) => x.id === m.id)?.acceptance_probe,
    ).toBeTruthy();
    expect(m.fixture).toBe('I01-' + m.id);
  });
const signal = new AbortController().signal;
const setup = () => {
  vi.spyOn(tutorRuntime, 'getSession').mockReturnValue({
    id: 'compatible',
    model: 'fixture',
    capabilities: { vision: false, text: true, structuredOutput: false },
    handle: newId(),
  });
  const answer = vi.spyOn(tutorRuntime, 'respond');
  const reply = (v: unknown) =>
    answer.mockResolvedValueOnce({
      message: typeof v === 'string' ? v : JSON.stringify(v),
      proposals: [],
    });
  return { answer, reply };
};
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  clearAnalysisCache();
});
it('P01–05 · scoped clarification, one-turn depth, saved excerpt, invented locator and constrained feedback', async () => {
  const { answer, reply } = setup();
  const state = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    setItem: (k: string, v: string) => state.set(k, v),
    getItem: (k: string) => state.get(k) ?? null,
  });
  savePreset({ ...blank(), edits: { P02: 'Derive every step.' } }, '[]');
  const subject = newSubject('Examples');
  const note = {
    id: newId(),
    text: 'Two free directions span a plane.',
    kind: 'sentence' as const,
    corrections: [],
    enabled: true,
  };
  subject.notes.push(note);
  const book = emptyChats(),
    thread = createThread(book, { subject: subject.id });
  appendMessage(book, thread, 'user', 'OLD_MARKER');
  thread.memory = 'fresh';
  const turn = (question: string) =>
    tutorTurn(
      thread,
      projectChat(book, thread, { subject, question, profile: ['PRIVATE_MARKER'] }),
      signal,
      newId(),
    );
  reply('An independent spanning set.');
  expect(await turn('Briefly define a basis. Two sentences.')).toBe('An independent spanning set.');
  const r = answer.mock.calls[0][0];
  expect(r.guidance).toEqual(compose(['P01', 'P02']));
  expect(policyFor(r)).toContain('current request takes precedence');
  expect(JSON.stringify(r)).not.toMatch(/PRIVATE_MARKER|OLD_MARKER/);
  reply(
    'Take two expansions and subtract. Independence implies each coefficient difference is zero.',
  );
  expect(await turn('Derive uniqueness of coordinates.')).toMatch(/subtract/);
  expect(answer.mock.calls[1][0].guidance).toEqual(r.guidance);
  expect(currentPreset().edits.P02).toBe('Derive every step.');
  thread.material = note.id;
  reply({ locator: newId(), explanation: 'Invented.' });
  await expect(turn('Explain this.')).rejects.toThrow();
  reply({ locator: note.id, explanation: 'See page 521.' });
  await expect(turn('Explain this.')).rejects.toThrow();
  reply({ locator: note.id, explanation: 'The directions are independent.' });
  expect(await turn('Explain this.')).toContain('Selected excerpt only');
  thread.material = undefined;
  thread.attempt = newId();
  reply({ choice: 0, attempt: thread.attempt, completion: true });
  await expect(turn('Check my first step.')).rejects.toThrow();
  reply({ choice: 0, attempt: thread.attempt });
  expect(await turn('Check this revised first step.')).toContain('still open');
  reply({ choice: 1, attempt: thread.attempt });
  expect(await turn('A hint?')).toContain('Sketch');
  expect(subject.attempts).toEqual([]);
  expect(subject.reviews).toEqual([]);
});
it('P07 P08 P10 · interrupt then rebuild from supported corrected fields only', async () => {
  const { answer, reply } = setup();
  await expect(interview(false, 'Goal', '', AbortSignal.abort())).rejects.toThrow();
  expect(answer).not.toHaveBeenCalled();
  reply({ question: 'What would you like to do?' });
  await interview(false, 'Goal', '', signal);
  reply({ items: [{ label: 'Goal', value: 'Fabricated' }] });
  await expect(profile({ Goal: 'Read one article.' }, signal)).rejects.toThrow();
  reply({ items: [{ label: 'Goal', value: 'Read two articles.' }] });
  expect(await profile({ Goal: 'Read two articles.', Strength: 'Patience' }, signal)).toEqual([
    { label: 'Goal', value: 'Read two articles.' },
  ]);
  reply({ question: 'Has your reading goal changed?' });
  await interview(true, 'Goal', 'Read two articles.', signal);
  expect(answer.mock.calls[3][0].pageContext.text).toContain('Read two articles.');
  expect(answer.mock.calls[3][0].guidance?.ids).toEqual(['P10']);
});
it('P12 P16 P24 · unlinked homonym, unavailable source and revocation', async () => {
  const { answer, reply } = setup();
  const a = newSubject('Algebra'),
    b = newSubject('Music');
  const concept = () => ({ id: newId(), label: 'Scale', aliases: [], anchors: [] });
  a.concepts.push(concept());
  b.concepts.push(concept());
  for (const title of ['Scale I', 'Scale II'])
    a.sources.push({
      id: newId(),
      kind: 'text',
      pages: 1,
      title,
      enabled: true,
      version: 'a'.repeat(64),
      text: title,
    });
  reply({ id: b.concepts[0].id });
  await expect(suggestLink(a, a.sources[0].id, signal)).rejects.toThrow();
  expect(JSON.stringify(answer.mock.calls[0][0])).not.toContain(b.concepts[0].id);
  reply({ id: null });
  expect(await suggestLink(a, a.sources[0].id, signal)).toBeNull();
  const steps = a.sources.map((x) => ({ goal: 'Review definition', tool: 'Notes', source: x.id }));
  reply({ steps: [{ ...steps[0], source: newId() }] });
  await expect(plan(a, 'Compare', signal)).rejects.toThrow();
  reply({ steps });
  expect(await plan(a, 'Compare', signal)).toEqual(steps);
  expect(a.goals).toEqual([]);
  expect(a.reviews).toEqual([]);
  for (const s of [a, b])
    s.notes = [{ id: newId(), text: s.name, kind: 'sentence', enabled: true, corrections: [] }];
  reply({ angle: 'compare', examples: [a.notes[0].id, newId()] });
  await expect(discovery(a, b, signal)).rejects.toThrow();
  b.notes[0].enabled = false;
  expect(() => discovery(a, b, signal)).toThrow();
  expect(answer).toHaveBeenCalledTimes(5);
});
it('P13 P15 · reject duplicate tense or wrong span then reuse validated analysis. Keep malformed cards out.', async () => {
  const { answer, reply } = setup();
  const run = () => analyze('tuve', 'es', 'example', signal, vi.fn());
  const item = {
    surface: 'tuve',
    lemma: 'tener',
    start: 0,
    end: 4,
    grammar: ['preterite indicative'],
  };
  for (const bad of [
    { ...item, grammar: [...item.grammar, ...item.grammar] },
    { ...item, start: 1 },
  ]) {
    reply({ items: [bad] });
    expect((await run()).failed).toHaveLength(1);
  }
  reply({ items: [item] });
  expect((await run()).items[0]).toMatchObject(item);
  expect((await run()).items[0]).toMatchObject(item);
  expect(answer).toHaveBeenCalledTimes(3);
  for (const bad of [
    { question: 'A', answer: 'B', hidden: 'key' },
    { question: 'Ayer tuve tiempo', answer: 'tuve' },
  ]) {
    reply(bad);
    await expect(draftProblem('Spanish example', newId(), signal)).rejects.toThrow();
  }
});
it('P18 P19 · summaries select visible originals only, respond to exclusion and abstain when empty', async () => {
  const { answer, reply } = setup();
  const book = emptyChats(),
    subject = newId(),
    t = createThread(book, { subject, memory: 'shared' }),
    other = createThread(book, { subject, memory: 'shared' });
  const first = appendMessage(book, t, 'user', 'A question?'),
    second = appendMessage(book, other, 'user', 'Another?');
  const run = (cross: boolean) => summarize(book, t, cross, signal, newId());
  reply({ ids: [second.id] });
  await expect(run(false)).rejects.toThrow();
  reply({ ids: [first.id] });
  expect(await run(false)).toMatchObject([{ id: first.id }]);
  reply({ ids: [second.id, second.id] });
  await expect(run(true)).rejects.toThrow();
  reply({ ids: [second.id] });
  expect(await run(true)).toMatchObject([{ id: second.id }]);
  other.archived = true;
  await expect(run(true)).rejects.toThrow();
  first.omitted = true;
  await expect(run(false)).rejects.toThrow();
  expect(answer).toHaveBeenCalledTimes(4);
});
