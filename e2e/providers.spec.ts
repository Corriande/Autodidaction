import { expect, test, type Page } from '@playwright/test';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { unzipSync } from 'fflate';
import type { TutorRequest } from '../src/domain';
import { createAdapter } from '../server/adapters';

const fixture = 'phase2_harness/harness/fixtures/basic-book/';
const preference = 'Use geometric explanations before symbolic ones.';
async function snapshot(page: Page) {
  return page.evaluate(async () => {
    const url = '/src/persistence/WorkingRepository.ts';
    const { WorkingRepository } = (await import(
      url
    )) as typeof import('../src/persistence/WorkingRepository');
    const data = (await new WorkingRepository().load())!;
    return {
      state: data.state,
      pdf: Array.from(data.pdf),
      assets: Object.fromEntries(
        Object.entries(data.assets).map(([id, bytes]) => [id, Array.from(bytes)]),
      ),
    };
  });
}
function expectedHistory(chat: TutorRequest['recentChat']) {
  return chat.slice(-8).map((message) => {
    const copy = { ...message };
    delete copy.proposals;
    return copy;
  });
}
async function study(page: Page) {
  await page.goto('/#reader');
  await page.getByTestId('pdf-input').setInputFiles(fixture + 'fixture.pdf');
  await expect(page.getByLabel('Page number')).toHaveValue('1');
  await page.getByTestId('source-map-input').setInputFiles(fixture + 'expected-source-map.json');
  await page.getByRole('button', { name: 'Linear Independence 6', exact: true }).click();
  await expect(page.locator('.textLayer')).toContainText('linearly independent');
  await ask(page, 'Help me understand this page.', 'only the trivial solution');
  await page.getByRole('button', { name: 'Notes', exact: true }).click();
  await ask(page, 'Save a preference: ' + preference, 'Your requested preference is below.');
  await expect(page.locator('.preference-text')).toHaveText(preference);
  await page.getByRole('button', { name: 'Draw highlight', exact: true }).click();
  const box = (await page.locator('.highlight-interaction').boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.24, box.y + box.height * 0.165);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.76, box.y + box.height * 0.322, { steps: 5 });
  await page.mouse.up();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Save highlight', exact: true })
    .click();
  await expect(page.getByAltText('Original highlight crop')).toBeVisible();
  await page.getByRole('button', { name: 'Notes', exact: true }).click();
  await page.getByRole('button', { name: 'Draft learning note', exact: true }).click();
  await page.getByRole('button', { name: 'Save learning note', exact: true }).click();
  await expect(page.locator('.learning-note-card')).toHaveCount(1);
  await page.getByRole('button', { name: 'Review', exact: true }).click();
  await page.getByRole('button', { name: 'Suggest review', exact: true }).click();
  await page.getByRole('button', { name: 'Save review', exact: true }).click();
  await expect(page.locator('.review-card')).toHaveCount(1);
}
async function ask(page: Page, question: string, answer: string) {
  const count = await page.locator('.chat-message').count();
  await page.getByLabel('Ask about the textbook').fill(question);
  await page.getByRole('button', { name: 'Send question', exact: true }).click();
  await expect(page.locator('.chat-message')).toHaveCount(count + 2);
  await expect(page.locator('.tutor-response > .study-prose').last()).toContainText(answer);
}
test('one book continues across offline, real keyless localhost and simulated Claude without exporting credentials', async ({
  page,
}, testInfo) => {
  const consoleMessages: string[] = [];
  page.on('console', (m) => consoleMessages.push(m.text()));
  const localCalls: { auth?: string; model: string; path?: string; request: TutorRequest }[] = [];
  const server = createServer(async (req, res) => {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    const body = JSON.parse(raw);
    const request = JSON.parse(body.messages[1].content);
    localCalls.push({ auth: req.headers.authorization, model: body.model, path: req.url, request });
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        choices: [
          {
            message: {
              role: 'assistant',
              content: request.userMessage.includes('Connection test')
                ? 'Ready'
                : 'Local explanation about arrows.',
            },
            finish_reason: 'stop',
          },
        ],
      }),
    );
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const address = server.address();
    if (!address || typeof address === 'string') throw Error('No local port.');
    const baseUrl = 'http://127.0.0.1:' + address.port + '/v1';
    await study(page);
    const original = await snapshot(page);
    expect(original.state.reader.pageNumber).toBe(6);
    expect(original.state.notes).toHaveLength(1);
    expect(original.state.reviews).toHaveLength(1);
    expect(Object.keys(original.assets)).toHaveLength(1);
    await ask(page, 'Explain this using my preference.', 'This condition checks');
    const a = await snapshot(page);
    await page.getByRole('button', { name: 'Models', exact: true }).click();
    await page.getByText('Choose tutor connection').click();
    const picker = page.getByLabel('AI provider');
    const apply = page.getByRole('button', { name: 'Use Provider', exact: true });
    await picker.selectOption('compatible');
    await page.getByLabel('Base URL').fill(baseUrl);
    await page.getByLabel('Model', { exact: true }).fill('local-test');
    await page.getByRole('button', { name: 'Test Connection' }).click();
    await expect(page.locator('.connection [role=status]')).toContainText('Connection successful');
    expect(localCalls[0].request.recentChat).toEqual([]);
    expect(localCalls[0].request.learnerContext).toEqual({
      preferences: [],
      notes: [],
      reviews: [],
    });
    expect(localCalls[0].request.sourceContext.title).not.toBe(a.state.book.title);
    expect(await snapshot(page)).toEqual(a);
    await apply.click();
    await expect(page.locator('.connection [role=status]')).toContainText('Now using Custom');
    await expect(page.getByText(/Text only. This model/)).toBeVisible();
    await page.getByRole('button', { name: 'Highlights', exact: true }).click();
    await page.getByRole('button', { name: 'Describe highlight' }).click();
    await expect(page.getByRole('alert')).toContainText('cannot inspect');
    expect(await snapshot(page)).toEqual(a);
    await ask(page, 'Continue using the equation in the text.', 'Local explanation');
    expect(localCalls).toHaveLength(2);
    expect(
      localCalls.every(
        (c) =>
          c.auth === undefined && c.model === 'local-test' && c.path === '/v1/chat/completions',
      ),
    ).toBe(true);
    const b = localCalls[1].request;
    expect(a.state.chat.some((m) => m.proposals?.some((p) => p.authorizationId))).toBe(true);
    expect(b.recentChat).toEqual(expectedHistory(a.state.chat));
    expect(JSON.stringify(b)).not.toContain('authorizationId');
    expect(b.learnerContext).toEqual({
      preferences: a.state.preferences,
      notes: a.state.notes,
      reviews: a.state.reviews,
    });
    expect(b.sourceContext.section?.title).toBe('Linear Independence');
    expect(b.pageContext.text).toContain('linearly independent');
    expect(b.selectedHighlights?.[0].highlight).toEqual(a.state.highlights[0]);
    expect(JSON.stringify(b)).not.toContain('base64');
    await page.getByRole('button', { name: 'Models', exact: true }).click();
    const beforeC = await snapshot(page);
    const secret = 'synthetic-claude-' + crypto.randomUUID();
    await picker.selectOption('claude');
    await page.getByLabel('API key', { exact: true }).fill(secret);
    await page.getByLabel('Model', { exact: true }).fill('claude-test');
    await page.getByLabel('Model supports page and highlight images').check();
    const configuring = page.waitForResponse('**/api/provider/use');
    await apply.click();
    const session = await (await configuring).json();
    expect(session.id).toBe('claude');
    expect(JSON.stringify(session)).not.toContain(secret);
    await expect(page.locator('.connection [role=status]')).toContainText('Now using Claude');
    expect(await snapshot(page)).toEqual(beforeC);
    // Simulate only this cloud transport. Exercise Claude formatting and parsing in Node.
    let claudeContext: TutorRequest | undefined;
    const claude = createAdapter(
      { id: 'claude', model: 'claude-test', apiKey: secret, vision: true },
      {
        subscription: {
          respond: async () => {
            throw Error('Unexpected subscription call');
          },
        },
        http: async (_url, opts) => {
          const blocks = JSON.parse(String(opts?.body)).messages[0].content;
          claudeContext = JSON.parse(
            blocks.find((block: { type: string }) => block.type === 'text').text,
          );
          expect(blocks.some((block: { type: string }) => block.type === 'image')).toBe(true);
          return Response.json({
            content: [
              {
                type: 'text',
                text: JSON.stringify({
                  message: 'Claude continued from the local answer.',
                  proposals: [{ type: 'review', priority: 9 }],
                }),
              },
            ],
          });
        },
      },
    );
    await page.route('**/api/provider/respond', async (route) => {
      const body = route.request().postDataJSON();
      expect(body.handle).toBe(session.handle);
      expect(JSON.stringify(body)).not.toContain(secret);
      await route.fulfill({ json: await claude.respond(body.request) });
    });
    await ask(page, 'Continue again.', 'Claude continued');
    expect(claudeContext?.recentChat).toEqual(expectedHistory(beforeC.state.chat));
    expect(JSON.stringify(claudeContext)).not.toContain('authorizationId');
    expect(claudeContext?.learnerContext).toEqual(b.learnerContext);
    const final = await snapshot(page);
    expect(final.state.chat.slice(0, a.state.chat.length)).toEqual(a.state.chat);
    expect(final.state.chat.slice(-4).map((m) => m.content)).toEqual([
      'Continue using the equation in the text.',
      'Local explanation about arrows.',
      'Continue again.',
      'Claude continued from the local answer.',
    ]);
    expect({
      ...final,
      state: {
        ...final.state,
        chat: original.state.chat,
        book: { ...final.state.book, updatedAt: original.state.book.updatedAt },
      },
    }).toEqual(original);
    expect(JSON.stringify(final)).not.toContain(secret);
    expect(consoleMessages.join(' ')).not.toContain(secret);
    expect(await page.locator('body').innerText()).not.toContain(secret);
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Save Learning State' }).click();
    const file = testInfo.outputPath('switched.autodidaction');
    await (await download).saveAs(file);
    for (const entry of Object.values(unzipSync(await readFile(file)))) {
      const raw = Buffer.from(entry).toString();
      for (const forbidden of [secret, session.handle, baseUrl, 'claude-test', 'local-test'])
        expect(raw).not.toContain(forbidden);
    }
    await page.unroute('**/api/provider/respond');
    await picker.selectOption('mock');
    await apply.click();
    await expect(page.locator('.connection [role=status]')).toContainText('Offline mock');
    expect(await snapshot(page)).toEqual(final);
  } finally {
    server.closeAllConnections();
    server.close();
  }
});

test('provider settings isolate keys, report local errors safely and keep the active session on failed tests', async ({
  page,
}) => {
  const key = 'local-' + crypto.randomUUID();
  const logs: string[] = [];
  page.on('console', (message) => logs.push(message.text()));
  const headers: (string | undefined)[] = [];
  const server = createServer((req, res) => {
    headers.push(req.headers.authorization);
    if (req.url === '/broken/chat/completions') {
      res.writeHead(401);
      res.end(JSON.stringify({ error: { message: key } }));
      return;
    }
    res.end(JSON.stringify({ choices: [{ message: { content: 'Ready' } }] }));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const address = server.address();
    if (!address || typeof address === 'string') throw Error('No test port');
    const origin = 'http://127.0.0.1:' + address.port;
    await page.goto('/#reader');
    await page.getByTestId('pdf-input').setInputFiles(fixture + 'fixture.pdf');
    await page.getByRole('button', { name: 'Models', exact: true }).click();
    await page.getByText('Choose tutor connection').click();
    const picker = page.getByLabel('AI provider');
    const testButton = page.getByRole('button', { name: 'Test Connection' });
    const secret = page.getByLabel(/^API key/);
    const model = page.getByLabel('Model', { exact: true });
    const base = page.getByLabel('Base URL');
    const before = await snapshot(page);
    for (const id of ['openai', 'gemini', 'claude']) {
      await picker.selectOption(id);
      await expect(secret).toHaveValue('');
      await expect(secret).toHaveAttribute('type', 'password');
      await model.fill('test-model');
      await testButton.click();
      await expect(page.getByRole('alert')).toContainText('Enter an API key');
      await secret.fill('temporary-' + id);
    }
    await picker.selectOption('compatible');
    await expect(secret).toHaveValue('');
    await base.fill(origin + '/broken');
    await model.fill('private-local');
    await secret.fill(key);
    await testButton.click();
    await expect(page.getByRole('alert')).toContainText('key was rejected');
    await expect(page.locator('.desktop-tutor .pill')).toHaveText('Offline mock');
    expect(await page.locator('body').innerText()).not.toContain(key);
    await base.fill(origin + '/v1');
    await expect(secret).toHaveValue('');
    await testButton.click();
    await expect(page.locator('.connection [role=status]')).toContainText('successful');
    expect(headers).toEqual(['Bearer ' + key, undefined]);
    expect(logs.join(' ')).not.toContain(key);
    expect(await snapshot(page)).toEqual(before);
    await expect(
      page.getByLabel('Model supports function calls and tool results'),
    ).not.toBeChecked();
    await page.getByRole('button', { name: 'Use Provider', exact: true }).click();
    await expect(page.locator('.connection [role=status]')).toContainText('Now using Custom');
    await ask(page, 'Could you explain this page?', 'Ready');
    const providerCalls = headers.length;
    await ask(page, 'Save a note: Check the definition again.', 'Your requested note is below.');
    await page.getByRole('button', { name: 'View saved note', exact: true }).click();
    await expect(page.locator('.note-body')).toHaveText('Check the definition again.');
    expect(headers).toHaveLength(providerCalls);
    expect((await snapshot(page)).state.notes).toHaveLength(1);
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
