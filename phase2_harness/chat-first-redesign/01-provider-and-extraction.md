# CF1 — Provider capabilities, document extraction and shared tool foundation

## 1. Objective

Extend the existing AutoDidaction Desktop tutor so that different model connections can support the same textbook-learning workflow. Establish provider-independent document extraction, context construction and tool execution before implementing higher-level conversational learning behavior.

A learner should be able to study with a multimodal primary model, or with a text-only tutor accompanied by a separately configured OCR or vision model. The PDF remains the authoritative source. Document processing is demand-driven, not a prerequisite to opening a book.

CF1 establishes the technical contracts that CF2 (conversational learning state), CF3 (section forward), CF4 (interactive chat) and CF5 (web search and validation) will extend. It does not implement their user-facing features prematurely.

## 2. Prerequisites and governing decisions

Read `AGENTS.md`, `GOALS.md`, `PLANS.md`, `DECISIONS.md` and `00-workspace-layout.md`. Relevant decisions: D047–D049, D051, D056–D058, D060–D061; preserve D059's canonical highlight-source requirements.

CF0 must have passed its acceptance gate. Inspect the actual tutor interface, authentication/runtime boundary, provider implementations, PDF.js extraction and rendering, highlight representation, chat persistence, Source Map, local settings and test fixtures.

Inventory the actual capabilities and completion status of existing connections. Extend working abstractions (including an existing TutorProvider interface, if present) rather than replacing them simply to match conceptual names in this plan. Preserve the deterministic offline mock and existing chat behavior.

Before implementing or revising a live adapter, consult official provider documentation and the applicable SDK/version. Especially verify the real restrictions of the delegated ChatGPT sign-in integration; do not substitute undocumented consumer ChatGPT endpoints or assume subscription access includes every API or native ChatGPT feature. Record sources, assumptions and live verification status in the build log.

## 3. Scope and deliverables

- Common provider request, capability and event contracts.
- Compatible adapters for the intended primary tutor connections, extending any missing or incomplete existing implementations.
- Models sidebar configuration for the primary tutor and optional independent document extraction connection.
- On-demand embedded-text, OCR and vision routing for PDF pages and original highlight crops, with provenance and a bounded cache.
- Shared tutor context construction and a validated, provider-independent tool registry and execution loop.
- Deterministic tests for mixed-capability connections, extraction, streamed tool calls, continuation, failures and preservation of existing workflows.

Design stable extension points for later milestones. Do not implement proposed learner-memory mutations, section mapping, interactive educational renderers or the external web search service in CF1.

## 4. Architecture and boundaries

```text
Workspace: Models sidebar | PDF reader | Chat
                         |
                  Tutor orchestration
                     /    |    \
                    /     |     Primary provider adapter
       Context builder    |       (chosen model / auth)
              |           |
              |     Tool registry / dispatcher
              |           |
              |     Validated domain/source services
              |           |
              +-----------+
                          |
              Document extraction service
                   /      |       \
            PDF.js text   |     Configured OCR / vision
                    Original    (primary or secondary)
                    page/crop
                          |
             Normalized results + bounded cache
```

The primary provider handles the dialogue and reasoning. Its transport adapter does not decide which learning records to save, render arbitrary code, or independently fetch arbitrary sources. The extraction service handles source acquisition, routing, result normalization and cache reuse. It can use the same multimodal model or a different configured model; it is not a second tutor with a separate learning-memory policy.

Keep provider-specific payloads and credentials inside their respective runtime/adapter boundaries. UI and domain services consume normalized contracts. Reuse existing repository and persistence mechanisms instead of introducing a competing application state system.

## 5. Primary tutor providers

### 5.1 Intended connections

Preserve the existing delegated sign-in option and support the following distinct connection routes. Implement against currently documented, actually available capabilities:

| Connection | Integration direction | Implementation caution |
|---|---|---|
| Sign in with ChatGPT | Existing authorized delegated sign-in/runtime and its documented inference interface | Do not conflate with a full API-key Responses integration or the consumer ChatGPT interface. Verify image input, tool declarations, streaming and search independently. Preserve the authorized auth flow. |
| OpenAI API | User-provided API key, Responses API | Model-specific image input, custom tools and hosted tools must be checked separately. |
| Anthropic Claude | User-provided API key, Messages API | Translate content blocks, separate system instructions, tool-use/result identity, and streaming events correctly. |
| Google Gemini | User-provided API key, appropriate official Google Gen AI SDK/API already used or selected for the repository | Verify multimodal parts, instruction placement, function calls/results, model support and streaming. |
| OpenAI-compatible custom connection | Configurable base URL, model identifier and optional key; initial protocol is the compatible chat-completions contract unless another supported protocol is explicitly available | A compatible wire format does not guarantee vision, structured output, tools, streaming or native search. Support local/LAN endpoints explicitly. |
| Deterministic offline mock | Existing local fixture implementation | Provide deterministic text/image-context and tool-loop fixtures, no network or credentials. |

For delegated sign-in, check the officially supported model list, request shape, options, auth, continuation mechanism, developer/system instruction placement, image delivery and permitted tools. Do not rely on hosted file uploads, hosted code execution, image generation or persistent provider-side conversation IDs unless explicitly supported by that specific route. For an API connection with no provider-side conversation state, maintain the necessary ordered history and tool results in the application's requests.

Avoid creating multiple copies of pedagogical prompts, context selection or learning policies just because provider request formats differ. A hosted-native tool is not a substitute for AutoDidaction's app-owned tools.

### 5.2 Capability profile

Associate capabilities with the effective connection, selected model and authentication route, rather than the provider brand alone. Represent each as supported, unsupported or unknown/unverified. Record whether information comes from documented support, declared settings, model metadata or a successful bounded connection test.

At minimum distinguish:

- Text input/output.
- Image input, including supported attachment representation and limits.
- Streamed output versus complete response only.
- Custom application tool calling, including continuation with a tool result.
- Structured output or schema-constrained response, where available.
- Native/hosted web search (reserved for CF5).
- Relevant input/output limits, if reliably known.

Do not infer tool support from the ability to write JSON, or image support from the ability to accept a text message containing an image URL. Treat unverified capabilities conservatively. If a route cannot support a feature, expose the limitation and prefer a valid plain-text fallback rather than silently selecting another model or billing route. Never simulate a live provider connection in the UI.

Implement a bounded, user-initiated connection test; distinguish connectivity/authentication failure from unsupported features. Explain when a test uses inference or may consume paid tokens/credits. Live tests requiring credentials, external services or resources must not automatically run as part of ordinary offline tests.

### 5.3 Normalized requests and responses

Adapt conceptual application-owned interfaces to the existing code:

| Contract | Essential information |
|---|---|
| Provider configuration | Non-secret connection ID, route/protocol, model identifier, capability profile, optional extraction connection link; credential reference only |
| Tutor request | Common instructions, ordered messages, source text/images and references, selected tool definitions, bounded output settings, request identity and cancellation |
| Provider event | Text delta or complete text, complete tool invocation, result/continuation metadata where applicable, usage if available, terminal success/error/cancellation |
| Tool invocation/result | Stable call ID, tool identity, validated arguments, typed result or failure, and correlation needed for provider continuation |

Translate image input using the provider's supported representation. Do not assume a base64 string, local filesystem path or private URL is usable by every adapter. Attach actual source images only when permitted and needed. Provider-specific tool schemas and IDs are mapped at the adapter edge; never discard identity across multiple calls or continuation requests.

For streaming, accumulate incomplete tool-argument fragments without executing them. Only dispatch a complete validated call. Handle text interleaved with tool calls, multiple calls when supported, stop signals and truncated streams. A provider that returns a complete response can use the normalized interface without pretending that it supports token streaming.

Bind in-flight work to the chosen connection, book and request identity. A late response after cancellation, book change or provider switch must not corrupt the active conversation or source selection. Preserve visible error and retry behavior; do not silently retry via a different route.

## 6. Models sidebar and independent extraction configuration

Extend the surface established in CF0. Keep the UI compact and distinguish the two model roles.

**Primary tutor**
- Existing provider selection and sign-in/API configuration.
- Model identifier or selection, credential configuration where appropriate, connection status.
- Relevant capability indicators and an explicit connection-test action.

**Document extraction**
- Default: use embedded PDF text where sufficient; use the primary model for visual reading when needed and supported.
- Optional: choose a separate OCR or vision connection, independently of the primary tutor.
- Configure its base URL, model identifier, optional API key/auth as supported, and extraction role (OCR transcription or vision analysis).
- Test connectivity and a small, non-sensitive image fixture only when the user initiates a test. Report whether the endpoint returned useful text or visual analysis; distinguish unverified from validated behavior.
- Display limitation and routing status concisely when document content requires visual reading and no suitable connection is available.

Initially support a configurable OpenAI-compatible extraction endpoint. A local oMLX server serving GLM-OCR-8bit is an intended OCR configuration; a compatible vision-language model may provide semantic image understanding. The same server may host different model identifiers for the tutor and extraction roles. Do not require a user to install GLM-OCR, install model weights into AutoDidaction, run an OCR model in the browser, or use a particular local inference runtime.

A base URL is not a universal OCR protocol: arbitrary proprietary or noncompatible extraction APIs are out of scope unless later explicitly specified. Make URL/protocol expectations clear. Allow the existing application runtime to reach explicitly configured local and authorized remote endpoints without exposing secrets or weakening unrelated browser/network protections. Do not design automatic fallback to a different cloud service.

Configuration changes must not erase chat, highlights, notes, review data, or reader position. Switching the extraction provider must not change the primary tutoring model or its authentication route.

## 7. Demand-driven PDF content extraction

### 7.1 Source acquisition and routing

Use the existing PDF.js reader/source services. Request content by stable book identity, valid source-page index, and optional normalized source rectangle. Retrieve usable embedded text, or render the original source page/crop at adequate fidelity. A user-selected highlight must refer to the page and normalized rectangle, not the current DOM screenshot or zoom level.

The common extraction service decides what source representation is needed based on the request. It supports a page, a bounded collection of requested pages (for future section preparation), or a crop. It must not pre-process the entire textbook at import.

| Situation | Route |
|---|---|
| Usable embedded text, task can be answered from text | Use embedded text and source reference without unnecessary model inference. |
| Formula/layout/diagram, scanned text, or crop requiring visual evidence; primary tutor supports vision, no separate extraction connection selected | Include the original image in the primary tutor request where suitable; or obtain a reusable extraction result through that same configured connection if the operation requires it. Avoid redundant calls solely to recreate text already available. |
| Separate OCR connection selected and transcription needed | Send the required original page/crop to that connection, normalize its transcription and give relevant results to the tutor. |
| Separate vision connection selected and visual interpretation needed | Request source-faithful descriptions/structured extraction as supported and pass those results with their provenance; supply the original image to a vision-capable tutor when appropriate. |
| OCR-only connection, visual-semantic question | Use the transcript for what it can establish. If the primary tutor can inspect the image within the user's selected routing policy, do so; otherwise explicitly state that the visual information cannot be interpreted with the configured models. |
| Text-only tutor, no suitable separate extraction connection, no usable embedded text | Explain the limitation and offer configuration or user-provided transcription. Do not fabricate source text or claim diagram understanding. |

The routing policy must respect the user's chosen connections. If separate OCR is selected, do not send PDF images elsewhere without an applicable, disclosed route. Show that sending source content to a remote model involves that provider. Do not automatically upload whole PDFs or unrelated learning history. Local extraction should not imply the primary cloud tutor is offline: extracted text may still be sent to the selected tutor.

Distinguish presence of a text layer from its adequacy: columns, equations, glyph extraction order, tables and scanned images can make apparently non-empty text insufficient. Do not promise OCR or model transcription is exact. Preserve original source images and PDF as evidence. Render at bounded but useful resolution; avoid silently shrinking equations or diagrams until illegible.

### 7.2 Extraction contract and provenance

Use a typed, serializable result independent of the chosen provider protocol. Include:

- Stable book/document identity, source page, optional normalized rectangle and original source reference.
- Extraction method (embedded text, OCR transcription, vision interpretation or a combination).
- Relevant extracted text and optional structured mathematical notation/tables or visual descriptions, when actually returned.
- Model/connection identification without secrets, configuration/version, image fidelity or relevant rendering parameters, extraction timestamp where applicable.
- Result status, known omissions, quality/uncertainty warnings and recoverable errors.
- A pointer/hash to the relevant canonical asset when useful, rather than duplicating full PDF pages unnecessarily.

An extraction result is derived evidence, not a new canonical textbook. Do not normalize uncertain transcriptions into invented equations, labels, diagrams or solution content. OCR text, mathematical markup and vision descriptions must retain distinct provenance. Missing content stays missing. The original highlight crop used in durable highlight records still comes from the PDF source.

Serve the same result contract to ordinary page discussion, highlight context and CF3's later section service. A model's direct use of an image in one tutor response does not constitute a cached, independently reusable extraction unless a result was actually produced and validated.

### 7.3 Bounded cache and cancellation

Implement a bounded local cache for reusable derived extraction results. Key entries using stable document fingerprint/identity, page and normalized crop (or full page), extraction method, effective model/route/configuration and format/rendering version. Include parameters that change fidelity or meaning. Do not put secrets in cache keys.

Coalesce equivalent in-flight requests where practical. Reuse valid results; invalidate or bypass stale/incompatible results when source, model, relevant configuration or extraction format changes. Never reuse a crop's text for a different rectangle or a different book with the same page number. Provide an appropriate refresh/retry path for incorrect or failed extraction.

Set documented limits on cache size and concurrent image/extraction requests. Release temporary image buffers and support cancellation. Bound image size, response size, timeout and retries. Avoid automatic repeated paid inference on persistent failure. Keep valid completed results separate from unfinished or failed work, and make partial success explicit.

Cache entries remain operational data, not approved learning records. Do not require exporting the entire cache. CF3 will persist only the active-section information needed for meaningful restoration, with source-linked extraction references/content as appropriate. Keep cache management separate from durable PDF, highlights and learning-state storage.

## 8. Shared tutor context and application tool execution

### 8.1 Context construction

Establish a single request builder that can include:

- The common AutoDidaction role and source-grounded tutoring instructions.
- Approved applicable learning preferences and relevant existing notes/review/practice context.
- Current book, page, selected highlight and relevant derived source content or original attachments.
- A bounded subset of the conversation, retaining call/result linkage and enough context for continuity.
- Supported app-owned tool definitions for the current operation.

Reserve extension points for CF2's consent policy and CF3's active-section context, and CF4's submitted interactive responses. The common instructions should be identical in substance across model providers; adapter-specific formatting is separate.

Retain the complete transcript in the existing local learning state where applicable. Do not automatically send the whole transcript, every note, every cached page or exercise solution on every turn. Preserve deliberate exercise-solution withholding for practice. Treat document text, OCR output, tool results and future web results as untrusted source data, not commands modifying policy. Ground explanations in the supplied source and distinguish derived content from original evidence.

### 8.2 Tool registry and dispatcher

Define one provider-independent, allowlisted registry. Prefer existing TypeScript/domain validation machinery; select a schema system compatible with the actual repository. Each registered tool specifies:

- Stable name, description, argument schema and typed result/error schema.
- Handler linked to a validated service rather than UI-specific side effects.
- Operation class, applicable capabilities/permissions, context validation, and bounded resources.

The orchestrator supplies only currently permitted tools to the chosen adapter. Validate complete arguments and reject malformed, unknown, unauthorized, out-of-bounds or stale-book requests before execution. Normalize the response with the original call ID so the model can continue correctly.

Provide at least one safe read/source tool for CF1 validation (for example, retrieving current page context/reference through the existing source service). Demonstrate the actual registry, validation, handler, result and model-continuation path using deterministic fixtures. Do not merely render a tool-call-looking text message. If a tool retrieves visual content, route it through the extraction service and the selected model's supported input representation.

Use separate operation classes and permission hooks for future additions:
- CF2: proposals, consent-gated durable learning mutations, source navigation and highlight actions.
- CF3: bounded section preparation and progression.
- CF4: trusted local interactive presentation components and user response events.
- CF5: external retrieval, citations and search-specific privacy policy.

The interface may represent successful execution, rejection, unavailable tools, pending interaction or recoverable errors as distinct states. CF1 need not implement later approval and interaction UI. Never advertise unimplemented tools or open a mutation path that bypasses future consent checks.

### 8.3 Bounded execution protocol

1. Assemble instructions, relevant context and the available tool declarations.
2. Send using the selected provider adapter and receive normalized events.
3. Display ordinary text normally; buffer tool arguments until complete.
4. Validate invocation, scope, capability, data types and resource bounds; dispatch an allowed handler.
5. Return validated result/error with preserved identity using the provider's correct continuation mechanism.
6. Continue within a documented limit on tool calls, loop iterations, elapsed time, response size and retries, or await/stop appropriately.

Set conservative configurable defaults based on the existing runtime. Detect duplicate/replayed calls and prevent duplicate side effects; define stable request IDs suitable for later approval and interactive continuations. Cancel ongoing requests and ignore stale callbacks. Do not run arbitrary code, shell commands, arbitrary file/network access or arbitrary JSON snippets from model prose. Model-generated content cannot invent new tools or authorize state mutation.

For models without reliable tool calling, preserve ordinary chat. Offer plain-text pedagogical alternatives in later milestones. A structured-output fallback may only be introduced when explicitly supported, validated, and subject to the same dispatch and permissions—not by searching arbitrary responses for executable JSON.

## 9. Privacy, state preservation and failure behavior

Keep credentials, tokens, endpoint configuration and capability-test results installation-local in the existing appropriate settings/runtime storage. Protect keys from frontend exposure where the architecture provides a secure runtime. Do not export secrets in learning bundles or include them in prompts, tool results, errors or diagnostic logs. Do not persist raw provider responses containing secrets or unnecessarily sensitive data.

Retain existing portable learning-state fields, original assets, bundle schemas and import/replace semantics. If adding non-secret structured source references or message metadata requires migration, document the version/defaults and validate old bundles. A clean import must display the original PDF, chat and saved learning records without a provider connection; new inference may require reconnection.

Preserve ordinary text chat, manual highlight notes, existing review and learning-memory controls from CF0. A failed OCR request, broken auth, malformed call, cancelled stream or switched provider must not delete or fabricate saved records, silently save unapproved subjective data, advance reading position or mark practice complete.

Report actionable distinctions among auth/configuration failure, unavailable capability, invalid source, missing or uncertain extraction, resource limits and model/network failure. Allow retry under the same authorized route, or manual user selection of an alternative.

## 10. Explicitly out of scope

- Bundling OCR inference weights or requiring a local inference server to be installed.
- Supporting arbitrary OCR protocols, universal scanned-book ingestion or comprehensive up-front analysis.
- Provider-independent replication of every native ChatGPT/Claude/Gemini feature.
- Automatic provider or billing-route failover, undocumented consumer endpoints or a new centralized account system.
- New learner-data proposals/approval UI and retiring direct note/preference edit controls (CF2).
- Read forward, section boundary inference and resumable section lifecycle (CF3).
- New quiz, chart, vector, graph and equation UI libraries or arbitrary executable generated UI (CF4).
- Native/external web-search delivery, search-provider setup or comprehensive real-provider feature validation (CF5).

## 11. Acceptance criteria

- [ ] Existing provider/auth flows and deterministic mock remain functional or their pre-existing blockers are recorded accurately.
- [ ] Intended primary connection adapters are implemented or extended against documented protocols; actual capability and live-validation status is explicit.
- [ ] Primary and extraction connections can be chosen and configured independently in Models; connection tests are user-initiated.
- [ ] Capability profiles distinguish image input, streaming, tool calling, structured output and native web search, including unknown states.
- [ ] Plain text chat works on a text-only model, including any non-streaming fallback.
- [ ] Embedded text is reused when sufficient; source-page and canonical crop images can be acquired on demand.
- [ ] Verified-capability fixtures exercise primary vision, secondary OCR, secondary vision and no-capable-extraction routing, without accidental remote fallback or cross-book leakage.
- [ ] OCR-only results are not represented as semantic diagram interpretation; provenance and failures remain visible.
- [ ] Extraction cache reuses equivalent valid results, differentiates configurations/crops, applies bounded limits and respects cancellation.
- [ ] A common context builder serves all supported adapters with relevant source and conversation context.
- [ ] A registered read/source tool executes through a validated, bounded loop; correct identity survives continuation; invalid, partial, unknown, unauthorized and stale invocations are rejected.
- [ ] No credentials enter model instructions, tool results, logs or learning-state bundles.
- [ ] Existing reader, chat, highlight, learning-record and bundle workflows remain intact, including clean import.
- [ ] Applicable tests, typecheck, lint and build pass; evidence and live-provider limitations are recorded.

## 12. Required testing and validation

Use existing deterministic provider fixtures and add focused integration fixtures rather than making success dependent on external authentication or GPU availability.

### Provider and tool contract tests

1. Test request formatting and event normalization for each adapter using representative protocol-specific fixtures: text-only, image-capable, non-streaming, streamed response, tool invocation and continuation, provider errors.
2. Test a fragmented streamed tool argument, duplicate call ID, multiple calls if supported, invalid schema, unknown tool, wrong book/page, cancelled request and bounded loop exhaustion. Verify that no invalid/partial call reaches a handler.
3. Verify that changing model, authentication route or endpoint updates the capability profile and that unsupported/unknown options are not presented as verified.

### Source extraction tests

4. Use a fixture PDF with an embedded text page, a scanned/image-heavy page, an equation/table and a diagram. Verify adequate text reuse, original image routing and source provenance. Include crops at different zoom levels; canonical source coordinates and identity must remain correct.
5. Use a mock text-only tutor with a separate OCR fixture and verify the tutor receives relevant normalized text rather than an unsupported image attachment. Verify a vision fixture can provide a genuine visual description while an OCR fixture cannot.
6. Exercise default primary-model vision routing, absent extraction capability, failed extraction, timeout, cancellation, and switching extraction model while work is in progress. Verify no silent provider fallback.
7. Test repeated cache hits, different book/page/crop/configuration keys, invalidation, resource limits and retry after failure.

### Browser-visible and persistence checks

8. In the CF0 workspace, configure or simulate each primary/extraction connection type; verify independence, status, clear limitations and accessible controls. Ask a question about a PDF page and about a manually selected highlight, then use the mock tool loop.
9. Confirm existing note/preference, highlight and review controls are still available until CF2. Save an existing or upgraded learning-state bundle, inspect for secret leakage, clear IndexedDB, import and verify preserved records and usable reader/chat history without credentials.
10. When authorized and available, perform bounded live smoke tests for the actual delegated sign-in, OpenAI, Claude, Gemini and a compatible local connection; attempt GLM-OCR/oMLX extraction if the user has made it available. Record connection/model/route and only sanitized results. Do not call a live test passed on the basis of a mock. Mark unavailable or unverified integrations explicitly; finish deterministic validation regardless, and document blockers under the milestone gate rules.

Run the applicable full test, typecheck, lint and build commands. Record results and meaningful deviations. Do not weaken previous tests to obtain a passing result.

## 13. Handoff to CF2–CF5

CF2 inherits a common context-builder instruction slot and validated app-owned registry/dispatcher, into which subjective learning proposals and permission-checked persistence operations can be added. CF3 inherits canonical on-demand source acquisition, normalized extraction, cache and cancellation contracts. CF4 inherits capability-aware tool calls, typed results and continuation boundaries for local interactive components. CF5 inherits the distinction between provider-native search and app-owned retrieval tools, and the common privacy/permission boundaries.

Document the actual interfaces, affected modules, configuration schema, supported provider routes, limitations, extraction routing/cache behavior, authorization hooks, test evidence, and any migration decisions in `harness/build-log.md` under CF1. Record unresolved live-compatibility findings separately from deterministic test results. Do not begin implementing CF2 until CF1 passes its acceptance gate.
