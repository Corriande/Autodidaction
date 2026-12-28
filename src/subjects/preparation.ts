import { newId } from '../domain';
import { appClock } from '../learning/clock';
import { canInspect } from './evidence';
import { sentences } from './article';
import { agenda, approveNote, previewNote } from './concepts';
import { comparisonIndex, compare, correctOccurrence, register, key, type Mode } from './lexicon';
import { AnalysisSchema, type Analysis } from './linguistic';
import { allowed, canonical, readable, type Subject, type Source, type Anchor } from './model';

export type Finding = {
  token: Anchor;
  sentence: Anchor;
  item: Analysis;
  original: Analysis;
  match: ReturnType<typeof compare>;
  reasons: string[];
  rank: number;
  due: boolean;
  conjugation: boolean;
  links: string[];
};
export type Group = { id: string; hits: Finding[] };
export function findings(
  s: Subject,
  t: Source,
  text: string,
  page: number,
  language: string,
  items: Analysis[],
  now = appClock.now(),
) {
  const matches: Finding[] = [];
  const indexLookup = comparisonIndex(s, language);
  const produced = new Map<string, string>();
  for (const a of s.attempts) {
    const r = a.cardResult;
    if (!r || r.mode !== 'typed' || a.outcome === 'skipped' || !canInspect(s, a)) continue;
    const answer = r.card[r.side === 'front' ? 'back' : 'front'];
    for (const id of r.card.forms)
      produced.set(
        id + '/' + key(answer.text),
        a.assisted
          ? 'Last typing attempt used help'
          : r.errors
            ? 'Last typing attempt included corrections'
            : 'Typed with immediate feedback',
      );
  }
  const spans = sentences(text);
  const due = agenda(s, now)
    .filter((a) => a.due)
    .map((a) => canonical(s, a.r.concept));
  const goals = s.goals
    .filter((g) => !g.archived)
    .map((g) => ({ ...g, concepts: g.concepts.map((c) => canonical(s, c)) }));
  const saved = new Set(
    s.notes
      .filter((n) => n.kind === 'sentence' && readable(s, n))
      .flatMap((n) => [n.concept, ...(n.links ?? [])])
      .filter((k): k is string => !!k)
      .map((c) => canonical(s, c)),
  );
  const make = (start: number, end: number): Anchor => ({
    source: t.id,
    version: t.version,
    quote: text.slice(start, end),
    ...(t.kind === 'pdf' ? { page } : { start, end }),
  });
  let index = 0;
  for (const original of [...items].sort((a, b) => a.start - b.start)) {
    if (text.slice(original.start, original.end) !== original.surface) continue;
    while (spans[index] && spans[index].end <= original.start) index++;
    const span = spans[index];
    if (!span) continue;
    const token = make(original.start, original.end),
      sentence = make(Math.min(original.start, span.start), Math.max(original.end, span.end));
    if (!allowed(s, token) || !allowed(s, sentence)) continue;
    const match = compare(s, language, original, token, indexLookup);
    const { item } = match;
    const links = [...match.grammar, ...(match.concept ? [match.concept] : [])].map((k) =>
      canonical(s, k),
    );
    const reasons: string[] = [];
    let rank = 0;
    const conjugation =
      !match.form &&
      (item.pos?.toLowerCase().includes('verb') || item.grammar.length > 0) &&
      key(item.lemma) !== key(item.surface);
    if (item.expression && !match.registered) {
      reasons.push('New expression');
      rank += 8;
    }
    if (match.ambiguous) reasons.push('Several entries could fit');
    else if (!match.registered) {
      reasons.push('Unregistered · familiarity unassessed');
      rank += 1;
    } else {
      reasons.push(match.familiar ? 'Familiar lemma' : 'Registered lemma');
      if (!match.form && key(item.lemma) !== key(item.surface)) {
        reasons.push('Unregistered form');
        rank += 6;
      }
      const production = produced.get(match.formId + '/' + key(item.surface));
      if (match.formFamiliar)
        reasons.push(production ? 'Form recognized' : 'Form recognized · production unassessed');
      if (production) {
        reasons.push(production);
        if (production.startsWith('Last')) rank += 3;
      }
      if (item.sense && !match.sense) {
        reasons.push('New sense');
        rank += 7;
      }
    }
    if (item.alternatives.length) {
      reasons.push('Ambiguous · ' + item.alternatives.join(' / '));
      rank += 4;
    }
    if (!match.registered) {
      if (conjugation) rank += 3;
      else if (item.sense) rank += 2;
    }
    if (item.grammar.length > match.grammar.length) reasons.push('Unregistered grammar');
    if (links.some((k) => saved.has(k))) {
      reasons.push('Related saved example');
      rank += 2;
    }
    const goal = goals.find((g) => g.concepts.some((k) => links.includes(k)));
    if (goal) {
      reasons.push('Your goal · ' + goal.title);
      rank += 6;
    }
    const isDue = links.some((k) => due.includes(k));
    if (isDue) {
      reasons.push('Review due');
      rank += 10;
    }
    matches.push({
      original,
      item,
      token,
      sentence,
      links,
      match,
      reasons,
      rank,
      due: isDue,
      conjugation: !!conjugation,
    });
  }
  return matches.sort((a, b) => b.rank - a.rank);
}
export function groupPreview(items: Finding[]) {
  const result = new Map<string, Group>();
  for (const hit of items) {
    const a = hit.item;
    const id = JSON.stringify([
      key(a.surface),
      a.lemma,
      a.reading,
      a.pos,
      a.expression,
      a.sense,
      a.grammar,
      a.alternatives,
      a.attributes,
      a.surfaceReading,
      hit.reasons,
    ]);
    if (!result.has(id)) result.set(id, { id, hits: [] });
    result.get(id)!.hits.push(hit);
  }
  return [...result.values()];
}
export function rankingInput(groups: Group[]) {
  const choices: unknown[] = [];
  for (const [index, g] of groups.slice(0, 10).entries()) {
    const h = g.hits[0];
    const row = {
      index,
      surface: h.item.surface,
      lemma: h.item.lemma,
      grammar: h.item.grammar,
      reasons: h.reasons,
      sentence: h.sentence.quote?.slice(0, 240),
    };
    if (JSON.stringify([...choices, row]).length > 4000) break;
    choices.push(row);
  }
  return choices;
}
export type Choice = {
  hit: Finding;
  mode: Mode | 'sentence' | 'correction';
  edited: Analysis;
  links: string[];
  comment: string;
};
export function batch(s: Subject, language: string, choices: Choice[]) {
  if (!choices.length) throw Error('Select at least one change.');
  return structuredClone({
    scope: s.id,
    rev: s.rev,
    operation: 'prepare/' + newId(),
    language,
    choices,
  });
}
export function approveBatch(s: Subject, b: ReturnType<typeof batch>) {
  if (s.id !== b.scope) throw Error('Different subject.');
  if (s.receipts.includes(b.operation)) return;
  if (s.rev !== b.rev) throw Error('The bank changed. Review your choices again.');
  for (const { mode, hit, edited, links, comment } of b.choices) {
    if (!allowed(s, hit.token) || !allowed(s, hit.sentence))
      throw Error('The original passage is unavailable.');
    if (mode === 'sentence') {
      const text = [hit.sentence.quote, comment.trim()].filter(Boolean).join('\n');
      approveNote(
        s,
        previewNote(s, {
          kind: 'sentence',
          text,
          anchor: hit.sentence,
          concept: links[0],
          links: links.slice(1),
        }),
      );
    } else {
      const next = AnalysisSchema.parse(edited);
      if (next.start !== hit.original.start || next.surface !== hit.original.surface)
        throw Error('The token changed.');
      if (
        mode === 'correction' ||
        JSON.stringify(next) !== JSON.stringify(AnalysisSchema.parse(hit.item))
      )
        correctOccurrence(s, b.language, hit.original, hit.token, next);
      if (mode !== 'correction') register(s, b.language, next, hit.token, mode);
    }
  }
  s.receipts.push(b.operation);
}
export type TargetSelection = {
  subject: string;
  rev: number;
  targets: string[];
  examples: string[];
  direction?: 'forward' | 'reverse';
};
export function checkSelection(s: Subject, input: TargetSelection) {
  if (
    s.id !== input.subject ||
    s.rev !== input.rev ||
    !input.targets.length ||
    input.targets.some((k) => !s.concepts.some((c) => c.id === k && !c.mergedInto)) ||
    input.examples.some(
      (id) => !s.notes.some((n) => n.id === id && n.kind === 'sentence' && readable(s, n)),
    )
  )
    throw Error('Recheck the selected targets and examples.');
  return input;
}
