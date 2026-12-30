import { reconnect } from './reconnect';
import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { unzipSync, strFromU8 } from 'fflate';
import type { Region } from '../src/domain';

const fixture = path.resolve('phase2_harness/harness/fixtures/basic-book/fixture.pdf');
const sourceMap = path.resolve(
  'phase2_harness/harness/fixtures/basic-book/expected-source-map.json',
);
const region = JSON.parse(
  readFileSync('phase2_harness/harness/fixtures/basic-book/highlight-regions.json', 'utf8'),
).visualHighlight.region as Region;
const editedBody =
  'Linear independence means that the zero vector can be produced only by choosing zero for every coefficient. A nonzero solution reveals a redundant direction, so I should check whether each arrow adds something new.';
async function stored(page: Page) {
  return page.evaluate(async () => {
    const moduleUrl = '/src/persistence/WorkingRepository.ts';
    const { WorkingRepository } = (await import(
      moduleUrl
    )) as typeof import('../src/persistence/WorkingRepository');
    const repository = new WorkingRepository();
    return { state: (await repository.load())?.state, counts: await repository.counts() };
  });
}
async function request(page: Page) {
  return page.evaluate(async () => {
    const moduleUrl = '/src/tutor/runtime.ts';
    const { tutorRuntime } = (await import(moduleUrl)) as typeof import('../src/tutor/runtime');
    return tutorRuntime.lastRequest;
  });
}
async function openBook(page: Page) {
  await page.goto('/#reader');
  await page.getByTestId('pdf-input').setInputFiles(fixture);
  await page.getByTestId('source-map-input').setInputFiles(sourceMap);
  await page.getByLabel('Page number').fill('6');
  await expect(page.locator('.textLayer')).toContainText('linearly independent');
  await expect(page.getByTestId('pdf-page')).toHaveAttribute('data-ready', 'true');
}
async function drawCanonical(page: Page) {
  await page.getByRole('button', { name: 'Draw highlight', exact: true }).click();
  const bounds = (await page.locator('.highlight-interaction').boundingBox())!;
  await page.mouse.move(bounds.x + region.x * bounds.width, bounds.y + region.y * bounds.height);
  await page.mouse.down();
  await page.mouse.move(
    bounds.x + (region.x + region.width) * bounds.width,
    bounds.y + (region.y + region.height) * bounds.height,
    { steps: 8 },
  );
  await page.mouse.up();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Save highlight', exact: true })
    .click();
  await expect.poll(async () => (await stored(page)).state!.highlights.length).toBe(1);
  return (await stored(page)).state!.highlights[0];
}
async function ask(page: Page, message: string) {
  const count = (await stored(page)).state!.chat.length;
  await page.getByLabel('Ask about the textbook').fill(message);
  await page.getByRole('button', { name: 'Send question', exact: true }).click();
  await expect.poll(async () => (await stored(page)).state!.chat.length).toBe(count + 2);
}

test('M9 editable AI drafts, provenance, manual fallback and clean restoration preserve deliberate learning notes', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openBook(page);
  const highlight = await drawCanonical(page);
  await ask(page, 'Help me understand this page.');
  await ask(page, 'Why does that condition matter?');
  expect((await stored(page)).state!.notes).toEqual([]);
  await page.getByRole('button', { name: 'Notes', exact: true }).click();
  await page.getByRole('button', { name: 'Draft learning note', exact: true }).click();
  await expect(page.getByLabel('Learning note', { exact: true })).toHaveValue(
    /Linear independence means/,
  );
  expect((await stored(page)).state!.notes).toEqual([]);
  expect((await request(page))?.purpose).toBe('note');
  await page.getByLabel('Note title', { exact: true }).fill('Why zero coefficients matter');
  await page.getByLabel('Learning note', { exact: true }).fill(editedBody);
  await page.getByRole('button', { name: 'Save learning note', exact: true }).click();
  await expect(page.locator('.learning-note-card')).toHaveCount(1);
  const saved = (await stored(page)).state!.notes[0];
  const card = page.locator(`.learning-note-card[data-note-id="${saved.id}"]`);
  await expect(card.locator('.note-body')).toHaveText(editedBody);
  expect(saved.body).toBe(editedBody);
  expect(saved.sourcePages).toEqual([6]);
  expect(saved.highlightIds).toEqual([highlight.id]);
  expect(saved.chatMessageIds!.length).toBeGreaterThanOrEqual(4);
  const archive = (await stored(page)).state!.chat;
  expect(saved.chatMessageIds!.every((id) => archive.some((message) => message.id === id))).toBe(
    true,
  );
  await page.getByLabel('Page number').fill('4');
  await card.getByRole('button', { name: 'Note source page 6', exact: true }).click();
  await expect(page.getByLabel('Page number')).toHaveValue('6');
  await card.getByRole('button', { name: 'View note highlight', exact: true }).first().click();
  await expect(page.locator(`.highlight-card[data-highlight-id="${highlight.id}"]`)).toBeVisible();
  await page.getByRole('button', { name: 'Notes', exact: true }).click();
  await card.getByRole('button', { name: 'View note conversation', exact: true }).first().click();
  await expect(
    page.locator(`.chat-message[data-message-id="${saved.chatMessageIds![0]}"]`),
  ).toHaveAttribute('data-focused', 'true');
  await card.getByRole('button', { name: 'Discuss note', exact: true }).click();
  await expect
    .poll(async () =>
      (await request(page))?.learnerContext.notes.some((note) => note.id === saved.id),
    )
    .toBe(true);
  expect((await request(page))!.learnerContext.notes.find((note) => note.id === saved.id)).toEqual(
    saved,
  );

  await page.evaluate(async () => {
    const moduleUrl = '/src/tutor/runtime.ts';
    const { tutorRuntime } = (await import(moduleUrl)) as typeof import('../src/tutor/runtime');
    tutorRuntime.mock.failNextRequest();
  });
  await page.getByRole('button', { name: 'Draft learning note', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Intentional mock provider failure');
  expect((await stored(page)).state!.notes).toEqual([saved]);
  await expect(page.getByRole('button', { name: 'Manual note', exact: true })).toHaveCount(0);
  await ask(
    page,
    'Save a note [My own reminder]: Sketch the directions before manipulating symbols.',
  );
  await expect(page.locator('.learning-note-card').getByText('My own reminder')).toBeVisible();
  await expect(page.locator('.learning-note-card')).toHaveCount(2);
  const manual = (await stored(page)).state!.notes.find((note) => note.id !== saved.id)!;
  const manualCard = page.locator(`.learning-note-card[data-note-id="${manual.id}"]`);
  await manualCard.getByRole('button', { name: 'Edit note', exact: true }).click();
  await page
    .getByLabel('Learning note', { exact: true })
    .fill('Choose directions first, then test the coefficients.');
  await page.getByRole('button', { name: 'Save learning note', exact: true }).click();
  await expect(manualCard.locator('.note-body')).toHaveText(
    'Choose directions first, then test the coefficients.',
  );
  const manualEdited = (await stored(page)).state!.notes.find((note) => note.id === manual.id)!;
  expect(manualEdited.createdAt).toBe(manual.createdAt);
  expect(manualEdited.id).toBe(manual.id);
  await manualCard.getByRole('button', { name: 'Delete note', exact: true }).click();
  await expect(page.locator('.learning-note-card')).toHaveCount(1);
  await page.getByRole('button', { name: 'Draft learning note', exact: true }).click();
  await page
    .getByLabel('Learning note', { exact: true })
    .fill('An abandoned draft must not become memory.');
  await page.getByRole('button', { name: 'Cancel draft', exact: true }).click();
  expect((await stored(page)).state!.notes).toEqual([saved]);
  await page.reload();
  await page.getByRole('button', { name: 'Notes', exact: true }).click();
  await expect(card.locator('.note-body')).toHaveText(editedBody);
  expect((await stored(page)).state!.notes).toEqual([saved]);
  await card.scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'artifacts/m9-notes-desktop.png' });

  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save Learning State', exact: true }).click();
  const download = await pending;
  const bundlePath = testInfo.outputPath('notes.autodidaction');
  await download.saveAs(bundlePath);
  const files = unzipSync(await readFile(bundlePath));
  expect(JSON.parse(strFromU8(files['learning/notes.json']))).toEqual([saved]);
  page.on('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Clear working state' }).click();
  // Observe completed async deletion before navigation can unload its transaction.
  await expect(
    page.getByRole('heading', { name: 'Your textbook. Your train of thought.' }),
  ).toBeVisible();
  await page.reload();
  const empty = await stored(page);
  expect(empty.state).toBeUndefined();
  expect(Object.values(empty.counts).every((count) => count === 0)).toBe(true);
  await page.getByTestId('bundle-input').setInputFiles(bundlePath);
  await reconnect(page);
  await page.getByRole('button', { name: 'Notes', exact: true }).click();
  await expect(card.locator('.note-body')).toHaveText(editedBody);
  expect((await stored(page)).state!.notes).toEqual([saved]);
  await card.getByRole('button', { name: 'Discuss note', exact: true }).click();
  await expect
    .poll(async () =>
      (await request(page))?.learnerContext.notes.some((note) => note.id === saved.id),
    )
    .toBe(true);
  await card.getByRole('button', { name: 'Edit note', exact: true }).click();
  const continuedBody = editedBody + ' I can revisit this explanation after restoring my file.';
  await page.getByLabel('Learning note', { exact: true }).fill(continuedBody);
  await page.getByRole('button', { name: 'Save learning note', exact: true }).click();
  await expect(card.locator('.note-body')).toHaveText(continuedBody);
  await page.reload();
  await page.getByRole('button', { name: 'Notes', exact: true }).click();
  await expect(card.locator('.note-body')).toHaveText(continuedBody);
  const continued = (await stored(page)).state!.notes[0];
  expect(continued.id).toBe(saved.id);
  expect(continued.sourcePages).toEqual(saved.sourcePages);
  expect(continued.chatMessageIds).toEqual(saved.chatMessageIds);
  expect(continued.highlightIds).toEqual(saved.highlightIds);
  expect(errors).toEqual([]);
});

test('M9 mobile manual notes are editable, source-linked, and deletable without a provider', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openBook(page);
  await page.getByRole('button', { name: 'Notes', exact: true }).click();
  await page.getByRole('button', { name: 'Open tutor', exact: true }).click();
  await ask(page, 'Save a note [A mobile insight]: Independent directions matter.');
  await page.getByRole('button', { name: 'View saved note' }).click();
  await expect(page.locator('.learning-note-card').getByText('A mobile insight')).toBeVisible();
  await expect(page.locator('.learning-note-card')).toHaveCount(1);
  const note = (await stored(page)).state!.notes[0];
  const card = page.locator(`.learning-note-card[data-note-id="${note.id}"]`);
  await card.getByRole('button', { name: 'Edit note', exact: true }).click();
  await page
    .getByLabel('Learning note', { exact: true })
    .fill('Independent directions matter; zero coefficients express that idea.');
  await page.getByRole('button', { name: 'Save learning note', exact: true }).click();
  await expect(card.locator('.note-body')).toContainText('zero coefficients');
  await card.screenshot({ path: 'artifacts/m9-notes-mobile.png' });
  await card.getByRole('button', { name: 'Note source page 6', exact: true }).click();
  await expect(page.getByLabel('Page number')).toHaveValue('6');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await card.getByRole('button', { name: 'Delete note', exact: true }).click();
  await expect(page.locator('.learning-note-card')).toHaveCount(0);
  await page.reload();
  expect((await stored(page)).state!.notes).toEqual([]);
});
