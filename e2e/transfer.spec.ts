import { expect, test, type Page } from '@playwright/test';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { PDFDocument } from 'pdf-lib';
import { unzipSync, zipSync, strFromU8 } from 'fflate';
import type { Subject } from '../src/subjects/model';

const legacy = 'phase2_harness/harness/fixtures/legacy.autodidaction';
const algebra = 'Linear independence';
const privateNote = 'OTHER_SUBJECT_02487';
const original = 'I cannot begin a proof. OLD_0457';
const correction = 'I need help comparing coefficients in a proof. CURRENT_9328';
const question = 'Prove that 1 and x are independent polynomials.';
const secret = 'ANSWER_KEY_456';
const response = 'Consider a relation between the two polynomials.';
const reason = 'Try setting up the same proof in another book.';
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true }).first();
const click = (p: Page, name: string) => button(p, name).click();
const readJSON = (data: Uint8Array) => JSON.parse(strFromU8(data));
const digest = (data: Uint8Array) => createHash('sha256').update(data).digest('hex');
async function download(p: Page, label: string) {
  const result = p.waitForEvent('download');
  await click(p, label);
  return readFile(await (await result).path());
}
async function newSubject(p: Page, name: string) {
  await p.getByLabel('New subject name').fill(name);
  await click(p, 'Create subject');
  await expect(p.locator('.gg-top b')).toHaveText(name);
}
async function note(p: Page, text: string, concept?: string) {
  await click(p, 'Notes');
  await p.getByLabel('Observation', { exact: true }).fill(text);
  if (concept) await p.getByLabel('Related concept').selectOption({ label: concept });
  await click(p, 'Preview note');
  await click(p, 'Approve note');
  await expect(p.locator('.gg-library strong').filter({ hasText: text })).toBeVisible();
}
async function createSecondBook(p: Page) {
  const doc = await PDFDocument.create();
  doc.setTitle('Polynomial spaces');
  for (let i = 1; i <= 6; i++) {
    const page = doc.addPage();
    page.drawText(i === 6 ? 'Exercise 2. ' + question : 'Chapter ' + i, {
      x: 32,
      y: 740,
      size: 14,
    });
    if (i === 6) page.drawText('Solution 2. ' + secret, { x: 32, y: 690, size: 14 });
  }
  const proof = Buffer.from(await doc.save());
  await p.goto('/#reader');
  await p.getByTestId('pdf-input').setInputFiles({
    name: 'proof.pdf',
    mimeType: 'application/pdf',
    buffer: proof,
  });
  await p.getByLabel('Page number').fill('6');
  await expect(p.locator('.textLayer')).toContainText(question);
  for (const [prompt, expected] of [
    ['Save exercise 2 on page 6', 'Saved for practice'],
    ['Link solution for exercise 2 on page 6', 'Linked the textbook solution'],
  ]) {
    await p.getByLabel('Ask about the textbook').fill(prompt);
    await click(p, 'Send question');
    await expect(p.locator('.chat-message').last()).toContainText(expected);
  }
  return { proof, b: await download(p, 'Save Learning State') };
}

test('AC-04 restores both books and approved evidence offline, isolates requests and rejects damaged files atomically', async ({
  page: p,
  browser,
  baseURL,
}) => {
  test.setTimeout(90000);
  const originalBook = await readFile(legacy);
  const a = unzipSync(originalBook);
  const donor = await browser.newPage({ baseURL });
  const { b, proof } = await createSecondBook(donor).finally(() => donor.close());
  const calls: string[] = [];
  await p.route('**/api/provider/respond', (route) => {
    calls.push(route.request().postData() ?? '');
    return route.fulfill({ json: { message: 'Start with a relation.', proposals: [] } });
  });
  await p.goto('/#reader');
  await p.getByTestId('bundle-input').setInputFiles(legacy);
  await expect(p.getByLabel('Page number')).toHaveValue('6');
  await expect(p.getByLabel('Zoom', { exact: true })).toHaveText('125%');
  await expect(p.locator('.chat-message')).toHaveCount(
    strFromU8(a['learning/chat.jsonl']).trim().split('\n').length,
  );
  await click(p, 'Subjects');
  await newSubject(p, 'Separate subject');
  await note(p, privateNote);
  await newSubject(p, 'Proofs');
  await click(p, 'Add open textbook');
  await expect(p.locator('.gg-reader .textLayer')).toContainText('linearly independent');
  await click(p, 'Concepts');
  await p.getByLabel('Concept name', { exact: true }).fill(algebra);
  await p.getByLabel('Include current passage').check();
  await click(p, 'Create concept');
  await expect(p.getByText('Current passage linked')).toBeVisible();
  await note(p, original, algebra);
  await p.getByText('Correct or withdraw', { exact: true }).click();
  await p.getByLabel('Correction', { exact: true }).fill(correction);
  await click(p, 'Save correction');
  await expect(p.locator('.gg-library strong')).toHaveText(correction);
  await click(p, 'Sources');
  await p.getByLabel('Add PDF or learning file').setInputFiles({
    name: 'proof.autodidaction',
    mimeType: 'application/octet-stream',
    buffer: b,
  });
  await p
    .getByLabel('Reconnect original')
    .setInputFiles({ name: 'moved.pdf', mimeType: 'application/pdf', buffer: proof });
  await expect(p.locator('.gg-reader .textLayer')).toContainText(question);
  await click(p, 'Concepts');
  await click(p, 'Link current passage');
  await expect(p.getByText('Current passage linked')).toBeVisible();
  await click(p, 'Review');
  await p.getByLabel('Review concept').selectOption({ label: algebra });
  await p.getByLabel('Review reason').fill(reason);
  await click(p, 'Add review');
  await click(p, 'Start review');
  await p.getByLabel('Your response').fill(response);
  await p.getByLabel('Self-assessment').selectOption({ label: 'Needs work' });
  await p.getByLabel('I used assistance').check();
  await click(p, 'Submit attempt');
  await expect(p.getByText('Evidence · 1 attempt', { exact: true })).toBeVisible();
  await click(p, 'Sources');
  const standalone = await download(p, 'Export textbook');
  const single = unzipSync(standalone);
  expect(Object.keys(single).sort()).toEqual(
    Object.keys(a)
      .filter((k) => !k.startsWith('source/'))
      .sort(),
  );
  for (const key of Object.keys(a).filter(
    (k) => !k.startsWith('source/') && k !== 'manifest.json' && k !== 'metadata/history.json',
  ))
    expect(digest(single[key]), key).toBe(digest(a[key]));
  expect(readJSON(single['metadata/history.json']).reader.pageNumber).toBe(6);
  expect(readJSON(single['learning/reviews.json'])[0].reason).toContain('vector redundancy');
  expect(standalone.toString()).not.toContain(correction);
  const pack = await download(p, 'Export subject');
  const entries = unzipSync(pack);
  const parsed = readJSON(entries['subject.json']);
  expect(parsed).toMatchObject({ format: 'autodidaction-subject', version: 2 });
  const s = parsed.subject as Subject;
  expect(s.sources).toHaveLength(2);
  expect(s.concepts[0].anchors.map((t) => [t.source, t.page])).toEqual(
    s.sources.map((t) => [t.id, 6]),
  );
  expect(s.notes[0]).toMatchObject({
    text: original,
    corrections: [correction],
    anchor: s.concepts[0].anchors[0],
    concept: s.concepts[0].id,
  });
  expect(s.reviews[0]).toMatchObject({ concept: s.concepts[0].id, reason });
  expect(s.attempts).toMatchObject([
    { concept: s.concepts[0].id, assisted: true, answer: response, outcome: 'Needs work' },
  ]);
  const paths = s.sources.map((t) => 'books/' + t.id + '.autodidaction');
  expect(Object.keys(entries).sort()).toEqual(['subject.json', ...paths].sort());
  expect(pack.toString()).not.toContain(privateNote);
  expect(strFromU8(entries['subject.json'])).not.toContain(secret);
  for (const [i, path] of paths.entries())
    expect(digest(entries[path])).toBe(parsed.digests[s.sources[i].id]);
  const first = unzipSync(entries[paths[0]]);
  expect(first['source/textbook.pdf']).toBeUndefined();
  for (const key of Object.keys(a).filter(
    (k) => !k.startsWith('source/') && k !== 'manifest.json' && k !== 'metadata/history.json',
  ))
    expect(digest(first[key]), key).toBe(digest(a[key]));
  const second = unzipSync(entries[paths[1]]);
  const [exercise] = readJSON(second['metadata/history.json']).practice;
  expect(exercise).toMatchObject({
    question,
    page: 6,
    solution: { text: secret, page: 6 },
    attempts: [],
  });
  expect(exercise.completedAt).toBeUndefined();
  const file = { name: 'proofs.subject', mimeType: 'application/octet-stream', buffer: pack };
  const clean = await browser.newPage({ baseURL });
  try {
    await clean.route('**/api/provider/respond', (r) => {
      calls.push('unexpected restore request');
      return r.abort();
    });
    await clean.goto('/#reader');
    await click(clean, 'Subjects');
    await clean.getByLabel('Import subject').setInputFiles(file);
    await expect(clean.locator('.gg-top b')).toHaveText('Proofs');
    await click(clean, 'Concepts');
    for (const [index, t] of s.sources.entries()) {
      await click(clean, t.title + ' · p. 6');
      await clean
        .getByLabel('Reconnect original')
        .setInputFiles({
          name: 'moved.pdf',
          mimeType: 'application/pdf',
          buffer: index ? proof : Buffer.from(a['source/textbook.pdf']),
        });
      await expect(clean.locator('.gg-reader .textLayer')).toContainText(
        index ? question : 'linearly independent',
      );
    }
    await click(clean, 'Notes');
    await expect(clean.locator('.gg-library strong')).toHaveText(correction);
    await clean.getByText('Origin and history', { exact: true }).click();
    await expect(clean.getByText('Original · ' + original, { exact: true })).toBeVisible();
    await click(clean, 'Review');
    await expect(clean.locator('.gg-library')).toContainText(reason);
    await clean.getByText('Evidence · 1 attempt', { exact: true }).click();
    await expect(clean.getByText(response, { exact: false }).first()).toBeVisible();
    await clean.getByLabel('Import subject').setInputFiles(file);
    await expect(button(clean, 'Export subject')).toBeVisible();
    const restored = unzipSync(await download(clean, 'Export subject'));
    expect(readJSON(restored['subject.json'])).toEqual(parsed);
    for (const path of paths) expect(digest(restored[path])).toBe(digest(entries[path]));
    await click(clean, 'Withhold');
    await expect(button(clean, 'Allow')).toBeVisible();
    await click(clean, 'Concepts');
    await expect(clean.getByText('Source unavailable', { exact: true })).toBeVisible();
    await expect(button(clean, s.sources[0].title + ' · p. 6')).toHaveCount(0);
    await click(clean, s.sources[1].title + ' · p. 6');
    await expect(clean.locator('.gg-reader .textLayer')).toContainText(question);
  } finally {
    await clean.close();
  }
  const bookOnly = await browser.newPage({ baseURL });
  try {
    await bookOnly.goto('/#reader');
    await bookOnly.getByTestId('bundle-input').setInputFiles({
      name: 'book.autodidaction',
      mimeType: 'application/octet-stream',
      buffer: standalone,
    });
    await bookOnly
      .getByLabel('Reconnect PDF', { exact: true })
      .setInputFiles({
        name: 'moved.pdf',
        mimeType: 'application/pdf',
        buffer: Buffer.from(a['source/textbook.pdf']),
      });
    await expect(bookOnly.getByLabel('Page number')).toHaveValue('6');
    await expect(bookOnly.locator('.textLayer')).toContainText('linearly independent');
    await expect(bookOnly.locator('.chat-message')).toHaveCount(12);
  } finally {
    await bookOnly.close();
  }
  expect(calls).toEqual([]);
  await click(p, 'Models');
  await p.getByText('Choose tutor connection').click();
  await p.getByLabel('AI provider').selectOption('compatible');
  await p.getByLabel('Base URL', { exact: true }).fill('http://127.0.0.1:1234/v1');
  await p.getByLabel('Model', { exact: true }).fill('fixture');
  await click(p, 'Use Provider');
  await expect(button(p, 'Use Provider')).toHaveCount(0);
  await p.getByLabel('Subject question').fill('Help me get started with this proof.');
  await click(p, 'Ask subject tutor');
  await expect(p.locator('.gg-chat')).toContainText('Start with a relation.');
  expect(calls).toHaveLength(1);
  expect(calls[0]).toContain(correction);
  expect(calls[0]).toContain(question);
  for (const excluded of [secret, original, privateNote, response])
    expect(calls[0]).not.toContain(excluded);
  await click(p, 'Sources');
  entries[paths[1]][0] ^= 1;
  await p
    .getByLabel('Import subject')
    .setInputFiles({ ...file, buffer: Buffer.from(zipSync(entries, { level: 0 })) });
  await expect(p.getByRole('alert')).toContainText('Invalid or missing PDF capture');
  await p.reload();
  await p
    .getByLabel('Reconnect original')
    .setInputFiles({ name: 'moved.pdf', mimeType: 'application/pdf', buffer: proof });
  await expect(p.locator('.gg-reader .textLayer')).toContainText(question);
  await expect(p.locator('.gg-reader input[type=number]')).toHaveValue('6');
  expect(digest(await download(p, 'Export subject'))).toBe(digest(pack));
  await p.getByLabel('Study subject').selectOption({ label: 'Separate subject' });
  await click(p, 'Notes');
  await expect(p.locator('.gg-library strong')).toHaveText(privateNote);
  expect(digest(await readFile(legacy))).toBe(digest(originalBook));
});
