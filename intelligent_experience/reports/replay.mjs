// Same two windows as the prototypes. All interactions use the public Desktop controls.
import { chromium, expect } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const url = process.env.WI_TEST_URL ?? 'http://127.0.0.1:5198';
assert.match(url, /^http:\/\/127\.0\.0\.1:\d+$/);
const browser = await chromium.launch({ channel: 'chrome' });
const results = [];
const timers = process.argv.includes('--timers');
const target = (s) => new URL('after/' + s, import.meta.url);
try {
  for (const width of [1024, 1440]) {
    const height = width === 1024 ? 768 : 900;
    const p = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
    p.setDefaultTimeout(5000);
    let posts = 0;
    const errors = [];
    p.on('request', (r) => {
      if (r.method() === 'POST') posts++;
    });
    p.on('pageerror', (e) => errors.push(e.message));
    const enter = (name) => p.getByRole('button', { name, exact: true }).first().press('Enter');
    const home = () => p.locator('.wi-brand').press('Enter');
    const field = (name) => p.getByLabel(name, { exact: true });
    const save = (name) =>
      p.screenshot({ path: decodeURIComponent(target(name + width + '.png').pathname) });
    await p.goto(url);
    await field('Study question').waitFor();
    await save('first');
    await p.keyboard.press('Tab');
    await p.keyboard.press('Shift+Tab');
    const ask = Date.now();
    await field('Study question').fill('What is a basis?');
    await field('Study question').press('Enter');
    await expect(p.locator('.wi-talk article')).toHaveCount(2);
    const questionMs = Date.now() - ask;
    await field('Message').fill('Try another example');
    await home();
    await p.getByRole('button', { name: /Continue draft/ }).waitFor();
    const resume = Date.now();
    await p.getByRole('button', { name: /Continue draft/ }).press('Enter');
    await expect(field('Message')).toHaveValue('Try another example');
    const resumeMs = Date.now() - resume;
    await home();
    const chooser = p.waitForEvent('filechooser');
    await enter('Open PDF');
    const file = await chooser;
    const start = Date.now();
    await file.setFiles('phase2_harness/harness/fixtures/basic-book/fixture.pdf');
    await expect(field('Page number')).toHaveValue('1');
    const pdfMs = Date.now() - start;
    await home();
    await field('New subject').fill('Spanish');
    await enter('Create subject');
    await enter('Cards');
    for (const [i, front] of ['uno', 'dos', 'tres', 'cuatro'].entries()) {
      if (!(await field('Front').isVisible()))
        await p.getByText('Write a card', { exact: true }).press('Enter');
      await field('Front').fill(front);
      await field('Back').fill(['one', 'two', 'three', 'four'][i]);
      await enter('Save card');
      await expect(p.getByText(i + 1 + ' eligible of ' + (i + 1) + ' selected.')).toBeVisible();
    }
    await home();
    await expect(p.getByRole('button', { name: 'Flashcards', exact: true })).toBeVisible();
    await save('return');
    const ready = Date.now();
    await enter('Flashcards');
    await field('Practice mode').selectOption('standard');
    await enter('Open practice');
    await enter('Begin practice');
    const game = p.getByRole('region', { name: 'Card practice' });
    await expect(game).toContainText('uno');
    const playMs = Date.now() - ready;
    assert(!/\bone\b/.test(await game.ariaSnapshot()));
    await enter('Focus on practice');
    await save('game');
    await home();
    const current = p.getByRole('button', { name: /Return to study.*Card practice/ });
    await current.press('Enter');
    await expect(game).toContainText('uno');
    await enter('Reveal answer');
    await expect(game).toContainText('one');
    await enter('Hard');
    await expect(game).toContainText('Rated Hard · Saved');
    await enter('Stop practice');
    await field('Practice mode').selectOption('matching');
    await enter('Open practice');
    await enter('Begin practice');
    for (const [i, pair] of [
      ['uno', 'one'],
      ['dos', 'two'],
      ['tres', 'three'],
      ['cuatro', 'four'],
    ].entries()) {
      for (const word of pair)
        await game.getByRole('button', { name: word, exact: true }).press('Enter');
      await expect(game).toContainText(i + 1 + ' matched');
    }
    await expect(game).toContainText('Board 2');
    await enter('Stop practice');
    if (timers) {
      await p.clock.install();
      for (const seconds of [30, 60, 120]) {
        await field('Practice mode').selectOption('matching');
        await enter('Open practice');
        await enter('Timed');
        await game.getByLabel('Time limit').selectOption(String(seconds));
        await enter('Begin practice');
        await expect(game.getByRole('timer')).toHaveText(seconds + 's');
        await p.clock.fastForward((seconds + 1) * 1000);
        await expect(game).toContainText('Time is up');
        await enter('Stop practice');
      }
      await field('Practice mode').selectOption('matching');
      await enter('Open practice');
      await enter('Begin practice');
      await p.clock.fastForward(121000);
      await expect(game.getByRole('timer')).toHaveCount(0);
      await expect(game).toContainText('Board 1');
      await enter('Stop practice');
    }
    await field('Practice mode').selectOption('typed');
    await enter('Open practice');
    await enter('Begin practice');
    await expect(game).toContainText('one');
    await game.getByLabel('Type your answer').fill('uno');
    await expect(game).toContainText('Correct · Saved');
    await enter('Stop practice');
    await p.goto(url + '/#state');
    await expect(p.getByText(/6 attempts/)).toBeVisible();
    await save('counts');
    assert.equal(posts, 0);
    assert.deepEqual(errors, []);
    results.push({
      width,
      height,
      questionMs,
      resumeMs,
      pdfMs,
      playMs,
      posts,
      errors,
      attempts: 6,
    });
    await p.close();
  }
  console.log(results);
  writeFileSync(
    target(timers ? 'timer-measurements.json' : 'measurements.json'),
    JSON.stringify(results, null, 2) + '\n',
  );
} finally {
  await browser.close();
}
