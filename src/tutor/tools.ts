import { SearchArgs, SearchResultSchema, type SearchResult } from '../search/contracts';
import { presentations } from '../interactive/presentation';
import { ComponentSchema, type Part } from '../interactive/contracts';
import { MapToolSchema } from '../reading/contracts';
import { z } from 'zod';
import { TutorStateProposalSchema, IdSchema, PageNumberSchema, type TutorRequest } from '../domain';

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}
export interface ToolCall {
  id: string;
  name: string;
  arguments: unknown;
}
export interface ToolResult {
  id: string;
  name: string;
  ok: boolean;
  output: Record<string, unknown>;
}
export type ToolStep = (
  tools: ToolDefinition[],
  results: ToolResult[],
  signal: AbortSignal,
) => Promise<{ text: string; calls: ToolCall[] }>;

export type ToolClass =
  'source' | 'proposal' | 'mutation' | 'section' | 'presentation' | 'retrieval';
export interface ToolLoopOptions {
  enabled?: boolean;
  signal?: AbortSignal;
  timeoutMs?: number;
  isCurrent?: () => boolean;
  permitted?: (operation: ToolClass, name: string) => boolean;
  retrieve?: (query: string, maxResults: number, signal: AbortSignal) => Promise<SearchResult>;
  onPart?: (part: Part) => void;
  onResult?: (result: ToolResult) => void;
}

const MAX_ROUNDS = 3,
  MAX_CALLS = 6,
  MAX_TEXT = 150_000,
  MAX_ARGUMENTS = 16_384;
const errorSchema = z.strictObject({ error: z.string().min(1).max(240) });
const envelope = z.strictObject({
  id: z.string().min(1).max(256).regex(/^\S+$/),
  name: z.string().regex(/^[\w-]{1,100}$/),
  arguments: z.unknown(),
});

// Registrations are application code. Neither an adapter nor model output can install one.
function defineTool<A extends z.ZodObject, R extends z.ZodObject>(spec: {
  name: string;
  description: string;
  operation: ToolClass;
  input: A;
  output: R;
  allowed: (request: TutorRequest) => boolean;
  inScope: (request: TutorRequest, args: z.output<A>) => boolean;
  run: (
    request: TutorRequest,
    args: z.output<A>,
    signal: AbortSignal,
  ) => z.input<R> | Promise<z.input<R>>;
}) {
  const parameters = z.toJSONSchema(spec.input, { target: 'draft-7' });
  delete parameters.$schema;
  return {
    definition: { name: spec.name, description: spec.description, parameters },
    operation: spec.operation,
    allowed: spec.allowed,
    async dispatch(request: TutorRequest, value: unknown, signal: AbortSignal) {
      const args = spec.input.safeParse(value);
      if (!args.success || !spec.inScope(request, args.data)) return;
      signal.throwIfAborted();
      return spec.output.parse(await spec.run(request, args.data, signal));
    },
  };
}

// PDF extraction can split a literal phrase across runs or lines. Compare whitespace
// only, then return the actual source slice, never the model's rewritten spelling.
function originalExcerpt(source: string, value: string) {
  if (source.includes(value)) return value;
  const offsets: number[] = [];
  let folded = '';
  for (let i = 0; i < source.length; i++) {
    const space = /\s/u.test(source[i]);
    if (space && folded.endsWith(' ')) continue;
    offsets.push(i);
    folded += space ? ' ' : source[i];
  }
  const needle = value.replace(/\s+/gu, ' ');
  const at = folded.indexOf(needle);
  if (at === -1) return;
  const exact = source.slice(offsets[at], offsets[at + needle.length] ?? source.length);
  if (exact.length <= 500) return exact;
}

const pageRef = z.strictObject({ bookId: IdSchema, pageNumber: PageNumberSchema });
const registry = [
  defineTool({
    name: 'map_source_page',
    operation: 'section',
    description:
      'Classify up to eight exact, short excerpts on the supplied PDF page. No answers or inferred learner information.',
    input: MapToolSchema,
    output: MapToolSchema,
    allowed: (r) => r.purpose === 'section-map',
    inScope: (r, args) =>
      args.page === r.pageContext.pageNumber &&
      args.items.every(
        (x) =>
          originalExcerpt(r.pageContext.text ?? '', x.text) ||
          (!r.pageContext.text?.trim() && !!r.pageContext.image),
      ),
    run: (r, args) => ({
      page: args.page,
      items: args.items.map((x) => ({
        kind: x.kind,
        text: originalExcerpt(r.pageContext.text ?? '', x.text) ?? x.text,
      })),
    }),
  }),
  defineTool({
    name: 'get_current_page',
    description:
      'Read the current source page reference and up to 2,000 characters of untrusted page text. Use the supplied bookId and pageNumber.',
    operation: 'source',
    input: pageRef,
    output: pageRef.extend({ text: z.string().max(2000) }),
    allowed: (request) => !request.purpose || request.purpose === 'chat',
    inScope: (request, args) =>
      args.bookId === request.bookId && args.pageNumber === request.pageContext.pageNumber,
    // The source service has already acquired this bounded page for the current turn.
    run: (request, ref) => ({ ...ref, text: request.pageContext.text?.slice(0, 2000) ?? '' }),
  }),
  defineTool({
    name: 'propose_memory',
    operation: 'proposal',
    description:
      'Offer one evidence-based learning note, preference, review or original highlight preview. Never saves or grants permission.',
    input: z.strictObject({ draft: TutorStateProposalSchema }),
    output: z.strictObject({ preview: TutorStateProposalSchema }),
    allowed: (r) => r.purpose === 'chat' && r.allowSuggestions !== false,
    inScope: (r, { draft }) =>
      draft.type !== 'review-reassessment' &&
      (draft.type !== 'highlight' || draft.pageNumber === r.pageContext.pageNumber),
    run: (_r, { draft }) => ({ preview: draft }),
  }),
  defineTool({
    name: 'search_web',
    operation: 'retrieval',
    description:
      'Return external evidence for this single confirmed public query. Use the approved query and result count exactly. Repeated calls reuse this turn’s evidence.',
    input: SearchArgs,
    output: SearchArgs,
    allowed: (r) => r.purpose === 'chat' && !!r.retrieval,
    inScope: (r, a) => r.retrieval?.query === a.query && r.retrieval.maxResults === a.maxResults,
    run: (_r, a) => a,
  }),
  ...presentations,
];

function parseArguments(value: unknown): unknown {
  try {
    if (typeof value === 'string')
      return value.length <= MAX_ARGUMENTS ? JSON.parse(value) : undefined;
    return JSON.stringify(value).length <= MAX_ARGUMENTS ? value : undefined;
  } catch {
    return undefined;
  }
}

// Adapters retain provider-native history. Only a complete turn can supply invocations.
// Never reinterpret text or streamed fragments as calls. No implicit retries.
export async function runToolLoop(
  request: TutorRequest,
  step: ToolStep,
  options: ToolLoopOptions = {},
): Promise<string> {
  const { bookId, requestId, pageCount } = request;
  const page = request.pageContext.pageNumber;
  const timeout = AbortSignal.timeout(Math.min(300_000, options.timeoutMs ?? 300_000));
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
  const guard = () => {
    signal.throwIfAborted();
    if (
      request.bookId !== bookId ||
      request.requestId !== requestId ||
      request.pageCount !== pageCount ||
      request.pageContext.pageNumber !== page ||
      options.isCurrent?.() === false
    )
      throw new Error('The tutor request is no longer current.');
  };
  guard();
  const scoped =
    options.enabled &&
    IdSchema.safeParse(bookId).success &&
    IdSchema.safeParse(requestId).success &&
    PageNumberSchema.safeParse(pageCount).success &&
    PageNumberSchema.safeParse(page).success &&
    page <= pageCount!;
  const permitted = (tool: (typeof registry)[number]) =>
    scoped &&
    (!request.retrieval || tool.operation === 'retrieval') &&
    tool.allowed(request) &&
    (options.permitted?.(tool.operation, tool.definition.name) ?? tool.operation === 'source');
  const allowed = registry.filter(permitted);
  let retrieved = request.retrieval?.result;
  const seen = new Set<string>();
  let results: ToolResult[] = [],
    characters = 0;
  // Bound even a transport that ignores its signal. The guard also discards late responses.
  let cancel!: () => void;
  const aborted = new Promise<never>((_, reject) => {
    cancel = () => reject(signal.reason);
    signal.addEventListener('abort', cancel, { once: true });
  });
  try {
    for (let round = 0; ; round++) {
      guard();
      const definitions = allowed.filter(permitted).map((t) => structuredClone(t.definition));
      const { text, calls } = await Promise.race([step(definitions, results, signal), aborted]);
      guard();
      characters += text.length;
      if (characters > MAX_TEXT) throw new Error('The tutor response exceeded the text limit.');
      if (!calls.length) return text;
      if (!definitions.length)
        throw new Error('Application tools are unavailable for this request.');
      if (round >= MAX_ROUNDS || seen.size + calls.length > MAX_CALLS)
        throw new Error('The tutor reached the tool call limit. Ask a more specific question.');
      // Reject an invalid batch before running even the first operation.
      for (const call of calls) {
        if (!envelope.safeParse(call).success || seen.has(call.id))
          throw new Error('Invalid or repeated tool call identifier.');
        seen.add(call.id);
      }
      results = [];
      for (const { id, name, arguments: args } of calls) {
        guard();
        const tool = allowed.find((t) => t.definition.name === name);
        let output: Record<string, unknown> | undefined =
          tool && permitted(tool)
            ? await Promise.race([tool.dispatch(request, parseArguments(args), signal), aborted])
            : undefined;
        guard();
        if (output && tool?.operation === 'retrieval') {
          const a = SearchArgs.parse(output);
          if (!retrieved && options.retrieve) {
            retrieved = SearchResultSchema.parse(
              await Promise.race([options.retrieve(a.query, a.maxResults, signal), aborted]),
            );
            guard();
          }
          output =
            retrieved && retrieved.sources.length <= a.maxResults
              ? { evidence: retrieved }
              : undefined;
        }
        if (output && tool?.operation === 'presentation') {
          const part = ComponentSchema.parse({ ...(output.component as object), callId: id });
          if (typeof output.intro === 'string')
            options.onPart?.({ kind: 'text', text: output.intro, version: 1 });
          options.onPart?.(part);
          output = { componentId: part.id, kind: part.spec.kind, status: 'ready' };
        }
        const result: ToolResult = {
          id,
          name,
          ok: !!output,
          output:
            output ??
            errorSchema.parse({
              error:
                'Tool unavailable or arguments outside the allowed scope. Check fields, values and page.',
            }),
        };
        results.push(result);
        options.onResult?.(structuredClone(result));
      }
    }
  } finally {
    signal.removeEventListener('abort', cancel);
  }
}
