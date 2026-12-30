import { readFile } from 'node:fs/promises';
import { afterEach, expect, it, vi } from 'vitest';
import { deleteDB, openDB } from 'idb';
import { zipSync } from 'fflate';
import { newId } from '../src/domain';
import { BUNDLE_LIMITS, exportBundle, importBundle } from '../src/bundle/bundle';
import { WorkingRepository } from '../src/persistence/WorkingRepository';
import { captureText } from '../src/subjects/article';
import { saveCard, type PlayResult } from '../src/subjects/cards';
import { nameConcept, merge, approveNote, previewNote } from '../src/subjects/concepts';
import { recordResult, acceptReview } from '../src/subjects/evidence';
import { eraseHistory } from '../src/subjects/erasure';
import {
  processJob,
  startJob,
  checkpoint,
  openJob,
  approveCards,
  jobSummary,
} from '../src/subjects/generation';
import { newSubject, type Source, type Subject } from '../src/subjects/model';
import { approveBatch, batch, findings } from '../src/subjects/preparation';
import {
  importSubject,
  exportSubject,
  saveSubject,
  listSubjects,
  eraseSubject,
  eraseLibrary,
  readBook,
} from '../src/subjects/store';
import { tutorRuntime } from '../src/tutor/runtime';
import { sampleBundle, FIXED_TIME as at, SAMPLE_PNG } from './sampleBundle';

const db = 'autodidaction-subjects';
const old = 'rm16-' + newId();
afterEach(async () => {
  vi.restoreAllMocks();
  await deleteDB(db);
  await deleteDB(old);
});

function makeCard(s: Subject) {
  return saveCard(s, {
    id: newId(),
    revision: 1,
    decks: ['Math'],
    front: { text: 'Rank', alternatives: [] },
    back: { text: 'Dimension of image', alternatives: [] },
    concepts: [],
    forms: [],
  });
}
function result(s: Subject): PlayResult {
  return {
    session: newId(),
    id: newId(),
    card: makeCard(s),
    at,
    mode: 'typed',
    side: 'back',
    errors: 1,
    assisted: true,
    outcome: 'correct',
  };
}

// A successful request is not yet a committed transaction. Abort after the
// aggregate was staged, while its transaction is still active.
async function interrupt(action: () => Promise<Subject>) {
  const put = IDBObjectStore.prototype.put;
  const stores: string[] = [];
  const spy = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (
    this: IDBObjectStore,
    ...args
  ) {
    const request = put.apply(this, args);
    request.addEventListener('success', () => {
      stores.push(this.name);
      if (this.name === 'subjects') this.transaction.abort();
    });
    return request;
  });
  try {
    await expect(action()).rejects.toThrow();
  } finally {
    spy.mockRestore();
  }
  expect(stores.at(-1)).toBe('subjects');
  return stores;
}

async function loseAck(action: () => Promise<Subject>) {
  await expect(
    action().then(() => {
      throw Error('Reply lost after commit');
    }),
  ).rejects.toThrow('Reply lost');
}

// Recreate the authorized edit on each fresh copy. The retry must recognize
// the receipt or attempt before checking stale state or appending records.
async function recover(before: Subject, edit: (d: Subject) => void) {
  const publish = () => {
    const copy = structuredClone(before);
    edit(copy);
    return saveSubject(copy, before.rev);
  };
  await expect(saveSubject({ ...before, rev: before.rev + 1 }, before.rev + 1)).rejects.toThrow(
    /changed/,
  );
  await interrupt(publish);
  expect(await listSubjects()).toEqual([before]);
  await loseAck(publish);
  const [reopened] = await listSubjects();
  expect(reopened.rev).toBe(before.rev + 1);
  const retry = structuredClone(reopened);
  edit(retry);
  expect(retry).toEqual(reopened);
  await expect(publish()).rejects.toThrow(/changed/);
  expect(await listSubjects()).toEqual([reopened]);
  return reopened;
}

it('RM01/16 aborts the independent first open, preserves v1 selection and retries without migration', async () => {
  const legacy = await importBundle(
    new Uint8Array(await readFile('phase2_harness/harness/fixtures/legacy.autodidaction')),
  );
  await new WorkingRepository(old).save(legacy);
  const create = IDBDatabase.prototype.createObjectStore;
  const spy = vi.spyOn(IDBDatabase.prototype, 'createObjectStore').mockImplementation(function (
    this: IDBDatabase,
    ...args
  ) {
    const store = create.apply(this, args);
    if (store.name === 'fences') store.transaction.abort();
    return store;
  });
  await expect(listSubjects()).rejects.toThrow();
  expect(spy).toHaveBeenCalledTimes(3);
  spy.mockRestore();
  for (let i = 0; i < 2; i++) {
    expect(await listSubjects()).toEqual([]);
    expect(await new WorkingRepository(old).load()).toEqual(legacy);
  }
});

it('RM12 imports distinct, identically named concepts and reverses an association without rewriting evidence', async () => {
  const a = newSubject('A'),
    b = newSubject('B');
  for (const s of [a, b]) {
    const x = nameConcept(s, 'Bank', []);
    const y = nameConcept(s, 'Riverbank', []);
    approveNote(s, previewNote(s, { text: s.name + ' marker', kind: 'learner', concept: x.id }));
    merge(s, x.id, y.id);
  }
  const packs = await Promise.all([a, b].map(async (s) => exportSubject(await saveSubject(s, 0))));
  await deleteDB(db);
  const [first, second] = await Promise.all(packs.map(importSubject));
  merge(first, first.concepts[0].id);
  await saveSubject(first, first.rev);
  const restored = await listSubjects();
  expect(restored.find((s) => s.id === b.id)).toEqual(second);
  const updated = restored.find((s) => s.id === a.id)!;
  expect(updated.notes).toEqual(a.notes);
  expect(updated.concepts[0].mergedInto).toBeUndefined();
  expect(updated.concepts[0].id).not.toBe(second.concepts[0].id);
});

it('RM14 card edits racing export yield an intact earlier version or a retryable conflict', async () => {
  const s = newSubject('Race');
  const r = result(s);
  recordResult(s, r);
  const saved = await saveSubject(s, 0);
  const edit = structuredClone(saved);
  saveCard(edit, { ...edit.cards[0], front: { text: 'Revised rank', alternatives: [] } });
  const [outcome, updated] = await Promise.all([
    exportSubject(saved).catch((e) => String(e)),
    saveSubject(edit, edit.rev),
  ]);
  if (typeof outcome === 'string') expect(outcome).toMatch(/changed/);
  const latest = await exportSubject(updated);
  await deleteDB(db);
  if (typeof outcome !== 'string') {
    expect(await importSubject(outcome)).toEqual(saved);
    await deleteDB(db);
  }
  const again = await importSubject(latest);
  expect(again.cards[0].revision).toBe(2);
  expect(again.attempts[0].cardResult?.card).toEqual(r.card);
});

it('RM17 aborts an import after both records were staged and safely retries after a lost reply', async () => {
  const book = await sampleBundle();
  const s = newSubject('Incoming');
  const source: Source = {
    id: newId(),
    kind: 'pdf',
    pages: 10,
    version: book.state.book.sha256,
    enabled: true,
    title: 'Vectors',
  };
  s.sources.push(source);
  const pack = await exportSubject(
    await saveSubject(s, 0, { [source.id]: await exportBundle(book) }),
  );
  await deleteDB(db);
  const other = await saveSubject(newSubject('Occupied'), 0);
  const restore = () => importSubject(pack);
  expect(await interrupt(restore)).toEqual(['books', 'subjects']);
  const opened = await openDB(db);
  expect(await opened.count('books')).toBe(0);
  opened.close();
  expect(await listSubjects()).toEqual([other]);
  await loseAck(restore);
  const incoming = await restore();
  expect(await listSubjects()).toHaveLength(2);
  const data = await readBook(incoming, source.id);
  expect(data.detached).toBe(true);
  expect(data.pdf).toHaveLength(0);
  expect(data.assets).toEqual(book.assets);
  expect(data.state).toEqual({
    ...book.state,
    sourceMap: { ...data.state.sourceMap, toc: [], index: [] },
  });
});

it('RM18 atomic vocabulary approval preserves the exact selected rows and no declined row', async () => {
  const s = newSubject('Spanish');
  const text = 'Hablamos por teléfono.';
  const t = await captureText('A', text);
  s.sources.push(t);
  const saved = await saveSubject(s, 0);
  const hit = findings(
    saved,
    t,
    text,
    1,
    'es',
    [
      {
        surface: 'Hablamos',
        lemma: 'hablar',
        start: 0,
        end: 8,
        alternatives: [],
        grammar: ['indicative'],
      },
    ],
    at,
  )[0];
  const plan = batch(
    saved,
    'es',
    (['study', 'sentence'] as const).map((mode) => ({
      hit,
      mode,
      edited: hit.item,
      links: [],
      comment: '',
    })),
  );
  const back = await recover(saved, (d) => approveBatch(d, plan));
  expect(back.receipts).toEqual([plan.operation]);
  expect(back.occurrences).toHaveLength(1);
  expect(back.notes).toHaveLength(1);
  expect(back.lexicon.map((e) => e.lemma)).not.toContain('teléfono');
});

it('RM19 atomic job checkpoint and card approval preserve remaining pages without implicit inference', async () => {
  const s = newSubject('Book');
  const book = await sampleBundle();
  const source: Source = {
    id: newId(),
    kind: 'pdf',
    pages: 10,
    version: book.state.book.sha256,
    enabled: true,
    title: 'Book',
  };
  s.sources.push(source);
  const subject = await saveSubject(s, 0, { [source.id]: await exportBundle(book) });
  const reader = {
    book: book.state.book,
    getText: vi.fn(async (page: number) => 'Page ' + page + ' about vectors.'),
  };
  const p = { source, book, subject, reader, passage: '' };
  const calls = vi.spyOn(tutorRuntime, 'respond');
  const signal = new AbortController().signal;
  const first = await processJob(p, await startJob(p, 1, 6), signal, vi.fn());
  p.subject = await recover(subject, (d) => checkpoint(d, first));
  const draft = await openJob(p, p.subject.jobs[0], signal);
  expect(draft.rows.length).toBeGreaterThan(0);
  p.subject = await recover(p.subject, (d) => approveCards(d, draft, [draft.rows[0]]));
  expect(jobSummary(p.subject.jobs[0])).toMatchObject({ remaining: 2, accepted: 1 });
  reader.getText.mockClear();
  const resumed = await processJob(p, p.subject.jobs[0], signal, vi.fn());
  expect(reader.getText.mock.calls).toEqual([[5], [6]]);
  expect(calls).not.toHaveBeenCalled();
  expect(jobSummary(resumed.job)).toMatchObject({ remaining: 0, accepted: 1 });
});

it('RM20 prevents duplicate hinted attempts after interruption and preserves deliberate replays', async () => {
  const s = newSubject('Recall'),
    r = result(s);
  const recovered = await recover(await saveSubject(s, 0), (d) => recordResult(d, r));
  recordResult(recovered, { ...r, id: newId(), assisted: false, errors: 0 });
  const latest = await saveSubject(recovered, recovered.rev);
  expect(latest.attempts.map((a) => a.assisted)).toEqual([true, false]);
  expect(new Set(latest.attempts.map((a) => a.id)).size).toBe(2);
});

it('RM21 rejects one extra entry using bounded, zero-length files while preserving occupied state', async () => {
  const prior = await saveSubject(newSubject('Occupied'), 0);
  const entries: Record<string, Uint8Array> = { 'subject.json': new Uint8Array() };
  for (let i = 0; i < BUNDLE_LIMITS.entries; i++)
    entries['books/' + newId() + '.autodidaction'] = new Uint8Array();
  await expect(importSubject(zipSync(entries, { level: 0 }))).rejects.toThrow(/size|count/);
  expect(await listSubjects()).toEqual([prior]);
});

it('RM22 removing an origin leaves two independent retained crop copies and a closed excerpt', async () => {
  const s = newSubject('Retained');
  const book = await sampleBundle();
  const source: Source = {
    id: newId(),
    kind: 'pdf',
    pages: 10,
    version: book.state.book.sha256,
    enabled: true,
    title: 'Vectors',
  };
  s.sources.push(source);
  const image = 'data:image/png;base64,' + Buffer.from(SAMPLE_PNG).toString('base64');
  const anchor = { source: source.id, page: 6, version: source.version };
  for (const word of ['Rank', 'Basis']) {
    const c = makeCard(s);
    saveCard(s, { ...c, front: { text: word, image, alternatives: [] }, anchor });
  }
  approveNote(s, previewNote(s, { kind: 'sentence', text: 'A saved sentence.', anchor }));
  const before = await saveSubject(s, 0, { [source.id]: await exportBundle(book) });
  const archived = await exportSubject(before);
  before.sources[0] = { ...source, enabled: false, removed: true, title: 'Unavailable source' };
  const closed = await saveSubject(before, before.rev);
  await expect(readBook(closed, source.id)).rejects.toThrow();
  expect(closed.cards.map((c) => c.front.image)).toEqual([image, image]);
  expect(closed.notes[0].text).toBe('A saved sentence.');
  await eraseSubject(closed);
  expect(await listSubjects()).toEqual([]);
  expect((await importSubject(archived)).sources[0].enabled).toBe(true);
});

it('RM22 clears only dependent history, fences stale erasure and preserves independent sources', async () => {
  const s = newSubject('Practice');
  const first = result(s);
  recordResult(s, first);
  acceptReview(s, first.id, at);
  const source = await captureText('Article', 'Original passage.');
  s.sources.push(source);
  const p = previewNote(s, { kind: 'interpretation', text: 'Derived note', attempt: first.id });
  approveNote(s, p);
  const child = previewNote(s, { kind: 'interpretation', text: 'Dependent interpretation' });
  approveNote(s, child);
  s.notes.at(-1)!.basis = [{ note: p.note.id, revision: 0 }];
  approveNote(s, previewNote(s, { text: 'Independent note', kind: 'learner' }));
  const linked = makeCard(s);
  saveCard(s, { ...linked, notes: [child.note.id] });
  const saved = await saveSubject(s, 0);
  const archived = await exportSubject(saved);
  const edit = structuredClone(saved);
  eraseHistory(edit);
  const after = await saveSubject(edit, edit.rev);
  expect(after.attempts).toEqual([]);
  expect(after.reviews).toEqual([]);
  expect(after.notes.map((n) => n.text)).toEqual(['Independent note']);
  expect(after.cards.map((c) => c.id)).toEqual([first.card.id]);
  expect(after.sources).toEqual([source]);
  const other = await saveSubject(newSubject('Another'), 0);
  await expect(eraseLibrary([saved, other])).rejects.toThrow(/changed/);
  await expect(eraseLibrary([after])).rejects.toThrow(/changed/);
  expect(await listSubjects()).toHaveLength(2);
  await eraseLibrary(await listSubjects());
  expect(await listSubjects()).toEqual([]);
  const restored = await importSubject(archived);
  expect(restored.rev).toBeGreaterThan(after.rev);
  expect(restored.attempts).toEqual(saved.attempts);
  await expect(saveSubject(after, after.rev)).rejects.toThrow(/changed/);
});
