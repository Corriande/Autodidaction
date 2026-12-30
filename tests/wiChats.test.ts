import { describe, expect, it } from 'vitest';
import { newId } from '../src/domain';
import { newSubject } from '../src/subjects/model';
import {
  emptyChats,
  createThread,
  appendMessage,
  findThread,
  visibleMessages,
  branchAt,
  previewRemoval,
  removeThread,
  ChatBookSchema,
  portableChats,
  correctTurn,
} from '../src/workspace/chatModel';
import { projectChat, continuityCandidates, validateSummary } from '../src/workspace/chatContext';

function seed() {
  const subject = newSubject('Linear algebra');
  const book = emptyChats();
  const parent = createThread(book, {
    title: 'LA proof',
    subject: subject.id,
    attempt: newId(),
    problem: 'Test linear independence',
    work: 'Start with a diagram',
  });
  const split = parent.turns[1];
  appendMessage(book, parent, 'assistant', 'PARENT_HINT', { hint: true });
  appendMessage(book, parent, 'user', 'LATER_REPLY');
  const a = branchAt(book, parent.id, split);
  const b = branchAt(book, parent.id, split);
  const c = branchAt(book, a.id, a.turns[0]);
  return { book, parent, a, b, c, subject };
}
describe('WI chats', () => {
  it('M10 preserves independent drafts, identity and separate unclassified history', () => {
    const book = emptyChats();
    const a = createThread(book, { title: 'Proof', draft: 'Unsent words' });
    const b = createThread(book, { title: 'Proof' });
    appendMessage(book, b, 'user', 'One separate turn');
    const restored = ChatBookSchema.parse(JSON.parse(JSON.stringify(book)));
    expect(visibleMessages(restored, findThread(restored, a.id))).toHaveLength(0);
    expect(restored.threads.find((t) => t.id === a.id)?.draft).toBe('Unsent words');
    expect(restored.threads.find((t) => t.id === b.id)?.subject).toBeUndefined();
    expect(JSON.stringify(portableChats(restored))).not.toContain('Unsent words');
  });
  it('M10 removes private material, generated copies and local work from portable history', () => {
    const book = emptyChats();
    const a = createThread(book, { title: 'Example' });
    const m = appendMessage(book, a, 'user', 'PRIVATE_SOURCE', { private: true });
    appendMessage(book, a, 'assistant', 'PRIVATE_COPY', { uses: [m.id] });
    appendMessage(book, a, 'user', 'Real authored note');
    const portable = JSON.stringify(portableChats(book));
    expect(portable).not.toContain('PRIVATE');
    expect(portable).toContain('Real authored note');
    expect(book.messages[0].text).toBe('PRIVATE_SOURCE');
  });
  it('M11 J04 preserves prefixes and one existing event across a clean restore', () => {
    const { book, parent, a, b, c } = seed();
    const replay = ChatBookSchema.parse(JSON.parse(JSON.stringify(portableChats(book))));
    expect(replay.threads.flatMap((t) => t.turns)).toHaveLength(9);
    expect(replay.messages).toHaveLength(4);
    expect(new Set(replay.threads.map((t) => t.attempt))).toEqual(new Set([parent.attempt]));
    expect(a.turns).toEqual(b.turns);
    expect(c.turns).toEqual(parent.turns.slice(0, 1));
    const child = branchAt(book, parent.id, parent.turns[2]);
    expect(visibleMessages(book, child).at(-1)?.hint).toBe(true);
    expect(() => branchAt(book, a.id, parent.turns[3])).toThrow();
    const missing = structuredClone(replay);
    missing.messages.shift();
    expect(() => ChatBookSchema.parse(missing)).toThrow();
    const cycle = structuredClone(replay);
    findThread(cycle, a.id).lineage!.parent = c.id;
    expect(() => ChatBookSchema.parse(cycle)).toThrow();
  });
  it.each([true, false])('M12 R06 previews shared retention and erasure %s', (erase) => {
    const { book, parent, a } = seed();
    const before = JSON.stringify(book);
    expect(previewRemoval(book, parent.id).shared).toBe(2);
    expect(JSON.stringify(book)).toBe(before);
    removeThread(book, parent.id, erase);
    const result = ChatBookSchema.parse(JSON.parse(JSON.stringify(portableChats(book))));
    expect(result.messages).toHaveLength(2);
    expect(result.threads.flatMap((t) => t.turns)).toHaveLength(5);
    expect(result.messages.some((m) => m.text.includes('diagram'))).toBe(!erase);
    expect(JSON.stringify(result)).not.toContain('PARENT_HINT');
    expect(findThread(result, a.id).attempt).toBe(parent.attempt);
  });
  it('M13 broad, independent and fresh are distinct payload boundaries', () => {
    const { book, subject, parent, a } = seed();
    const n = {
      id: newId(),
      kind: 'learner' as const,
      enabled: true,
      text: 'OLD',
      corrections: ['diagram CORRECTED'],
    };
    subject.notes.push(n);
    a.memory = 'shared';
    const preview = () =>
      JSON.stringify(projectChat(book, a, { subject, profile: ['PROFILE'], question: 'diagram' }));
    expect(preview()).toContain('CORRECTED');
    expect(preview()).not.toMatch(/PARENT_HINT|LATER_REPLY|OLD/);
    n.enabled = false;
    expect(preview()).not.toContain('CORRECTED');
    a.memory = 'independent';
    expect(preview()).not.toContain('PROFILE');
    expect(preview()).toContain('linear independence');
    a.memory = 'fresh';
    expect(preview()).not.toMatch(/linear independence|PROFILE/);
    const after = branchAt(book, parent.id, parent.turns[2]);
    after.memory = 'independent';
    expect(
      JSON.stringify(projectChat(book, after, { subject, profile: [], question: 'test' })),
    ).not.toContain('PARENT_HINT');
  });
  it('M14 P18–19 bounded, deduplicated extracts invalidate with a correction or scope restriction', () => {
    const { book, parent, subject } = seed();
    parent.memory = 'shared';
    const other = createThread(book, { title: 'Second', subject: subject.id });
    const unrelated = createThread(book, { title: 'Unrelated', subject: newId() });
    appendMessage(book, unrelated, 'user', 'FOREIGN');
    appendMessage(book, other, 'user', 'first explanation');
    const old = other.turns[0];
    const candidates = () => continuityCandidates(book, parent, true);
    const chosen = candidates();
    expect(JSON.stringify(chosen)).toContain('first explanation');
    expect(JSON.stringify(chosen)).not.toContain('FOREIGN');
    expect(new Set(chosen.map((x) => x.id)).size).toBe(chosen.length);
    expect(() => validateSummary({ ids: [newId()] }, chosen)).toThrow();
    expect(validateSummary({ ids: [old] }, chosen)[0].text).toBe('first explanation');
    correctTurn(book, old, 'improved explanation');
    expect(JSON.stringify(candidates())).not.toContain('first explanation');
    expect(JSON.stringify(candidates())).toContain('improved explanation');
    other.archived = true;
    expect(JSON.stringify(candidates())).not.toContain('improved explanation');
    parent.includeArchived = true;
    expect(JSON.stringify(candidates())).toContain('improved explanation');
    other.eligible = false;
    expect(JSON.stringify(candidates())).not.toContain('improved explanation');
    for (let i = 0; i < 100; i++) appendMessage(book, parent, 'user', 'topic '.repeat(80) + i);
    expect(JSON.stringify(continuityCandidates(book, parent, false)).length).toBeLessThan(9500);
  });
});

import { vi } from 'vitest';
import { readFile } from 'node:fs/promises';
import { importBundle } from '../src/bundle/bundle';
import { addBookHistory } from '../src/workspace/chatModel';
import { tutorTurn, summarize } from '../src/workspace/chatTutor';
import { tutorRuntime } from '../src/tutor/runtime';
import { TransportRequestSchema } from '../server/provider';

it('M10 prior single chat maps to one read-only historical prefix on repeated ingestion', async () => {
  const data = await importBundle(
    new Uint8Array(await readFile('phase2_harness/harness/fixtures/legacy.autodidaction')),
  );
  const book = emptyChats();
  addBookHistory(book, data);
  addBookHistory(book, data);
  const result = ChatBookSchema.parse(book);
  expect(result.messages).toHaveLength(12);
  expect(result.threads).toHaveLength(1);
  expect(result.threads[0].legacy).toBe(data.state.book.id);
  expect(result.messages.map((m) => m.id)).toEqual(data.state.chat.map((m) => m.id));
  expect(continuityCandidates(result, result.threads[0], false)).toHaveLength(0);
});
it('M13-14 checks real dispatch envelopes, controlled routes, restricted material and stale IDs', async () => {
  const { book, parent, a, subject } = seed();
  const peer = createThread(book, { subject: subject.id });
  const msg = appendMessage(book, peer, 'user', 'Relevant question?');
  const excluded = createThread(book, { subject: subject.id });
  excluded.archived = true;
  appendMessage(book, excluded, 'user', 'ARCHIVED');
  const saved = newId();
  subject.notes.push({
    id: saved,
    kind: 'sentence',
    text: 'My saved excerpt',
    enabled: true,
    corrections: [],
  });
  const inScope = () =>
    projectChat(book, a, { subject, profile: ['PRIVATE_PROFILE'], question: 'My work' });
  const captured: string[] = [];
  let response: unknown = { choice: 1, attempt: a.attempt };
  const controller = new AbortController();
  const select = (id: 'openai' | 'compatible') =>
    tutorRuntime.select({
      id,
      model: 'test',
      handle: 'same-controlled-handle',
      capabilities: { vision: true, text: true, structuredOutput: true },
    });
  vi.spyOn(tutorRuntime, 'respond').mockImplementation(async (r) => {
    TransportRequestSchema.parse(r);
    captured.push(JSON.stringify(r));
    return { message: JSON.stringify(response) };
  });
  try {
    select('compatible');
    const run = () => tutorTurn(a, inScope(), controller.signal, newId());
    const message = await run();
    expect(message).toContain('picture');
    expect(captured[0]).toContain('linear independence');
    expect(captured[0]).not.toMatch(
      /LATER_REPLY|PARENT_HINT|ARCHIVED|PRIVATE_PROFILE|Relevant question|image\/png|same-controlled-handle/,
    );
    response = { choice: 1, attempt: a.attempt, answer: 'answer hidden' };
    await expect(run()).rejects.toThrow();
    select('openai');
    a.memory = 'fresh';
    a.material = saved;
    response = { choice: 0, attempt: a.attempt };
    await run();
    expect(captured.at(-1)).toContain('My saved excerpt');
    expect(captured.at(-1)).not.toContain('linear independence');
    subject.notes[0].enabled = false;
    expect(() => inScope()).toThrow('unavailable');
    parent.memory = 'shared';
    response = { ids: [msg.id] };
    const rows = await summarize(book, parent, true, controller.signal, newId());
    expect(rows[0].id).toBe(msg.id);
    expect(captured.at(-1)).not.toContain('ARCHIVED');
    response = { ids: [newId()] };
    await expect(summarize(book, parent, false, controller.signal, newId())).rejects.toThrow(
      'unavailable',
    );
    controller.abort();
    await expect(summarize(book, parent, true, controller.signal, newId())).rejects.toThrow();
    expect(captured).toHaveLength(5);
  } finally {
    vi.restoreAllMocks();
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response('{}'));
    tutorRuntime.select();
    vi.restoreAllMocks();
  }
});
