import type { Card } from './model';
export type Mode = 'standard' | 'matching' | 'typed';
export type Direction = 'front' | 'back';
export type PlayResult = {
  id: string;
  session: string;
  card: Card;
  mode: Mode;
  side: Direction;
  outcome: string;
  assisted: boolean;
  errors: number;
  rating?: string;
  at: string;
  elapsedMs?: number;
};

export function cardSkill(card: Card, mode: Mode, side: Direction) {
  const task = { typed: 'Typed recall', matching: 'Recognition', standard: 'Self-assessment' }[
    mode
  ];
  return task + ' · ' + (side === 'front' ? 'front → back' : 'back → front') + ' · ' + card.id;
}
export function eligible(card: Card, mode: Mode, side: Direction) {
  const answer = card[side === 'front' ? 'back' : 'front'];
  if (mode === 'standard') return;
  if (
    mode === 'typed' &&
    (answer.open ||
      answer.image ||
      !/[^\s\p{P}]/u.test(answer.text) ||
      answer.text.length > 150 ||
      /[$\n]|\\\(|\\\[/.test(answer.text))
  )
    return 'Use standard review for an open, visual, mathematical or long answer.';
  if (
    mode === 'matching' &&
    [card.front, card.back].some(
      (s) =>
        s.open ||
        s.image ||
        s.text.length > 100 ||
        s.text.includes('\n') ||
        /\$|\\\(|\\\[/.test(s.text),
    )
  )
    return 'Match short plain-text pairs, or choose standard review.';
}
