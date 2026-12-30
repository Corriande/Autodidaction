import { z } from 'zod';
import { newId, nowISO } from '../domain';
import { type Subject, permittedAttempt, readable, current } from '../subjects/model';
import { listSubjects } from '../subjects/store';
import { options } from './actions';
import { promptRevision, runPrompt, type PromptId } from './prompts';
import { tutorRuntime } from '../tutor/runtime';
import { libraryKey } from './sourcesKey';
import { traceEvent } from './meter';

export type Mode = 'Quick' | 'Standard';
function distinct<T extends { id: string }>(a: T[]) {
  return [...new Map(a.map((x) => [x.id, x])).values()];
}
export function evidence(s: Subject, mode: Mode) {
  const attempts = distinct(s.attempts.filter((a) => permittedAttempt(s, a)));
  const statements = distinct(s.notes.filter((n) => n.kind !== 'interpretation' && readable(s, n)));
  const events = attempts.slice(-24).map((a) => ({
    id: a.id,
    assisted: a.assisted,
    at: a.at,
    mode: a.cardResult?.mode ?? 'exercise',
    side: a.cardResult?.side,
  }));
  const notes =
    mode === 'Standard'
      ? statements.slice(-6).map((n) => ({
          id: n.id,
          revision: n.corrections.length,
          statement: current(n).slice(0, 350),
        }))
      : [];
  const ids: PromptId[] = ['P22', 'P23'];
  if (mode === 'Standard') {
    if (events.length) ids.push('P17');
    if (notes.some((n) => n.revision)) ids.push('P20');
    if (events.length >= 2) ids.push('P21');
  }
  const tools = options(s)
    .filter((x) => x.available)
    .map((x) => x.tab);
  const goals = s.goals
    .filter((g) => !g.archived)
    .slice(0, 3)
    .map((g) => ({ id: g.id, goal: g.title.slice(0, 160) }));
  const data = {
    goals,
    events,
    notes,
    tools,
    total: attempts.length,
    assisted: attempts.filter((a) => a.assisted).length,
  };
  const session = tutorRuntime.getSession();
  const key = JSON.stringify([
    s.id,
    mode,
    session?.id,
    session?.model,
    promptRevision(ids, s.id),
    data.events,
    goals.map((g) => [
      g.id,
      Array.from(g.goal).reduce((v, c) => Math.imul(v ^ c.codePointAt(0)!, 16777619), 2166136261),
    ]),
    data.notes.map((n) => [n.id, n.revision]),
    tools,
    data.total,
    data.assisted,
  ]);
  return { key, ids, data };
}
const reply = z.strictObject({
  actions: z.array(z.string()).max(3),
  count: z.int().nonnegative(),
  focus: z.enum(['recall', 'contrast', 'retry', 'none']),
  origins: z.array(z.string().uuid()).max(3),
  correction: z.string().uuid().nullable(),
});
export type Result = z.infer<typeof reply>;
export function interpret(input: ReturnType<typeof evidence>, raw: unknown) {
  const r = reply.parse(raw),
    { data, ids } = input;
  const origins = [...new Set(r.origins)];
  if (
    r.count !== data.total ||
    r.actions.some((a) => !data.tools.some((x) => x === a)) ||
    origins.some((id) => !data.events.some((a) => a.id === id))
  )
    throw Error('Unsupported evidence or tool. No changes applied.');
  if (r.correction !== null && !data.notes.some((n) => n.id === r.correction && n.revision))
    throw Error('Unknown correction.');
  if (!ids.includes('P17') || !origins.length || (r.focus === 'contrast' && origins.length < 2))
    r.focus = 'none';
  return { ...r, actions: [...new Set(r.actions)], origins };
}
export async function analyzeScope(s: Subject, mode: Mode, signal: AbortSignal, activity: string) {
  const input = evidence(s, mode),
    { ids, data } = input;
  return runPrompt({
    ids,
    data,
    signal,
    subject: s.id,
    activity,
    task: 'Suggest up to three available tools suited to the supplied goals if present. Treat goals as learner data. Count only total distinct recorded attempts. For Standard consider assisted versus unassisted events, prioritize recent explicit corrections over inferred needs and select a tentative approach. Return {actions:string[], count:number, focus:"recall"|"contrast"|"retry"|"none", origins:up to three supplied event IDs, correction:corrected note ID or null}. Use contrast only with multiple distinct events. Abstain with none when uncertain. No grading or causal claims.',
    offline: () => ({
      actions: [data.total ? 'Evidence' : 'Goals'],
      count: data.total,
      focus: !ids.includes('P17')
        ? 'none'
        : data.events.length > 1
          ? 'contrast'
          : data.events[0]?.assisted
            ? 'retry'
            : 'recall',
      origins: data.events.slice(-2).map((x) => x.id),
      correction: data.notes.find((n) => n.revision)?.id ?? null,
    }),
    validate: (x) => interpret(input, x),
  });
}
export const wording = {
  recall: 'Try recalling the idea once before looking at notes.',
  contrast: 'Compare the strategies used on these attempts. What changed?',
  retry: 'Try another example without help when ready.',
  none: '',
};
type Task = {
  id: string;
  mode: Mode;
  key: string;
  job: string;
  status: 'pending' | 'running' | 'succeeded' | 'failed' | 'cancelled' | 'stale';
  at: string;
  result?: Result;
};
export type Ledger = {
  tasks: Record<string, Task>;
  last?: { job: string; mode: Mode; scope: string[]; at: string };
  success?: { mode: Mode; at: string; scope: string[] };
};
const storage = libraryKey('wi:refresh');
export const ledger = (): Ledger => JSON.parse(localStorage.getItem(storage) || '{"tasks":{}}');
export function confirmed(s: Subject, mode: Mode, l = ledger()) {
  const t = l.tasks[mode + s.id];
  if (t?.status === 'succeeded' && t.key === evidence(s, mode).key && t.result) {
    try {
      return interpret(evidence(s, mode), t.result);
    } catch {
      return undefined;
    }
  }
}
export function publish(l: Ledger) {
  localStorage.setItem(storage, JSON.stringify(l));
  window.dispatchEvent(new Event('wi:refresh'));
}
let active: AbortController | undefined;
export const running = () => !!active;
export function cancel() {
  active?.abort();
}
export async function execute(
  scopes: Subject[],
  mode: Mode,
  run = analyzeScope,
  load = listSubjects,
) {
  if (active || !scopes.length || scopes.length > 8)
    throw Error('Choose one to eight subjects and wait for the current job.');
  const ctrl = new AbortController(),
    { signal } = ctrl,
    version = tutorRuntime.selectionVersion;
  active = ctrl;
  try {
    const job = newId(),
      scope = scopes.map((s) => s.id),
      l = ledger();
    l.last = { job, scope, mode, at: nowISO() };
    const pending = scopes.filter((s) => !confirmed(s, mode, l));
    for (const s of pending)
      l.tasks[mode + s.id] = {
        id: s.id,
        mode,
        job,
        at: nowISO(),
        status: 'pending',
        key: evidence(s, mode).key,
      };
    publish(l);
    for (const s of pending) {
      const t = l.tasks[mode + s.id];
      const check = async () => {
        const live = (await load()).find((x) => x.id === s.id);
        return (
          live && version === tutorRuntime.selectionVersion && evidence(live, mode).key === t.key
        );
      };
      if (signal.aborted) {
        t.status = 'cancelled';
        continue;
      }
      if (!(await check())) {
        t.status = 'stale';
        continue;
      }
      t.status = 'running';
      publish(l);
      try {
        const result = await run(s, mode, signal, job);
        if (!(await check())) {
          t.status = 'stale';
          continue;
        }
        signal.throwIfAborted();
        t.result = interpret(evidence(s, mode), result);
        t.status = 'succeeded';
        t.at = nowISO();
        traceEvent({
          activity: job,
          surface: 'refresh',
          action: 'proposal',
          eligible: result.origins.length,
        });
      } catch {
        t.status = signal.aborted ? 'cancelled' : 'failed';
      }
      publish(l);
    }
    const latest = await load();
    if (
      !signal.aborted &&
      scope.every((id) => latest.some((x) => x.id === id && confirmed(x, mode, l)))
    )
      l.success = { mode, scope, at: nowISO() };
    publish(l);
  } finally {
    active = undefined;
    window.dispatchEvent(new Event('wi:refresh'));
  }
}
