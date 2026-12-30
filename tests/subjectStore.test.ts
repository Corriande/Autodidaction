import { afterEach, expect, it, vi } from 'vitest';
import { deleteDB, openDB } from 'idb';
import { unzipSync, zipSync, strFromU8, strToU8 } from 'fflate';
import { readFile } from 'node:fs/promises';
import { exportBundle, importBundle } from '../src/bundle/bundle';
import { WorkingRepository } from '../src/persistence/WorkingRepository';
import { newId, createEmptyState } from '../src/domain';
import { sha256 } from '../src/reader/hash';
import { scheduleReview } from '../src/learning/scheduler';
import { newSubject, type Source } from '../src/subjects/model';
import {
  eraseSubject,
  exportSubject,
  forkSubject,
  importSubject,
  listSubjects,
  readBook,
  saveSubject,
  subscribeSubjectChanges,
} from '../src/subjects/store';
import { FIXED_TIME, sampleBundle } from './sampleBundle';

function offline(b: Awaited<ReturnType<typeof sampleBundle>>) {
  return {
    ...b,
    detached: true,
    pdf: new Uint8Array(),
    state: { ...b.state, sourceMap: createEmptyState(b.state.book).sourceMap },
  };
}
const dbName = 'autodidaction-subjects';
const bookName = 'test-legacy-' + newId();
afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  await deleteDB(dbName);
  await deleteDB(bookName);
});

async function fixture() {
  const s = newSubject('Algebra');
  const one = await sampleBundle(),
    two = structuredClone(one);
  two.state.notes[0].body = 'Second history only';
  two.state.reader.pageNumber = 7;
  const assets: Record<string, Uint8Array> = {};
  for (const data of [one, two]) {
    const id = newId(),
      b = data.state.book;
    s.sources.push({
      id,
      kind: 'pdf',
      enabled: true,
      version: b.sha256,
      pages: b.pageCount,
      title: b.title,
    });
    assets[id] = await exportBundle(data);
  }
  const concept = newId();
  s.concepts.push({
    id: concept,
    label: 'Linear independence',
    aliases: [],
    anchors: s.sources.map((source) => ({ source: source.id, version: source.version, page: 6 })),
  });
  const attempt = newId();
  s.attempts.push({
    id: attempt,
    concept,
    at: FIXED_TIME,
    answer: '0',
    outcome: 'partial',
    skill: 'proof',
    assisted: false,
  });
  s.notes.push({
    id: newId(),
    concept,
    kind: 'learner',
    enabled: true,
    text: 'Setup',
    corrections: ['Compare coefficients'],
    attempt,
    anchor: s.concepts[0].anchors[0],
  });
  s.reviews.push({
    id: newId(),
    concept,
    skill: 'proof',
    reason: 'Practice the proof',
    attempt,
    priority: 0.8,
    at: FIXED_TIME,
    due: scheduleReview(0.8, FIXED_TIME),
  });
  s.receipts.push(newId());
  return { s, assets, one, two };
}
async function assetCount() {
  const db = await openDB(dbName);
  try {
    return await db.count('books');
  } finally {
    db.close();
  }
}
it('RM-01/02 opens an independent store twice alongside an occupied v1 library', async () => {
  const legacy = await importBundle(
    new Uint8Array(await readFile('phase2_harness/harness/fixtures/legacy.autodidaction')),
  );
  const repo = new WorkingRepository(bookName);
  await repo.save(legacy);
  expect(await listSubjects()).toEqual([]);
  const subject = await saveSubject(newSubject('Algebra'), 0);
  expect((await listSubjects())[0]).toEqual(subject);
  expect(await new WorkingRepository(bookName).load()).toEqual(legacy);
  await eraseSubject(subject);
  expect(await repo.load()).toEqual(legacy);
});
it('RM-04/07/09/10 preserves same-byte histories, references, crops and one receipt on clean reimports', async () => {
  const { s, assets, one, two } = await fixture();
  const saved = await saveSubject(s, 0, assets);
  await saveSubject(newSubject('PRIVATE OTHER SUBJECT'), 0);
  let archive = await exportSubject(saved);
  expect(strFromU8(unzipSync(archive)['subject.json'])).not.toContain('PRIVATE OTHER SUBJECT');
  const portable = { ...saved, sources: saved.sources.map((t) => ({ ...t, detached: true })) };
  for (let round = 0; round < 2; round++) {
    await deleteDB(dbName);
    expect(await importSubject(archive)).toEqual(portable);
    expect(await importSubject(archive)).toEqual(portable);
    expect(await listSubjects()).toEqual([portable]);
    expect(await readBook(saved, s.sources[0].id)).toEqual(offline(one));
    expect(await readBook(saved, s.sources[1].id)).toEqual(offline(two));
    expect(await assetCount()).toBe(2);
    archive = await exportSubject(saved);
  }
});
it('RM-11/14 rejects stale exports and divergent imports, then preserves both on explicit copy', async () => {
  const before = await saveSubject(newSubject('Algebra'), 0);
  const bytes = await exportSubject(before);
  const after = await saveSubject({ ...before, name: 'Edited' }, before.rev);
  await expect(exportSubject(before)).rejects.toThrow(/changed/);
  await expect(importSubject(bytes)).rejects.toThrow(/different history/);
  expect(await listSubjects()).toEqual([after]);
  const forked = await forkSubject(bytes);
  expect(forked.id).not.toBe(after.id);
  expect(forked.name).toBe('Algebra (copy)');
  expect(await listSubjects()).toHaveLength(2);
});
it('RM-13/15/20 rechecks concurrent editors and recovers a lost acknowledgment without duplicated evidence', async () => {
  const prior = await saveSubject(newSubject('Subject'), 0);
  const append = (id: string) =>
    saveSubject(
      {
        ...prior,
        receipts: [id],
        attempts: [
          {
            id,
            skill: 'production',
            answer: 'b',
            outcome: 'correct',
            at: FIXED_TIME,
            assisted: false,
          },
        ],
      },
      prior.rev,
    );
  const ids = [newId(), newId()];
  const statuses = await Promise.allSettled(ids.map(append));
  expect(statuses.filter((t) => t.status === 'fulfilled')).toHaveLength(1);
  const [committed] = await listSubjects();
  await expect(append(committed.receipts[0])).rejects.toThrow(/changed/);
  const id = newId();
  const second = await saveSubject(
    {
      ...committed,
      receipts: [...committed.receipts, id],
      attempts: [...committed.attempts, { ...committed.attempts[0], id }],
    },
    committed.rev,
  );
  expect(second.attempts.map((a) => a.id)).toEqual(second.receipts);
  expect(second.attempts).toHaveLength(2);
  await expect(eraseSubject(prior)).rejects.toThrow(/changed/);
});
it('RM-17 aborts after staging asset writes, then allows retry after reopening', async () => {
  const { s, assets } = await fixture();
  const bytes = await exportSubject(await saveSubject(s, 0, assets));
  await deleteDB(dbName);
  const occupied = await saveSubject(newSubject('Independent'), 0);
  const original = IDBObjectStore.prototype.put;
  const seen: string[] = [];
  const spy = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (
    this: IDBObjectStore,
    ...args
  ) {
    seen.push(this.name);
    if (this.name === 'subjects')
      throw new DOMException('Injected storage limit', 'QuotaExceededError');
    return original.apply(this, args);
  });
  await expect(importSubject(bytes)).rejects.toThrow(/Injected/);
  spy.mockRestore();
  expect(seen).toEqual(['books', 'books', 'subjects']);
  expect(await listSubjects()).toEqual([occupied]);
  expect(await assetCount()).toBe(0);
  await importSubject(bytes);
  expect(await assetCount()).toBe(2);
});
it('RM-08/21 rejects unsupported versions, foreign fields, bad links, duplicate records and missing assets before writing', async () => {
  const { s, assets } = await fixture();
  const files = unzipSync(await exportSubject(await saveSubject(s, 0, assets)));
  const raw = JSON.parse(strFromU8(files['subject.json']));
  await deleteDB(dbName);
  const prior = await saveSubject(newSubject('Independent'), 0);
  for (const candidate of [
    { ...raw, version: 3 },
    { ...raw, session: 'forbidden' },
    { ...raw, subject: { ...raw.subject, sources: [s.sources[0], s.sources[0]] } },
    { ...raw, subject: { ...raw.subject, notes: [{ ...s.notes[0], attempt: newId() }] } },
    {
      ...raw,
      subject: {
        ...raw.subject,
        concepts: [{ ...s.concepts[0], anchors: [{ ...s.concepts[0].anchors[0], page: 99 }] }],
      },
    },
    {
      ...raw,
      subject: { ...raw.subject, sources: [{ ...s.sources[0], pages: 20 }, s.sources[1]] },
    },
  ]) {
    const zip = zipSync(
      { ...files, 'subject.json': strToU8(JSON.stringify(candidate)) },
      { level: 0 },
    );
    await expect(importSubject(zip)).rejects.toThrow();
  }
  const name = 'books/' + s.sources[0].id + '.autodidaction';
  const duplicate = Buffer.from(zipSync(files, { level: 0 }));
  const second = 'books/' + s.sources[1].id + '.autodidaction';
  // Repeat both the local header and directory name without changing offsets.
  for (const pos of [duplicate.indexOf(second), duplicate.lastIndexOf(second)]) {
    expect(pos).toBeGreaterThan(0);
    duplicate.write(name, pos);
  }
  await expect(importSubject(duplicate)).rejects.toThrow(/duplicate/);
  const overBudget = Buffer.from(zipSync(files, { level: 0 }));
  const central = overBudget.lastIndexOf('subject.json') - 46;
  overBudget.writeUInt32LE(32 * 1024 * 1024 + 1, central + 24);
  await expect(importSubject(overBudget)).rejects.toThrow(/size/);
  files[name][1] ^= 1;
  await expect(importSubject(zipSync(files, { level: 0 }))).rejects.toThrow(/capture/);
  delete files[name];
  await expect(importSubject(zipSync(files, { level: 0 }))).rejects.toThrow(/count/);
  expect(await listSubjects()).toEqual([prior]);
  expect(await assetCount()).toBe(0);
});
it('RM-21 validates capture hash and exact repeated UTF16 spans on add and reimport', async () => {
  const text = '🌻 Uno. Uno.';
  const version = await sha256(strToU8(text));
  const source: Source = {
    id: newId(),
    title: 'Lesson',
    kind: 'text',
    pages: 1,
    text,
    version,
    enabled: true,
  };
  const s = newSubject('Spanish');
  s.sources.push(source);
  s.concepts.push({
    id: newId(),
    label: 'Uno',
    aliases: [],
    anchors: [
      {
        source: source.id,
        version,
        start: text.lastIndexOf('Uno'),
        end: text.length,
        quote: 'Uno.',
      },
    ],
  });
  await expect(
    saveSubject({ ...s, sources: [{ ...source, text: 'YY Uno. Uno.' }] }, 0),
  ).rejects.toThrow(/captured source/);
  const stored = await saveSubject(s, 0);
  const archive = await exportSubject(stored);
  await deleteDB(dbName);
  const restored = await importSubject(archive);
  expect(restored).toEqual({
    ...stored,
    sources: [{ ...source, text: undefined, units: text.length, detached: true }],
  });
  const wrong = structuredClone(stored);
  wrong.concepts[0].anchors[0].start = 0;
  await expect(saveSubject(wrong, stored.rev)).rejects.toThrow(/location/);
  expect(await listSubjects()).toEqual([restored]);
});
it('RM-22 distinguishes disable, remove, erase and independent archived copies', async () => {
  const { s, assets, one } = await fixture();
  const saved = await saveSubject(s, 0, assets);
  const id = saved.sources[0].id;
  const archive = await exportSubject(saved);
  const disabled = structuredClone(saved);
  disabled.sources[0].enabled = false;
  const blocked = await saveSubject(disabled, saved.rev);
  expect(await assetCount()).toBe(2);
  await expect(readBook(saved, id)).rejects.toThrow(/changed/);
  await expect(readBook(blocked, id)).rejects.toThrow(/disabled/);
  await expect(exportSubject(blocked)).rejects.toThrow(/disabled/);
  blocked.sources[0].removed = true;
  blocked.sources[0].title = 'Removed';
  const removed = await saveSubject(blocked, blocked.rev);
  expect(await assetCount()).toBe(1);
  expect(unzipSync(await exportSubject(removed))['books/' + id + '.autodidaction']).toBeUndefined();
  await eraseSubject(removed);
  expect(await listSubjects()).toEqual([]);
  expect(await assetCount()).toBe(0);
  const restored = await importSubject(archive);
  expect(restored.rev).toBeGreaterThan(removed.rev);
  await expect(saveSubject(saved, saved.rev)).rejects.toThrow(/changed/);
  expect(await readBook(restored, id)).toEqual(offline(one));
});
it('announces only committed IDs and invalidates other subscribers without echoing a local save', async () => {
  vi.stubGlobal('window', {});
  const local = new BroadcastChannel('autodidaction-subject-changes');
  const peer = new BroadcastChannel('autodidaction-subject-changes');
  vi.stubGlobal(
    'BroadcastChannel',
    class {
      constructor() {
        return local;
      }
    },
  );
  const messages: string[] = [];
  const stop = subscribeSubjectChanges((id) => messages.push(id));
  try {
    const incoming = new Promise<unknown>((resolve) => (peer.onmessage = (e) => resolve(e.data)));
    const saved = await saveSubject(newSubject('Private'), 0);
    expect(await incoming).toBe(saved.id);
    peer.postMessage('not an id');
    peer.postMessage(saved.id);
    await vi.waitFor(() => expect(messages).toEqual([saved.id]));
  } finally {
    stop();
    local.close();
    peer.close();
  }
});
