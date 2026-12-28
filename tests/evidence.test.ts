import { afterEach, expect, it } from 'vitest';
import { deleteDB } from 'idb';
import { newId } from '../src/domain';
import { exportBundle } from '../src/bundle/bundle';
import { newSubject, SubjectSchema, type Source } from '../src/subjects/model';
import { saveCard, selectCards, type PlayResult } from '../src/subjects/cards';
import { agenda, nameConcept, planReview } from '../src/subjects/concepts';
import {
  acceptReview,
  advanceCard,
  exercises,
  practiceAdvice,
  recommendations,
  recordResult,
  saveDraft,
  startMixed,
  submitProblem,
} from '../src/subjects/evidence';
import {
  exportSubject,
  importSubject,
  listSubjects,
  readBook,
  saveSubject,
} from '../src/subjects/store';
import { FIXED_TIME as at, sampleBundle } from './sampleBundle';

const clean = () => deleteDB('autodidaction-subjects');
afterEach(clean);

function fixture(linked = true) {
  const s = newSubject('Language and proofs');
  const concepts = linked
    ? [nameConcept(s, 'Hablar', []).id, nameConcept(s, 'Imperfect indicative', []).id]
    : [];
  const card = saveCard(s, {
    id: newId(),
    revision: 1,
    concepts,
    forms: [],
    decks: ['Spanish', 'Verbs'],
    front: { text: 'hablábamos', alternatives: [] },
    back: { text: 'we used to speak', alternatives: [] },
  });
  const r: PlayResult = {
    id: newId(),
    session: newId(),
    mode: 'typed',
    side: 'back',
    at,
    outcome: 'correct',
    assisted: true,
    errors: 2,
    elapsedMs: 5500,
    card: structuredClone(card),
  };
  return { s, card, r };
}

it('AC-03 records hinted production, matching, and proof difficulty independently; inspection is read-only', () => {
  const { s, r, card } = fixture();
  planReview(s, {
    concept: card.concepts[0],
    skill: 'Proof',
    reason: 'Choosing coefficients',
    at,
    priority: 0.8,
  });
  const proof = structuredClone(s.reviews[0]);
  recordResult(s, r);
  const match: PlayResult = {
    ...r,
    id: newId(),
    session: newId(),
    mode: 'matching',
    side: 'front',
    assisted: false,
    errors: 0,
  };
  recordResult(s, match);
  recordResult(s, { ...r, id: newId(), outcome: 'skipped' });
  const before = structuredClone(s);
  const advice = practiceAdvice(s);
  expect(advice[0]).toMatch(/Typed production.*Back → front.*assisted.*2 errors/);
  expect(advice[1]).toContain('Recognition');
  expect(advice.join(' ')).not.toContain('hablábamos');
  expect(practiceAdvice(s, newId())).toEqual([]);
  expect(s).toEqual(before);
  expect(recommendations(s, at).map((t) => t.priority)).toEqual([0.9, 0.3]);
  acceptReview(s, r.id, at);
  acceptReview(s, r.id, at);
  expect(s.reviews).toHaveLength(2);
  expect(s.reviews[0]).toEqual(proof);
  const scheduled = structuredClone(s.reviews[1]);
  expect(scheduled).toMatchObject({
    attempt: r.id,
    concept: card.concepts[0],
    due: '2026-01-16T12:00:00.000Z',
  });
  expect(agenda(s, at).every((a) => !a.due)).toBe(true);
  expect(selectCards(s, { due: true }, scheduled.due)).toEqual([card]);
  acceptReview(s, match.id, at);
  expect(s.reviews[1]).toEqual(scheduled);
  expect(s.reviews).toHaveLength(3);
  expect(s.reviews.at(-1)?.priority).toBe(0.3);
  expect(SubjectSchema.parse(s).attempts).toHaveLength(3);
});

it('lost acknowledgement followed by deliberate replay, revision edit and offline clean restoration', async () => {
  const { s, r, card } = fixture();
  const saved = await saveSubject(s, 0);
  const first = structuredClone(saved);
  recordResult(first, r);
  await saveSubject(first, saved.rev);
  await expect(saveSubject(first, saved.rev)).rejects.toThrow();
  const [loaded] = await listSubjects();
  recordResult(loaded, r);
  expect(loaded.attempts).toHaveLength(1);
  expect(() => recordResult(loaded, { ...r, errors: 0 })).toThrow('different result');
  const repeat = { ...r, id: newId(), errors: 0, assisted: false };
  recordResult(loaded, repeat);
  const old = structuredClone(loaded.attempts);
  saveCard(loaded, { ...card, front: { text: 'hablar', alternatives: [] } });
  recordResult(loaded, r);
  expect(() => recordResult(loaded, { ...r, id: newId() })).toThrow('changed');
  const bytes = await exportSubject(await saveSubject(loaded, loaded.rev));
  await clean();
  const restored = await importSubject(bytes);
  expect(restored.attempts).toEqual(old);
  expect(restored.cards[0].revision).toBe(2);
  expect(restored.attempts[0].cardResult?.card).toMatchObject({
    revision: 1,
    front: { text: 'hablábamos' },
  });
  expect(restored.attempts.map((a) => a.id)).toEqual([r.id, repeat.id]);
  expect(recommendations(restored)).toEqual([]);
});

it('retains ratings as self-assessments, rejects forged grades and creates a review concept only upon approval', () => {
  const { s, r } = fixture(false);
  expect(() => recordResult(s, { ...r, mode: 'standard' })).toThrow();
  const standard: PlayResult = {
    ...r,
    mode: 'standard',
    rating: 'Hard',
    outcome: 'rated',
    assisted: false,
    errors: 0,
  };
  recordResult(s, standard);
  expect(recommendations(s, at)[0]).toMatchObject({ priority: 0.7 });
  expect(s.concepts).toHaveLength(0);
  acceptReview(s, r.id, at);
  expect(s.concepts).toHaveLength(1);
  expect(s.reviews[0].attempt).toBe(r.id);
  const next = { ...standard, id: newId(), rating: 'Good' };
  recordResult(s, next);
  acceptReview(s, next.id, at);
  expect(s.concepts).toHaveLength(1);
  expect(s.reviews).toHaveLength(1);
  expect(s.reviews[0].attempt).toBe(next.id);
  const broken = structuredClone(s);
  broken.attempts[0].outcome = 'correct';
  expect(() => SubjectSchema.parse(broken)).toThrow();
  broken.attempts[0].outcome = 'rated';
  broken.attempts[0].skill = 'Production mastery';
  expect(() => SubjectSchema.parse(broken)).toThrow();
});

it('resumes a draft from a clean import, protects the textbook solution and keeps assisted proof evidence after matching', async () => {
  const { s, r } = fixture();
  const book = await sampleBundle(false);
  const b = book.state.book,
    source: Source = {
      id: newId(),
      kind: 'pdf',
      version: b.sha256,
      pages: b.pageCount,
      title: b.title,
      enabled: true,
    };
  const anchor = { source: source.id, version: b.sha256, page: 6 };
  const exercise = {
    id: newId(),
    version: 1 as const,
    bookId: b.id,
    page: 6,
    number: '1',
    question: 'Prove independence.',
    solution: { page: 7, text: 'HIDDEN_SOLUTION' },
    createdAt: at,
    attempts: [],
  };
  book.state.practice = [exercise];
  s.sources.push(source);
  const p = {
    subject: s,
    book,
    source,
    anchor,
    passage: 'Exercise 2. Prove another statement.\nSolution 2. SECRET',
  };
  expect(exercises(p).map((q) => q.question)).toEqual([
    exercise.question,
    'Prove another statement.',
  ]);
  const concept = nameConcept(s, 'Linear independence', []).id;
  startMixed(s, p, '6/1', r.card.id, concept);
  const session = s.mixed!.session;
  expect(() => submitProblem(s, session, 'Answer', 'Completed', false)).toThrow();
  advanceCard(s, session);
  expect(s.attempts).toHaveLength(0);
  advanceCard(s, session, 'Good');
  saveDraft(s, session, 'Try coefficients', true);
  saveDraft(s, session, 'Try arbitrary coefficients', false);
  expect(s.attempts).toHaveLength(1);
  expect(JSON.stringify(s)).not.toContain('HIDDEN_SOLUTION');
  const bytes = await exportSubject(
    await saveSubject(s, 0, { [source.id]: await exportBundle(book) }),
  );
  await clean();
  const restored = await importSubject(bytes);
  expect(restored.mixed).toMatchObject({
    session,
    draft: 'Try arbitrary coefficients',
    assisted: true,
    phase: 'exercise',
  });
  expect(restored.mixed?.exercise).toBe(exercise.id);
  expect((await readBook(restored, source.id)).state.practice).toEqual([exercise]);
  restored.sources[0].enabled = false;
  expect(() => submitProblem(restored, session, 'Setup', 'Needs practice', false)).toThrow();
  restored.sources[0].enabled = true;
  submitProblem(restored, session, 'Setup', 'Needs practice', false);
  submitProblem(restored, session, 'Setup', 'Needs practice', false);
  expect(restored.mixed).toBeUndefined();
  expect(restored.attempts).toHaveLength(2);
  expect(restored.attempts[1]).toMatchObject({
    concept,
    assisted: true,
    problemResult: { session, number: '1' },
  });
  recordResult(restored, { ...r, mode: 'matching', errors: 0, assisted: false });
  expect(recommendations(restored, at)[0].why).toContain('Needs practice with help');
  expect(SubjectSchema.parse(restored).attempts).toHaveLength(3);
  expect(book.state.practice[0].attempts).toEqual([]);
});

it('keeps unlinked exercise reviews separate from linked proofs and from other problems', async () => {
  const { s, card } = fixture();
  const book = await sampleBundle(false);
  const source: Source = {
    id: newId(),
    kind: 'pdf',
    version: book.state.book.sha256,
    pages: book.state.book.pageCount,
    title: book.state.book.title,
    enabled: true,
  };
  s.sources.push(source);
  function complete(page: number, number: string, concept?: string) {
    const anchor = { source: source.id, version: source.version, page };
    const passage = 'Exercise ' + number + '. Prove the result.';
    startMixed(
      s,
      { subject: s, book, source, anchor, passage },
      page + '/' + number,
      card.id,
      concept,
    );
    const session = s.mixed!.session;
    advanceCard(s, session);
    advanceCard(s, session, 'Good');
    submitProblem(s, session, 'Proof', 'Completed', false);
    return s.attempts.at(-1)!.id;
  }
  acceptReview(s, complete(2, '1', card.concepts[0]), at);
  const linked = structuredClone(s.reviews[0]);
  const first = complete(2, '2');
  expect(recommendations(s, at).find((p) => p.a.id === first)?.existing).toBeUndefined();
  acceptReview(s, first, at);
  expect(s.reviews[0]).toEqual(linked);
  const nextPage = complete(3, '2');
  const nextNumber = complete(2, '3');
  const repeat = complete(2, '2');
  const problems = recommendations(s, at).filter((p) => p.a.problemResult);
  expect(problems.map((p) => p.a.id)).toEqual([repeat, nextNumber, nextPage]);
  expect(problems.map((p) => p.existing?.attempt)).toEqual([first, undefined, undefined]);
  acceptReview(s, repeat, at);
  acceptReview(s, nextPage, at);
  acceptReview(s, nextNumber, at);
  expect(SubjectSchema.parse(s).reviews.map((r) => r.attempt)).toEqual([
    linked.attempt,
    repeat,
    nextPage,
    nextNumber,
  ]);
});

it('rejects nonunique questions and keeps saved observation restrictions on linked card evidence', async () => {
  const { s, r } = fixture();
  const book = await sampleBundle(false);
  const b = book.state.book,
    source: Source = {
      id: newId(),
      kind: 'pdf',
      version: b.sha256,
      pages: b.pageCount,
      title: b.title,
      enabled: true,
    };
  const anchor = { source: source.id, version: b.sha256, page: 2 };
  s.sources.push(source);
  const p = { subject: s, book, source, anchor, passage: 'Exercise 1. A.\nExercise 1. B.' };
  expect(exercises(p)).toEqual([]);
  expect(() => startMixed(s, p, '2/1', r.card.id)).toThrow();
  const note = newId();
  s.notes.push({
    id: note,
    kind: 'learner',
    enabled: true,
    anchor,
    text: 'Only here',
    corrections: [],
  });
  const card = saveCard(s, { ...r.card, notes: [note] });
  recordResult(s, { ...r, card });
  s.notes[0].enabled = false;
  expect(practiceAdvice(s)).toEqual([]);
  expect(() => acceptReview(s, r.id, at)).toThrow();
  expect(() => recordResult(s, { ...r, card, id: newId() })).toThrow();
});
