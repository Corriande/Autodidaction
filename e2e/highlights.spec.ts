import { reconnect } from './reconnect';
import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { readFile as readBytes } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { unzipSync, zipSync, strFromU8, strToU8 } from 'fflate';
import type { Manifest, Region } from '../src/domain';

const fixture = path.resolve('phase2_harness/harness/fixtures/basic-book/fixture.pdf');
const sourceMap = path.resolve(
  'phase2_harness/harness/fixtures/basic-book/expected-source-map.json',
);
const regions = JSON.parse(
  readFileSync('phase2_harness/harness/fixtures/basic-book/highlight-regions.json', 'utf8'),
) as {
  visualHighlight: { region: Region; canonicalUserNote: string };
  textHighlight: { region: Region; expectedTextFragments: string[] };
};
async function snapshot(page: Page) {
  return page.evaluate(async () => {
    const moduleUrl = '/src/persistence/WorkingRepository.ts';
    const { WorkingRepository } = (await import(
      moduleUrl
    )) as typeof import('../src/persistence/WorkingRepository');
    const repository = new WorkingRepository();
    const data = await repository.load();
    return {
      state: data?.state,
      assets: Object.fromEntries(
        Object.entries(data?.assets ?? {}).map(([id, bytes]) => [id, Array.from(bytes)]),
      ),
      counts: await repository.counts(),
    };
  });
}
async function lastRequest(page: Page) {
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
  await expect(page.getByTestId('pdf-page')).toHaveAttribute('data-ready', 'true');
}
async function draw(page: Page, region: Region, touch = false) {
  const count = (await snapshot(page)).state!.highlights.length;
  const startButton = page.getByRole('button', { name: 'Draw highlight', exact: true });
  if (await startButton.count()) await startButton.click();
  await expect(page.getByRole('button', { name: 'Cancel highlight', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  const surface = page.locator('.highlight-interaction');
  await expect(surface).toBeVisible();
  const box = (await surface.boundingBox())!;
  const from = { x: box.x + box.width * region.x, y: box.y + box.height * region.y };
  const to = { x: from.x + box.width * region.width, y: from.y + box.height * region.height };
  if (touch) {
    await surface.evaluate((element) =>
      element.addEventListener(
        'pointerdown',
        (event) =>
          Reflect.set(window, '__highlightPointerType', (event as PointerEvent).pointerType),
        { once: true },
      ),
    );
    const session = await page.context().newCDPSession(page);
    await session.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ ...from, radiusX: 1, radiusY: 1, force: 1 }],
    });
    for (let step = 1; step <= 8; step++)
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [
          {
            x: from.x + ((to.x - from.x) * step) / 8,
            y: from.y + ((to.y - from.y) * step) / 8,
            radiusX: 1,
            radiusY: 1,
            force: 1,
          },
        ],
      });
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await session.detach();
    expect(await page.evaluate(() => Reflect.get(window, '__highlightPointerType'))).toBe('touch');
  } else {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 8 });
    await page.mouse.up();
  }
  await page.getByLabel('Highlight note (optional)').fill('From my selection');
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Save highlight', exact: true })
    .click();
  await expect.poll(async () => (await snapshot(page)).state!.highlights.length).toBe(count + 1);
  return (await snapshot(page)).state!.highlights.at(-1)!;
}
async function assertOverlay(page: Page, id: string, region: Region) {
  await expect(page.getByTestId('pdf-page')).toHaveAttribute('data-ready', 'true');
  const pageBox = (await page.getByTestId('pdf-page').boundingBox())!;
  const overlay = page.locator(`.highlight-overlay[data-highlight-id="${id}"]`);
  await expect(overlay).toBeVisible();
  const rectangle = (await overlay.boundingBox())!;
  expect(Math.abs((rectangle.x - pageBox.x) / pageBox.width - region.x)).toBeLessThan(0.003);
  expect(Math.abs((rectangle.y - pageBox.y) / pageBox.height - region.y)).toBeLessThan(0.003);
  expect(Math.abs(rectangle.width / pageBox.width - region.width)).toBeLessThan(0.003);
  expect(Math.abs(rectangle.height / pageBox.height - region.height)).toBeLessThan(0.003);
}

test('M8 original crops, geometry, notes and selected context survive zoom, refresh, clean bundle import and derived descriptions', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openBook(page);
  const highlight = await draw(page, regions.visualHighlight.region);
  expect(highlight.pageNumber).toBe(6);
  expect(highlight.userNote).toBe('From my selection');
  for (const key of ['x', 'y', 'width', 'height'] as const)
    expect(highlight.region[key]).toBeCloseTo(regions.visualHighlight.region[key], 2);
  const card = page.locator(`.highlight-card[data-highlight-id="${highlight.id}"]`);
  await expect(card).toBeVisible();
  await expect
    .poll(async () =>
      card
        .getByAltText('Original highlight crop')
        .evaluate((image) => (image as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(500);
  const initial = await snapshot(page);
  const original = initial.assets[highlight.assetId];
  expect(original.slice(0, 8)).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
  expect(original.length).toBeGreaterThan(1000);
  await card.getByLabel('Highlight note').fill(regions.visualHighlight.canonicalUserNote);
  await card.getByRole('button', { name: 'Save highlight note', exact: true }).click();
  await expect
    .poll(async () => (await snapshot(page)).state!.highlights[0].userNote)
    .toBe(regions.visualHighlight.canonicalUserNote);
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
  await expect(page.getByLabel('Zoom', { exact: true })).toHaveText('125%');
  await assertOverlay(page, highlight.id, highlight.region);
  await page.reload();
  await expect(page.getByLabel('Zoom', { exact: true })).toHaveText('125%');
  await assertOverlay(page, highlight.id, highlight.region);
  await page.getByRole('button', { name: 'Highlights', exact: true }).click();
  await expect(card.getByLabel('Highlight note')).toHaveValue(
    regions.visualHighlight.canonicalUserNote,
  );
  expect((await snapshot(page)).assets[highlight.assetId]).toEqual(original);
  await card.getByRole('button', { name: 'Ask tutor about highlight', exact: true }).click();
  await expect.poll(async () => (await snapshot(page)).state!.chat.length).toBe(2);
  const request = (await lastRequest(page))!;
  expect(request.pageContext.pageNumber).toBe(6);
  expect(request.pageContext.image).toBeUndefined();
  expect(request.selectedHighlights).toHaveLength(1);
  expect(request.selectedHighlights![0].highlight).toMatchObject({
    id: highlight.id,
    pageNumber: 6,
    userNote: regions.visualHighlight.canonicalUserNote,
  });
  expect(Buffer.from(request.selectedHighlights![0].image.split(',')[1], 'base64')).toEqual(
    Buffer.from(original),
  );

  const beforeDescription = await snapshot(page);
  await page.evaluate(async () => {
    const moduleUrl = '/src/tutor/runtime.ts';
    const { tutorRuntime } = (await import(moduleUrl)) as typeof import('../src/tutor/runtime');
    tutorRuntime.mock.failNextRequest();
  });
  await card.getByRole('button', { name: 'Describe highlight', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Intentional mock provider failure');
  expect(await snapshot(page)).toEqual(beforeDescription);
  await card.getByRole('button', { name: 'Describe highlight', exact: true }).click();
  await expect(card.locator('.derived-description')).toContainText('AI-derived');
  expect((await snapshot(page)).assets[highlight.assetId]).toEqual(original);
  expect((await snapshot(page)).state!.highlights[0].region).toEqual(highlight.region);
  await card.scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'artifacts/m8-highlight-desktop.png' });

  const beforeExport = await snapshot(page);
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save Learning State', exact: true }).click();
  const download = await pending;
  const bundlePath = testInfo.outputPath('highlight.autodidaction');
  await download.saveAs(bundlePath);
  const archive = unzipSync(await readBytes(bundlePath));
  const manifest = JSON.parse(strFromU8(archive['manifest.json'])) as Manifest;
  expect(manifest.assets).toHaveLength(1);
  expect(Buffer.from(archive[manifest.assets[0].path])).toEqual(Buffer.from(original));
  expect(manifest.assets[0].sha256).toBe(
    createHash('sha256').update(Buffer.from(original)).digest('hex'),
  );
  const truncated = Uint8Array.from(original.slice(0, 33));
  const malformedManifest = {
    ...manifest,
    assets: [
      {
        ...manifest.assets[0],
        byteSize: truncated.length,
        sha256: createHash('sha256').update(truncated).digest('hex'),
      },
    ],
  };
  const corrupted = zipSync({
    ...archive,
    [manifest.assets[0].path]: truncated,
    'manifest.json': strToU8(JSON.stringify(malformedManifest)),
  });
  await page.getByTestId('bundle-input').setInputFiles({
    name: 'bad-crop.autodidaction',
    mimeType: 'application/zip',
    buffer: Buffer.from(corrupted),
  });
  await expect(page.getByRole('alert')).toBeVisible();
  expect(await snapshot(page)).toEqual(beforeExport);
  await page.getByRole('button', { name: 'Dismiss', exact: true }).click();
  page.on('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Clear working state' }).click();
  // Observe completed async deletion before navigation can unload its transaction.
  await expect(
    page.getByRole('heading', { name: 'Your textbook. Your train of thought.' }),
  ).toBeVisible();
  await page.reload();
  const cleared = await snapshot(page);
  expect(cleared.state).toBeUndefined();
  expect(cleared.assets).toEqual({});
  expect(Object.values(cleared.counts).every((count) => count === 0)).toBe(true);
  await page.getByTestId('bundle-input').setInputFiles(bundlePath);
  await reconnect(page);
  await assertOverlay(page, highlight.id, highlight.region);
  const restored = await snapshot(page);
  expect(restored.state).toEqual(beforeExport.state);
  expect(restored.assets).toEqual(beforeExport.assets);
  await page.getByRole('button', { name: 'Highlights', exact: true }).click();
  await expect(card.getByAltText('Original highlight crop')).toBeVisible();
  await expect(card.getByLabel('Highlight note')).toHaveValue(
    regions.visualHighlight.canonicalUserNote,
  );

  await page.getByLabel('Page number').fill('4');
  await page.getByRole('button', { name: 'Zoom out', exact: true }).click();
  await expect(page.getByTestId('pdf-page')).toHaveAttribute('data-ready', 'true');
  const textHighlight = await draw(page, regions.textHighlight.region);
  for (const fragment of regions.textHighlight.expectedTextFragments)
    expect(textHighlight.extractedText).toContain(fragment);
  const textCard = page.locator(`.highlight-card[data-highlight-id="${textHighlight.id}"]`);
  await expect(textCard.getByAltText('Original highlight crop')).toBeVisible();
  const withText = await snapshot(page);
  expect(Object.keys(withText.assets)).toHaveLength(2);
  // A saved highlight must not intercept ordinary mouse selection of its source text.
  const definition = page
    .locator('.textLayer span')
    .filter({ hasText: 'A linear combination of vectors is created' });
  await definition.scrollIntoViewIfNeeded();
  const line = (await definition.boundingBox())!;
  await page.mouse.move(line.x + 1, line.y + line.height / 2);
  await page.mouse.down();
  await page.mouse.move(line.x + line.width - 1, line.y + line.height / 2, { steps: 8 });
  await page.mouse.up();
  const selection = await page.evaluate(() => getSelection()?.toString());
  expect(selection).toContain('linear combination of vectors');
  expect(selection).toContain('multiplying each vector');
  expect((await snapshot(page)).assets).toEqual(withText.assets);
  await textCard.getByRole('button', { name: 'Delete highlight', exact: true }).click();
  await expect.poll(async () => (await snapshot(page)).state!.highlights.length).toBe(1);
  const afterTextDelete = await snapshot(page);
  expect(afterTextDelete.assets[textHighlight.assetId]).toBeUndefined();
  expect(afterTextDelete.assets[highlight.assetId]).toEqual(original);
  await page.getByRole('button', { name: /Highlight 1 · p\. 6/ }).click();
  await card.getByRole('button', { name: 'Delete highlight', exact: true }).click();
  await expect.poll(async () => (await snapshot(page)).state!.highlights.length).toBe(0);
  const afterDelete = await snapshot(page);
  expect(afterDelete.assets).toEqual({});
  expect(afterDelete.state!.chat.every((message) => !message.highlightIds?.length)).toBe(true);
  await page.reload();
  await expect(page.locator('.highlight-overlay')).toHaveCount(0);
  expect((await snapshot(page)).assets).toEqual({});
  expect(errors).toEqual([]);
});

test('M8 mobile touch drawing creates a real crop and keeps its overlay stable after resize', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openBook(page);
  const highlight = await draw(page, regions.visualHighlight.region, true);
  const original = (await snapshot(page)).assets[highlight.assetId];
  await assertOverlay(page, highlight.id, highlight.region);
  const card = page.locator(`.highlight-card[data-highlight-id="${highlight.id}"]`);
  await card.getByLabel('Highlight note').fill('Touch-selected source evidence.');
  await card.getByRole('button', { name: 'Save highlight note', exact: true }).click();
  await expect
    .poll(async () => (await snapshot(page)).state!.highlights[0].userNote)
    .toBe('Touch-selected source evidence.');
  await card.getByRole('button', { name: 'Ask tutor about highlight', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect((await lastRequest(page))?.selectedHighlights?.[0].highlight.id).toBe(highlight.id);
  await page.getByRole('button', { name: 'Close tutor', exact: true }).click();
  await card.screenshot({ path: 'artifacts/m8-highlight-mobile.png' });
  const pdf = page.getByTestId('pdf-page');
  const originalWidth = await pdf.evaluate((node) => node.clientWidth);
  await page.setViewportSize({ width: 430, height: 900 });
  // Wait for ResizeObserver to start the new render before checking its ready flag.
  await expect.poll(() => pdf.evaluate((node) => node.clientWidth)).toBeGreaterThan(originalWidth);
  await assertOverlay(page, highlight.id, highlight.region);
  expect((await snapshot(page)).assets[highlight.assetId]).toEqual(original);
  await page.reload();
  await assertOverlay(page, highlight.id, highlight.region);
  expect((await snapshot(page)).assets[highlight.assetId]).toEqual(original);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
