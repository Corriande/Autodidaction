// Exercise the production recorder with synthetic inputs. No Desktop profile or provider.
import assert from 'node:assert/strict';
import {
  enableTrace,
  getTrace,
  clearTrace,
  traceEvent,
  recordUsage,
  snapshotUsage,
  operation,
} from '../../src/workspace/meter.ts';
import { runPrompt, promptRevision } from '../../src/workspace/prompts.ts';
import { emptyChats, createThread, appendMessage } from '../../src/workspace/chatModel.ts';
import { readTrace } from '../trace.js';

export async function syntheticCapture() {
  const marker = 'UNSHIPPABLE_FIXTURE';
  clearTrace();
  traceEvent({ surface: 'chat', action: 'lookup' });
  assert.equal(getTrace().length, 0);
  enableTrace(true);
  const activity = crypto.randomUUID();
  const source = {
    surface: 'chat',
    route: 'compatible',
    ...operation(['P01', 'P06'], promptRevision(['P01', 'P06']), activity),
  };
  traceEvent({
    ...source,
    action: 'lookup',
    eligible: 1,
    excluded: 3,
    reason: 'scope',
    extra: marker,
  });
  const answer = await runPrompt({
    ids: ['P01'],
    data: { question: marker },
    activity,
    offline: () => 'local reply',
    validate: (raw) => raw,
  });
  assert.equal(answer, 'local reply');
  traceEvent({ ...source, action: 'proposal' });
  recordUsage(source, [{ at: 1, tools: 1, refused: 1 }], 'error', 5);
  traceEvent({ ...source, action: 'retry' });
  recordUsage(
    source,
    [
      { at: 2, tools: 1, refused: 0 },
      { at: 3, tools: 0, refused: 0 },
    ],
    'complete',
    8,
  );
  traceEvent({ ...source, action: 'approval' });
  const draft = emptyChats();
  const chat = createThread(draft);
  appendMessage(draft, chat, 'user', marker);
  if (draft.messages.length === 1) traceEvent({ ...source, action: 'write' });
  traceEvent({ ...source, action: 'invalidation', reason: 'stale' });
  enableTrace(false);
  const data = JSON.stringify(getTrace());
  traceEvent({ ...source, action: 'lookup' });
  assert.equal(data, JSON.stringify(getTrace()));
  assert(!data.includes(marker));
  const verified = readTrace(data);
  for (const action of [
    'lookup',
    'local',
    'refusal',
    'tool',
    'approval',
    'proposal',
    'retry',
    'write',
    'invalidation',
  ])
    assert(verified.some((x) => x.action === action));
  assert.equal(
    verified.filter((x) => x.action === 'dispatch').length,
    snapshotUsage().reduce((n, row) => n + row.dispatches, 0),
  );
  assert.throws(() => readTrace(JSON.stringify([{ ...verified[0], secret: marker }])));
  assert.throws(() => readTrace(JSON.stringify([{ ...verified[0], action: marker }])));
  clearTrace();
  assert.equal(getTrace().length, 0);
  return verified;
}
