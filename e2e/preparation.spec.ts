import { test, expect, type Page } from '@playwright/test';
const a =
  'Quiero hablar con mi vecina. Cuando era niño, jugaba en el parque. Encontré una brújula en el cajón.';
const b =
  'De pequeños, hablábamos todos los días. Hablamos por teléfono. Ayer hablamos por teléfono. Me di cuenta de que faltaba algo. Antes jugaba aquí cada tarde. El desenlace sorprendió al público. Se sentó en un banco del parque.';
const click = (p: Page, name: string) =>
  p.getByRole('button', { name, exact: true }).first().click();
const hit = (p: Page, w: string) => p.locator('[data-word="' + w + '"]');
async function prepare(p: Page) {
  await p
    .getByLabel('Subject question')
    .fill('Prepare me to read this article. Show the most useful things first.');
  await click(p, 'Ask subject tutor');
  await expect(p.locator('.gg-chat')).toContainText('The Prepare panel is ready');
  await click(p, 'Analyze passage');
  await expect(p.locator('.gg-library')).toContainText('segments verified');
  const more = p.getByRole('button', { name: 'More suggestions' });
  while (await more.isVisible()) await more.click();
}
async function paste(p: Page, title: string, text: string) {
  await click(p, 'Sources');
  await p.getByText('Add article', { exact: true }).click();
  await p.getByLabel('Article title').fill(title);
  await p.getByLabel('Article text').fill(text);
  await click(p, 'Save article');
  await expect(p.locator('.gg-reader strong')).toHaveText(title);
  await prepare(p);
}
async function choose(p: Page, w: string, mode: string) {
  const word = hit(p, w);
  await word.locator('summary').first().click();
  await word.getByLabel('Keep').selectOption(mode);
}
async function approve(p: Page) {
  await p.getByRole('button', { name: /Review changes/ }).click();
  await click(p, 'Approve selection');
  await expect(p.getByText('Saved your selected changes.')).toBeVisible();
}
test('prepare the same article as knowledge grows, correct a use and transfer without either article', async ({
  page: p,
  browser,
}, info) => {
  test.setTimeout(95000);
  p.setDefaultTimeout(5000);
  await p.goto('/#reader');
  await p.evaluate(() =>
    sessionStorage.setItem('autodidaction:test-clock', '2025-01-01T00:00:00.000Z'),
  );
  await p.reload();
  await click(p, 'Subjects');
  await p.getByLabel('New subject name').fill('Spanish');
  await click(p, 'Create subject');
  await paste(p, 'B', b);
  await expect(hit(p, 'hablábamos')).toContainText('unassessed');
  await paste(p, 'A', a);
  await choose(p, 'hablar', 'familiar');
  await choose(p, 'jugaba', 'grammar');
  await choose(p, 'era', 'sentence');
  await hit(p, 'brújula').locator('summary').click();
  await hit(p, 'brújula').getByText('Decline', { exact: true }).click();
  await approve(p);
  await click(p, 'Goals');
  await p.getByLabel('Goal title').fill('Habitual past actions');
  await p.getByRole('checkbox', { name: /imperfect indicative/ }).check();
  await click(p, 'Add goal');
  await expect(p.locator('.gg-library')).toContainText('Habitual past actions');
  await click(p, 'Sources');
  await click(p, 'Read');
  await prepare(p);
  await expect(hit(p, 'hablábamos')).toContainText('Familiar lemma');
  await expect(hit(p, 'hablábamos')).toContainText('Unregistered form');
  await click(p, 'Bank');
  await expect(p.locator('.gg-library')).not.toContainText('brújula');
  await p.getByText('Add an entry', { exact: true }).click();
  for (const w of [
    'me',
    'dar',
    'cuenta',
    'de',
    'que',
    'faltar',
    'algo',
    'antes',
    'jugar',
    'aquí',
    'cada',
    'tarde',
    'banco',
  ]) {
    if (w === 'banco') await p.getByLabel('Registration').selectOption('study');
    await p.getByLabel('Lemma', { exact: true }).fill(w);
    if (w === 'banco') await p.getByLabel('Meaning', { exact: true }).fill('financial institution');
    await click(p, 'Save entry');
    await expect(p.getByLabel('Lemma', { exact: true })).toHaveValue('');
  }
  await click(p, 'Review');
  await p.getByLabel('Review concept').selectOption({ label: 'imperfect indicative' });
  await p.getByLabel('Review reason').fill('Contrast earlier uses');
  await click(p, 'Add review');
  // The editable textarea already contains the reason. Wait for the committed schedule.
  await expect(
    p.locator('.gg-library article').filter({ hasText: 'Contrast earlier uses' }),
  ).toBeVisible();
  await p.evaluate(() =>
    sessionStorage.setItem('autodidaction:test-clock', '2025-01-12T00:00:00.000Z'),
  );
  await p.reload();
  await prepare(p);
  await expect(hit(p, 'jugaba')).toContainText('Review due');
  await expect(hit(p, 'jugaba')).toContainText('Your goal');
  await expect(hit(p, 'banco')).toContainText('New sense');
  await expect(p.locator('.gg-library')).toContainText('darse cuenta de');
  await choose(p, 'jugaba', 'sentence');
  await hit(p, 'jugaba').getByText('Read here').click();
  await approve(p);
  await p.getByLabel('Subject question').fill('Why is this sentence useful?');
  await click(p, 'Ask subject tutor');
  await expect(p.locator('.gg-chat')).toContainText('repeated past action');
  await p.getByLabel('Show annotations').uncheck();
  const saved = p.getByRole('button', { name: 'Antes jugaba aquí cada tarde.' });
  await expect(saved).toHaveAttribute('aria-pressed', 'true');
  await p.getByLabel('Show annotations').check();
  await p.screenshot({ path: 'artifacts/gg-reading.png' });
  await choose(p, 'Hablamos', 'correction');
  await hit(p, 'Hablamos').getByLabel('Grammar', { exact: true }).fill('present indicative');
  await approve(p);
  await click(p, 'Analyze passage');
  await expect(p.locator('.gg-library')).toContainText('1 reused');
  await expect(hit(p, 'Hablamos')).toContainText('present indicative');
  await expect(hit(p, 'hablamos')).toContainText('preterite indicative');
  await click(p, 'Bank');
  await p.getByText('Export vocabulary', { exact: true }).click();
  await p.getByRole('checkbox', { name: /Antes jugaba/ }).check();
  const save = p.waitForEvent('download');
  await click(p, 'Download bank');
  const file = info.outputPath('spanish.subject');
  await (await save).saveAs(file);
  const other = await browser.newPage({ baseURL: new URL(p.url()).origin });
  try {
    await other.goto('/#reader');
    await click(other, 'Subjects');
    await other.getByLabel('Import subject').setInputFiles(file);
    await expect(other.locator('.gg-top b')).toContainText('Vocabulary');
    await expect(other.getByRole('button', { name: 'Read', exact: true })).toHaveCount(0);
    await paste(other, 'C', 'De niños, hablábamos en el banco del parque.');
    await expect(hit(other, 'hablábamos')).toContainText('Familiar lemma');
    await expect(hit(other, 'banco')).toContainText('New sense');
  } finally {
    await other.close();
  }
});

test('narrow workspace keeps keyboard focus and reading position through a filtered chat request', async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 830, height: 700 });
  await p.goto('/#reader');
  await click(p, 'Subjects');
  await p.getByLabel('New subject name').fill('Reading');
  await p.getByLabel('New subject name').press('Enter');
  await p.getByText('Add article', { exact: true }).click();
  await p.getByLabel('Article text').fill(b);
  await click(p, 'Save article');
  const sentence = p.getByRole('button', { name: 'De pequeños, hablábamos todos los días.' });
  await sentence.focus();
  await p.keyboard.press('Enter');
  await expect(sentence).toBeFocused();
  await click(p, 'Tutor');
  await p.getByLabel('Subject question').fill('Show only unfamiliar conjugations.');
  await click(p, 'Ask subject tutor');
  await click(p, 'Analyze passage');
  await expect(p.getByRole('combobox', { name: 'Show', exact: true })).toHaveValue('Conjugations');
  await expect(hit(p, 'hablábamos')).toBeVisible();
  await expect(hit(p, 'banco')).toHaveCount(0);
  await p.addStyleTag({
    content: '.gg :is(button,input,textarea,select,label,p,small) {font-size: 20px !important}',
  });
  await expect(
    p.locator('.gg-library').evaluate((el) => el.scrollWidth <= el.clientWidth + 2),
  ).resolves.toBe(true);
  await click(p, 'Reader');
  await expect(sentence).toHaveAttribute('aria-pressed', 'true');
  await p.screenshot({ path: 'artifacts/gg-narrow.png' });
});
