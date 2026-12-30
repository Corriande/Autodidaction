import { z } from 'zod';
import { readable, current, type Subject } from '../subjects/model';
import { visibleMessages, type ChatBook, type Thread, type Message } from './chatModel';

// The only admissible origins for future claims are an authored turn or correction.
// Generated text (including earlier tutoring) is history, never new evidence.
function originals(book: ChatBook, t: Thread, cross: boolean) {
  if (t.memory === 'fresh' || (cross && (!t.subject || t.memory !== 'shared'))) return [];
  const eligible = (m: Message) =>
    !m.omitted && !m.private && !m.legacy && m.role !== 'assistant' && m.subject === t.subject;
  if (!cross)
    return visibleMessages(book, t).filter(
      (m) => eligible(m) && (!m.attempt || m.attempt === t.attempt),
    );
  // An ancestor never contributes beyond the visible prefix. Siblings cannot
  // open a back door into an attempt. Shared approved subject notes are distinct.
  const excluded = new Set<string>();
  const threads = new Map(book.threads.map((k) => [k.id, k]));
  let step: Thread | undefined = t;
  while (step && !excluded.has(step.id)) {
    excluded.add(step.id);
    step = step.lineage ? threads.get(step.lineage.parent) : undefined;
  }
  const visible = new Set(t.turns);
  const allowed = new Set(
    book.threads
      .filter(
        (s) =>
          !excluded.has(s.id) &&
          s.subject === t.subject &&
          s.eligible &&
          (!s.archived || t.includeArchived) &&
          !s.attempt,
      )
      .map((s) => s.id),
  );
  return book.messages.filter(
    (m) => allowed.has(m.origin) && !m.attempt && !visible.has(m.id) && eligible(m),
  );
}
const extract = (m: Message) => ({
  id: m.id,
  text: m.correction || m.text,
  attempt: m.attempt,
  kind:
    m.role === 'problem'
      ? 'problem'
      : m.correction
        ? 'correction'
        : m.text.trim().endsWith('?')
          ? 'question'
          : 'learner statement',
});
type Evidence = ReturnType<typeof extract>;

function bounded(items: Evidence[]) {
  const keep: Evidence[] = [];
  for (const item of items) {
    if (keep.length >= 6) break;
    if (JSON.stringify([...keep, item]).length <= 4000) keep.push(item);
  }
  return keep;
}
export function continuityCandidates(book: ChatBook, t: Thread, cross: boolean) {
  if (!t.eligible || t.memory === 'independent' || (t.archived && !t.includeArchived)) return [];
  const rows = originals(book, t, cross);
  // Keep one entry per shared attempt, even when several projections mention it.
  const used = new Set<string>();
  return bounded(
    rows.reverse().flatMap((m) => {
      const key = m.attempt || m.id;
      if (used.has(key)) return [];
      used.add(key);
      return [extract(m)];
    }),
  );
}
export function validateSummary(raw: unknown, choices: Evidence[]) {
  const { ids } = z.strictObject({ ids: z.array(z.string().uuid()).max(4) }).parse(raw);
  if (new Set(ids).size !== ids.length) throw Error('Unexpected duplicate reference.');
  return ids.map((k) => {
    const row = choices.find((c) => c.id === k);
    if (!row) throw Error('The summary referred to an unavailable message.');
    return row;
  });
}
type Options = { subject?: Subject; profile: string[]; question: string; summary?: string[] };
const words = (s: string) => new Set(s.toLowerCase().match(/[\p{L}0-9]{4,}/gu) ?? []);
export function materials(s: Subject) {
  return s.notes.filter(
    (n) => n.kind === 'sentence' && readable(s, n) && current(n).length <= 1500,
  );
}
export function projectChat(
  book: ChatBook,
  t: Thread,
  { subject, profile, question, summary = [] }: Options,
) {
  if (t.subject !== subject?.id)
    throw Error('This subject is unavailable. Choose a different scope.');
  const shared = t.memory === 'shared';
  const selected =
    t.material && subject ? materials(subject).find((n) => n.id === t.material) : undefined;
  if (t.material && !selected)
    throw Error('The selected excerpt is unavailable. Change Material and retry.');
  const passage = selected ? { locator: selected.id, text: current(selected) } : undefined;
  const records = originals(book, t, false);
  const cross = shared && summary.length ? continuityCandidates(book, t, true) : [];
  const chosen = cross.filter((m) => summary.includes(m.id));
  const latest = records.slice().reverse().map(extract);
  const bag = words(question);
  const matches = (text: string) => Array.from(words(text)).some((w) => bag.has(w));
  const currentNotes: Evidence[] = [];
  const events = new Set<string>();
  if (shared && subject) {
    for (const n of subject.notes.slice().reverse()) {
      if (currentNotes.length >= 6) break;
      if (n.kind === 'sentence' || !readable(subject, n) || n.id === selected?.id) continue;
      const event = n.attempt ?? n.id;
      if (events.has(event)) continue;
      const label = subject.concepts.find((c) => c.id === n.concept)?.label;
      if (!(
        matches(current(n)) ||
        matches(label ?? '') ||
        (n.concept && n.concept === selected?.concept)
      ))
        continue;
      currentNotes.push({
        id: n.id,
        kind: n.corrections.length ? 'correction' : n.kind,
        text: current(n),
        attempt: n.attempt,
      });
      events.add(event);
    }
  }
  const priority = latest.filter(
    (m) => m.kind === 'problem' || m.kind === 'correction' || summary.includes(m.id),
  );
  const candidates = [
    ...priority,
    ...currentNotes,
    ...chosen,
    ...latest.filter((m) => !priority.includes(m)),
  ];
  const preferences = shared ? profile.slice(0, 4).map((text) => text.slice(0, 280)) : [];
  while (JSON.stringify(preferences).length > 1000) preferences.pop();
  const context: Evidence[] = [];
  for (const item of candidates) {
    if (context.length === 6) break;
    if (JSON.stringify([...context, item]).length + JSON.stringify(preferences).length <= 4000)
      context.push(item);
  }
  if (latest.some((m) => m.kind === 'problem' && !context.includes(m)))
    throw Error(
      'Problem exceeds the context limit. Shorten the prompt or switch to a fresh question.',
    );
  return { question, passage, context, preferences, omitted: candidates.length - context.length };
}
