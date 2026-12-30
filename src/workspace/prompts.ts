import type { TutorRequest } from '../domain';
import { tutorRuntime } from '../tutor/runtime';
import { compose, promptRevision } from './promptPreferences';
import { operation, traceEvent, type PromptId } from './meter';
export type { PromptId };
export { promptRevision };

export type PromptTask<T> = {
  ids: PromptId[];
  task?: string;
  data: unknown;
  validate: (value: unknown) => T;
  offline: () => unknown;
  subject?: string;
  signal?: AbortSignal;
  activity?: string;
};
export function assemble<T>(p: PromptTask<T>): TutorRequest {
  const text = JSON.stringify(p.data);
  const task = p.task?.trim();
  if (!text || text.length > 20000 || (task && task.length > 16000))
    throw Error('Narrow the material before sending. No provider call made.');
  return {
    purpose: 'subject',
    allowSuggestions: false,
    guidance: compose(p.ids, p.subject),
    userMessage: task
      ? task +
        '\nReturn the requested JSON encoded inside the message string, with no other commentary or proposals.'
      : 'Answer the current question in the supplied data. Use plain text inside the message field. Do not include proposals.',
    subjectContext: { target: task ? 'analysis' : 'subject', observations: [], goals: [] },
    pageContext: { pageNumber: 1, text },
    sourceContext: { title: 'Authorized task data', neighborhood: [], indexEntries: [] },
    learnerContext: { notes: [], preferences: [], reviews: [] },
    recentChat: [],
  };
}
// This boundary has no storage handle. The invoking action must separately revalidate authorization and revisions before publishing a result.
export async function runPrompt<T>(p: PromptTask<T>): Promise<T> {
  p.signal?.throwIfAborted();
  const request = assemble(p);
  const info = operation(p.ids, request.guidance!.revision, p.activity);
  request.requestId = info.activity;
  const selection = tutorRuntime.selectionVersion;
  let raw: unknown;
  if (!tutorRuntime.getSession()) {
    traceEvent({ ...info, surface: 'chat', action: 'local', route: 'mock' });
    raw = await p.offline();
  } else {
    const result = await tutorRuntime.respond(request, p.signal);
    if (result.mapping || result.parts?.length || result.proposals?.length)
      throw Error('Unexpected action. Nothing was applied.');
    raw = result.message;
    if (p.task) {
      try {
        raw = JSON.parse(result.message);
      } catch {
        throw Error('Invalid response format. Retry or change tutor.');
      }
    }
  }
  p.signal?.throwIfAborted();
  if (
    selection !== tutorRuntime.selectionVersion ||
    promptRevision(p.ids, p.subject) !== info.version
  )
    throw Error('The tutor or teaching settings changed. Retry this action.');
  return p.validate(raw);
}
