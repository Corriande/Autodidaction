import { afterEach, expect, it, vi } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { Environment } from '../src/app/Environment';
import { newId } from '../src/domain';
import { extraction } from '../src/extraction/service';
import { handlePractice } from '../src/learning/practice';
import { WorkingRepository } from '../src/persistence/WorkingRepository';
import { deleteDatabase } from '../src/persistence/database';
import { buildTutorRequest } from '../src/tutor/context';
import { prepareTurn } from '../src/tutor/prepareTurn';
import { FIXED_TIME, SAMPLE_PNG } from './sampleBundle';

const question = 'Exercise 1: Find the sum of 8 and 5.';
const answer = 'The sum is thirteen.';
const solution = 'Solution 1: ' + answer;
const ordinary = 'Solution: use diagrams to compare representations.';
const environments: Environment[] = [];

async function setup(layout: 'same page' | 'appendix' | 'inline') {
  const env = new Environment(new WorkingRepository('answer-protection-' + newId()));
  environments.push(env);
  const pdf = await PDFDocument.create();
  const first = pdf.addPage();
  first.drawText(layout === 'inline' ? question + ' ' + solution : question, {
    x: 30,
    y: 600,
    size: 12,
  });
  if (layout !== 'inline')
    (layout === 'same page' ? first : pdf.addPage()).drawText(solution, { x: 30, y: 550 });
  pdf.addPage().drawText(ordinary, { x: 30, y: 550 });
  await env.open(await pdf.save(), 'practice.pdf');
  expect(await handlePractice('Save exercise 1 on page 1', env)).toContain('Saved for practice');
  return env;
}

afterEach(async () => {
  vi.restoreAllMocks();
  for (const env of environments.splice(0)) {
    await env.getSnapshot().reader?.destroy();
    await deleteDatabase(env.repository.name);
  }
});

it('withholds a same-page saved solution, prior reveal, selection and image without guided reading', async () => {
  const env = await setup('same page');
  expect(await handlePractice('Link solution for exercise 1 on page 1', env)).toContain('Linked');
  const revealed = await handlePractice('Show solution for exercise 1', env);
  expect(revealed).toContain(answer);
  const { data, reader } = env.getSnapshot();
  const state = data!.state;
  expect(state.reading).toBeUndefined();
  state.chat.push({
    id: newId(),
    bookId: state.book.id,
    content: revealed!,
    role: 'assistant',
    createdAt: FIXED_TIME,
  });
  const highlightId = newId(),
    assetId = newId();
  state.highlights.push({
    id: highlightId,
    bookId: state.book.id,
    pageNumber: 1,
    assetId,
    region: { x: 0, y: 0, width: 1, height: 1 },
    extractedText: solution,
    createdAt: FIXED_TIME,
    updatedAt: FIXED_TIME,
  });
  data!.assets[assetId] = SAMPLE_PNG;
  const options = {
    data: data!,
    reader: reader!,
    selectedText: answer,
    userMessage: 'Give me a hint.',
  };
  const before = structuredClone(data);
  const direct = await buildTutorRequest(options);
  expect(direct.pageContext.text).toContain(question);
  expect(direct.pageContext.selectedText).toBeUndefined();
  expect(direct.practiceContext?.[0].question).toBe('Find the sum of 8 and 5.');
  expect(JSON.stringify(direct)).not.toContain(answer);
  const prepare = vi.spyOn(extraction, 'prepare');
  const { request } = await prepareTurn({ ...options, highlightId, visual: true }, true);
  expect(prepare).not.toHaveBeenCalled();
  expect(request.pageContext.image).toBeUndefined();
  expect(request.selectedHighlights).toBeUndefined();
  expect(JSON.stringify(request)).not.toContain(answer);
  const reveal = await buildTutorRequest({
    ...options,
    userMessage: 'Show the solution for exercise 1.',
  });
  expect(reveal.pageContext.text).toContain(answer);
  expect(data).toEqual(before);
});

it('protects the linked appendix page but preserves unrelated source material', async () => {
  const env = await setup('appendix');
  expect(await handlePractice('Link solution for exercise 1 on page 2', env)).toContain('Linked');
  const { data, reader } = env.getSnapshot();
  const options = { data: data!, reader: reader!, userMessage: 'Can I get a hint?' };
  data!.state.reader.pageNumber = 2;
  const { request } = await prepareTurn({ ...options, visual: true }, true);
  expect(request.pageContext.pageNumber).toBe(2);
  expect(request.pageContext.image).toBeUndefined();
  expect(JSON.stringify(request)).not.toContain(answer);
  data!.state.reader.pageNumber = 3;
  const other = await buildTutorRequest({ ...options, selectedText: ordinary });
  expect(other.pageContext.text).toContain(ordinary);
  expect(other.pageContext.selectedText).toBe(ordinary);
});

it('filters newly discovered inline answers after extraction on the saved practice page', async () => {
  const env = await setup('appendix');
  const { data, reader } = env.getSnapshot();
  vi.spyOn(extraction, 'prepare').mockResolvedValue({
    bookId: data!.state.book.id,
    page: 1,
    at: FIXED_TIME,
    version: 0,
    method: 'ocr',
    fidelity: 'PDF 1.5x',
    status: 'ready',
    text: question + '\n' + solution,
  });
  const { request } = await prepareTurn(
    { data: data!, reader: reader!, userMessage: 'Give me a hint.' },
    true,
  );
  expect(request.pageContext.text).toContain(question);
  expect(JSON.stringify(request)).not.toContain(answer);
});

it('withholds a numbered solution when a PDF joins it to the question on one line', async () => {
  const env = await setup('inline');
  const { data, reader } = env.getSnapshot();
  const exercise = await handlePractice('Show exercise 1', env);
  data!.state.chat.push({
    id: newId(),
    bookId: data!.state.book.id,
    content: exercise!,
    role: 'assistant',
    createdAt: FIXED_TIME,
  });
  const request = await buildTutorRequest({
    data: data!,
    reader: reader!,
    userMessage: 'Give me a hint.',
  });
  expect(request.practiceContext?.[0].question).toBe('Find the sum of 8 and 5.');
  expect(JSON.stringify(request)).not.toContain(answer);
});
