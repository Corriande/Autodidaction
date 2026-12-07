import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildTutorRequest,
  CONTEXT_LIMITS,
  reduceChat,
  validateTutorResponse,
} from '../src/tutor/context';
import { MockTutorProvider } from '../src/tutor/MockTutorProvider';
import { PdfReader } from '../src/reader/PdfReader';
import { newId, type ChatMessage, type TutorRequest } from '../src/domain';
import { sampleBundle, FIXED_TIME } from './sampleBundle';
import fixture from '../autodidaction_dev_harness/harness/fixtures/basic-book/mock-tutor-responses.json';

const readers: PdfReader[] = [];
const setup = async () => {
  const data = await sampleBundle();
  const reader = await PdfReader.open(data.pdf, data.state.book.fileName);
  readers.push(reader);
  return { data, reader, userMessage: 'Help me understand this page.' };
};
afterEach(async () => {
  for (const reader of readers.splice(0)) await reader.destroy();
});

describe('bounded source-grounded tutor context', () => {
  it('includes real current-page text, nearby source structure, authored preferences, and only relevant memory', async () => {
    const options = await setup(),
      state = options.data.state;
    const unrelatedNote = {
      ...state.notes[0],
      id: newId(),
      body: 'Private unrelated note',
      sourcePages: [9],
      highlightIds: [],
    };
    const unrelatedReview = {
      ...state.reviews[0],
      id: newId(),
      topic: 'Unrelated review',
      sourcePages: [9],
      relatedNoteIds: [],
      relatedHighlightIds: [],
    };
    state.notes.push(unrelatedNote);
    state.reviews.push(unrelatedReview);
    for (let index = 0; index < 20; index++)
      state.chat.push({
        id: newId(),
        bookId: state.book.id,
        role: index % 2 ? 'assistant' : 'user',
        content: `Turn ${index}`,
        createdAt: FIXED_TIME,
      });
    const before = structuredClone(options.data);
    const request = await buildTutorRequest(options);
    expect(request.pageContext.pageNumber).toBe(6);
    expect(request.pageContext.text).toContain('a = 0 and b = 0');
    expect(request.pageContext.image).toBeUndefined();
    expect(request.sourceContext.section?.title).toBe('Linear Independence');
    expect(request.sourceContext.neighborhood.map((node) => node.title)).toEqual([
      'Span',
      'Linear Independence',
      'Geometric Interpretation',
    ]);
    expect(request.sourceContext.indexEntries.map((entry) => entry.term)).toContain(
      'linear independence',
    );
    expect(request.sourceContext.indexEntries.length).toBeLessThan(state.sourceMap.index.length);
    expect(request.learnerContext.preferences).toEqual(state.preferences);
    expect(request.learnerContext.notes.map((note) => note.id)).toEqual([state.notes[0].id]);
    expect(request.learnerContext.reviews.map((review) => review.id)).toEqual([
      state.reviews[0].id,
    ]);
    expect(request.recentChat).toEqual(state.chat.slice(-CONTEXT_LIMITS.chatMessages));
    expect(request.selectedHighlights).toBeUndefined();
    expect(request).not.toHaveProperty('pdf');
    expect(request).not.toHaveProperty('sourceMap');
    expect(JSON.stringify(request)).not.toContain('Private unrelated note');
    request.learnerContext.preferences[0].text = 'Mutated request only';
    expect(options.data).toEqual(before);
  });

  it('centralizes deterministic recent chat reduction without changing the full transcript', () => {
    const chat: ChatMessage[] = Array.from({ length: 12 }, (_, index) => ({
      id: newId(),
      bookId: newId(),
      role: index % 2 ? 'assistant' : 'user',
      content: `message ${index} ` + 'x'.repeat(5000),
      createdAt: FIXED_TIME,
    }));
    const before = structuredClone(chat),
      reduced = reduceChat(chat);
    expect(reduced.length).toBeLessThanOrEqual(8);
    expect(reduced.reduce((sum, message) => sum + message.content.length, 0)).toBe(12000);
    expect(reduced.at(-1)).toEqual(chat.at(-1));
    expect(chat).toEqual(before);
    expect(reduceChat([], 2, 20)).toEqual([]);
    expect(() => reduceChat(chat, 0)).toThrow('budget');
  });

  it('builds page images only for visual requests and includes selected text', async () => {
    const options = await setup();
    const image = vi
      .spyOn(options.reader, 'image')
      .mockResolvedValue('data:image/png;base64,rendered-page');
    const ordinary = await buildTutorRequest({
      ...options,
      selectedText: 'only zero coefficients',
    });
    expect(ordinary.pageContext.selectedText).toBe('only zero coefficients');
    expect(image).not.toHaveBeenCalled();
    const visual = await buildTutorRequest({ ...options, userMessage: 'Explain this equation.' });
    expect(image).toHaveBeenCalledExactlyOnceWith(6);
    expect(visual.pageContext.image).toBe('data:image/png;base64,rendered-page');
    const forcedText = await buildTutorRequest({
      ...options,
      userMessage: 'Explain this equation.',
      visual: false,
    });
    expect(forcedText.pageContext.image).toBeUndefined();
  });

  it('sends only an explicitly selected original crop and its note, never every highlight', async () => {
    const options = await setup(),
      highlight = options.data.state.highlights[0];
    options.data.state.reader.pageNumber = 4;
    const request = await buildTutorRequest({
      ...options,
      highlightId: highlight.id,
      userMessage: 'Why is this step necessary?',
    });
    expect(request.pageContext.pageNumber).toBe(6);
    expect(request.pageContext.image).toBeUndefined();
    expect(request.selectedHighlights).toHaveLength(1);
    expect(request.selectedHighlights![0].highlight.userNote).toBe('This matters.');
    const encoded = request.selectedHighlights![0].image.split(',')[1];
    expect(new Uint8Array(Buffer.from(encoded, 'base64'))).toEqual(
      options.data.assets[highlight.assetId],
    );
    await expect(buildTutorRequest({ ...options, highlightId: newId() })).rejects.toThrow(
      'no longer exists',
    );
    delete options.data.assets[highlight.assetId];
    await expect(buildTutorRequest({ ...options, highlightId: highlight.id })).rejects.toThrow(
      'original crop',
    );
  });

  it('includes explicitly selected notes and rejects wrong book or invalid selection references', async () => {
    const options = await setup();
    options.data.state.notes[0].sourcePages = [9];
    options.data.state.notes[0].highlightIds = [];
    expect((await buildTutorRequest(options)).learnerContext.notes).toEqual([]);
    expect(
      (await buildTutorRequest({ ...options, noteIds: [options.data.state.notes[0].id] }))
        .learnerContext.notes,
    ).toHaveLength(1);
    await expect(buildTutorRequest({ ...options, noteIds: [newId()] })).rejects.toThrow(
      'no longer exists',
    );
    await expect(buildTutorRequest({ ...options, reviewId: newId() })).rejects.toThrow(
      'no longer exists',
    );
    options.data.state.book.id = newId();
    await expect(buildTutorRequest(options)).rejects.toThrow('do not match');
  });

  it('validates structured proposals and prevents provider-owned dates or malformed state', () => {
    expect(validateTutorResponse({ message: 'An explanation.', proposals: [] }).message).toBe(
      'An explanation.',
    );
    expect(() => validateTutorResponse({ message: '', proposals: [] })).toThrow();
    expect(() =>
      validateTutorResponse({
        message: 'Review it',
        proposals: [
          { type: 'review', topic: 'Vectors', priority: 2, reason: 'Return', sourcePages: [6] },
        ],
      }),
    ).toThrow();
    expect(() =>
      validateTutorResponse({
        message: 'Review it',
        proposals: [
          {
            type: 'review',
            topic: 'Vectors',
            priority: 0.8,
            reason: 'Return',
            sourcePages: [6],
            nextReviewAt: FIXED_TIME,
          },
        ],
      }),
    ).toThrow();
  });
});

describe('first-class deterministic mock tutor', () => {
  it('matches fixture page/follow-up/preference/highlight responses with supplied source', async () => {
    const options = await setup(),
      mock = new MockTutorProvider();
    const preference = options.data.state.preferences.pop()!;
    const first = await buildTutorRequest(options);
    expect(await mock.respond(first)).toEqual(fixture.scenarios.pageExplanation.response);
    expect(
      await mock.respond(
        await buildTutorRequest({ ...options, userMessage: 'Why does that condition matter?' }),
      ),
    ).toEqual(fixture.scenarios.followUpQuestion.response);
    options.data.state.preferences.push(preference);
    expect(await mock.respond(await buildTutorRequest(options))).toEqual(
      fixture.scenarios.preferenceAwareExplanation.response,
    );
    expect(
      await mock.respond(
        await buildTutorRequest({ ...options, highlightId: options.data.state.highlights[0].id }),
      ),
    ).toEqual(fixture.scenarios.highlightQuestion.response);
  });

  it('makes note/review proposals explicit and maps provenance to real selected UUIDs without mutations', async () => {
    const options = await setup(),
      mock = new MockTutorProvider(),
      before = structuredClone(options.data);
    const request = await buildTutorRequest({
      ...options,
      highlightId: options.data.state.highlights[0].id,
      purpose: 'note',
    });
    const note = (await mock.respond(request)).proposals![0];
    expect(note.type).toBe('learning-note');
    if (note.type !== 'learning-note') throw new Error('Wrong proposal');
    expect(note.suggestedSourcePages).toEqual([6]);
    expect(note.suggestedHighlightIds).toEqual([options.data.state.highlights[0].id]);
    expect(note.suggestedChatMessageIds).toEqual(
      options.data.state.chat.map((message) => message.id),
    );
    const review = (await mock.respond({ ...request, purpose: 'review-proposal' })).proposals![0];
    expect(review).toMatchObject({ type: 'review', priority: 0.82, sourcePages: [6] });
    expect(review).not.toHaveProperty('nextReviewAt');
    expect((await mock.respond({ ...request, purpose: 'chat' })).proposals).toEqual([]);
    expect(options.data).toEqual(before);
  });

  it('requires restored context for continuation and surfaces one-shot provider failure', async () => {
    const options = await setup(),
      mock = new MockTutorProvider();
    const request = await buildTutorRequest({
      ...options,
      userMessage: 'Continue where we left off.',
    });
    expect(await mock.respond(request)).toEqual(fixture.scenarios.continuationAfterImport.response);
    const missing: TutorRequest[] = [
      { ...request, pageContext: { ...request.pageContext, pageNumber: 5 } },
      { ...request, learnerContext: { ...request.learnerContext, preferences: [] } },
      { ...request, recentChat: [] },
      { ...request, recentChat: request.recentChat.filter((item) => item.role === 'user') },
      { ...request, learnerContext: { ...request.learnerContext, notes: [] } },
      { ...request, learnerContext: { ...request.learnerContext, reviews: [] } },
    ];
    for (const variant of missing)
      await expect(mock.respond(variant)).rejects.toThrow('Restored continuation requires');
    mock.failNextRequest();
    await expect(mock.respond(request)).rejects.toThrow('Intentional mock provider failure');
    expect(await mock.respond(request)).toEqual(fixture.scenarios.continuationAfterImport.response);
  });

  it('keeps noncanonical review prompts grounded in the supplied page', async () => {
    const options = await setup(),
      mock = new MockTutorProvider();
    options.data.state.reader.pageNumber = 4;
    const request = await buildTutorRequest({ ...options, purpose: 'review-proposal' });
    const proposal = (await mock.respond(request)).proposals![0];
    expect(proposal).toMatchObject({
      type: 'review',
      topic: 'Linear Combinations',
      sourcePages: [4],
      reason:
        'The learner explicitly requested another opportunity to revisit this source passage.',
    });
    expect((await mock.respond({ ...request, purpose: 'review-practice' })).message).toContain(
      'supplied passage on page 4',
    );
    expect(
      JSON.stringify(await mock.respond({ ...request, purpose: 'review-reassessment' })),
    ).not.toContain('zero coefficient');
  });
});
