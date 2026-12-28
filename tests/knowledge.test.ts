import { expect, it } from 'vitest';
import { newId } from '../src/domain';
import {
  allowed,
  canonical,
  current,
  newSubject,
  readable,
  SubjectSchema,
  type Subject,
} from '../src/subjects/model';
import {
  agenda,
  approveNote,
  attach,
  candidates,
  merge,
  moveGoal,
  nameConcept,
  planReview,
  previewNote,
  samePassage,
  setGoal,
  submitReflection,
  updateNote,
} from '../src/subjects/concepts';

const at = '2026-01-01T08:00:00.000Z';
function algebra() {
  const s = newSubject('Linear algebra');
  const [a, b] = ['Geometry', 'Polynomials'].map((title, i) => {
    const source = {
      id: newId(),
      title,
      version: String(i).repeat(64),
      kind: 'pdf' as const,
      enabled: true,
      pages: 22,
    };
    s.sources.push(source);
    return {
      source: source.id,
      version: source.version,
      page: 6,
      quote: i ? 'independence of polynomials' : 'linearly independent',
    };
  });
  const id = nameConcept(s, 'Independence', ['Linear independence']).id;
  return { s, a, b, id };
}
function roundtrip(s: Subject) {
  return SubjectSchema.parse(JSON.parse(JSON.stringify(s)));
}

it('keeps two page-six links, local wording and same-name alternatives after rename and reload', () => {
  const { s, a, b, id } = algebra();
  attach(s, id, a);
  attach(s, id, b);
  attach(s, id, b);
  nameConcept(s, 'Independent vectors', ['Linear independence'], id);
  const before = structuredClone(s);
  expect(candidates(s, 'Independence').map((c) => c.id)).toEqual([id]);
  expect(candidates(s, 'independent')).toHaveLength(1);
  expect(s).toEqual(before);
  expect(samePassage(a, b)).toBe(false);
  const c = nameConcept(s, 'Basis', ['vector space basis']);
  const unrelated = nameConcept(s, 'basis', ['basis for an argument']);
  expect(candidates(s, 'BaSiS').map((c) => c.id)).toEqual([c.id, unrelated.id]);
  expect(canonical(s, c.id)).not.toBe(canonical(s, unrelated.id));
  expect(roundtrip(s).concepts[0].anchors).toEqual([a, b]);
});

it('merges as a reversible lookup without coalescing identities, events or distinct schedules', () => {
  const { s, a, b, id } = algebra();
  const duplicate = nameConcept(s, 'LI', []).id;
  attach(s, id, a);
  attach(s, duplicate, b);
  for (const concept of [id, duplicate]) {
    planReview(s, {
      concept,
      skill: 'proof',
      reason: 'Set up the equation',
      priority: concept === id ? 0.8 : 0.4,
      at,
    });
  }
  submitReflection(s, s.reviews[1].id, {
    id: newId(),
    answer: 'a = b = 0',
    outcome: 'partial',
    assisted: true,
    at,
  });
  approveNote(
    s,
    previewNote(s, {
      text: 'Try comparing coefficients.',
      kind: 'learner',
      concept: id,
      anchor: a,
    }),
  );
  const before = roundtrip(s);
  merge(s, id, duplicate);
  expect(() => merge(s, duplicate, id)).toThrow();
  const reloaded = roundtrip(s);
  expect(canonical(reloaded, id)).toBe(duplicate);
  expect(reloaded.reviews).toEqual(before.reviews);
  expect(reloaded.attempts).toEqual(before.attempts);
  expect(reloaded.notes).toEqual(before.notes);
  reloaded.sources[0].enabled = false;
  expect(readable(reloaded, reloaded.notes[0])).toBe(false);
  expect(allowed(reloaded, b)).toBe(true);
  reloaded.sources[0].enabled = true;
  merge(reloaded, id);
  expect(roundtrip(reloaded)).toEqual(before);
});

it('connects one unclassified statement after approval without overwriting earlier testimony', () => {
  const { s, a, id } = algebra();
  const text = 'I can see the picture, but I need help setting up the proof.';
  const preview = previewNote(s, { text, kind: 'learner', anchor: a, createdAt: at });
  expect(s.notes).toEqual([]);
  approveNote(s, preview);
  s.rev++;
  approveNote(s, preview);
  const original = roundtrip(s).notes[0];
  expect(original.concept).toBeUndefined();
  updateNote(s, original.id, { concept: id });
  const correction = 'I can set up the equation now. Comparing coefficients is the difficult part.';
  updateNote(s, original.id, { correction });
  updateNote(s, original.id, { correction });
  const restored = roundtrip(s);
  expect(restored.notes).toEqual([{ ...original, concept: id, corrections: [correction] }]);
  expect(current(restored.notes[0])).toBe(correction);
  updateNote(s, original.id, { enabled: false });
  expect(readable(s, s.notes[0])).toBe(false);
  updateNote(s, original.id, { concept: undefined });
  expect(s.notes[0].anchor).toEqual(a);
});

it('refuses another scope, stale target, revoked permission or obsolete source', () => {
  const { s, a, id } = algebra();
  const pending = previewNote(s, { kind: 'learner', anchor: a, text: 'A draft only' });
  expect(() => approveNote(newSubject('Outside'), pending)).toThrow();
  expect(() => approveNote({ ...s, rev: 1 }, pending)).toThrow();
  expect(() => attach(s, id, { ...a, version: 'b'.repeat(64) })).toThrow();
  s.sources[0].enabled = false;
  expect(() => approveNote(s, pending)).toThrow();
  expect(s.notes).toEqual([]);
});

it('keeps related goals, author order and recorded evidence independent', () => {
  const { s, id } = algebra();
  const sources = structuredClone(s.sources);
  setGoal(s, 'Set up proofs unaided', [id, id]);
  setGoal(s, 'Visualize independence', [id]);
  planReview(s, { concept: id, skill: 'proof', reason: 'Find a first step', priority: 0.7, at });
  const review = structuredClone(s.reviews[0]);
  const first = s.goals[0].id;
  moveGoal(s, first, 1);
  s.goals[1].archived = true;
  expect(roundtrip(s).goals[0]).toMatchObject({
    title: 'Visualize independence',
    archived: false,
    concepts: [id],
  });
  expect(s.reviews).toEqual([review]);
  expect(s.sources).toEqual(sources);
});

it('separates source-free due inspection, submissions, assistance and schedule changes', () => {
  const s = newSubject('Independent study'),
    concept = nameConcept(s, 'LI', []).id;
  planReview(s, { concept, skill: 'proof', reason: 'Compare coefficients', priority: 0.6, at });
  planReview(s, { concept, skill: 'recognition', reason: 'Look at sketches', priority: 0.05, at });
  const review = structuredClone(s.reviews);
  const later = '2026-01-04T08:00:00.000Z';
  expect(agenda(s, at).map((t) => t.due)).toEqual([false, false]);
  expect(agenda(s, later).map((t) => t.due)).toEqual([true, false]);
  expect(s.attempts).toEqual([]);
  expect(() =>
    planReview(s, { concept, skill: 'proof', reason: 'Duplicate', priority: 1, at }),
  ).toThrow();
  const answer = {
    id: newId(),
    at: later,
    answer: 'Two distinct directions',
    assisted: true,
    outcome: 'Successful',
  };
  submitReflection(s, s.reviews[1].id, answer);
  submitReflection(s, s.reviews[1].id, answer);
  expect(s.reviews).toEqual(review);
  expect(s.attempts).toEqual([{ ...answer, concept, skill: 'recognition' }]);
  expect(agenda(s, later)[0].due).toBe(true);
  planReview(
    s,
    { concept, skill: 'proof', reason: 'Leave it open', priority: 0, at: later },
    s.reviews[0].id,
  );
  expect(roundtrip(s).reviews[0].due).toBeUndefined();
});

it('withholds a dependent review and interpretation when its original evidence is restricted', () => {
  const { s, a, id } = algebra();
  planReview(s, { concept: id, skill: 'proof', reason: 'Review the proof', priority: 0.9, at });
  const attempt = newId();
  s.attempts.push({
    id: attempt,
    skill: 'proof',
    concept: id,
    assisted: false,
    at,
    anchor: a,
    answer: 'first step',
    outcome: 'partial',
  });
  s.reviews[0].attempt = attempt;
  approveNote(
    s,
    previewNote(s, {
      kind: 'interpretation',
      origin: 'What confused me?',
      text: 'Needs a hint.',
      attempt,
    }),
  );
  s.sources[0].enabled = false;
  expect(agenda(s, at)).toEqual([]);
  expect(readable(s, s.notes[0])).toBe(false);
  expect(() =>
    submitReflection(s, s.reviews[0].id, {
      id: newId(),
      assisted: false,
      at,
      answer: 'private',
      outcome: 'partial',
    }),
  ).toThrow();
});
