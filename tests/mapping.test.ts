import { describe, expect, it, vi } from 'vitest';
import { PdfReader } from '../src/reader/PdfReader';
import { ExtractionService, type ExtractionResult } from '../src/extraction/service';
import { mapPage, MapSchema, sanitizeStudyText } from '../src/reading/mapping';
import { FIXED_TIME, sampleBundle } from './sampleBundle';

async function textbook() {
  const { state } = await sampleBundle();
  state.sourceMap.toc = [
    { id: 'one', title: 'Chapter 1', pageStart: 1, pageEnd: 2, children: [] },
    { id: 'two', title: 'Chapter 2', pageStart: 3, pageEnd: 5, children: [] },
    { id: 'answers', title: 'Selected answers', pageStart: 8, pageEnd: 10, children: [] },
  ];
  state.sourceMap.index = [];
  const source = (page: number, text: string): ExtractionResult => ({
    page,
    text,
    bookId: state.book.id,
    at: FIXED_TIME,
    method: 'embedded',
    version: 1,
    status: 'ready',
    fidelity: 'PDF text',
  });
  const pages: Record<number, string> = {};
  const read = vi.fn(async (n: number) => source(n, pages[n] ?? ''));
  return { state, source, pages, read };
}

describe('bounded section evidence and separate textbook solutions', () => {
  it('maps the actual PDF definitions, examples and three practice questions via CF1 without scanning the book', async () => {
    const { state, pdf } = await sampleBundle();
    const reader = await PdfReader.open(pdf, 'fixture.pdf');
    const extraction = new ExtractionService();
    const read = vi.fn((page: number) =>
      extraction.prepare({ reader, page, visual: false, semantic: false, primaryVision: false }),
    );
    try {
      const p6 = await mapPage(await read(6), state, read);
      expect(p6.items.map((i) => i.kind)).toEqual(
        expect.arrayContaining(['heading', 'definition', 'example', 'visual', 'highlight']),
      );
      expect(p6.exercises).toHaveLength(0);
      const p9 = await mapPage(await read(9), state, read);
      expect(p9.exercises.map((e) => e.number)).toEqual(['1', '2', '3']);
      expect(p9.exercises[0].question).toBe('Are [1, 0] and [0, 1] linearly independent?');
      expect(p9.exercises[2].question).toBe(
        'Explain in one sentence why a dependent vector does not add a new direction.',
      );
      expect(p9.exercises.every((e) => e.status === 'unavailable' && !e.solution)).toBe(true);
      expect(read.mock.calls.flat()).toEqual([6, 9]);
    } finally {
      await reader.destroy();
    }
  });

  it('separates exact inline and same-page answers, hints and worked examples from independent practice', async () => {
    const { state, source, read } = await textbook();
    const text =
      'Definition: A vector has coordinates.\nExample 1. What is a vector?\nFigure 1. What do you see?\nExercise 1. Compute z. Answer: secret x\nExercise 2\nCompute w.\nSolution to exercise 2: secret y\nHint: secret z';
    const map = await mapPage(source(3, text), state, read);
    expect(map.exercises.map((e) => e.question)).toEqual(['Compute z.', 'Compute w.']);
    expect(map.exercises.map((e) => e.solution)).toEqual([
      { page: 3, text: 'secret x' },
      { page: 3, text: 'secret y' },
    ]);
    expect(map.items.some((i) => i.kind === 'highlight' && i.text.startsWith('Definition:'))).toBe(
      true,
    );
    expect(JSON.stringify(map.items) + sanitizeStudyText(text)).not.toContain('secret');
    expect(sanitizeStudyText('Selected Answers\nExercise 1. secret x\n2. secret y')).toBe('');
    expect(read).not.toHaveBeenCalled();
  });

  it('retains math prompts about solutions and reads a numeric answer on the following line', async () => {
    const { state, source, read } = await textbook();
    const text =
      'Exercise 1. Find all solutions.\nAnswer 1:\n42\nExercise 2. Give a possible solution.\nSolution 2: 4';
    const map = await mapPage(source(3, text), state, read);
    expect(map.exercises.map((e) => e.question)).toEqual([
      'Find all solutions.',
      'Give a possible solution.',
    ]);
    expect(map.exercises.map((e) => e.solution?.text)).toEqual(['42', '4']);
    expect(read).not.toHaveBeenCalled();
  });

  it('looks up a chapter-scoped appendix, disambiguates repeated numbers and ignores unverified answers', async () => {
    const { state, source, pages, read } = await textbook();
    pages[8] = 'Selected Answers\nChapter 1\n1. wrong\nChapter 2\n1. right\n3. first\n3. second';
    const map = await mapPage(
      source(5, 'Exercises\n1. Find u.\n2. Find v.\n3. Find w.'),
      state,
      read,
    );
    expect(read.mock.calls.flat()).toEqual([8]);
    expect(map.exercises.map((e) => e.status)).toEqual(['verified', 'unavailable', 'candidate']);
    expect(map.exercises[0].solution).toEqual({ page: 8, text: 'right' });
    expect(map.exercises[2].solution).toBeUndefined();
    pages[8] = 'Answers\n1. unknown chapter';
    const ambiguous = await mapPage(source(5, 'Problem 1: Find the coefficient.'), state, read);
    expect(ambiguous.exercises[0]).toMatchObject({ status: 'candidate' });
    expect(ambiguous.exercises[0].solution).toBeUndefined();
  });

  it('looks ahead for explicit continued parts, keeps exact keys separate, skips duplicate continued labels', async () => {
    const { state, source, pages, read } = await textbook();
    pages[4] =
      'Exercise 2 (continued)\n(b) Justify your choice.\nSolution to exercise 2: use substitution.';
    const map = await mapPage(
      source(3, 'Exercise 2. (a) Find the roots. (continued)'),
      state,
      read,
    );
    expect(map.exercises[0]).toMatchObject({
      page: 3,
      endPage: 4,
      status: 'verified',
      solution: { page: 4, text: 'use substitution.' },
    });
    expect(map.exercises[0].question).toContain('(b) Justify');
    expect(map.exercises[0].question).not.toContain('substitution');
    expect(await mapPage(source(4, pages[4]), state, read, map)).toMatchObject({ exercises: [] });
    expect(read.mock.calls.flat().filter((n) => n === 4)).toHaveLength(1);
  });

  it('verifies a directed PDF reference but keeps repeated or transcribed labels provisional', async () => {
    const { state, source, pages, read } = await textbook();
    state.sourceMap.toc = [];
    pages[7] = 'Solution to Exercise 1: Use cancellation.';
    const page = source(5, 'Exercise 1. Simplify x. See answers on PDF page 7.');
    const result = await mapPage(page, state, read);
    expect(result.exercises[0]).toMatchObject({
      question: 'Simplify x.',
      status: 'verified',
      solution: { page: 7, text: 'Use cancellation.' },
    });
    expect(read.mock.calls.flat()).toEqual([7]);
    const previous = await mapPage(source(4, 'Exercise 1. Compare x and y.'), state, read);
    const repeated = await mapPage(page, state, read, previous);
    expect(repeated.exercises[0].status).toBe('candidate');
    expect(repeated.exercises[0].solution).toBeUndefined();
    const derived = await mapPage(page, state, async (n) => ({
      ...source(n, pages[n]),
      method: 'ocr',
    }));
    expect(derived.exercises[0].status).toBe('candidate');
    expect(derived.exercises[0].solution).toBeUndefined();
  });

  it('caps targeted lookups and never treats an example or contradictory chapter as a key', async () => {
    const { state, source, read, pages } = await textbook();
    state.sourceMap.index = [{ id: 'answer-pages', term: 'Solutions', pages: [6, 7, 8, 9, 10] }];
    pages[6] = 'Chapter 1\nSolution to exercise 1: different scope';
    pages[8] = 'Worked example 1. A similar question and answer.';
    const map = await mapPage(
      source(5, 'Exercise 1. Compare directions.\nAnswers on PDF page 6.'),
      state,
      read,
    );
    expect(read.mock.calls.flat()).toEqual([6, 8]);
    expect(map.exercises[0]).toMatchObject({
      question: 'Compare directions.',
      status: 'unresolved',
    });
    expect(map.exercises[0].solution).toBeUndefined();
    expect(map.limitations.join(' ')).toContain('two-page');
  });

  it('preserves extraction uncertainty and rejects bad page, book and map identities', async () => {
    const { state, source, read } = await textbook();
    const ocr = await mapPage(
      { ...source(5, 'Figure 3. Text recovered by OCR.'), method: 'ocr', status: 'partial' },
      state,
      read,
    );
    expect(ocr.limitations.join(' ')).toContain('OCR');
    expect(ocr.items).toEqual([{ kind: 'visual', text: 'Figure 3. Text recovered by OCR.' }]);
    const input = source(5, 'Exercise 2. Find z.');
    await expect(mapPage({ ...input, bookId: 'foreign' }, state, read)).rejects.toThrow(
      /source page/,
    );
    await expect(mapPage(input, state, async () => source(2, 'Solution 2. B'))).rejects.toThrow(
      /source page/,
    );
    await expect(
      mapPage(input, state, async () => {
        throw new DOMException('Cancelled', 'AbortError');
      }),
    ).rejects.toThrow('Cancelled');
    for (const e of [
      { status: 'verified' },
      { status: 'unresolved', solution: { page: 9, text: 'A' } },
      { status: 'unavailable', endPage: 2 },
    ])
      expect(
        MapSchema.safeParse({
          items: [],
          limitations: [],
          exercises: [{ page: 3, number: '1', question: 'Why?', ...e }],
        }).success,
      ).toBe(false);
  });
});
