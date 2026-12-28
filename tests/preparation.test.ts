import { it, expect, afterEach } from 'vitest';
import { deleteDB } from 'idb';
import { strFromU8, unzipSync } from 'fflate';
import { newSubject, type Subject, SubjectSchema } from '../src/subjects/model';
import { analyze } from '../src/subjects/analysis';
import { captureText } from '../src/subjects/article';
import {
  batch,
  approveBatch,
  checkSelection,
  groupPreview,
  rankingInput,
  findings,
  type Choice,
  type Finding,
} from '../src/subjects/preparation';
import { approveNote, previewNote, setGoal, planReview } from '../src/subjects/concepts';
import { register } from '../src/subjects/lexicon';
import {
  saveSubject,
  exportBank,
  exportSubject,
  importSubject,
  listSubjects,
} from '../src/subjects/store';

const A =
  'Quiero hablar con mi vecina. Cuando era niño, jugaba en el parque. Encontré una brújula en el cajón.';
const B =
  'De pequeños, hablábamos todos los días. Hablamos por teléfono. Ayer hablamos por teléfono. Me di cuenta de que faltaba algo. Antes jugaba aquí cada tarde. El desenlace sorprendió al público. Se sentó en un banco del parque.';
const now = '2026-01-10T00:00:00.000Z';
const clean = () => deleteDB('autodidaction-subjects');
afterEach(clean);
async function fixture(s: Subject, text: string, lang = 'es') {
  const t = await captureText('Local article', text);
  s.sources.push(t);
  const run = () => analyze(text, lang, t.version, new AbortController().signal, () => {});
  const analysis = await run();
  expect(analysis.failed).toEqual([]);
  const results = (next = s) => findings(next, t, text, 1, lang, analysis.items, now);
  const hit = (word: string) => results().find((r) => r.item.surface === word)!;
  return { results, hit, t, run };
}
function choice(hit: Finding, mode: Choice['mode']): Choice {
  return { hit, mode, edited: hit.item, comment: '', links: [] };
}
async function richer() {
  const s = newSubject('Español');
  const a = await fixture(s, A),
    b = await fixture(s, B);
  const s0 = b.results();
  expect(s0.every((h) => !h.match.registered && h.reasons.every((r) => !r.includes('goal')))).toBe(
    true,
  );
  const proposal = batch(s, 'es', [
    choice(a.hit('hablar'), 'familiar'),
    choice(a.hit('jugaba'), 'grammar'),
    choice(a.hit('era'), 'sentence'),
  ]);
  approveBatch(s, proposal);
  const feature = s.lexicon.find((x) => x.kind === 'grammar')!.concept;
  setGoal(s, 'Recognize habitual past actions', [feature]);
  s.notes[0].concept = feature;
  expect(s.lexicon.some((x) => x.lemma === 'brújula')).toBe(false);
  const h = b.hit('hablábamos');
  expect(h.match.familiar).toBe(true);
  expect(h.conjugation).toBe(true);
  expect(h.reasons.join(' ')).toContain('Your goal');
  for (const h of b
    .results()
    .filter((h) => /^(Me |Antes )/.test(h.sentence.quote!) && !h.item.expression))
    register(s, 'es', h.item, undefined, 'familiar');
  register(s, 'es', { ...b.hit('banco').item, sense: 'financial institution' }, undefined, 'study');
  planReview(s, {
    concept: feature,
    at: '2026-01-01T00:00:00.000Z',
    priority: 1,
    reason: 'Earlier exercise',
    skill: 'Usage',
  });
  return { s, b, feature };
}
it('LF01–07, LF09 separates S0–S4 evidence, sentence-only choice, form recognition, expression, new sense and corrected readings', async () => {
  const { s, b, feature } = await richer();
  const sentence = b.hit('jugaba');
  expect(sentence.match.familiar && sentence.due).toBe(true);
  expect(b.results().find((h) => h.item.expression)?.item.lemma).toBe('darse cuenta de');
  expect(b.hit('desenlace').match.registered).toBe(false);
  expect(b.hit('banco').reasons).toContain('New sense');
  const before = structuredClone(s);
  approveBatch(
    s,
    batch(s, 'es', [
      { ...choice(sentence, 'sentence'), links: [feature], comment: 'Every afternoon' },
    ]),
  );
  expect(s.lexicon).toEqual(before.lexicon);
  expect(s.reviews).toEqual(before.reviews);
  expect(s.attempts).toHaveLength(0);
  const selection = { subject: s.id, rev: s.rev, targets: [feature], examples: [s.notes[1].id] };
  expect(checkSelection(s, selection)).toEqual(selection);
  s.notes.forEach((n) => (n.enabled = false));
  expect(() => checkSelection(s, selection)).toThrow();
  expect(b.hit('jugaba').reasons).not.toContain('Related saved example');
  expect(b.hit('jugaba').reasons.join()).toContain('Your goal');
  s.notes[1].enabled = true;
  const restore = await exportSubject(await saveSubject(s, 0));
  await clean();
  const again = await importSubject(restore);
  expect(again.notes[1].anchor).toEqual(sentence.sentence);
  expect(again.lexicon).toEqual(s.lexicon);
  approveBatch(s, batch(s, 'es', [choice(b.hit('hablábamos'), 'form')]));
  expect(b.hit('hablábamos').match.formFamiliar).toBe(true);
  expect(s.attempts).toHaveLength(0);
  const c = choice(b.hit('Hablamos'), 'correction');
  c.edited = { ...c.edited, grammar: ['present indicative'], alternatives: [] };
  approveBatch(s, batch(s, 'es', [c]));
  expect(b.hit('Hablamos').item.grammar).toEqual(['present indicative']);
  expect(b.hit('hablamos').item.grammar).toEqual(['preterite indicative']);
});
it('LF18, LF23 groups repeated passages, rechecks scope and recovers a lost acknowledgement', async () => {
  const s = newSubject('es');
  const { results } = await fixture(
    s,
    'De pequeños, hablábamos todos los días. Me di cuenta de que faltaba algo. De pequeños, hablábamos todos los días.',
  );
  const both = groupPreview(results()).find((g) => g.hits[0].item.surface === 'hablábamos')!;
  expect(both.hits).toHaveLength(2);
  const word = choice(both.hits[1], 'study');
  word.edited = { ...word.edited, sense: 'talk' };
  const plan = batch(s, 'es', [word, choice(both.hits[1], 'sentence')]);
  expect(() => approveBatch({ ...s, rev: 2 }, plan)).toThrow();
  approveBatch(s, plan);
  const stored = await saveSubject(s, 0);
  const recovered = (await listSubjects())[0];
  approveBatch(recovered, plan);
  expect(recovered).toEqual(stored);
  expect(recovered.notes[0].anchor!.start).toBeGreaterThan(40);
  expect(recovered.lexicon.find((e) => e.lemma === 'hablar')!.forms[0].item.sense).toBe('talk');
});
it('LF24 strips article bodies and unrelated records while transferring forms, corrections, Japanese and one chosen example', async () => {
  const { s, b } = await richer();
  const change = choice(b.hit('Hablamos'), 'correction');
  change.edited = { ...change.edited, alternatives: [], grammar: ['present indicative'] };
  approveBatch(s, batch(s, 'es', [change, choice(b.hit('banco'), 'study')]));
  const j = await fixture(
    s,
    '毎日りんごを食べる。毎日りんごをたべる。昨日りんごを食べました。',
    'ja',
  );
  for (const w of ['食べる', 'たべる', '食べました'])
    register(s, 'ja', j.hit(w).item, j.hit(w).token, 'study');
  approveNote(s, previewNote(s, { kind: 'learner', text: 'UNRELATED PRIVATE NOTE' }));
  const saved = await saveSubject(s, 0),
    bytes = await exportBank(saved, [s.notes[0].id]);
  const metadata = strFromU8(unzipSync(bytes)['subject.json']);
  for (const str of ['UNRELATED PRIVATE NOTE', 'Quiero hablar', 'Se sentó', 'brújula', 'https://'])
    expect(metadata).not.toContain(str);
  await clean();
  const bank = await importSubject(bytes);
  expect(await importSubject(bytes)).toEqual(bank);
  expect(bank.notes).toHaveLength(1);
  expect(bank.lexicon).toEqual(s.lexicon);
  expect(bank.occurrences.some((o) => o.corrections.length)).toBe(true);
  expect(bank.sources.every((t) => !t.text && t.omitted)).toBe(true);
  expect(bank.lexicon.find((x) => x.lemma === 'banco')!.forms).toHaveLength(2);
  const fresh = await fixture(bank, 'De niños, hablábamos en el banco del parque.');
  expect(fresh.hit('hablábamos').match.familiar).toBe(true);
  expect(fresh.hit('banco').match.sense).toBe(true);
  await saveSubject({ ...bank, name: 'Changed' }, bank.rev);
  await expect(importSubject(bytes)).rejects.toThrow(/different history/);
});
it('keeps the personal ranking input fixed with 2000 unrelated entries', async () => {
  const { s, b } = await richer();
  const measure = () => JSON.stringify(rankingInput(groupPreview(b.results())));
  const baseline = measure();
  for (let i = 0; i < 2000; i++) {
    const lemma = 'UNRELATED_' + i;
    register(
      s,
      'es',
      { start: 0, end: lemma.length, lemma, surface: lemma, grammar: [], alternatives: [] },
      undefined,
      'familiar',
    );
  }
  SubjectSchema.parse(s);
  expect(measure()).toBe(baseline);
  expect(baseline.length).toBeLessThanOrEqual(4000);
}, 15000);

it('AC03 corrects B3 only, carries the reviewed reading to a new tutor request and respects opt-out', async () => {
  const { buildSubjectRequest } = await import('../src/subjects/subjectRequest');
  const s = newSubject('Correction');
  const { hit } = await fixture(s, B);
  const b3 = hit('hablamos');
  const wrong = choice(b3, 'correction');
  wrong.edited = { ...wrong.edited, grammar: ['present indicative'] };
  approveBatch(s, batch(s, 'es', [wrong]));
  expect(hit('hablamos').item.grammar).toEqual(['present indicative']);
  const correction = choice(hit('hablamos'), 'correction');
  correction.edited = { ...correction.edited, grammar: ['preterite indicative'] };
  approveBatch(s, batch(s, 'es', [correction]));
  const saved = await saveSubject(s, 0);
  const profile = (await listSubjects()).find((x) => x.id === saved.id)!;
  const ask = (h: Finding, use = true) =>
    buildSubjectRequest(
      { subject: profile, anchor: h.sentence, passage: h.sentence.quote! },
      'Explain the tense.',
      undefined,
      use,
    ).request.subjectContext;
  expect(ask(b3)?.usageCorrections).toEqual(['hablamos · hablar · preterite indicative']);
  expect(ask(hit('Hablamos'))?.usageCorrections).toBeUndefined();
  expect(ask(b3, false)?.usageCorrections).toBeUndefined();
  expect(hit('Hablamos').item.alternatives).toHaveLength(2);
});
