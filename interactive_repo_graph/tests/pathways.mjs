import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { serve } from '../scripts/serve.mjs';
import { createServer } from 'vite';
const host = await createServer({
  configFile: false,
  cacheDir: 'artifacts/wi-trace-cache',
  server: { middlewareMode: true, ws: false, hmr: false },
});
const { server, url } = await serve('/Autodidaction_mobile/');
let browser;
try {
  const { syntheticCapture } = await host.ssrLoadModule(
    '/interactive_repo_graph/scripts/capture.mjs',
  );
  const events = await syntheticCapture();
  browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => {
    if (r.status() >= 400 && !r.url().endsWith('favicon.ico')) errors.push(String(r.status()));
  });
  await page.route('**/*', (r) => {
    if (!r.request().url().startsWith(url)) {
      errors.push('off-site request');
      return r.abort();
    }
    return r.continue();
  });
  page.setDefaultTimeout(4000);
  const key = (k) => page.locator('#guide [data-key="' + k + '"]').first();
  const click = (k) => key(k).click();
  const headline = () => page.locator('#evidence h2').innerText();
  const fit = async () =>
    assert(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth + 1 &&
          [...document.querySelectorAll('#guide button')].every(
            (b) => b.scrollWidth <= b.clientWidth + 2,
          ),
      ),
    );
  await mkdir('artifacts', { recursive: true });
  const shot = async (name) => {
    await page.waitForFunction(() => document.querySelector('.home img')?.naturalWidth > 0);
    return page.screenshot({ path: 'artifacts/atlas-wi-' + name + '.png', animations: 'disabled' });
  };
  await page.goto(url + '#path=LA&lens=intelligence&item=branch&trace=1');
  await key('load').waitFor();
  assert.match(await headline(), /Branch before/);
  await page.goto(url);
  await page.reload();
  await page.locator('#steps').waitFor();
  await click('select:compare');
  await shot('experience');
  assert.match(await headline(), /new form/);
  await click('view:knowledge');
  assert.match(await headline(), /new form/);
  await click('select:typing');
  await click('select:attempt');
  await shot('knowledge');
  await click('view:intelligence');
  assert.match(await headline(), /assisted recall/);
  await click('story:LA');
  await click('select:branch');
  await key('select:branch').press('ArrowDown');
  assert.match(await headline(), /prior learning/);
  await click('zoom:10');
  await click('outline');
  await click('fit');
  await click('back');
  assert.equal(await page.locator('#guide.plain').count(), 1);
  await click('fit');
  await click('select:coach');
  await page.locator('.refs summary').click();
  assert.match(await page.locator('.refs').innerText(), /tutorTurn/);
  await click('select:P04');
  assert.match(await headline(), /P04/);
  await click('back');
  assert.match(await headline(), /geometric/);
  assert(await page.locator('.refs[open]').count());
  await key('search').focus();
  await page.keyboard.press('/');
  await page.keyboard.press('Escape');
  assert(await key('search').evaluate((b) => document.activeElement === b));
  await page.keyboard.press('/');
  await page.locator('#query').fill('an impossible result');
  assert.equal(await page.locator('#hits button').count(), 0);
  await page.locator('#query').fill('article.prepare');
  await page
    .locator('#hits')
    .getByRole('button', { name: /article.prepare/ })
    .click();
  assert.match(await headline(), /Prepare reading/);
  await click('story:RT');
  await click('select:partial');
  await page.locator('.record summary').click();
  const payload = (rows) => ({
    name: 'redacted.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(rows)),
  });
  await key('load').setInputFiles(payload([{ ...events[0], payload: 'PRIVATE' }]));
  await page.waitForSelector('#traceStatus:not(:empty)');
  await key('load').setInputFiles(payload(events));
  await page.waitForSelector('.record li');
  assert.equal(await page.locator('.record li').count(), events.length);
  assert(
    !(await page
      .locator('body')
      .innerText()
      .then((t) => t.includes('PRIVATE'))),
  );
  const log = await page.locator('.record').innerText();
  assert.match(log, /3 dispatches/);
  assert(log.indexOf('approval') < log.indexOf('write'));
  await page.setViewportSize({ width: 390, height: 844 });
  await fit();
  await click('clear');
  assert.equal(await page.locator('.record li').count(), 0);
  for (const [width, height] of [
    [1920, 1080],
    [1440, 900],
    [1024, 768],
    [720, 450],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await click('story:LA');
    await click('select:branch');
    await click('view:intelligence');
    await click('fit');
    await fit();
    assert(
      await page.evaluate(() => {
        const active = document
            .querySelector('#steps button[aria-current]')
            .getBoundingClientRect(),
          frame = document.querySelector('#steps').getBoundingClientRect();
        return active.top >= frame.top - 1 && active.bottom <= frame.bottom + 1;
      }),
    );
    await page.evaluate(() => scrollTo(0, 0));
    await shot('intelligence-' + width);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const story of ['ES', 'LA', 'RT', 'LIB']) {
    await click('story:' + story);
    const items = await page
      .locator('#steps button')
      .evaluateAll((rows) => rows.map((x) => x.dataset.key));
    for (const id of items) {
      await click(id);
      await fit();
    }
  }
  for (let i = 0; i < 10; i++) await click('zoom:10');
  assert.equal(await page.locator('.controls small').innerText(), '200%');
  await click('story:ES');
  await click('select:refresh');
  await fit();
  await page.setViewportSize({ width: 390, height: 844 });
  await fit();
  await click('fit');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator('a[href*="reference=history"]').click();
  await page.locator('.world [data-id="workspace"]').first().waitFor();
  await page.getByRole('link', { name: /Current walkthroughs/ }).click();
  await page.locator('#steps').waitFor();
  assert.deepEqual(errors, []);
  console.log(
    'J11 · paths, keyboard, scopes, fit, back, search, trace rejection, 5 widths, historical map and return passed',
  );
} finally {
  await browser?.close();
  server.close();
  await host.close();
}
