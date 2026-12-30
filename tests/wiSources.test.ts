import { afterEach, expect, it, vi } from 'vitest';
import { deleteDB } from 'idb';
import { createServer } from 'node:http';
import { ProviderService } from '../server/provider';
import { createProviderMiddleware } from '../server/plugin';
import { readFile, mkdir, mkdtemp, writeFile, symlink, rename, chmod, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { sampleBundle } from './sampleBundle';
import { importBundle, exportBundle, exportBook } from '../src/bundle/bundle';
import { newId } from '../src/domain';
import { newSubject } from '../src/subjects/model';
import { captureText } from '../src/subjects/article';
import {
  saveSubject,
  exportSubject,
  convertSubject,
  importSubject,
  listSubjects,
  readBook,
  eraseSubject,
} from '../src/subjects/store';
import { WorkingRepository } from '../src/persistence/WorkingRepository';
import { libraryIndex } from '../src/workspace/sourcesIndex';
import { connectFile, disconnect, connected } from '../src/workspace/sourcesSession';
import { guardArticleCopies, portableSubject } from '../src/workspace/sourcesPolicy';
import { localLibrary } from '../server/library';
const directories: string[] = [];
afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  await Promise.all(directories.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
  await deleteDB('autodidaction');
  await deleteDB('autodidaction-subjects');
});
it('one version has multiple owners and independent occurrences, without requiring a reader', async () => {
  const b = await sampleBundle();
  const repo = new WorkingRepository();
  await repo.save(b);
  const s = newSubject('Algebra');
  const t = newSubject('Spanish');
  const item = {
    id: newId(),
    kind: 'pdf' as const,
    enabled: true,
    pages: 10,
    title: 'A',
    version: b.state.book.sha256,
  };
  const nested = await exportBundle(b);
  s.sources.push(item);
  s.concepts.push({
    id: newId(),
    label: 'Evidence',
    aliases: [],
    anchors: [1, 2].map((page) => ({ page, source: item.id, version: item.version })),
  });
  t.sources.push({ ...item, id: newId() });
  const first = await saveSubject(s, 0, { [item.id]: nested });
  await saveSubject(t, 0, { [t.sources[0].id]: nested });
  const all = await libraryIndex();
  expect(all.materials).toHaveLength(1);
  expect(all.materials[0].memberships).toHaveLength(2);
  expect(all.subjects.find((r) => r.id === s.id)?.concepts[0].anchors).toHaveLength(2);
  expect(all.books[0].reviews[0].id).toBe(b.state.reviews[0].id);
  await eraseSubject(first);
  expect((await libraryIndex()).materials[0].memberships).toHaveLength(1);
  expect((await repo.load())?.state).toEqual(b.state);
});
it('omits article, PDF and source map even under nested books, validates retained crops and preserves unrelated work', async () => {
  const b = await sampleBundle();
  b.state.sourceMap.provenance = 'MAP_CANARY';
  b.state.chat[0].content = 'BULK_PASTE_CANARY'.repeat(210);
  await expect(exportBook(b)).rejects.toThrow(/bulk/i);
  const exported = await exportBook(b, true);
  const entries = unzipSync(exported);
  expect(Object.keys(entries).some((k) => k.startsWith('source/'))).toBe(false);
  const unpacked = Object.values(entries)
    .map((x) => strFromU8(x))
    .join('\n');
  expect(unpacked).not.toMatch(/BULK_PASTE_CANARY|MAP_CANARY|%PDF-/);
  expect(unpacked).toContain(b.state.notes[0].body);
  const restored = await importBundle(exported);
  expect(restored.pdf.length).toBe(0);
  expect(restored.assets).toEqual(b.assets);
  expect(restored.state.chat.map((m) => m.id)).toEqual(b.state.chat.map((m) => m.id));
  await expect(
    importBundle(zipSync({ ...entries, 'source/textbook.pdf': b.pdf })),
  ).rejects.toThrow();
  const s = newSubject('Transfer');
  b.state.chat[0].content = 'An approved note';
  const item = {
    id: newId(),
    kind: 'pdf' as const,
    enabled: true,
    pages: 10,
    title: 'A',
    version: b.state.book.sha256,
  };
  s.sources.push(item, await captureText('Article', 'BODY_MARKER example'));
  const saved = await saveSubject(s, 0, { [item.id]: await exportBundle(b) });
  const packet = await exportSubject(saved);
  const nested = unzipSync(packet);
  expect(strFromU8(nested['subject.json'])).not.toContain('BODY_MARKER');
  expect(
    strFromU8(unzipSync(nested['books/' + item.id + '.autodidaction'])['manifest.json']),
  ).toContain(b.state.book.id);
  await eraseSubject(saved);
  const fresh = await importSubject(packet);
  expect(fresh.sources[1].text).toBeUndefined();
  expect((await readBook(fresh, item.id)).state.reviews[0].id).toBe(b.state.reviews[0].id);
  expect((await listSubjects()).map((r) => r.id)).toEqual([s.id]);
  await expect(exportSubject(saved)).rejects.toThrow();
  nested['books/' + item.id + '.autodidaction'] = new Uint8Array(await exportBundle(b));
  await expect(importSubject(zipSync(nested, { level: 0 }))).rejects.toThrow();
  expect(await listSubjects()).toEqual([fresh]);
});
it('connects by content, never by name, detects ambiguous matches and disconnects', async () => {
  const material = await captureText('Example', 'Una breve oración.');
  const file = new File([strToU8(material.text!) as BlobPart], 'moved.txt');
  await expect(connectFile(new File(['Other'], 'moved.txt'), [material.version])).rejects.toThrow();
  await expect(
    connectFile(new File(['Other'], 'unknown.raw'), [material.version]),
  ).rejects.toThrow();
  await connectFile(file, [material.version]);
  expect(connected(material.version)?.text).toBe(material.text);
  await expect(connectFile(file, [material.version])).rejects.toThrow(/duplicate|already/i);
  disconnect(material.version);
  expect(connected(material.version)).toBeUndefined();
});

it('bounds a trusted root, detects replacement and refuses links, traversal and stale selection', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'wi-root-'));
  directories.push(dir);
  const root = join(dir, 'trusted');
  await mkdir(join(root, 'deep'), { recursive: true });
  await writeFile(join(dir, 'outside.txt'), 'other');
  await writeFile(join(root, 'deep', 'same.txt'), 'safe');
  await writeFile(join(root, 'same.txt'), 'safe');
  await symlink(join(dir, 'outside.txt'), join(root, 'escape.txt'));
  await symlink(join(dir, 'missing.txt'), join(root, 'broken.txt'));
  const library = localLibrary(root);
  const index = await library.list();
  expect(index.files.sort()).toEqual(['deep/same.txt', 'same.txt']);
  expect(index.skipped).toBeGreaterThanOrEqual(2);
  await expect(library.read(index.generation, '../outside.txt')).rejects.toThrow();
  expect((await library.read(index.generation, 'deep/same.txt')).toString()).toBe('safe');
  await rename(join(root, 'deep'), join(root, 'old'));
  await symlink(dir, join(root, 'deep'));
  await expect(library.read(index.generation, 'deep/outside.txt')).rejects.toThrow();
  await rename(root, join(dir, 'old'));
  await mkdir(root);
  await writeFile(join(root, 'same.txt'), 'other');
  await expect(library.read(index.generation, 'same.txt')).rejects.toThrow();
});
it('legacy archive remains available after detached transfer, even if a restore aborts', async () => {
  const file = 'phase2_harness/harness/fixtures/legacy.autodidaction';
  const old = await readFile(file);
  const b = await importBundle(old);
  const detached = await importBundle(await exportBook(b));
  const repo = new WorkingRepository();
  await repo.save(detached);
  const recovered = await new WorkingRepository().load();
  expect(recovered?.pdf.length).toBe(0);
  expect(recovered?.state.reader).toEqual(b.state.reader);
  expect(recovered?.state.chat).toEqual(b.state.chat);
  expect(recovered?.state.reviews).toEqual(b.state.reviews);
  expect(recovered?.assets).toEqual(b.assets);
  const put = IDBObjectStore.prototype.put;
  vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (
    this: IDBObjectStore,
    value,
    key,
  ) {
    if (this.name === 'reviews') throw new DOMException('No space', 'QuotaExceededError');
    return put.call(this, value, key);
  });
  await expect(repo.save(b)).rejects.toThrow('No space');
  expect(await repo.load()).toEqual(recovered);
  expect(await readFile(file)).toEqual(old);
});

it('reads an operator-selected folder only on loopback and rejects inaccessible directories, foreign origins and stale grants', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'wi-http-'));
  directories.push(dir);
  const root = join(dir, 'root');
  await mkdir(join(root, 'restricted'), { recursive: true });
  await writeFile(join(root, 'restricted', 'private.txt'), 'not listed');
  await writeFile(join(root, 'saved.txt'), 'hello');
  vi.stubEnv('AUTODIDACTION_LIBRARY_ROOT', root);
  const middleware = createProviderMiddleware(
    new ProviderService({ storageDir: join(dir, 'private') }),
  );
  const server = createServer((req, res) => middleware(req, res, () => res.writeHead(404).end()));
  try {
    await new Promise<void>((resolve, reject) =>
      server.once('error', reject).listen(0, '127.0.0.1', resolve),
    );
    const address = server.address();
    if (!address || typeof address === 'string') throw Error('Test socket unavailable');
    const origin = 'http://127.0.0.1:' + address.port;
    const post = (path: string, body: object = {}, header = origin) =>
      fetch(origin + '/api/provider/library/' + path, {
        method: 'POST',
        headers: { Origin: header, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    expect((await post('list', {}, 'https://example.invalid')).status).toBe(403);
    await chmod(join(root, 'restricted'), 0);
    const listing = await post('list');
    expect(listing.status).toBe(200);
    const { files, generation, skipped } = await listing.json();
    expect(files).toEqual(['saved.txt']);
    expect(skipped).toBe(1);
    const file = await post('read', { generation, path: 'saved.txt' });
    expect(file.headers.get('cache-control')).toBe('no-store');
    expect(await file.text()).toBe('hello');
    expect((await post('read', { generation, path: '../outside.txt' })).status).toBe(403);
    expect((await post('read', { generation: newId(), path: 'saved.txt' })).status).toBe(403);
  } finally {
    await chmod(join(root, 'restricted'), 0o700);
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

it('blocks a short article split into fragments and repeated whole in chat, retaining a deliberate single sentence', async () => {
  const s = newSubject('Spanish');
  const source = await captureText('Article', 'Una frase. Otra frase.');
  s.sources.push(source);
  const anchor = (start: number, end: number) => ({
    start,
    end,
    source: source.id,
    version: source.version,
    quote: source.text!.slice(start, end),
  });
  s.concepts.push({ id: newId(), label: 'Use', aliases: [], anchors: [anchor(0, 10)] });
  expect(portableSubject(s, false).concepts[0].anchors[0].quote).toBe('Una frase.');
  expect(() =>
    guardArticleCopies({ messages: [{ text: 'Read this: Una frase. Otra frase.' }] }, [s]),
  ).toThrow(/article/i);
  expect(() =>
    guardArticleCopies({ messages: [{ text: 'Una frase.' }, { text: 'Otra frase.' }] }, [s]),
  ).toThrow(/article/i);
  s.concepts[0].anchors.push(anchor(11, source.text!.length));
  expect(() => portableSubject(s, false)).toThrow(/article/i);
});

it('validates reconstructed v1 subject text before converting it, without overwriting the initial input', async () => {
  const s = newSubject('Earlier state');
  s.sources.push(await captureText('A', 'LEGACY_BODY_CANARY. More text.'));
  const input = () =>
    zipSync(
      {
        'subject.json': strToU8(
          JSON.stringify({ format: 'autodidaction-subject', version: 1, subject: s, digests: {} }),
        ),
      },
      { level: 0 },
    );
  const original = input();
  const copy = original.slice();
  const portable = await convertSubject(original);
  expect(original).toEqual(copy);
  expect(strFromU8(unzipSync(portable)['subject.json'])).not.toContain('LEGACY_BODY_CANARY');
  expect((await importSubject(portable)).sources[0]).toMatchObject({
    detached: true,
    version: s.sources[0].version,
  });
  s.sources[0].text = 'Wrong edition.';
  await expect(convertSubject(input())).rejects.toThrow(/does not match/i);
});

it('excludes private installation data, raw tools and cache fields, rejects encoded originals and credentials', async () => {
  const data = await sampleBundle();
  Object.assign(data.state, {
    toolResponse: 'TOOL_MARKER',
    pageOCR: 'PAGE_OCR_MARKER',
    cache: 'CACHE_MARKER',
    installation: '/Users/Synthetic/only',
  });
  Object.assign(data.state.chat[0], {
    rawRequest: 'RAW_PROMPT_MARKER',
    attachment: 'ATTACHMENT_MARKER',
  });
  const packageData = Object.values(unzipSync(await exportBook(data)))
    .map((bytes) => strFromU8(bytes))
    .join('\n');
  expect(packageData).not.toMatch(/_MARKER|Synthetic/);
  for (const text of [
    'Bearer synthetic_token_123456789',
    'file:///private/temp/fiction.pdf',
    'data:application/pdf;base64,JVBERi0',
  ]) {
    data.state.notes[0].body = text;
    await expect(exportBook(data)).rejects.toThrow(/credentials/i);
  }
});
