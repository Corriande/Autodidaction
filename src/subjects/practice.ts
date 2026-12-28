import type { Card, Side } from './model';
import type { Direction } from './cards';

export const opposite = (side: Direction): Direction => (side === 'front' ? 'back' : 'front');
export const uniqueCards = (cards: Card[]) => [...new Map(cards.map((c) => [c.id, c])).values()];
export function shuffle<T>(values: T[], random = Math.random) {
  const copy = values.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
const fold = (s: string) => s.normalize('NFC').toLowerCase();
function equivalents(side: Side) {
  return new Set(
    [side.text, ...side.alternatives].map((t) => fold(t).trim().replace(/\s+/gu, ' ')),
  );
}
type Candidate = { card: Card; front: Set<string>; back: Set<string> };
function conflict(a: Candidate, b: Candidate) {
  return [...a.front].some((t) => b.front.has(t)) || [...a.back].some((t) => b.back.has(t));
}

// A greedy draw can paint itself into a corner. Try the next card when its
// remaining compatible choices cannot fill the board. Collapse identical pairs.
function choose(pool: Candidate[], count: number): Card[] | undefined {
  if (pool.length < count) return;
  if (count === 1) return [pool[0].card];
  if (
    new Set(pool.map((c) => c.front.values().next().value)).size < count ||
    new Set(pool.map((c) => c.back.values().next().value)).size < count
  )
    return;
  for (let i = 0; i <= pool.length - count; i++) {
    const next = pool[i];
    const rest = pool.slice(i + 1).filter((t) => !conflict(next, t));
    const found = choose(rest, count - 1);
    if (found) return [next.card, ...found];
  }
}
export function drawBoard(cards: Card[], random = Math.random) {
  const pool = uniqueCards(cards);
  const seen = new Set<string>();
  const choices = pool
    .map((card) => ({ card, front: equivalents(card.front), back: equivalents(card.back) }))
    .filter((c) => {
      const key = JSON.stringify([[...c.front].sort(), [...c.back].sort()]);
      if (seen.has(key) || c.front.has('') || c.back.has('')) return false;
      seen.add(key);
      return true;
    });
  const four = choose(choices, 4);
  if (!four) return;
  const left = shuffle(four, random);
  const right = shuffle(four, random);
  if (right.every((c, i) => left[i] === c)) right.push(right.shift()!);
  // Cycling already-used cards to the tail gives previously skipped variants priority.
  return { left, right, queue: [...pool.filter((c) => !four.includes(c)), ...four] };
}
export type Pick = { column: 'left' | 'right'; id: string };
export function pickPair(prev: Pick | undefined, next: Pick) {
  if (!prev || prev.column === next.column)
    return { selection: prev?.id === next.id ? undefined : next };
  const prompt = prev.column === 'left' ? prev : next;
  return { selection: undefined, prompt: prompt.id, matched: prev.id === next.id };
}
export const secondsLeft = (deadline: number, now: number) =>
  Math.max(0, Math.ceil((deadline - now) / 1000));

const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
export function graphemes(value: string) {
  return Array.from(segmenter.segment(value.normalize('NFC')), (s) => s.segment);
}
export const fixed = (g: string) => /^[\s\p{P}]/u.test(g);
type Variant = { text: string; slots: string[]; letters: string[] };
export type Shape = Variant[];
export function spellings(side: Side): Shape[] {
  const groups = new Map<string, Shape>();
  for (const text of [side.text, ...side.alternatives]) {
    const slots = graphemes(text);
    const letters = slots.filter((g) => !fixed(g));
    if (!letters.length) continue;
    const pattern = JSON.stringify(slots.map((g) => (fixed(g) ? g : null)));
    const group = groups.get(pattern) ?? [];
    if (!group.some((v) => fold(v.text) === fold(text))) group.push({ text, slots, letters });
    groups.set(pattern, group);
  }
  return [...groups.values()];
}
function viable(group: Shape, index: number, letter: string) {
  return group.filter((v) => fold(v.letters[index] ?? '') === fold(letter));
}
export function matchingTarget(group: Shape, prefix: string) {
  const typed = graphemes(prefix);
  return group.find((v) => typed.every((g, i) => fold(v.letters[i] ?? '') === fold(g))) ?? group[0];
}
export function slotsFor(group: Shape, prefix: string, hint: boolean) {
  const typed = graphemes(prefix);
  const target = matchingTarget(group, prefix);
  let i = 0;
  return target.slots.map((g) => {
    if (fixed(g)) return { kind: 'fixed', text: g };
    const index = i++;
    if (index < typed.length) return { kind: 'entered', text: typed[index] };
    if (hint && (index === 0 || index === target.letters.length - 1))
      return { kind: 'hint', text: g };
    return { kind: 'empty', text: '' };
  });
}
// Validate the full candidate after a replacement, delete, paste or IME commit.
// Filtering against the complete prefix prevents hybrids across accepted variants.
export function checkInput(group: Shape, previous: string, next: string) {
  let choices = group;
  const good: string[] = [];
  const entered = graphemes(next).filter((g) => !fixed(g));
  for (const g of entered) {
    choices = viable(choices, good.length, g);
    if (!choices.length) {
      const prefix = good.join('');
      const keep = fold(prefix).startsWith(fold(previous)) && good.length < group[0].letters.length;
      return { value: keep ? prefix : previous, error: true, finished: undefined };
    }
    good.push(g);
  }
  return {
    value: good.join(''),
    error: false,
    finished: choices.find((v) => v.letters.length === good.length)?.text,
  };
}
