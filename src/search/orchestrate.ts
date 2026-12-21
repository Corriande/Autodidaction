import { newId, type TutorProvider, type TutorRequest } from '../domain';
import { runToolLoop, type ToolLoopOptions } from '../tutor/tools';
import { citations, SearchArgs, SearchResultSchema, type WebEvidence } from './contracts';

// Only the current user confirmation supplies a transport. The subsequent provider pass may
// reference the immutable result, never change the query or issue another external request.
export async function searchTurn(
  req: TutorRequest,
  query: string,
  provider: TutorProvider,
  retrieve: NonNullable<ToolLoopOptions['retrieve']>,
  signal: AbortSignal,
  isCurrent: () => boolean,
) {
  const args = SearchArgs.parse({ query, maxResults: 5 }),
    callId = 'lookup_' + newId();
  const scoped = { ...req, allowSuggestions: false, retrieval: { ...args, callId } };
  let web: WebEvidence | undefined;
  const message = await runToolLoop(
    scoped,
    async (tools, results, active) => {
      if (!tools.some((t) => t.name === 'search_web'))
        throw Error('Search is unavailable for this question.');
      if (!results.length)
        return { text: '', calls: [{ name: 'search_web', id: callId, arguments: args }] };
      if (results.length !== 1 || results[0].id !== callId || !results[0].ok)
        throw Error('The confirmed search could not be completed.');
      const result = SearchResultSchema.parse(results[0].output.evidence);
      let text =
        'No usable external sources were returned. Try another public topic or continue in the textbook.';
      if (result.status === 'ok') {
        try {
          const response = await provider.respond(
            { ...scoped, retrieval: { ...scoped.retrieval, result } },
            active,
          );
          text = response.message.replace(/\[(S\d+)\]/g, (tag, id) =>
            result.sources.some((s) => s.id === id) ? tag : '[unverified reference]',
          );
        } catch {
          active.throwIfAborted();
          text =
            'Sources were retrieved, but the tutor could not complete its explanation. The references are below.';
        }
      }
      web = { callId, result, citedIds: citations(text, result) };
      return { text, calls: [] };
    },
    { enabled: true, signal, permitted: (op) => op === 'retrieval', retrieve, isCurrent },
  );
  if (!web) throw Error('Missing retrieval evidence.');
  return { message, web };
}
