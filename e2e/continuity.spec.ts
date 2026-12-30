import { test, expect, type Page } from '@playwright/test';

// Allow an isolated Vite instance when testing reloads during development.
const isolated = process.env.PLAYWRIGHT_TEST_BASE_URL;
if (isolated && /^http:\/\/127\.0\.0\.1:\d+$/.test(isolated)) test.use({ baseURL: isolated });

const folder = 'phase2_harness/harness/fixtures/basic-book/';
const endpoint = 'https://nlp.example.test/analyze';
const click = (p: Page, name: string) =>
  p.getByRole('button', { name, exact: true }).first().click();
const note = 'To get zero, every coefficient must vanish. Check whether a vector is redundant.';
const reason = 'Explain why a redundant vector gives a nontrivial relation.';

function inventory(p: Page) {
  return p.evaluate(async () => {
    const repository = '/src/persistence/WorkingRepository.ts';
    const storage = '/src/subjects/store.ts';
    const provider = '/src/tutor/runtime.ts';
    const { WorkingRepository } = (await import(
      repository
    )) as typeof import('../src/persistence/WorkingRepository');
    const { listSubjects } = (await import(storage)) as typeof import('../src/subjects/store');
    const { tutorRuntime } = (await import(provider)) as typeof import('../src/tutor/runtime');
    const book = (await new WorkingRepository().load())?.state;
    return {
      book,
      subjects: await listSubjects(),
      purpose: tutorRuntime.lastRequest?.purpose,
      selected: tutorRuntime.lastRequest?.pageContext.selectedText,
      provider: tutorRuntime.getSession()?.id ?? 'mock',
    };
  });
}

async function standalone(p: Page) {
  const before = await inventory(p);
  expect(before.book).toBeUndefined();
  await p.getByTestId('pdf-input').setInputFiles(folder + 'fixture.pdf');
  await p.getByTestId('source-map-input').setInputFiles(folder + 'expected-source-map.json');
  await p.getByLabel('Page number').fill('6');
  const text = p.locator('.textLayer');
  await expect(text).toContainText('linearly independent');
  await expect(p.getByTestId('pdf-page')).toHaveAttribute('data-ready', 'true');
  await text.evaluate((node) => {
    const range = document.createRange();
    range.selectNodeContents(node);
    const sel = window.getSelection()!;
    sel.removeAllRanges();
    sel.addRange(range);
    node.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
  });
  const selection = p.getByTestId('selected-text');
  await expect(selection).toContainText('linearly independent');
  const quote = await selection.innerText();
  const baseline = (await inventory(p)).book!;
  expect(baseline.notes).toEqual([]);
  await p
    .getByLabel('Ask about the textbook')
    .fill('Explain the selected definition of linear independence.');
  await click(p, 'Send question');
  await expect.poll(async () => (await inventory(p)).book?.chat.length).toBe(2);
  const chat = await inventory(p);
  expect(chat.purpose).toBe('chat');
  expect(chat.selected).toContain('linearly independent');
  expect(chat.provider).toBe('mock');
  await click(p, 'Notes');
  await click(p, 'Draft learning note');
  const editor = p.getByLabel('Learning note', { exact: true });
  await expect(editor).toHaveValue(/Linear independence means/);
  await editor.fill(note);
  const draft = await inventory(p);
  expect(draft.purpose).toBe('note');
  expect(draft.book!.notes).toEqual([]);
  expect(draft.book!.reviews).toEqual([]);
  expect(draft.book!.practice).toEqual(baseline.practice);
  expect(draft.book!.reading).toEqual(baseline.reading);
  expect(draft.book!.reader.pageNumber).toBe(6);
  expect(draft.subjects).toEqual(before.subjects);
  await expect(selection).toHaveText(quote, { useInnerText: true });
  await click(p, 'Save learning note');
  await expect(p.locator('.learning-note-card')).toHaveCount(1);
  const saved = (await inventory(p)).book!;
  expect(saved.notes).toHaveLength(1);
  expect(saved.notes[0]).toMatchObject({ body: note, sourcePages: [6] });
  await p.reload();
  await expect(p.getByLabel('Page number')).toHaveValue('6');
  await p.getByLabel('Page number').fill('4');
  await click(p, 'Notes');
  await click(p, 'Note source page 6');
  await expect(p.getByLabel('Page number')).toHaveValue('6');
  await expect(text).toContainText('linearly independent');
  const reopened = await inventory(p);
  expect(reopened.book!.notes).toEqual(saved.notes);
  expect(reopened.book!.chat).toEqual(saved.chat);
  expect(reopened.book!.practice).toEqual(baseline.practice);
  expect(reopened.subjects).toEqual(before.subjects);
}

async function createSubject(p: Page, name: string) {
  await p.getByLabel('New subject name').fill(name);
  await click(p, 'Create subject');
  await expect(p.locator('.gg-top b')).toHaveText(name);
}
async function plan(p: Page) {
  await createSubject(p, 'Source-free algebra');
  await click(p, 'Concepts');
  await p.getByLabel('Concept name', { exact: true }).fill('Independence');
  await click(p, 'Create concept');
  await expect(p.locator('.gg-library h4')).toHaveText('Independence');
  await click(p, 'Review');
  await p.getByLabel('Review concept').selectOption({ label: 'Independence' });
  await p.getByLabel('Review reason').fill(reason);
  await click(p, 'Add review');
  // The editable textarea already contains the reason. Wait for the committed schedule.
  await expect(p.locator('.gg-library article').filter({ hasText: reason })).toBeVisible();
  const [state] = (await inventory(p)).subjects;
  expect(state.sources).toEqual([]);
  expect(state.goals).toEqual([]);
  expect(state.reviews).toHaveLength(1);
  expect(state.reviews[0]).toMatchObject({
    reason,
    priority: 0.6,
    due: '2025-01-04T00:00:00.000Z',
  });
}
async function inspectAndStop(p: Page) {
  await expect(p.locator('.gg-top small')).toContainText('No source');
  const initial = await inventory(p);
  await click(p, 'Review');
  await expect(p.locator('.gg-library')).toContainText('Subject review · 1 due');
  await expect(p.locator('.gg-library')).toContainText(reason);
  await expect(p.getByLabel('Your response')).toHaveCount(0);
  await p.getByLabel('Subject question').fill('What is due and why?');
  await click(p, 'Ask subject tutor');
  await expect(p.locator('.gg-chat')).toContainText('due now');
  await expect(p.locator('.gg-chat')).toContainText(reason);
  await expect(p.getByLabel('Your response')).toHaveCount(0);
  expect(await inventory(p)).toEqual(initial);
  await click(p, 'Start review');
  await p.getByLabel('Your response').fill('Unsubmitted work');
  await click(p, 'Stop without saving');
  await expect(p.getByLabel('Your response')).toHaveCount(0);
  await expect(p.getByRole('button', { name: 'Start review' })).toBeVisible();
  await click(p, 'Sources');
  expect(await inventory(p)).toEqual(initial);
}

test('AC-05 a fresh standalone book needs neither a subject nor a provider', async ({
  page: p,
}) => {
  await p.goto('/#reader');
  await standalone(p);
  expect((await inventory(p)).subjects).toEqual([]);
});

for (const online of [true, false]) {
  test(
    'AC-05 local review and standalone continuity with NLP ' +
      (online ? 'available' : 'unavailable'),
    async ({ page: p }) => {
      const sent: unknown[] = [];
      const posts: string[] = [];
      p.on('request', (r) => {
        if (r.method() === 'POST') posts.push(r.url());
      });
      await p.route(endpoint, async (route) => {
        const headers = {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Headers': 'content-type',
        };
        if (route.request().method() === 'OPTIONS') return route.fulfill({ headers, status: 204 });
        sent.push(route.request().postDataJSON());
        await route.fulfill({
          headers,
          status: online ? 200 : 503,
          json: online
            ? { items: [{ surface: 'hablar', lemma: 'hablar', start: 7, end: 13 }] }
            : { error: 'offline' },
        });
      });
      await p.goto('/#reader');
      await p.evaluate(() =>
        sessionStorage.setItem('autodidaction:test-clock', '2025-01-01T00:00:00.000Z'),
      );
      await p.reload();
      await click(p, 'Subjects');
      await plan(p);
      await p.evaluate(() =>
        sessionStorage.setItem('autodidaction:test-clock', '2025-01-07T00:00:00.000Z'),
      );
      await p.reload();
      await click(p, 'Models');
      await p.getByText('Optional NLP endpoint', { exact: true }).click();
      await p.getByLabel('Analysis URL').fill(endpoint);
      await click(p, 'Use NLP endpoint for this tab');
      await expect(p.locator('.gg-library')).toContainText('NLP endpoint enabled');

      // Request one short analysis independently. An error must stay attached to
      // that route. The article and all ordinary study controls must remain usable.
      await createSubject(p, 'Endpoint check');
      await p.getByText('Add article', { exact: true }).click();
      const sentence = 'Quiero hablar con mi vecina.';
      await p.getByLabel('Article text').fill(sentence);
      await click(p, 'Save article');
      await expect(p.locator('.gg-prose')).toContainText(sentence);
      const initial = await inventory(p);
      await click(p, 'Prepare');
      await click(p, 'Analyze passage');
      const library = p.locator('.gg-library');
      await expect(library).toContainText((online ? '1/1' : '0/1') + ' segments verified');
      if (!online) {
        await expect(library).toContainText('Incomplete coverage');
        await expect(library).toContainText('analyzer unavailable');
        await expect(p.getByRole('button', { name: 'Retry failed ranges' })).toBeVisible();
      }
      await expect(p.locator('.gg-prose')).toContainText(sentence);
      expect(await inventory(p)).toEqual(initial);
      expect(sent).toEqual([{ language: 'es', text: sentence }]);

      await p.getByLabel('Study subject').selectOption({ label: 'Source-free algebra' });
      await inspectAndStop(p);
      await click(p, 'Textbooks');
      await standalone(p);
      expect(posts).toEqual([endpoint]);
    },
  );
}
