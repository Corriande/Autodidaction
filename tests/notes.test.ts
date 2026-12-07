import { afterEach, describe, expect, it } from 'vitest';
import { Environment } from '../src/app/Environment';
import { LearningNotesRepository } from '../src/learning/LearningNotesRepository';
import { ChatService } from '../src/learning/ChatService';
import { WorkingRepository } from '../src/persistence/WorkingRepository';
import { deleteDatabase } from '../src/persistence/database';
import { exportBundle, importBundle } from '../src/bundle/bundle';
import { buildTutorRequest } from '../src/tutor/context';
import { MockTutorProvider } from '../src/tutor/MockTutorProvider';
import { IdSchema, newId } from '../src/domain';
import { FIXED_TIME, sampleBundle } from './sampleBundle';

const names: string[] = [],
  environments: Environment[] = [];
async function setup(populated = true) {
  const name = `notes-${newId()}`;
  names.push(name);
  const env = new Environment(new WorkingRepository(name));
  environments.push(env);
  const data = await sampleBundle(populated);
  data.state.reader.pageNumber = 6;
  await env.replace(data);
  return env;
}
afterEach(async () => {
  for (const env of environments.splice(0)) await env.getSnapshot().reader?.destroy();
  for (const name of names.splice(0)) await deleteDatabase(name);
});

describe('deliberate durable learning notes', () => {
  it('creates and edits manual notes without a provider, preserving identity and provenance', async () => {
    const env = await setup(false);
    let clock = FIXED_TIME;
    const notes = new LearningNotesRepository(env, () => clock);
    const created = await notes.create({
      title: 'A useful distinction',
      body: '  A direction contributes new information.  ',
      sourcePages: [6, 6],
    });
    expect(IdSchema.safeParse(created.id).success).toBe(true);
    expect(created.body).toBe('A direction contributes new information.');
    expect(created.sourcePages).toEqual([6]);
    expect(notes.get(created.id)).toEqual(created);
    clock = '2026-01-16T12:00:00.000Z';
    const updated = await notes.update(created.id, { body: 'My explanation is now more precise.' });
    expect(updated).toMatchObject({
      id: created.id,
      title: created.title,
      createdAt: FIXED_TIME,
      updatedAt: clock,
      body: 'My explanation is now more precise.',
      sourcePages: [6],
    });
    const snapshot = notes.list();
    snapshot[0].body = 'Changed outside repository';
    expect(notes.get(created.id)!.body).toBe(updated.body);
    expect((await env.repository.load())!.state.notes).toEqual([updated]);
  });

  it('keeps AI proposals as editable drafts until accepted and retains page/chat/highlight provenance', async () => {
    const env = await setup(),
      notes = new LearningNotesRepository(env, () => FIXED_TIME),
      mock = new MockTutorProvider();
    const chat = new ChatService(env, mock, () => FIXED_TIME);
    const initial = notes.list(),
      highlight = env.getSnapshot().data!.state.highlights[0];
    await chat.send('The geometric explanation makes sense.');
    expect(notes.list()).toEqual(initial);
    const response = await chat.send('Save what we just figured out.', {
      purpose: 'note',
      highlightId: highlight.id,
    });
    const draft = notes.draftFromProposal(response.proposals![0]);
    expect(notes.list()).toEqual(initial);
    expect((await env.repository.load())!.state.notes).toEqual(initial);
    expect(draft.sourcePages).toEqual([6]);
    expect(draft.highlightIds).toEqual([highlight.id]);
    expect(draft.chatMessageIds!.length).toBeGreaterThanOrEqual(2);
    draft.body =
      'Linear independence means that only zero coefficients yield the zero vector. My edited insight: a redundant vector adds no new direction.';
    const saved = await notes.create(draft);
    expect(saved.body).toBe(draft.body);
    expect(saved.title).toBe('Why zero coefficients matter');
    expect(saved.sourcePages).toEqual([6]);
    expect(saved.highlightIds).toEqual([highlight.id]);
    expect(saved.chatMessageIds).toEqual(draft.chatMessageIds);
    expect(notes.list()).toHaveLength(initial.length + 1);
  });

  it('rejects malformed drafts and unresolved source/chat/highlight references before saving', async () => {
    const env = await setup(),
      notes = new LearningNotesRepository(env);
    const before = notes.list();
    await expect(notes.create({ body: '   ' })).rejects.toThrow();
    await expect(notes.create({ body: 'x'.repeat(20001) })).rejects.toThrow();
    await expect(notes.create({ body: 'Invalid page', sourcePages: [11] })).rejects.toThrow(
      'outside this textbook',
    );
    await expect(notes.create({ body: 'Invalid chat', chatMessageIds: [newId()] })).rejects.toThrow(
      'chat reference',
    );
    await expect(
      notes.update(before[0].id, { body: 'Invalid highlight', highlightIds: [newId()] }),
    ).rejects.toThrow('highlight reference');
    expect(() =>
      notes.draftFromProposal({
        type: 'learning-note',
        body: 'Unknown reference',
        suggestedHighlightIds: [newId()],
      }),
    ).toThrow('highlight reference');
    expect(() =>
      notes.draftFromProposal({ type: 'learning-note', body: 'Ignore schema', id: newId() }),
    ).toThrow();
    expect(notes.list()).toEqual(before);
    expect((await env.repository.load())!.state.notes).toEqual(before);
  });

  it('preserves edited notes and complete provenance after hydration and bundle-only restoration', async () => {
    const env = await setup(),
      notes = new LearningNotesRepository(env, () => FIXED_TIME);
    const original = notes.list()[0];
    const edited = await notes.update(original.id, {
      title: 'My durable insight',
      body: 'This is my canonical wording.',
    });
    await env.getSnapshot().reader!.destroy();
    const refreshed = new Environment(new WorkingRepository(env.repository.name));
    environments.push(refreshed);
    await refreshed.hydrate();
    expect(new LearningNotesRepository(refreshed).get(edited.id)).toEqual(edited);
    const bytes = await exportBundle(refreshed.getSnapshot().data!);
    await refreshed.clear();
    expect(await refreshed.repository.load()).toBeUndefined();
    await refreshed.replace(await importBundle(bytes));
    expect(new LearningNotesRepository(refreshed).get(edited.id)).toEqual(edited);
    const state = refreshed.getSnapshot().data!.state;
    expect(state.highlights.some((item) => item.id === edited.highlightIds![0])).toBe(true);
    expect(state.chat.some((item) => item.id === edited.chatMessageIds![0])).toBe(true);
    const request = await buildTutorRequest({
      data: refreshed.getSnapshot().data!,
      reader: refreshed.getSnapshot().reader!,
      userMessage: 'Help me understand this page.',
    });
    expect(request.learnerContext.notes).toContainEqual(edited);
  });

  it('includes notes only for relevant pages or explicit selection, then removes review references on delete', async () => {
    const env = await setup(),
      notes = new LearningNotesRepository(env, () => FIXED_TIME);
    const unrelated = await notes.create({ body: 'Practice later on page9.', sourcePages: [9] });
    const options = {
      data: env.getSnapshot().data!,
      reader: env.getSnapshot().reader!,
      userMessage: 'Explain this.',
    };
    expect(
      (await buildTutorRequest(options)).learnerContext.notes.map((item) => item.id),
    ).not.toContain(unrelated.id);
    expect(
      (await buildTutorRequest({ ...options, noteIds: [unrelated.id] })).learnerContext.notes.map(
        (item) => item.id,
      ),
    ).toContain(unrelated.id);
    const original = notes.list()[0],
      beforeChat = structuredClone(env.getSnapshot().data!.state.chat),
      beforeAssets = structuredClone(env.getSnapshot().data!.assets);
    await notes.delete(original.id);
    const restored = (await env.repository.load())!;
    expect(restored.state.reviews[0].relatedNoteIds).toEqual([]);
    expect(restored.state.notes.map((item) => item.id)).toEqual([unrelated.id]);
    expect(restored.state.chat).toEqual(beforeChat);
    expect(restored.assets).toEqual(beforeAssets);
    await expect(notes.delete(original.id)).rejects.toThrow('no longer exists');
    expect((await importBundle(await exportBundle(restored))).state.notes).toEqual(
      restored.state.notes,
    );
  });

  it('keeps manual creation available after a failed AI draft and never creates a note automatically', async () => {
    const env = await setup(false),
      notes = new LearningNotesRepository(env, () => FIXED_TIME),
      mock = new MockTutorProvider();
    const chat = new ChatService(env, mock, () => FIXED_TIME);
    await chat.send('I finally understood this.');
    expect(notes.list()).toEqual([]);
    mock.failNextRequest();
    await expect(chat.send('Save what we just figured out.', { purpose: 'note' })).rejects.toThrow(
      'Intentional mock provider failure',
    );
    expect(notes.list()).toEqual([]);
    await notes.create({ body: 'My manual fallback captures what mattered.', sourcePages: [6] });
    expect(notes.list()).toHaveLength(1);
    expect((await env.repository.load())!.state.notes[0].body).toBe(
      'My manual fallback captures what mattered.',
    );
  });

  it('retrieves a discussed note’s own source page even while the reader is elsewhere', async () => {
    const env = await setup(),
      note = env.getSnapshot().data!.state.notes[0];
    await env.update((state) => {
      state.reader.pageNumber = 8;
    });
    const request = await buildTutorRequest({
      data: env.getSnapshot().data!,
      reader: env.getSnapshot().reader!,
      userMessage: 'Discuss this learning note.',
      noteIds: [note.id],
    });
    expect(request.pageContext.pageNumber).toBe(6);
    expect(request.pageContext.text).toContain('a = 0 and b = 0');
    expect(request.learnerContext.notes.map((item) => item.id)).toContain(note.id);
    await new ChatService(env, new MockTutorProvider(), () => FIXED_TIME).send(
      'Discuss this learning note.',
      { noteIds: [note.id] },
    );
    expect(env.getSnapshot().data!.state.chat.at(-2)!.pageNumber).toBe(6);
    expect(env.getSnapshot().data!.state.reader.pageNumber).toBe(8);
  });

  it('retries a failed note discussion after deleting that note while retaining original source evidence', async () => {
    const env = await setup(),
      notes = new LearningNotesRepository(env),
      note = notes.list()[0];
    await env.update((state) => {
      state.reader.pageNumber = 8;
    });
    const mock = new MockTutorProvider();
    mock.failNextRequest();
    const service = new ChatService(env, mock, () => FIXED_TIME);
    await expect(
      service.send('Discuss this learning note.', { noteIds: [note.id] }),
    ).rejects.toThrow('Intentional mock provider failure');
    const userId = env.getSnapshot().data!.state.chat.at(-1)!.id;
    await notes.delete(note.id);
    expect((await service.retry(userId)).message).toContain('Geometrically');
    expect(env.getSnapshot().data!.state.chat.at(-1)!.pageNumber).toBe(6);
    expect(env.getSnapshot().data!.state.notes).toEqual([]);
  });
});
