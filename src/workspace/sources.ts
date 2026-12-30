import { z } from 'zod';
import { deleteDB } from 'idb';
import { zipSync, strToU8 } from 'fflate';
import { importBundle, exportBook, inspectArchive, BUNDLE_LIMITS } from '../bundle/bundle';
import { newId, type BundleData } from '../domain';
import { sha256 } from '../reader/hash';
import { WorkingRepository } from '../persistence/WorkingRepository';
import { exportSubject, stageSubject, unpackSubject, readBook } from '../subjects/store';
import type { Subject } from '../subjects/model';
import {
  generation,
  storageKey,
  pointerKey,
  activeGeneration,
  type Generation,
} from './sourcesKey';
import { exportWorkspace, stageWorkspace } from './library';
import { libraryIndex } from './sourcesIndex';
import { connected } from './sourcesSession';
import { guardWriting, guardArticleCopies } from './sourcesPolicy';

const pointer = (id: string) => 'autodidaction:restore:' + id;
type Files = Record<string, Uint8Array>;
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
const stale = () => Error('Learning records changed. Review the latest library and try again.');
function stamp(index: Awaited<ReturnType<typeof libraryIndex>>) {
  return JSON.stringify([
    activeGeneration().id,
    index.subjects.map((s) => [s.id, s.rev]),
    index.books,
    exportWorkspace(),
  ]);
}
async function assemble(index: Awaited<ReturnType<typeof libraryIndex>>, omit: boolean) {
  const initial = stamp(index);
  const workspace = exportWorkspace(omit);
  guardWriting(workspace);
  guardArticleCopies(workspace, index.subjects);
  const entries: Files = {};
  const links: { path: string; digest: string }[] = [];
  let size = 0;
  const add = async (path: string, data: Uint8Array) => {
    size += data.length;
    if (size > BUNDLE_LIMITS.archiveBytes)
      throw Error('Library exceeds 256 MiB. Export smaller scopes.');
    links.push({ path, digest: await sha256(data) });
    entries[path] = data;
  };
  for (const data of index.records)
    await add('books/' + data.state.book.id + '.autodidaction', await exportBook(data, omit));
  for (const s of index.subjects)
    await add('subjects/' + s.id + '.subject', await exportSubject(s, omit));
  entries['library.json'] = strToU8(
    JSON.stringify({ format: 'autodidaction-library', version: 1, workspace, links }),
  );
  if (links.length >= 10000 || entries['library.json'].length > BUNDLE_LIMITS.jsonBytes)
    throw Error('Too many records for one file. Export individual scopes.');
  const bytes = zipSync(entries, { level: 0, mtime: new Date('2026-01-01T00:00:00Z') });
  if (bytes.length > BUNDLE_LIMITS.archiveBytes) throw Error('Library exceeds 256 MiB.');
  if (initial !== stamp(await libraryIndex())) throw stale();
  return bytes;
}
export const exportLibrary = async (omit = false) => assemble(await libraryIndex(), omit);
export async function inspectLibrary() {
  const index = await libraryIndex();
  const bytes = (await assemble(index, true)).length;
  const originals = new Map<string, number>();
  for (const b of index.records) if (b.pdf.length) originals.set(b.state.book.sha256, b.pdf.length);
  for (const m of index.materials) {
    const file = connected(m.version);
    if (file) originals.set(m.version, file.bytes.length);
  }
  for (const s of index.subjects)
    for (const t of s.sources) {
      if (!t.enabled || t.removed || t.detached || originals.has(t.version)) continue;
      if (t.kind === 'pdf') originals.set(t.version, (await readBook(s, t.id)).pdf.length);
      else if (t.text) originals.set(t.version, strToU8(t.text).length);
    }
  return {
    bytes,
    availableVersions: [...originals.keys()],
    connectedBytes: sum([...originals.values()]),
    importedBytes: generation.bytes,
    attachmentBytes: sum(
      index.records.flatMap((r) => Object.values(r.assets).map((b) => b.length)),
    ),
    books: index.books,
    subjects: index.subjects,
  };
}

const Manifest = z.strictObject({
  format: z.literal('autodidaction-library'),
  version: z.literal(1),
  workspace: z.unknown(),
  links: z
    .array(
      z.strictObject({ path: z.string().max(128), digest: z.string().regex(/^[a-f0-9]{64}$/) }),
    )
    .max(9999),
});
type Plan = {
  books: BundleData[];
  subjects: { subject: Subject; bytes: Uint8Array }[];
  recovery: { name: string; bytes: Uint8Array }[];
  workspace?: unknown;
  receipt: string;
  bytes: number;
  expected: string;
};
export async function stageImport(bytes: Uint8Array): Promise<Plan> {
  const index = await libraryIndex();
  const plan: Plan = {
    books: [],
    subjects: [],
    recovery: [],
    receipt: await sha256(bytes),
    bytes: bytes.length,
    expected: stamp(index),
  };
  const archive = inspectArchive(bytes);
  const read = async (buffer: Uint8Array, kind: 'book' | 'subject', path?: string) => {
    if (kind === 'book') {
      const b = await importBundle(buffer);
      if (path && (!b.detached || path !== 'books/' + b.state.book.id + '.autodidaction'))
        throw Error('Unexpected book or original in library.');
      if (b.pdf.length) plan.recovery.push({ name: 'original.pdf', bytes: b.pdf });
      plan.books.push(b);
    } else {
      const { subject, assets } = await unpackSubject(buffer);
      if (
        path &&
        (path !== 'subjects/' + subject.id + '.subject' ||
          subject.sources.some((t) => !t.removed && !t.detached))
      )
        throw Error('Unexpected subject or original in library.');
      for (const [id, nested] of Object.entries(assets)) {
        const b = await importBundle(nested);
        const source = subject.sources.find((t) => t.id === id);
        if (
          !source ||
          source.version !== b.state.book.sha256 ||
          source.pages !== b.state.book.pageCount ||
          Boolean(source.detached) !== Boolean(b.detached)
        )
          throw Error('Invalid nested textbook.');
        if (b.pdf.length) plan.recovery.push({ name: id + '.pdf', bytes: b.pdf });
      }
      for (const t of subject.sources)
        if (t.text) plan.recovery.push({ name: t.id + '.txt', bytes: strToU8(t.text) });
      plan.subjects.push({ subject, bytes: buffer });
    }
  };
  if (!archive['library.json']) await read(bytes, archive['subject.json'] ? 'subject' : 'book');
  else {
    const manifest = archive['library.json'];
    if (manifest.length > BUNDLE_LIMITS.jsonBytes) throw Error('Library manifest is too large.');
    const { workspace, links } = Manifest.parse(
      JSON.parse(new TextDecoder('utf8', { fatal: true }).decode(manifest)),
    );
    if (
      !workspace ||
      links.length + 1 !== Object.keys(archive).length ||
      new Set(links.map((e) => e.path)).size !== links.length
    )
      throw Error('Missing or duplicate library records.');
    guardWriting(workspace);
    plan.workspace = workspace;
    for (const { path, digest } of links) {
      const content = archive[path];
      if (!content || digest !== (await sha256(content)))
        throw Error('Missing or changed file in library.');
      await read(content, path.startsWith('books/') ? 'book' : 'subject', path);
    }
  }
  return plan;
}
export async function activate(plan: Plan, omit = false) {
  if (generation.receipt === plan.receipt) return false;
  if (plan.expected !== stamp(await libraryIndex())) throw stale();
  const id = newId();
  const generated = new Set<string>();
  const key = (base: string) => {
    const value = storageKey(base, id);
    generated.add(value);
    return value;
  };
  try {
    const repo = new WorkingRepository(key('autodidaction'));
    const books: BundleData[] = [];
    for (const b of plan.books) {
      const data = await importBundle(await exportBook(b, omit));
      await repo.save(data);
      const restored = await repo.load(data.state.book.id);
      if (
        !restored ||
        restored.pdf.length ||
        JSON.stringify(restored.state) !== JSON.stringify(data.state)
      )
        throw Error('Book verification failed. Your previous library is still active.');
      books.push(restored);
    }
    for (const s of plan.subjects) {
      const target = key('autodidaction-subjects');
      if (s.subject.sources.some((t) => !t.removed && !t.detached)) {
        // The input remains intact. Convert legacy nested originals before any store write.
        const { convertSubject } = await import('../subjects/store');
        await stageSubject(await convertSubject(s.bytes, omit), target);
      } else await stageSubject(s.bytes, target);
    }
    if (plan.workspace) stageWorkspace(plan.workspace, key);
    else {
      stageWorkspace(
        {
          version: 1,
          library: { id: newId(), rev: 0, profile: [], problems: [], pins: {}, dismissed: [] },
          chats: undefined,
        },
        key,
        books,
      );
    }
    const next: Generation = {
      id,
      previous: generation.id,
      receipt: plan.receipt,
      bytes: plan.bytes,
    };
    const publish = async () => {
      if (plan.expected !== stamp(await libraryIndex())) throw stale();
      localStorage.setItem(pointer(id), JSON.stringify(next));
      if (activeGeneration().id !== generation.id) throw stale();
      localStorage.setItem(pointerKey, JSON.stringify(next));
    };
    if (typeof navigator !== 'undefined' && navigator.locks)
      await navigator.locks.request(pointerKey, publish);
    else await publish();
    return true;
  } catch (error) {
    // Never discard a successfully published restore if acknowledgment was lost.
    if (activeGeneration().id !== id) {
      for (const name of generated) localStorage.removeItem(name);
      localStorage.removeItem(pointer(id));
      await Promise.allSettled(
        ['autodidaction', 'autodidaction-subjects'].map((base) => deleteDB(storageKey(base, id))),
      );
    }
    throw error;
  }
}
export function rollback() {
  if (generation.previous === undefined || activeGeneration().id !== generation.id) throw stale();
  const previous = generation.previous;
  const row: Generation = JSON.parse(localStorage.getItem(pointer(previous)) || '{"id":""}');
  if (row.id !== previous)
    throw Error('Missing previous library. Keep your input and try the restore again.');
  localStorage.setItem(pointerKey, JSON.stringify({ ...row, previous: generation.id }));
}
