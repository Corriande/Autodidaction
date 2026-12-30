import { test, expect, type Page } from '@playwright/test';
const click = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).first().click();
const messages = (page: Page) => page.locator('.wi-talk article');
const question = (page: Page) => page.getByRole('textbox', { name: 'Message', exact: true });
async function submit(page: Page, text: string) {
  await question(page).fill(text);
  await click(page, 'Send');
  await expect(page.getByRole('button', { name: 'Stop reply' })).toHaveCount(0);
  await expect(messages(page).last()).toContainText('Tutor');
}
test('WI-M10–14 unclassified chat, draft isolation, branch cutoff, independent scope and shared erasure', async ({
  page,
}) => {
  await page.goto('/#chats');
  await click(page, 'New chat');
  await submit(page, 'What is a basis?');
  await expect(messages(page)).toHaveCount(2);
  await expect(messages(page).last()).toContainText('linearly independent');
  const parent = page.url();
  await question(page).fill('Private draft');
  const branch = messages(page).first().getByRole('button', { name: 'Branch here' });
  await branch.focus();
  await page.keyboard.press('Enter');
  await expect(messages(page)).toHaveCount(1);
  await expect(question(page)).toHaveValue('');
  const child = page.url();
  expect(child).not.toBe(parent);
  await page.getByLabel('Prior learning', { exact: true }).selectOption('independent');
  await submit(page, 'I would like a geometric approach');
  await expect(messages(page)).toHaveCount(3);
  await page.reload();
  await expect(messages(page)).toHaveCount(3);
  await expect(page.getByLabel('Prior learning', { exact: true })).toHaveValue('independent');
  await page.goto(parent);
  await expect(question(page)).toHaveValue('Private draft');
  await expect(messages(page)).toHaveCount(2);
  await click(page, 'Manage chat');
  await click(page, 'Delete chat');
  await expect(page.getByRole('dialog')).toContainText('1 shared');
  await page.keyboard.press('Escape');
  await expect(messages(page)).toHaveCount(2);
  await click(page, 'Delete chat');
  await click(page, 'Remove this chat');
  await page.goto(child);
  await page.reload();
  await expect(messages(page)).toHaveCount(3);
  await expect(messages(page).first()).toContainText('What is a basis?');
});
test('WI-M12–14 organization, scope, summaries and keyboard controls', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('/#chats');
  await click(page, 'New chat');
  await submit(page, 'How do vectors span a plane?');
  await click(page, 'Manage chat');
  await page.getByLabel('Chat title').fill('Two spanning vectors');
  await click(page, 'Rename');
  await click(page, 'Pin chat');
  await click(page, 'Archive');
  await expect(page.getByLabel('Eligible for retrieval')).toBeChecked();
  await page.getByLabel('Eligible for retrieval').uncheck();
  await click(page, 'Restore');
  await click(page, 'All chats');
  await page.getByLabel('Search chats').fill('spanning vectors');
  await page
    .getByRole('button', { name: /Two spanning vectors/ })
    .first()
    .click();
  await click(page, 'Manage chat');
  await expect(page.getByLabel('Eligible for retrieval')).not.toBeChecked();
  await page.getByLabel('Eligible for retrieval').check();
  await click(page, 'Context details');
  await click(page, 'Summarize this chat');
  await expect(page.getByText('Selected context', { exact: true })).toBeVisible();
  await page.getByLabel('Prior learning', { exact: true }).selectOption('fresh');
  await expect(page.getByText('Selected context', { exact: true })).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 780 });
  await expect(
    page.locator('.wi-chat').evaluate((el) => el.scrollWidth <= el.clientWidth + 2),
  ).resolves.toBe(true);
});

test('WI-M10 WI-M13 a canceled reply stays out of both threads and cannot overwrite a draft', async ({
  page,
}) => {
  let allow: () => void = () => undefined;
  const hold = new Promise<void>((resolve) => {
    allow = resolve;
  });
  let sent = '';
  await page.route('**/api/provider/respond', async (route) => {
    sent = route.request().postData() ?? '';
    await hold;
    await route.fulfill({ json: { message: 'LATE_REPLY' } }).catch(() => {});
  });
  await page.goto('/#chats');
  await click(page, 'New chat');
  await page.evaluate(async () => {
    const path = '/src/tutor/runtime.ts';
    const { tutorRuntime } = (await import(path)) as typeof import('../src/tutor/runtime');
    tutorRuntime.select({
      id: 'compatible',
      model: 'isolated',
      handle: 'fixture',
      capabilities: { text: true, vision: false, structuredOutput: true },
    });
  });
  await question(page).fill('First isolated draft');
  await click(page, 'Send');
  await expect.poll(() => sent).toContain('First isolated draft');
  await page.getByLabel('Prior learning', { exact: true }).selectOption('fresh');
  await expect(question(page)).toHaveValue('First isolated draft');
  const first = page.url();
  await click(page, 'New chat');
  await expect(question(page)).toHaveValue('');
  allow();
  await question(page).fill('Second isolated draft');
  await page.reload();
  await expect(question(page)).toHaveValue('Second isolated draft');
  await page.goto(first);
  await expect(question(page)).toHaveValue('First isolated draft');
  await expect(messages(page)).toHaveCount(0);
});
