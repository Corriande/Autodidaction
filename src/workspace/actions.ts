import { connected } from './sourcesSession';
import { type Source, type Subject, permittedAttempt } from '../subjects/model';
import { agenda } from '../subjects/concepts';
import { visibleCard } from '../subjects/cards';
import { traceEvent } from './meter';

export const tools = [
  ['Prepare', 'Prepare reading', 'article.prepare'],
  ['Cards', 'Flashcards', 'practice.cards'],
  ['Review', 'Review schedule', 'review.inspect'],
  ['Bank', 'Vocabulary', 'knowledge.bank'],
  ['Concepts', 'Concepts', 'knowledge.inspect'],
  ['Evidence', 'Practice history', 'evidence.inspect'],
  ['Goals', 'Study goals', 'goal.inspect'],
  ['Notes', 'Learning notes', 'memory.inspect'],
  ['Generate', 'Generate cards', 'card.draft'],
  ['Sources', 'Reading materials', 'source.browse'],
  ['Plan', 'Plan study', 'curriculum.draft'],
  ['Problem', 'Work a problem', 'practice.problem'],
  ['Discuss', 'New conversation', 'chat.new'],
] as const;
export type Tool = (typeof tools)[number][0];
export const usable = (t: Source) =>
  t.enabled && !t.removed && (t.detached ? !!connected(t.version) : t.kind === 'pdf' || !!t.text);
export function options(s: Subject) {
  return tools.map(([tab, label, id]) => {
    const requires = ['Prepare', 'Generate'].includes(tab);
    const material = s.sources.some(usable);
    const available = !requires || material || (tab === 'Generate' && !!s.lexicon.length);
    return {
      tab,
      label,
      id,
      available,
      needsSource: requires,
      effect: 'navigate' as const,
      reason: available ? '' : 'Add or reconnect material first',
      target: s.id,
      rev: s.rev,
    };
  });
}
export function prioritize(
  s: Subject,
  pins: string[],
  recommended: string[],
  dismissed: string[],
  now = new Date().toISOString(),
) {
  const due = agenda(s, now).filter((a) => a.due).length;
  const cards = s.cards.filter((c) => visibleCard(s, c)).length;
  const rows = options(s);
  const order = [
    ...pins,
    ...(s.mixed ? ['Evidence'] : []),
    ...(due ? ['Review'] : []),
    ...recommended.filter((x) => !dismissed.includes(s.id + x)),
    ...(cards ? ['Cards'] : []),
    'Prepare',
    'Sources',
    'Bank',
    'Notes',
  ];
  return [...new Set(order)].flatMap((k) =>
    rows.filter((x) => x.tab === k && (x.available || pins.includes(k))),
  );
}
export function resolve(s: Subject, tab: string) {
  const tool = options(s).find((x) => x.tab === tab);
  if (!tool) throw Error('This tool is unavailable. Choose All tools.');
  traceEvent({
    surface: 'home',
    action: tool.available ? 'local' : 'refusal',
    reason: tool.available ? undefined : 'missing',
  });
  return tool;
}
export function stats(s: Subject) {
  const recent = (items: string[]) => items.sort().at(-1);
  return {
    study: recent(s.notes.map((n) => n.createdAt || '')),
    practice: recent(s.attempts.filter((a) => permittedAttempt(s, a)).map((a) => a.at)),
    review: recent(agenda(s, new Date().toISOString()).map((a) => a.r.at)),
    due: agenda(s, new Date().toISOString()).filter((a) => a.due),
  };
}
