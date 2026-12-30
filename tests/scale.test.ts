import { afterEach, it, expect, vi } from 'vitest';
import { deleteDB } from 'idb';
import { PDFDocument } from 'pdf-lib';
import { exportBundle } from '../src/bundle/bundle';
import { createEmptyState, newId } from '../src/domain';
import { bookIdFromHash, sha256 } from '../src/reader/hash';
import { captureText } from '../src/subjects/article';
import { nameConcept, approveNote, previewNote, updateNote } from '../src/subjects/concepts';
import { newSubject, type Subject, type Source } from '../src/subjects/model';
import { approveBatch, batch, findings } from '../src/subjects/preparation';
import { saveCard } from '../src/subjects/cards';
import { recordResult } from '../src/subjects/evidence';
import { saveSubject, exportSubject, importSubject } from '../src/subjects/store';
import { FIXED_TIME as at } from './sampleBundle';

const clean = () => deleteDB('autodidaction-subjects');
afterEach(async () => {
  vi.restoreAllMocks();
  await clean();
});

async function pdf(size: number) {
  const doc = await PDFDocument.create();
  doc.addPage().drawText('Study vocabulary in context.');
  if (size) {
    let state = 123456;
    const bytes = new Uint8Array(size);
    for (let i = 0; i < size; i++) {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      bytes[i] = state >>> 24;
    }
    await doc.attach(bytes, 'fixture.bin', { mimeType: 'application/octet-stream' });
  }
  const pdf = await doc.save(),
    hash = await sha256(pdf);
  const book = {
    id: bookIdFromHash(hash),
    sha256: hash,
    title: 'Example',
    fileName: 'example.pdf',
    byteSize: pdf.length,
    pageCount: 1,
    createdAt: at,
    updatedAt: at,
  };
  const source: Source = {
    id: newId(),
    title: book.title,
    pages: 1,
    version: hash,
    enabled: true,
    kind: 'pdf',
  };
  return {
    bytes: await exportBundle({ state: createEmptyState(book, at), pdf, assets: {} }),
    source,
    size: pdf.length,
  };
}

const text = 'Hablamos por teléfono. ' + 'A. '.repeat(3000);
async function measure(dimension: string) {
  await clean();
  const s = newSubject('Spanish');
  const book = await pdf(dimension === 'pdf' ? 2 * 1024 * 1024 : 0);
  const t = await captureText('Language', text);
  s.sources.push(book.source, t);
  const location = { source: t.id, version: t.version };
  const c = nameConcept(s, 'Speech', []);
  c.anchors = [
    { source: book.source.id, version: book.source.version, page: 1 },
    { ...location, start: 0, end: 8, quote: 'Hablamos' },
  ];
  const card = saveCard(s, {
    id: newId(),
    revision: 1,
    front: { text: 'hablar', alternatives: [] },
    back: { text: 'to speak', alternatives: [] },
    forms: [],
    concepts: [c.id],
    decks: [],
  });
  for (let i = 0; i < 3000; i++) {
    if (dimension === 'vocabulary') {
      const word = 'extra' + i;
      s.lexicon.push({
        language: 'es',
        kind: 'lemma',
        concept: nameConcept(s, word, []).id,
        lemma: word,
        forms: [],
        familiar: false,
      });
    }
    if (dimension === 'occurrences') {
      const start = text.indexOf('A.') + 3 * i,
        end = start + 1;
      s.occurrences.push({
        anchor: { ...location, start, end, quote: 'A' },
        language: 'es',
        concepts: [],
        forms: [],
        corrections: [],
        proposals: [{ start, end, surface: 'A', lemma: 'a', grammar: [], alternatives: [] }],
      });
    }
    if (dimension === 'attempts')
      s.attempts.push({
        id: newId(),
        at,
        skill: 'Application',
        answer: 'Prior practice',
        assisted: false,
        outcome: 'Completed',
      });
  }
  let stored = await saveSubject(s, 0, { [book.source.id]: book.bytes });
  const times: Record<string, number> = {};
  const timed = async <T>(name: string, fn: () => Promise<T>) => {
    const begin = performance.now();
    const value = await fn();
    times[name] = Number((performance.now() - begin).toFixed(1));
    return value;
  };
  const put = vi.spyOn(IDBObjectStore.prototype, 'put');
  const edit = async (name: string, change: (s: Subject) => void) => {
    stored = await timed(name, async () => {
      const next = structuredClone(stored);
      change(next);
      return saveSubject(next, stored.rev);
    });
  };
  await edit('note', (d) =>
    approveNote(
      d,
      previewNote(d, {
        text: 'First wording',
        kind: 'learner',
        concept: c.id,
        anchor: c.anchors[0],
        createdAt: at,
      }),
    ),
  );
  await edit('batch', (d) => {
    const choices = findings(
      d,
      t,
      text,
      1,
      'es',
      [
        { start: 0, end: 8, surface: 'Hablamos', lemma: 'hablar', grammar: [], alternatives: [] },
        {
          start: 13,
          end: 21,
          surface: 'teléfono',
          lemma: 'teléfono',
          grammar: [],
          alternatives: [],
        },
      ],
      at,
    );
    expect(choices).toHaveLength(2);
    approveBatch(
      d,
      batch(
        d,
        'es',
        choices.map((hit) => ({ hit, mode: 'study', edited: hit.item, links: [], comment: '' })),
      ),
    );
  });
  await edit('attempt', (d) =>
    recordResult(d, {
      id: newId(),
      session: newId(),
      mode: 'typed',
      side: 'back',
      card,
      at,
      errors: 0,
      outcome: 'correct',
      assisted: false,
    }),
  );
  await edit('correction', (d) => updateNote(d, d.notes[0].id, { correction: 'Narrower wording' }));
  const stores = put.mock.contexts.map((o) => (o as IDBObjectStore).name);
  expect(stores).toEqual(['subjects', 'subjects', 'subjects', 'subjects']);
  put.mockRestore();
  const archive = await timed('export', () => exportSubject(stored));
  await clean();
  const reopened = await timed('restore', () => importSubject(archive));
  const json = JSON.stringify(stored);
  expect(reopened).toEqual({
    ...stored,
    sources: stored.sources.map(({ text, ...s }) => ({
      ...s,
      detached: true,
      ...(text ? { units: text.length } : {}),
    })),
  });
  return {
    dimension,
    pdf: book.size,
    metadata: Buffer.byteLength(json),
    archive: archive.byteLength,
    ...times,
  };
}

it('RM23 holds six operations constant while increasing independent dimensions', async () => {
  const results = [];
  for (const name of ['control', 'pdf', 'vocabulary', 'occurrences', 'attempts'])
    results.push(await measure(name));
  console.table(results);
}, 30_000);
