import { libraryKey } from '../workspace/sourcesKey';
import { openDB, deleteDB } from 'idb';

export const DATABASE_NAME = libraryKey('autodidaction');
export const DATABASE_VERSION = 1;
export const STORES = [
  'books',
  'readerState',
  'sourceMaps',
  'chatMessages',
  'preferences',
  'learningNotes',
  'reviews',
  'highlights',
  'highlightAssets',
  'metadata',
] as const;
export type StoreName = (typeof STORES)[number];

export const openDatabase = (name = DATABASE_NAME) =>
  openDB(name, DATABASE_VERSION, {
    upgrade(db) {
      // Add migrations here when DATABASE_VERSION changes. Existing stores are retained.
      for (const store of STORES)
        if (!db.objectStoreNames.contains(store)) db.createObjectStore(store);
    },
  });
export const deleteDatabase = (name = DATABASE_NAME) => deleteDB(name);
