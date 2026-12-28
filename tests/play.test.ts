import { expect, it } from 'vitest';
import type { Card } from '../src/subjects/model';
import {
  checkInput,
  drawBoard,
  graphemes,
  pickPair,
  secondsLeft,
  shuffle,
  slotsFor,
  spellings,
} from '../src/subjects/practice';

function card(front: string, back: string, id = front): Card {
  return {
    id,
    revision: 1,
    concepts: [],
    forms: [],
    decks: [],
    front: { text: front, alternatives: [] },
    back: { text: back, alternatives: [] },
  };
}
const deck = [
  card('hablábamos', 'we used to speak'),
  card('banco del parque', 'park bench'),
  card('darse cuenta de', 'to realize'),
  card('食べる', 'たべる'),
  card('Span', 'all linear combinations'),
  card('Basis', 'independent spanning set'),
  card('Rank', 'dimension of image'),
  card('Kernel', 'vectors mapped to zero'),
];
const fixed = () => 0.7;

it('cycles eight pairs once before repeating and handles exactly four by reshuffling', () => {
  const first = drawBoard(shuffle(deck, fixed), fixed)!;
  const second = drawBoard(first.queue, fixed)!;
  expect(new Set([...first.left, ...second.left])).toHaveLength(8);
  expect(first.right).not.toEqual(first.left);
  expect(new Set(first.right)).toEqual(new Set(first.left));
  expect(drawBoard(first.left, fixed)?.left).toHaveLength(4);
  expect(drawBoard(first.left.slice(0, 3))).toBeUndefined();
  expect(drawBoard([...first.left.slice(0, 3), first.left[1]])).toBeUndefined();
});

it('rejects ambiguous rendered answers and accepted variants in either orientation, then backtracks to find a fair board', () => {
  const a = card('hablar', 'to speak'),
    b = card('conversar', 'TO  SPEAK');
  expect(drawBoard([a, b, ...deck.slice(0, 2)])).toBeUndefined();
  b.back.text = 'converse';
  b.back.alternatives = ['to speak'];
  expect(drawBoard([a, b, ...deck.slice(0, 2)])).toBeUndefined();
  b.back.alternatives = [];
  b.front.alternatives = ['hablar'];
  expect(drawBoard([a, b, ...deck.slice(0, 2)])).toBeUndefined();
  const clash = card('alias', 'meaning');
  clash.front.alternatives = [deck[0].front.text, deck[1].front.text];
  expect(drawBoard([clash, ...deck.slice(0, 4)])?.left).not.toContain(clash);
});

it('replaces or clears the first choice and attributes mismatch to the left prompt', () => {
  const a = { column: 'left' as const, id: 'a' },
    b = { column: 'left' as const, id: 'b' };
  expect(pickPair(undefined, a).selection).toEqual(a);
  expect(pickPair(a, b).selection).toEqual(b);
  expect(pickPair(a, a).selection).toBeUndefined();
  expect(pickPair({ column: 'right', id: 'a' }, b)).toMatchObject({ matched: false, prompt: 'b' });
  expect(pickPair(a, { column: 'right', id: 'a' }).matched).toBe(true);
  expect(secondsLeft(5000, 4999)).toBe(1);
  expect(secondsLeft(5000, 5000)).toBe(0);
  expect(secondsLeft(5000, 8000)).toBe(0);
});

const layouts = (text: string, ...alternatives: string[]) => spellings({ text, alternatives });
it('accepts NFC or NFD and preserves accents, errors, deletions and rapid replacements', () => {
  const [group] = layouts('habló');
  expect(checkInput(group, '', 'x')).toMatchObject({ error: true, value: '' });
  expect(checkInput(group, 'ha', 'hablo')).toMatchObject({ error: true, value: 'habl' });
  expect(checkInput(group, 'habl', 'x')).toMatchObject({ error: true, value: 'habl' });
  expect(checkInput(group, 'habl', 'ha')).toMatchObject({ error: false, value: 'ha' });
  expect(checkInput(group, 'ha', 'HABLO\u0301').finished).toBe('habló');
  expect(graphemes('o\u0301🇺🇸👨‍👩‍👦')).toHaveLength(3);
  expect(checkInput(layouts('たべる')[0], '', 'たべる').finished).toBe('たべる');
});
it('partitions answer layouts, never accepts a hybrid, and supplies spaces and punctuation', () => {
  const groups = layouts('cat', 'car', 'cut', 'cater', 'cat!');
  expect(groups.map((g) => g.length)).toEqual([3, 1, 1]);
  expect(checkInput(groups[0], 'cu', 'cur')).toMatchObject({ error: true, value: 'cu' });
  expect(checkInput(groups[0], 'ca', 'car').finished).toBe('car');
  expect(checkInput(groups[1], '', 'cater').finished).toBe('cater');
  const [phrase] = layouts('¡darse cuenta de!');
  expect(
    slotsFor(phrase, '', false)
      .filter((s) => s.kind === 'fixed')
      .map((s) => s.text),
  ).toEqual(['¡', ' ', ' ', '!']);
  expect(checkInput(phrase, '', 'darsecuentade').finished).toBe('¡darse cuenta de!');
});
it.each(['é', 'sí', 'たべる', 'hablábamos'])(
  'shows only available boundary hints for %s',
  (answer) => {
    const [group] = layouts(answer);
    const chars = graphemes(answer);
    const hints = slotsFor(group, '', true).filter((s) => s.kind === 'hint');
    expect(hints.map((s) => s.text)).toEqual(chars.length === 1 ? chars : [chars[0], chars.at(-1)]);
    expect(slotsFor(group, '', false).every((s) => s.text === '')).toBe(true);
    expect(checkInput(group, '', '').finished).toBeUndefined();
  },
);
