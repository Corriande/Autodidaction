import { test, expect } from 'vitest';
import { openDB, deleteDB } from 'idb';
import { strToU8, strFromU8, zipSync, unzipSync } from 'fflate';
test('IndexedDB plain data write survives connection recreation', async () => {
  const db = await openDB('foundation', 1, {
    upgrade(db) {
      db.createObjectStore('records');
    },
  });
  await db.put('records', { id: 'one', text: 'retained' }, 'one');
  db.close();
  const reopened = await openDB('foundation');
  expect(await reopened.get('records', 'one')).toEqual({ id: 'one', text: 'retained' });
  reopened.close();
  await deleteDB('foundation');
});
test('ZIP library round trips data', () => {
  const archive = zipSync({ 'test.txt': strToU8('learning belongs to you') });
  expect(strFromU8(unzipSync(archive)['test.txt'])).toBe('learning belongs to you');
});
