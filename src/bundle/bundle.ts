import { portableState } from '../workspace/sourcesPolicy';
import { createEmptyState } from '../domain';
import { bookIdFromHash } from '../reader/hash';
import { boundaryIdentity } from '../reading/boundary';
import { ReadingSchema } from '../reading/schema';
import { PracticeSchema } from '../learning/practiceSchema';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { z } from 'zod';
import {
  BundleStateSchema,
  ChatMessageSchema,
  HighlightSchema,
  HistoryEntrySchema,
  LearnerPreferenceSchema,
  LearningNoteSchema,
  ManifestSchema,
  ReaderStateSchema,
  ReviewItemSchema,
  SourceMapSchema,
  VERSION,
  type BundleData,
  type Manifest,
} from '../domain';
import { PdfReader } from '../reader/PdfReader';
import { sha256 } from '../reader/hash';

export const BUNDLE_FILES = {
  pdf: 'source/textbook.pdf',
  sourceMap: 'source/source-map.json',
  chat: 'learning/chat.jsonl',
  reviews: 'learning/reviews.json',
  preferences: 'learning/preferences.json',
  notes: 'learning/notes.json',
  highlights: 'highlights/highlights.json',
  history: 'metadata/history.json',
} as const;
export const BUNDLE_LIMITS = {
  archiveBytes: 256 * 1024 * 1024,
  expandedBytes: 512 * 1024 * 1024,
  entries: 10000,
  jsonBytes: 32 * 1024 * 1024,
} as const;

function json(value: unknown): Uint8Array {
  return strToU8(JSON.stringify(value, null, 2));
}
function parseJson(bytes: Uint8Array, path: string): unknown {
  if (bytes.byteLength > BUNDLE_LIMITS.jsonBytes)
    throw new Error(`JSON section is too large: ${path}`);
  try {
    return JSON.parse(strFromU8(bytes));
  } catch {
    throw new Error(`Invalid JSON in ${path}`);
  }
}
function cropType(bytes: Uint8Array): 'image/png' | 'image/webp' {
  const png = [137, 80, 78, 71, 13, 10, 26, 10];
  if (
    bytes.length >= 33 &&
    png.every((byte, index) => bytes[index] === byte) &&
    strFromU8(bytes.slice(12, 16)) === 'IHDR'
  ) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (view.getUint32(16) > 0 && view.getUint32(20) > 0) return 'image/png';
  }
  if (
    bytes.length >= 20 &&
    strFromU8(bytes.slice(0, 4)) === 'RIFF' &&
    strFromU8(bytes.slice(8, 12)) === 'WEBP'
  )
    return 'image/webp';
  throw new Error('Highlight asset is not an original PNG or WebP image.');
}
export async function verifyCrop(bytes: Uint8Array): Promise<void> {
  try {
    const image = await createImageBitmap(
      new Blob([new Uint8Array(bytes)], { type: cropType(bytes) }),
    );
    const valid = image.width > 0 && image.height > 0 && image.width * image.height <= 32_000_000;
    image.close();
    if (!valid) throw new Error('Invalid crop dimensions');
  } catch {
    throw new Error('Highlight crop cannot be decoded as a valid image.');
  }
}

function verifyAssetSet(data: BundleData): void {
  const expected = new Set(data.state.highlights.map((highlight) => highlight.assetId));
  const actual = Object.keys(data.assets);
  if (actual.length !== expected.size || actual.some((id) => !expected.has(id))) {
    throw new Error('Highlight metadata and binary assets do not match.');
  }
}

/** Pure serialization: never mutates working state or source/crop bytes. */
// Internal captures for legacy working storage only. Never download these bytes.
export function exportBundle(data: BundleData) {
  return serialize(data, false, false);
}
export function exportBook(data: BundleData, omit = false) {
  return serialize(data, true, omit);
}
async function serialize(data: BundleData, detached: boolean, omit: boolean): Promise<Uint8Array> {
  const state = detached ? portableState(data.state, omit) : BundleStateSchema.parse(data.state);
  if (
    (!detached || data.pdf.length > 0) &&
    (data.pdf.byteLength !== state.book.byteSize || (await sha256(data.pdf)) !== state.book.sha256)
  ) {
    throw new Error('Source PDF fingerprint does not match the book metadata.');
  }
  verifyAssetSet(data);
  const archive: Record<string, Uint8Array> = {
    [BUNDLE_FILES.pdf]: data.pdf,
    [BUNDLE_FILES.sourceMap]: json(state.sourceMap),
    [BUNDLE_FILES.chat]: strToU8(
      state.chat.map((message) => JSON.stringify(message)).join('\n') +
        (state.chat.length ? '\n' : ''),
    ),
    [BUNDLE_FILES.reviews]: json(state.reviews),
    [BUNDLE_FILES.preferences]: json(state.preferences),
    [BUNDLE_FILES.notes]: json(state.notes),
    [BUNDLE_FILES.highlights]: json(state.highlights),
    [BUNDLE_FILES.history]: json({
      reader: state.reader,
      history: state.history,
      ...(state.reading ? { reading: state.reading } : {}),
      ...(state.practice ? { practice: state.practice } : {}),
    }),
  };
  const assets: Manifest['assets'] = [];
  for (const id of Object.keys(data.assets).sort()) {
    const bytes = data.assets[id],
      mimeType = cropType(bytes);
    await verifyCrop(bytes);
    const path = `highlights/assets/${id}.${mimeType === 'image/png' ? 'png' : 'webp'}`;
    archive[path] = bytes;
    assets.push({
      id,
      path,
      mimeType,
      byteSize: bytes.byteLength,
      sha256: await sha256(bytes),
    });
  }
  const manifest = ManifestSchema.parse({
    format: 'autodidaction',
    schemaVersion: VERSION,
    createdAt: state.book.createdAt,
    updatedAt: state.book.updatedAt,
    book: state.book,
    files: BUNDLE_FILES,
    assets,
  });
  if (detached) {
    delete archive[BUNDLE_FILES.pdf];
    delete archive[BUNDLE_FILES.sourceMap];
    archive['manifest.json'] = json({
      ...manifest,
      format: 'autodidaction-history',
      files: portableFiles,
    });
  } else archive['manifest.json'] = json(manifest);
  for (const [path, bytes] of Object.entries(archive)) {
    if (
      (path.endsWith('.json') || path.endsWith('.jsonl')) &&
      bytes.byteLength > BUNDLE_LIMITS.jsonBytes
    ) {
      throw new Error(`JSON section is too large: ${path}`);
    }
  }
  const total = Object.values(archive).reduce((sum, bytes) => sum + bytes.byteLength, 0);
  if (total > BUNDLE_LIMITS.expandedBytes || Object.keys(archive).length > BUNDLE_LIMITS.entries) {
    throw new Error('Learning state exceeds the portable document size limit.');
  }
  // Fixed ZIP timestamp makes identical state byte-for-byte reproducible.
  const zipped = zipSync(archive, {
    level: 6,
    mtime: new Date('2026-01-01T00:00:00.000Z'),
  });
  if (zipped.byteLength > BUNDLE_LIMITS.archiveBytes)
    throw new Error('Portable document exceeds 256 MiB.');
  return zipped;
}

const portableFiles = Object.fromEntries(
  Object.entries(BUNDLE_FILES).filter(([k]) => k !== 'sourceMap' && k !== 'pdf'),
);
export function inspectArchive(bytes: Uint8Array): Record<string, Uint8Array> {
  if (!bytes.byteLength || bytes.byteLength > BUNDLE_LIMITS.archiveBytes)
    throw new Error('Invalid portable document size.');
  let total = 0;
  const seen = new Set<string>();
  try {
    return unzipSync(bytes, {
      filter(file) {
        if (seen.has(file.name)) throw new Error(`Duplicate archive entry: ${file.name}`);
        seen.add(file.name);
        if (seen.size > BUNDLE_LIMITS.entries) throw new Error('Too many archive entries.');
        if (
          !file.name ||
          file.name.startsWith('/') ||
          file.name.includes('\\') ||
          file.name.split('/').includes('..') ||
          file.name.includes('\0')
        )
          throw new Error('Unsafe archive path.');
        total += file.originalSize;
        if (
          !Number.isSafeInteger(file.originalSize) ||
          file.originalSize < 0 ||
          total > BUNDLE_LIMITS.expandedBytes
        ) {
          throw new Error('Expanded archive exceeds 512 MiB.');
        }
        return !file.name.endsWith('/');
      },
    });
  } catch (error) {
    throw new Error(
      `Invalid learning-state ZIP: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

/** Validate all sections and binaries before the caller may replace local state. */
export async function importBundle(bytes: Uint8Array): Promise<BundleData> {
  const archive = inspectArchive(bytes);
  const required = (path: string): Uint8Array => {
    if (!Object.hasOwn(archive, path)) throw new Error(`Missing bundle section: ${path}`);
    return archive[path];
  };
  const raw = parseJson(required('manifest.json'), 'manifest.json');
  const detached = (raw as { format?: string })?.format === 'autodidaction-history';
  if (
    detached &&
    JSON.stringify((raw as { files: unknown }).files) !== JSON.stringify(portableFiles)
  )
    throw Error('Invalid source-free manifest.');
  const manifest = ManifestSchema.parse(
    detached ? { ...(raw as object), format: 'autodidaction', files: BUNDLE_FILES } : raw,
  );
  if (bookIdFromHash(manifest.book.sha256) !== manifest.book.id)
    throw Error('Book identity does not match the PDF fingerprint.');
  if (manifest.schemaVersion !== VERSION)
    throw new Error(`Unsupported bundle schema version: ${manifest.schemaVersion}`);
  for (const [key, path] of Object.entries(BUNDLE_FILES)) {
    if (detached && !Object.hasOwn(portableFiles, key)) continue;
    if (manifest.files[key as keyof typeof BUNDLE_FILES] !== path)
      throw new Error(`Invalid section pointer: ${key}`);
    required(path);
  }
  const assetIds = new Set<string>(),
    assetPaths = new Set<string>();
  for (const asset of manifest.assets) {
    const expectedPath = `highlights/assets/${asset.id}.${asset.mimeType === 'image/png' ? 'png' : 'webp'}`;
    if (asset.path !== expectedPath || assetIds.has(asset.id) || assetPaths.has(asset.path)) {
      throw new Error('Invalid or duplicate highlight asset pointer.');
    }
    assetIds.add(asset.id);
    assetPaths.add(asset.path);
    required(asset.path);
  }
  const allowedPaths = new Set<string>([
    'manifest.json',
    ...Object.values(detached ? portableFiles : BUNDLE_FILES),
    ...assetPaths,
  ]);
  if (Object.keys(archive).some((path) => !allowedPaths.has(path)))
    throw new Error('Unexpected bundle section.');
  const readJson = (key: keyof typeof BUNDLE_FILES): unknown =>
    parseJson(required(BUNDLE_FILES[key]), BUNDLE_FILES[key]);
  const chatBytes = required(BUNDLE_FILES.chat);
  if (chatBytes.byteLength > BUNDLE_LIMITS.jsonBytes) throw new Error('Chat archive is too large.');
  const chatText = strFromU8(chatBytes);
  const chatLines = chatText === '' ? [] : chatText.replace(/\r?\n$/, '').split(/\r?\n/);
  const chat = chatLines.map((line, index) => {
    try {
      return ChatMessageSchema.parse(JSON.parse(line));
    } catch {
      throw new Error(`Invalid chat JSONL record at line ${index + 1}.`);
    }
  });
  const metadata = z
    .object({
      reader: ReaderStateSchema,
      history: z.array(HistoryEntrySchema),
      practice: PracticeSchema.optional(),
      reading: ReadingSchema.optional(),
    })
    .parse(readJson('history'));
  const state = BundleStateSchema.parse({
    schemaVersion: VERSION,
    book: manifest.book,
    reader: metadata.reader,
    history: metadata.history,
    ...(metadata.reading ? { reading: metadata.reading } : {}),
    ...(metadata.practice ? { practice: metadata.practice } : {}),
    sourceMap: detached
      ? createEmptyState(manifest.book).sourceMap
      : SourceMapSchema.parse(readJson('sourceMap')),
    chat,
    preferences: z.array(LearnerPreferenceSchema).parse(readJson('preferences')),
    notes: z.array(LearningNoteSchema).parse(readJson('notes')),
    reviews: z.array(ReviewItemSchema).parse(readJson('reviews')),
    highlights: z.array(HighlightSchema).parse(readJson('highlights')),
  });
  const pdf = detached ? new Uint8Array() : required(BUNDLE_FILES.pdf);
  if (detached) {
    if (state.reading?.active.pages.length) throw Error('Prepared pages are not portable.');
    if (state.reading)
      for (const b of [
        state.reading.active.boundary,
        state.reading.lastLeft,
        state.reading.lastFinished,
      ])
        if (b && b.id !== (await boundaryIdentity(state.book.sha256, b)))
          throw Error('Invalid section identity.');
  } else {
    if (strFromU8(pdf.slice(0, 5)) !== '%PDF-') throw new Error('Embedded source is not a PDF.');
    const reader = await PdfReader.open(pdf, state.book.fileName);
    try {
      if (state.reading) {
        const { active, lastFinished, lastLeft } = state.reading;
        for (const b of [active.boundary, lastFinished, lastLeft]) {
          if (b && b.id !== (await boundaryIdentity(reader.book.sha256, b)))
            throw Error('Invalid section identity.');
        }
        for (const p of active.pages) {
          if (p.method === 'embedded' && (await reader.getText(p.page)).slice(0, 18000) !== p.text)
            throw Error('Prepared text does not match the referenced source page.');
        }
      }
      if (reader.book.pageCount !== state.book.pageCount)
        throw new Error('Embedded PDF page count does not match.');
      if (pdf.byteLength !== state.book.byteSize || reader.book.sha256 !== state.book.sha256) {
        throw new Error('Embedded PDF fingerprint does not match.');
      }
      if (reader.book.id !== state.book.id)
        throw new Error('Book identity does not match the embedded PDF fingerprint.');
    } finally {
      await reader.destroy();
    }
  }
  const assets: Record<string, Uint8Array> = {};
  for (const asset of manifest.assets) {
    const crop = required(asset.path);
    if (crop.byteLength !== asset.byteSize || (await sha256(crop)) !== asset.sha256) {
      throw new Error(`Highlight crop fingerprint does not match: ${asset.id}`);
    }
    if (cropType(crop) !== asset.mimeType) throw new Error('Highlight crop type does not match.');
    await verifyCrop(crop);
    assets[asset.id] = new Uint8Array(crop);
  }
  const data = { state, pdf: new Uint8Array(pdf), assets, ...(detached ? { detached: true } : {}) };
  verifyAssetSet(data);
  return data;
}
