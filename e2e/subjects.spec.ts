import { test, expect, type Page } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';

const click = (p: Page, name: string) =>
  p.getByRole('button', { name, exact: true }).first().click();
async function addSubject(p: Page, name: string) {
  await p.getByLabel('New subject name').fill(name);
  await click(p, 'Create subject');
  await expect(p.locator('.gg-top b')).toHaveText(name);
}
const question = 'Help me get started with this proof. Keep the solution hidden.';
const original = 'I can see the picture, but I need help setting up the proof.';
const correction =
  'Setting up the proof is manageable now. Comparing coefficients is still difficult.';
async function ask(p: Page, q = question) {
  await p.getByLabel('Subject question').fill(q);
  await click(p, 'Ask subject tutor');
  await expect(p.locator('.gg-chat article')).toContainText(q);
}
async function verifyRequest(p: Page, expected?: string) {
  const request = await p.evaluate(async () => {
    const path = '/src/tutor/runtime.ts';
    const { tutorRuntime } = (await import(path)) as typeof import('../src/tutor/runtime');
    return tutorRuntime.lastRequest;
  });
  expect(request?.sourceContext.title).toBe('Polynomial spaces');
  expect(request?.pageContext.pageNumber).toBe(6);
  expect(request?.pageContext.text).toContain('polynomials');
  const observations = request?.subjectContext?.observations;
  expect(observations?.map((n) => n.text)).toEqual(expected ? [expected] : []);
  if (expected) expect(observations?.[0].location).toContain('PDF p. 6');
  expect(JSON.stringify(request)).not.toMatch(/HIDDEN_AC01|UNRELATED_AC01/);
  return request;
}
async function records(p: Page) {
  return p.evaluate(async () => {
    const path = '/src/subjects/store.ts';
    const { listSubjects } = (await import(path)) as typeof import('../src/subjects/store');
    return (await listSubjects()).map((s) => ({
      id: s.id,
      rev: s.rev,
      name: s.name,
      notes: s.notes,
      attempts: s.attempts,
      cards: s.cards,
      anchors: s.concepts[0]?.anchors,
    }));
  });
}
async function restore(p: Page, file: string, buffer: Buffer) {
  await p.goto('/#reader');
  await click(p, 'Subjects');
  await p.getByLabel('Import subject').setInputFiles(file);
  await expect(p.locator('.gg-top b')).toHaveText('Algebra');
  await p.getByRole('button', { name: 'Read', exact: true }).last().click();
  await p
    .getByLabel('Reconnect original')
    .setInputFiles({ name: 'moved.pdf', mimeType: 'application/pdf', buffer });
  await p.locator('.gg-reader input[type=number]').fill('6');
  await expect(p.locator('.textLayer')).toContainText('polynomials');
}
test('AC-01 subject selection, evidence, return, correction, clean restoration and permission changes', async ({
  page: p,
  browser,
}, info) => {
  await p.goto('/#reader');
  await p
    .getByTestId('bundle-input')
    .setInputFiles('phase2_harness/harness/fixtures/legacy.autodidaction');
  await expect(p.getByLabel('Page number')).toHaveValue('6');
  await click(p, 'Subjects');
  await addSubject(p, 'Unrelated');
  await click(p, 'Notes');
  await p.getByLabel('Observation', { exact: true }).fill('UNRELATED_AC01');
  await click(p, 'Preview note');
  await click(p, 'Approve note');
  await expect(p.locator('.gg-library article strong')).toHaveText('UNRELATED_AC01');
  await addSubject(p, 'Algebra');
  await click(p, 'Add open textbook');
  await expect(p.locator('.gg-reader .textLayer')).toContainText('linearly independent');
  await click(p, 'Concepts');
  await p.getByLabel('Concept name', { exact: true }).fill('Linear independence');
  await p.getByLabel('Include current passage').check();
  await click(p, 'Create concept');
  await expect(p.getByText('Current passage linked')).toBeVisible();
  await click(p, 'Notes');
  await p.getByLabel('Observation', { exact: true }).fill(original);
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
  doc.getPage(5).drawText('Solution: HIDDEN_AC01', { x: 45, y: 730, size: 13 });
  const raw = Buffer.from(await doc.save());
  await p.getByLabel('Add PDF or learning file').setInputFiles({
    name: 'polynomials.pdf',
    mimeType: 'application/pdf',
    buffer: raw,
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
  const baseURL = new URL(p.url()).origin;
  const before = await records(p);
  const algebra = before.find((s) => s.name === 'Algebra')!;
  expect(algebra.attempts).toEqual([]);
  expect(algebra.notes).toHaveLength(1);
  expect(algebra.anchors?.map((a) => a.page)).toEqual([6, 6]);
  expect(algebra.anchors?.[0].source).not.toEqual(algebra.anchors?.[1].source);
  await ask(p);
  const first = await verifyRequest(p, original);
  await expect(p.locator('.gg-chat')).toContainText(
    'set up a linear combination of the polynomials',
  );
  await ask(p, 'Why did you suggest that?');
  await expect(p.locator('.gg-chat')).toContainText(
    'The most relevant observation supplied for Linear independence',
  );
  expect(await verifyRequest(p, original)).toEqual(first);
  await p.getByText('Why this suggestion?', { exact: true }).click();
  await expect(p.locator('.gg-chat details')).toContainText(original);
  await click(p, 'Open evidence');
  await expect(p.locator('.gg-reader .textLayer')).toContainText('linearly independent');
  await expect(p.locator('.gg-reader input[type=number]')).toHaveValue('6');
  await click(p, 'Back to passage');
  await expect(p.locator('.gg-reader .textLayer')).toContainText('polynomials');
  await expect(p.locator('.gg-reader input[type=number]')).toHaveValue('6');
  await ask(p, 'Suggest a related proof exercise without starting it.');
  await expect(p.locator('.gg-chat')).toContainText('Try this proof exercise.');
  await verifyRequest(p, original);
  expect(await records(p)).toEqual(before);
  await click(p, 'Notes');
  await p.getByText('Correct or withdraw', { exact: true }).click();
  await p.getByLabel('Correction', { exact: true }).fill(correction);
  await click(p, 'Save correction');
  await expect(p.locator('.gg-library article strong')).toHaveText(correction);
  await p.getByText('Origin and history', { exact: true }).click();
  await expect(p.locator('.gg-library article')).toContainText('Original · ' + original);
  await ask(p);
  const revised = await verifyRequest(p, correction);
  expect(JSON.stringify(revised)).not.toContain(original);
  await expect(p.locator('.gg-chat')).toContainText('Practice the coefficient step');
  const corrected = (await records(p)).find((s) => s.name === 'Algebra')!;
  expect(corrected.notes[0]).toMatchObject({ text: original, corrections: [correction] });
  expect(corrected.attempts).toEqual([]);
  await click(p, 'Sources');
  const second = p.waitForEvent('download');
  await click(p, 'Export subject');
  const correctedFile = info.outputPath('corrected.subject');
  await (await second).saveAs(correctedFile);
  const after = await browser.newPage({ baseURL });
  try {
    await restore(after, correctedFile, raw);
    await ask(after);
    await verifyRequest(after, correction);
    const restored = (await records(after))[0];
    expect(restored.notes).toEqual(corrected.notes);
    expect(restored.anchors).toEqual(algebra.anchors);
    expect(restored.attempts).toEqual([]);
  } finally {
    await after.close();
  }
  const other = await browser.newPage({ baseURL });
  try {
    await restore(other, file, raw);
    await ask(other);
    await verifyRequest(other, original);
    await expect(other.locator('.gg-chat')).toContainText('setting up the proof');
    await click(other, 'Withhold');
    await expect(other.getByRole('button', { name: 'Allow', exact: true })).toBeVisible();
    await other.reload();
    await other
      .getByLabel('Reconnect original')
      .setInputFiles({ name: 'moved.pdf', mimeType: 'application/pdf', buffer: raw });
    await expect(other.locator('.textLayer')).toContainText('polynomials');
    await ask(other);
    await verifyRequest(other);
    await expect(other.locator('.gg-chat')).toContainText('linear combination of the polynomials');
    await expect(other.locator('.gg-chat')).not.toContainText('setting up the proof');
  } finally {
    await other.close();
  }
  const saved = await records(p);
  // Hold a reply until the unrelated subject owns the view, even if the
  // provider ignores cancellation. The mock is scoped to this test page.
  await p.evaluate(async () => {
    const path = '/src/tutor/runtime.ts';
    const { tutorRuntime } = (await import(path)) as typeof import('../src/tutor/runtime');
    tutorRuntime.mock.respond = () =>
      new Promise((resolve) => {
        Object.assign(window, { finishDelayed: () => resolve({ message: 'STALE_AC01' }) });
      });
  });
  await p.getByLabel('Subject question').fill(question);
  await click(p, 'Ask subject tutor');
  await p.waitForFunction(() => 'finishDelayed' in window);
  await p.getByLabel('Study subject').selectOption({ label: 'Unrelated' });
  await expect(p.locator('.gg-top b')).toHaveText('Unrelated');
  await p.evaluate(async () => {
    (window as Window & typeof globalThis & { finishDelayed: () => void }).finishDelayed();
    await new Promise(requestAnimationFrame);
  });
  await expect(p.locator('.gg-chat')).not.toContainText('STALE_AC01');
  expect(await records(p)).toEqual(saved);
  await click(p, 'Textbooks');
  await expect(p.getByLabel('Page number')).toHaveValue('6');
});
