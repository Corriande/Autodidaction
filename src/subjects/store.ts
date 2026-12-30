import { libraryKey } from '../workspace/sourcesKey';
import { strToU8, unzipSync, zipSync } from 'fflate';
import { openDB, type DBSchema } from 'idb';
import { z } from 'zod';
import { portableSubject, guardArticleCopies } from '../workspace/sourcesPolicy';
import { importBundle, exportBook, verifyCrop, BUNDLE_LIMITS } from '../bundle/bundle';
import { newId, type BundleData } from '../domain';
import { sha256 } from '../reader/hash';
import { SubjectSchema, type Subject, type Source } from './model';

type Assets = Record<string, Uint8Array>;
type Snapshot = {
  sizes?: Record<string, number>;
  subject: Subject;
  digests: Record<string, string>;
};
interface SubjectsDB extends DBSchema {
  subjects: { key: string; value: Snapshot };
  books: { key: [string, string]; value: Uint8Array };
  // After erasure keep only the revision fence, so a later restore cannot
  // accidentally authorize an outstanding editor from a previous lifetime.
  fences: { key: string; value: number };
}
const open = (name = libraryKey('autodidaction-subjects')) =>
  openDB<SubjectsDB>(name, 1, {
    upgrade(db, _old, _new, tx) {
      // openDB reports failed upgrades. Also observe the transaction promise
      // so an abort does not create a second, unhandled rejection.
      void tx.done.catch(() => {});
      db.createObjectStore('subjects');
      db.createObjectStore('books');
      db.createObjectStore('fences');
    },
  });
const stale = () => Error('This subject changed or was erased. Reopen it before retrying.');
const pdf = (s: Source) => s.kind === 'pdf' && !s.removed;
const filename = (id: string) => 'books/' + id + '.autodidaction';
const tooLarge = () => Error('The subject exceeds the portable size or source count limit.');

// One channel per window. BroadcastChannel omits the sending object, so our
// own completed edit never invalidates the freshly committed view. Send IDs
// only and reread state from IndexedDB rather than trusting a message payload.
let changes: BroadcastChannel | undefined;
function channel() {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return;
  try {
    return (changes ??= new BroadcastChannel(libraryKey('autodidaction-subject-changes')));
  } catch {
    // An isolated origin may disable messaging. CAS still protects writes.
    return undefined;
  }
}
export function subscribeSubjectChanges(listener: (id: string) => void): () => void {
  const bus = channel();
  const receive = ({ data }: MessageEvent<unknown>) => {
    if (typeof data === 'string' && z.string().uuid().safeParse(data).success) listener(data);
  };
  bus?.addEventListener('message', receive);
  return () => bus?.removeEventListener('message', receive);
}

export async function listSubjects(): Promise<Subject[]> {
  const db = await open();
  try {
    return (await db.getAll('subjects')).map((row) => SubjectSchema.parse(row.subject));
  } finally {
    db.close();
  }
}

async function checkBook(source: Source, bytes: Uint8Array) {
  const data = await importBundle(bytes);
  if (Boolean(data.pdf.length) === Boolean(source.detached))
    throw Error('Mismatched material availability.');
  const book = data.state.book;
  if (source.version !== book.sha256 || source.pages !== book.pageCount)
    throw Error('The captured PDF does not match this source.');
  return data;
}

async function prepare(next: Subject, assets: Assets) {
  const subject = SubjectSchema.parse(next);
  const books: Assets = {};
  const digests: Snapshot['digests'] = {};
  const sources = new Map(subject.sources.map((s) => [s.id, s]));
  for (const [id, bytes] of Object.entries(assets)) {
    const source = sources.get(id);
    if (!source || !pdf(source)) throw Error('Unexpected subject book.');
    books[id] = new Uint8Array(bytes);
  }
  // No asynchronous PDF decoding, hashing or UI work inside an IDB write.
  for (const [id, bytes] of Object.entries(books)) {
    await checkBook(sources.get(id)!, bytes);
    digests[id] = await sha256(bytes);
  }
  for (const source of subject.sources) {
    if (
      source.kind === 'text' &&
      !source.removed &&
      !source.detached &&
      (typeof source.text !== 'string' || source.version !== (await sha256(strToU8(source.text))))
    )
      throw Error('The text does not match the captured source.');
  }
  return { subject, digests, books };
}

// Compare, store and erase in a single transaction across aggregate and bytes.
// No standalone book slot or active selection is touched.
async function publish(
  next: Subject,
  expected: number,
  assets: Assets,
  mode: 'save' | 'import' | 'erase',
  dbName?: string,
) {
  const { subject, digests, books } = await prepare(next, assets);
  const key = subject.id;
  const db = await open(dbName);
  try {
    const tx = db.transaction(['subjects', 'books', 'fences'], 'readwrite');
    const done = tx.done;
    const records = tx.objectStore('subjects'),
      files = tx.objectStore('books'),
      fences = tx.objectStore('fences');
    try {
      const old = await records.get(key);
      if (mode === 'import' && old) {
        const existing = SubjectSchema.parse(old.subject);
        const same =
          JSON.stringify({ ...existing, rev: subject.rev }) === JSON.stringify(subject) &&
          Object.keys(old.digests).length === Object.keys(digests).length &&
          Object.entries(digests).every(([id, digest]) => old.digests[id] === digest);
        if (!same)
          throw Error(
            'A different history already exists for this subject. Keep both by importing as a separate copy.',
          );
        await done;
        return existing;
      }
      if ((old?.subject.rev ?? 0) !== expected || (mode !== 'import' && subject.rev !== expected))
        throw stale();
      const keep = new Set<string>();
      if (mode === 'erase') {
        if (!old) throw stale();
        await fences.put(expected, key);
        await records.delete(key);
      } else {
        const sizes: Record<string, number> = {};
        const previous = new Map(old?.subject.sources.map((s) => [s.id, s]));
        for (const s of subject.sources) {
          const before = previous.get(s.id);
          if (
            before &&
            (before.kind !== s.kind ||
              before.version !== s.version ||
              before.pages !== s.pages ||
              (before.removed && !s.removed))
          )
            throw Error('Capture changed source material under a new identity.');
          if (!pdf(s)) continue;
          keep.add(s.id);
          const prior = old?.digests[s.id];
          if (prior) {
            if (digests[s.id] && digests[s.id] !== prior)
              throw Error('This book has a different study history. Add it as a separate capture.');
            digests[s.id] = prior;
            const bytes = old?.sizes?.[s.id] ?? (await files.get([key, s.id]))?.length;
            if (!bytes) throw Error('Missing captured PDF.');
            sizes[s.id] = bytes;
          } else {
            if (!books[s.id]) throw Error('Missing captured PDF.');
            sizes[s.id] = books[s.id].length;
            await files.put(books[s.id], [key, s.id]);
          }
        }
        const fence = old ? 0 : ((await fences.get(key)) ?? 0);
        subject.rev = Math.max(expected + 1, subject.rev, fence + 1);
        if (!Number.isSafeInteger(subject.rev + 1))
          throw Error('Invalid subject revision. Import as a new copy to recover.');
        // Stored ZIP files use ASCII names and no compression. Reserve both
        // headers and the central directory so a successful write is portable.
        const meta = manifestBytes(subject, digests).length;
        const total = Object.values(sizes).reduce((n, v) => n + v, meta);
        const bytes =
          total +
          22 +
          76 +
          2 * 'subject.json'.length +
          Object.keys(sizes).reduce((n, id) => n + 76 + 2 * filename(id).length, 0);
        if (
          meta > BUNDLE_LIMITS.jsonBytes ||
          bytes > BUNDLE_LIMITS.archiveBytes ||
          keep.size + 1 > BUNDLE_LIMITS.entries
        )
          throw tooLarge();
        await records.put({ subject, digests, sizes }, key);
      }
      for (const id of Object.keys(old?.digests ?? {}))
        if (!keep.has(id)) await files.delete([key, id]);
      await done;
      try {
        channel()?.postMessage(key);
      } catch {
        // Window disposal can close the channel after a successful commit.
        // A failed advisory notification cannot undo that committed write.
        changes = undefined;
      }
      return subject;
    } catch (e) {
      try {
        tx.abort();
      } catch {
        /* IndexedDB already aborted the request. */
      }
      await done.catch(() => undefined);
      throw e;
    }
  } finally {
    db.close();
  }
}

export function saveSubject(
  next: Subject,
  expected: number,
  assets: Assets = {},
): Promise<Subject> {
  return publish(next, expected, assets, 'save');
}
export async function eraseSubject(s: Subject): Promise<void> {
  await publish(s, s.rev, {}, 'erase');
}

// Read from the stored revision, never trust mutable caller data as authority.
async function snapshot(s: Subject, only?: string) {
  const db = await open();
  try {
    const tx = db.transaction(['subjects', 'books'], 'readonly');
    const current = await tx.objectStore('subjects').get(s.id);
    if (!current || current.subject.rev !== s.rev) throw stale();
    const subject = SubjectSchema.parse(current.subject);
    const sources = subject.sources.filter((item) => only === undefined || item.id === only);
    if (sources.some((item) => !item.enabled && !item.removed))
      throw Error('A source is disabled. Re-enable it or remove its content before exporting.');
    const assets: Assets = {};
    let size = 0;
    for (const source of sources.filter(pdf)) {
      const bytes = await tx.objectStore('books').get([subject.id, source.id]);
      if (!bytes) throw Error('Missing captured PDF.');
      size += bytes.length;
      if (size > BUNDLE_LIMITS.archiveBytes) throw tooLarge();
      assets[source.id] = bytes;
    }
    await tx.done;
    for (const [id, bytes] of Object.entries(assets))
      if ((await sha256(bytes)) !== current.digests[id]) throw Error('Damaged book capture.');
    return { subject, assets, digests: current.digests };
  } finally {
    db.close();
  }
}

export async function readBook(s: Subject, sourceId: string): Promise<BundleData> {
  const { subject, assets } = await snapshot(s, sourceId);
  const source = subject.sources.find((item) => item.id === sourceId);
  if (!source || !pdf(source)) throw Error('This captured PDF is unavailable.');
  const data = await checkBook(source, assets[sourceId]);
  const db = await open();
  try {
    if ((await db.get('subjects', s.id))?.subject.rev !== subject.rev) throw stale();
    return data;
  } finally {
    db.close();
  }
}

const Manifest = z
  .object({
    format: z.literal('autodidaction-subject'),
    version: z.union([z.literal(1), z.literal(2)]),
    subject: SubjectSchema,
    digests: z.record(z.string().uuid(), z.string().regex(/^[a-f0-9]{64}$/)),
  })
  .strict();

export async function exportSubject(s: Subject, omit = false): Promise<Uint8Array> {
  const { subject, assets } = await snapshot(s);
  return packPortable(subject, assets, omit);
}
export async function convertSubject(input: Uint8Array, omit = false) {
  const { subject, assets } = await unpackSubject(input);
  return packPortable(subject, assets, omit);
}
async function verifyPictures(s: Subject) {
  const seen = new Set<string>();
  const cards = [
    ...s.cards,
    ...s.attempts.flatMap((a) => (a.cardResult ? [a.cardResult.card] : [])),
  ];
  for (const card of cards)
    for (const { image } of [card.front, card.back]) {
      if (!image || seen.has(image)) continue;
      seen.add(image);
      const binary = atob(image.slice(image.indexOf(',') + 1));
      const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
      await verifyCrop(bytes);
    }
}
async function packPortable(subject: Subject, assets: Assets, omit: boolean) {
  await verifyPictures(subject);
  const digests: Snapshot['digests'] = {};
  for (const [id, bytes] of Object.entries(assets)) {
    assets[id] = await exportBook(await importBundle(bytes), omit);
    digests[id] = await sha256(assets[id]);
  }
  return pack(portableSubject(subject, omit), assets, digests);
}
export async function exportBank(s: Subject, examples: string[] = []) {
  const { subject } = await snapshot(s, 'bank');
  const { bankCopy } = await import('./bankCopy');
  const copy = await bankCopy(subject, examples);
  guardArticleCopies(copy, [subject], true);
  return pack(portableSubject(copy, false), {}, {});
}
function manifestBytes(subject: Subject, digests: Snapshot['digests']) {
  return strToU8(JSON.stringify({ format: 'autodidaction-subject', version: 2, subject, digests }));
}
function pack(subject: Subject, assets: Assets, digests: Snapshot['digests']) {
  const metadata = manifestBytes(subject, digests);
  let total = metadata.length;
  const archive: Assets = { 'subject.json': metadata };
  for (const [id, bytes] of Object.entries(assets)) {
    total += bytes.length;
    archive[filename(id)] = bytes;
  }
  if (
    metadata.length > BUNDLE_LIMITS.jsonBytes ||
    total > BUNDLE_LIMITS.archiveBytes ||
    Object.keys(archive).length > BUNDLE_LIMITS.entries
  )
    throw tooLarge();
  const zipped = zipSync(archive, { level: 0, mtime: new Date('2026-01-01T00:00:00Z') });
  if (zipped.length > BUNDLE_LIMITS.archiveBytes) throw tooLarge();
  return zipped;
}

export async function unpackSubject(bytes: Uint8Array) {
  if (!bytes.length || bytes.length > BUNDLE_LIMITS.archiveBytes) throw tooLarge();
  const seen = new Set<string>();
  let total = 0;
  const archive = unzipSync(bytes, {
    filter(entry) {
      total += entry.originalSize;
      if (
        total > BUNDLE_LIMITS.archiveBytes ||
        seen.size >= BUNDLE_LIMITS.entries ||
        (entry.name === 'subject.json' && entry.originalSize > BUNDLE_LIMITS.jsonBytes)
      )
        throw tooLarge();
      if (
        seen.has(entry.name) ||
        entry.compression !== 0 ||
        entry.originalSize !== entry.size ||
        (entry.name !== 'subject.json' &&
          !/^books\/[a-fA-F0-9-]{36}\.autodidaction$/.test(entry.name))
      )
        throw Error('Unexpected, compressed or duplicate subject entry.');
      seen.add(entry.name);
      return true;
    },
  });
  if (!archive['subject.json']) throw Error('Missing subject manifest.');
  const parsed = JSON.parse(
    new TextDecoder('utf-8', { fatal: true }).decode(archive['subject.json']),
  );
  if (![1, 2].includes(parsed?.version)) throw Error('Unsupported subject archive version.');
  const { subject, digests } = Manifest.parse(parsed);
  if (subject.sources.some((s) => !s.enabled && !s.removed))
    throw Error('Disabled source in subject archive.');
  if (
    subject.sources.some(
      (s) => !s.removed && (!!s.detached !== (parsed.version === 2) || (s.detached && s.text)),
    )
  )
    throw Error('Unexpected original in portable subject.');
  for (const source of subject.sources)
    if (source.text && (await sha256(strToU8(source.text))) !== source.version)
      throw Error('The text does not match the captured source.');
  await verifyPictures(subject);
  const sources = subject.sources.filter(pdf);
  if (sources.length !== Object.keys(digests).length || seen.size !== sources.length + 1)
    throw Error('Subject capture count does not match.');
  const assets: Assets = {};
  for (const { id } of sources) {
    const bytes = archive[filename(id)];
    if (!bytes || (await sha256(bytes)) !== digests[id])
      throw Error('Invalid or missing PDF capture.');
    assets[id] = bytes;
  }
  return { subject, assets };
}

export const importSubject = (bytes: Uint8Array) => stageSubject(bytes);
export async function stageSubject(bytes: Uint8Array, dbName?: string): Promise<Subject> {
  const { subject, assets } = await unpackSubject(bytes);
  return publish(subject, 0, assets, 'import', dbName);
}

// Only an explicit learner choice opens a divergent incoming history under a new scope.
export async function forkSubject(bytes: Uint8Array): Promise<Subject> {
  const { subject, assets } = await unpackSubject(bytes);
  return saveSubject(
    { ...subject, id: newId(), name: subject.name.slice(0, 100) + ' (copy)', rev: 0 },
    0,
    assets,
  );
}

export async function eraseLibrary(all: Subject[]) {
  const db = await open();
  try {
    const tx = db.transaction(['subjects', 'books', 'fences'], 'readwrite');
    try {
      const records = tx.objectStore('subjects');
      const current = await records.getAll();
      const selected = new Map(all.map((s) => [s.id, s.rev]));
      if (
        selected.size !== current.length ||
        current.some(({ subject: s }) => selected.get(s.id) !== s.rev)
      )
        throw stale();
      for (const { subject: s } of current) await tx.objectStore('fences').put(s.rev, s.id);
      await tx.objectStore('books').clear();
      await records.clear();
      await tx.done;
    } catch (e) {
      try {
        tx.abort();
      } catch {
        /* Already aborted. */
      }
      await tx.done.catch(() => undefined);
      throw e;
    }
    for (const s of all)
      try {
        channel()?.postMessage(s.id);
      } catch {
        changes = undefined;
      }
  } finally {
    db.close();
  }
}
