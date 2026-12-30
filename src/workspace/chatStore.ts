import { omitWarning } from './sourcesPolicy';
import { useSyncExternalStore } from 'react';
import type { BundleData } from '../domain';
import { activeGeneration, generation, libraryKey } from './sourcesKey';
import {
  ChatBookSchema,
  emptyChats,
  portableChats,
  addBookHistory,
  createThread,
  type ChatBook,
  type StartOptions,
} from './chatModel';

const base = 'autodidaction:threads:v1';
const key = libraryKey(base);
let cached: ChatBook = emptyChats();
let previous: string | null = null;
export function chatSnapshot() {
  const raw = localStorage.getItem(key);
  if (raw !== previous) {
    cached = raw === null ? emptyChats() : ChatBookSchema.parse(JSON.parse(raw));
    previous = raw;
  }
  return cached;
}
function subscribe(refresh: () => void) {
  const notify = (e: StorageEvent) => {
    if (!e.key || e.key === key) refresh();
  };
  window.addEventListener('storage', notify);
  window.addEventListener('wi:chats', refresh);
  return () => {
    window.removeEventListener('storage', notify);
    window.removeEventListener('wi:chats', refresh);
  };
}
export function useChats() {
  return useSyncExternalStore(subscribe, chatSnapshot);
}
// Compare the captured snapshot with the actual record before committing any
// provider result. Never roll an old request into a replacement generation.
export function updateChats<T>(change: (book: ChatBook) => T, expected?: ChatBook) {
  const old = chatSnapshot();
  const stale = () =>
    Error('This conversation changed elsewhere. Review the latest messages and retry.');
  if (expected && expected !== old) throw stale();
  const book = structuredClone(old);
  const result = change(book);
  const validated = ChatBookSchema.parse(book);
  const raw = JSON.stringify(validated);
  if (activeGeneration().id !== generation.id || localStorage.getItem(key) !== previous)
    throw stale();
  localStorage.setItem(key, raw);
  previous = raw;
  cached = validated;
  window.dispatchEvent(new Event('wi:chats'));
  return result;
}
// One-shot intent exists only in this tab. A reload or portable import never sends a draft.
const launch = new Map<string, string>();
export function startThread(options: StartOptions = {}) {
  const id = updateChats((book) => createThread(book, options).id);
  if (options.question?.trim()) launch.set(id, options.question);
  return id;
}
export function takeLaunch(thread: string, draft: string) {
  const pending = launch.get(thread);
  launch.delete(thread);
  return !!pending && pending === draft;
}
export function exportChats(omit = true) {
  const active = chatSnapshot();
  const out = portableChats(active);
  if (!omit && out.messages.some((m, i) => m.omitted && !active.messages[i].omitted))
    throw Error(omitWarning);
  return out;
}
export function stageChats(
  value: unknown,
  keyFor: (base: string) => string,
  legacy: BundleData[] = [],
) {
  const book = ChatBookSchema.parse(value ?? emptyChats());
  for (const t of book.threads) {
    t.draft = '';
    t.pasted = false;
    t.eligible = false;
    t.includeArchived = false;
    t.material = undefined;
    if (t.memory === 'shared') t.memory = 'thread';
  }
  for (const data of legacy) addBookHistory(book, data);
  localStorage.setItem(keyFor(base), JSON.stringify(ChatBookSchema.parse(book)));
}
export function ingestBook(data: BundleData) {
  if (
    data.state.chat.length &&
    !chatSnapshot().threads.some((t) => t.legacy === data.state.book.id)
  )
    updateChats((book) => addBookHistory(book, data));
}
