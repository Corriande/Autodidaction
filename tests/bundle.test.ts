import { afterEach, describe, expect, it } from 'vitest';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { BUNDLE_FILES, BUNDLE_LIMITS, exportBundle, importBundle } from '../src/bundle/bundle';
import { WorkingRepository } from '../src/persistence/WorkingRepository';
import { deleteDatabase } from '../src/persistence/database';
import { newId, type Manifest } from '../src/domain';
import { sampleBundle } from './sampleBundle';

const names: string[] = [];
afterEach(async () => {
  for (const name of names.splice(0)) await deleteDatabase(name);
});
const patch = (
  bytes: Uint8Array,
  edit: (files: Record<string, Uint8Array>) => void,
): Uint8Array => {
  const files = unzipSync(bytes);
  edit(files);
  return zipSync(files);
};
const editManifest = (
  files: Record<string, Uint8Array>,
  edit: (manifest: Manifest) => void,
): void => {
  const manifest = JSON.parse(strFromU8(files['manifest.json'])) as Manifest;
  edit(manifest);
  files['manifest.json'] = strToU8(JSON.stringify(manifest));
};

describe('portable learner-owned bundle', () => {
  it('round-trips every memory category, exact source/crop bytes, and canonical archive paths', async () => {
    const data = await sampleBundle();
    const bytes = await exportBundle(data),
      files = unzipSync(bytes);
    expect(Object.keys(files).sort()).toEqual(
      [
        'manifest.json',
        ...Object.values(BUNDLE_FILES),
        `highlights/assets/${data.state.highlights[0].assetId}.png`,
      ].sort(),
    );
    expect(files[BUNDLE_FILES.pdf]).toEqual(data.pdf);
    expect(files[`highlights/assets/${data.state.highlights[0].assetId}.png`]).toEqual(
      Object.values(data.assets)[0],
    );
    const lines = strFromU8(files[BUNDLE_FILES.chat])
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line));
    expect(lines).toEqual(data.state.chat);
    expect(await importBundle(bytes)).toEqual(data);
    expect(await exportBundle(data)).toEqual(bytes);
  });

  it('supports all empty memory collections', async () => {
    const data = await sampleBundle(false);
    expect(await importBundle(await exportBundle(data))).toEqual(data);
  });

  it('restores solely from the file after all IndexedDB state is destroyed and remains writable', async () => {
    const name = `bundle-${newId()}`;
    names.push(name);
    const repo = new WorkingRepository(name),
      data = await sampleBundle();
    await repo.save(data);
    const bytes = await exportBundle((await repo.load())!);
    await repo.clearAllWorkingState();
    expect(Object.values(await repo.counts()).every((value) => value === 0)).toBe(true);
    expect(await new WorkingRepository(name).load()).toBeUndefined();
    const restored = await importBundle(bytes);
    await new WorkingRepository(name).save(restored);
    expect(await repo.load()).toEqual(data);
    restored.state.chat.push({
      id: newId(),
      bookId: restored.state.book.id,
      role: 'user',
      content: 'Continue where we left off.',
      createdAt: '2026-01-16T12:00:00.000Z',
    });
    await repo.save(restored);
    expect((await repo.load())!.state.chat).toHaveLength(3);
  });

  it('rejects malformed sections, unsupported versions, invalid source, missing assets, and bad references before replacement', async () => {
    const name = `bundle-invalid-${newId()}`;
    names.push(name);
    const repo = new WorkingRepository(name),
      data = await sampleBundle();
    await repo.save(data);
    const valid = await exportBundle(data);
    const invalid = [
      new Uint8Array([1, 2, 3]),
      patch(valid, (files) => {
        delete files['manifest.json'];
      }),
      patch(valid, (files) =>
        editManifest(files, (manifest) => {
          manifest.schemaVersion = '99.0.0';
        }),
      ),
      patch(valid, (files) => {
        files[BUNDLE_FILES.notes] = strToU8('{broken');
      }),
      patch(valid, (files) => {
        files[BUNDLE_FILES.chat] = strToU8('{broken\n');
      }),
      patch(valid, (files) => {
        files[BUNDLE_FILES.chat] = strToU8(
          `${JSON.stringify(data.state.chat[0])}\n${JSON.stringify(data.state.chat[0])}\n`,
        );
      }),
      patch(valid, (files) => {
        files[BUNDLE_FILES.pdf] = strToU8('%PDF-1.7\ninvalid document');
      }),
      patch(valid, (files) =>
        editManifest(files, (manifest) => {
          manifest.book.sha256 = '0'.repeat(64);
        }),
      ),
      patch(valid, (files) => {
        delete files[`highlights/assets/${data.state.highlights[0].assetId}.png`];
      }),
      patch(valid, (files) => {
        files[`highlights/assets/${data.state.highlights[0].assetId}.png`][35] ^= 1;
      }),
      patch(valid, (files) => {
        const notes = structuredClone(data.state.notes);
        notes[0].highlightIds = [newId()];
        files[BUNDLE_FILES.notes] = strToU8(JSON.stringify(notes));
      }),
      patch(valid, (files) =>
        editManifest(files, (manifest) => {
          manifest.files.pdf = '../outside.pdf';
        }),
      ),
      patch(valid, (files) => {
        files['../outside.txt'] = strToU8('unsafe');
      }),
    ];
    for (const bytes of invalid) {
      await expect(
        (async () => {
          const parsed = await importBundle(bytes);
          await repo.save(parsed);
        })(),
      ).rejects.toThrow();
      expect(await new WorkingRepository(name).load()).toEqual(data);
    }
  });

  it('rejects a ZIP whose declared expansion exceeds the limit before inflation', async () => {
    const bytes = zipSync({ 'manifest.json': strToU8('{}') });
    // Forge only the central-directory original-size field; no giant allocation is needed.
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    for (let offset = 0; offset < bytes.length - 24; offset++) {
      if (view.getUint32(offset, true) === 0x02014b50) {
        view.setUint32(offset + 24, BUNDLE_LIMITS.expandedBytes + 1, true);
        break;
      }
    }
    await expect(importBundle(bytes)).rejects.toThrow('Expanded archive');
  });

  it('rejects a source fingerprint whose book UUID would diverge on reopening the PDF', async () => {
    const valid = await exportBundle(await sampleBundle(false));
    const invalid = patch(valid, (files) => {
      const id = newId();
      editManifest(files, (manifest) => {
        manifest.book.id = id;
      });
      const map = JSON.parse(strFromU8(files[BUNDLE_FILES.sourceMap]));
      map.bookId = id;
      files[BUNDLE_FILES.sourceMap] = strToU8(JSON.stringify(map));
      const metadata = JSON.parse(strFromU8(files[BUNDLE_FILES.history]));
      metadata.reader.bookId = id;
      files[BUNDLE_FILES.history] = strToU8(JSON.stringify(metadata));
    });
    await expect(importBundle(invalid)).rejects.toThrow('Book identity');
  });

  it('does not export JSON sections that its own importer would reject', async () => {
    const data = await sampleBundle(false);
    const content = 'x'.repeat(100000);
    for (let index = 0; index < 336; index++)
      data.state.chat.push({
        id: newId(),
        bookId: data.state.book.id,
        role: 'user',
        content,
        createdAt: '2026-01-15T12:00:00.000Z',
      });
    await expect(exportBundle(data)).rejects.toThrow(
      'JSON section is too large: learning/chat.jsonl',
    );
  });
});

it('rejects an undecodable crop even when its declared size and hash match, preserving current state', async () => {
  const { sha256 } = await import('../src/reader/hash');
  const data = await sampleBundle();
  const name = `invalid-image-${newId()}`;
  names.push(name);
  const repo = new WorkingRepository(name);
  await repo.save(data);
  const files = unzipSync(await exportBundle(data));
  const manifest = JSON.parse(strFromU8(files['manifest.json'])) as Manifest;
  const asset = manifest.assets[0];
  const broken = files[asset.path].slice(0, 33);
  files[asset.path] = broken;
  asset.byteSize = broken.length;
  asset.sha256 = await sha256(broken);
  files['manifest.json'] = strToU8(JSON.stringify(manifest));
  await expect(importBundle(zipSync(files))).rejects.toThrow('cannot be decoded');
  expect(await repo.load()).toEqual(data);
});
it('reads an actual pre-redesign 0.1 archive with no inferred learning or replay', async () => {
  const { readFile } = await import('node:fs/promises');
  const bytes = new Uint8Array(
    await readFile('phase2_harness/harness/fixtures/legacy.autodidaction'),
  );
  const data = await importBundle(bytes);
  expect(data.state.highlights).toHaveLength(1);
  expect(data.state.reviews.length).toBeGreaterThan(0);
  expect(data.state.preferences.length).toBeGreaterThan(0);
  expect(data.state.notes.length).toBeGreaterThan(0);
  expect(data.state.chat.some((m) => m.proposals)).toBe(false);
  expect(data.state.practice ?? []).toEqual([]);
  expect(await importBundle(await exportBundle(data))).toEqual(data);
});
