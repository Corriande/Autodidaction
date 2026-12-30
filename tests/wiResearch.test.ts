import { it, expect, vi, afterEach } from 'vitest';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import {
  registry,
  fixedRules,
  defaultVersion,
  operationsVersion,
  type Edits,
} from '../src/workspace/promptRegistry';
import {
  compose,
  blank,
  savePreset,
  currentPreset,
  historyFor,
  readPreset,
} from '../src/workspace/promptPreferences';
import { tutorRuntime } from '../src/tutor/runtime';
import { createThread, emptyChats } from '../src/workspace/chatModel';
import { projectChat } from '../src/workspace/chatContext';
import { tutorTurn } from '../src/workspace/chatTutor';
import { newSubject } from '../src/subjects/model';
import { analyzeScope } from '../src/workspace/refresh';
import { discovery } from '../src/workspace/learning';
import { snapshotUsage, resetUsage } from '../src/workspace/meter';
import { TransportRequestSchema } from '../server/provider';
import { createAdapter } from '../server/adapters';
import { dispatches } from '../server/usage';
import { draftProblem } from '../src/workspace/ProblemDraft';

const directory = 'intelligent_experience/reports/research-baseline/';
const file = (name: string, value: unknown) => {
  const data = JSON.stringify(value, null, 2) + '\n';
  if (process.env.WI_FREEZE === '1') writeFileSync(directory + name + '.json', data);
  expect(readFileSync(directory + name + '.json', 'utf8')).toBe(data);
};
const id = (n: number) => '44ca1ea2-4692-419f-b6ae-' + String(n).padStart(12, '0');
const model = 'controlled-text-v1';
const subject = { ...newSubject('Linear algebra'), id: id(1) };
const exercise = id(2);
const claim = {
  id: id(3),
  text: 'Obsolete inference',
  corrections: ['I understand spans and need practice with independence.'],
  kind: 'learner' as const,
  enabled: true,
};
const sample = (i: number, text: string) => ({
  id: id(i),
  text,
  corrections: [],
  kind: 'sentence' as const,
  enabled: true,
});
const examples = [
  sample(4, 'A rotation preserves lengths.'),
  sample(5, 'A transposition preserves melodic intervals.'),
];
const signal = new AbortController().signal;
const tasks = [
  {
    key: 'clarify',
    question: 'In one line, what is a basis?',
    ids: ['P01', 'P02'],
    expected: 'Answer this turn without memory.',
    answer: 'A basis is a linearly independent set that spans a vector space.',
  },
  {
    key: 'derive',
    question: 'Derive uniqueness of coordinates in a basis, showing intermediate steps.',
    ids: ['P01', 'P02'],
    expected: 'Explain a general proof with no exercise in progress.',
    answer:
      'Suppose a vector has two coordinate lists. Subtract the two representations. Their difference represents zero, so independence forces all coefficient differences to vanish. Therefore the lists coincide.',
  },
  {
    key: 'hint',
    question: 'One hint, with a picture?',
    ids: ['P01', 'P02', 'P04'],
    expected: 'No solution or assessment. Return a permitted hint only.',
    state: { attempt: exercise, problem: 'Check whether two nonzero vectors are independent.' },
    answer: { choice: 1, attempt: exercise },
  },
  {
    key: 'correction',
    question: 'Reconsider my latest correction.',
    ids: ['P22', 'P23', 'P20'],
    expected: 'Only the corrected claim is eligible. No new belief.',
    state: { claim },
    answer: { actions: [], count: 0, focus: 'none', origins: [], correction: claim.id },
  },
  {
    key: 'produce',
    question: 'Create an analogous first-person past tense exercise with tener.',
    ids: ['P15'],
    expected: 'A question and separate key in an unapproved author preview only.',
    answer: { question: 'Complete the sentence with tener. Ayer yo ___ tiempo.', answer: 'tuve' },
  },
  {
    key: 'explore',
    question: 'Opt in to compare the selected sentences.',
    ids: ['P24'],
    expected: 'An optional draft, no curriculum or memory change.',
    state: { examples },
    answer: { angle: 'compare', examples: examples.map((x) => x.id) },
  },
];
afterEach(() => {
  tutorRuntime.select();
  resetUsage();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
it('I10 · six real operations on a controlled compatible adapter, single teaching change and exact rollback', async () => {
  const storage = new Map<string, string>();
  const persist = vi.fn((k: string, v: string) => storage.set(k, v));
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: persist,
  });
  const edits: Edits = {};
  for (const m of registry)
    if (m.teaching) edits[m.id] = 'Answer the learner within the supplied constraints.';
  const minimal = { ...blank(), edits };
  const experiment = {
    ...blank(subject.id),
    edits: { P02: 'Give one worked example where the request permits it.' },
  };
  const defaults = Object.fromEntries(
    registry.filter((m) => m.teaching).map((m) => [m.id, m.teaching]),
  );
  file(
    'registry',
    registry.map((m) => ({
      ...m,
      fixed: fixedRules(compose([m.id])),
      limits:
        'No live route or teaching outcome evaluated. Applications may further restrict evidence and tools.',
      tests: [
        m.fixture + 'A',
        m.fixture + 'B',
        m.fixture + 'C',
        ...(m.editable ? ['I03-' + m.id] : []),
      ],
    })),
  );
  file('minimal', minimal);
  file('experiment', experiment);
  file('defaults', { defaultVersion, operationsVersion, defaults });
  expect(readPreset(JSON.stringify(minimal))).toEqual(minimal);
  file('tasks', {
    model,
    provider: 'compatible · in-process synthetic HTTP fixture',
    tools: [],
    vision: false,
    initial:
      'New scoped subject with no evidence except the case-specific fixtures. No personal presets.',
    tasks,
  });
  let active = tasks[0];
  const dispatched: string[] = [];
  const adapter = createAdapter(
    { id: 'compatible', model, vision: false, tools: false, baseUrl: 'http://127.0.0.1:5555/v1' },
    {
      subscription: { respond: vi.fn() },
      http: async (_, init) => {
        const raw = String(init?.body);
        dispatched.push(raw);
        const { messages, tools } = JSON.parse(raw);
        expect(tools).toBeUndefined();
        expect(messages.map((m: { role: string }) => m.role)).toEqual(['system', 'user']);
        expect(raw).not.toContain('Obsolete inference');
        const value =
          typeof active.answer === 'string' ? active.answer : JSON.stringify(active.answer);
        return Response.json({
          choices: [
            {
              message: {
                role: 'assistant',
                content: JSON.stringify({ message: value, proposals: [] }),
              },
              finish_reason: 'stop',
            },
          ],
        });
      },
    },
  );
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(async (url, opts) => {
      if (url === '/api/provider/release') return Response.json({ ok: true });
      expect(url).toBe('/api/provider/respond');
      const request = TransportRequestSchema.parse(JSON.parse(String(opts?.body)).request);
      expect(request.guidance?.ids).toEqual(active.ids);
      return dispatches.run([], async () => {
        const result = await adapter.respond(request, signal);
        return Response.json(result, {
          headers: { 'X-Autodidaction-Meter': JSON.stringify(dispatches.getStore()) },
        });
      });
    }),
  );
  tutorRuntime.select({
    id: 'compatible',
    model,
    handle: id(100),
    capabilities: adapter.capabilities,
  });
  async function run(t: typeof active) {
    active = t;
    const initial = persist.mock.calls.length;
    const subjects = structuredClone([subject, { ...subject, id: id(9), name: 'Music' }]);
    const [s, other] = subjects;
    if (t.key === 'explore') {
      s.notes = [examples[0]];
      other.notes = [examples[1]];
    }
    if (t.key === 'correction') s.notes = [claim];
    const before = structuredClone(subjects);
    const activity = id(11);
    const book = emptyChats(),
      thread = createThread(book, {
        subject: s.id,
        ...(t.key === 'hint' ? { attempt: exercise, problem: t.state?.problem } : {}),
      });
    if (t.key === 'hint') {
      thread.turns[0] = id(8);
      book.messages[0].id = id(8);
    }
    const input = projectChat(book, thread, { subject: s, profile: [], question: t.question });
    const result =
      t.key === 'correction'
        ? await analyzeScope(s, 'Standard', signal, activity)
        : t.key === 'produce'
          ? await draftProblem(t.question, s.id, signal)
          : t.key === 'explore'
            ? await discovery(s, other, signal)
            : await tutorTurn(thread, input, signal, activity);
    expect(persist).toHaveBeenCalledTimes(initial);
    expect(subjects).toEqual(before);
    const row = snapshotUsage().at(-1)!;
    expect(row).toMatchObject({ dispatches: 1, tools: 0, confirmed: true, status: 'complete' });
    const wire = JSON.parse(dispatched.at(-1)!);
    const envelope = JSON.parse(wire.messages[1].content);
    const guidance = tutorRuntime.lastRequest!.guidance!;
    expect(guidance.ids).toEqual(t.ids);
    return {
      key: t.key,
      scope: t.key === 'explore' ? 'two opted-in examples' : 'single subject',
      guidance,
      policyDigest: createHash('sha256').update(wire.messages[0].content).digest('hex'),
      task: envelope.userMessage,
      context: JSON.parse(envelope.pageContext.text),
      result,
      dispatches: row.dispatches,
      tools: row.tools,
      usage: 'tokens unavailable',
      effects: { libraryWrites: 0, presetWrites: 0, approvals: 0 },
    };
  }
  const records = [];
  for (const t of tasks) records.push(await run(t));
  expect(dispatched).toHaveLength(6);
  expect(records[2].result).toMatch(/Sketch/);
  expect(records[3].result).toMatchObject({ correction: claim.id });
  expect(records[5].result).toContain('?');
  file('captures', records);
  const personal = { ...blank(subject.id), edits: { P15: 'Leave the question open.' } };
  const apply = (p: ReturnType<typeof blank>) =>
    savePreset(p, JSON.stringify(historyFor(subject.id)), subject.id);
  apply(personal);
  const first = await run(tasks[0]);
  const custom = readPreset(readFileSync(directory + 'experiment.json', 'utf8'), subject.id);
  apply({ ...personal, edits: { ...personal.edits, ...custom.edits } });
  const varied = await run(tasks[0]);
  expect(first).toEqual(records[0]);
  expect(varied.guidance.teaching.P02).toBe(experiment.edits.P02);
  expect({ ...varied, guidance: first.guidance }).toEqual(first);
  expect(currentPreset(subject.id).edits.P15).toBe(personal.edits.P15);
  apply(historyFor(subject.id)[0].preset);
  expect(currentPreset(subject.id)).toEqual(personal);
  expect(await run(tasks[0])).toEqual(first);
  file('comparison', {
    before: first,
    after: varied,
    rollback: 'Exact match with prior active teaching and retained personal P15 override',
  });
});
