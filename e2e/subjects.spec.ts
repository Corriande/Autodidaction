import { test, expect, type Page } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';

const click = (p: Page, name: string) =>
  p.getByRole('button', { name, exact: true }).first().click();
async function addSubject(p: Page, name: string) {
  await p.getByLabel('New subject name').fill(name);
  await click(p, 'Create subject');
  await expect(p.locator('.gg-top b')).toHaveText(name);
}
test('subject selection, clean two-source restoration and permission changes', async ({
  page: p,
  browser,
}, info) => {
  await p.goto('/');
  await p
    .getByTestId('bundle-input')
    .setInputFiles('phase2_harness/harness/fixtures/legacy.autodidaction');
  await expect(p.getByLabel('Page number')).toHaveValue('6');
  await click(p, 'Subjects');
  await addSubject(p, 'Unrelated');
  await addSubject(p, 'Algebra');
  await click(p, 'Add open textbook');
  await expect(p.locator('.gg-reader .textLayer')).toContainText('linearly independent');
  await click(p, 'Concepts');
  await p.getByLabel('Concept name', { exact: true }).fill('Linear independence');
  await p.getByLabel('Include current passage').check();
  await click(p, 'Create concept');
  await expect(p.getByText('Current passage linked')).toBeVisible();
  await click(p, 'Notes');
  await p
    .getByLabel('Observation', { exact: true })
    .fill('I can see the picture, but I need help setting up the proof.');
  await p.getByLabel('Related concept').selectOption({ label: 'Linear independence' });
  await click(p, 'Preview note');
  await click(p, 'Approve note');
  await expect(p.getByText('I can see the picture', { exact: false }).first()).toBeVisible();
  await click(p, 'Sources');
  const doc = await PDFDocument.create();
  doc.setTitle('Polynomial spaces');
  for (let i = 0; i < 6; i++)
    doc
      .addPage()
      .drawText(i === 5 ? 'Prove linear independence of these polynomials.' : 'Introduction', {
        x: 45,
        y: 760,
        size: 17,
      });
  await p.getByLabel('Add PDF or learning file').setInputFiles({
    name: 'polynomials.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from(await doc.save()),
  });
  await expect(p.locator('.gg-reader strong')).toHaveText('Polynomial spaces');
  await p.locator('.gg-reader input[type=number]').fill('6');
  await expect(p.locator('.gg-reader .textLayer')).toContainText('polynomials');
  await click(p, 'Concepts');
  await click(p, 'Link current passage');
  await expect(p.getByText('Current passage linked')).toBeVisible();
  await p.reload();
  await expect(p.locator('.gg-reader .textLayer')).toContainText('polynomials');
  await p.screenshot({ path: 'artifacts/gg-books.png' });
  const save = p.waitForEvent('download');
  await click(p, 'Export subject');
  const file = info.outputPath('algebra.subject');
  await (await save).saveAs(file);
  const other = await browser.newPage({ baseURL: 'http://127.0.0.1:5173' });
  try {
    await other.goto('/');
    await click(other, 'Subjects');
    await other.getByLabel('Import subject').setInputFiles(file);
    await expect(other.locator('.gg-top b')).toHaveText('Algebra');
    await other.getByRole('button', { name: 'Read', exact: true }).last().click();
    await other.locator('.gg-reader input[type=number]').fill('6');
    await expect(other.locator('.textLayer')).toContainText('polynomials');
    const ask = async () => {
      await other
        .getByLabel('Subject question')
        .fill('Help me get started with this proof. Keep the solution hidden.');
      await click(other, 'Ask subject tutor');
    };
    await ask();
    await expect(other.locator('.gg-chat')).toContainText('setting up the proof');
    await click(other, 'Withhold');
    await expect(other.getByRole('button', { name: 'Allow', exact: true })).toBeVisible();
    await other.reload();
    await expect(other.locator('.textLayer')).toContainText('polynomials');
    await ask();
    await expect(other.locator('.gg-chat')).not.toContainText('setting up the proof');
  } finally {
    await other.close();
  }
  await click(p, 'Textbooks');
  await expect(p.getByLabel('Page number')).toHaveValue('6');
});
