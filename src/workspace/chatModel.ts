import { z } from 'zod';
import { newId, nowISO, type BundleData } from '../domain';

const id = z.string().uuid();
const date = z.string().datetime();
const memory = z.enum(['fresh', 'thread', 'shared', 'independent']);
export type Memory = z.infer<typeof memory>;
const threadSchema = z.strictObject({
  id,
  title: z.string().trim().min(1).max(200),
  subject: id.optional(),
  attempt: id.optional(),
  memory,
  material: id.optional(),
  includeArchived: z.boolean(),
  eligible: z.boolean(),
  archived: z.boolean(),
  pinned: z.boolean(),
  lineage: z.strictObject({ parent: id, cutoff: id, removed: z.boolean() }).optional(),
  turns: z.array(id).max(50000),
  draft: z.string().max(4000),
  pasted: z.boolean(),
  created: date,
  updated: date,
  revision: z.int().nonnegative(),
  legacy: id.optional(),
});
const messageSchema = z.strictObject({
  id,
  origin: id,
  at: date,
  role: z.enum(['user', 'assistant', 'problem']),
  text: z.string().min(1).max(100000),
  subject: id.optional(),
  attempt: id.optional(),
  hint: z.boolean().optional(),
  private: z.boolean().optional(),
  omitted: z.boolean().optional(),
  correction: z.string().trim().min(1).max(4000).optional(),
  operation: id.optional(),
  route: z.enum(['mock', 'claude', 'openai', 'chatgpt', 'gemini', 'compatible']).optional(),
  version: z.string().max(200).optional(),
  scope: z.int().nonnegative().optional(),
  uses: z.array(id).max(64).optional(),
  page: z.int().positive().optional(),
  material: id.optional(),
  legacy: id.optional(),
});
const shape = z.strictObject({
  version: z.literal(1),
  threads: z.array(threadSchema).max(10000),
  messages: z.array(messageSchema).max(100000),
});
export type Thread = z.infer<typeof threadSchema>;
export type Message = z.infer<typeof messageSchema>;
export type ChatBook = z.infer<typeof shape>;
export const ChatBookSchema = shape.superRefine((book, ctx) => {
  const fail = () =>
    ctx.addIssue({
      code: 'custom',
      message: 'Invalid conversation identities, references or branch.',
    });
  const threads = new Map(book.threads.map((t) => [t.id, t]));
  const all = new Set(book.messages.map((m) => m.id));
  const live = new Set<string>();
  if (threads.size !== book.threads.length || all.size !== book.messages.length) return fail();
  const checked = new Set<string>();
  for (const t of book.threads) {
    if (new Set(t.turns).size !== t.turns.length) return fail();
    for (const key of t.turns) {
      if (!all.has(key)) return fail();
      live.add(key);
    }
    const link = t.lineage;
    if (link) {
      const i = t.turns.indexOf(link.cutoff);
      const parent = threads.get(link.parent);
      if (i < 0 || link.parent === t.id || (link.removed ? !!parent : !parent)) return fail();
      if (parent && t.turns.slice(0, i + 1).some((key, j) => key !== parent.turns[j]))
        return fail();
    }
    let next: Thread | undefined = t;
    const seen = new Set<string>();
    while (next && !checked.has(next.id)) {
      if (seen.has(next.id)) return fail();
      seen.add(next.id);
      next = next.lineage ? threads.get(next.lineage.parent) : undefined;
    }
    for (const k of seen) checked.add(k);
  }
  if (live.size !== all.size) return fail();
  for (const m of book.messages) if (m.uses?.some((k) => !live.has(k) || k === m.id)) return fail();
});
export const emptyChats = (): ChatBook => ({ version: 1, threads: [], messages: [] });
export function findThread(book: ChatBook, id: string) {
  const thread = book.threads.find((t) => t.id === id);
  if (!thread) throw Error('This conversation is unavailable. Return to Chats.');
  return thread;
}
export function visibleMessages(book: ChatBook, t: Thread) {
  const map = new Map(book.messages.map((m) => [m.id, m]));
  return t.turns.map((id) => map.get(id)!);
}
export type StartOptions = {
  title?: string;
  subject?: string;
  attempt?: string;
  problem?: string;
  work?: string;
  draft?: string;
  question?: string;
  memory?: Memory;
  material?: string;
  pasted?: boolean;
};
export function bulkText(text: string) {
  return (
    text.length >= 1600 ||
    /^\s*(?:https?:\/\/|data:|>|<!doctype|<html|%PDF|(?:article|source|ocr|attachment)\s*:)/im.test(
      text,
    )
  );
}
export function createThread(book: ChatBook, options: StartOptions = {}) {
  const { subject, attempt, material, problem, work } = options;
  const at = nowISO();
  const draft = options.question ?? options.draft ?? '';
  const pasted = !!options.pasted || bulkText(draft);
  const title = (
    options.title?.trim() ||
    (!pasted && options.question?.trim().slice(0, 64)) ||
    'New conversation'
  ).slice(0, 200);
  const thread: Thread = {
    id: newId(),
    title,
    subject,
    attempt,
    memory: options.memory ?? 'thread',
    material,
    archived: false,
    eligible: true,
    pinned: false,
    includeArchived: false,
    turns: [],
    draft,
    pasted,
    created: at,
    updated: at,
    revision: 0,
  };
  book.threads.unshift(thread);
  if (problem) appendMessage(book, thread, 'problem', problem);
  if (work) appendMessage(book, thread, 'user', work);
  return thread;
}
export function appendMessage(
  book: ChatBook,
  t: Thread,
  role: Message['role'],
  text: string,
  meta: Partial<Omit<Message, 'role' | 'text' | 'at' | 'origin'>> = {},
) {
  const m: Message = {
    id: newId(),
    origin: t.id,
    at: nowISO(),
    subject: t.subject,
    attempt: t.attempt,
    role,
    text,
    ...meta,
  };
  if (bulkText(text)) m.private = true;
  t.turns.push(m.id);
  book.messages.push(m);
  t.updated = m.at;
  t.revision++;
  if (role === 'user' && !m.private && t.title === 'New conversation')
    t.title = text.trim().slice(0, 64) || t.title;
  return m;
}
export function branchAt(book: ChatBook, id: string, cutoff: string) {
  const t = findThread(book, id),
    index = t.turns.indexOf(cutoff);
  if (index < 0 || book.messages.find((m) => m.id === cutoff)?.omitted)
    throw Error('Choose an available, completed message.');
  const child = createThread(book, {
    subject: t.subject,
    title: 'Branch · ' + t.title,
    attempt: t.attempt,
    memory: t.attempt ? 'independent' : t.memory === 'shared' ? 'thread' : t.memory,
  });
  child.eligible = t.eligible;
  child.lineage = { parent: t.id, cutoff, removed: false };
  child.turns = t.turns.slice(0, index + 1);
  return child;
}
function descendants(book: ChatBook, roots: Set<string>) {
  const uses = new Map<string, string[]>();
  for (const m of book.messages)
    for (const k of m.uses ?? []) {
      const list = uses.get(k) ?? [];
      list.push(m.id);
      uses.set(k, list);
    }
  for (const k of roots) for (const child of uses.get(k) ?? []) roots.add(child);
  return roots;
}
function redact(m: Message, label: string) {
  return { id: m.id, origin: m.origin, role: m.role, at: m.at, text: label, omitted: true };
}
export function correctTurn(book: ChatBook, id: string, text: string) {
  const m = book.messages.find((m) => m.id === id);
  if (!m || m.omitted || m.role !== 'user' || !text.trim())
    throw Error('Choose an available statement and enter a correction.');
  m.correction = text.trim();
  if (bulkText(text)) m.private = true;
  const changed = descendants(book, new Set([id]));
  book.messages = book.messages.map((row) =>
    row.id !== id && changed.has(row.id) ? redact(row, 'Reply withdrawn after correction') : row,
  );
  for (const t of book.threads) if (t.turns.some((k) => changed.has(k))) t.revision++;
}
export function previewRemoval(book: ChatBook, id: string) {
  const t = findThread(book, id),
    survivors = book.threads.filter((x) => x !== t);
  const keep = new Set(survivors.flatMap((x) => x.turns));
  const shared = t.turns.filter((k) => keep.has(k)).length;
  const erased = descendants(book, new Set(t.turns));
  return {
    shared,
    unique: t.turns.length - shared,
    affected: survivors.filter((s) => s.turns.some((k) => erased.has(k))).length,
    dependent: [...erased].filter((k) => keep.has(k)).length - shared,
    attempt: t.attempt,
  };
}
export function removeThread(book: ChatBook, id: string, erase: boolean) {
  const thread = findThread(book, id);
  book.threads = book.threads.filter((t) => t !== thread);
  const live = new Set(book.threads.flatMap((t) => t.turns));
  const deleted = descendants(book, new Set(thread.turns.filter((k) => erase || !live.has(k))));
  for (const t of book.threads) {
    if (t.lineage?.parent === id) t.lineage.removed = true;
    if (t.turns.some((k) => deleted.has(k))) {
      t.title = 'Conversation with removed content';
      t.revision++;
    }
  }
  book.messages = book.messages
    .filter((m) => live.has(m.id))
    .map((m) => (deleted.has(m.id) ? redact(m, 'Message erased') : m));
}
export function portableChats(book: ChatBook) {
  const removed = descendants(
    book,
    new Set(
      book.messages
        .filter((m) => m.private || bulkText(m.text) || bulkText(m.correction ?? ''))
        .map((m) => m.id),
    ),
  );
  return ChatBookSchema.parse({
    ...book,
    threads: book.threads.map((t) => ({ ...t, draft: '', pasted: false })),
    messages: book.messages.map((m) =>
      removed.has(m.id) ? redact(m, 'Private material kept on original device') : m,
    ),
  });
}
// Keep prior PDF conversations linked to their book. These are read-only historical turns,
// never a session grant or an invitation to replay provider outputs.
export function addBookHistory(book: ChatBook, data: BundleData) {
  const { chat, book: source } = data.state;
  if (!chat.length || book.threads.some((t) => t.legacy === source.id)) return;
  const t = createThread(book, { title: source.title || 'Imported conversation', memory: 'fresh' });
  t.legacy = source.id;
  t.eligible = false;
  t.created = chat[0].createdAt;
  t.updated = chat[chat.length - 1].createdAt;
  const ids = new Set(book.messages.map((m) => m.id));
  for (const m of chat) {
    if (ids.has(m.id)) throw Error('Overlapping transcript. Import it into a separate library.');
    book.messages.push({
      id: m.id,
      origin: t.id,
      legacy: source.id,
      role: m.role,
      text: m.content,
      page: m.pageNumber,
      at: m.createdAt,
      private: bulkText(m.content),
    });
    t.turns.push(m.id);
  }
}
