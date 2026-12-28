import type { Subject } from './model';

// An erasure is a new revision. Neither independent authoring nor a restored
// textbook belongs to its scope. Remove descendants, including earlier card
// snapshots which still contain a derived note reference after an edit.
export function eraseHistory(s: Subject) {
  const notes = new Set(s.notes.filter((n) => n.attempt).map((n) => n.id));
  const children = new Map<string, string[]>();
  for (const n of s.notes)
    for (const ref of n.basis ?? []) {
      const list = children.get(ref.note) ?? [];
      list.push(n.id);
      children.set(ref.note, list);
    }
  for (const id of notes) for (const child of children.get(id) ?? []) notes.add(child);
  const cards = new Set(
    s.cards.filter((c) => c.notes?.some((id) => notes.has(id))).map((c) => c.id),
  );
  s.notes = s.notes.filter((n) => !notes.has(n.id));
  s.cards = s.cards.filter((c) => !cards.has(c.id));
  for (const job of s.jobs)
    for (const part of job.sections) part.accepted = part.accepted.filter((id) => !cards.has(id));
  s.reviews = s.reviews.filter((r) => !r.attempt);
  delete s.mixed;
  s.attempts = [];
}
