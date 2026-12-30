import { newId } from '../domain';
import { tutorRuntime } from '../tutor/runtime';
import type { ChatBook, Thread } from './chatModel';
import { chatSnapshot } from './chatStore';
import { continuityCandidates, validateSummary } from './chatContext';
import { summarize } from './chatTutor';
import { promptRevision } from './prompts';

// Derived, tab-local receipt. Never persist the text or automatically reuse an extract.
const selected = new Map<string, { key: string; ids: string[] }>();
function revision(book: ChatBook, t: Thread, cross: boolean) {
  const scope = book.threads.filter((k) => k.id === t.id || (cross && k.subject === t.subject));
  return JSON.stringify([
    tutorRuntime.selectionVersion,
    promptRevision([cross ? 'P19' : 'P18'], t.subject),
    scope.map((k) => [k.id, k.revision, k.memory, k.eligible, k.includeArchived, k.archived]),
    continuityCandidates(book, t, cross).map((m) => m.id),
  ]);
}
export function summaryReceipt(book: ChatBook, t: Thread, cross: boolean) {
  const saved = selected.get(t.id + cross);
  if (saved && saved.key === revision(book, t, cross))
    return validateSummary({ ids: saved.ids }, continuityCandidates(book, t, cross));
}
export async function refreshConversation(
  book: ChatBook,
  t: Thread,
  cross: boolean,
  signal: AbortSignal,
) {
  if (summaryReceipt(book, t, cross)) return;
  const key = revision(book, t, cross);
  if (chatSnapshot() !== book) throw Error('Conversation changed. Preview it again.');
  const rows = await summarize(book, t, cross, signal, newId());
  signal.throwIfAborted();
  if (chatSnapshot() !== book || key !== revision(book, t, cross))
    throw Error('Conversation changed. Preview it again.');
  selected.set(t.id + cross, { key, ids: rows.map((m) => m.id) });
}
