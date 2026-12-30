import { test, expect, beforeEach, vi } from 'vitest';
import { newSubject, type Subject } from '../src/subjects/model';
import { newId, nowISO } from '../src/domain';
import { nameConcept, approveNote, previewNote, updateNote } from '../src/subjects/concepts';
import {
  discovery,
  profile,
  interview,
  setup,
  plan,
  suggestLink,
  submitWork,
} from '../src/workspace/learning';
import {
  analyzeScope,
  cancel,
  confirmed,
  evidence,
  execute,
  interpret,
  ledger,
} from '../src/workspace/refresh';
import { prioritize, resolve } from '../src/workspace/actions';
import { tutorRuntime } from '../src/tutor/runtime';
const signal = new AbortController().signal;
const sample = (name = 'Spanish') => {
  const s = newSubject(name);
  nameConcept(s, 'Basis', []);
  s.sources.push({
    id: newId(),
    title: 'Basis examples',
    pages: 1,
    version: 'a'.repeat(64),
    kind: 'pdf',
    enabled: true,
  });
  approveNote(s, previewNote(s, { kind: 'sentence', text: 'Ayer tuve tiempo para leer.' }));
  return s;
};
beforeEach(() => {
  const storage = new Map();
  vi.stubGlobal('localStorage', {
    setItem: (k: string, v: string) => storage.set(k, v),
    getItem: (k: string) => storage.get(k) ?? null,
  });
  vi.stubGlobal('window', new EventTarget());
  vi.restoreAllMocks();
});
test('P07 P08 P09 P10 interviews and subject suggestion remain proposals', async () => {
  expect(await interview(false, 'Goal', '', signal)).toContain('?');
  expect(await interview(true, 'Goal', 'Read', signal)).toContain('changed');
  expect(await profile({ Goal: 'Read Spanish' }, signal)).toEqual([
    { label: 'Goal', value: 'Read Spanish' },
  ]);
  expect((await setup('Read Spanish', signal)).name).toBe('Spanish');
});
test('P12 P16 P24 resolve permitted examples, abstain on ambiguity and reject a new scope', async () => {
  const s = sample(),
    t = sample('Math');
  expect(await suggestLink(s, s.sources[0].id, signal)).toBe(s.concepts[0].id);
  nameConcept(s, 'examples', []);
  expect(await suggestLink(s, s.sources[0].id, signal)).toBeNull();
  expect((await plan(s, 'Apply basis', signal))[0].source).toBe(s.sources[0].id);
  expect(await discovery(s, t, signal)).toContain('?');
  t.notes[0].enabled = false;
  expect(() => discovery(s, t, signal)).toThrow();
  expect(s.goals).toHaveLength(0);
});
function submit(s: Subject, assisted: boolean) {
  const p = {
    subject: s.id,
    id: newId(),
    question: 'Explain a basis',
    concept: s.concepts[0].id,
    at: nowISO(),
  };
  submitWork(s, p, 'Reason', assisted, p.at, 'Practice proof');
  submitWork(s, p, 'Reason', assisted, p.at, 'Practice proof');
  return p;
}
test('J04 retry is one attempt, separate review distinct. P17 P20 P21 P22 P23 no unearned claim', async () => {
  const s = sample();
  const p = submit(s, true);
  expect(s.attempts).toHaveLength(1);
  expect(s.reviews[0].attempt).toBe(p.id);
  expect(() => submitWork(s, p, 'Changed', true, p.at, '')).toThrow();
  const a = await analyzeScope(s, 'Standard', signal, newId());
  expect(a.focus).toBe('retry');
  const input = evidence(s, 'Standard');
  expect(interpret(input, { ...a, focus: 'contrast', origins: [p.id, p.id] }).focus).toBe('none');
  for (const bad of [
    { count: 12 },
    { actions: ['bogus'] },
    { origins: [newId()] },
    { correction: newId() },
    { claim: 'mastery' },
  ])
    expect(() => interpret(input, { ...a, ...bad })).toThrow();
  submit(s, false);
  updateNote(s, s.notes[0].id, { correction: 'Instead' });
  const b = await analyzeScope(s, 'Standard', signal, newId());
  expect(b).toMatchObject({ focus: 'contrast', count: 2, correction: s.notes[0].id });
  expect(s.reviews).toHaveLength(1);
  expect(s.notes).toHaveLength(1);
  expect(evidence(s, 'Quick').data.notes).toEqual([]);
});
test('I05 I06 partial resume, stale changes, zero unchanged work and no background dispatch', async () => {
  const a = sample(),
    b = sample('Math'),
    all = [a, b],
    load = async () => all;
  const run = vi.fn(analyzeScope);
  run.mockImplementationOnce(analyzeScope).mockRejectedValueOnce(new Error('interruption'));
  const start = () => execute(all, 'Standard', run, load);
  await start();
  expect(confirmed(a, 'Standard')).toBeTruthy();
  expect(confirmed(b, 'Standard')).toBeFalsy();
  expect(ledger().success).toBeUndefined();
  await start();
  await start();
  expect(run).toHaveBeenCalledTimes(3);
  expect(ledger().success?.scope).toEqual(all.map((s) => s.id));
  a.goals.push({ id: newId(), title: 'Study', archived: false, concepts: [] });
  expect(confirmed(a, 'Standard')).toBeUndefined();
  expect(confirmed(b, 'Standard')).toBeTruthy();
  await start();
  expect(run).toHaveBeenCalledTimes(4);
  updateNote(a, a.notes[0].id, { correction: 'Change' });
  expect(confirmed(a, 'Standard')).toBeFalsy();
  run.mockImplementationOnce(async (...args) => {
    const result = await analyzeScope(...args);
    a.notes[0].enabled = false;
    return result;
  });
  await start();
  expect(ledger().tasks['Standard' + a.id].status).toBe('stale');
});
test('I06 late reply and double activation', async () => {
  const a = sample(),
    all = [a, sample()],
    run = vi.fn(async (...args: Parameters<typeof analyzeScope>) => {
      const r = await analyzeScope(...args);
      cancel();
      return r;
    });
  const start = () => execute(all, 'Quick', run, async () => all);
  const first = start();
  await expect(start()).rejects.toThrow();
  await first;
  expect(run).toHaveBeenCalledTimes(1);
  expect(confirmed(a, 'Quick')).toBeFalsy();
  expect(ledger().tasks['Quick' + a.id].status).toBe('cancelled');
});
test('J05 I07 pins and deterministic recovery survive bad suggestions', () => {
  const s = sample();
  s.sources = [];
  expect(prioritize(s, ['Prepare'], ['Bad', 'Goals', 'Goals'], [s.id + 'Goals'])[0]).toMatchObject({
    id: 'article.prepare',
    available: false,
  });
  expect(() => resolve(s, 'Bad')).toThrow();
  expect(resolve(s, 'Prepare').reason).toContain('reconnect');
});
test('P08 ungrounded profile or P16 unsupported tool cannot pass', async () => {
  vi.spyOn(tutorRuntime, 'getSession').mockReturnValue({
    id: 'compatible',
    model: 'fake',
  } as NonNullable<ReturnType<typeof tutorRuntime.getSession>>);
  vi.spyOn(tutorRuntime, 'respond')
    .mockResolvedValueOnce({ message: '{"items":[{"label":"Goal","value":"Bad"}]}' })
    .mockResolvedValueOnce({
      message: '{"steps":[{"goal":"Bad","tool":"publish","source":null}]}',
    });
  await expect(profile({ Goal: 'Good' }, signal)).rejects.toThrow();
  await expect(plan(sample(), 'Read', signal)).rejects.toThrow();
});
