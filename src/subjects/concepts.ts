import { newId, nowISO } from '../domain';
import { scheduleReview } from '../learning/scheduler';
import {
  permittedAttempt,
  allowed,
  canonical,
  current,
  type Anchor,
  type Attempt,
  type Concept,
  type Observation,
  type Review,
  type Subject,
} from './model';

function value(text: string) {
  const result = text.trim();
  if (!result) throw Error('Enter a value first.');
  return result;
}
function requireSource(subject: Subject, a?: Anchor) {
  if (a && !allowed(subject, a)) throw Error('The original passage is unavailable.');
}
export function conceptById(s: Subject, id: string) {
  const c = s.concepts.find((c) => c.id === id);
  if (!c) throw Error('Choose a concept in this subject.');
  return c;
}
const normalized = (s: string) => s.normalize('NFC').trim().toLocaleLowerCase();
export function candidates(s: Subject, query: string) {
  const q = normalized(query);
  return s.concepts.filter((c) => [c.label, ...c.aliases].some((a) => normalized(a).includes(q)));
}
export function nameConcept(s: Subject, label: string, aliases: string[], id?: string) {
  const title = value(label);
  const c: Concept = id
    ? conceptById(s, id)
    : { id: newId(), label: title, aliases: [], anchors: [] };
  // A renamed item is still discoverable by its old name. An explicit edit can remove the alias later.
  const names = [...aliases, c.label]
    .map((a) => a.trim())
    .filter((a) => a && normalized(a) !== normalized(title));
  c.label = title;
  c.aliases = [...new Map(names.map((a) => [normalized(a), a])).values()];
  if (!id) s.concepts.push(c);
  return c;
}
export function samePassage(a: Anchor, b: Anchor) {
  return (
    a.source === b.source &&
    a.version === b.version &&
    a.page === b.page &&
    a.start === b.start &&
    a.end === b.end &&
    a.quote === b.quote &&
    JSON.stringify(a.region) === JSON.stringify(b.region)
  );
}
export function attach(s: Subject, id: string, anchor: Anchor) {
  requireSource(s, anchor);
  const c = conceptById(s, id);
  if (!c.anchors.some((a) => samePassage(a, anchor))) c.anchors.push(structuredClone(anchor));
}
export function merge(s: Subject, id: string, into?: string) {
  const c = conceptById(s, id);
  if (!into) {
    delete c.mergedInto;
    return;
  }
  if (id === into || c.mergedInto || conceptById(s, into).mergedInto)
    throw Error('Choose two distinct, unmerged concepts.');
  // Keep the old IDs, including separate schedules. Consumers resolve these redirects on read.
  c.mergedInto = into;
}

type NoteInput = Pick<
  Observation,
  'text' | 'anchor' | 'origin' | 'links' | 'concept' | 'kind' | 'attempt' | 'createdAt'
>;
export function previewNote(s: Subject, input: NoteInput) {
  requireSource(s, input.anchor);
  if (input.concept) conceptById(s, input.concept);
  return {
    subject: s.id,
    rev: s.rev,
    note: {
      ...structuredClone(input),
      id: newId(),
      createdAt: input.createdAt ?? nowISO(),
      text: value(input.text),
      enabled: true,
      corrections: [] as string[],
    },
  };
}

export function approveNote(s: Subject, pending: ReturnType<typeof previewNote>) {
  if (pending.subject !== s.id) throw Error('Subject changed. Preview the observation again.');
  const note = pending.note;
  if (s.notes.some((n) => n.id === note.id)) return;
  if (pending.rev !== s.rev) throw Error('This preview is stale. Review the change again.');
  requireSource(s, note.anchor);
  if (note.concept) conceptById(s, note.concept);
  s.notes.push(structuredClone(note));
}

export function updateNote(
  s: Subject,
  id: string,
  change: { correction: string } | { concept?: string } | { enabled: boolean },
) {
  const n = s.notes.find((n) => n.id === id);
  if (!n) throw Error('This observation is unavailable.');
  if ('enabled' in change) {
    n.enabled = change.enabled;
    return;
  }
  requireSource(s, n.anchor);
  if ('correction' in change) {
    const text = value(change.correction);
    if (text !== current(n)) n.corrections.push(text);
  } else if (change.concept) {
    conceptById(s, change.concept);
    n.concept = change.concept;
  } else delete n.concept;
}
export function setGoal(s: Subject, title: string, concepts: string[], id?: string) {
  for (const key of concepts) conceptById(s, key);
  const data = { title: value(title), concepts: [...new Set(concepts)] };
  if (!id) {
    s.goals.push({ id: newId(), ...data, archived: false });
    return;
  }
  const goal = s.goals.find((g) => g.id === id);
  if (!goal) throw Error('Objective unavailable.');
  Object.assign(goal, data);
}
export function moveGoal(s: Subject, id: string, direction: number) {
  const index = s.goals.findIndex((g) => g.id === id);
  const to = index + direction;
  if (index < 0 || to < 0 || to >= s.goals.length) return;
  const [goal] = s.goals.splice(index, 1);
  s.goals.splice(to, 0, goal);
}
function evidenceAvailable(s: Subject, r: Review) {
  if (!r.attempt) return true;
  const a = s.attempts.find((t) => t.id === r.attempt);
  return !!a && permittedAttempt(s, a);
}
export function agenda(s: Subject, now: string) {
  return s.reviews
    .filter((r) => evidenceAvailable(s, r))
    .map((r) => ({ r, due: !!r.due && Date.parse(r.due) <= Date.parse(now) }))
    .sort(
      (a, b) =>
        (a.r.due ? Date.parse(a.r.due) : Infinity) - (b.r.due ? Date.parse(b.r.due) : Infinity) ||
        b.r.priority - a.r.priority,
    );
}
export function planReview(
  s: Subject,
  inputs: Pick<Review, 'concept' | 'skill' | 'reason' | 'priority' | 'at'>,
  id?: string,
) {
  conceptById(s, inputs.concept);
  const r = id ? s.reviews.find((r) => r.id === id) : undefined;
  if (
    id &&
    (!r || r.concept !== inputs.concept || r.skill !== inputs.skill || !evidenceAvailable(s, r))
  )
    throw Error('Review changed.');
  if (
    !id &&
    s.reviews.some(
      (t) =>
        canonical(s, t.concept) === canonical(s, inputs.concept) &&
        normalized(t.skill) === normalized(inputs.skill),
    )
  )
    throw Error('This skill already has a target. Edit its existing review.');
  const next = {
    ...inputs,
    skill: value(inputs.skill),
    reason: value(inputs.reason),
    due: scheduleReview(inputs.priority, inputs.at),
  };
  if (r) Object.assign(r, next);
  else s.reviews.push({ id: newId(), ...next });
}
export function submitReflection(
  s: Subject,
  review: string,
  attempt: Pick<Attempt, 'id' | 'at' | 'answer' | 'outcome' | 'assisted'>,
) {
  const r = s.reviews.find((r) => r.id === review);
  if (!r || !evidenceAvailable(s, r)) throw Error('Review no longer available.');
  if (s.attempts.some((a) => a.id === attempt.id)) return;
  s.attempts.push({
    ...attempt,
    answer: value(attempt.answer),
    concept: r.concept,
    skill: r.skill,
  });
}
