import { test, expect } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';
test('mixed practice hides the solution and resumes a proof without grading a discussion', async ({
  page: p,
}) => {
  const button = (name: string) => p.getByRole('button', { name, exact: true });
  const tab = p.locator('.gg-library');
  const pdf = await PDFDocument.create();
  const question = 'Prove that two nonzero orthogonal vectors are independent.';
  const answer = 'SECRET_PROOF';
  const page = pdf.addPage();
  page.drawText('Exercise 1. ' + question, { x: 25, y: 720, size: 14 });
  page.drawText('Solution 1. ' + answer, { x: 25, y: 665, size: 14 });
  const requests: string[] = [];
  await p.route('**/api/provider/respond', async (r) => {
    requests.push(r.request().postData() ?? '');
    await r.fulfill({ json: { message: 'Start from the definition.', proposals: [] } });
  });
  await p.goto('/#reader');
  await button('Subjects').click();
  await p.getByLabel('New subject name').fill('Algebra');
  await button('Create subject').click();
  await p
    .getByLabel('Add PDF or learning file')
    .setInputFiles({
      name: 'proof.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from(await pdf.save()),
    });
  await expect(p.locator('.gg-reader .textLayer')).toContainText('Exercise 1.');
  await button('Cards').click();
  await p.getByLabel('Front', { exact: true }).fill('Span');
  await p.getByLabel('Back', { exact: true }).fill('All linear combinations');
  await button('Save card').click();
  await expect(p.getByText('Card added.')).toBeVisible();
  await button('Evidence').click();
  await tab.getByText('Mixed practice', { exact: true }).click();
  await button('Start mixed session').click();
  await expect(tab).toContainText('No available attempts yet.');
  await expect(p.locator('.gg')).not.toContainText(answer);
  await expect(tab).not.toContainText('All linear combinations');
  await button('Reveal card').click();
  await expect(tab).toContainText('All linear combinations');
  await expect(tab).toContainText('No available attempts yet.');
  await button('Good').click();
  await expect(tab).toContainText(question);
  const draft = 'Suppose a linear combination vanishes.';
  await p.getByLabel('Your solution').fill(draft);
  await button('Show strategy').click();
  await expect(tab).toContainText('Write down the assumptions');
  await p.reload();
  await button('Evidence').click();
  await expect(p.getByLabel('Your solution')).toHaveValue(draft);
  await expect(p.getByLabel('I used help')).toBeChecked();
  await expect(p.locator('.gg')).not.toContainText(answer);
  await expect(tab.getByText(/Self-assessment · front/)).toHaveCount(1);
  await p.getByLabel('My assessment').selectOption({ label: 'Needs practice' });
  await button('Submit problem').click();
  await expect(tab).toContainText('Needs practice with help');
  await expect(tab).toContainText('Approval creates a dedicated review concept');
  await button('Approve review').first().click();
  await expect(p.getByText('Review scheduled.')).toBeVisible();
  await button('Review').click();
  await expect(tab).toContainText('Needs practice with help');
  await expect(tab).toContainText('Priority 0.90');
  expect(requests).toEqual([]);
});
