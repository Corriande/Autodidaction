import { test, expect } from '@playwright/test';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { unzipSync } from 'fflate';

test('CF1 independent image tests and page/crop extraction for a text-only tutor', async ({
  page,
}, testInfo) => {
  const probe =
    'data:image/png;base64,' + (await readFile('src/extraction/probe.png')).toString('base64');
  const key = 'fixture-extraction-' + crypto.randomUUID();
  const calls: {
    model: string;
    image?: string;
    body: string;
    key: 'none' | 'correct' | 'wrong';
  }[] = [];
  const server = createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    const { model, messages } = JSON.parse(body);
    const image = messages[0]?.content?.[1]?.image_url?.url;
    calls.push({
      model,
      image,
      body,
      key: !req.headers.authorization
        ? 'none'
        : req.headers.authorization === 'Bearer ' + key
          ? 'correct'
          : 'wrong',
    });
    const content =
      model === 'text-tutor'
        ? 'Grounded answer.'
        : image === probe
          ? 'OAK 27 with a red circle'
          : model === 'ocr'
            ? 'a = 0 and b = 0'
            : 'An equation inside a box.';
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ choices: [{ message: { content }, finish_reason: 'stop' }] }));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Missing port');
    const baseUrl = 'http://127.0.0.1:' + address.port + '/v1';
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    const ask = async (question: string) => {
      const n = await page.locator('.chat-message').count();
      await page.getByLabel('Ask about the textbook').fill(question);
      await button('Send question').click();
      await expect(page.locator('.chat-message')).toHaveCount(n + 2);
      await expect(page.locator('.chat-message').last()).toContainText('Grounded answer.');
    };
    await page.goto('/#reader');
    await page
      .getByTestId('pdf-input')
      .setInputFiles('phase2_harness/harness/fixtures/basic-book/fixture.pdf');
    await page.getByLabel('Page number').fill('6');
    await expect(page.locator('.textLayer')).toContainText('linearly independent');
    await button('Models').click();
    await page.getByText('Choose tutor connection').click();
    await page.getByLabel('AI provider').selectOption('compatible');
    await page.getByLabel('Base URL', { exact: true }).fill(baseUrl);
    await page.getByLabel('Model', { exact: true }).fill('text-tutor');
    await button('Use Provider').click();
    await expect(page.locator('.desktop-tutor .pill')).toContainText('Custom');
    await page.getByText('Document extraction', { exact: true }).click();
    for (const role of ['ocr', 'vision']) {
      await page.getByLabel('Extraction route').selectOption(role);
      await page.getByLabel('Extraction base URL').fill(baseUrl);
      await page.getByLabel('Extraction model').fill(role);
      const password = page.getByLabel('Extraction key (optional)');
      await expect(password).toHaveValue('');
      await password.fill(key);
      const before = calls.length;
      await button('Test extraction').click();
      await expect(page.locator('.extraction [role=status]')).toContainText('Sample');
      expect(calls).toHaveLength(before + 1);
      expect(calls.at(-1)?.image === probe).toBe(true);
      await button('Apply extraction').click();
      await expect(page.locator('.extraction')).toContainText('Sample verified');
      await expect(password).toHaveValue('');
      await expect(page.locator('.desktop-tutor .pill')).toContainText('Custom');
      if (role === 'ocr') {
        await ask('What does the equation say?');
        await ask('Explain this equation again.');
        expect(calls.filter((c) => c.model === 'ocr')).toHaveLength(2);
        expect(calls[1].image).toMatch(/^data:image\/png;base64,/);
        expect(calls[1].image === probe).toBe(false);
        expect(calls[2].body).toContain('OCR transcription');
        expect(calls[2].body).toContain('cannot interpret diagrams');
      } else {
        await button('Draw highlight').click();
        const box = (await page.locator('.highlight-interaction').boundingBox())!;
        await page.mouse.move(box.x + box.width * 0.24, box.y + box.height * 0.165);
        await page.mouse.down();
        await page.mouse.move(box.x + box.width * 0.76, box.y + box.height * 0.322, { steps: 4 });
        await page.mouse.up();
        await button('Save highlight').click();
        const crop = await page.getByAltText('Original highlight crop').getAttribute('src');
        await ask('Describe this image.');
        expect(calls.at(-2)?.image === crop).toBe(true);
        expect(calls.at(-1)?.body).toContain('An equation inside a box.');
        await expect(page.locator('.chat-message').last()).toContainText('Derived vision analysis');
      }
    }
    for (const call of calls) {
      expect(call.body.includes(key)).toBe(false);
      expect(call.key).toBe(call.model === 'text-tutor' ? 'none' : 'correct');
      if (call.model === 'text-tutor') expect(call.body).not.toContain('base64');
      else expect(call.body).not.toContain('Grounded answer.');
    }
    const download = page.waitForEvent('download');
    await button('Save Learning State').click();
    const path = testInfo.outputPath('extracted.autodidaction');
    await (await download).saveAs(path);
    for (const bytes of Object.values(unzipSync(await readFile(path)))) {
      const text = Buffer.from(bytes).toString();
      expect(text.includes(key) || text.includes(baseUrl)).toBe(false);
    }
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
