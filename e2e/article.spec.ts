import { test, expect, type Page } from '@playwright/test';

const url = 'https://reader.example.test/articles/parque';
const a = [
  'Quiero hablar con mi vecina.',
  'Cuando era niño, jugaba en el parque.',
  'Encontré una brújula en el cajón.',
];
const b1 = 'De pequeños, hablábamos todos los días.';
const b4 = 'Me di cuenta de que faltaba algo.';
const html =
  '<!doctype html><html><head><title>Revista</title><meta name="author" content="Ana Peña"></head>' +
  '<body><nav><p>Inicio</p></nav><main><article><header><h1>El parque</h1></header>' +
  '<script>document.title="Injected"</script><img src="https://reader.example.test/pixel" onerror="document.title=\'Injected\'">' +
  '<p hidden>Hidden text</p><aside><p>Advertisements</p></aside>' +
  a.map((s) => '<p>' + s + '</p>').join('') +
  '<footer><p>Related articles</p></footer></article></main><footer><p>Subscribe</p></footer></body></html>';
const cors = { 'access-control-allow-origin': '*' };
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true });
async function openForm(p: Page) {
  await p.locator('summary').filter({ hasText: 'Add article' }).click();
  await p.getByLabel('Article URL').fill(url);
  await button(p, 'Extract article').click();
}

test.beforeEach(async ({ page: p }) => {
  await p.goto('/#reader');
  await button(p, 'Subjects').click();
  await p.getByLabel('New subject name').fill('Español');
  await button(p, 'Create subject').click();
  await expect(p.locator('.gg-top b')).toHaveText('Español');
});

test('previews inert HTML, preserves attribution, and treats changed URLs as new captures', async ({
  page: p,
  browser,
}, info) => {
  const requests: string[] = [];
  let body = html;
  await p.route('https://reader.example.test/**', async (route) => {
    requests.push(route.request().url());
    await route.fulfill({ headers: cors, contentType: 'text/html; charset=utf-8', body });
  });
  await openForm(p);
  await expect(p.getByLabel('Article text')).toHaveValue(a.join('\n\n'));
  await expect(p.getByLabel('Article title')).toHaveValue('El parque');
  await expect(p.getByLabel('Article author')).toHaveValue('Ana Peña');
  await button(p, 'Save article').click();
  const reader = p.locator('.gg-reader');
  await expect(reader.locator('strong').first()).toHaveText('El parque');
  await expect(reader).toContainText('Ana Peña');
  await expect(reader).toContainText(url);
  await expect(reader.locator('.gg-prose button')).toHaveText(a);
  expect(requests).toEqual([url]);
  await expect(p).not.toHaveTitle('Injected');
  body = html.replace(a[0], 'Tengo una pregunta.');
  await openForm(p);
  await expect(p.getByLabel('Article text')).toHaveValue(
    ['Tengo una pregunta.', ...a.slice(1)].join('\n\n'),
  );
  await button(p, 'Save article').click();
  await expect(reader.locator('.gg-prose')).toContainText('Tengo una pregunta.');
  await button(p, 'Read').first().click();
  await expect(reader.locator('.gg-prose button')).toHaveText(a);
  const download = p.waitForEvent('download');
  await button(p, 'Export subject').click();
  const file = info.outputPath('article.subject');
  await (await download).saveAs(file);
  const other = await browser.newPage({ baseURL: new URL(p.url()).origin });
  try {
    await other.route('https://reader.example.test/**', (r) => r.abort());
    await other.goto('/#reader');
    await button(other, 'Subjects').click();
    await other.getByLabel('Import subject').setInputFiles(file);
    await button(other, 'Read').first().click();
    await other
      .getByLabel('Reconnect original')
      .setInputFiles({
        name: 'moved.txt',
        mimeType: 'text/plain',
        buffer: Buffer.from(a.join('\n\n')),
      });
    await expect(other.locator('.gg-attribution')).toContainText('Ana Peña');
    await expect(other.locator('.gg-attribution')).toContainText(url);
    await expect(other.locator('.gg-prose button')).toHaveText(a);
  } finally {
    await other.close();
  }
  expect(requests).toEqual([url, url]);
});

test('LF-18 falls back to paste and restores the second occurrence of B1 after reload', async ({
  page: p,
}) => {
  await p.route(url, (r) =>
    r.fulfill({ status: 403, headers: cors, contentType: 'text/html', body: html }),
  );
  await openForm(p);
  await expect(p.getByRole('alert')).toContainText('Paste a passage');
  const text = [b1, b4, b1].join('\n\n');
  await p.getByLabel('Article title').fill('Repetición');
  await p.getByLabel('Article text').fill(text);
  await button(p, 'Save article').click();
  const repeated = p.locator('.gg-prose').getByRole('button', { name: b1, exact: true });
  await expect(repeated).toHaveCount(2);
  await repeated.nth(1).click();
  await expect(repeated.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await p.reload();
  await expect(repeated.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(repeated.nth(1)).toHaveAttribute('data-start', String(text.lastIndexOf(b1)));
  await expect(repeated.nth(0)).toHaveAttribute('aria-pressed', 'false');
  await expect(p.locator('.gg-attribution')).toContainText(url);
});

test('keeps Japanese sentence boundaries on later sections without word spaces', async ({
  page: p,
}) => {
  const text = '明日は学校へ行く。'.repeat(100) + '毎日りんごを食べる。昨日りんごを食べました。';
  await p.getByText('Add article', { exact: true }).click();
  await p.getByLabel('Article text').fill(text);
  await button(p, 'Save article').click();
  await button(p, 'Read next section').click();
  const target = button(p, '昨日りんごを食べました。');
  await target.click();
  await expect(target).toHaveAttribute('aria-pressed', 'true');
  await p.reload();
  await expect(target).toHaveAttribute('aria-pressed', 'true');
  await expect(target).toHaveAttribute('data-start', String(text.indexOf('昨日')));
});
