import { test, expect, type Page } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { unzipSync, zipSync, strFromU8, strToU8 } from 'fflate';
import type { Manifest, Region } from '../src/domain';

const fixtureRoot = 'phase2_harness/harness/fixtures/basic-book';
const fixture = path.resolve(fixtureRoot, 'fixture.pdf');
const mapPath = path.resolve(fixtureRoot, 'expected-source-map.json');
const expected = JSON.parse(
  readFileSync(`${fixtureRoot}/mock-tutor-responses.json`, 'utf8'),
).scenarios;
const visual = JSON.parse(readFileSync(`${fixtureRoot}/highlight-regions.json`, 'utf8'))
  .visualHighlight as { region: Region; canonicalUserNote: string };
const preference = 'Use geometric explanations before symbolic ones.';
const editedNote =
  'Linear independence means that the zero vector can be produced only by choosing zero for every coefficient. I can picture a redundant vector as an arrow that adds no new direction.';
const startedAt = '2026-01-15T12:00:00.000Z',
  dueAt = '2026-01-16T12:00:00.000Z',
  nextAt = '2026-01-23T12:00:00.000Z';
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');
async function snapshot(page: Page) {
  return page.evaluate(async () => {
    const url = '/src/persistence/WorkingRepository.ts';
    const { WorkingRepository } = (await import(
      url
    )) as typeof import('../src/persistence/WorkingRepository');
    const repo = new WorkingRepository(),
      data = await repo.load();
    return {
      state: data?.state,
      pdf: data ? Array.from(data.pdf) : undefined,
      assets: Object.fromEntries(
        Object.entries(data?.assets ?? {}).map(([id, bytes]) => [id, Array.from(bytes)]),
      ),
      counts: await repo.counts(),
    };
  });
}
async function request(page: Page) {
  return page.evaluate(async () => {
    const url = '/src/tutor/runtime.ts';
    const { tutorRuntime } = (await import(url)) as typeof import('../src/tutor/runtime');
    return tutorRuntime.lastRequest;
  });
}
async function setTime(page: Page, value: string) {
  await page.evaluate(async (time) => {
    const url = '/src/learning/clock.ts';
    const { setTestTime } = (await import(url)) as typeof import('../src/learning/clock');
    setTestTime(time);
  }, value);
}
async function ask(page: Page, text: string, response: string) {
  const count = (await snapshot(page)).state!.chat.length;
  await page.getByLabel('Ask about the textbook').fill(text);
  await page.getByRole('button', { name: 'Send question', exact: true }).click();
  await expect.poll(async () => (await snapshot(page)).state!.chat.length).toBe(count + 2);
  await expect(page.locator('.tutor-response > .study-prose').last()).toHaveText(response);
}
async function overlay(page: Page, id: string, region: Region) {
  await expect(page.getByTestId('pdf-page')).toHaveAttribute('data-ready', 'true');
  const box = (await page.getByTestId('pdf-page').boundingBox())!;
  const mark = (await page.locator(`.highlight-overlay[data-highlight-id="${id}"]`).boundingBox())!;
  for (const [actual, expectedValue] of [
    [(mark.x - box.x) / box.width, region.x],
    [(mark.y - box.y) / box.height, region.y],
    [mark.width / box.width, region.width],
    [mark.height / box.height, region.height],
  ])
    expect(Math.abs(actual - expectedValue)).toBeLessThan(0.003);
}
async function exportTo(page: Page, destination: string) {
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save Learning State', exact: true }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toMatch(/\.autodidaction$/);
  await download.saveAs(destination);
  return unzipSync(await readFile(destination));
}

test('M11 canonical clean-state study → export → destroy → restore → continue → review, with mobile and failure regressions', async ({
  page,
}) => {
  test.setTimeout(120000);
  const fatal: string[] = [],
    consoleErrors: string[] = [],
    externalRequests: string[] = [];
  page.on('pageerror', (error) => fatal.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('request', (req) => {
    if (/^https?:/.test(req.url()) && new URL(req.url()).hostname !== '127.0.0.1')
      externalRequests.push(req.url());
  });
  await page.goto('/');
  await page.evaluate(async () => {
    const url = '/src/persistence/WorkingRepository.ts';
    const { WorkingRepository } = (await import(
      url
    )) as typeof import('../src/persistence/WorkingRepository');
    await new WorkingRepository().clearAllWorkingState();
  });
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Your textbook. Your train of thought.' }),
  ).toBeVisible();
  const empty = await snapshot(page);
  expect(empty.state).toBeUndefined();
  expect(empty.pdf).toBeUndefined();
  expect(empty.assets).toEqual({});
  expect(Object.keys(empty.counts)).toHaveLength(10);
  expect(Object.values(empty.counts).every((count) => count === 0)).toBe(true);
  await setTime(page, startedAt);
  await page.getByTestId('pdf-input').setInputFiles(fixture);
  await expect(page.getByLabel('Page number')).toHaveValue('1');
  expect((await snapshot(page)).state!.book.pageCount).toBe(10);
  expect((await snapshot(page)).state!.book.sha256).toBe(hash(await readFile(fixture)));
  await page.getByTestId('source-map-input').setInputFiles(mapPath);
  await expect(page.locator('.toc-link')).toHaveCount(8);
  await page.getByLabel('Find an index term').fill('linear independence');
  for (const p of [6, 7, 9])
    await expect(
      page.getByRole('button', { name: `linear independence, page ${p}`, exact: true }),
    ).toBeVisible();
  await page.getByRole('button', { name: 'linear independence, page 6', exact: true }).click();
  await expect(page.getByTestId('current-section')).toHaveText('Linear Independence · pp. 6–7');
  await expect(page.locator('.textLayer')).toContainText('a = 0 and b = 0');
  await ask(
    page,
    expected.pageExplanation.expectedUserMessage,
    expected.pageExplanation.response.message,
  );
  expect((await request(page))!.pageContext).toMatchObject({ pageNumber: 6 });
  expect((await request(page))!.pageContext.text).toContain('linearly independent');
  expect((await request(page))!.sourceContext.section!.title).toBe('Linear Independence');
  await ask(
    page,
    expected.followUpQuestion.expectedUserMessage,
    expected.followUpQuestion.response.message,
  );
  expect((await snapshot(page)).state!.chat).toHaveLength(4);
  await page.getByRole('button', { name: 'Notes', exact: true }).click();
  await ask(page, 'Save a preference: ' + preference, 'Your requested preference is below.');
  await expect(page.locator('.preference-text')).toHaveText(preference);
  await ask(
    page,
    'Explain this using my preference.',
    expected.preferenceAwareExplanation.response.message,
  );
  expect((await request(page))!.learnerContext.preferences[0].text).toBe(preference);
  expect((await snapshot(page)).state!.notes).toEqual([]);
  expect((await snapshot(page)).state!.reviews).toEqual([]);

  await page.getByRole('button', { name: 'Draw highlight', exact: true }).click();
  const surface = (await page.locator('.highlight-interaction').boundingBox())!;
  await page.mouse.move(
    surface.x + visual.region.x * surface.width,
    surface.y + visual.region.y * surface.height,
  );
  await page.mouse.down();
  await page.mouse.move(
    surface.x + (visual.region.x + visual.region.width) * surface.width,
    surface.y + (visual.region.y + visual.region.height) * surface.height,
    { steps: 8 },
  );
  await page.mouse.up();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Save highlight', exact: true })
    .click();
  await expect.poll(async () => (await snapshot(page)).state!.highlights.length).toBe(1);
  const highlight = (await snapshot(page)).state!.highlights[0];
  for (const key of ['x', 'y', 'width', 'height'] as const)
    expect(highlight.region[key]).toBeCloseTo(visual.region[key], 2);
  const crop = Buffer.from((await snapshot(page)).assets[highlight.assetId]);
  expect([...crop.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
  expect(crop.length).toBeGreaterThan(1000);
  await expect
    .poll(async () =>
      page
        .getByAltText('Original highlight crop')
        .evaluate((img) => (img as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(500);
  await page.getByLabel('Highlight note').fill(visual.canonicalUserNote);
  await page.getByRole('button', { name: 'Save highlight note', exact: true }).click();
  await expect
    .poll(async () => (await snapshot(page)).state!.highlights[0].userNote)
    .toBe(visual.canonicalUserNote);
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
  await expect(page.getByLabel('Zoom', { exact: true })).toHaveText('125%');
  await overlay(page, highlight.id, highlight.region);
  await page.getByRole('button', { name: 'Ask tutor about highlight', exact: true }).click();
  await expect.poll(async () => (await snapshot(page)).state!.chat.length).toBe(10);
  const selected = (await request(page))!.selectedHighlights![0];
  expect(selected.highlight).toMatchObject({
    id: highlight.id,
    pageNumber: 6,
    userNote: visual.canonicalUserNote,
  });
  expect(Buffer.from(selected.image.split(',')[1], 'base64')).toEqual(crop);
  await expect(page.locator('.tutor-response > .study-prose').last()).toHaveText(
    expected.highlightQuestion.response.message,
  );

  await page.getByRole('button', { name: 'Notes', exact: true }).click();
  await page.getByRole('button', { name: 'Draft learning note', exact: true }).click();
  await expect(page.getByLabel('Learning note', { exact: true })).toHaveValue(
    expected.learningNoteProposal.response.proposals[0].body,
  );
  expect((await snapshot(page)).state!.notes).toEqual([]);
  await page.getByLabel('Learning note', { exact: true }).fill(editedNote);
  await page.getByRole('button', { name: 'Save learning note', exact: true }).click();
  await expect(page.locator('.learning-note-card')).toHaveCount(1);
  const note = (await snapshot(page)).state!.notes[0];
  expect(note).toMatchObject({ body: editedNote, sourcePages: [6], highlightIds: [highlight.id] });
  expect(note.chatMessageIds!.length).toBeGreaterThanOrEqual(4);
  await page.getByRole('button', { name: 'Review', exact: true }).click();
  await page.getByRole('button', { name: 'Suggest review', exact: true }).click();
  await expect(page.getByLabel('Review priority', { exact: true })).toHaveValue('0.82');
  expect((await snapshot(page)).state!.reviews).toEqual([]);
  await page.getByRole('button', { name: 'Save review', exact: true }).click();
  await expect(page.locator('.review-card')).toHaveCount(1);
  const before = await snapshot(page),
    review = before.state!.reviews[0];
  expect(review).toMatchObject({
    topic: 'Linear independence',
    priority: 0.82,
    sourcePages: [6],
    relatedHighlightIds: [highlight.id],
    relatedNoteIds: [note.id],
    nextReviewAt: dueAt,
    reviewCount: 0,
  });
  expect(review.relatedChatMessageIds!.length).toBeGreaterThanOrEqual(4);
  expect(before.state!.chat).toHaveLength(14);
  expect(Object.values(before.counts).every((count) => count > 0)).toBe(true);
  await page.reload();
  await expect(page.getByLabel('Page number')).toHaveValue('6');
  await expect(page.getByLabel('Zoom', { exact: true })).toHaveText('125%');
  expect(await snapshot(page)).toEqual(before);

  const bundlePath = path.resolve('artifacts/m11-complete.autodidaction');
  const entries = await exportTo(page, bundlePath);
  const manifest = JSON.parse(strFromU8(entries['manifest.json'])) as Manifest;
  expect(manifest).toMatchObject({ format: 'autodidaction', schemaVersion: '0.1.0' });
  expect(Object.keys(entries).sort()).toEqual(
    [
      'manifest.json',
      ...Object.values(manifest.files),
      ...manifest.assets.map((a) => a.path),
    ].sort(),
  );
  expect(Object.keys(entries)).toHaveLength(10);
  expect(manifest.book.sha256).toBe(hash(await readFile(fixture)));
  expect(Buffer.from(entries[manifest.files.pdf])).toEqual(await readFile(fixture));
  expect(JSON.parse(strFromU8(entries[manifest.files.sourceMap]))).toEqual(before.state!.sourceMap);
  expect(
    strFromU8(entries[manifest.files.chat])
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line)),
  ).toEqual(before.state!.chat);
  for (const key of ['preferences', 'notes', 'reviews', 'highlights'] as const)
    expect(JSON.parse(strFromU8(entries[manifest.files[key]]))).toEqual(before.state![key]);
  expect(manifest.assets).toHaveLength(1);
  expect(manifest.assets[0]).toMatchObject({
    id: highlight.assetId,
    byteSize: crop.length,
    sha256: hash(crop),
  });
  expect(Buffer.from(entries[manifest.assets[0].path])).toEqual(crop);
  await writeFile('artifacts/m11-original-crop.png', crop);
  page.on('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Clear working state' }).click();
  // Observe completed async deletion before navigation can unload its transaction.
  await expect(
    page.getByRole('heading', { name: 'Your textbook. Your train of thought.' }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Your textbook. Your train of thought.' }),
  ).toBeVisible();
  expect(await snapshot(page)).toEqual(empty);
  await page.screenshot({ path: 'artifacts/m11-destroyed.png' });
  // The exported file is the only input after every persisted record has been destroyed.
  await page.getByTestId('bundle-input').setInputFiles(bundlePath);
  await expect(page.getByLabel('Page number')).toHaveValue('6');
  await expect(page.getByLabel('Zoom', { exact: true })).toHaveText('125%');
  await expect(page.locator('.textLayer')).toContainText('linearly independent');
  expect(await snapshot(page)).toEqual(before);
  await overlay(page, highlight.id, highlight.region);
  await page.getByRole('button', { name: 'Highlights', exact: true }).click();
  await expect(page.getByLabel('Highlight note')).toHaveValue(visual.canonicalUserNote);
  await page.getByRole('button', { name: 'Notes', exact: true }).click();
  await expect(page.locator('.note-body')).toHaveText(editedNote);
  await page.getByRole('button', { name: 'Review', exact: true }).click();
  await expect(page.locator('.review-card').getByTestId('next-review')).toHaveAttribute(
    'datetime',
    dueAt,
  );
  await page.getByRole('button', { name: 'Contents', exact: true }).click();
  await page.getByLabel('Find an index term').fill('linear independence');
  await expect(
    page.getByRole('button', { name: 'linear independence, page 6', exact: true }),
  ).toBeVisible();
  await page.getByLabel('Page number').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'artifacts/m11-restored-desktop.png' });
  await ask(
    page,
    expected.continuationAfterImport.expectedUserMessage,
    expected.continuationAfterImport.response.message,
  );
  const continued = (await request(page))!;
  expect(continued.pageContext.pageNumber).toBe(6);
  expect(continued.learnerContext.preferences).toEqual(before.state!.preferences);
  expect(continued.learnerContext.notes).toEqual(before.state!.notes);
  expect(continued.learnerContext.reviews).toEqual(before.state!.reviews);
  expect(continued.recentChat.length).toBeGreaterThan(0);
  expect(continued.recentChat.length).toBeLessThanOrEqual(8);
  expect((await snapshot(page)).state!.chat.slice(0, 14)).toEqual(before.state!.chat);
  expect((await snapshot(page)).state!.chat).toHaveLength(16);

  await page.getByRole('button', { name: 'Review', exact: true }).click();
  await setTime(page, dueAt);
  const card = page.locator(`.review-card[data-review-id="${review.id}"]`);
  await expect(page.getByTestId('due-count')).toHaveText('1 due');
  await card.getByRole('button', { name: 'Start review', exact: true }).click();
  await expect(page.locator('.practice-prompt')).toHaveText(
    expected.reviewSession.response.message,
  );
  const evidence = (await request(page))!.reviewContext!;
  expect(evidence.reviewId).toBe(review.id);
  expect(evidence.pages[0].text).toContain('a = 0 and b = 0');
  expect(evidence.notes).toEqual([note]);
  expect(evidence.chat.map((message) => message.id)).toEqual(review.relatedChatMessageIds);
  expect(Buffer.from(evidence.highlights[0].image.split(',')[1], 'base64')).toEqual(crop);
  await expect(page.locator('.review-evidence .evidence-note')).toContainText(editedNote);
  await page
    .getByLabel('Review answer', { exact: true })
    .fill(
      'A redundant direction can be cancelled by a nonzero combination. Independent vectors only produce zero when every coefficient is zero.',
    );
  await page.getByRole('button', { name: 'Assess answer', exact: true }).click();
  await expect(page.getByLabel('Reassessment priority', { exact: true })).toHaveValue('0.45');
  expect((await snapshot(page)).state!.reviews).toEqual([review]);
  await page.getByRole('button', { name: 'Accept reassessment', exact: true }).click();
  await expect(card.getByTestId('next-review')).toHaveAttribute('datetime', nextAt);
  const completed = (await snapshot(page)).state!.reviews[0];
  expect(completed).toMatchObject({
    id: review.id,
    priority: 0.45,
    reviewCount: 1,
    lastReviewedAt: dueAt,
    nextReviewAt: nextAt,
  });
  expect(completed.history).toHaveLength(1);
  expect(completed.history![0]).toMatchObject({
    reviewedAt: dueAt,
    previousPriority: 0.82,
    priority: 0.45,
  });
  await card.getByText('Review history (1)', { exact: true }).click();
  await card.screenshot({ path: 'artifacts/m11-reviewed-desktop.png' });
  const second = await exportTo(page, path.resolve('artifacts/m11-evolved.autodidaction'));
  expect(JSON.parse(strFromU8(second['learning/reviews.json']))).toEqual([completed]);
  expect(strFromU8(second['learning/chat.jsonl']).trim().split('\n')).toHaveLength(20);

  // Reduced mobile smoke uses the same restored, evolved environment.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await page.getByRole('button', { name: 'Review', exact: true }).click();
  await expect(card.getByTestId('next-review')).toHaveAttribute('datetime', nextAt);
  await overlay(page, highlight.id, highlight.region);
  await page.getByRole('button', { name: 'Open tutor', exact: true }).click();
  await ask(
    page,
    expected.continuationAfterImport.expectedUserMessage,
    expected.continuationAfterImport.response.message,
  );
  await expect(page.getByRole('button', { name: 'Close tutor', exact: true })).toBeInViewport();
  await page.screenshot({ path: 'artifacts/m11-continuation-mobile.png' });
  await page.getByRole('button', { name: 'Close tutor', exact: true }).click();
  await page.getByRole('button', { name: 'Notes', exact: true }).click();
  await page.getByRole('button', { name: 'Note source page 6', exact: true }).click();
  await expect(page.locator('.reader-toolbar')).toBeInViewport();
  await expect(page.getByLabel('Page number')).toHaveValue('6');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'artifacts/m11-return-to-text-mobile.png' });

  // Invalid import must not mutate any of the complete restored categories or binary sources.
  const valid = await snapshot(page);
  const invalid = zipSync({
    ...entries,
    'manifest.json': strToU8(JSON.stringify({ ...manifest, schemaVersion: '99.0.0' })),
  });
  await page.getByTestId('bundle-input').setInputFiles({
    name: 'invalid.autodidaction',
    mimeType: 'application/zip',
    buffer: Buffer.from(invalid),
  });
  await expect(page.getByRole('alert')).toBeVisible();
  expect(await snapshot(page)).toEqual(valid);
  await page.getByRole('button', { name: 'Dismiss', exact: true }).click();
  await page.getByRole('button', { name: 'Open tutor', exact: true }).click();
  await page.evaluate(async () => {
    const url = '/src/tutor/runtime.ts';
    const { tutorRuntime } = (await import(url)) as typeof import('../src/tutor/runtime');
    tutorRuntime.mock.failNextRequest();
  });
  await page.getByLabel('Ask about the textbook').fill('Try one more explanation.');
  await page.getByRole('button', { name: 'Send question', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Intentional mock provider failure');
  const failed = await snapshot(page);
  expect(failed.state!.chat).toHaveLength(valid.state!.chat.length + 1);
  for (const key of [
    'sourceMap',
    'reader',
    'preferences',
    'notes',
    'reviews',
    'highlights',
    'history',
  ] as const)
    expect(failed.state![key]).toEqual(valid.state![key]);
  expect(failed.pdf).toEqual(valid.pdf);
  expect(failed.assets).toEqual(valid.assets);
  await page.getByRole('button', { name: 'Retry answer', exact: true }).click();
  await expect
    .poll(async () => (await snapshot(page)).state!.chat.length)
    .toBe(valid.state!.chat.length + 2);
  expect((await snapshot(page)).state!.chat.slice(0, -1)).toEqual(failed.state!.chat);
  await page.getByRole('button', { name: 'Close tutor', exact: true }).click();
  await page.reload();
  expect((await snapshot(page)).state!.reviews).toEqual([completed]);
  expect(fatal).toEqual([]);
  expect(consoleErrors).toEqual([]);
  expect(externalRequests).toEqual([]);
  await writeFile(
    'artifacts/m11-proof.json',
    JSON.stringify(
      {
        sourceSha256: hash(await readFile(fixture)),
        cropSha256: hash(crop),
        originalChatCount: before.state!.chat.length,
        continuedChatCount: 16,
        finalChatCount: (await snapshot(page)).state!.chat.length,
        completeStateRestoredExactly: true,
        clearedStores: Object.keys(empty.counts),
        review: completed,
        fatalErrors: fatal,
        consoleErrors,
        externalRequests,
      },
      null,
      2,
    ),
  );
});
