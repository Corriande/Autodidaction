import { afterEach, expect, it, vi } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { PdfReader } from '../src/reader/PdfReader';
import { articleAddress, captureText, fetchArticle, sentences } from '../src/subjects/article';
import { validAnchor } from '../src/subjects/model';

const url = 'https://reader.example.test/passages/a';
const a = [
  'Quiero hablar con mi vecina.',
  'Cuando era niño, jugaba en el parque.',
  'Encontré una brújula en el cajón.',
];
const b1 = 'De pequeños, hablábamos todos los días.';
const b4 = 'Me di cuenta de que faltaba algo.';

afterEach(() => {
  vi.unstubAllGlobals();
});

it('retains the exact captured string and UTF-16 locations across combining accents and Japanese', async () => {
  const examples = [
    '¡Hola 🌸!',
    'Hablo, habló, hablo\u0301.',
    '毎日りんごを食べる。',
    '毎日りんごをたべる。',
    '昨日りんごを食べました。',
    '今日は何曜日ですか。',
  ];
  const text =
    ' \t' + examples[0] + '  ' + examples[1] + '\r\n\r\n' + examples.slice(2).join('') + '\n';
  const source = await captureText('  Viajes ', text, url, ' Ana ');
  expect(source).toMatchObject({ text, url, title: 'Viajes', author: 'Ana' });
  const spans = sentences(text);
  expect(spans.map((s) => s.quote)).toEqual(examples);
  for (const span of spans) {
    expect(text.slice(span.start, span.end)).toBe(span.quote);
    expect(span.start).toBe(text.indexOf(span.quote));
    expect(validAnchor(source, { ...span, source: source.id, version: source.version })).toBe(true);
  }
});

it('assigns disjoint coordinates to repeated B1 in LF-18 and refuses changed sources', async () => {
  const text = [b1, b4, b1].join('\n\n');
  const source = await captureText('Repetición', text, url);
  const again = await captureText('Repetición', text, url);
  const changed = await captureText('Repetición', b1, url);
  const spans = sentences(text);
  expect(spans.map((s) => s.quote)).toEqual([b1, b4, b1]);
  const anchor = { source: source.id, version: source.version, ...spans[2] };
  expect(anchor.start).toBe(text.lastIndexOf(b1));
  expect(validAnchor(source, anchor)).toBe(true);
  expect(again.version).toEqual(source.version);
  expect(validAnchor(again, anchor)).toBe(false);
  expect(changed.version).not.toEqual(source.version);
  expect(validAnchor({ ...changed, id: source.id }, anchor)).toBe(false);
});

it('bounds long anchors without splitting a surrogate pair', () => {
  const text = 'a'.repeat(11999) + '🌿' + 'b'.repeat(12000);
  const spans = sentences(text);
  expect(spans[0].end).toBe(11999);
  expect(spans.every((span) => span.quote.length <= 12000)).toBe(true);
  expect(spans.map((s) => s.quote).join('')).toBe(text);
});

it('compares the same Article A fixture through paste and existing PDF extraction', async () => {
  const doc = await PDFDocument.create();
  const page = doc.addPage();
  a.forEach((sentence, index) => page.drawText(sentence, { x: 22, y: 750 - 40 * index, size: 15 }));
  const reader = await PdfReader.open(await doc.save(), 'article.pdf');
  try {
    const pasted = await captureText('', a.join('\n\n'));
    expect(pasted.title).toBe('Pasted passage');
    const pdfText = await reader.getText(1);
    expect(sentences(pdfText).map((s) => s.quote)).toEqual(
      sentences(pasted.text!).map((s) => s.quote),
    );
  } finally {
    await reader.destroy();
  }
});

it('rejects unsafe addresses before retrieval and oversized or empty captures', async () => {
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  for (const input of [
    'javascript:alert(1)',
    'data:text/html,hi',
    'file:///secret',
    'http://example.test',
    'https://localhost',
    'https://localhost.local',
    'https://[::1]',
    'https://127.1',
    'https://2130706433',
    'https://user:password@reader.example.test',
    'https://example.test:8192',
    url + '?token=123',
    url + '#token',
  ]) {
    await expect(fetchArticle(input, new AbortController().signal)).rejects.toThrow('HTTPS');
  }
  expect(fetch).not.toHaveBeenCalled();
  expect(articleAddress(url)).toBe(url);
  await expect(captureText('', '   ')).rejects.toThrow('passage');
  await expect(captureText('', 'a'.repeat(1_000_001))).rejects.toThrow('passage');
});

it('uses a bounded anonymous browser request and rejects access, size, encoding and type failures', async () => {
  const html = { 'content-type': 'text/html' };
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  const { signal } = new AbortController();
  for (const result of [
    new Response('private', { status: 403, headers: html }),
    new Response('binary', { headers: { 'content-type': 'application/pdf' } }),
    new Response('a'.repeat(2_000_001), { headers: html }),
    new Response(new Uint8Array([255]), { headers: html }),
  ]) {
    fetch.mockResolvedValueOnce(result);
    await expect(fetchArticle(url, signal)).rejects.toThrow();
  }
  expect(fetch).toHaveBeenCalledWith(url, {
    mode: 'cors',
    credentials: 'omit',
    redirect: 'error',
    cache: 'no-store',
    referrerPolicy: 'no-referrer',
    signal,
  });
});
