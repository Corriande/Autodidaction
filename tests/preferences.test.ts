import { afterEach, describe, expect, it } from 'vitest';
import { Environment } from '../src/app/Environment';
import { PreferenceRepository } from '../src/learning/PreferenceRepository';
import { ChatService } from '../src/learning/ChatService';
import { WorkingRepository } from '../src/persistence/WorkingRepository';
import { deleteDatabase } from '../src/persistence/database';
import { exportBundle, importBundle } from '../src/bundle/bundle';
import { buildTutorRequest } from '../src/tutor/context';
import { MockTutorProvider } from '../src/tutor/MockTutorProvider';
import { IdSchema, newId, type TutorRequest } from '../src/domain';
import { FIXED_TIME, sampleBundle } from './sampleBundle';

const names: string[] = [],
  environments: Environment[] = [];
async function setup() {
  const name = `preferences-${newId()}`;
  names.push(name);
  const env = new Environment(new WorkingRepository(name));
  environments.push(env);
  const data = await sampleBundle(false);
  data.state.reader.pageNumber = 6;
  await env.replace(data);
  return env;
}
afterEach(async () => {
  for (const env of environments.splice(0)) await env.getSnapshot().reader?.destroy();
  for (const name of names.splice(0)) await deleteDatabase(name);
});

describe('explicit authored learner preferences', () => {
  it('creates, edits, and deletes stable normalized records through actual persistence', async () => {
    const env = await setup();
    let clock = FIXED_TIME;
    const repository = new PreferenceRepository(env, () => clock);
    const created = await repository.create('  Use geometric explanations before symbolic ones.  ');
    expect(created.text).toBe('Use geometric explanations before symbolic ones.');
    expect(IdSchema.safeParse(created.id).success).toBe(true);
    expect(created.createdAt).toBe(FIXED_TIME);
    expect(repository.list()).toEqual([created]);
    created.text = 'Caller mutation';
    expect(repository.list()[0].text).not.toBe('Caller mutation');
    clock = '2026-01-16T12:00:00.000Z';
    const edited = await repository.update(created.id, 'Give hints before answers.');
    expect(edited).toMatchObject({
      id: created.id,
      bookId: created.bookId,
      text: 'Give hints before answers.',
      createdAt: FIXED_TIME,
      updatedAt: clock,
    });
    expect((await new WorkingRepository(env.repository.name).load())!.state.preferences).toEqual([
      edited,
    ]);
    await repository.delete(created.id);
    expect(repository.list()).toEqual([]);
    expect((await env.repository.load())!.state.preferences).toEqual([]);
    await expect(repository.update(created.id, 'Missing')).rejects.toThrow('no longer exists');
    await expect(repository.delete(created.id)).rejects.toThrow('no longer exists');
  });

  it('rejects empty, excessive, and exact duplicate preferences without changing valid state', async () => {
    const env = await setup(),
      repository = new PreferenceRepository(env, () => FIXED_TIME);
    const first = await repository.create('Use geometry first.');
    const second = await repository.create('Give hints first.');
    const before = repository.list();
    for (const value of ['', '   ', 'x'.repeat(2001)]) {
      await expect(repository.create(value)).rejects.toThrow();
      await expect(repository.update(first.id, value)).rejects.toThrow();
    }
    await expect(repository.create('  Use geometry first.  ')).rejects.toThrow('already exists');
    await expect(repository.update(second.id, 'Use geometry first.')).rejects.toThrow(
      'already exists',
    );
    expect(repository.list()).toEqual(before);
    expect((await env.repository.load())!.state.preferences).toEqual(before);
    await repository.create('x'.repeat(2000));
    expect(repository.list()).toHaveLength(3);
  });

  it('hydrates preferences and injects restored values into the next request after bundle-only restoration', async () => {
    const env = await setup(),
      repository = new PreferenceRepository(env, () => FIXED_TIME);
    const preference = await repository.create('Use geometric explanations before symbolic ones.');
    await env.getSnapshot().reader!.destroy();
    const refreshed = new Environment(new WorkingRepository(env.repository.name));
    environments.push(refreshed);
    await refreshed.hydrate();
    expect(new PreferenceRepository(refreshed).list()).toEqual([preference]);
    const bytes = await exportBundle(refreshed.getSnapshot().data!);
    await refreshed.clear();
    expect(Object.values(await refreshed.repository.counts()).every((count) => count === 0)).toBe(
      true,
    );
    await refreshed.replace(await importBundle(bytes));
    const request = await buildTutorRequest({
      data: refreshed.getSnapshot().data!,
      reader: refreshed.getSnapshot().reader!,
      userMessage: 'Help me understand this page.',
    });
    expect(request.learnerContext.preferences).toEqual([preference]);
    expect((await new MockTutorProvider().respond(request)).message).toContain('Geometrically');
  });

  it('propagates edit/delete to subsequent actual tutor requests and never infers preferences from chat', async () => {
    const env = await setup(),
      preferences = new PreferenceRepository(env, () => FIXED_TIME),
      requests: TutorRequest[] = [];
    const mock = new MockTutorProvider();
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
    await chat.send('I prefer geometric examples and seem to learn visually.');
    expect(preferences.list()).toEqual([]);
    expect(requests[0].learnerContext.preferences).toEqual([]);
    const preference = await preferences.create('Use geometric explanations before symbolic ones.');
    await chat.send('Help me understand this page.');
    expect(requests.at(-1)!.learnerContext.preferences[0].text).toBe(preference.text);
    await preferences.update(preference.id, 'Give hints before answers.');
    await chat.send('Help again.');
    expect(requests.at(-1)!.learnerContext.preferences.map((item) => item.text)).toEqual([
      'Give hints before answers.',
    ]);
    await preferences.delete(preference.id);
    await chat.send('Help again.');
    expect(requests.at(-1)!.learnerContext.preferences).toEqual([]);
    expect((await env.repository.load())!.state.preferences).toEqual([]);
    expect((await env.repository.load())!.state.chat).toHaveLength(8);
  });

  it('requires an active textbook and does not recreate preferences after clearing', async () => {
    const env = await setup(),
      repository = new PreferenceRepository(env);
    await repository.create('Prefer textbook exercises.');
    await env.clear();
    expect(repository.list()).toEqual([]);
    await expect(repository.create('New preference')).rejects.toThrow('Open a textbook');
    expect(await env.repository.load()).toBeUndefined();
  });
});
