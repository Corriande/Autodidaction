import { test, expect } from '@playwright/test';
for (const width of [1440, 390])
  test(`shell at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/#reader');
    await expect(
      page.getByRole('heading', { name: 'Your textbook. Your train of thought.' }),
    ).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
