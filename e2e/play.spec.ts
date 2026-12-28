import { test, expect, type Page } from '@playwright/test';

const click = (p: Page, name: string) =>
  p.getByRole('button', { name, exact: true }).first().click();
const area = (p: Page) => p.getByRole('region', { name: 'Card practice' });
const input = (p: Page) => area(p).getByRole('textbox', { name: 'Type your answer' });
const pairs = [
  ['hablábamos', 'we used to speak'],
  ['たべる', '食べる'],
  ['banco del parque', 'park bench'],
  ['darse cuenta de', 'to realize'],
];

async function deck(p: Page, rows = pairs) {
  await p.goto('/');
  await click(p, 'Subjects');
  await p.getByLabel('New subject name').fill('Practice');
  await click(p, 'Create subject');
  await click(p, 'Cards');
  for (const [i, [front, back]] of rows.entries()) {
    const field = p.getByRole('textbox', { name: 'Front', exact: true });
    if (!(await field.isVisible())) await p.getByText('Write a card', { exact: true }).click();
    await field.fill(front);
    await p.getByRole('textbox', { name: 'Back', exact: true }).fill(back);
    await click(p, 'Save card');
    await expect(
      p.getByText(i + 1 + ' eligible of ' + (i + 1) + ' selected.', { exact: false }),
    ).toBeVisible();
  }
}
async function open(p: Page, mode: string) {
  await p.getByRole('combobox', { name: 'Practice mode' }).selectOption(mode);
  await click(p, 'Open practice');
  await expect(area(p)).toBeVisible();
}
function providerRequests(p: Page) {
  const requests: string[] = [];
  p.on('request', (r) => {
    if (r.method() === 'POST' && r.url().includes('/api/provider/'))
      requests.push(new URL(r.url()).pathname);
  });
  return requests;
}

test('review reveals one side at a time, flips without grading and saves the rating before skip', async ({
  page: p,
}) => {
  await deck(p, pairs.slice(0, 2));
  const requests = providerRequests(p);
  await open(p, 'standard');
  await click(p, 'Begin practice');
  await expect(area(p)).toContainText('hablábamos');
  await expect(area(p)).not.toContainText('we used to speak');
  await click(p, 'Reveal answer');
  await expect(area(p)).toContainText('we used to speak');
  await click(p, 'Flip card');
  await expect(area(p)).not.toContainText('we used to speak');
  await click(p, 'Hard');
  await expect(area(p)).toContainText('Rated Hard · Saved');
  await click(p, 'Next card');
  await click(p, 'Skip');
  await expect(area(p)).toContainText('Skipped · Saved');
  await click(p, 'Stop practice');
  expect(requests).toEqual([]);
});

test('typing rejects mistakes, keeps hint evidence, resets between prompts and commits composition once', async ({
  page: p,
}) => {
  await deck(p, pairs.slice(0, 2));
  const requests = providerRequests(p);
  await open(p, 'typed');
  await click(p, 'Begin practice');
  await expect(area(p)).toContainText('we used to speak');
  await expect(area(p)).not.toContainText('hablábamos');
  await input(p).press('x');
  await expect(input(p)).toHaveValue('');
  await click(p, 'Show hint');
  await expect(area(p).locator('[data-slot=hint]')).toHaveText(['h', 's']);
  await input(p).pressSequentially('habl');
  await input(p).press('Backspace');
  await expect(input(p)).toHaveValue('hab');
  await input(p).fill('habla\u0301bamos');
  await expect(area(p)).toContainText('Correct · Saved');
  await expect(area(p)).toContainText('Assisted · Errors 1');
  await click(p, 'Next card');
  await expect(input(p)).toHaveValue('');
  await expect(area(p).locator('[data-slot=hint]')).toHaveCount(0);
  await input(p).dispatchEvent('compositionstart');
  await input(p).fill('tab');
  await expect(area(p)).toContainText('0 of 3 entered · Errors 0');
  await input(p).fill('たべる');
  await input(p).dispatchEvent('compositionend', { data: 'たべる' });
  await expect(area(p)).toContainText('Correct · Saved');
  await expect(area(p)).toContainText('Unassisted · Errors 0');
  await click(p, 'Reverse and try');
  await expect(area(p)).toContainText('たべる');
  await input(p).fill('食べる');
  await expect(area(p)).toContainText('Correct · Saved');
  await click(p, 'Stop practice');
  expect(requests).toEqual([]);
});

test('matching supports keyboard choice, Zen replacement, timed expiry and a clean restart', async ({
  page: p,
}) => {
  await p.clock.install();
  await deck(p);
  const requests = providerRequests(p);
  await open(p, 'matching');
  await area(p).getByLabel('Left column').selectOption('back');
  await click(p, 'Begin practice');
  const board = area(p).locator('.gg-choices');
  const tile = (text: string) => board.getByRole('button', { name: text, exact: true });
  await expect(board.getByRole('button')).toHaveCount(8);
  await expect(area(p).getByRole('timer')).toHaveCount(0);
  await tile(pairs[0][1]).press('Enter');
  await tile(pairs[1][1]).press('Space');
  await click(p, 'Clear selection');
  await tile(pairs[0][1]).press('Enter');
  await tile(pairs[1][0]).press('Enter');
  await expect(area(p)).toContainText('Those do not match');
  for (const [i, [front, back]] of pairs.entries()) {
    await tile(back).press('Space');
    await tile(front).press('Enter');
    await expect(area(p)).toContainText(i + 1 + ' matched');
  }
  await expect(area(p)).toContainText('Board 2');
  await expect(board.getByRole('button')).toHaveCount(8);
  await click(p, 'Stop practice');
  await open(p, 'matching');
  await click(p, 'Timed');
  await area(p).getByLabel('Time limit').selectOption('30');
  await click(p, 'Begin practice');
  await tile(pairs[0][0]).click();
  await p.clock.fastForward(31000);
  await expect(area(p)).toContainText('Time is up');
  await expect(area(p)).toContainText('0 matched');
  await click(p, 'Stop practice');
  await open(p, 'matching');
  await click(p, 'Begin practice');
  await p.clock.fastForward(60000);
  await expect(area(p)).toContainText('Board 1');
  await click(p, 'Stop practice');
  expect(requests).toEqual([]);
});

test('matching never pads ambiguous pairs', async ({ page: p }) => {
  await deck(p, [['hablar', 'to speak'], ['conversar', 'to speak'], ...pairs.slice(0, 2)]);
  await open(p, 'matching');
  await expect(area(p)).toContainText('Choose four distinct pairs');
  await expect(area(p).getByRole('button', { name: 'Begin practice' })).toBeDisabled();
  await click(p, 'Cancel practice');
});

test('changing the accepted answer layout preserves assistance and accepts a committed paste', async ({
  page: p,
}) => {
  await deck(p, []);
  await p.getByRole('textbox', { name: 'Front', exact: true }).fill('park bench');
  await p.getByRole('textbox', { name: 'Back', exact: true }).fill('banco del parque');
  await p.getByText('Front alternatives and picture', { exact: true }).click();
  await p.getByLabel('Accepted answers, one per line').first().fill('bench');
  await click(p, 'Save card');
  await open(p, 'typed');
  await click(p, 'Begin practice');
  await input(p).fill('p');
  await area(p).getByLabel('Answer layout').selectOption('1');
  await expect(input(p)).toHaveValue('');
  await expect(area(p)).toContainText('0 of 5 entered · Errors 0');
  await input(p).evaluate((el) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/plain', 'bench');
    el.dispatchEvent(
      new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData }),
    );
  });
  await expect(area(p)).toContainText('Correct · Saved');
  await expect(area(p)).toContainText('Assisted · Errors 0');
  await click(p, 'Stop practice');
});

test('opening the linked passage and drafting an explanation restores the revealed card', async ({
  page: p,
}) => {
  await deck(p, []);
  await click(p, 'Sources');
  await p.getByText('Add article', { exact: true }).click();
  await p.getByLabel('Article title').fill('Memories');
  const text = 'De pequeños, hablábamos todos los días.';
  await p.getByLabel('Article text').fill(text);
  await click(p, 'Save article');
  await p.locator('.gg-prose').getByText(text).click();
  await click(p, 'Cards');
  await p.getByRole('textbox', { name: 'Front', exact: true }).fill(pairs[0][0]);
  await p.getByRole('textbox', { name: 'Back', exact: true }).fill(pairs[0][1]);
  await p.getByLabel('Link current passage').check();
  await click(p, 'Save card');
  await open(p, 'standard');
  await click(p, 'Begin practice');
  await expect(area(p).getByText('Ask for explanation')).toHaveCount(0);
  await click(p, 'Reveal answer');
  await click(p, 'Open source');
  await expect(p.locator('.gg-prose')).toContainText(text);
  await click(p, 'Return to practice');
  await expect(area(p)).toContainText(pairs[0][1]);
  await click(p, 'Ask for explanation');
  await expect(p.getByLabel('Subject question')).toHaveValue(/hablábamos/);
  await expect(area(p)).toContainText(pairs[0][1]);
  await click(p, 'Good');
  await expect(area(p)).toContainText('Rated Good · Saved');
  await expect(area(p)).toContainText('Assisted · Errors 0');
  await click(p, 'Stop practice');
});
