import { CardSchema, allowed, readable, canonical, type Card, type Subject } from './model';
import { agenda } from './concepts';
import { appClock } from '../learning/clock';

export * from './cardRules';
export function visibleCard(s: Subject, c: Card) {
  const source = s.sources.find((t) => t.id === c.anchor?.source);
  return (
    (!c.anchor || allowed(s, c.anchor) || !!source?.removed) &&
    !c.notes?.some((k) => !s.notes.some((n) => n.id === k && readable(s, n)))
  );
}
export function saveCard(s: Subject, input: Card) {
  const next = CardSchema.parse(input);
  const current = s.cards.find((c) => c.id === next.id);
  if ((current?.revision ?? 1) !== next.revision) throw Error('The card changed. Review it again.');
  if (!visibleCard(s, next) || (!current && !allowed(s, next.anchor)))
    throw Error('A linked source or note is unavailable.');
  if (
    next.concepts.some((id) => !s.concepts.some((c) => c.id === id)) ||
    next.forms.some(
      (id) =>
        !s.lexicon.some(
          (e) => next.concepts.includes(e.concept) && e.forms.some((f) => f.id === id),
        ),
    )
  )
    throw Error('Unknown card target.');
  if (current) {
    if (JSON.stringify(current) === JSON.stringify(next)) return current;
    next.revision++;
    Object.assign(current, next);
    if (!next.anchor) delete current.anchor;
    if (!next.notes) delete current.notes;
    if (!next.origin) delete current.origin;
  } else {
    s.cards.push(next);
  }
  return next;
}
export function selectCards(
  s: Subject,
  filter: { deck?: string; topic?: string; source?: string; vocabulary?: boolean; due?: boolean },
  now = appClock.now(),
) {
  const due = filter.due
    ? agenda(s, now)
        .filter((a) => a.due)
        .map((a) => a.r)
    : [];
  const vocab = new Set(s.lexicon.map((e) => e.concept));
  return s.cards.filter(
    (c) =>
      visibleCard(s, c) &&
      (!filter.deck || c.decks.includes(filter.deck)) &&
      (!filter.topic || c.concepts.some((id) => canonical(s, id) === filter.topic)) &&
      (!filter.source || c.anchor?.source === filter.source) &&
      (!filter.vocabulary || c.concepts.some((k) => vocab.has(k))) &&
      (!filter.due ||
        due.some(
          (r) =>
            r.skill.endsWith(c.id) ||
            (!s.cards.some((x) => r.skill.endsWith(x.id)) &&
              c.concepts.some((k) => canonical(s, k) === canonical(s, r.concept))),
        )),
  );
}

/** Picture equality follows the immutable data URL stored on each card face.
 * Unlink edits only one revision. Erasure also redacts past attempt snapshots.
 */
export function pictureReferences(s: Subject, picture: string, erase = false) {
  let cards = 0,
    attempts = 0;
  const visit = (c: Card) => {
    let found = false;
    for (const face of [c.front, c.back])
      if (face.image === picture) {
        found = true;
        if (erase) delete face.image;
      }
    return found;
  };
  for (const a of s.attempts) if (a.cardResult && visit(a.cardResult.card)) attempts++;
  for (const c of s.cards)
    if (visit(c)) {
      cards++;
      if (erase) c.revision++;
    }
  return { cards, attempts };
}
