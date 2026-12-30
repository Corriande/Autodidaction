import { reconnect } from './reconnect';
import { test, expect } from '@playwright/test';

test('CF2 saved exercise, self-reported attempt and due reminder survive independent review and restoration', async ({
  page,
}, info) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const ask = async (question: string, expected: string) => {
    const before = await page.locator('.chat-message').count();
    await page.getByLabel('Ask about the textbook').fill(question);
    await button('Send question').click();
    await expect(page.locator('.chat-message')).toHaveCount(before + 2);
    await expect(page.locator('.chat-message').last()).toContainText(expected);
  };
  const setTime = async (day: number) =>
    page.evaluate(async (n) => {
      const url = '/src/learning/clock.ts';
      const mod = (await import(url)) as typeof import('../src/learning/clock');
      mod.setTestTime('2026-01-' + n + 'T12:00:00.000Z');
    }, day);
  await page.goto('/#reader');
  await setTime(15);
  await page
    .getByTestId('pdf-input')
    .setInputFiles('phase2_harness/harness/fixtures/basic-book/fixture.pdf');
  await expect(page.getByLabel('Page number')).toHaveValue('1');
  await ask('Save exercise 1 on page 9', 'Are [1, 0] and [0, 1] linearly independent?');
  await ask('My answer to exercise 1: I think yes.', 'Attempt recorded');
  await ask('Rate exercise 1 2/5', 'Recorded difficulty 2/5');
  await button('Review').click();
  const record = page.locator('.practice-record');
  await expect(record).toContainText('Exercise 1 · Open');
  await expect(record).toContainText('Textbook solution unavailable');
  await record.getByText('Attempt 1 · Difficulty 2/5').click();
  await expect(record).toContainText('I think yes.');
  await button('View source page 9').click();
  await expect(page.getByLabel('Page number')).toHaveValue('9');
  await button('Suggest review').click();
  await button('Save review').click();
  await expect(page.getByTestId('due-count')).toHaveText('0 due');
  await expect(button('View due reviews')).toHaveCount(0);
  await setTime(16);
  await expect(button('Keep studying')).toBeVisible();
  await button('Keep studying').click();
  await expect(button('View due reviews')).toHaveCount(0);
  await expect(page.getByTestId('due-count')).toHaveText('1 due');
  const pending = page.waitForEvent('download');
  await button('Save Learning State').click();
  const file = info.outputPath('practice.autodidaction');
  await (await pending).saveAs(file);
  page.once('dialog', (d) => d.accept());
  await button('Clear working state').click();
  await expect(button('Open a textbook')).toBeVisible();
  await page.reload();
  await page.getByTestId('bundle-input').setInputFiles(file);
  await reconnect(page, false);
  await button('View due reviews').click();
  await expect(record).toBeVisible();
  await expect(record).toContainText('Attempt 1 · Difficulty 2/5');
  await expect(page.getByTestId('due-count')).toHaveText('1 due');
  await ask('Mark exercise 1 complete', 'Marked exercise 1 complete');
  await expect(record).toContainText('Exercise 1 · Complete');
  await expect(page.getByTestId('due-count')).toHaveText('1 due');
});
