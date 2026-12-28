import { afterEach, expect, it } from 'vitest';
import { deleteDB } from 'idb';
import { newId } from '../src/domain';
import { saveSubject, exportSubject, importSubject } from '../src/subjects/store';
import { nameConcept, planReview } from '../src/subjects/concepts';
import { eligible, cardSkill, saveCard, selectCards } from '../src/subjects/cards';
import { type Card, SubjectSchema, newSubject } from '../src/subjects/model';
import { captureText } from '../src/subjects/article';
const png =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
const draft = (): Card => ({
  id: newId(),
  revision: 1,
  decks: ['Math', 'Review'],
  concepts: [],
  forms: [],
  front: { text: 'Rank', alternatives: [] },
  back: { text: 'Dimension of the image', alternatives: ['Dimension of the range'] },
});
const clean = () => deleteDB('autodidaction-subjects');
afterEach(clean);
it('retains source-free formula and image, revisions and compatible directions without a model', async () => {
  const s = newSubject('Math');
  const c = saveCard(s, draft());
  const diagram = draft();
  diagram.front = { text: 'Diagram of $V$', image: png, alternatives: [] };
  saveCard(s, diagram);
  expect(eligible(diagram, 'standard', 'front')).toBeUndefined();
  expect(eligible(diagram, 'typed', 'front')).toBeUndefined();
  expect(eligible(diagram, 'typed', 'back')).toBeTruthy();
  expect(eligible(diagram, 'matching', 'front')).toBeTruthy();
  const old = structuredClone(c);
  saveCard(s, { ...old, back: { ...old.back, text: 'Number of independent columns' } });
  expect(c.revision).toBe(2);
  expect(() => saveCard(s, old)).toThrow();
  expect(() => saveCard(s, { ...draft(), decks: ['A', 'A'] })).toThrow();
  expect(() =>
    saveCard(s, { ...draft(), back: { ...c.back, image: 'data:image/svg+xml;phishing' } }),
  ).toThrow();
  const bytes = await exportSubject(await saveSubject(s, 0));
  await clean();
  const again = await importSubject(bytes);
  expect(again.cards).toEqual(s.cards);
  expect(again.cards[0].back.alternatives).toEqual(old.back.alternatives);
  expect(again.cards[1].front.image).toBe(png);
});
it('keeps one card reachable through overlapping topics, due skill, source, and deck', async () => {
  const s = newSubject('Topic');
  const t = await captureText('Example', 'A.');
  s.sources.push(t);
  const { id } = nameConcept(s, 'Rank', []);
  const c = saveCard(s, {
    ...draft(),
    concepts: [id],
    anchor: { source: t.id, version: t.version, start: 0, end: 2, quote: 'A.' },
  });
  const d = saveCard(s, { ...draft(), concepts: [id] });
  const due = {
    concept: id,
    skill: cardSkill(c, 'typed', 'back'),
    reason: 'Needs assistance',
    priority: 1,
    at: '2020-05-01T12:00:00.000Z',
  };
  planReview(s, due);
  expect(selectCards(s, { topic: id, deck: 'Math', due: true, source: t.id })).toEqual([c]);
  expect(selectCards(s, { due: true })).not.toContain(d);
  t.enabled = false;
  expect(selectCards(s, {})).toEqual([d]);
  t.removed = true;
  delete t.text;
  expect(selectCards(SubjectSchema.parse(s), {})).toHaveLength(2);
});
