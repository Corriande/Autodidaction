import { newId } from '../domain';
import { attach, conceptById, nameConcept, samePassage } from './concepts';
import { locationKey, tokenLocation } from './lexicalSchema';
import type { Entry } from './lexicalSchema';
import { AnalysisSchema, type Analysis } from './linguistic';
import { allowed, canonical, type Anchor, type Subject } from './model';

export const key = (v = '') => v.normalize('NFC').trim().toLowerCase().replace(/\s+/g, ' ');
export function languageKey(lang: string) {
  const v = key(lang);
  if (['es', 'español', 'spanish'].includes(v)) return 'es';
  if (['ja', '日本語', 'japanese'].includes(v)) return 'ja';
  if (!v) throw Error('Enter a language.');
  return v;
}
function feature(lang: string, value: string) {
  const label = key(value);
  if (
    lang === 'es' &&
    [
      'pretérito imperfecto de indicativo',
      'pretérito imperfecto del indicativo',
      'imperfect indicative',
      'imperfecto de indicativo',
    ].includes(label)
  )
    return 'imperfect indicative';
  return label;
}
// Build once for an immutable preview. Registration still resolves against
// the live draft so two approvals in one batch see each other's additions.
export function comparisonIndex(s: Subject, lang: string) {
  const language = languageKey(lang);
  const concepts = new Map(s.concepts.map((c) => [c.id, c]));
  const names = new Map<string, Entry[]>();
  for (const e of s.lexicon) {
    if (e.language !== language) continue;
    const c = concepts.get(e.concept);
    const normalized = new Set(
      [e.lemma, ...(c ? [c.label, ...c.aliases] : [])].map((n) =>
        e.kind === 'grammar' ? feature(language, n) : key(n),
      ),
    );
    for (const n of normalized) {
      const k = e.kind + '/' + n,
        list = names.get(k) ?? [];
      list.push(e);
      names.set(k, list);
    }
  }
  const tokens = new Map(
    s.occurrences.filter((o) => o.language === language).map((o) => [locationKey(o), o]),
  );
  return { names, tokens };
}
type Index = ReturnType<typeof comparisonIndex>;
type Match = { entry?: Entry; ambiguous: boolean };
function resolve(
  s: Subject,
  language: string,
  kind: Entry['kind'],
  label: string,
  pos?: string,
  index?: Index,
): Match {
  const normalize = kind === 'grammar' ? (v: string) => feature(language, v) : key;
  const query = normalize(label);
  const scoped = (index ? (index.names.get(kind + '/' + query) ?? []) : s.lexicon).filter(
    (e) =>
      e.language === language && e.kind === kind && (!pos || !e.pos || key(e.pos) === key(pos)),
  );
  const direct = scoped.filter((e) => normalize(e.lemma) === query);
  let matches = direct;
  if (!matches.length && index) matches = scoped;
  if (!matches.length && !index) {
    const aliases = new Set(
      s.concepts
        .filter((c) => [c.label, ...c.aliases].some((name) => normalize(name) === query))
        .map((c) => c.id),
    );
    matches = scoped.filter((e) => aliases.has(e.concept));
  }
  if (pos && matches.some((e) => key(e.pos) === key(pos)))
    matches = matches.filter((e) => key(e.pos) === key(pos));
  if (!matches.length) return { ambiguous: false };
  const targets = new Set(matches.map((e) => canonical(s, e.concept)));
  if (targets.size > 1) return { ambiguous: true };
  return { entry: matches.find((e) => targets.has(e.concept)) ?? matches[0], ambiguous: false };
}

function ensure(s: Subject, language: string, kind: Entry['kind'], label: string, pos?: string) {
  const found = resolve(s, language, kind, label, pos);
  if (found.ambiguous) throw Error('Ambiguous label. Specify a distinct name or part of speech.');
  if (found.entry) return found.entry;
  const concept = nameConcept(s, label, []);
  const entry: Entry = {
    language,
    kind,
    lemma: label.trim(),
    pos,
    concept: concept.id,
    forms: [],
    familiar: false,
  };
  s.lexicon.push(entry);
  return entry;
}

export function registerGrammar(
  s: Subject,
  lang: string,
  label: string,
  description?: string,
  aliases: string[] = [],
) {
  const language = languageKey(lang);
  const labels = [label, ...aliases].map((v) => v.trim()).filter(Boolean);
  const candidates = labels.map((v) => resolve(s, language, 'grammar', v));
  const ids = new Set(candidates.flatMap((c) => (c.entry ? [c.entry.concept] : [])));
  if (ids.size > 1 || candidates.some((c) => c.ambiguous))
    throw Error('Several features match. Resolve their aliases in Concepts first.');
  const entry = candidates.find((c) => c.entry)?.entry ?? ensure(s, language, 'grammar', label);
  if (description?.trim()) {
    if (entry.description && key(entry.description) !== key(description))
      throw Error(
        'This label already has another description. Choose a distinct label or edit the saved feature.',
      );
    entry.description = description.trim();
  }
  const c = conceptById(s, entry.concept);
  nameConcept(s, c.label, [...c.aliases, ...labels], c.id);
  return entry.concept;
}

function occurrence(s: Subject, language: string, anchor: Anchor, start: number) {
  return s.occurrences.find(
    (o) =>
      o.language === language && o.proposals[0]?.start === start && samePassage(o.anchor, anchor),
  );
}
function include(ids: string[], id: string) {
  if (!ids.includes(id)) ids.push(id);
}
function record(s: Subject, language: string, item: Analysis, anchor: Anchor) {
  if (
    !allowed(s, anchor) ||
    anchor.quote !== item.surface ||
    (anchor.start !== undefined && anchor.start !== item.start)
  )
    throw Error('Select the original token from an available source.');
  let o = occurrence(s, language, anchor, item.start);
  if (!o) {
    o = {
      anchor: structuredClone(anchor),
      language,
      concepts: [],
      forms: [],
      proposals: [],
      corrections: [],
    };
    s.occurrences.push(o);
  }
  if (![...o.proposals, ...o.corrections].some((t) => JSON.stringify(t) === JSON.stringify(item)))
    o.proposals.push(item);
  return o;
}

export function correctOccurrence(
  s: Subject,
  lang: string,
  original: Analysis,
  anchor: Anchor,
  corrected: Analysis,
) {
  const next = AnalysisSchema.parse(corrected);
  if (
    next.surface !== original.surface ||
    next.start !== original.start ||
    next.end !== original.end
  )
    throw Error('A correction cannot replace source text.');
  const o = record(s, languageKey(lang), AnalysisSchema.parse(original), anchor);
  if (JSON.stringify(o.corrections.at(-1)) !== JSON.stringify(next)) o.corrections.push(next);
}

const sameSpelling = (a: Analysis, b: Analysis) => key(a.surface) === key(b.surface);
function formKey(t: Analysis, lang: string) {
  // Repetition changes the span. It does not create a new lexical target.
  return JSON.stringify([
    key(t.surface),
    key(t.pos),
    key(t.sense),
    key(t.reading),
    key(t.surfaceReading),
    t.grammar.map((v) => feature(lang, v)).sort(),
    t.alternatives.map(key).sort(),
    Object.entries(t.attributes ?? {}).sort(([a], [b]) => a.localeCompare(b)),
  ]);
}

export function compare(
  s: Subject,
  lang: string,
  original: Analysis,
  anchor?: Anchor,
  index?: Index,
) {
  const language = languageKey(lang);
  const local =
    anchor && allowed(s, anchor) && original.surface === anchor.quote
      ? index
        ? index.tokens.get(tokenLocation(language, anchor, original.start))
        : occurrence(s, language, anchor, original.start)
      : undefined;
  const item = local?.corrections.at(-1) ?? original;
  const { entry, ambiguous } = resolve(
    s,
    language,
    item.expression ? 'expression' : 'lemma',
    item.lemma,
    item.pos,
    index,
  );
  const forms = entry?.forms ?? [];
  const linked = forms.filter((f) => sameSpelling(f.item, item));
  const matched = linked.find((f) => formKey(f.item, language) === formKey(item, language));
  const grammar = item.grammar.flatMap((label) => {
    const m = resolve(s, language, 'grammar', label, undefined, index);
    return m.entry ? [m.entry.concept] : [];
  });
  return {
    item,
    concept: entry?.concept,
    registered: !!entry,
    ambiguous,
    familiar: entry?.familiar ?? false,
    form: !!matched,
    spelling: !!linked.length,
    formFamiliar: matched?.familiar ?? false,
    formId: matched?.id,
    sense: !!item.sense && forms.some((f) => key(f.item.sense) === key(item.sense)),
    grammar: [...new Set(grammar)],
  };
}

export type Mode = 'familiar' | 'study' | 'form' | 'grammar';
export function register(
  s: Subject,
  lang: string,
  input: Analysis,
  anchor: Anchor | undefined,
  mode: Mode,
) {
  const language = languageKey(lang);
  const original = AnalysisSchema.parse(input);
  const o = anchor ? record(s, language, original, anchor) : undefined;
  const item = o?.corrections.at(-1) ?? original;
  function link(id: string) {
    if (anchor && o) {
      include(o.concepts, id);
      attach(s, id, anchor);
    }
    return id;
  }
  const labels = mode === 'grammar' && !item.grammar.length ? [item.lemma] : item.grammar;
  const grammar =
    mode === 'familiar'
      ? []
      : [...new Set(labels.map((label) => link(registerGrammar(s, language, label))))];
  if (mode === 'grammar') return grammar[0];
  const entry = ensure(s, language, item.expression ? 'expression' : 'lemma', item.lemma, item.pos);
  if (mode === 'familiar') entry.familiar = true;
  else {
    const id = formKey(item, language);
    let form = entry.forms.find((f) => formKey(f.item, language) === id);
    if (!form) {
      form = { id: newId(), item, grammar, familiar: false };
      entry.forms.push(form);
    }
    if (mode === 'form') form.familiar = true;
    if (o) include(o.forms, form.id);
  }
  return link(entry.concept);
}
