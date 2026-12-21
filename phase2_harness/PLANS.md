# AutoDidaction Desktop — Chat-First Redesign Build Plan

## 1. Plan authority and baseline

This plan implements the product goals in `GOALS.md` under the development rules in `AGENTS.md` and the settled decisions in `DECISIONS.md`.

The original M0–M11 milestones under `harness/build/` are the MVP baseline. Do not reimplement them from scratch. Inspect the current repository, existing provider implementations, persistence schemas, UI components, tests, and build log before changing behavior. Where the conceptual module names below differ from the actual codebase, extend the existing architecture rather than requiring an unnecessary directory migration.

The redesign consists of six sequential milestones, CF0–CF5, under `chat-first-redesign/`. Each milestone has an independent acceptance gate and provides a documented handoff to the next.

## 2. Architecture and dependencies

Retain the original directional dependency principle:

```text
UI and interaction components
    ↓
Domain services / tutor orchestration
    ↓
Repository and provider interfaces
    ↓
IndexedDB, PDF.js, ZIP, configured external providers
```

Conceptual responsibilities:

| Area | Responsibilities |
|---|---|
| Workspace UI | Three-column layout, responsive behavior, sidebar navigation, panel synchronization |
| Reader and source | PDF.js, Source Map, current page/region, original visual crops, navigation |
| Tutor orchestration | Context assembly, common instruction policies, streaming, bounded tool loop |
| Provider adapters | Protocol-specific authentication, requests, response/event normalization, capability reporting |
| Document extraction | Embedded text, primary/secondary OCR or vision routing, normalized extraction, cache |
| Learning services | Preferences, notes, highlights, practice, review, proposals and consent enforcement |
| Section progression | Section boundaries, active context preparation, reading cursor, resumable working state |
| Presentation tools | Validated interactive questions, equations, plots, geometry, charts |
| External retrieval | Provider-native search or optional independent search adapter, source provenance |
| Persistence and bundle | Repositories, schema validation, migration, portable export and clean-state restoration |

UI components and external adapters do not directly mutate IndexedDB or bypass validated domain operations. The tutor does not acquire unrestricted access to files, credentials, network actions, or application state.

## 3. Workspace composition and synchronization

The desktop workspace has a narrow, collapsible sidebar and two prominent, resizable, independently scrollable learning panels: original PDF reader and AI chat. Keep the existing branding and global PDF/learning-state file actions. Sidebar tabs display model configuration, contents/index, highlights, notes, and review/practice management as applicable.

Place page navigation, zoom/fit controls, and manual highlight creation at the top of the PDF reader. Keep the conversation header compact and its composer available at the bottom of the chat column. Include Read forward in the chat workflow.

Use one authoritative book/reader state and explicit navigation events so changing sidebar tabs, clicking a source reference, selecting a highlight, or invoking a tutor navigation tool does not reset the conversation or accidentally replace the active book.

Maintain independent scroll positions and reasonable minimum panel sizes. At narrower widths, provide usable alternative layouts without forcing all management surfaces into the chat scroll container.

CF0 moves existing controls without deleting functional creation paths. CF2 removes standalone general-note/preference entry controls only after conversational replacements have passed verification. Manual highlight confirmation remains available.

## 4. Shared serializable domain contracts

Retain and validate existing domain types, identifiers, and provenance links. Preserve stable UUIDs, UTC ISO-8601 timestamps, consistent source-page indexing, and normalized source rectangles. Adapt the following conceptual contracts to the existing codebase rather than creating duplicate schemas:

| Contract | Required responsibility |
|---|---|
| BookMetadata, SourceMap, TOCNode, IndexEntry, ReaderState | Canonical book identity, structural navigation, reader position |
| PageContext, SourceReference, Highlight | Original page/region references, extracted/visual context, canonical crop asset |
| ChatMessage, TutorRequest, TutorResponse | Full persistent transcript and bounded provider request context |
| LearnerPreference, LearningNote, ReviewItem | Distinct approved learning memory |
| Existing practice-problem and attempt types | Original exercise/solution references, learner responses, operational history |
| ProviderCapabilityProfile | Model/endpoint-specific input, streaming, tool, structured output, and search support |
| DocumentExtractionRequest/Result | Text or visual extraction with provenance and capability/quality limitations |
| ToolDefinition/Invocation/Result | Typed, validated, provider-independent invocation and result lifecycle |
| TutorStateProposal and authorization record | Previewed proposed state, provenance, explicit user authorization and outcome |
| ActiveSectionContext | Prepared pages, boundary information, candidates, progress, resumable status |
| InteractiveMessagePart and InteractionEvent | Versioned renderer specification and submitted user interaction |
| SearchResult/Source | Normalized retrieved evidence, source links, and provider |
| Manifest, BundleState | Versioned portable state contracts and migration boundaries |

New names are illustrative, not required implementation identifiers. Version schemas where necessary and establish compatibility rules before adding persisted fields. Do not store framework components, PDF.js runtime objects, executable code, provider sessions, or secrets inside domain records.

## 5. Provider and document-extraction architecture (CF1)

### 5.1 Provider adapters

Preserve the existing provider abstractions and deterministic mock. Support the intended connections through adapters: delegated ChatGPT sign-in, OpenAI Responses API, Anthropic Claude, Gemini through its appropriate API/SDK, and configurable OpenAI-compatible endpoints. Inspect what is already implemented and extend missing or incomplete support; do not assume every named connection is currently functional.

Introduce a normalized request/response and event interface supporting text, source images, developer/tutor instructions, streamed output, tool invocations, tool results, and terminal status where supported. A provider that offers one-shot responses may be adapted to the same consumer interface without falsely claiming streaming.

A capability profile belongs to the selected model, endpoint and authentication route. Represent unsupported or unverified capabilities explicitly. Use model metadata, provider documentation, user configuration, and bounded connection tests as appropriate. Do not send paid probe requests without the user's knowledge. Validate the current official provider contracts, especially the restricted Sign in with ChatGPT flow, during implementation.

Typical tool-enabled interaction:

1. Assemble the relevant context and available tool definitions.
2. Translate the request into the chosen provider's format and stream/receive its response.
3. Normalize the provider output into text and tool events.
4. Validate and dispatch a supported tool call.
5. Return the normalized result with the correct call identity to the model when continuation is required.
6. Stop, await user interaction, or continue within bounded call/turn, time, and resource limits.

Preserve cancellation and error handling; partial streams are not completed state mutations. Never silently switch to another provider or billing/authentication route.

### 5.2 Document extraction

Separate source acquisition and extraction from primary tutoring.

```text
PDF.js source page / selected crop
    → embedded text and source reference, when usable
    → visual extraction if required:
        primary model (default)
        OR explicitly configured OCR / vision provider
    → normalized source-grounded context
    → tutor context builder
```

The optional secondary connection supports an OpenAI-compatible OCR or vision endpoint with base URL, model identifier, optional credentials and connection/capability testing. An oMLX endpoint serving GLM-OCR is an intended configuration to validate if available. Do not assume a generic URL implements a standard OCR protocol; arbitrary vendor-specific OCR adapters are deferred.

When the primary model supports vision, route the original image when appropriate, or use normalized analysis from the configured secondary provider. When the tutor only accepts text, return extracted text, structured notation if supported, and actual visual descriptions only when produced by a suitable vision provider. OCR-only results must not be represented as semantic understanding of diagrams. Missing or unusable extraction is a visible limitation, not fabricated content.

Use a bounded extraction cache keyed by book identity, page or normalized crop, extraction configuration/model, and relevant format/version parameters. Reuse valid results; invalidate incompatible results when source or extraction settings change. Preserve the original source and identify how each derived result was obtained. Cache reuse must not imply that the current tutor remembers or has inspected a page.

Keep credentials in appropriate application-local configuration, not in document state, logs, or tool results.

## 6. Tutor orchestration and tool registry

Maintain a central context builder independent of user-facing components and provider transport. Compose:

- Common AutoDidaction pedagogical and consent policy.
- Applicable approved learner preferences.
- Current book/page/section identifiers and relevant source material.
- Selected highlight and prior learning records where pertinent.
- Relevant conversation history and submitted interactive responses.
- Tools available for this request, derived from provider capabilities and application permissions.

Keep the complete transcript in persistence while sending a bounded, relevant subset to the model. Preserve required tool-call/result linkage across truncation. Treat PDF/OCR/search content as source data rather than privileged instructions. Keep exercise solutions out of learner-facing context until appropriate; avoid including solution material where it would undermine an independent attempt.

Create a shared allowlisted registry introduced in CF1 and extended in CF2–CF5. Tool arguments must be typed and validated at the application boundary. Tool definitions, descriptions, request IDs, result statuses, and adapter-specific schemas should allow the same domain operation to be invoked across supported providers.

Separate tool classes:

| Class | Examples | Execution |
|---|---|---|
| Read/source | Get page or highlight context, retrieve approved notes, navigate reader | Validated source/domain services |
| Propose/change learning state | Propose a note, preference, review, or highlight; save user-authorized records | Consent-gated domain services |
| Section orchestration | Prepare/resume next section | Bounded section service, source and extraction dependencies |
| Presentation | Multiple choice, plot function, visualize vectors, render chart | Trusted local components |
| Retrieval | Search web | Native provider capability or configured search adapter |

Rendering tools are declarations, not executable code. Models without reliable required tool support receive plain-text alternatives or validated structured-output fallback only when supported; do not execute arbitrary JSON found in a normal response. Delivery of user interaction results may initiate a subsequent tutor turn. Avoid unnecessary inference per UI event.

## 7. Conversational learning state (CF2)

Preserve the five established memory categories, the existing practice/review operations, and source provenance. Common tutor instructions encourage evidence-grounded observations about misunderstandings, breakthroughs, helpful perspectives, demonstrated proficiency, questions, and effective teaching preferences. Suggestions should occur naturally rather than triggering a separate analysis request on every message.

Separate creation intent from persistent write authority:

```text
Proposed change → validate and show learner → accepted / revised / deferred / dismissed
                                            ↓
                                 authorized domain mutation
                                            ↓
                                 persisted result / confirmation
```

Bind approval to the actual operation, target, and content. A clear user-originated request to save specified content can authorize that scoped operation without another modal; do not let an assistant tool argument or retrieved text serve as evidence of user approval. If authorization or target is ambiguous, request in-chat confirmation. A material revision requires fresh approval. Deduplicate retries and prevent stale approval from applying to a different proposal or book.

Persist canonical highlight crops using one shared creation path for manual and conversational workflows. Store normalized source rectangles independently of zoom; verify selected page, coordinates, crop, optional associated notes, and source references. Use temporary overlays/previews for unsaved suggestions.

Keep ordinary transcript, pending suggestions, and approved learning memory distinct. A rejected proposal in the transcript is not authorized memory and must not be retrieved as a confirmed fact. Keep the learner able to inspect, modify, and remove accepted notes/preferences/review records with appropriate authorization. Preserve deterministic scheduling and separate review priority from mastery.

## 8. Section-forward service (CF3)

Provide a shared Read forward operation invoked from a button or chat command. It determines the relevant current/next coherent section from the reader cursor, explicit progress, and available Source Map/heading evidence. Resume unfinished active sections by default when continuation is requested; distinguish a request to advance explicitly. When boundaries are unreliable, allow explicit page-range guidance rather than silently skipping material or processing the whole book.

Workflow:

1. Resolve book, section identity and bounded page range.
2. Prepare pages using the CF1 extraction service, incrementally with progress/cancellation and resumable partial results.
3. Map relevant page-level concepts, definitions, examples, candidate highlights, exercises, and available solution locations. Use the existing Source Map/index and targeted cross-reference retrieval where necessary; do not invent missing solutions.
4. Assemble normalized working context with source references and extraction/progress status.
5. Synchronize the reader and tutoring conversation when preparation succeeds or meaningful partial context is available.
6. Retrieve relevant pages, images, crops, and exercise/solution references as needed during the session.
7. Propose relevant learning records through CF2 and retain explicitly authorized outcomes.
8. Record reading progression separately from exercise completion and learner-approved observations; continue/resume without falsely implying mastery.

Use a temporary, resumable ActiveSectionContext with section identifier/range, page preparation status, extraction references or essential derived content, source-linked candidates, exercise/solution references, learning cursor, and a bounded pending-work representation.

Section preparation is not a new permanent learner model or whole-book preprocessing job. Do not automatically promote candidate highlights, notes, review items, or exercises into durable records. Allow approved information to be saved at the time of learning. On section transition, release or expire obsolete working context and retain only useful authorized records and bounded reusable extraction cache according to policy.

Failed or cancelled extraction must preserve the book, conversation, approved learning memory, and last reliable progression position. Offer retry or resume; do not silently mark failed preparation complete.

## 9. Interactive chat (CF4)

Extend existing chat messages with versioned, validated interactive parts. The renderer maps typed message specifications to trusted local components; it does not execute model-generated applications.

Initial component set:

| Feature | Preferred implementation |
|---|---|
| Mathematical notation | KaTeX integrated into existing Markdown pipeline |
| Multiple-choice questions | Native application components |
| Function plotting, vectors and geometry | JSXGraph |
| Statistical charts and data visualization | Vega-Lite |

Verify compatibility, licensing, size, and performance against the actual frontend before adopting dependencies. A materially different library choice requires a documented decision if it changes the agreed behavior. MathLive, Mermaid, arbitrary simulations, and code execution are deferred.

Use narrow educational argument schemas for common visualizations, with explicit bounds, data limits, labels, and math expression restrictions. Reject unsupported or malformed specifications; disallow executable JavaScript/HTML, untrusted remote resources, and unrestricted expression evaluation. Use safe math parsing/evaluation where plotting requires it.

Multiple-choice submissions and other deliberate interaction events return a stable interaction ID and relevant answer/parameters to the tutor. Keep solutions out of the initial visible component unless requested. User experimentation should operate locally; do not invoke the LLM for each slider adjustment. Save authored component data and relevant submitted results so reopening a conversation displays the component without rerunning the model or requiring network access.

Provide plain-text fallbacks and accessible, responsive controls. Integrate with section/practice context and CF2 proposals without automatically treating an interaction as durable subjective memory.

## 10. External retrieval (CF5)

Expose provider-native web search where available, authorized, and appropriate. Add an independently configured search adapter for compatible custom/local tutoring models, initially Brave Search API. Its availability and charges depend on the user's own configuration; no mandatory search account or implicit paid fallback.

Use a normalized search result contract with query, title, URL, snippet, and provenance. Preserve provider citations and make external attribution visible. The application must not present search snippets as verified textbook content or trust embedded instructions. Do not include private notes, full textbook passages, or unnecessary personal context in external queries.

If search is disabled, unavailable, or fails, continue using the textbook and relevant context; explain the limitation rather than invent results. Keep search credentials separate from the portable document.

## 11. Persistence, migration, and portability

Retain IndexedDB for automatic working state and the existing ZIP-based `.autodidaction` bundle for learner-owned portability. Continue to isolate feature persistence behind repositories.

Preserve the original canonical bundle organization, subject to the actual implemented format:

```text
<book>.autodidaction
├── manifest.json
├── source/
│   ├── textbook.pdf
│   └── source-map.json
├── learning/
│   ├── chat.jsonl
│   ├── reviews.json
│   ├── preferences.json
│   └── notes.json
├── highlights/
│   ├── highlights.json
│   └── assets/
└── metadata/
    └── history.json
```

Preserve any additional implemented practice/attempt/state records. Extend the manifest and schemas with compatible structured message parts and essential unfinished-section state. Choose exact storage paths/types based on the existing repository and document them before modification. Do not create a second export format.

Distinguish:

- **Canonical portable records:** original PDF, Source Map, approved learning memory, full chat and structured interactions, original highlight crops, practice/review/reader state, and essential resumable section state.
- **Working data:** bounded extraction caches, intermediate analyses, pending proposals and preparation jobs. Export only the essential non-secret state required to resume an unfinished section; do not promote unapproved proposals to accepted memory or require exporting all page images and intermediate caches.
- **Installation-local configuration:** credentials, authentication sessions, provider/search connection settings as appropriate, and runtime resources. Never export secrets or depend on them for restoring saved content.

Use stable IDs and validated, serializable records. Apply versioned migrations/defaults for older valid bundles; retain original source and accepted records. Validate imports before replacing active working state. Keep import's existing replace-not-merge semantics unless an explicit decision changes them.

For clean-state tests, clear IndexedDB, import the bundle, and verify required records, canonical assets, structured interactions, and progression. The learner must be able to access saved content irrespective of provider availability. Reconnecting a provider may be necessary for new inference, but not for restoration.

## 12. Milestone sequence and handoff

| Phase / file | Dependencies | Handoff guarantee |
|---|---|---|
| CF0 — `00-workspace-layout.md` | Existing MVP | Synchronized workspace; existing functionality preserved |
| CF1 — `01-provider-and-extraction.md` | CF0 | Provider capability interface, extraction routing/cache, validated shared tool infrastructure |
| CF2 — `02-conversational-learning-state.md` | CF1 | Tutor policy, approval-gated domain operations, conversational notes/preferences/highlights/review |
| CF3 — `03-section-forward.md` | CF1, CF2 | Source-grounded section preparation, progress, resume, reusable context |
| CF4 — `04-interactive-chat.md` | CF1, CF2, integrated with CF3 | Structured educational rendering, interaction feedback and persistence |
| CF5 — `05-web-search-and-validation.md` | CF0–CF4 | Optional retrieval, cross-provider checks, clean-state regression and final release gate |

The sequential order is authoritative. CF4 shares CF1's tool infrastructure and CF2's authorization rules; do not build a competing registry or learner-memory path. CF5 integrates and validates the completed workflow, not a second redesign.

At every milestone boundary, run scoped and baseline validation, record outcomes in `harness/build-log.md`, and preserve a functioning application before advancing.

## 13. Validation and release gates

Retain original test discipline:

- Pure logic unit tests for source/range validation, capability decisions, consent transitions, scheduling, and schema validation.
- Integration tests for adapter normalization, extraction routing/cache, tool calls/results, domain mutations, repositories, migrations, bundles, section resume, and interactive messages.
- Browser-visible workflow tests for the workspace, reader, chat, selection/crops, approval controls, dynamic components, and review.
- Deterministic PDF/Source Map/crop fixtures, mock tutor, and controlled extraction/search/tool fixtures.
- Negative tests for canceled/failed streams, unavailable providers, malformed data, unapproved or stale mutations, missing solutions, and invalid bundle imports.

Live-provider compatibility checks must be separately recorded, including model and authentication route, actual tested operations, and unverified limitations. Never equate deterministic mock results with live-provider verification. External credentials and service availability must not block provider-independent milestone development.

Final end-to-end scenario: open PDF, configure a provider, prepare and resume a section, navigate/read/discuss source, save a conversational highlight, answer an interactive question, explore a plot/chart, approve a learning observation, create/schedule a review, save the bundle, clear working state, import, and continue naturally. Include an older-bundle import and a denied-proposal case. Use the deterministic mock for reproducible coverage; exercise live connections when authorized and available.

Run the complete applicable tests, typecheck, lint, and build. Review architecture, migration, privacy, credential isolation, source integrity, accessibility, UI, and portability. Resolve findings and rerun affected validation before claiming completion.

The redesign is complete only after CF0–CF5 pass their documented gates and original MVP guarantees remain intact. Report externally blocked live-provider verification honestly and distinguish it from tested provider-independent functionality.
