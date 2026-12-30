import { test, expect, type Page } from '@playwright/test';
const enter = (p: Page, name: string) =>
  p.getByRole('button', { name, exact: true }).first().press('Enter');
const capture = (p: Page, name: string) =>
  p.screenshot({ path: 'artifacts/wi-views/' + name + '.png' });
async function seed(p: Page, n: number) {
  await p.goto('/');
  await p.getByLabel('Study question').waitFor();
  const keys = await p.evaluate(async (n) => {
    const path = '/src/subjects/model.ts',
      store = '/src/subjects/store.ts',
      article = '/src/subjects/article.ts',
      chats = '/src/workspace/chatStore.ts',
      model = '/src/workspace/chatModel.ts';
    const { newSubject } = (await import(path)) as typeof import('../src/subjects/model');
    const { saveSubject } = (await import(store)) as typeof import('../src/subjects/store');
    const { captureText } = (await import(article)) as typeof import('../src/subjects/article');
    const { updateChats } = (await import(chats)) as typeof import('../src/workspace/chatStore');
    const { createThread } = (await import(model)) as typeof import('../src/workspace/chatModel');
    const ids: string[] = [];
    for (let i = 0; i < n; i++) {
      const s = newSubject(
        i === 0 ? 'Spanish' : i === 1 ? 'Geometry' : '日本語 — ' + i + ' ' + 'vectors'.repeat(19),
      );
      s.id = '32000000-0000-4000-a000-' + String(i).padStart(12, '0');
      ids.push(s.id);
      if (i < 2) {
        const text = i === 0 ? 'Ayer tuve tiempo para leer.' : 'Draw a line in the plane.';
        s.notes.push({
          id: crypto.randomUUID(),
          kind: 'sentence',
          text,
          corrections: [],
          enabled: true,
        });
        s.sources.push(await captureText('chapter.txt', text + ' A second line follows.'));
      }
      await saveSubject(s, 0);
    }
    updateChats((book) => {
      for (let i = 1; i < (n > 2 ? 100 : 1); i++)
        createThread(book, { title: 'Unfinished proof ' + i + ' ' + 'longname'.repeat(18) });
      createThread(book, {
        subject: ids[0],
        title: 'Read in Spanish',
        draft: 'Keep this question',
      });
    });
    return ids;
  }, n);
  await p.reload();
  await expect(p.locator('.wi-tile')).toHaveCount(n);
  return keys;
}
test.beforeEach(async ({ page: p }) => {
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.setViewportSize({ width: 1440, height: 900 });
  p.setDefaultTimeout(6000);
});
test('WI J05 four local entrances select the same text without dispatch or writes', async ({
  page: p,
}) => {
  let calls = 0;
  p.on('request', (r) => {
    if (r.method() === 'POST') calls++;
  });
  const [id] = await seed(p, 2);
  const targets: string[] = [];
  const inspect = async () => {
    await expect(p.getByRole('heading', { name: 'Prepare to read' })).toBeVisible();
    targets.push(new URL(p.url()).hash);
    await p.goBack();
  };
  await p.getByLabel('Subject for question').selectOption(id);
  await p.getByLabel('Study question').fill('Prepare this article');
  await p.getByLabel('Study question').press('Enter');
  await inspect();
  const tile = p.locator('.wi-tile').filter({ hasText: 'Spanish' });
  await tile.getByText('Prepare reading', { exact: true }).first().press('Enter');
  await inspect();
  await p.getByRole('button', { name: /Continue draft.*Read in Spanish/ }).press('Enter');
  await enter(p, 'Prepare reading');
  await inspect();
  await expect(p.getByLabel('Message', { exact: true })).toHaveValue('Keep this question');
  await p.goto('/#sources');
  await p
    .locator('section.wi-sheet')
    .filter({ hasText: 'Spanish' })
    .getByText('Prepare reading')
    .press('Enter');
  await inspect();
  expect(new Set(targets).size).toBe(1);
  expect(targets[0]).toContain('#study/' + id + '/Prepare/');
  await p.goto('/#home');
  await tile.locator('summary').press('Enter');
  await enter(p, 'Pin Prepare reading');
  await p.evaluate(async (id) => {
    const path = '/src/subjects/store.ts';
    const { listSubjects, saveSubject } = (await import(
      path
    )) as typeof import('../src/subjects/store');
    const s = (await listSubjects()).find((s) => s.id === id)!;
    s.sources = [];
    await saveSubject(s, s.rev);
  }, id);
  await p.reload();
  await enter(p, 'Reconnect · Prepare reading');
  await expect(p.getByText('Choose material for Spanish')).toBeVisible();
  await p.goBack();
  await expect(tile.locator('summary')).toBeVisible();
  expect(calls).toBe(0);
});
test('WI J08–10 reduced motion, explicit P24, and unsent bounded discovery', async ({
  page: p,
}) => {
  const ids = await seed(p, 2);
  await enter(p, 'Next');
  await enter(p, 'Pin insight');
  await p.getByLabel('Example 1').selectOption(ids[0]);
  await p.getByLabel('Example 2').selectOption(ids[1]);
  await enter(p, 'Request comparison');
  await p.getByText(/Where does the analogy/).waitFor();
  await capture(p, 'compare');
  await enter(p, 'Open unsent question');
  await expect(p.getByLabel('Message', { exact: true })).toHaveValue(/Ayer tuve.*Draw a line/);
  await expect(p.locator('.wi-talk article')).toHaveCount(0);
  await p.goBack();
  await expect(p.getByRole('button', { name: 'Resume rotation' })).toBeVisible();
  await enter(p, 'Inspect and save');
  await expect(p.getByText(/2 distinct originals available/)).toBeVisible();
  await expect(p.getByText(/2 threads · 0 unique messages/)).toBeVisible();
});
test('WI U04 dense 30 subjects and 100 chats, 200% CSS zoom, resize, keyboard drawer', async ({
  page: p,
}) => {
  const errors: string[] = [];
  p.on('pageerror', (error) => errors.push(error.message));
  await seed(p, 30);
  const input = p.getByLabel('Study question');
  await input.fill('¿Una base? x₁ + x₂');
  await expect(p.locator('.wi-status')).toContainText('100 chats');
  await capture(p, 'dense');
  await p.evaluate(() => (document.documentElement.style.zoom = '2'));
  await expect(input).toHaveValue('¿Una base? x₁ + x₂');
  await capture(p, 'zoom');
  for (const width of [1440, 1024, 720, 390]) {
    if (width < 1440) await p.evaluate(() => (document.documentElement.style.zoom = '1'));
    await p.setViewportSize({ width, height: 768 });
    await expect
      .poll(() => p.locator('.wi-main').evaluate((n) => n.scrollWidth - n.clientWidth))
      .toBeLessThan(3);
  }
  await enter(p, 'Toggle navigation');
  await expect(p.getByRole('navigation', { name: 'Workspace' })).toBeVisible();
  await p.keyboard.press('Escape');
  await expect(p.getByRole('navigation', { name: 'Workspace' })).toBeHidden();
  await expect(p.getByLabel('Toggle navigation')).toBeFocused();
  await p.getByLabel('Find subject').fill('Spanish');
  await expect(p.locator('.wi-tile')).toHaveCount(1);
  await capture(p, 'filter');
  await enter(p, 'Prepare reading');
  await expect(p.getByRole('heading', { name: 'Prepare to read' })).toBeVisible();
  await p.goBack();
  await expect(input).toHaveValue('¿Una base? x₁ + x₂');
  expect(errors).toEqual([]);
});

test('WI J08 a chat refresh is optional, bounded, and never silently applied', async ({
  page: p,
}) => {
  await p.goto('/');
  await p.getByLabel('Study question').fill('What is a basis?');
  await p.getByLabel('Study question').press('Enter');
  await expect(p.locator('.wi-talk article')).toHaveCount(2);
  const id = new URL(p.url()).hash.split('/')[1];
  const open = async () => {
    await p.goto('/#refresh');
    await p.getByText('Refresh a chat separately').press('Enter');
    await p.getByLabel('Conversation to refresh').selectOption(id);
  };
  await open();
  await enter(p, 'Refresh selected chat');
  await expect(p.getByText(/Up to date · 1 selected/)).toBeVisible();
  await p.getByText('Review in conversation').press('Enter');
  await expect(p.getByText('Selected context')).toHaveCount(0);
  await enter(p, 'Review refreshed chat context');
  await expect(p.getByText('Selected context')).toBeVisible();
  await enter(p, 'Discard context');
  await open();
  await expect(p.getByText(/Up to date · 1 selected/)).toBeVisible();
  await expect(p.getByRole('button', { name: 'Refresh selected chat' })).toHaveCount(0);
});
