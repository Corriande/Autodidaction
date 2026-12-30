import { test, expect, type Page } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';
import { readFile } from 'node:fs/promises';
import { strFromU8, unzipSync } from 'fflate';
const click = (p: Page, name: string) =>
  p.getByRole('button', { name, exact: true }).first().click();
test('AC03 corrected article and PDF cards share an offline deck, distinct evidence and an approved due reason', async ({
  page: p,
  browser,
}, info) => {
  p.setDefaultTimeout(8500);
  await p.goto('/#reader');
  await click(p, 'Subjects');
  await p.getByLabel('New subject name').fill('Connections');
  await click(p, 'Create subject');
  await p.getByText('Add article', { exact: true }).click();
  const rows = [
    'De pequeños, hablábamos todos los días.',
    'Se sentó en un banco del parque.',
    'Me di cuenta de que faltaba algo.',
  ];
  await p.getByLabel('Article text').fill(rows.join(' '));
  await click(p, 'Save article');
  await click(p, 'Prepare');
  await click(p, 'Analyze passage');
  const h = p.locator('[data-word="hablábamos"]');
  await h.locator('summary').click();
  await h.getByLabel('Keep').selectOption('study');
  await h.getByLabel('Grammar', { exact: true }).fill('pretérito imperfecto de indicativo');
  await click(p, 'Review changes (1)');
  await click(p, 'Approve selection');
  await expect(p.getByText('Saved your selected changes.')).toBeVisible();
  while (await p.getByRole('button', { name: 'More suggestions' }).isVisible())
    await click(p, 'More suggestions');
  await expect(h).toContainText('pretérito imperfecto de indicativo');
  const approved = async (front: string) => {
    await click(p, 'Generate');
    await click(p, 'Create draft');
    await expect(p.getByRole('textbox', { name: 'Front', exact: true })).toHaveValue(front);
    await p.getByLabel('Destination decks').fill('Combined');
    await click(p, 'Approve selected cards');
    await expect(p.getByText('1 cards added.')).toBeVisible();
  };
  for (const [i, name] of ['hablábamos', 'banco del parque', 'darse cuenta de'].entries()) {
    await click(p, rows[i]);
    await approved(name);
  }
  await click(p, 'Sources');
  const doc = await PDFDocument.create();
  doc.addPage().drawText('Linear independence of polynomials.', { x: 60, y: 720, size: 15 });
  await p.getByLabel('Add PDF or learning file').setInputFiles({
    name: 'proof.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from(await doc.save()),
  });
  await expect(p.locator('.textLayer')).toContainText('polynomials');
  await approved('What condition tests linear independence?');
  await click(p, 'Cards');
  const play = async (mode: string) => {
    await p.getByLabel('Practice mode').selectOption(mode);
    await click(p, 'Open practice');
    await click(p, 'Begin practice');
  };
  await play('matching');
  await click(p, 'hablábamos');
  await click(p, 'we used to speak');
  await expect(p.locator('.gg-choices').getByRole('button', { name: 'hablábamos' })).toBeDisabled();
  for (const [i, [front, back]] of [
    ['banco del parque', 'park bench'],
    ['darse cuenta de', 'to realize'],
    [
      'What condition tests linear independence?',
      'A linear combination equals zero only when every coefficient is zero.',
    ],
  ].entries()) {
    await click(p, front);
    await click(p, back);
    await expect(p.locator('.gg-stage')).toContainText(i + 2 + ' matched');
  }
  await click(p, 'Stop practice');
  await play('typed');
  await p.getByRole('textbox', { name: 'Type your answer' }).press('x');
  await expect(p.getByRole('textbox', { name: 'Type your answer' })).toHaveValue('');
  await click(p, 'Show hint');
  await p.getByRole('textbox', { name: 'Type your answer' }).fill('hablábamos');
  await expect(p.locator('.gg-stage')).toContainText('Assisted');
  await expect(p.locator('.gg-stage')).toContainText('Saved');
  await p.screenshot({ path: 'artifacts/gg-play.png' });
  await click(p, 'Stop practice');
  await p.getByLabel('Subject question').fill('What should I practice next, and why?');
  await click(p, 'Ask subject tutor');
  await expect(p.locator('.gg-chat')).toContainText('Typed production');
  await expect(p.locator('.gg-chat')).toContainText('1 error');
  await click(p, 'Evidence');
  const typed = p.locator('.gg-library article').filter({ hasText: 'Typed production' });
  await expect(typed).toContainText('Back → front · assisted');
  await expect(
    p.locator('.gg-library article').filter({ hasText: 'Recognition' }).first(),
  ).toContainText('unassisted');
  await typed.getByText('Approve review').click();
  await expect(p.getByText('Review scheduled.')).toBeVisible();
  await click(p, 'Sources');
  const download = p.waitForEvent('download');
  await click(p, 'Export subject');
  const file = info.outputPath('all.subject');
  await (await download).saveAs(file);
  const payload = strFromU8(unzipSync(await readFile(file))['subject.json']);
  expect(rows.every((row) => payload.includes(row))).toBe(false);
  expect(payload).toContain('"locatorOnly":true');
  const q = await browser.newPage({ baseURL: new URL(p.url()).origin });
  try {
    await q.goto('/#reader');
    await click(q, 'Subjects');
    await q.getByLabel('Import subject').setInputFiles(file);
    await click(q, 'Review');
    await expect(q.locator('.gg-library')).toContainText('Typed production');
    await click(q, 'Evidence');
    await expect(q.locator('summary').filter({ hasText: 'Typed recall' })).toHaveCount(1);
    await expect(q.locator('summary').filter({ hasText: 'Recognition' })).toHaveCount(4);
    await click(q, 'Cards');
    await click(q, 'Open practice');
    await click(q, 'Begin practice');
    await click(q, 'Reveal answer');
    await click(q, 'Open source');
    await q.getByLabel('Reconnect original').setInputFiles({
      name: 'moved.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from(rows.join(' ')),
    });
    await expect(q.getByRole('button', { name: rows[0] })).toHaveAttribute('aria-pressed', 'true');
    await click(q, 'Return to practice');
    await expect(q.locator('.gg-stage')).toContainText('we used to speak');
  } finally {
    await q.close();
  }
});
