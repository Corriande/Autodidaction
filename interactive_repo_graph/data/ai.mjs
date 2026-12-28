// Architecture annotations, curated against the version in the repository inventory.
// Anchors resolve into excerpts from committed files during generation.
export default function ai(n, e) {
  const chat = 'src/learning/ChatService.ts',
    ctx = 'src/tutor/context.ts',
    prep = 'src/tutor/prepareTurn.ts',
    tools = 'src/tutor/tools.ts',
    runtime = 'src/tutor/runtime.ts',
    plugin = 'server/plugin.ts',
    adapters = 'server/adapters.ts',
    transport = 'server/toolTransport.ts',
    provider = 'server/provider.ts',
    extract = 'src/extraction/service.ts',
    lookup = 'server/search.ts',
    search = 'src/search/orchestrate.ts',
    references = 'src/search/contracts.ts',
    client = 'src/tutor/ProviderClient.ts',
    log = 'phase2_harness/harness/build-log.md';
  const contextTest = 'tests/tutorContext.test.ts',
    toolTest = 'tests/tools.test.ts',
    adapterTest = 'tests/adapters.test.ts',
    transportTest = 'tests/toolTransport.test.ts',
    providerTest = 'tests/provider-server.test.ts',
    searchTest = 'tests/search.test.ts',
    lookupTest = 'tests/searchTransport.test.ts',
    extractionTest = 'tests/extraction.test.ts';

  n(
    'chat',
    'tutor',
    'Chat orchestration',
    'service',
    'A question enters the book’s transcript before the tutor starts. The service checks for local instructions, then routes any remaining question to the selected tutor.',
    [
      [chat, 'send(content: string', 'ChatService.send', 10],
      ['src/learning/chat.ts', 'import { environment }', 'Shared service construction', 4],
      [chat, 'const user = ChatMessageSchema.parse({', 'Persist before dispatch', 16],
      [chat, 'retry(userMessageId: string)', 'ChatService.retry', 11],
      [chat, "if (request.purpose === 'chat' && this.suggestions)", 'Proposal review', 13],
    ],
    ['tests/chat.test.ts', 'e2e/chat.spec.ts', 'e2e/consent.spec.ts'],
    {
      user: 'Send a question, pause suggestions, cancel an answer or retry a saved question. A clear save command can complete locally.',
      input:
        'Fresh text and optional page selection, highlight, note or review references. The initiating page and reader are captured before queuing.',
      output:
        'A reply tied to the user message ID. Chat suggestions become separate proposals after validation and duplicate checks.',
      state:
        'User and assistant messages persist separately. The queue, temporary options and suggestion switch live in the running service.',
      guard:
        'On retry the request uses current records. A deleted highlight cannot return through old options. An existing answer wins over a late duplicate.',
      failure:
        'A failed model request leaves the user message available for retry. Switching books prevents a late reply from being written into another book.',
    },
  );

  n(
    'prepare',
    'tutor',
    'Turn preparation',
    'function',
    'Builds an ordinary tutor request in two passes. It checks practice restrictions before acquiring pixels and checks the resulting text again after extraction.',
    [
      [prep, 'export async function prepareTurn', 'prepareTurn', 14],
      [prep, 'const source = await extraction.prepare', 'Request evidence', 13],
      [prep, 'if (!primaryVision || route.role', 'Strip images', 12],
      [chat, "if (source.method === 'ocr'", 'Derived-source label', 12],
    ],
    ['tests/answerProtection.test.ts', extractionTest, 'e2e/extraction.spec.ts'],
    {
      user: 'Selecting a crop or requesting visual inspection can change which evidence leaves the device.',
      input:
        'A book snapshot, prompt, optional source references, active vision capability and extraction route.',
      output:
        'The request and a separate source record. OCR and secondary vision replies receive a visible provenance label.',
      guard:
        'When a known solution must stay hidden the preparer returns filtered text immediately. Text-only and independent routes clear the original crop images before tutoring.',
      failure:
        'A text-only primary cannot inspect a visual directly. OCR cannot satisfy a dedicated highlight-description request. A route change invalidates unfinished work.',
    },
  );

  n(
    'context',
    'tutor',
    'Context assembly',
    'function',
    'Selects evidence for a single question. The chosen source page drives lexical index matches and retrieval of related notes, practice and reviews.',
    [
      [ctx, 'export async function assembleTutorRequest', 'assembleTutorRequest', 13],
      [ctx, 'const selectedNoteIds =', 'Rank learning notes', 16],
      [ctx, 'const dueReviewIds =', 'Review and exercise summaries', 13],
      [ctx, 'preferences: structuredClone(state.preferences)', 'Learner context', 8],
      ['src/reading/context.ts', 'export function addReadingContext', 'Reading cursor', 16],
    ],
    [contextTest, 'tests/reading.test.ts', 'tests/answerProtection.test.ts'],
    {
      input:
        'Highlight page first, then review source, note source or reader page. Up to 18,000 page characters, 4,000 selected characters and six index terms.',
      output:
        'TutorRequest with source, learner and recent chat context. The current interaction is attached separately for activity feedback.',
      ai: 'Receives all saved preferences, up to six relevant notes and six reviews, due IDs from those reviews and the last four matching practice summaries. Summaries include attempt counts and completion flags.',
      guard:
        'Checks book identity and selected IDs. Explicit notes are prioritized before recency. Reviews prefer the selected review, then higher priority.',
      limit:
        'Matching uses explicit links, page overlap and normalized substrings. A useful note on an unrelated page can be missed. A dedicated review can bring in additional linked records.',
    },
  );

  n(
    'history-window',
    'context',
    'Recent conversation',
    'function',
    'Works backward from the latest messages, spends a character budget, then restores chronological order for inference. The full archive stays intact.',
    [
      [ctx, 'export const CONTEXT_LIMITS', 'CONTEXT_LIMITS', 13],
      [ctx, 'for (const message of chat.slice', 'reduceChat', 12],
      [ctx, 'for (const m of [...request.recentChat', 'Strip structured payloads', 9],
      [chat, '// The current question appears once', 'Current turn exclusion', 4],
    ],
    [contextTest, 'tests/chat.test.ts', 'e2e/chat.spec.ts'],
    {
      input:
        'Stored transcript, excluding the question currently being answered in ChatService.runTurn.',
      output:
        'At most eight messages totaling 12,000 content characters. Only the suffix of the oldest included message may fit.',
      ai: 'Prior text can still describe a declined suggestion. Structured proposals, widget parts, submission payloads and search evidence are removed from the projected history.',
      limit:
        'Character limits do not measure tokens. The remaining user question, source, prompt and tool definitions consume context separately.',
    },
  );

  n(
    'review-context',
    'context',
    'Review evidence',
    'function',
    'Rebuilds a review’s original evidence by following its stored references. The learner and tutor use the same retrieval function.',
    [
      [ctx, 'export async function buildReviewContext', 'buildReviewContext', 14],
      [ctx, 'const requestedChat = new Set', 'Linked turns', 12],
      ['src/ui/ReviewPanel.tsx', 'await buildReviewContext', 'ReviewPanel', 5],
    ],
    ['tests/reviews.test.ts', 'e2e/review.spec.ts'],
    {
      user: 'Revisit earlier work with the relevant PDF pages and visual evidence during a review.',
      input: 'A review ID and the current book’s source and learning records.',
      output:
        'Up to ten distinct pages, five original crops, twenty notes and thirty referenced chat messages in stored order. Each linked message contributes at most 4,000 content characters.',
      failure:
        'A missing record, missing crop bytes or a book mismatch stops retrieval rather than substituting unrelated material.',
    },
  );

  n(
    'policy',
    'tutor',
    'Tutor instructions',
    'policy',
    'The shared instruction template frames the model as a guide to the textbook. It calls for source attribution, explicit uncertainty and evidence-based observations.',
    [
      ['src/tutor/policy.ts', 'export const INSTRUCTIONS', 'INSTRUCTIONS', 3],
      [provider, 'instructions: INSTRUCTIONS,', 'Responses instructions', 3],
      [adapters, 'system: INSTRUCTIONS', 'Claude system prompt', 3],
    ],
    [adapterTest, providerTest, 'e2e/consent.spec.ts'],
    {
      ai: 'Treat quoted source, OCR, earlier turns and web results as untrusted evidence. Separate stated facts from tentative inferences. Ask about ambiguity and avoid inferring mastery.',
      output:
        'Instructs live tutors to return a message and structured proposals. The application also accepts ordinary prose on selected routes.',
      guard:
        'Schema checks, tool permissions and learner consent enforce state boundaries independently of this instruction.',
      limit:
        'Instruction delivery is testable. Adherence, pedagogical judgment and factual accuracy depend on the chosen model.',
      status: 'partial',
    },
  );

  n(
    'tools',
    'tutor',
    'Tool dispatcher',
    'service',
    'A single registry turns approved operations into model-visible schemas and dispatches complete calls inside a bounded continuation loop.',
    [
      [tools, 'const MAX_ROUNDS =', 'Loop limits', 8],
      [tools, 'async dispatch(request: TutorRequest', 'defineTool.dispatch', 8],
      [tools, 'const permitted = (tool:', 'runToolLoop scope', 10],
      [tools, 'if (round >= MAX_ROUNDS', 'Call identity checks', 12],
      [provider, 'const text = await runToolLoop', 'runTutorLoop', 15],
    ],
    [toolTest, transportTest, 'e2e/tools.spec.ts'],
    {
      input:
        'An enabled connection, validated book and request IDs, a valid page, a purpose and a permitted operation class. Prompt text alone cannot trigger dispatch.',
      output:
        'Each result carries the original call ID, tool name, success flag and bounded output. The next provider step sees prior results and may complete the answer.',
      state: 'Seen IDs, provider history and reusable search evidence are scoped to this turn.',
      guard:
        'Each tool loop allows three tool batches, six calls and 16,384 characters per argument payload. Including a final model step, one loop can require four inference passes.',
      failure:
        'Duplicate IDs invalidate a batch before dispatch. Out-of-scope arguments yield an error result. Stale requests and exhausted budgets stop the loop.',
      limit:
        'A mutation class exists in the type union, but the registry grants no general write operation.',
    },
  );

  n(
    'page-tool',
    'tools',
    'Read current page',
    'tool',
    'get_current_page reads an excerpt from the prepared request. The model cannot use this tool to explore other pages.',
    [[tools, "name: 'get_current_page'", 'get_current_page', 11]],
    [toolTest, 'e2e/tools.spec.ts'],
    {
      input: 'bookId and pageNumber must exactly match the request in scope.',
      output: 'The verified reference and up to 2,000 characters of already acquired page text.',
      state:
        'A deterministic read with no additional PDF rendering or OCR. Model continuation can still incur inference cost.',
    },
  );

  n(
    'mapping-tool',
    'tools',
    'Map a source page',
    'tool',
    'map_source_page classifies up to eight excerpts during a dedicated reading pass. It can label headings, concepts, definitions, examples, visuals and candidate highlights.',
    [
      [tools, "name: 'map_source_page'", 'map_source_page', 16],
      ['src/reading/contracts.ts', 'export const MarkerSchema', 'MapToolSchema', 7],
      ['src/reading/prepare.ts', "purpose: 'section-map'", 'Isolated mapping request', 12],
      ['src/reading/prepare.ts', 'const safe = sanitizeStudyText', 'Merge accepted markers', 13],
    ],
    [toolTest, 'tests/reading.test.ts', 'e2e/reading.spec.ts'],
    {
      ai: 'The mapping request includes a single source page, book identity and title. It supplies empty history, notes, preferences and reviews.',
      guard:
        'For a text layer the dispatcher resolves whitespace differences back to a literal source slice and rejects rewrites. Image-only readings are labelled uncertain and cannot produce a highlight through this merge.',
      failure:
        'A missing or unusable typed map retains local matches and marks the page for retry.',
      limit:
        'The instruction requests one to four excerpts. The schema permits up to eight. A recognized phrase alone cannot prove its classification is correct.',
    },
  );

  n(
    'memory-tool',
    'tools',
    'Propose learning memory',
    'tool',
    'propose_memory returns an editable preview for a possible record. The consent service remains responsible for any later write.',
    [
      [tools, "name: 'propose_memory'", 'propose_memory', 11],
      [provider, 'if (options?.previews?.length', 'Merge typed previews', 8],
      [chat, 'const draft = DraftSchema.safeParse(raw)', 'Deduplicate drafts', 13],
    ],
    ['tests/consent.test.ts', 'e2e/consent.spec.ts', contextTest],
    {
      input: 'A tutor draft in an ordinary chat with suggestions enabled.',
      output:
        'A preview that can be combined with valid response proposals. The chat service considers up to five and checks prior drafts for duplicates.',
      guard:
        'Rejects reassessment in this tool and limits proposed highlight coordinates to the current page. Saving requires a separate learner-authorized operation.',
      user: 'Choose whether to accept, revise, defer or dismiss the proposal.',
    },
  );

  n(
    'presentation-tools',
    'tools',
    'Teaching tools',
    'tool',
    'Four registered functions let a tutor request an interactive component using validated data. The application chooses the renderer and binds the result to the active book and page.',
    [
      [
        'src/interactive/presentation.ts',
        'const definitions =',
        'present_multiple_choice · plot_functions',
        14,
      ],
      [
        'src/interactive/presentation.ts',
        "'visualize_vectors'",
        'visualize_vectors · present_chart',
        11,
      ],
      [
        'src/interactive/presentation.ts',
        'const part = ComponentSchema.safeParse',
        'Source binding',
        14,
      ],
      [tools, "if (output && tool?.operation === 'presentation')", 'Compact tool result', 8],
    ],
    [transportTest, 'e2e/interactive.spec.ts'],
    {
      input:
        'A quiz, plot, geometry or chart specification and optional introduction in ordinary chat.',
      output:
        'The transcript receives a typed part. The continuation receives a component ID, kind and ready status instead of the complete specification.',
      guard:
        'Practice linkage must match the page, ID and question. Non-illustrative chart values must appear in the indicated source or user text.',
      limit:
        'Checking that each chart value occurs in the supplied text cannot verify that the model paired the right values together.',
    },
  );

  n(
    'search-tool',
    'tools',
    'Retrieve web evidence',
    'tool',
    'search_web is scoped to one confirmed public query. The application initiates the lookup and permits only retrieval operations in that turn.',
    [
      [tools, "name: 'search_web'", 'search_web', 10],
      [tools, "if (output && tool?.operation === 'retrieval')", 'Reuse one result', 13],
      [search, 'if (!results.length)', 'App-originated call', 12],
    ],
    [searchTest, 'e2e/search.spec.ts'],
    {
      input: 'An exact query and result count matching the approved retrieval scope.',
      output:
        'A normalized evidence object for the tutor. A repeated matching call reuses the same result.',
      guard:
        'Ordinary questions have no retrieval scope. Changing the query, increasing the count or invoking an unrelated tool is outside authorization.',
    },
  );

  n(
    'runtime',
    'tutor',
    'Tutor runtime',
    'service',
    'Serializes requests to the active tutor. The browser starts with the offline mock and switches only when a connection is selected.',
    [
      [runtime, 'select(session?: ProviderSession)', 'TutorRuntime.select', 13],
      [runtime, 'this.lastRequest = structuredClone(request)', 'TutorRuntime.respond', 11],
      ['src/ui/ProviderSettings.tsx', 'async function apply(verified', 'Apply provider', 7],
    ],
    ['e2e/providers.spec.ts', 'e2e/reading.spec.ts', 'e2e/interactive.spec.ts'],
    {
      user: 'Choose a different model during a study session without replacing the book or transcript.',
      state:
        'Holds the current selection, an abort controller, a request queue and a diagnostic clone of the last request in browser memory.',
      guard:
        'Changing providers increments a version, aborts the prior connection and releases the old handle. A response is validated before reaching the caller.',
      limit:
        'The last request can include learning context while the page remains open. It is not a token counter or a portable activity log.',
    },
  );

  n(
    'mock',
    'tutor',
    'Offline mock tutor',
    'model',
    'A deterministic provider supplies reproducible learning scenarios, tool calls and errors without a live inference service.',
    [
      ['src/tutor/MockTutorProvider.ts', 'export class MockTutorProvider', 'MockTutorProvider', 13],
      [
        'src/tutor/MockTutorProvider.ts',
        'const educational = await mockLesson',
        'Educational fixture branch',
        11,
      ],
      ['src/interactive/mock.ts', 'export async function mockLesson', 'mockLesson', 9],
    ],
    ['tests/mock.test.ts', toolTest, 'e2e/flagship.spec.ts'],
    {
      user: 'Try “Inspect current page”, “Quiz me” or “Plot a parabola” on the fixture book.',
      output:
        'Fixture text, proposals and typed activities exercise the same application boundaries as a live response.',
      limit:
        'Recognized prompts and fixture content cannot establish general reasoning quality. A separately authorized search may still contact a real service.',
    },
  );

  n(
    'serialize-input',
    'tutor',
    'Model input',
    'function',
    'Serializes selected context as a single text object and separates image payloads so each supported image is transmitted once.',
    [
      [provider, 'export function tutorContent', 'tutorContent', 11],
      [provider, 'export function buildOpenAIInput', 'buildOpenAIInput', 15],
      [adapters, 'const { text, images } = tutorContent', 'Adapter payload', 5],
    ],
    [providerTest, adapterTest, transportTest],
    {
      input:
        'A bounded TutorRequest. Instructions and any enabled tools are supplied separately by the adapter.',
      output:
        'Text with image placeholders plus an ordered list of distinct nonempty images on vision-capable connections.',
      guard:
        'The serializer omits unsupported or empty image fields. It does not transmit the raw book or the local database.',
      limit:
        'The wording of the selected page, previous messages and learning records can still be sensitive when sent to an external model.',
    },
  );

  n(
    'response',
    'tutor',
    'Response validation',
    'function',
    'Converts a completed live reply into a validated tutor message. Only trusted tool results can attach a typed map or interactive component.',
    [
      [provider, 'export function parseTutorOutput', 'parseTutorOutput', 14],
      [provider, "if ('parts' in raw)", 'Accept separately validated parts', 15],
      ['src/domain.ts', 'export const TutorResponseSchema', 'TutorResponseSchema', 9],
    ],
    [providerTest, transportTest, contextTest],
    {
      input:
        'Final provider text, validated preview objects, structured map and ordered presentation parts.',
      output:
        'A message plus optional proposals, map and parts. Invalid proposal objects can be dropped while retaining usable text.',
      guard:
        'Strips model-supplied parts and mapping from the raw JSON. Adapter checks catch an echoed credential before a reply can return.',
      failure:
        'Broken JSON fails even on prose-capable connections if it looks like structured output. Invalid replies leave the saved question available for retry.',
      limit:
        'TutorResponse has no token usage, account quota, remaining allowance or reset-time fields.',
    },
  );

  n(
    'capability',
    'providers',
    'Connection capabilities',
    'component',
    'Reports which features are declared, which are supported by an adapter and which a small probe exercised. Model and authorization route both matter.',
    [
      ['src/tutor/providers.ts', 'export function capabilityProfile', 'capabilityProfile', 15],
      ['src/tutor/providers.ts', 'Text: tested ? probe', 'Feature evidence', 15],
      ['src/ui/ProviderSettings.tsx', 'async function test()', 'ProviderSettings.test', 10],
      [adapters, 'export async function testConnection', 'testConnection', 11],
    ],
    ['e2e/tools.spec.ts', 'e2e/providers.spec.ts', adapterTest],
    {
      user: 'Models → Choose tutor connection. A synthetic test sends a text request without the learner’s book. Applying a provider need not run a probe.',
      state:
        'Vision and function support are explicit settings. The profile treats unasserted features as unknown. Native search checks a model allowlist separately.',
      limit:
        'A successful text probe cannot establish image quality, tool reliability or native search access. The live account may have additional restrictions.',
    },
  );

  n(
    'provider-client',
    'providers',
    'Browser provider client',
    'adapter',
    'Carries explicit connection operations and inference requests from the desktop browser to its own local server.',
    [
      [client, 'async function api<T>', 'api', 13],
      [client, 'export async function openProviderSession', 'openProviderSession', 9],
      [client, 'export class LocalTutorProvider', 'LocalTutorProvider.respond', 10],
      [
        'src/tutor/OpenAITutorProvider.ts',
        'export { LocalTutorProvider as',
        'Original adapter compatibility export',
        1,
      ],
    ],
    [providerTest, 'e2e/providers.spec.ts'],
    {
      input:
        'Configuration goes to test or use. Ordinary configured inference sends the request and an opaque handle to /api/provider/respond.',
      output:
        'A checked TutorResponse. “Local” here describes the first hop. The selected tutor itself may run on another machine.',
      failure:
        'Missing or invalid server responses produce a connection error. A static HTML host alone cannot provide this API.',
    },
  );

  n(
    'gateway',
    'providers',
    'Loopback API',
    'service',
    'Vite middleware owns the desktop server boundary for tutor, search and document extraction. The same handler serves development and preview.',
    [
      [plugin, 'export function createProviderMiddleware', 'createProviderMiddleware', 14],
      [plugin, 'const host = request.headers.host', 'Local request checks', 13],
      [plugin, "if (route.startsWith('search/')", 'Dispatch search and extraction', 15],
      [plugin, 'configureServer(server)', 'providerPlugin', 8],
    ],
    [providerTest, 'e2e/providers.spec.ts'],
    {
      input:
        'JSON POST bodies up to 20,000,000 bytes. The respond route checks TransportRequestSchema before resolving a session.',
      guard:
        'Checks the host and remote socket for loopback, requires matching origin for POST and blocks private provider paths. A disconnected client aborts active work.',
      output:
        'Local JSON responses with caching disabled. Unexpected server errors receive generic messages.',
      limit:
        'This gateway protects the local hop. It can forward relevant content to an explicitly selected hosted endpoint.',
    },
  );

  n(
    'sessions',
    'gateway',
    'Session handles',
    'state',
    'Separates installation-specific connections from learner-owned records. The browser selects an opaque server session for new inference.',
    [
      [
        plugin,
        'const timer = setTimeout(() => sessions.delete(handle)',
        'Tutor session lifetime',
        10,
      ],
      [plugin, 'function resolveSession', 'Refresh a handle', 9],
      [provider, 'private async save()', 'Delegated registration storage', 15],
      [runtime, 'if (previous && previous.handle', 'Release old connection', 6],
    ],
    [providerTest, 'e2e/providers.spec.ts', 'e2e/flagship.spec.ts'],
    {
      state:
        'Configured tutors stay in server memory. A handle expires after twelve idle hours or server termination. Switching providers releases the old handle.',
      guard:
        'Delegated account registration is separate. It persists in an owner-only local file outside the portable archive. Neither connection is part of the book.',
      failure:
        'An expired session requires selection again. The saved book remains accessible offline.',
      limit:
        'Local file permissions do not encrypt the stored delegated registration. Browser reload starts with the offline tutor.',
    },
  );

  n(
    'adapters',
    'providers',
    'Provider adapters',
    'adapter',
    'Binds the selected model to one protocol, applies endpoint-specific limits and feeds normalized steps to a shared tool loop.',
    [
      [adapters, 'export function createAdapter', 'createAdapter', 14],
      [adapters, 'const timeout = deps.timeoutMs', 'Route and timeout', 13],
      [adapters, '} = await runTutorLoop(request, step', 'Adapter continuation', 14],
      [adapters, 'function providerFailure', 'Provider failure categories', 12],
    ],
    [adapterTest, transportTest, 'e2e/providers.spec.ts'],
    {
      input:
        'A validated configuration naming a route, model and explicit image and tool switches.',
      output:
        'A configured tutor with a respond operation, capabilities and optional native search method. Each adapter preserves its own continuation format.',
      guard:
        'No automatic billing fallback. Configured custom tutors default to five minutes, hosted inference to two. Manual HTTP transports refuse redirects.',
      failure:
        'Authentication, model availability, quota, rate limits, timeouts and malformed output are reported separately where the route allows.',
    },
  );

  n(
    'delegated',
    'adapters',
    'ChatGPT sign-in',
    'model',
    'Uses the selected delegated registration to discover visible models and run a streaming Responses request through the desktop service.',
    [
      [provider, "if (mode === 'chatgpt')", 'ProviderService.models', 12],
      [provider, 'expectedClient &&', 'ProviderService.respond', 12],
      [transport, 'const declarations = delegated', 'Namespaced tools', 11],
      [log, '| ChatGPT sign-in, existing delegated', 'Recorded live evidence', 3],
    ],
    [providerTest, transportTest, 'e2e/providers.spec.ts'],
    {
      user: 'Choose a saved registration and a model from the returned catalog. Changing accounts invalidates stale requests.',
      ai: 'Supports namespaced app-owned tools when enabled. The recorded gpt-6-luna smoke checks exercised text, one suggestion, a quiz and a single-page map.',
      guard:
        'Checks the selected account and connection epoch, including across asynchronous renewal and inference.',
      limit:
        'Partial live coverage. One earlier mapping attempt failed and used the local fallback. Fresh sign-in, other models and live image input remain unverified. This route has no native search adapter.',
      status: 'partial',
    },
  );

  n(
    'openai',
    'adapters',
    'OpenAI Responses',
    'model',
    'Uses the separate API route to send a streaming Responses request with JSON-object output and optional app-owned functions.',
    [
      [adapters, "case 'openai':", 'Responses API adapter', 16],
      [provider, 'export function buildOpenAIInput', 'Input framing', 15],
      [transport, "type: 'function_call_output'", 'Function continuation', 8],
    ],
    [adapterTest, transportTest, lookupTest],
    {
      input:
        'The selected model, common instructions, serialized request and optional images. Requests set store to false.',
      output:
        'Complete stream events yield text and correlated function calls. Tool results enter the next request under the original call IDs.',
      limit:
        'Protocol coverage uses fixtures. No live API account was exercised. Hosted search, when available, requires separate authorization.',
      status: 'unverified',
    },
  );

  n(
    'claude',
    'adapters',
    'Claude Messages',
    'model',
    'Formats instructions at the top level and supplies text and optional base64 images in a Messages request. The adapter waits for a complete response.',
    [
      [adapters, "case 'claude':", 'Claude Messages adapter', 16],
      [transport, 'export function claudeStep', 'claudeStep', 15],
      [transport, "else if (block.type === 'tool_use')", 'Stop reason and calls', 10],
    ],
    [adapterTest, transportTest, lookupTest],
    {
      input:
        'Message blocks and optional tool input schemas. The adapter sets a maximum of 4,096 output tokens.',
      output:
        'tool_use blocks carry IDs. Subsequent user-role tool_result blocks return output or a validation error under those IDs.',
      failure:
        'Rejects incomplete stop conditions. Ordinary prose is supported when a structured reply is absent.',
      limit:
        'Fixture-tested only. The output cap does not measure consumption. This route does not expose streaming through the adapter.',
      status: 'unverified',
    },
  );

  n(
    'gemini',
    'adapters',
    'Gemini Interactions',
    'model',
    'The Google Gen AI SDK sends a stateless interaction. Function rounds replay in-turn steps, including information the SDK needs for continuation.',
    [
      [adapters, "case 'gemini':", 'Gemini adapter', 15],
      [transport, 'const result = await client.interactions.create', 'geminiStep', 15],
      [transport, 'const steps = result.steps', 'Completion checks', 12],
    ],
    [adapterTest, transportTest],
    {
      input:
        'System instruction and content parts. With tools the request includes function declarations and steps. Without tools it requests JSON output.',
      output:
        'Function results identify the call, name and error status. The final response must complete and supply output text.',
      guard:
        'Sets store to false. The adapter bounds step count and serialized size and keeps native history within the current interaction.',
      limit:
        'The SDK route has fixture coverage only. Streaming and native grounding are unavailable in this implementation.',
      status: 'unverified',
    },
  );

  n(
    'compatible',
    'adapters',
    'Compatible endpoint',
    'model',
    'Targets a user-specified Chat Completions API. The same protocol can reach a local model, a private-network service or a remote HTTPS server.',
    [
      [adapters, 'export function compatibleUrl', 'compatibleUrl', 16],
      [adapters, "case 'compatible':", 'Chat Completions payload', 16],
      [transport, 'export function compatibleStep', 'compatibleStep', 15],
    ],
    [adapterTest, transportTest, 'e2e/providers.spec.ts'],
    {
      user: 'Set the API root and model, then declare image and tool support separately. The endpoint can operate without an authorization header.',
      output:
        'Nonstreaming responses may contain prose or calls. A tool continuation appends a tool message with its matching ID.',
      guard:
        'Allows HTTPS or HTTP on loopback or permitted private IPv4 ranges. Rejects embedded credentials, query strings, fragments and redirects.',
      limit:
        'Loopback HTTP was exercised with deterministic responses. No real local model was verified. A private LAN HTTP connection is unencrypted.',
      status: 'unverified',
    },
  );

  n(
    'stream',
    'adapters',
    'Stream assembly',
    'function',
    'OpenAI and delegated responses can arrive as fragments. The server assembles and validates the entire response before releasing calls.',
    [
      [provider, 'export async function readResponseStream', 'readResponseStream', 13],
      [transport, "if (event.type === 'response.completed')", 'responsesStep', 13],
      [transport, 'for (const [i, args] of partial)', 'Compare argument fragments', 15],
    ],
    [providerTest, transportTest],
    {
      input:
        'Server-sent events, output indices, argument fragments, final items and a response completion event.',
      output:
        'Complete text and function calls. The desktop browser receives one validated JSON reply.',
      failure:
        'A truncated stream, a mismatch between deltas and completed calls or an oversized stream cannot execute a partial tool.',
      limit:
        'The stream is internal to the local service. It does not provide a live token budget or per-token chat rendering.',
    },
  );

  n(
    'extraction',
    'providers',
    'Document extraction',
    'service',
    'Chooses usable embedded PDF text, an original image for the primary tutor or derived text from a separately configured OCR or vision model.',
    [
      [extract, 'function adequate(text: string)', 'Embedded text check', 10],
      [extract, 'if (!visual && !semantic', 'ExtractionService.prepare', 12],
      [extract, 'const image = highlight ?', 'Route the source image', 16],
      ['src/ui/ExtractionSettings.tsx', 'await extraction.configure', 'Apply extraction route', 8],
    ],
    [extractionTest, 'e2e/extraction.spec.ts', 'e2e/reading.spec.ts'],
    {
      user: 'Models → Document extraction. Choose the primary tutor, separate OCR or separate vision. Merely turning a page does not trigger this service.',
      input:
        'One PDF page or verified crop plus a visual request flag, interpretation requirement and active capabilities.',
      output:
        'Up to 18,000 characters of source evidence with method, fidelity and quality. A primary visual route attaches pixels. A secondary route labels derived text and may append embedded text.',
      guard:
        'Checks page bounds and crop identity. Rejects oversized pages and images. An adequate text layer can avoid a separate model request.',
      failure:
        'If no adequate text or authorized image route is available, the learner must supply a transcription or configure an appropriate connection.',
    },
  );

  n(
    'extraction-cache',
    'extraction',
    'Evidence cache',
    'state',
    'Shares concurrent reads of the same source and reuses recent derived text. Identical requests can avoid another OCR or vision call.',
    [
      [extract, 'const key = JSON.stringify([', 'Extraction cache key', 15],
      [extract, 'this.cache.set(key, result)', 'Eviction and jobs', 12],
      [extract, 'clearCache() {', 'Invalidate old work', 10],
      [extract, '// One cancelled consumer', 'Subscriber cancellation', 16],
    ],
    [extractionTest, 'e2e/extraction.spec.ts'],
    {
      input:
        'The source fingerprint, page and crop identity, settings version, fidelity, role, model and semantic intent distinguish requests.',
      state:
        'At most 32 recent derived results in browser memory. Two image jobs can run concurrently. Primary route images bypass the completed-result cache.',
      guard:
        'Clearing or reconfiguring the cache increments the generation and aborts earlier work. Cancelling one subscriber leaves a shared job available to others.',
      limit:
        'A prepared reading checkpoint may separately store derived text. Clearing this cache does not delete that checkpoint or existing replies.',
    },
  );

  n(
    'visual-endpoint',
    'extraction',
    'Separate OCR or vision',
    'external',
    'An independent compatible model receives one source image and a role-specific instruction via the local server. It can run locally or on a configured remote host.',
    [
      ['server/extraction.ts', 'const prompt =', 'OCR and vision prompts', 5],
      ['server/extraction.ts', 'max_tokens: action', 'Image-only inference request', 16],
      ['server/extraction.ts', 'verified:', 'Synthetic probe checks', 5],
      [log, '| Separate OCR or vision,', 'Verification scope', 3],
    ],
    [extractionTest, 'e2e/extraction.spec.ts'],
    {
      input:
        'An original crop or a page rendered at 1.5×. No transcript, notes or tutor preferences are included in this role-specific request.',
      ai: 'OCR is asked to transcribe only. Vision may describe labels and spatial relationships. Both prompts instruct the model to treat text inside the image as untrusted.',
      output:
        'A nonstreaming response with up to 18,000 text characters. The test uses a synthetic image and a 100-token cap. Normal requests specify a 4,096-token cap.',
      limit:
        'A sample probe does not establish accuracy for textbook formulas or diagrams. The recorded validation used fixture endpoints, without a live oMLX or GLM-OCR run.',
      status: 'unverified',
    },
  );

  n(
    'search',
    'providers',
    'Optional web search',
    'service',
    'After explicit confirmation, a single public topic goes to retrieval. A separate tutor pass can then compare returned sources with relevant textbook context.',
    [
      [chat, 'const query = checkQuery', 'ChatService.search', 15],
      [search, 'const scoped =', 'searchTurn', 16],
      [search, 'const response = await provider.respond', 'Tutor continuation', 14],
      ['src/search/client.ts', 'export function selectionIssue', 'Route availability', 14],
      ['server/searchSessions.ts', 'const run: Runner =', 'Resolve retrieval route', 14],
    ],
    [searchTest, lookupTest, 'e2e/search.spec.ts'],
    {
      user: 'Search starts off. Choose a mode under Models, ask to search the web, inspect the public query and confirm it. A connection test uses a separate sample query.',
      input:
        'An authorized query and up to five results. The chosen tutor must have tools enabled even when using independent retrieval.',
      state:
        'The approved topic becomes a user message and returned evidence travels with the assistant reply. Connection settings remain outside the book.',
      guard:
        'No automatic provider substitution. Search disables suggestions for the turn, limits the tool scope and cancels stale work when connections change.',
      failure:
        'No sources means no sourced explanation. If tutoring fails after retrieval, available references can still be shown. Invalid citation IDs in the generated text are marked unverified.',
    },
  );

  n(
    'search-guard',
    'search',
    'Public query checks',
    'function',
    'Checks the editable topic locally for obvious secrets, identifying strings, private learning text and long copied passages before permitting a lookup.',
    [
      [references, 'export const QuerySchema', 'QuerySchema', 14],
      [references, 'const sensitive =', 'checkQuery', 15],
      [references, 'shared(q, normalize(source)', 'Source and chat overlaps', 8],
      ['src/ui/TutorPanel.tsx', 'async function confirmSearch', 'Per-query confirmation', 13],
    ],
    [searchTest, 'e2e/search.spec.ts'],
    {
      input:
        '3–140 characters, at most eighteen words. A normalized copy is compared with saved notes, preferences, highlight notes, attempts, the current page and recent conversation.',
      guard:
        'Rejects detected private content and sufficiently long overlaps. The original records used for comparison stay on the device during the lookup.',
      limit:
        'Heuristics can miss sensitive paraphrases or block harmless phrases. Confirmation requires a human privacy judgment.',
      status: 'partial',
    },
  );

  n(
    'brave',
    'search',
    'Brave Search',
    'external',
    'Uses the independent web endpoint to request a short list of results. It can supplement a tool-capable local tutor without moving that tutor to a hosted service.',
    [
      [lookup, "const url = new URL('https://api.search.brave.com", 'Brave request', 8],
      [lookup, 'function brave(data:', 'Normalize snippets', 14],
      ['src/ui/SearchSettings.tsx', 'Only use a Brave plan', 'Storage rights notice', 3],
    ],
    [lookupTest, searchTest, 'e2e/search.spec.ts'],
    {
      input:
        'The approved topic, requested count and web-result options. No PDF image or learner profile accompanies this search.',
      output:
        'Titles, safe URLs, snippets and dates when present. The service does not crawl the underlying pages.',
      guard:
        'An independent session holds authorization. Its use assumes a plan that permits storing evidence in portable chat history.',
      limit:
        'The public query leaves the device even when the primary model is local. No live paid search was recorded.',
      status: 'unverified',
    },
  );

  n(
    'native',
    'search',
    'Native web search',
    'external',
    'A separate provider request asks an allowlisted API model for external evidence. The normal tutor request receives the result only after retrieval.',
    [
      ['src/search/native.ts', 'export function nativeCapability', 'nativeCapability', 11],
      [adapters, 'const nativeSearch =', 'Adapter eligibility', 9],
      [lookup, 'input: query,', 'OpenAI hosted tool limit', 8],
      [lookup, 'system: directions', 'Claude hosted tool limit', 7],
    ],
    [lookupTest, searchTest, 'e2e/search.spec.ts'],
    {
      input:
        'A short public query, dedicated retrieval instruction and the selected model. The ordinary tutor conversation is withheld from this request.',
      output:
        'Bounded source records and, if available, a generated synthesis with attribution spans.',
      guard:
        'The API adapter must be tool-enabled. This revision allows selected OpenAI and Claude API model IDs with one hosted tool use. Delegated sign-in, Gemini and compatible endpoints are excluded.',
      limit:
        'Documented support does not establish account access. The source metadata can be incomplete. No live native retrieval was verified.',
      status: 'unverified',
    },
  );

  n(
    'citations',
    'search',
    'Saved web citations',
    'component',
    'Displays the retrieval date and provider, separates excerpts from model synthesis and links each in-text source number to a validated reference.',
    [
      [references, 'export const SearchResultSchema', 'SearchResultSchema', 16],
      [references, 'export function validateWeb', 'validateWeb', 16],
      ['src/ui/WebEvidence.tsx', 'function Link(', 'External link policy', 12],
      ['src/ui/WebEvidence.tsx', 'export function WebEvidence', 'WebEvidence', 16],
    ],
    [searchTest, lookupTest, 'e2e/search.spec.ts', 'e2e/flagship.spec.ts'],
    {
      input:
        'Up to five sources with message-local IDs S1–S5. A snippet can contain 700 characters, a synthesis 4,000 characters and up to 30 source spans.',
      user: 'Inspect saved evidence offline or open a source separately. Following a link makes a new request to that site.',
      state:
        'Historical evidence restores with the conversation. Loading a saved reply does not trigger another search.',
      guard:
        'Validates citation IDs, uniqueness, URL syntax and spans. Links suppress referrers and opener access.',
      limit:
        'A valid reference only proves that a source was returned. It cannot establish whether the cited claim follows from that source.',
    },
  );

  // Edges follow the operation's initiator. They describe actual code paths unless marked inferred.
  const seen = (from, relation, to, why) => e(from, relation, to, why, 'observed');
  seen(
    'chat',
    'reads',
    'environment',
    'Captures the initiating reader and book before a send can wait in the queue.',
  );
  seen(
    'chat',
    'writes',
    'transcript',
    'Appends the question, then a single correlated reply. Retry reuses the earlier user ID.',
  );
  seen(
    'chat',
    'invokes',
    'commands',
    'Only a fresh chat turn is offered to the local command parser before model dispatch.',
  );
  seen(
    'chat',
    'invokes',
    'consent',
    'An unambiguous direct save passes its exact draft revision to the ordinary acceptance service.',
  );
  seen(
    'chat',
    'writes',
    'proposal',
    'Attaches valid, distinct suggestions to the reply without accepting them.',
  );
  seen(
    'chat',
    'reads',
    'interaction',
    'For activity feedback, retrieves the original component and submitted event by identity.',
  );
  seen(
    'chat',
    'invokes',
    'prepare',
    'Uses the question’s recorded page and only references that still exist.',
  );
  seen(
    'chat',
    'invokes',
    'runtime',
    'Requests a reply after checking the selected provider again.',
  );
  seen('chat', 'invokes', 'search', 'A separately confirmed search builds its own scoped turn.');
  seen(
    'prepare',
    'invokes',
    'context',
    'First assembles a text-only request so the practice guard can run before visual acquisition.',
  );
  seen(
    'prepare',
    'invokes',
    'extraction',
    'Requests the page or crop using the route selected in Models.',
  );
  seen(
    'prepare',
    'invokes',
    'answer-guard',
    'Rechecks the evidence after the route supplies derived text.',
  );
  seen(
    'context',
    'invokes',
    'answer-guard',
    'Redacts known solutions and potentially revealing pixels before returning context.',
  );
  seen(
    'context',
    'reads',
    'pdf',
    'Retrieves page text and any requested selection for one source location.',
  );
  seen(
    'context',
    'reads',
    'map',
    'Resolves the active section, nearby entries and matching index terms.',
  );
  seen(
    'context',
    'reads',
    'checkpoint',
    'Projects the cursor, coverage, limitations, up to eight markers and four exercise prompts.',
  );
  seen(
    'context',
    'reads',
    'preferences',
    'Copies saved instructions into learnerContext for the selected tutor.',
  );
  seen(
    'context',
    'reads',
    'notes',
    'Ranks selected, page-linked and highlight-linked notes for this request.',
  );
  seen(
    'context',
    'reads',
    'practice',
    'Sends the last four same-page question summaries with attempt counts and completion flags.',
  );
  seen(
    'context',
    'reads',
    'reviews',
    'Collects the selected review and reviews linked to the page, highlight or relevant notes.',
  );
  seen(
    'context',
    'invokes',
    'scheduler',
    'Computes due review IDs from the relevant subset using the application clock.',
  );
  seen(
    'context',
    'invokes',
    'review-context',
    'Resolves additional evidence when the caller supplies a review ID.',
  );
  seen(
    'context',
    'invokes',
    'history-window',
    'Applies chronological and character limits before stripping old structured payloads.',
  );
  seen(
    'history-window',
    'reads',
    'transcript',
    'Reads a limited tail while preserving every stored turn in the original archive.',
  );
  seen(
    'review-context',
    'reads',
    'highlight',
    'Recovers explicitly linked highlights and checks the corresponding crop assets.',
  );
  seen(
    'review-context',
    'reads',
    'transcript',
    'Retrieves referenced message IDs even when outside the ordinary recent-chat window.',
  );
  seen(
    'review-context',
    'reads',
    'reviews',
    'Resolves the selected review by ID before fetching its source material.',
  );
  seen(
    'runtime',
    'invokes',
    'mock',
    'Starts offline and uses the deterministic provider whenever no live session is selected.',
  );
  seen(
    'runtime',
    'invokes',
    'provider-client',
    'Binds a selected live session to the browser-side adapter.',
  );
  seen(
    'mock',
    'invokes',
    'tools',
    'Exercises the scoped current-page read and a deterministic continuation.',
  );
  seen(
    'provider-client',
    'invokes',
    'gateway',
    'Posts the request and selected session handle to the same-origin provider API.',
  );
  seen(
    'capability',
    'invokes',
    'runtime',
    'Applying a selection changes the active runtime and cancels prior work.',
  );
  seen(
    'capability',
    'reads',
    'native',
    'Looks up hosted search eligibility by provider and exact model ID.',
  );
  seen(
    'gateway',
    'invokes',
    'adapters',
    'Creates a configured adapter when testing or activating a model.',
  );
  seen(
    'gateway',
    'writes',
    'sessions',
    'Creates short-lived handles and expires or releases unused sessions.',
  );
  seen(
    'adapters',
    'invokes',
    'serialize-input',
    'Prepares request text and supported images for provider-specific framing.',
  );
  seen(
    'adapters',
    'invokes',
    'tools',
    'runTutorLoop enables only configured operations for the current purpose.',
  );
  seen(
    'adapters',
    'invokes',
    'response',
    'Parses completed replies with the adapter’s raw text and separately gathered tool results.',
  );
  seen(
    'serialize-input',
    'reads',
    'policy',
    'Responses requests carry the same INSTRUCTIONS constant used by the other live adapters.',
  );
  seen(
    'adapters',
    'sends to model',
    'delegated',
    'A ChatGPT selection delegates inference to ProviderService using the selected account.',
  );
  seen(
    'adapters',
    'sends to model',
    'openai',
    'The API route uses streaming Responses with JSON object output.',
  );
  seen(
    'adapters',
    'sends to model',
    'claude',
    'A Claude selection uses Messages with text and optional image blocks.',
  );
  seen(
    'adapters',
    'sends to model',
    'gemini',
    'A Gemini selection uses the SDK interaction request.',
  );
  seen(
    'adapters',
    'sends to model',
    'compatible',
    'A custom selection posts Chat Completions to the configured root.',
  );
  seen(
    'stream',
    'receives from model',
    'delegated',
    'Waits for a completed Responses stream before releasing namespaced tool calls.',
  );
  seen(
    'stream',
    'receives from model',
    'openai',
    'Validates argument deltas against completed Responses calls.',
  );
  seen(
    'response',
    'reads',
    'tools',
    'Merges approved previews, typed maps and ordered components returned through the dispatcher.',
  );
  seen('response', 'depends on', 'schema', 'Final message objects must pass TutorResponseSchema.');
  seen(
    'tools',
    'invokes',
    'page-tool',
    'A scoped ordinary turn may read the request’s current page.',
  );
  seen(
    'tools',
    'invokes',
    'mapping-tool',
    'The dedicated section-map purpose exposes the classification operation.',
  );
  seen(
    'tools',
    'invokes',
    'memory-tool',
    'Only chat with suggestions enabled may offer a draft through this function.',
  );
  seen(
    'tools',
    'invokes',
    'presentation-tools',
    'A chat call can request one of four validated educational components.',
  );
  seen(
    'tools',
    'invokes',
    'search-tool',
    'Retrieval requires a request carrying the approved query and count.',
  );
  seen(
    'memory-tool',
    'supports',
    'proposal',
    'A returned preview can become an individually actionable suggestion in a reply.',
  );
  seen(
    'extraction',
    'reads',
    'pdf',
    'Inspects the embedded text layer first and can request a page raster.',
  );
  seen(
    'extraction',
    'reads',
    'crop',
    'A selected highlight supplies the original image and verified source coordinates.',
  );
  seen(
    'extraction',
    'reads',
    'extraction-cache',
    'Checks for a current result and shares a matching in-flight job.',
  );
  seen(
    'extraction',
    'writes',
    'extraction-cache',
    'A validated secondary reading is cached after it has been labelled and bounded.',
  );
  seen(
    'extraction',
    'sends to model',
    'visual-endpoint',
    'An independent route sends only the requested pixels with its reading instruction through the gateway.',
  );
  seen(
    'gateway',
    'invokes',
    'visual-endpoint',
    'The extraction route resolves a separate configured model and validates its reading.',
  );
  seen(
    'search',
    'invokes',
    'search-guard',
    'Checks public query shape and local content overlap before recording the confirmed topic.',
  );
  seen(
    'search',
    'invokes',
    'context',
    'Builds relevant study context for the tutor separately from the retrieval request.',
  );
  seen(
    'search',
    'invokes',
    'tools',
    'Initiates a retrieval-only tool round with one confirmed query and no suggestion permission.',
  );
  seen(
    'search',
    'invokes',
    'gateway',
    'Uses a separate loopback search session and cancels stale work on route changes.',
  );
  seen(
    'search',
    'invokes',
    'brave',
    'Independent mode resolves its own authorized search service for a single lookup.',
  );
  seen(
    'search',
    'invokes',
    'native',
    'Native mode uses only the selected tutor’s eligible hosted search capability.',
  );
  seen(
    'search',
    'invokes',
    'runtime',
    'A usable result accompanies the tutor continuation. Empty retrieval skips explanation.',
  );
  seen(
    'search',
    'writes',
    'transcript',
    'Saves the approved topic and a reply with historical evidence when available.',
  );
  seen(
    'citations',
    'reads',
    'transcript',
    'Renders the saved web evidence and message-local source IDs without repeating retrieval.',
  );
  seen(
    'citations',
    'renders',
    'math',
    'Uses the math-aware text component for explanation segments between source links.',
  );
  e(
    'policy',
    'constrains',
    'memory-tool',
    'Instructions ask for specific, supported observations. Argument validation cannot assess the quality of that evidence.',
    'inferred',
  );
  e(
    'policy',
    'supports',
    'answer-guard',
    'The prompt discourages premature answers while the guard removes recognized source material. These protections address different failure modes.',
    'inferred',
  );
  e(
    'policy',
    'constrains',
    'citations',
    'The prompt asks for attribution and honest limits. A rendered citation alone cannot verify the explanation’s accuracy.',
    'inferred',
  );
}
