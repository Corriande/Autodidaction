import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { serve } from '../scripts/serve.mjs';
const { server, url } = await serve('/Autodidaction_mobile/');
const snapshot = JSON.parse(await readFile(new URL('../graph.json', import.meta.url)));
const errors = [];
let browser;
try {
  browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(4000);
  page.on('pageerror', (e) => errors.push(e.stack));
  page.on('response', (r) => {
    if (r.status() >= 400 && !r.url().endsWith('favicon.ico'))
      errors.push(r.status() + ' ' + r.url());
  });
  await page.route('**/*', (route) => {
    const u = route.request().url();
    if (u.startsWith(url)) return route.continue();
    if (!u.endsWith('/favicon.ico')) errors.push('Unexpected request ' + u);
    return route.abort();
  });
  const at = (selector) => page.locator(selector);
  const click = (selector) => at(selector).first().click();
  const action = (k) => click('[data-do="' + k + '"]');
  const nav = (v) => click('.nav-item[data-go="' + v + '"]');
  const node = (id) => click('.world [data-id="' + id + '"]');
  const choose = (k, v) => at('[data-change="' + k + '"]').selectOption(v);
  const open = async (hash) => {
    await page.goto(url + '#' + hash);
    await at('#main .doc,#main .world').first().waitFor({ state: 'attached' });
  };
  const size = async (width, height) => {
    await page.setViewportSize({ width, height });
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
  };
  await mkdir('artifacts', { recursive: true });
  async function shot(name) {
    await page.waitForFunction(
      () =>
        [...document.querySelectorAll('svg.icon')].every(
          (x) => x.clientWidth === 0 || x.getBBox().width > 0,
        ) && document.querySelector('.brand img').naturalWidth > 0,
    );
    await page.screenshot({ animations: 'disabled', path: 'artifacts/atlas-' + name + '.png' });
  }
  await open('view=map');
  assert.equal(page.url(), url + 'interactive_repo_graph/#view=map');
  await shot('desktop');
  await size(1100, 780);
  await shot('laptop');
  await size(390, 844);
  await shot('phone');
  await size(1440, 900);
  await node('context');
  await shot('inspector');
  await action('focus');
  await shot('near');
  await nav('labs');
  await shot('labs');
  console.log('Visual captures ready');
  const text = (selector) => at(selector).first().innerText();
  const has = async (selector, substring) =>
    assert.ok(
      (await text(selector)).toLowerCase().includes(substring.toLowerCase()),
      selector + ' missing ' + substring,
    );
  const count = (selector) => at(selector).count();
  const scale = async () => Number.parseInt(await text('#percent'));
  const close = () => action('close');
  const fit = async () => {
    const overflow = await page.evaluate(() => {
      const frame = document.querySelector('.surface').getBoundingClientRect();
      return Array.from(document.querySelectorAll('.world [data-id]'))
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return (
            r.left < frame.left - 1 ||
            r.top < frame.top - 1 ||
            r.right > frame.right + 1 ||
            r.bottom > frame.bottom + 1
          );
        })
        .map((b) => b.dataset.id);
    });
    assert.deepEqual(overflow, [], 'Fit all did not contain the graph');
  };
  const valid = async () => {
    const problems = await page.evaluate(
      (ids) => {
        const main = document.querySelector('#main');
        const list = [...document.querySelectorAll('[data-id]')]
          .filter((el) => !ids.includes(el.dataset.id))
          .map((el) => el.dataset.id);
        if (main.scrollWidth > main.clientWidth + 2)
          list.push('overflow by ' + (main.scrollWidth - main.clientWidth));
        if (main.innerText.includes('undefined') || main.innerText.includes('[object Object]'))
          list.push('unresolved text');
        return list;
      },
      snapshot.nodes.map((n) => n.id),
    );
    assert.deepEqual(problems, [], page.url());
  };
  await nav('map');
  await fit();
  assert.equal(await count('.box'), 6);
  const original = await scale();
  await action('zoom-in');
  assert.ok((await scale()) > original);
  const before = await at('.world').getAttribute('style');
  await page.mouse.move(365, 210);
  await page.mouse.down();
  await page.mouse.move(438, 252, { steps: 5 });
  await page.mouse.up();
  const moved = await at('.world').getAttribute('style');
  assert.notEqual(moved, before);
  await nav('release');
  await action('back');
  await at('.world').waitFor({ state: 'attached' });
  assert.equal(await at('.world').getAttribute('style'), moved, 'History restores the camera');
  await action('fit');
  await fit();
  await click('.minimap');
  await action('fit');
  await action('toggle:tutor');
  assert.ok(await count('.world [data-id="policy"]'));
  await action('toggle:tutor');
  assert.equal(await count('.world [data-id="policy"]'), 0);
  await action('expand');
  await fit();
  assert.equal(
    await count('.world [data-id]'),
    snapshot.nodes.filter(
      (n) =>
        n.id !== 'garden' &&
        n.parent !== 'garden' &&
        !['release', 'proposal', 'journey', 'historical', 'principle', 'question'].includes(n.kind),
    ).length,
  );
  await shot('expanded');
  await action('expand');
  await node('context');
  await action('fit-node');
  assert.ok((await scale()) > original);
  await action('tab:links');
  await has('#inspector', 'Outgoing');
  await has('#inspector', 'Incoming');
  await action('tab:source');
  await has('.excerpt', 'assembleTutorRequest');
  assert.equal(await count('.testfile'), 3);
  assert.ok((await at('.excerpt a').first().getAttribute('href')).includes(snapshot.revision));
  await shot('source');
  await action('focus');
  await fit();
  const incoming = await count('.world .incoming'),
    outgoing = await count('.world .outgoing');
  assert.ok(incoming > 0 && outgoing > 0);
  await choose('dir', 'in');
  await fit();
  assert.equal(await count('.neighbor'), incoming);
  await choose('dir', 'both');
  await choose('depth', '2');
  await fit();
  assert.ok((await count('.neighbor')) > incoming + outgoing);
  await choose('depth', '3');
  await fit();
  await action('list');
  assert.equal(await count('#matches button'), await count('.neighbor'));
  await page.keyboard.press('Escape');
  await choose('depth', '1');
  await action('filters');
  await choose('rel', 'reads');
  await choose('basis', 'observed');
  await click('#options .accent');
  await fit();
  assert.ok((await count('.neighbor')) > 0);
  assert.ok((await at('.neighbor small').allTextContents()).every((t) => t.includes('reads')));
  await action('reset-filter');
  await nav('map');
  await action('filters');
  await choose('status', 'partial');
  await click('#options .accent');
  assert.ok(await count('.world [data-id=policy]'));
  assert.equal(await count('.world [data-id=composer]'), 0);
  await action('reset-filter');
  await action('search');
  await at('#finder input').fill('assembleTutorRequest');
  await page.keyboard.press('Enter');
  await has('#inspector h2', 'Context assembly');
  await action('tab:notes');
  await choose('note-kind', 'Question');
  const sample = '<em>Test note</em> & fixture';
  await at('textarea').fill(sample);
  await click('#note-form button');
  await has('.annotation', sample);
  assert.equal(await count('.annotation em'), 0);
  const bookmark = page.url();
  assert.ok(!bookmark.includes('fixture'));
  await page.reload();
  await at('.annotation').waitFor();
  await has('.annotation', sample);
  await click('.annotation [data-do^="edit"]');
  await at('textarea').fill('Revised');
  await click('#note-form button');
  await nav('notebook');
  await has('main', 'Revised');
  await click('main .annotation .ref');
  await action('tab:notes');
  page.once('dialog', (d) => d.accept());
  await click('#inspector [data-do^="delete"]');
  await at('#inspector .annotation').waitFor({ state: 'detached' });
  await nav('map');
  await action('layer');
  assert.equal(await count('.box.plan'), 1);
  assert.equal(await count('.world [data-id=gg-prepare]'), 1);
  assert.equal(await count('.world [data-id=gg-cards]'), 1);
  await action('layer');
  assert.equal(await count('.box.plan'), 0);
  await nav('garden');
  await click('[data-param=gg-matching]');
  await has('.card.plan', 'Zen');
  assert.equal(await count('.impact article'), 4);
  await shot('garden');
  await click('.impact .ref');
  await action('focus');
  assert.ok(await count('.world [data-id=gg-matching]'));
  await action('layer');
  assert.equal(await count('.world [data-id=gg-matching]'), 0);
  await nav('journeys');
  await click('[data-param=journey-diagram]');
  await action('step:1');
  const flow = page.url();
  await action('step:2');
  await action('back');
  await page.waitForURL(flow);
  await has('.step.current', '2');
  await action('forward');
  await page.waitForURL(/step=2/);
  await shot('flow');
  for (const trace of ['bridge', 'article', 'cards', 'transfer', 'authority']) {
    await nav('journeys');
    await click('[data-param=journey-' + trace + ']');
    await action('step:1');
    await has('.step.current', '2');
    await valid();
  }
  await open('view=near&focus=gg-shared&gg=true');
  await action('fit');
  await fit();
  await shot('subject-evidence');
  await action('search');
  await at('#finder input').fill('Deletion scope');
  await page.keyboard.press('Enter');
  await action('tab:source');
  await has('.excerpt', 'eraseHistory');
  await close();
  await open('view=near&focus=garden&gg=true');
  await action('fit');
  await fit();
  await shot('subject-overview');
  await nav('questions');
  await choose('param', 'ask-budget');
  await action('step:2');
  await has('.grid', 'Rank by topic');
  await valid();
  await nav('inventory');
  await at('#file-search').fill('assembleTutorRequest');
  await click('.file-list button:visible');
  await has('main .card', 'assembleTutorRequest');
  await nav('changes');
  await has('main', snapshot.revision.slice(0, 7));
  await nav('labs');
  await action('ai-scenario:diagram');
  await choose('ai-diagram', 'secondary');
  await valid();
  const lab = (key) => click('.pills [data-param="' + key + '"]');
  await lab('inference');
  await choose('ai-source', 'ocr');
  await action('ai-rounds:3');
  await has('.ai-stats', '5');
  await choose('ai-cache', 'hit');
  await has('.ai-stats', '4');
  await shot('inference');
  await action('ai-job:fixture');
  await has('#lab-body', '16');
  await has('#lab-body', '1,398 ms');
  await action('ai-job:chat');
  await lab('consent');
  await action('study-decision:edit');
  await action('study-decision:save');
  await has('#lab-body', '1 note');
  await lab('portable');
  for (const step of ['export', 'save', 'clear', 'restore']) await action('study-book:' + step);
  await has('#lab-body', 'validation');
  await lab('widgets');
  await choose('study-activity', 'quiz');
  await choose('study-answer', 'b');
  await action('study-activity-submit:fail');
  await action('study-feedback:retry');
  await has('#lab-body', '2 × 2');
  await lab('schedule');
  await action('study-review:accept');
  await valid();
  await action('search');
  await at('#finder input').fill('Tutor instructions');
  await page.keyboard.press('Enter');
  await action('tab:source');
  await has('.excerpt', 'INSTRUCTIONS');
  await has('.excerpt', 'propose_memory');
  console.log(
    'Passed interactions, source navigation, graph controls, annotation isolation and simulations.',
  );
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ]) {
    await size(width, height);
    for (const view of [
      'flow',
      'journeys',
      'life',
      'ai',
      'principles',
      'questions',
      'release',
      'inventory',
      'changes',
      'garden',
      'notebook',
      'labs',
    ]) {
      await open('view=' + view);
      await valid();
      if (view === 'labs')
        for (const key of ['context', 'inference', 'consent', 'portable', 'widgets', 'schedule']) {
          await lab(key);
          await valid();
        }
    }
    await open('view=near&focus=context');
    await fit();
    // Exhaustive one-hop fit check, including proposal-only and high-degree nodes.
    const bad = await page.evaluate(async () => {
      const { state, nodes, edges } = await import('./model.js');
      const { mount, unmount } = await import('./graph.js');
      const problems = [];
      state.gg = true;
      for (const { id } of nodes) {
        unmount();
        state.focus = id;
        mount();
        const frame = document.querySelector('.surface').getBoundingClientRect();
        const expected = new Set([id]);
        for (const e of edges) {
          if (e.from === id) expected.add(e.to);
          if (e.to === id) expected.add(e.from);
        }
        for (const el of document.querySelectorAll('.world [data-id]')) {
          const r = el.getBoundingClientRect();
          if (
            r.left < frame.left - 1 ||
            r.top < frame.top - 1 ||
            r.right > frame.right + 1 ||
            r.bottom > frame.bottom + 1 ||
            !expected.delete(el.dataset.id)
          )
            problems.push([id, el.dataset.id]);
        }
        if (expected.size) problems.push([id, 'missing', ...expected]);
      }
      return problems;
    });
    assert.deepEqual(bad, [], width + 'px neighborhood coverage');
    await valid();
    await open('view=map');
    await action('fit');
    await fit();
  }
  await action('menu');
  await nav('release');
  await has('main', 'Before shipping');
  await open('view=map&node=adapters');
  assert.equal(await count('.world [data-id=adapters]'), 1);
  await open('view=map&node=policy');
  assert.equal(await count('.world [data-id=policy]'), 1);
  await open('view=map&node=chat');
  await has('#inspector h2', 'Chat orchestration');
  await close();
  await action('menu');
  await nav('map');
  await shot('small');
  await open('view=questions&param=%22%3E%3Cscript%3E&node=constructor');
  await valid();
  assert.equal(await count('main script'), 0);
  console.log('Passed responsive and Pages subpath checks. No live provider access.');
  assert.deepEqual(errors, []);
} catch (e) {
  console.log(errors);
  throw e;
} finally {
  await browser?.close();
  server.close();
}
