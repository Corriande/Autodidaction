import { afterEach, expect, it, vi } from 'vitest';
import { deleteDB } from 'idb';
import { newId, type TutorRequest, type TutorResponse } from '../src/domain';
import { exportBundle } from '../src/bundle/bundle';
import { tutorRuntime } from '../src/tutor/runtime';
import { captureText } from '../src/subjects/article';
import { approveNote, previewNote, nameConcept } from '../src/subjects/concepts';
import { register } from '../src/subjects/lexicon';
import { newSubject, SubjectSchema, type Source } from '../src/subjects/model';
import { exportSubject, importSubject, listSubjects, saveSubject } from '../src/subjects/store';
import {
  approveCards,
  checkpoint,
  createPreview,
  duplicates,
  jobSummary,
  openJob,
  processJob,
  startJob,
} from '../src/subjects/generation';
import { sampleBundle, FIXED_TIME } from './sampleBundle';

const db = 'autodidaction-subjects';
const signal = () => new AbortController().signal;
afterEach(async () => {
  vi.restoreAllMocks();
  await deleteDB(db);
});
function configured() {
  vi.spyOn(tutorRuntime, 'getSession').mockReturnValue({
    id: 'compatible',
    model: 'fixture',
    handle: 'private',
    baseUrl: 'http://localhost:5000',
    capabilities: tutorRuntime.getCapabilities(),
  });
  return vi.spyOn(tutorRuntime, 'respond');
}
const answer = (quote: string, front = quote, back = 'Study this idea') => ({
  message: JSON.stringify({ cards: [{ quote, front, back }] }),
});

async function language() {
  const subject = newSubject('Spanish');
  const passage = 'De pequeños, hablábamos todos los días.';
  const source = await captureText('Article B', passage + '\n\nUNRELATED_OTHER_PASSAGE');
  subject.sources.push(source);
  const anchor = {
    source: source.id,
    version: source.version,
    start: 0,
    end: passage.length,
    quote: passage,
  };
  const token = 'hablábamos';
  const start = passage.indexOf(token),
    end = start + token.length;
  const concept = register(
    subject,
    'es',
    {
      start,
      end,
      surface: token,
      lemma: 'hablar',
      alternatives: [],
      grammar: ['imperfect indicative'],
    },
    { ...anchor, start, end, quote: token },
    'study',
  );
  const form = subject.lexicon.find((e) => e.concept === concept)!.forms[0].id;
  approveNote(subject, previewNote(subject, { kind: 'sentence', anchor, text: passage, concept }));
  approveNote(subject, previewNote(subject, { kind: 'learner', text: 'UNRELATED_NOTE' }));
  return { subject, source, anchor, passage, form, concept };
}
async function math() {
  const subject = newSubject('Algebra');
  const book = await sampleBundle();
  book.state.highlights[0].extractedText = 'Linearly independent vectors';
  book.state.practice = [
    {
      version: 1,
      id: newId(),
      bookId: book.state.book.id,
      question: 'Independent vectors?',
      number: '1',
      page: 3,
      solution: { page: 7, text: 'HIDDEN_SOLUTION' },
      attempts: [],
      createdAt: FIXED_TIME,
    },
  ];
  const source: Source = {
    id: newId(),
    title: 'Linear algebra',
    kind: 'pdf',
    pages: book.state.book.pageCount,
    enabled: true,
    version: book.state.book.sha256,
  };
  subject.sources.push(source);
  const anchor = { source: source.id, version: source.version, page: 6 };
  const pages = [
    'first ' + 'w '.repeat(2497) + 'shared end',
    'second',
    'PROTECTED_QUESTION',
    '',
    'fifth\nSolution: HIDDEN_SOLUTION',
    'Linear independence requires reasoning.',
    'HIDDEN_SOLUTION',
  ];
  const reader = {
    book: book.state.book,
    getText: vi.fn(async (page: number) => pages[page - 1] ?? ''),
  };
  return { subject, source, book, anchor, reader, passage: pages[5] };
}

it('B4 maps the selected inflected phrase to the expression, preserving the exact occurrence', async () => {
  const subject = newSubject('B4');
  const passage = 'Me di cuenta de que faltaba algo.';
  const source = await captureText('B4', passage);
  subject.sources.push(source);
  const anchor = {
    source: source.id,
    version: source.version,
    quote: passage,
    start: 0,
    end: passage.length,
  };
  const preview = await createPreview(
    { subject, source, passage, anchor },
    { kind: 'passage' },
    signal(),
  );
  expect(preview.rows[0]).toMatchObject({
    front: { text: 'darse cuenta de' },
    back: { text: 'to realize' },
    anchor,
  });
});
it('M19 approves an edited language card only once and preserves selected examples, form, orientation and deck', async () => {
  const p = await language();
  const example = p.subject.notes[0].id;
  const preview = await createPreview(
    p,
    { kind: 'target', form: p.form, concept: p.concept, example },
    signal(),
  );
  const row = preview.rows[0];
  expect(row.front.text).toBe('hablábamos');
  expect(row.back.text).toBe('we used to speak');
  expect(p.subject.cards).toEqual([]);
  expect(row.notes).toEqual([example]);
  expect(row.anchor).toEqual(p.anchor);
  expect(row.forms).toEqual([p.form]);
  expect(row.concepts).toEqual([p.concept]);
  const edited = {
    ...row,
    front: { text: 'We used to speak', alternatives: ['We would speak'] },
    back: row.front,
    decks: ['Spanish'],
  };
  approveCards(p.subject, preview, [edited]);
  approveCards(p.subject, preview, [edited]);
  expect(p.subject.cards).toEqual([edited]);
  expect(duplicates(p.subject, [row]).has(row.id)).toBe(true);
  expect(
    duplicates(p.subject, [{ ...row, back: { text: 'different sense', alternatives: [] } }]).size,
  ).toBe(0);
  expect(SubjectSchema.safeParse(p.subject).success).toBe(true);
});

it('M19 feeds only selected material to the configured model, including conversation, saved sentence, topic and manual path', async () => {
  const p = await language();
  const sent = configured().mockImplementation(async (request) =>
    answer(request.pageContext.text!.split('\n')[0]),
  );
  const example = p.subject.notes[0].id;
  await createPreview(p, { kind: 'passage' }, signal());
  await createPreview(p, { kind: 'note', id: example }, signal());
  const topic = nameConcept(p.subject, 'Preterite', []);
  await createPreview(p, { kind: 'target', concept: topic.id }, signal());
  const chat = {
    ...p,
    conversation: 'Discuss tense in this sentence.',
    conversationNotes: [example],
  };
  const draft = await createPreview(chat, { kind: 'conversation' }, signal());
  expect(draft.rows[0]).toMatchObject({ anchor: p.anchor, notes: [example] });
  const manual = await createPreview(p, { kind: 'manual', front: 'F', back: 'B' }, signal());
  expect(manual.rows[0].anchor).toBeUndefined();
  expect(sent).toHaveBeenCalledTimes(4);
  expect(JSON.stringify(sent.mock.calls)).not.toMatch(/UNRELATED|private/);
  p.subject.notes[0].enabled = false;
  await expect(createPreview(chat, { kind: 'conversation' }, signal())).rejects.toThrow(/evidence/);
  await expect(
    createPreview(p, { kind: 'target', form: p.form, concept: p.concept, example }, signal()),
  ).rejects.toThrow(/selected targets/);
  expect(() => approveCards(p.subject, draft, draft.rows)).toThrow(/unavailable/);
  expect(p.subject.cards).toEqual([]);
});
it('M19 checks math highlights, notes, passage references, revocation and stale scope', async () => {
  const p = await math();
  const manual = await createPreview(p, { kind: 'passage' }, signal());
  expect(manual.rows[0].front.text).toMatch(/linear independence/i);
  const draft = await createPreview(
    p,
    { kind: 'highlight', id: p.book.state.highlights[0].id },
    signal(),
  );
  expect(draft.rows[0].anchor?.region).toEqual(p.book.state.highlights[0].region);
  const note = await createPreview(p, { kind: 'bookNote', id: p.book.state.notes[0].id }, signal());
  expect(note.rows[0].anchor?.page).toEqual(6);
  delete p.book.state.notes[0].sourcePages;
  await expect(
    createPreview(p, { kind: 'bookNote', id: p.book.state.notes[0].id }, signal()),
  ).rejects.toThrow(/unavailable/);
  expect(() => approveCards({ ...p.subject, rev: 10 }, draft, draft.rows)).toThrow(/preview/);
  p.subject.sources[0].enabled = false;
  expect(() => approveCards(p.subject, draft, draft.rows)).toThrow(/unavailable/);
  await expect(createPreview(p, { kind: 'passage' }, signal())).rejects.toThrow();
  expect(p.subject.cards).toEqual([]);
});
it('M19 protects exercise and answer pages and refuses invented support or solution-bearing outputs', async () => {
  const p = await math();
  const sent = configured()
    .mockResolvedValueOnce(answer('invented quote'))
    .mockResolvedValueOnce(answer('Linear independence', 'Question', 'HIDDEN_SOLUTION'));
  for (const page of [3, 7]) {
    await expect(
      createPreview({ ...p, anchor: { ...p.anchor, page } }, { kind: 'passage' }, signal()),
    ).rejects.toThrow(/reserved/);
  }
  expect(sent).not.toHaveBeenCalled();
  await expect(createPreview(p, { kind: 'passage' }, signal())).rejects.toThrow(/supporting/);
  await expect(createPreview(p, { kind: 'passage' }, signal())).rejects.toThrow(/protected/);
  expect(p.subject.cards).toEqual([]);
});
it('AI-18 persists PDF progress, scopes overlapping support and resumes failed or unprocessed ranges without duplicating approvals', async () => {
  const p = await math();
  p.subject = await saveSubject(p.subject, 0, { [p.source.id]: await exportBundle(p.book) });
  const sent = configured().mockImplementation(async (request: TutorRequest) => {
    const text = request.pageContext.text!;
    if (text.startsWith('first'))
      return {
        message: JSON.stringify({
          cards: [
            { front: 'A', back: 'B', quote: 'first' },
            { front: 'Shared', back: 'End', quote: 'shared end' },
          ],
        }),
      };
    if (text === 'second' && sent.mock.calls.length === 3) return { message: 'invalid' };
    return answer(text);
  });
  const job = await startJob(p, 1, 5);
  const first = await processJob(p, job, signal(), vi.fn());
  checkpoint(p.subject, first);
  checkpoint(p.subject, first);
  expect(jobSummary(first.job)).toMatchObject({
    completed: ['1 part 1', '1 part 2'],
    failed: ['2'],
    skipped: ['3'],
    remaining: 3,
  });
  expect(sent).toHaveBeenCalledTimes(3);
  expect(first.job.sections.flatMap((t) => t.rows).map((r) => r.quote)).toEqual([
    'first',
    'shared end',
  ]);
  expect(p.subject.cards).toEqual([]);
  const draft = await openJob(p, first.job, signal());
  const approved = draft.rows[0];
  approveCards(p.subject, draft, [approved]);
  p.subject = await saveSubject(p.subject, p.subject.rev);
  const archive = await exportSubject(p.subject);
  const [local] = await listSubjects();
  expect(local.jobs).toEqual(p.subject.jobs);
  await deleteDB(db);
  const portable = await importSubject(archive);
  expect(portable.jobs).toEqual([]);
  expect(portable.cards).toEqual(local.cards);
  // Resume against private working storage only. Portable files omit unfinished jobs.
  p.subject = local;
  expect(sent).toHaveBeenCalledTimes(3);
  approveCards(p.subject, draft, [approved]);
  expect(p.subject.cards).toEqual([approved]);
  const persisted = p.subject.jobs[0];
  const remaining = await openJob(p, persisted, signal());
  expect(remaining.rows.map((c) => c.id)).toEqual([draft.rows[1].id]);
  const resume = await processJob(p, persisted, signal(), vi.fn());
  checkpoint(p.subject, resume);
  expect(sent).toHaveBeenCalledTimes(4);
  const retry = await processJob(p, p.subject.jobs[0], signal(), vi.fn(), true);
  checkpoint(p.subject, retry);
  expect(sent).toHaveBeenCalledTimes(5);
  expect(jobSummary(retry.job)).toMatchObject({ remaining: 0, failed: [], accepted: 1 });
  expect(p.subject.cards).toEqual([approved]);
  expect(JSON.stringify(sent.mock.calls)).not.toMatch(/HIDDEN_SOLUTION|PROTECTED_QUESTION/);
  expect(JSON.stringify(p.subject.jobs)).not.toMatch(/private|localhost/);
  expect(SubjectSchema.safeParse(p.subject).success).toBe(true);
  const corrupt = structuredClone(p.subject);
  corrupt.jobs[0].sections[0].accepted = [newId()];
  expect(SubjectSchema.safeParse(corrupt).success).toBe(false);
});
it('AI-18 ignores late model output after cancellation, rejects changed versions and requires the original route to resume', async () => {
  const p = await math();
  const control = new AbortController();
  let finish!: (output: TutorResponse) => void;
  const delayed = new Promise<TutorResponse>((resolve) => {
    finish = resolve;
  });
  const sent = configured().mockResolvedValueOnce(answer('first')).mockReturnValueOnce(delayed);
  const job = await startJob(p, 1, 3);
  const running = processJob(p, job, control.signal, vi.fn());
  await vi.waitFor(() => expect(sent).toHaveBeenCalledTimes(2));
  control.abort();
  finish(answer('shared end'));
  const partial = await running;
  checkpoint(p.subject, partial);
  expect(p.subject.cards).toEqual([]);
  expect(partial.job.sections.map((t) => t.part)).toEqual([1]);
  vi.restoreAllMocks();
  await expect(processJob(p, partial.job, signal(), vi.fn())).rejects.toThrow(/original model/);
  const stale = { ...partial.job, version: 'a'.repeat(64) };
  await expect(openJob(p, stale, signal())).rejects.toThrow(/verify the page range/);
});
