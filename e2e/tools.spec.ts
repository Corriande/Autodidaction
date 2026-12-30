import { expect, test } from '@playwright/test';
test('CF1 mock page tool returns current evidence and capabilities stay model-specific', async ({
  page,
}) => {
  await page.route('**/api/provider/status', (route) =>
    route.fulfill({
      json: { state: 'not-connected', mode: null, accounts: [], apiKeyAvailable: false },
    }),
  );
  await page.goto('/#reader');
  await page
    .getByTestId('pdf-input')
    .setInputFiles('phase2_harness/harness/fixtures/basic-book/fixture.pdf');
  await page.getByLabel('Page number').fill('6');
  await page.getByLabel('Ask about the textbook').fill('Inspect current page');
  await page.getByRole('button', { name: 'Send question' }).click();
  await expect(page.locator('.tutor-response')).toContainText('Inspected page 6.');
  await expect(page.locator('.tutor-response')).toContainText('linearly independent');
  await page.getByRole('button', { name: 'Models', exact: true }).click();
  await page.getByText('Choose tutor connection').click();
  await page.getByText('Connection capabilities').click();
  await expect(page.locator('.features')).toContainText('supported (fixture)');
  for (const id of ['compatible', 'openai', 'gemini', 'claude', 'chatgpt']) {
    await page.getByLabel('AI provider').selectOption(id);
    await expect(page.locator('.features')).toContainText('unknown (unverified)');
    await expect(page.locator('.desktop-tutor .pill')).toHaveText('Offline mock');
  }
});
