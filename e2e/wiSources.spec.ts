import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { unzipSync, strFromU8 } from 'fflate';
const fixture = 'phase2_harness/harness/fixtures/legacy.autodidaction';
test('restore a library with offline artifacts, moved file and rollback', async ({
  page: p,
  browser,
  baseURL,
}, info) => {
  const calls: string[] = [];
  p.on('request', (r) => {
    if (r.method() === 'POST' && !r.url().includes('/library/')) calls.push(r.url());
  });
  await p.goto('/#sources');
  const choose = p.getByLabel('Import learning file', { exact: true });
  await choose.setInputFiles(fixture);
  await expect(p.getByText(/12 messages/).first()).toBeVisible();
  const book = p.waitForEvent('download');
  await p.getByRole('button', { name: 'Recover original', exact: true }).first().click();
  const moved = info.outputPath('renamed.pdf');
  await (await book).saveAs(moved);
  await p.getByRole('button', { name: 'Cancel import' }).click();
  await expect(p.getByRole('button', { name: 'Recover original', exact: true })).toHaveCount(0);
  await choose.setInputFiles(fixture);
  await p.getByRole('button', { name: 'Open as separate library' }).click();
  await expect(p.getByText(/Disconnected/).first()).toBeVisible();
  const history = p.getByText('Saved study material', { exact: true }).first();
  await history.click();
  await expect(p.getByText(/vector redundancy/).first()).toBeVisible();
  const result = p.waitForEvent('download');
  await p.getByRole('button', { name: 'Export library', exact: true }).click();
  const portable = info.outputPath('history.library');
  await (await result).saveAs(portable);
  const unpacked = unzipSync(await readFile(portable));
  const nested = unzipSync(
    Object.entries(unpacked).find(([key]) => key.endsWith('.autodidaction'))![1],
  );
  expect(Object.keys(nested)).not.toContain('source/textbook.pdf');
  expect(strFromU8(nested['learning/chat.jsonl'])).toContain('assistant');
  await p.screenshot({ path: 'artifacts/wi-library.png', fullPage: true });
  const actual = await p.evaluate(async () => {
    const path = '/src/workspace/sources.ts';
    const { inspectLibrary } = (await import(path)) as typeof import('../src/workspace/sources');
    return (await inspectLibrary()).bytes;
  });
  expect(actual).toBe((await readFile(portable)).length);
  console.log('Portable bytes independently measured', actual);
  const q = await browser.newPage({ baseURL });
  try {
    q.on('request', (r) => {
      if (r.method() === 'POST' && !r.url().includes('/library/')) calls.push(r.url());
    });
    await q.goto('/#sources');
    await q.getByLabel('Import learning file', { exact: true }).setInputFiles(portable);
    await q.getByRole('button', { name: 'Open as separate library' }).click();
    await expect(q.getByText(/Disconnected/).first()).toBeVisible();
    await q.getByLabel('Connect files', { exact: true }).setInputFiles([moved, moved, fixture]);
    await expect(q.getByText(/Duplicate file/).first()).toBeVisible();
    await q.getByRole('button', { name: 'Disconnect', exact: true }).click();
    await expect(q.getByRole('button', { name: 'Open original', exact: true })).toBeDisabled();
    await q.getByLabel('Connect files', { exact: true }).setInputFiles([moved, fixture]);
    await expect(q.getByText(/Unsupported/).first()).toBeVisible();
    await q.getByRole('button', { name: 'Open original', exact: true }).first().click();
    await expect(q.getByLabel('Page number')).toHaveValue('6');
    await expect(q.locator('.textLayer')).toContainText('linearly independent');
    await q.goto('/#sources');
    await q.reload();
    await expect(q.getByText(/Disconnected/).first()).toBeVisible();
    await q.getByRole('button', { name: 'Return to previous library' }).click();
    await expect(q.getByRole('button', { name: 'Open original', exact: true })).toHaveCount(0);
  } finally {
    await q.close();
  }
  expect(calls).toEqual([]);
});

test('occupied legacy store, stale preview, write refusal, lost acknowledgement, duplicate restore and rollback', async ({
  page: p,
}) => {
  const bytes = Array.from(await readFile(fixture));
  await p.goto('/#sources');
  await expect(p.getByRole('button', { name: 'Export library' })).toBeEnabled();
  const summary = await p.evaluate(async (raw) => {
    const path = '/src/workspace/sources.ts';
    const api = (await import(path)) as typeof import('../src/workspace/sources');
    const subjectPath = '/src/subjects/store.ts';
    const modelPath = '/src/subjects/model.ts';
    const database = '/src/persistence/WorkingRepository.ts';
    const { WorkingRepository } = (await import(
      database
    )) as typeof import('../src/persistence/WorkingRepository');
    const repo = new WorkingRepository();
    const { newSubject } = (await import(modelPath)) as typeof import('../src/subjects/model');
    const { saveSubject } = (await import(subjectPath)) as typeof import('../src/subjects/store');
    const incoming = new Uint8Array(raw);
    const old = (await api.stageImport(incoming)).books[0];
    const original = structuredClone(old);
    original.state.notes[0].body = 'Independent original note';
    await repo.save(original);
    await saveSubject(newSubject('Unrelated sentinel'), 0);
    const stale = await api.stageImport(incoming);
    await saveSubject(newSubject('Later change'), 0);
    const staleRefused = await api.activate(stale).then(
      () => false,
      (e: Error) => e.message.includes('changed'),
    );
    const candidate = await api.stageImport(incoming);
    const pointer = 'autodidaction:active-generation';
    const write = Storage.prototype.setItem;
    const fail = async (after: boolean) => {
      Storage.prototype.setItem = function (k: string, v: string) {
        if (k === pointer && !after) throw new DOMException('Out of space', 'QuotaExceededError');
        write.call(this, k, v);
        if (k === pointer) throw Error('Lost acknowledgment');
      };
      try {
        return await api.activate(candidate).then(
          () => '',
          (e: Error) => e.message,
        );
      } finally {
        Storage.prototype.setItem = write;
      }
    };
    const blocked = await fail(false);
    const unaffected =
      localStorage.getItem(pointer) === null &&
      (await repo.load())?.state.notes[0].body === 'Independent original note';
    const lost = await fail(true);
    return { blocked, unaffected, staleRefused, lost };
  }, bytes);
  expect(summary).toEqual({
    blocked: 'Out of space',
    unaffected: true,
    staleRefused: true,
    lost: 'Lost acknowledgment',
  });
  await p.reload();
  await expect(p.getByText(/Disconnected/).first()).toBeVisible();
  await p.getByLabel('Import learning file', { exact: true }).setInputFiles(fixture);
  await expect(p.getByText(/overlapping history/)).toBeVisible();
  await p.getByRole('button', { name: 'Open as separate library' }).click();
  await expect(p.getByText(/already active/)).toBeVisible();
  await p.getByRole('button', { name: 'Cancel import' }).click();
  await p.reload();
  await p.getByRole('button', { name: 'Return to previous library' }).click();
  await expect(p.getByText(/Saved on this device/)).toBeVisible();
  await p.getByText('Saved study material', { exact: true }).click();
  await expect(p.getByText('Independent original note')).toBeVisible();
  expect(
    await p.evaluate(async () => {
      const path = '/src/subjects/store.ts';
      const { listSubjects } = (await import(path)) as typeof import('../src/subjects/store');
      return (await listSubjects()).map((x) => x.name).sort();
    }),
  ).toEqual(['Later change', 'Unrelated sentinel']);
});
