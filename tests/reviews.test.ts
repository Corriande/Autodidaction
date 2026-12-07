import { afterEach, describe, expect, it } from 'vitest';
import { Environment } from '../src/app/Environment';
import { ReviewRepository } from '../src/learning/ReviewRepository';
import { getDueReviews, intervalDays, scheduleReview } from '../src/learning/scheduler';
import { ChatService } from '../src/learning/ChatService';
import { WorkingRepository } from '../src/persistence/WorkingRepository';
import { deleteDatabase } from '../src/persistence/database';
import { exportBundle, importBundle } from '../src/bundle/bundle';
import { buildReviewContext, buildTutorRequest } from '../src/tutor/context';
import { MockTutorProvider } from '../src/tutor/MockTutorProvider';
import { BundleStateSchema, newId, type ReviewProposal, type TutorRequest } from '../src/domain';
import { FIXED_TIME, sampleBundle } from './sampleBundle';

const names: string[] = [],
  environments: Environment[] = [];
async function setup() {
  const name = `reviews-${newId()}`;
  names.push(name);
  const env = new Environment(new WorkingRepository(name));
  environments.push(env);
  const data = await sampleBundle();
  data.state.reviews = [];
  await env.replace(data);
  return env;
}
afterEach(async () => {
  for (const env of environments.splice(0)) await env.getSnapshot().reader?.destroy();
  for (const name of names.splice(0)) await deleteDatabase(name);
});
function proposalFor(env: Environment, priority = 0.82): ReviewProposal {
  const state = env.getSnapshot().data!.state;
  return {
    type: 'review',
    topic: 'Linear independence',
    priority,
    reason:
      'The distinction between zero coefficients and vector redundancy required additional explanation.',
    sourcePages: [6],
    relatedHighlightIds: [state.highlights[0].id],
    relatedNoteIds: [state.notes[0].id],
    relatedChatMessageIds: [state.chat[0].id],
  };
}

describe('deterministic priority scheduler', () => {
  it('implements every interval boundary and validates priorities and UTC reference time', () => {
    const boundaries: [number, number | undefined][] = [
      [0, undefined],
      [0.199999, undefined],
      [0.2, 14],
      [0.399999, 14],
      [0.4, 7],
      [0.599999, 7],
      [0.6, 3],
      [0.799999, 3],
      [0.8, 1],
      [1, 1],
    ];
    for (const [priority, days] of boundaries) {
      expect(intervalDays(priority)).toBe(days);
      expect(scheduleReview(priority, FIXED_TIME)).toBe(
        days === undefined
          ? undefined
          : new Date(Date.parse(FIXED_TIME) + days * 86400000).toISOString(),
      );
    }
    for (const priority of [-0.01, 1.01, NaN, Infinity])
      expect(() => scheduleReview(priority, FIXED_TIME)).toThrow();
    expect(() => scheduleReview(0.8, 'tomorrow')).toThrow();
    expect(scheduleReview(0.82, FIXED_TIME)).toBe('2026-01-16T12:00:00.000Z');
    expect(scheduleReview(0.45, '2026-01-16T12:00:00.000Z')).toBe('2026-01-23T12:00:00.000Z');
  });

  it('uses <=now and orders due items by date, then descending priority and stable ID', async () => {
    const env = await setup(),
      reviews = new ReviewRepository(env, () => FIXED_TIME);
    const early = await reviews.create(proposalFor(env, 0.82));
    const high = await reviews.create(proposalFor(env, 1));
    const later = await reviews.create(proposalFor(env, 0.6));
    await reviews.create(proposalFor(env, 0.1));
    expect(reviews.due('2026-01-16T11:59:59.999Z')).toEqual([]);
    expect(reviews.due('2026-01-16T12:00:00.000Z').map((item) => item.id)).toEqual([
      high.id,
      early.id,
    ]);
    expect(reviews.due('2026-01-20T12:00:00.000Z').map((item) => item.id)).toEqual([
      high.id,
      early.id,
      later.id,
    ]);
    const ties = [
      { ...early, id: 'b' },
      { ...early, id: 'a' },
    ];
    expect(getDueReviews(ties, '2026-01-16T12:00:00.000Z').map((item) => item.id)).toEqual([
      'a',
      'b',
    ]);
    expect(ties.map((item) => item.id)).toEqual(['b', 'a']);
  });
});

describe('source-grounded review state and operational loop', () => {
  it('accepts explicit validated proposals, computes dates, and supports edits/deletion without fictitious reviews', async () => {
    const env = await setup();
    let now = FIXED_TIME;
    const reviews = new ReviewRepository(env, () => now),
      proposal = proposalFor(env);
    const draft = reviews.draftFromProposal(proposal);
    expect(reviews.list()).toEqual([]);
    const created = await reviews.create(draft);
    expect(created).toMatchObject({
      priority: 0.82,
      createdAt: FIXED_TIME,
      reviewCount: 0,
      history: [],
      nextReviewAt: '2026-01-16T12:00:00.000Z',
    });
    now = '2026-01-15T14:00:00.000Z';
    const renamed = await reviews.update(created.id, {
      ...proposal,
      topic: 'Formal independence condition',
    });
    expect(renamed.nextReviewAt).toBe(created.nextReviewAt);
    expect(renamed.createdAt).toBe(created.createdAt);
    const lower = await reviews.update(created.id, { ...proposal, priority: 0.45 });
    expect(lower.nextReviewAt).toBe('2026-01-22T14:00:00.000Z');
    expect(lower.reviewCount).toBe(0);
    expect(lower.history).toEqual([]);
    expect((await env.repository.load())!.state.reviews).toEqual([lower]);
    const notes = structuredClone(env.getSnapshot().data!.state.notes);
    await reviews.delete(created.id);
    expect(reviews.list()).toEqual([]);
    expect(env.getSnapshot().data!.state.notes).toEqual(notes);
    await expect(reviews.delete(created.id)).rejects.toThrow('no longer exists');
  });

  it('rejects model-owned scheduling, malformed priorities, excessive scopes, and dangling references without writes', async () => {
    const env = await setup(),
      reviews = new ReviewRepository(env, () => FIXED_TIME),
      proposal = proposalFor(env);
    expect(() => reviews.draftFromProposal({ ...proposal, nextReviewAt: FIXED_TIME })).toThrow();
    for (const invalid of [
      { ...proposal, priority: 1.2 },
      { ...proposal, sourcePages: [] },
      { ...proposal, sourcePages: [11] },
      { ...proposal, relatedHighlightIds: [newId()] },
      { ...proposal, relatedNoteIds: [newId()] },
      { ...proposal, relatedChatMessageIds: [newId()] },
      { ...proposal, sourcePages: Array(11).fill(6) },
    ])
      await expect(reviews.create(invalid)).rejects.toThrow();
    expect(reviews.list()).toEqual([]);
    expect((await env.repository.load())!.state.reviews).toEqual([]);
  });

  it('can create a manual review when more page-related notes exist than its bounded evidence context permits', async () => {
    const env = await setup(),
      reviews = new ReviewRepository(env, () => FIXED_TIME);
    await env.update((state) => {
      for (let index = 0; index < 25; index++)
        state.notes.push({
          id: newId(),
          bookId: state.book.id,
          body: `Durable insight ${index}`,
          sourcePages: [6],
          createdAt: FIXED_TIME,
          updatedAt: FIXED_TIME,
        });
    });
    expect(env.getSnapshot().data!.state.notes).toHaveLength(26);
    const draft = reviews.manualDraft(env.getSnapshot().data!.state.highlights[0].id);
    expect(draft.relatedNoteIds).toHaveLength(20);
    expect(reviews.list()).toEqual([]);
    const saved = await reviews.create(draft);
    expect(saved.relatedNoteIds).toHaveLength(20);
    expect(saved.sourcePages).toEqual([6]);
    const evidence = await buildReviewContext(
      env.getSnapshot().data!,
      env.getSnapshot().reader!,
      saved.id,
    );
    expect(evidence.notes).toHaveLength(20);
    expect((await env.repository.load())!.state.reviews).toEqual([saved]);
  });

  it('retrieves referenced original pages/crops/notes and targeted older chat instead of the whole archive', async () => {
    const env = await setup(),
      reviews = new ReviewRepository(env, () => FIXED_TIME);
    const created = await reviews.create({ ...proposalFor(env), sourcePages: [6, 7] });
    const targetChatId = created.relatedChatMessageIds![0];
    await env.update((state) => {
      state.reader.pageNumber = 9;
      for (let index = 0; index < 20; index++)
        state.chat.push({
          id: newId(),
          bookId: state.book.id,
          role: 'user',
          content: `Unrelated recent chat ${index}`,
          createdAt: FIXED_TIME,
        });
    });
    const data = env.getSnapshot().data!,
      reader = env.getSnapshot().reader!;
    const evidence = await buildReviewContext(data, reader, created.id);
    expect(evidence.pages.map((page) => page.pageNumber)).toEqual([6, 7]);
    expect(evidence.pages[0].text).toContain('a = 0 and b = 0');
    expect(evidence.pages[1].text).toContain('A Dependent Pair');
    expect(evidence.notes.map((note) => note.id)).toEqual(created.relatedNoteIds);
    expect(evidence.chat.map((message) => message.id)).toEqual([targetChatId]);
    const crop = evidence.highlights[0];
    expect(new Uint8Array(Buffer.from(crop.image.split(',')[1], 'base64'))).toEqual(
      data.assets[crop.highlight.assetId],
    );
    const request = await buildTutorRequest({
      data,
      reader,
      userMessage: 'Practice this review.',
      reviewId: created.id,
      purpose: 'review-practice',
    });
    expect(request.pageContext.pageNumber).toBe(6);
    expect(request.reviewContext).toEqual(evidence);
    expect(request.recentChat.some((message) => message.id === targetChatId)).toBe(false);
    const mock = new MockTutorProvider();
    expect((await mock.respond(request)).message).toContain('nonzero choice of coefficients');
    const variants: TutorRequest[] = [
      { ...request, reviewContext: undefined },
      { ...request, reviewContext: { ...evidence, pages: [] } },
      { ...request, reviewContext: { ...evidence, highlights: [] } },
      { ...request, reviewContext: { ...evidence, notes: [] } },
      { ...request, reviewContext: { ...evidence, chat: [] } },
    ];
    for (const variant of variants)
      await expect(mock.respond(variant)).rejects.toThrow('original source');
  });

  it('completes restored difficulty→due→source→practice→reassessment with count/history and +7day rescheduling', async () => {
    const env = await setup();
    let now = FIXED_TIME;
    const mock = new MockTutorProvider(),
      chat = new ChatService(env, mock, () => now);
    const reviews = new ReviewRepository(env, () => now);
    await chat.send('I still find the formal condition difficult.');
    expect(reviews.list()).toEqual([]);
    const proposalResponse = await chat.send('Suggest a review for this difficulty.', {
      purpose: 'review-proposal',
      highlightId: env.getSnapshot().data!.state.highlights[0].id,
    });
    const proposal = reviews.draftFromProposal(proposalResponse.proposals![0]);
    expect(reviews.list()).toEqual([]);
    const item = await reviews.create(proposal);
    expect(item.nextReviewAt).toBe('2026-01-16T12:00:00.000Z');
    const bundle = await exportBundle(env.getSnapshot().data!);
    await env.clear();
    expect(Object.values(await env.repository.counts()).every((count) => count === 0)).toBe(true);
    await env.replace(await importBundle(bundle));
    const refreshed = new Environment(new WorkingRepository(env.repository.name));
    environments.push(refreshed);
    await refreshed.hydrate();
    const restoredReviews = new ReviewRepository(refreshed, () => now),
      restoredChat = new ChatService(refreshed, mock, () => now);
    expect(restoredReviews.get(item.id)).toEqual(item);
    now = '2026-01-16T12:00:00.000Z';
    expect(restoredReviews.due().map((review) => review.id)).toEqual([item.id]);
    await restoredChat.send('Practice this review.', {
      purpose: 'review-practice',
      reviewId: item.id,
    });
    await restoredChat.send('A nonzero combination reveals a redundant direction.', {
      reviewId: item.id,
    });
    const response = await restoredChat.send('Reassess this review.', {
      purpose: 'review-reassessment',
      reviewId: item.id,
    });
    const reassessment = response.proposals![0];
    if (reassessment.type !== 'review-reassessment') throw new Error('Wrong proposal');
    expect(restoredReviews.get(item.id)!.reviewCount).toBe(0);
    const completed = await restoredReviews.reassess(item.id, reassessment);
    expect(completed).toMatchObject({
      priority: 0.45,
      reviewCount: 1,
      lastReviewedAt: now,
      nextReviewAt: '2026-01-23T12:00:00.000Z',
    });
    expect(completed.history).toEqual([
      {
        reviewedAt: now,
        previousPriority: 0.82,
        priority: 0.45,
        reason: reassessment.reason,
        nextReviewAt: '2026-01-23T12:00:00.000Z',
      },
    ]);
    expect(restoredReviews.due()).toEqual([]);
    expect(
      (await importBundle(await exportBundle(refreshed.getSnapshot().data!))).state.reviews,
    ).toEqual([completed]);
  });

  it('supports increased priority and unscheduling without deletion and validates history consistency', async () => {
    const env = await setup();
    let now = FIXED_TIME;
    const reviews = new ReviewRepository(env, () => now),
      item = await reviews.create(proposalFor(env, 0.45));
    now = '2026-01-22T12:00:00.000Z';
    const raised = await reviews.reassess(item.id, {
      type: 'review-reassessment',
      priority: 0.9,
      reason: 'The distinction remains difficult.',
    });
    expect(raised.nextReviewAt).toBe('2026-01-23T12:00:00.000Z');
    now = '2026-01-23T12:00:00.000Z';
    const unscheduled = await reviews.reassess(item.id, {
      type: 'review-reassessment',
      priority: 0.1,
      reason: 'No need to return soon.',
    });
    expect(unscheduled.nextReviewAt).toBeUndefined();
    expect(unscheduled.reviewCount).toBe(2);
    expect(unscheduled.history).toHaveLength(2);
    expect(reviews.list()).toHaveLength(1);
    expect(reviews.due()).toEqual([]);
    const invalid = structuredClone(env.getSnapshot().data!.state);
    invalid.reviews[0].lastReviewedAt = FIXED_TIME;
    expect(BundleStateSchema.safeParse(invalid).success).toBe(false);
    invalid.reviews[0] = { ...unscheduled, reviewCount: 3 };
    expect(BundleStateSchema.safeParse(invalid).success).toBe(false);
    now = FIXED_TIME;
    await expect(
      reviews.reassess(item.id, {
        type: 'review-reassessment',
        priority: 0.5,
        reason: 'Backward clock',
      }),
    ).rejects.toThrow('cannot precede');
    expect(reviews.get(item.id)).toEqual(unscheduled);
  });

  it('retries a failed practice after review deletion using the original page without recreating review state', async () => {
    const env = await setup(),
      reviews = new ReviewRepository(env, () => FIXED_TIME),
      item = await reviews.create(proposalFor(env));
    await env.update((state) => {
      state.reader.pageNumber = 8;
    });
    const mock = new MockTutorProvider(),
      requests: TutorRequest[] = [];
    mock.failNextRequest();
    const chat = new ChatService(
      env,
      {
        async respond(request) {
          requests.push(request);
          return mock.respond(request);
        },
      },
      () => FIXED_TIME,
    );
    await expect(
      chat.send('Practice this review.', { purpose: 'review-practice', reviewId: item.id }),
    ).rejects.toThrow('Intentional mock provider failure');
    const userId = env.getSnapshot().data!.state.chat.at(-1)!.id;
    await reviews.delete(item.id);
    await chat.retry(userId);
    expect(requests.at(-1)!.pageContext.pageNumber).toBe(6);
    expect(requests.at(-1)!.pageContext.text).toContain('a = 0 and b = 0');
    expect(requests.at(-1)!.purpose).toBe('chat');
    expect(requests.at(-1)!.reviewContext).toBeUndefined();
    expect(reviews.list()).toEqual([]);
    expect((await env.repository.load())!.state.reviews).toEqual([]);
  });
});
