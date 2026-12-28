import { afterEach, expect, it } from 'vitest';
import { deleteDB } from 'idb';
import { newId } from '../src/domain';
import { sha256 } from '../src/reader/hash';
import { compare, correctOccurrence, register, registerGrammar } from '../src/subjects/lexicon';
import { newSubject, SubjectSchema, type Subject, type Anchor } from '../src/subjects/model';
import type { Analysis } from '../src/subjects/linguistic';
import {
  saveSubject,
  exportSubject,
  importSubject,
  listSubjects,
  eraseSubject,
} from '../src/subjects/store';

afterEach(async () => {
  await deleteDB('autodidaction-subjects');
});

function analysis(surface: string, lemma = surface, more: Partial<Analysis> = {}): Analysis {
  const start = more.start ?? 0;
  return {
    surface,
    lemma,
    start,
    end: start + surface.length,
    grammar: [],
    alternatives: [],
    ...more,
  };
}
async function capture(s: Subject, text: string) {
  const source = newId(),
    version = await sha256(new TextEncoder().encode(text));
  s.sources.push({
    id: source,
    title: 'Fixture',
    kind: 'text',
    pages: 1,
    enabled: true,
    version,
    text,
  });
  return (a: Analysis): Anchor => ({
    source,
    version,
    start: a.start,
    end: a.end,
    quote: a.surface,
  });
}
async function restore(s: Subject) {
  const saved = await saveSubject(s, 0);
  const [loaded] = await listSubjects();
  expect(loaded).toEqual(saved);
  const bytes = await exportSubject(saved);
  await eraseSubject(saved);
  await deleteDB('autodidaction-subjects');
  return importSubject(bytes);
}

it('LF-01/03/05/06 preserves independent lemma, form, expression, sense and recall evidence', () => {
  const s = newSubject('A');
  const word = analysis('hablábamos', 'hablar', { grammar: ['imperfect indicative'] });
  register(s, 'Spanish', analysis('hablar'), undefined, 'familiar');
  expect(compare(s, 'es', word)).toMatchObject({
    familiar: true,
    registered: true,
    form: false,
    formFamiliar: false,
    grammar: [],
  });
  expect(compare(s, 'ja', word).registered).toBe(false);
  register(s, 'es', word, undefined, 'study');
  expect(compare(s, 'es', word)).toMatchObject({ form: true, formFamiliar: false });
  register(s, 'es', word, undefined, 'form');
  expect(compare(s, 'es', word).formFamiliar).toBe(true);
  expect(s.reviews).toHaveLength(0);
  expect(s.attempts).toHaveLength(0);
  const bench = analysis('banco', 'banco', { sense: 'bench' });
  register(s, 'es', { ...bench, sense: 'financial institution' }, undefined, 'study');
  expect(compare(s, 'es', bench)).toMatchObject({ registered: true, sense: false });
  register(s, 'es', bench, undefined, 'study');
  expect(s.lexicon.find((e) => e.lemma === 'banco')?.forms).toHaveLength(2);
  for (const part of ['dar', 'cuenta', 'de'])
    register(s, 'es', analysis(part), undefined, 'familiar');
  const expression = analysis('Me di cuenta de', 'darse cuenta de', { expression: true });
  expect(compare(s, 'es', expression).registered).toBe(false);
  register(s, 'es', expression, undefined, 'study');
  expect(compare(s, 'es', expression).form).toBe(true);
});

it('LF-08/10 rechecks feature meaning against the latest permitted language registry', () => {
  const s = newSubject('Grammar');
  const a = 'pretérito imperfecto de indicativo',
    b = 'imperfect indicative';
  const approve = (name: string) => () => registerGrammar(s, 'es', name, 'habitual past');
  const first = approve(a),
    second = approve(b);
  const concept = first();
  expect(second()).toBe(concept);
  expect(s.concepts[0].aliases).toContain(b);
  expect(() => registerGrammar(s, 'es', b, 'future')).toThrow(/description/);
  const other = ['past tense', 'imperfect subjunctive'].map((v) => registerGrammar(s, 'es', v));
  expect(new Set([concept, ...other]).size).toBe(3);
  expect(registerGrammar(s, 'ja', b)).not.toBe(concept);
  expect(() => registerGrammar(s, 'es', a, undefined, ['past tense'])).toThrow(/Several/);
  expect(s.goals).toEqual([]);
  expect(s.reviews).toEqual([]);
});

it('LF-02/09 preserves one occurrence per token, with local corrections over late proposals and clean import', async () => {
  const s = newSubject('B');
  const text = 'Hablamos por teléfono.\n\nAyer hablamos por teléfono.';
  const at = await capture(s, text);
  const a = analysis('Hablamos', 'hablar', { alternatives: ['present', 'preterite'] });
  const b = analysis('hablamos', 'hablar', {
    start: text.indexOf('hablamos'),
    grammar: ['present'],
  });
  const local = { ...b, grammar: ['preterite'] };
  register(s, 'es', a, at(a), 'study');
  register(s, 'es', b, at(b), 'study');
  register(s, 'es', { ...b, grammar: ['indicative'] }, at(b), 'study');
  correctOccurrence(s, 'es', b, at(b), local);
  const loaded = await restore(s);
  expect(loaded.occurrences).toHaveLength(2);
  expect(loaded.occurrences[1].proposals).toHaveLength(2);
  expect(compare(loaded, 'es', a, at(a)).item).toEqual(a);
  expect(compare(loaded, 'es', b, at(b)).item).toEqual(local);
  expect(compare(loaded, 'es', b).item).toEqual(b);
  loaded.sources[0].enabled = false;
  expect(compare(loaded, 'es', b, at(b)).item).toEqual(b);
  expect(() => correctOccurrence(loaded, 'es', b, at(b), local)).toThrow(/available/);
});

it('LF-11 through LF-15 retain kana variants, separate inflected readings and unresolved choices', async () => {
  const s = newSubject('Japanese');
  const text =
    '毎日りんごを食べる。\n毎日りんごをたべる。\n昨日りんごを食べました。\n今日\n今日は何曜日ですか。';
  const at = await capture(s, text);
  const base = ['食べる', 'たべる', '食べました'].map((v, i) =>
    analysis(v, '食べる', {
      start: text.indexOf(v),
      reading: 'たべる',
      surfaceReading: i === 2 ? 'たべました' : 'たべる',
      grammar: i === 2 ? ['polite past'] : [],
      attributes: { script: i === 1 ? 'kana' : 'mixed' },
    }),
  );
  const ids = base.map((t) => register(s, 'ja', t, at(t), 'study'));
  expect(new Set(ids).size).toBe(1);
  const ambiguous = analysis('今日', '今日', {
    start: text.indexOf('今日'),
    alternatives: ['きょう', 'こんにち'],
  });
  const context = analysis('今日', '今日', {
    start: text.lastIndexOf('今日'),
    alternatives: ambiguous.alternatives,
  });
  register(s, 'ja', ambiguous, at(ambiguous), 'study');
  correctOccurrence(s, 'ja', context, at(context), {
    ...context,
    reading: 'きょう',
    alternatives: [],
  });
  const loaded = await restore(s);
  expect(loaded.lexicon[0].forms.map((f) => f.item)).toEqual(base);
  expect(compare(loaded, 'ja', context, at(context)).item.reading).toBe('きょう');
  expect(compare(loaded, 'ja', ambiguous, at(ambiguous)).item).toEqual(ambiguous);
});

it('LF-17 preserves exact NFC and NFD source spans while separating hablo and habló', async () => {
  const s = newSubject('Accents');
  const strings = ['hablo', 'habló', 'hablo\u0301'];
  const text = strings.join(' ');
  const at = await capture(s, text);
  for (const v of strings) {
    const item = analysis(v, 'hablar', { start: text.indexOf(v) });
    register(s, 'es', item, at(item), 'study');
  }
  const loaded = await restore(s);
  expect(loaded.lexicon[0].forms).toHaveLength(2);
  expect(loaded.occurrences.map((o) => o.anchor.quote)).toEqual(strings);
  expect(loaded.occurrences[1].forms).toEqual(loaded.occurrences[2].forms);
});

it('rejects foreign identities, detached proposals and unsafe attributes on import', async () => {
  const s = newSubject('Boundaries');
  const item = analysis('hablo', 'hablar');
  const at = await capture(s, item.surface);
  register(s, 'es', item, at(item), 'study');
  expect(SubjectSchema.safeParse(s).success).toBe(true);
  const form = s.lexicon[0].forms[0];
  form.grammar.push(newId());
  expect(SubjectSchema.safeParse(s).success).toBe(false);
  form.grammar = [];
  form.item.attributes = { 'not valid': 'test' };
  expect(SubjectSchema.safeParse(s).success).toBe(false);
  delete form.item.attributes;
  s.occurrences[0].proposals[0].surface = 'habla';
  expect(SubjectSchema.safeParse(s).success).toBe(false);
});

it('keeps repeated same-page PDF tokens independently correctable', () => {
  const s = newSubject('PDF');
  const source = newId(),
    version = 'a'.repeat(64);
  s.sources.push({ id: source, title: 'Repeated', kind: 'pdf', pages: 1, enabled: true, version });
  const a = { source, version, page: 1, quote: 'hablamos' };
  const one = analysis('hablamos', 'hablar', { start: 2 });
  const two = analysis('hablamos', 'hablar', { start: 42 });
  register(s, 'es', one, a, 'study');
  register(s, 'es', two, a, 'study');
  correctOccurrence(s, 'es', two, a, { ...two, grammar: ['preterite'] });
  const restored = SubjectSchema.parse(s);
  expect(restored.occurrences).toHaveLength(2);
  expect(compare(restored, 'es', one, a).item.grammar).toEqual([]);
  expect(compare(restored, 'es', two, a).item.grammar).toEqual(['preterite']);
});

it('withholds a match for a homograph when the proposed part of speech is absent', () => {
  const s = newSubject('Homonyms');
  const item = analysis('bank');
  const noun = register(s, 'en', { ...item, pos: 'noun' }, undefined, 'familiar');
  register(s, 'en', { ...item, pos: 'verb' }, undefined, 'study');
  expect(compare(s, 'en', item)).toMatchObject({
    registered: false,
    ambiguous: true,
    familiar: false,
  });
  expect(compare(s, 'en', { ...item, pos: 'noun' }).concept).toBe(noun);
  expect(() => register(s, 'en', item, undefined, 'study')).toThrow(/Ambiguous/);
});
