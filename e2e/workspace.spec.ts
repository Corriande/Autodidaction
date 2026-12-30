import { test, expect } from '@playwright/test';
for (const width of [1440, 1024, 390])
  test('CF0 workspace at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 880 });
    await page.goto('/#reader');
    await page
      .getByTestId('pdf-input')
      .setInputFiles('phase2_harness/harness/fixtures/basic-book/fixture.pdf');
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    const question = page.getByLabel('Ask about the textbook');
    await page.getByLabel('Page number').fill('6');
    await expect(page.locator('.textLayer')).toContainText('linearly independent');
    if (width < 721) await button('Open tutor').click();
    await question.fill('Help me understand this page.');
    await button('Send question').click();
    await expect(page.locator('.chat-message')).toHaveCount(2);
    await question.fill('Unfinished thought');
    if (width < 721) await button('Close tutor').click();
    for (const section of ['Models', 'Highlights', 'Notes', 'Review', 'Contents']) {
      await button(section).click();
      await expect(page.locator('.library-body:visible')).toHaveCount(1);
    }
    if (width >= 960) {
      const box = page.locator('.reading-pane');
      const before = (await box.boundingBox())!;
      expect((await page.locator('.library').boundingBox())!.width).toBeLessThan(before.width);
      const bar = page.getByRole('separator', { name: 'Resize reader and chat' });
      await bar.press('ArrowRight');
      expect((await box.boundingBox())!.width).toBeGreaterThan(before.width);
      const handle = (await bar.boundingBox())!;
      await page.mouse.move(handle.x + 4, handle.y + 80);
      await page.mouse.down();
      await page.mouse.move(handle.x - 45, handle.y + 80, { steps: 4 });
      await page.mouse.up();
      expect((await box.boundingBox())!.width).toBeLessThan(before.width);
      await button('Collapse sidebar').click();
      await expect(page.locator('.library-body:visible')).toHaveCount(0);
      await button('Expand sidebar').click();
      await expect(page.getByTestId('pdf-page')).toBeInViewport();
      await expect(question).toBeInViewport();
    }
    await expect(page.getByLabel('Page number')).toHaveValue('6');
    if (width < 721) await button('Open tutor').click();
    await expect(question).toHaveValue('Unfinished thought');
    await expect(page.locator('.chat-message')).toHaveCount(2);
    await expect(button('Send question')).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({ path: 'artifacts/cf0-' + width + '.png' });
  });

test('finishing a slow response preserves a new composer draft', async ({ page }) => {
  await page.goto('/#reader');
  await page
    .getByTestId('pdf-input')
    .setInputFiles('phase2_harness/harness/fixtures/basic-book/fixture.pdf');
  const composer = page.getByLabel('Ask about the textbook');
  await composer.fill('Read the definition');
  await page.evaluate(async () => {
    const url = '/src/tutor/runtime.ts';
    const { tutorRuntime } = (await import(url)) as typeof import('../src/tutor/runtime');
    const mock = tutorRuntime.mock;
    const respond = mock.respond.bind(mock);
    mock.respond = async (...args) => {
      await new Promise<void>((resolve) =>
        window.addEventListener('finish-response', () => resolve(), { once: true }),
      );
      return respond(...args);
    };
  });
  await page.getByRole('button', { name: 'Send question', exact: true }).click();
  await page.waitForFunction(async () => {
    const url = '/src/tutor/runtime.ts';
    return !!(await import(url)).tutorRuntime.lastRequest;
  });
  await composer.fill('My next thought');
  await page.evaluate(() => window.dispatchEvent(new Event('finish-response')));
  await expect(page.locator('.chat-message')).toHaveCount(2);
  await expect(composer).toHaveValue('My next thought');
});
