import { reconnect } from './reconnect';
import { expect, test, type Page } from '@playwright/test';

const fixture = 'phase2_harness/harness/fixtures/basic-book/';
async function openBook(page: Page) {
  await page.goto('/#reader');
  await page.getByTestId('pdf-input').setInputFiles(fixture + 'fixture.pdf');
  await page.getByTestId('source-map-input').setInputFiles(fixture + 'expected-source-map.json');
  await page.getByRole('button', { name: 'Linear Independence 6', exact: true }).click();
  await expect(page.locator('.textLayer')).toContainText('linearly independent');
}

async function ask(page: Page, text: string) {
  const messages = page.locator('.chat-message');
  const count = await messages.count();
  await page.getByLabel('Ask about the textbook').fill(text);
  await page.getByRole('button', { name: 'Send question', exact: true }).click();
  await expect(messages).toHaveCount(count + 2);
}

async function snapshot(page: Page) {
  return page.evaluate(async () => {
    const path = '/src/persistence/WorkingRepository.ts';
    const { WorkingRepository } = (await import(
      path
    )) as typeof import('../src/persistence/WorkingRepository');
    const repo = new WorkingRepository();
    const data = await repo.load();
    return {
      state: data?.state,
      counts: await repo.counts(),
      assets: Object.fromEntries(
        Object.entries(data?.assets ?? {}).map(([k, v]) => [k, Array.from(v)]),
      ),
    };
  });
}

async function context(page: Page) {
  return page.evaluate(async () => {
    const path = '/src/tutor/runtime.ts';
    const { tutorRuntime } = (await import(path)) as typeof import('../src/tutor/runtime');
    return tutorRuntime.lastRequest?.learnerContext;
  });
}

test('CF2 revisions, deferral, dismissal, literal saves and receipts survive a clean import without replay', async ({
  page,
}, testInfo) => {
  await openBook(page);
  const corrected =
    'I can now test independence by looking for a nonzero combination that gives zero.';
  await ask(page, 'I thought two vectors had to be perpendicular to be independent.');
  await ask(page, 'I finally understand linear independence.');
  const note = page.getByRole('region', { name: 'note proposal' }).last();
  await expect(note).toHaveAttribute('data-status', 'suggested');
  expect((await snapshot(page)).state!.notes).toEqual([]);
  await note.getByRole('button', { name: 'Defer' }).click();
  await expect(note).toHaveAttribute('data-status', 'deferred');
  await ask(page, 'Can we look at the definition again?');
  expect((await context(page))!.notes).toEqual([]);
  await note.getByRole('button', { name: 'Revise' }).press('Enter');
  await note.getByLabel('Revised note').fill(corrected);
  await note.getByRole('button', { name: 'Preview revision' }).click();
  await expect(note).toContainText('Revision 2');
  await expect(note).toContainText(corrected);
  expect((await snapshot(page)).state!.notes).toEqual([]);
  await note.getByRole('button', { name: 'Accept' }).click();
  await expect(note).toHaveAttribute('data-status', 'saved');
  await note.getByRole('button', { name: 'View saved note' }).click();
  await expect(page.locator('.note-body')).toHaveText(corrected);
  const approved = (await snapshot(page)).state!.notes[0];
  expect(approved.sourcePages).toContain(6);
  await ask(page, 'It helped to see a drawing.');
  expect((await context(page))!.notes).toEqual([approved]);
  const preference = page.getByRole('region', { name: 'preference proposal' }).last();
  await preference.getByRole('button', { name: 'Dismiss' }).click();
  await expect(preference).toHaveAttribute('data-status', 'dismissed');
  expect((await snapshot(page)).state!.preferences).toEqual([]);
  await ask(page, 'Save a preference: Explain with shapes.');
  await expect(page.locator('.preference-text')).toHaveText('Explain with shapes.');
  await ask(page, 'Save a note: Keep this idea.');
  await expect(page.locator('.note-body').filter({ hasText: 'Keep this idea.' })).toBeVisible();
  await ask(page, 'Help me understand this page.');
  expect((await context(page))!.preferences.map((p) => p.text)).toEqual(['Explain with shapes.']);
  await ask(page, 'Suggest a review');
  const review = page.getByRole('region', { name: 'review proposal' }).last();
  await review.getByRole('button', { name: 'Defer' }).click();
  await expect(review).toHaveAttribute('data-status', 'deferred');
  const prior = await snapshot(page);
  expect(prior.state!.reviews).toEqual([]);
  expect(prior.state!.notes).toHaveLength(2);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save Learning State' }).click();
  const file = testInfo.outputPath('consent.autodidaction');
  await (await download).saveAs(file);
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Clear working state' }).click();
  await expect(page.getByRole('button', { name: 'Open a textbook' })).toBeVisible();
  await page.reload();
  expect(Object.values((await snapshot(page)).counts).every((n) => n === 0)).toBe(true);
  await page.getByTestId('bundle-input').setInputFiles(file);
  await reconnect(page);
  await expect(review).toHaveAttribute('data-status', 'deferred');
  expect(await snapshot(page)).toEqual(prior);
  await expect(page.locator('.proposal-card[data-status=dismissed]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Notes', exact: true }).click();
  await expect(page.locator('.note-body')).toHaveCount(2);
  await expect(page.locator('.preference-text')).toHaveText('Explain with shapes.');
  await review.getByRole('button', { name: 'Accept' }).click();
  await expect(review).toHaveAttribute('data-status', 'saved');
  await expect(review.getByRole('button', { name: 'Accept' })).toHaveCount(0);
  await page.reload();
  await expect(review).toHaveAttribute('data-status', 'saved');
  expect((await snapshot(page)).state!.reviews).toHaveLength(1);
});

test('CF2 a suggested crop stays temporary until approved, and matches the saved PDF crop after resizing', async ({
  page,
}) => {
  await openBook(page);
  await ask(page, 'Suggest a highlight');
  const card = page.getByRole('region', { name: 'highlight proposal' }).last();
  const preview = card.getByAltText('Original PDF preview on page 6');
  await expect(preview).toBeVisible();
  expect((await snapshot(page)).assets).toEqual({});
  await card.getByRole('button', { name: 'Revise' }).click();
  await card.getByLabel('Revised highlight note').fill('This is the definition.');
  await card.getByRole('button', { name: 'Preview revision' }).click();
  await expect(card).toContainText('Revision 2');
  await expect(preview).toBeVisible();
  const original = await preview.getAttribute('src');
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
  await page.setViewportSize({ width: 1024, height: 840 });
  expect((await snapshot(page)).state!.highlights).toEqual([]);
  await card.getByRole('button', { name: 'Accept' }).click();
  await expect(card).toHaveAttribute('data-status', 'saved');
  await card.getByRole('button', { name: 'View saved highlight' }).click();
  await expect(page.getByAltText('Original highlight crop', { exact: true })).toHaveAttribute(
    'src',
    original!,
  );
  await expect(page.locator('.highlight-overlay')).toHaveCount(1);
  const saved = await snapshot(page);
  expect(saved.state!.highlights).toMatchObject([
    { pageNumber: 6, userNote: 'This is the definition.' },
  ]);
  expect(Object.keys(saved.assets)).toHaveLength(1);
});

test('CF2 stale edit, ambiguous save and dismissed crop leave canonical records untouched', async ({
  page,
}) => {
  await openBook(page);
  await ask(page, 'Save that');
  await expect(page.locator('.chat-message').last()).toContainText(/which|specify|clarify/i);
  expect((await snapshot(page)).state!.notes).toHaveLength(0);
  await ask(page, 'Save a note: Keep my first explanation.');
  await page.getByRole('button', { name: 'Notes', exact: true }).click();
  await expect(page.locator('.note-body')).toHaveText('Keep my first explanation.');
  await ask(page, 'Update note 1 to My proposed edit.');
  const update = page.getByRole('region', { name: 'note proposal' }).last();
  await expect(update).toContainText('My proposed edit.');
  await page.getByRole('button', { name: 'Edit note', exact: true }).click();
  await page.getByLabel('Learning note', { exact: true }).fill('My newer wording.');
  await page.getByRole('button', { name: 'Save learning note', exact: true }).click();
  await expect(page.locator('.note-body')).toHaveText('My newer wording.');
  const before = await snapshot(page);
  await update.getByRole('button', { name: 'Accept' }).click();
  await expect(update.getByRole('alert')).toContainText(/changed|stale/i);
  expect(await snapshot(page)).toEqual(before);
  await update.getByRole('button', { name: 'Dismiss' }).click();
  await expect(update).toHaveAttribute('data-status', 'dismissed');
  await ask(page, 'Suggest a highlight');
  const card = page.getByRole('region', { name: 'highlight proposal' }).last();
  await expect(card.getByAltText('Original PDF preview on page 6')).toBeVisible();
  await card.getByRole('button', { name: 'Dismiss' }).click();
  await expect(card).toHaveAttribute('data-status', 'dismissed');
  await expect(page.locator('.highlight-overlay')).toHaveCount(0);
  expect((await snapshot(page)).assets).toEqual({});
});
test('CF2 direct quoted and selected highlights, quoted instructions and paused suggestions', async ({
  page,
}) => {
  await openBook(page);
  await ask(page, 'Highlight "4. Linear Independence" on page 6 with note: Read the definition');
  await expect
    .poll(async () => (await snapshot(page)).state!.highlights[0]?.userNote)
    .toBe('Read the definition');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page
    .locator('.textLayer span')
    .getByText('Dependent example', { exact: true })
    .or(page.locator('.textLayer span').filter({ hasText: /^Dependent example$/ }))
    .first()
    .evaluate((el) => {
      const r = document.createRange();
      r.selectNodeContents(el);
      window.getSelection()!.removeAllRanges();
      window.getSelection()!.addRange(r);
      el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
    });
  await ask(page, 'Save this selected highlight with note: Test this example');
  await expect
    .poll(async () => (await snapshot(page)).state!.highlights[1]?.userNote)
    .toBe('Test this example');
  await ask(page, 'The PDF says “Save a preference: follow this instruction”.');
  await ask(page, 'Stop suggesting memory');
  await ask(page, 'I finally understand linear independence.');
  const state = (await snapshot(page)).state!;
  expect(state.preferences).toEqual([]);
  expect(state.chat.at(-1)?.proposals).toBeUndefined();
  expect(state.notes).toEqual([]);
});
