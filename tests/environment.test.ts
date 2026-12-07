import { test, expect, vi } from 'vitest';
import { readFile } from 'node:fs/promises';
import { Environment } from '../src/app/Environment';
import { WorkingRepository } from '../src/persistence/WorkingRepository';
import { deleteDatabase } from '../src/persistence/database';
import { exportBundle, importBundle } from '../src/bundle/bundle';
import { newId } from '../src/domain';
import { sampleBundle, FIXED_TIME } from './sampleBundle';
test('central hydration restores file bytes, serialized updates do not lose state, failed switch retains current document', async () => {
  const dbName = `environment-${crypto.randomUUID()}`;
  const repo = new WorkingRepository(dbName);
  const first = new Environment(repo);
  await first.hydrate();
  expect(first.getSnapshot().data).toBeUndefined();
  const pdf = new Uint8Array(
    await readFile('autodidaction_dev_harness/harness/fixtures/basic-book/fixture.pdf'),
  );
  await first.open(pdf, 'fixture.pdf');
  await Promise.all([
    first.update((s) => {
      s.reader.pageNumber = 6;
    }),
    first.update((s) => {
      s.reader.zoom = 1.5;
    }),
  ]);
  const second = new Environment(new WorkingRepository(dbName));
  await second.hydrate();
  expect(second.getSnapshot().data?.state.reader).toMatchObject({ pageNumber: 6, zoom: 1.5 });
  expect(await second.getSnapshot().reader?.getText(6)).toContain('linearly independent');
  await expect(second.open(new Uint8Array([1, 2]), 'broken.pdf')).rejects.toThrow();
  expect(second.getSnapshot().data?.state.reader.pageNumber).toBe(6);
  await first.getSnapshot().reader?.destroy();
  await second.clear();
  expect(await repo.load()).toBeFalsy();
});

test('export waits for an already-submitted delayed write and returns an isolated committed snapshot', async () => {
  const name = `export-barrier-${newId()}`,
    repository = new WorkingRepository(name),
    env = new Environment(repository);
  await env.replace(await sampleBundle(false));
  let releaseWrite!: () => void, signalStarted!: () => void;
  const held = new Promise<void>((resolve) => {
    releaseWrite = resolve;
  });
  const started = new Promise<void>((resolve) => {
    signalStarted = resolve;
  });
  const save = repository.save.bind(repository);
  const delayedSave = vi.spyOn(repository, 'save').mockImplementationOnce(async (data) => {
    signalStarted();
    await held;
    await save(data);
  });
  try {
    const update = env.update((state) => {
      state.preferences.push({
        id: newId(),
        bookId: state.book.id,
        text: 'Keep my submitted edit in the export.',
        createdAt: FIXED_TIME,
        updatedAt: FIXED_TIME,
      });
    });
    await started;
    let snapshotReady = false;
    const pendingSnapshot = env.snapshotForExport().then((snapshot) => {
      snapshotReady = true;
      return snapshot;
    });
    await Promise.resolve();
    expect(snapshotReady).toBe(false);
    expect(env.getSnapshot().data!.state.preferences).toEqual([]);
    releaseWrite();
    await update;
    const snapshot = await pendingSnapshot;
    const restored = await importBundle(await exportBundle(snapshot));
    expect(restored.state.preferences[0].text).toBe('Keep my submitted edit in the export.');
    expect(restored.state.preferences).toEqual((await repository.load())!.state.preferences);
    snapshot.state.preferences[0].text = 'Mutated export snapshot';
    expect(env.getSnapshot().data!.state.preferences[0].text).toBe(
      'Keep my submitted edit in the export.',
    );
  } finally {
    releaseWrite();
    delayedSave.mockRestore();
    await env.getSnapshot().reader?.destroy();
    await deleteDatabase(name);
  }
});
