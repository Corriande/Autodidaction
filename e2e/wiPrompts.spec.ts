import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
const press = (p: Page, name: string) =>
  p.getByRole('button', { name, exact: true }).first().press('Enter');
const hit = (p: Page, w: string) => p.locator('[data-word="' + w + '"]');
async function spanish(p: Page) {
  p.setDefaultTimeout(5500);
  await p.goto('/');
  await p.getByLabel('New subject', { exact: true }).fill('Spanish');
  await press(p, 'Create subject');
  await expect(p.getByText('Add article', { exact: true })).toBeVisible();
}
async function add(p: Page, title: string, text: string) {
  await p.getByText('Add article', { exact: true }).press('Enter');
  await p.getByLabel('Article title').fill(title);
  await p.getByLabel('Article text').fill(text);
  await press(p, 'Save article');
  await expect(p.locator('.gg-reader strong')).toHaveText(title);
  await p
    .getByLabel('Subject question')
    .fill('Prepare me to read this article. Show the most useful things first.');
  await press(p, 'Ask subject tutor');
  await press(p, 'Analyze passage');
  await expect(p.locator('.gg-library')).toContainText('segments verified');
}
async function save(p: Page, w: string, mode: string) {
  const row = hit(p, w);
  await row.locator('summary').first().press('Enter');
  if (!mode) {
    await row.getByText('Decline', { exact: true }).press('Enter');
    return;
  }
  await row.getByLabel('Keep').selectOption(mode);
  if (mode === 'sentence') await row.getByText('Read here').press('Enter');
  await p.getByRole('button', { name: /Review changes/ }).press('Enter');
  await press(p, 'Approve selection');
  await expect(p.getByText('Saved your selected changes.')).toBeVisible();
}
async function stored(p: Page) {
  return p.evaluate(async () => {
    const path = '/src/subjects/store.ts';
    const { listSubjects } = (await import(path)) as typeof import('../src/subjects/store');
    return (await listSubjects())[0]!;
  });
}
async function articles(p: Page) {
  await spanish(p);
  await add(p, 'A', 'Tengo tiempo para leer.');
  await save(p, 'Tengo', 'familiar');
  await press(p, 'Sources');
  await add(
    p,
    'B',
    'Ayer tuve tiempo para leer. Hablamos por teléfono. Ayer hablamos por teléfono.',
  );
  const row = hit(p, 'tuve');
  await expect(row).toContainText('Familiar lemma');
  await expect(row).toContainText('Unregistered form');
  await press(p, 'Show local priorities');
  await expect(row).toContainText('Reading priority');
}
test('J03 · Spanish, a single approved sentence and card, reverse assisted recall', async ({
  page: p,
}, info) => {
  const calls: string[] = [];
  p.on('request', (r) => {
    if (r.url().includes('/api/provider/') && r.method() === 'POST') calls.push(r.url());
  });
  await articles(p);
  await hit(p, 'tuve').scrollIntoViewIfNeeded();
  await p.screenshot({ path: info.outputPath('j03-tuve.png') });
  await save(p, 'tuve', 'sentence');
  await expect(p.getByRole('button', { name: 'Ayer tuve tiempo para leer.' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await press(p, 'Cards');
  expect((await stored(p)).cards).toHaveLength(0);
  await press(p, 'Generate from study material');
  await p.getByLabel('Draft from').selectOption('note');
  await p.getByLabel('Observation or sentence').selectOption({ index: 1 });
  await press(p, 'Create draft');
  await expect(p.getByLabel('Include card 1')).toBeChecked();
  expect((await stored(p)).cards).toHaveLength(0);
  await press(p, 'Approve selected cards');
  await expect(p.getByText('1 cards added.')).toBeVisible();
  const s = await stored(p);
  expect(s.notes.filter((n) => n.kind === 'sentence')).toHaveLength(1);
  expect(s.cards).toHaveLength(1);
  expect(s.cards[0]?.anchor?.quote).toBe('Ayer tuve tiempo para leer.');
  await p.goto('/#sources');
  await expect(p.getByRole('button', { name: 'Export library' })).toBeEnabled();
  const download = p.waitForEvent('download');
  await press(p, 'Export library');
  const file = info.outputPath('approved.library');
  await (await download).saveAs(file);
  await p.getByLabel('Import learning file', { exact: true }).setInputFiles(file);
  await press(p, 'Open as separate library');
  await expect(p.getByText(/Disconnected/).first()).toBeVisible();
  await p.goto('/#subjects');
  await press(p, 'Spanish');
  await press(p, 'Cards');
  await p.getByLabel('Practice mode').selectOption('typed');
  await expect(p.getByLabel('Prompt side')).toHaveValue('back');
  await press(p, 'Open practice');
  await press(p, 'Begin practice');
  const playing = p.getByRole('region', { name: 'Card practice' });
  await expect(playing).toContainText('I had');
  await expect(playing).not.toContainText('tuve');
  await press(p, 'Show hint');
  await playing.getByLabel('Type your answer').fill('tuve');
  await expect(playing).toContainText('Correct · Saved');
  await expect(playing).toContainText('Assisted');
  const after = await stored(p);
  expect(after.attempts).toMatchObject([
    { assisted: true, cardResult: { mode: 'typed', side: 'back', errors: 0 } },
  ]);
  expect(after.sources.find((source) => source.title === 'B')?.detached).toBeTruthy();
  expect(calls).toEqual([]);
  await p.screenshot({ path: info.outputPath('j03-assisted.png') });
  await p.goto('/#sources');
  await expect(p.getByText(/Disconnected/).first()).toBeVisible();
  const connect = (text: string) =>
    p
      .getByLabel('Connect files', { exact: true })
      .setInputFiles({ name: 'moved.txt', mimeType: 'text/plain', buffer: Buffer.from(text) });
  await connect('wrong edition');
  await expect(p.getByText(/Changed or unknown edition/)).toBeVisible();
  await connect('Ayer tuve tiempo para leer. Hablamos por teléfono. Ayer hablamos por teléfono.');
  await expect(p.getByText(/Connected for this tab/)).toBeVisible();
  await press(p, 'Prepare reading');
  await press(p, 'Analyze passage');
  await expect(hit(p, 'tuve')).toContainText('Familiar lemma');
  expect((await stored(p)).attempts).toHaveLength(1);
  expect(calls).toEqual([]);
});
for (const mode of ['form', ''])
  test(
    'J03 · ' + (mode || 'decline') + ' reuses analysis without generating cards',
    async ({ page: p }) => {
      await articles(p);
      await save(p, 'tuve', mode);
      await press(p, 'Analyze passage');
      await expect(p.locator('.gg-library')).toContainText('1 reused');
      if (mode) await expect(hit(p, 'tuve')).toHaveCount(0);
      expect((await stored(p)).cards).toHaveLength(0);
    },
  );
test('J09 · preview, scope, reset, rollback and reimport into an empty session', async ({
  page: p,
  browser,
}, info) => {
  const calls: string[] = [];
  p.on('request', (r) => {
    if (r.url().includes('/api/provider/') && r.method() === 'POST') calls.push(r.url());
  });
  await spanish(p);
  await p.goto('/#settings');
  const open = async () => {
    await p.getByText('Advanced wording and local preview').press('Enter');
    await p.getByLabel('Teaching fragment').selectOption('P02');
  };
  await open();
  const wording = p.getByLabel('Custom wording');
  const apply = async () => {
    await press(p, 'Apply teaching settings');
    await expect(p.getByText(/Teaching settings saved/)).toBeVisible();
  };
  const fragment = 'Ask where I got stuck, then give a concrete example.';
  await wording.fill(fragment);
  await expect(p.getByText('Effective wording').locator('..')).toContainText(fragment);
  await press(p, 'Discard preview');
  await expect(wording).toHaveValue('');
  await wording.fill(fragment);
  await apply();
  await p.getByText('Versions and sharing').press('Enter');
  const download = p.waitForEvent('download');
  await press(p, 'Export preview as preset');
  const file = info.outputPath('clean.json');
  await (await download).saveAs(file);
  expect(JSON.parse(await readFile(file, 'utf8'))).toEqual({
    format: 'autodidaction-tutor',
    version: 1,
    scope: 'global',
    defaults: 1,
    edits: { P02: fragment },
  });
  await p.getByRole('combobox', { name: 'Scope', exact: true }).selectOption({ label: 'Spanish' });
  await open();
  await expect(p.getByText('Effective wording').locator('..')).toContainText(fragment);
  await wording.fill('Use a single short example.');
  await apply();
  await p.goto('/#subjects');
  await p.goto('/#settings');
  await p.getByRole('combobox', { name: 'Scope', exact: true }).selectOption({ label: 'Spanish' });
  await open();
  await expect(wording).toHaveValue('Use a single short example.');
  await press(p, 'Reset fragment');
  await apply();
  await expect(p.getByText('Effective wording').locator('..')).toContainText(fragment);
  await p.getByText('Versions and sharing').press('Enter');
  await press(p, 'Preview version 1');
  await expect(wording).toHaveValue('Use a single short example.');
  await press(p, 'Discard preview');
  await wording.scrollIntoViewIfNeeded();
  await p.screenshot({ path: info.outputPath('j09-preset.png') });
  expect(calls).toEqual([]);
  const other = await browser.newPage();
  try {
    other.setDefaultTimeout(5500);
    await other.goto(p.url());
    await other.getByText('Versions and sharing').press('Enter');
    await other.getByLabel('Import preset').setInputFiles(file);
    await expect(other.getByText(/Imported as a preview/)).toBeVisible();
    await press(other, 'Apply teaching settings');
    await other.getByText('Advanced wording and local preview').press('Enter');
    await other.getByLabel('Teaching fragment').selectOption('P02');
    await expect(other.getByLabel('Custom wording')).toHaveValue(fragment);
    await expect(
      other.getByRole('combobox', { name: 'Scope', exact: true }).locator('option'),
    ).toHaveCount(1);
  } finally {
    await other.close();
  }
});

test('J10 · current allowance, partial usage, unreported route and refusal with no dispatch', async ({
  page: p,
}, info) => {
  p.setDefaultTimeout(5000);
  await p.route('**/api/provider/release', (r) => r.fulfill({ json: { ok: true } }));
  await p.route('**/api/provider/respond', (r) => {
    const request = r.request().postDataJSON().request;
    const passes = [
      { at: 1, input: 20, output: 3, cached: 5, tools: 0, refused: 0 },
      { at: 2, tools: 0, refused: 0 },
    ];
    const n = JSON.parse(request.pageContext.text).example;
    return r.fulfill({
      json: { message: 'Synthetic reply.', proposals: [] },
      headers: n === 3 ? {} : { 'X-Autodidaction-Meter': JSON.stringify(n === 1 ? passes : []) },
    });
  });
  await p.goto('/#settings');
  await p.getByText('Usage and transmission').press('Enter');
  const usage = p.getByRole('region', { name: 'Model activity' });
  const simulate = async (n: number) =>
    p.evaluate(async (example) => {
      const path = '/src/tutor/runtime.ts',
        file = '/src/workspace/prompts.ts';
      const { tutorRuntime } = (await import(path)) as typeof import('../src/tutor/runtime');
      const { runPrompt } = (await import(file)) as typeof import('../src/workspace/prompts');
      const now = Date.now();
      tutorRuntime.select({
        id: 'compatible',
        model: 'Fixture ' + example,
        handle: crypto.randomUUID(),
        allowance:
          example === 1
            ? {
                scope: 'Test only',
                remaining: 0,
                unit: 'requests',
                observedAt: now,
                resetsAt: now + 60000,
              }
            : undefined,
        capabilities: { vision: false, text: true, structuredOutput: false },
      });
      await runPrompt({ ids: ['P01'], data: { example }, validate: (x) => x, offline: () => '' });
    }, n);
  await simulate(1);
  await expect(usage).toContainText('0 requests remaining');
  await expect(usage).toContainText('20 input and 3 output tokens (5 cached input)');
  await expect(usage).toContainText('coverage 1/2');
  await expect(p.getByText('0 events', { exact: true })).toBeVisible();
  await press(p, 'Record events');
  await simulate(2);
  await expect(usage).toContainText('Fixture 2 · 0 calls');
  await expect(usage).not.toContainText('Test only');
  await expect(usage).toContainText('Account allowance and reset time unavailable.');
  await simulate(3);
  await expect(usage).toContainText('unknown calls');
  await expect(usage).toContainText('1 operation with unknown provider counts');
  await press(p, 'Stop recording');
  const dl = p.waitForEvent('download');
  await press(p, 'Save redacted trace');
  const file = info.outputPath('redacted.json');
  await (await dl).saveAs(file);
  const raw = await readFile(file, 'utf8');
  expect(raw).not.toMatch(/example|Fixture|Synthetic|Test only/);
  expect(JSON.parse(raw).length).toBeGreaterThanOrEqual(2);
  await press(p, 'Clear events');
  await expect(p.getByText('0 events', { exact: true })).toBeVisible();
  await usage.scrollIntoViewIfNeeded();
  await p.screenshot({ path: info.outputPath('j10-model.png') });
});
test('P15 · linked chat exercise stays a preview until explicit approval', async ({ page: p }) => {
  await spanish(p);
  await p.goto('/#home');
  await p.getByLabel('Subject for question').selectOption({ label: 'Spanish' });
  await p.getByLabel('Prior learning').selectOption('shared');
  await p.getByLabel('Study question').fill('How can I practice tener?');
  await p.getByLabel('Study question').press('Enter');
  await press(p, 'Draft a practice problem');
  await expect(p.getByLabel('Practice question')).toHaveValue(/Ayer/);
  expect((await stored(p)).cards).toHaveLength(0);
  const answer = p.getByRole('textbox', { name: 'Answer', exact: true });
  await expect(answer).toHaveCount(0);
  await p.getByText('Review suggested answer').press('Enter');
  await expect(answer).toHaveValue('tuve');
  await press(p, 'Discard draft');
  expect((await stored(p)).cards).toHaveLength(0);
  await press(p, 'Draft a practice problem');
  await press(p, 'Save as practice card');
  await expect.poll(async () => (await stored(p)).cards.length).toBe(1);
  expect((await stored(p)).attempts).toEqual([]);
});
