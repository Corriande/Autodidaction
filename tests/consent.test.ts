import { afterEach, describe, expect, it, vi } from 'vitest';
import { createCanvas } from '@napi-rs/canvas';
import { Environment } from '../src/app/Environment';
import { BundleStateSchema, newId, type ChatMessage } from '../src/domain';
import { WorkingRepository } from '../src/persistence/WorkingRepository';
import { deleteDatabase } from '../src/persistence/database';
import { exportBundle, importBundle } from '../src/bundle/bundle';
import { ConsentService, createProposal } from '../src/learning/consent';
import { DraftSchema, type Draft } from '../src/learning/proposalSchema';
import { HighlightRepository } from '../src/learning/HighlightRepository';
import { PreferenceRepository } from '../src/learning/PreferenceRepository';
import { LearningNotesRepository } from '../src/learning/LearningNotesRepository';
import { FIXED_TIME, sampleBundle } from './sampleBundle';
import regions from '../phase2_harness/harness/fixtures/basic-book/highlight-regions.json';

const clock = () => FIXED_TIME;
const canvas = () => createCanvas(1, 1) as unknown as HTMLCanvasElement;
const environments: Environment[] = [];
const note: Draft = { type: 'learning-note', body: 'I confused independence with orthogonality.' };
const preference: Draft = { type: 'preference', text: 'Use diagrams first.' };
const review: Draft = {
  type: 'review',
  topic: 'Distinguish independence',
  reason: 'Revisit my error.',
  priority: 0.82,
};
const highlight: Draft = {
  type: 'highlight',
  pageNumber: 6,
  region: regions.visualHighlight.region,
  note: 'My equation',
};

async function setup() {
  const env = new Environment(new WorkingRepository('consent-' + newId()));
  environments.push(env);
  await env.replace(await sampleBundle());
  const data = () => env.getSnapshot().data!;
  const propose = async (...drafts: Draft[]) => {
    const messageId = newId(),
      userId = newId();
    const result = await env.update((state) => {
      const common = { bookId: state.book.id, pageNumber: 6, createdAt: FIXED_TIME };
      const user: ChatMessage = {
        ...common,
        id: userId,
        role: 'user',
        content: 'Discuss this example.',
      };
      state.chat.push(user);
      state.chat.push({
        ...common,
        id: messageId,
        role: 'assistant',
        replyToMessageId: userId,
        content: 'Here is what we could save.',
        proposals: drafts.map((d) => createProposal(state, user, d, 'Based on this example.')),
      });
    });
    return { messageId, userId, items: result.state.chat.at(-1)!.proposals! };
  };
  return { env, data, propose, service: new ConsentService(env, clock, canvas) };
}
afterEach(async () => {
  vi.restoreAllMocks();
  for (const env of environments.splice(0)) {
    await env.getSnapshot().reader?.destroy();
    await deleteDatabase(env.repository.name);
  }
});

describe('authorization of a specific conversational preview', () => {
  it('keeps mixed proposals separate, accepts only the revised wording once and restores without replay', async () => {
    const { env, data, propose, service } = await setup();
    const {
      messageId,
      userId,
      items: [n, p, r],
    } = await propose(note, preference, review);
    await service.dismiss(messageId, p.id, 1);
    await service.defer(messageId, r.id, 1);
    expect(data().state.notes).toHaveLength(1);
    expect(data().state.preferences).toHaveLength(1);
    expect(data().state.reviews).toHaveLength(1);
    const corrected = 'Testing nonzero coefficients clarified independence.';
    const next = await service.revise(messageId, n.id, 1, { ...note, body: corrected });
    expect(next.revision).toBe(2);
    await expect(service.accept(messageId, n.id, 1)).rejects.toThrow(/changed/);
    await expect(service.accept(messageId, p.id, 1)).rejects.toThrow(/closed/);
    const results = await Promise.allSettled([
      service.accept(messageId, n.id, 2),
      service.accept(messageId, n.id, 2),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const stored = data().state.notes.at(-1)!;
    expect(stored).toMatchObject({ body: corrected, chatMessageIds: [userId], sourcePages: [6] });
    const receipts = data().state.chat.at(-1)!.proposals!;
    expect(receipts.map((p) => p.status)).toEqual(['saved', 'dismissed', 'deferred']);
    expect(receipts[0]).toMatchObject({
      recordId: stored.id,
      authorizationId: expect.any(String),
      savedAt: FIXED_TIME,
    });
    const bytes = await exportBundle(data());
    await env.clear();
    await env.replace(await importBundle(bytes));
    await expect(service.accept(messageId, n.id, 2)).rejects.toThrow(/closed/);
    expect(data().state.chat.at(-1)!.proposals).toEqual(receipts);
    expect(data().state.notes).toHaveLength(2);
    expect(data().state.preferences).toHaveLength(1);
    expect(data().state.reviews).toHaveLength(1);
    await new LearningNotesRepository(env, clock).delete(stored.id);
    expect(data().state.chat.at(-1)!.proposals![0].removed).toBe(true);
  });

  it('rolls the receipt and record back together and schedules only a successful retry', async () => {
    const { env, data, propose, service } = await setup();
    const {
      messageId,
      userId,
      items: [r],
    } = await propose(review);
    vi.spyOn(env.repository, 'save').mockRejectedValueOnce(new Error('disk full'));
    await expect(service.accept(messageId, r.id, 1)).rejects.toThrow('disk full');
    for (const state of [data().state, (await env.repository.load())!.state]) {
      expect(state.reviews).toHaveLength(1);
      expect(state.chat.at(-1)!.proposals![0]).toEqual(r);
    }
    await service.accept(messageId, r.id, 1);
    expect(data().state.reviews.at(-1)).toMatchObject({
      sourcePages: [6],
      relatedChatMessageIds: [userId],
      reviewCount: 0,
      nextReviewAt: '2026-01-16T12:00:00.000Z',
      priority: 0.82,
    });
  });

  it('rejects a different target, a simultaneous change with the same timestamp and missing evidence', async () => {
    const { env, data, propose, service } = await setup();
    const state = data().state;
    const pref = state.preferences[0],
      source = state.highlights[0];
    const edit = { ...preference, action: 'update' as const, targetId: pref.id };
    const {
      messageId,
      items: [p, n],
    } = await propose(edit, { ...note, suggestedHighlightIds: [source.id] });
    await expect(
      service.revise(messageId, p.id, 1, { ...edit, targetId: newId() }),
    ).rejects.toThrow(/target/);
    await new PreferenceRepository(env, clock).update(pref.id, 'New instruction.');
    await expect(service.accept(messageId, p.id, 1)).rejects.toThrow(/changed/);
    expect(data().state.preferences[0].text).toBe('New instruction.');
    await new HighlightRepository(env, clock, canvas).delete(source.id);
    await expect(service.accept(messageId, n.id, 1)).rejects.toThrow(/evidence/);
    expect(data().state.notes).toHaveLength(1);
    await env.replace(await sampleBundle(false));
    await expect(service.accept(messageId, p.id, 1)).rejects.toThrow(/changed/);
    expect(data().state.preferences).toHaveLength(0);
  });

  it('shows the real target for deletion, preserves note provenance on edit and closes historical links', async () => {
    const { data, propose, service } = await setup();
    const initial = data().state.notes[0];
    const edit = await propose({ ...note, action: 'update', targetId: initial.id });
    await service.accept(edit.messageId, edit.items[0].id, 1);
    expect(data().state.notes[0]).toEqual({ ...initial, body: note.body });
    const deletion = await propose({
      ...note,
      body: 'Misleading paraphrase',
      action: 'delete',
      targetId: initial.id,
    });
    expect(deletion.items[0].draft).toMatchObject({ body: note.body, title: initial.title });
    await service.accept(deletion.messageId, deletion.items[0].id, 1);
    expect(data().state.notes).toHaveLength(0);
    expect(data().state.reviews[0].relatedNoteIds).toEqual([]);
    for (const m of data()
      .state.chat.slice(-4)
      .filter((m) => m.role === 'assistant'))
      expect(m.proposals![0]).toMatchObject({
        status: 'saved',
        removed: true,
        recordId: initial.id,
      });
  });

  it('uses the exact original crop regardless of zoom, with no asset written on preview or defer', async () => {
    const { env, data, propose, service } = await setup();
    const {
      messageId,
      items: [h],
    } = await propose(highlight);
    const manual = await new HighlightRepository(env, clock, canvas).prepare(
      6,
      highlight.region,
      env.getSnapshot().reader!,
    );
    await service.defer(messageId, h.id, 1);
    await env.update((state) => {
      state.reader.zoom = 2;
    });
    expect(Object.keys(data().assets)).toHaveLength(1);
    const receipt = await service.accept(messageId, h.id, 1);
    const saved = data().state.highlights.at(-1)!;
    expect(saved).toMatchObject({
      id: receipt.recordId,
      pageNumber: 6,
      region: highlight.region,
      userNote: highlight.note,
    });
    expect(data().assets[saved.assetId]).toEqual(manual.preview);
    const restored = await importBundle(await exportBundle(data()));
    expect(restored.assets[saved.assetId]).toEqual(manual.preview);
    expect(restored.state.chat.at(-1)!.proposals![0]).toEqual(receipt);
  });

  it('refuses to finish an old crop after the learner revises it during rendering', async () => {
    const { env, data, propose, service } = await setup();
    const {
      messageId,
      items: [h],
    } = await propose(highlight);
    const prepared = await new HighlightRepository(env, clock, canvas).prepare(
      6,
      highlight.region,
      env.getSnapshot().reader!,
    );
    vi.spyOn(HighlightRepository.prototype, 'prepare').mockImplementationOnce(async () => {
      await service.revise(messageId, h.id, 1, { ...highlight, note: 'Changed my mind' });
      return prepared;
    });
    await expect(service.accept(messageId, h.id, 1)).rejects.toThrow(/changed/);
    expect(data().state.chat.at(-1)!.proposals![0]).toMatchObject({
      status: 'suggested',
      revision: 2,
      draft: { note: 'Changed my mind' },
    });
    expect(data().state.highlights).toHaveLength(1);
    expect(Object.keys(data().assets)).toHaveLength(1);
  });

  it('rejects forged authority, invalid origins, invalid source bounds and malformed receipts', async () => {
    const { data, propose } = await setup();
    const state = data().state;
    expect(DraftSchema.safeParse({ ...note, authorized: true, status: 'saved' }).success).toBe(
      false,
    );
    expect(
      DraftSchema.safeParse({ ...highlight, region: { x: 0.9, y: 0, width: 0.5, height: 0.1 } })
        .success,
    ).toBe(false);
    expect(() => createProposal(state, state.chat[1], note, 'Invalid')).toThrow(/question/);
    expect(() =>
      createProposal(state, state.chat[0], { ...highlight, pageNumber: 11 }, 'Invalid'),
    ).toThrow(/outside/);
    expect(() =>
      createProposal(state, state.chat[0], { ...review, relatedNoteIds: [newId()] }, 'Invalid'),
    ).toThrow(/evidence/);
    await propose(note, review);
    for (const invalid of [
      { bookId: newId() },
      { status: 'saved' },
      { authorizationId: newId() },
      { pageNumber: 11 },
      { userMessageId: newId() },
    ]) {
      const bad = structuredClone(data().state);
      Object.assign(bad.chat.at(-1)!.proposals![0], invalid);
      expect(BundleStateSchema.safeParse(bad).success).toBe(false);
    }
  });
});
