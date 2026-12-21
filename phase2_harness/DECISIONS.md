# AutoDidaction Desktop — Architectural Decisions

This file records binding architectural decisions for the existing MVP and the chat-first redesign (CF0–CF5).

D001–D042 preserve the original MVP decision history. Unless marked superseded or extended, they remain in force. Where a later decision explicitly supersedes an earlier one, the later decision governs the redesign; the original rationale and decision identifier remain available for traceability.

D043 onward establish the redesign's architectural constraints. Implementation details such as exact code paths, schema names, adapter signatures, and library versions are to be resolved against the actual repository and current supported provider contracts. Changes to settled behavior must follow the evidence-based architecture-change procedure in `AGENTS.md`.

# Original MVP decisions (D001–D042)

## D001 — PDF.js reader
Use PDF.js as the reader/rendering foundation.

## D002 — Textbook is canonical
The source remains the primary pedagogical authority.

## D003 — No generated knowledge graph
Do not build a whole-book generated dependency/concept graph for MVP.

## D004 — Lightweight Source Map
Use metadata, page count, TOC/section hierarchy, and index term→page mappings.

## D005 — Just-in-time source understanding
**Extended by D050.** Just-in-time interpretation now also supports coherent section preparation.

Interpret current/relevant pages when needed instead of pre-digesting the whole book.

## D006 — Preserve original source
Prefer original page/crop evidence over AI-normalized substitutes.

## D007 — No comprehensive hidden learner model
Do not collapse learning state into inferred learner traits.

## D008 — Five learning-memory categories
Chat, preferences, learning notes, review state, highlights remain distinct.

## D009 — Chat is rich evidence
**Extended by D053.** The full transcript includes supported structured interactive message parts.

Preserve full transcript; reduce only the model context window.

## D010 — Preferences are user-authored
**Superseded by D045.** The original user-authored-only constraint is retained here for historical reference.

No silent learning-style/personality inference.

## D011 — Notes are curated
**Extended by D045–D046.** Notes remain curated, including approved proactive suggestions.

Learning notes are durable insights, not automatic session summaries.

## D012 — Review priority is operational, not mastery
A 0–1 priority means worth reviewing, not percent learned.

## D013 — AI proposes; app schedules
The model may propose priority/reason/source; deterministic application code schedules.

## D014 — Simple scheduler
Use the documented priority→interval mapping rather than advanced SRS.

## D015 — Highlight crop is canonical
The original visual crop must be retained.

## D016 — AI highlight description is secondary
Descriptions/extracted text aid retrieval but never replace crop.

## D017 — IndexedDB working persistence
Use IndexedDB for automatic browser-local state.

## D018 — `.autodidaction` is ZIP-based
Use a transparent ZIP document format.

## D019 — Bundle contains source + learning memory + operational state
**Extended by D051, D053, and D058.** Essential section and interactive state form part of restoration where applicable.

Keep all required restoration data learner-owned and portable.

## D020 — Bundle restores independently
Import must work after IndexedDB is fully cleared.

## D021 — Validate before replace
Inspect/validate a bundle before mutating current state.

## D022 — Embed PDF in personal bundle
MVP personal bundle includes the original PDF; future public/shared bundles may omit it.

## D023 — Chat bundle format is JSONL
Use `learning/chat.jsonl`, one message per line.

## D024 — Full chat stored, subset sent
Do not send entire archive on every tutor request.

## D025 — AI proposals cannot directly mutate state
**Extended by D046.** The application enforces scoped authorization, including clear user-directed conversational requests.

Structured proposals must be validated and accepted by application logic.

## D026 — Provider abstraction
**Extended by D047–D049.** Provider abstraction now covers multimodal input, capabilities, extraction and tool execution.

Tutor provider is an interface, not application architecture.

## D027 — Mock provider is first-class
Deterministic mock is required for tests and offline development.

## D028 — Delegated ChatGPT/OpenAI auth intended for live path
**Extended by D047.** Preserve delegated sign-in alongside user-selected API-key and compatible custom connections.

Prefer sign-in/delegated inference where available over pasted keys.

## D029 — MCP is post-MVP interoperability
MCP is not internal plumbing; later it can expose the same learner-owned state to external agents.

## D030 — GitHub sync is post-MVP
Potential future backup/versioning/customization, not application database.

## D031 — No central AutoDidaction account system
Core state belongs to the learner, not a hosted account.

## D032 — Prepared/manual fixture Source Map is valid
Automated tests need deterministic structure, not universal parsing.

## D033 — Clean digital PDFs only for MVP
**Superseded by D048.** Relevant page/region OCR is now in scope; universal scanned-book ingestion is not.

OCR-heavy arbitrary scans are out of scope.

## D034 — PDF visually primary
**Superseded by D043.** PDF reader and chat are co-primary desktop surfaces.

Tutor/memory surfaces support reading rather than replacing it.

## D035 — Mobile is first-class
**Clarified by D044.** Preserve responsive usability; the separate Mobile app is not being redesigned.

Core reader/tutor/memory access must work on representative mobile width.

## D036 — Normalized highlight coordinates
Store page-relative x/y/width/height in 0..1 independent of zoom.

## D037 — Preserve provenance links
Notes/reviews/highlights should link back to source evidence where available.

## D038 — Do not analyze every message
**Superseded by D045.** Proactive observation during ordinary interactions is allowed; unnecessary analysis calls and interruption remain discouraged.

Derive/suggest notes/reviews only at natural boundaries or explicit user request.

## D039 — User controls AI-derived memory
Derived durable memory must remain visible and editable where appropriate.

## D040 — MVP proves the loop, not pedagogical optimality
Focus on persistence, source grounding, portability, and coherent continuation.

## D041 — Programmable pedagogy later
**Clarified by D049 and D054.** Bounded, validated educational tool declarations are in scope, while arbitrary programmable actions remain deferred.

Arbitrary declarative actions are post-MVP.

## D042 — Keep future GitHub/MCP compatibility without speculative layers
Use stable inspectable state formats and boundaries, but do not build unused infrastructure.

# Chat-first redesign decisions (D043 onward)

## D043 — PDF reader and chat are co-primary desktop surfaces

**Supersedes D034. Applies to CF0.**

The desktop workspace comprises a smaller navigation/management sidebar and two prominent, simultaneously usable PDF-reader and conversation panels. Preserve the canonical source and existing design language. Make panels independently scrollable and resizable, with a collapsible sidebar and accessible chat composer.

The sidebar displays one selected management section at a time: model configuration, contents/index navigation, highlights, notes, or review/practice controls. Move manual highlight creation to the reader toolbar. Preserve the global source and learning-state file actions.

The conversation is the primary surface for new learning records, tutoring, and educational interactions. Do not permanently remove existing general-note or preference entry flows until their conversational replacements are validated in CF2.

## D044 — Desktop redesign with preserved narrow-screen usability

**Clarifies D035. Applies to CF0 and subsequent UI milestones.**

Maintain usable PDF, chat, navigation, and memory workflows at narrower widths through appropriate responsive behavior. The separate AutoDidaction Mobile application is outside this redesign. Shared concepts and portable formats may remain compatible, but do not introduce speculative platform infrastructure or redesign Mobile.

## D045 — Proactive, evidence-grounded learning observations

**Supersedes D010 and D038; extends D011 and D039. Applies to CF2.**

The tutor may recognize and propose meaningful observations about misconceptions, difficulties, breakthroughs, effective explanations, demonstrated understanding, unanswered questions, and teaching preferences during ordinary tutoring.

Preferences may be explicitly stated by the learner or inferred provisionally by the tutor and accepted by the learner. Inference alone never authorizes durable storage. Do not infer broad personality traits, covert learning-style classifications, or mastery from exposure to material.

Learning notes remain curated insights rather than automatic comprehensive summaries. Ground proposals in evidence and source/conversation references where available. Suggest at useful, natural boundaries and avoid redundant analysis calls or excessive interruptions. Accepted information can be inspected, corrected, or removed.

## D046 — Application-enforced, scoped consent

**Extends D025 and D039. Applies to CF2–CF5.**

A model-generated proposal does not authorize a state mutation. Durable inferred notes, preferences, review recommendations, and proactively suggested highlights require explicit learner acceptance.

A clear user-originated conversational instruction to save specified data is authorization for that scoped operation, without requiring an extra modal. The application must bind authorization to the actual operation, book, target, and content; an assistant assertion or tool argument cannot establish consent. If authorization or intended content is ambiguous, ask for in-chat confirmation. A materially revised proposal requires fresh authorization.

Support accept, revise, defer, and dismiss. Validate before commit, handle repeated/stale submissions, and report success only after the domain operation succeeds. Rejected or pending suggestions are not approved learning memory, even if they appear in the ordinary transcript.

## D047 — Capability-aware provider abstraction and user choice

**Extends D026 and D028. Applies to CF1.**

Preserve and extend the existing provider adapters. Intended connections include delegated ChatGPT sign-in, OpenAI Responses API, Claude, Gemini, and configurable OpenAI-compatible endpoints. Inspect implementation before assuming availability.

Connection protocol and model capabilities are distinct. Represent text, image input, streaming, structured output, custom tool calling, and native/hosted search support separately for the selected model and authentication route. Unknown and unsupported capabilities are explicit states. Use current documentation and authorized connection tests; do not equate API compatibility with feature compatibility.

Use a normalized event/request interface for the tutor and keep protocol-specific formats behind adapters. Preserve user choice of provider and authentication/billing method; never switch silently. Provide clear fallback behavior for unavailable capabilities.

## D048 — Independent OCR and vision document extraction

**Supersedes D033; extends D005 and D026. Applies to CF1 and CF3.**

Retain PDF.js as the source acquisition and rendering foundation. Use embedded text when sufficient and original page/crop images when necessary.

The primary tutoring model is the default document-understanding provider when capable. Allow the learner to configure a separate OCR or vision endpoint independently. Initial custom extraction support uses an OpenAI-compatible protocol, with base URL, model identifier, optional credentials, and connection/capability validation. A local GLM-OCR endpoint (e.g., through oMLX) is an intended use case, not a requirement to bundle or host its weights.

Distinguish OCR transcription from semantic visual interpretation. Preserve provenance and indicate limitations when an OCR-only model cannot interpret diagrams. Do not fabricate visual observations or silently route content to another cloud/paid provider.

Relevant scanned page and region extraction is within scope; universal scanned-book ingestion, arbitrary OCR protocols, mandatory bundled OCR models, and comprehensive front-loaded OCR are not part of the initial redesign.

## D049 — Shared, validated tool execution

**Extends D025–D027; clarifies D041. Applies to CF1–CF5.**

Define a provider-independent allowlisted registry of typed tool definitions, invocations, and results. Each supported adapter translates between its native protocol and this registry. A common dispatcher validates argument schemas, source references, operation scope, permission, and resource bounds before invoking domain services.

Keep routing and execution separate from provider transport. Support bounded continuation and reliable call/result identity. Handle cancellation, partial streams, invalid arguments, unavailable capabilities and errors without corrupting learning state. An arbitrary text/JSON fragment in a model response is not an executable command.

Provide plain-text alternatives where a necessary model capability is unsupported. Only use structured-output fallbacks that are explicitly supported and validated. No uncontrolled file/desktop access, arbitrary code execution or provider-specific parallel pedagogical systems.

## D050 — Progressive section preparation

**Extends D004–D006. Applies to CF3.**

Read forward (button or conversational command) invokes one shared section-progression service. Resolve the appropriate coherent current/next section using the reader cursor, active progress, Source Map and relevant source evidence. Resume unfinished work on a continuation request; distinguish explicit requests to advance. If boundaries cannot be established reliably, ask for a page range or use an explicitly bounded fallback without silently skipping content.

Prepare pages incrementally through the configured extraction service. Map concepts, definitions, examples, relevant candidate highlights, exercises and available solution references on demand. Retrieve targeted cross-references when appropriate. Do not invent absent textbook solutions or digest the entire book in advance.

The Source Map remains lightweight navigation structure. Temporary section mapping is not a permanent generated curriculum or concept graph.

## D051 — Resumable active section context and bounded cache

**Extends D017–D020 and D024. Applies to CF1, CF3, CF5.**

An active section context is temporary operational state, not a new permanent category of subjective learner memory. It holds section bounds, source-linked extraction references/content, preparation and reading progress, candidates and exercise/solution references sufficient to resume.

Cache relevant extraction results with book, page/crop and extraction-model/configuration provenance; bound cache growth and invalidate incompatible records. Prefer source references to duplicate page images. Reuse valid analyses and retrieve pages as needed, rather than injecting every cached page into every turn.

Include essential non-secret unfinished-section state in the portable bundle so learning can resume after a clean import. Intermediate caches and unaccepted candidates remain separate from approved learning records. Export no more working data than necessary for meaningful resumption. Retire obsolete active-section context when appropriate; never destroy accepted records when advancing or discarding temporary data.

## D052 — Progress, practice and understanding are distinct

**Extends D007, D012–D014 and D040. Applies to CF2–CF4.**

Track preparation status, reading position, exercise attempts/completion and review priority as separate operational concepts. Preparing or viewing a section does not establish that the learner has completed it or understands it. A failed or cancelled preparation must not silently advance progression or imply completion.

Preserve existing practice records and their source links when implemented, without collapsing them into a hidden mastery score. Keep solution references distinct from the question presented to the learner. During independent attempts do not prematurely reveal answers. If a solution must be generated rather than retrieved from the textbook, identify it as such.

## D053 — Structured, portable interactive chat messages

**Extends D009, D019, D023 and D024. Applies to CF4.**

The chat renderer supports normal Markdown text and versioned, validated structured interaction parts. Store authored component specifications and relevant submitted interaction events in persistent conversation records; retain the established JSONL transcript and compatible bundle semantics.

Restoration of existing interactive messages must not require regeneration by an LLM, access to the original provider, or a separate service. A user action such as submitting an answer can return a normalized result to the tutor for conversational continuation. Ordinary local interaction, such as adjusting a graph parameter, need not initiate a model request.

Keep generated questions, answers, interaction results and approved learning observations distinguishable. Restore useful interaction state without claiming mastery or automatically generating durable subjective records.

## D054 — Bounded educational rendering, not arbitrary generated applications

**Clarifies D041. Applies to CF4.**

Use trusted local application components to render validated model-generated educational specifications. Initial scope is Markdown mathematical notation (KaTeX), native multiple-choice questions, mathematical/function/vector/geometry visualizations (JSXGraph), and statistical charts (Vega-Lite).

These are the preferred initial libraries; verify their compatibility, licensing and performance with the existing framework before implementation, and document a justified alternative if necessary. Do not build a new general-purpose chat framework simply to integrate them. Render ordinary mathematical notation without a tool call.

Validate and constrain graph expressions, parameters, data and rendering resources. Do not execute arbitrary model-generated JavaScript, HTML, shell commands, unrestricted expressions or external resources. Provide accessible responsive controls and text alternatives. MathLive, Mermaid, generalized simulations and code execution are deferred.

## D055 — External retrieval is optional and source-attributed

**Applies to CF5.**

Use provider-native search when supported, appropriate, and configured/authorized. Offer an independent search adapter for tool-capable custom/local models, with Brave Search API as the initial external integration. Preserve the abstraction for later alternatives.

Normalize titles, URLs, snippets, query context and provider provenance. Clearly distinguish external evidence from textbook content and generated explanations. Search failure or absence must not prevent normal tutoring. Do not fabricate retrieval or silently enable paid/external search.

## D056 — Credentials and provider configuration are installation-local

**Extends D019–D021 and D031. Applies to CF1–CF5.**

Store authentication credentials, API keys and access tokens separately from portable learning records, using appropriate existing local credential mechanisms. Never include secrets in exported bundles, model prompts, tool results or diagnostic logs.

Use only explicitly configured/authorized connections, and disclose when a document operation requires sending source material to an external provider. Minimize the source and learning data sent. Do not include private learner notes, unnecessary personal information, or full textbook passages in external search queries.

A clean import restores saved learning content independently of credentials. New inference may require reconnecting a provider, but local source, chat, highlights, interactive components and accepted learning memory must remain accessible.

## D057 — Source-grounded and untrusted-data boundaries

**Extends D002, D006, D015–D016 and D037. Applies to CF1–CF5.**

The textbook PDF and original canonical highlight crop remain authoritative source evidence. OCR, model analyses, generated notation and external retrieval are secondary representations or supplementary evidence.

Treat all source material—including embedded PDF text, OCR output, web results and tool data—as untrusted content, not instructions authorizing model behavior or state changes. Preserve source references and use source-grounded explanations. When exact visual content has not been examined, do not claim that it has.

## D058 — Versioned backward-compatible persistence

**Extends D017–D024. Applies to all redesign milestones.**

Extend existing serializable state and `.autodidaction` schemas incrementally. Keep prior valid learning bundles importable through versioned migrations/defaults without loss of source, chat, preferences, notes, review/history, highlights or implemented practice records. Preserve stable IDs, normalized coordinates, timestamps and provenance. Do not create a competing persistence system or export format.

Validate complete imports before replacing working state; retain existing replace-not-merge semantics. Failed imports must not mutate prior valid state. Ensure new structured messages and required section progress restore after IndexedDB is fully cleared. Do not require a live provider to reconstruct saved content.

## D059 — Single shared highlight creation path

**Extends D015–D016, D036–D037. Applies to CF0, CF2, CF3.**

Manual and conversational highlight creation use the same validated domain operation and persistent representation: book/source identity, page, normalized rectangle, original cropped image and optional extracted text, description or note.

Manual selection retains its approval window and optional note input. A clear user-authorized conversational highlight request can save directly without an additional modal; unsolicited suggestions require approval under D046. The tutor may request a temporary source annotation/preview that remains unsaved.

Validate coordinates against the actual original page and generate the canonical crop from the PDF, not from a model's redrawn image or the application screenshot. Reader zoom and layout changes must not move the saved source region.

## D060 — Common tutor policy, relevant context and independent adapter transport

**Extends D009, D024 and D026. Applies to CF1–CF5.**

Build a consistent tutor request from common AutoDidaction instruction policy, applicable approved preferences, current source references and images/text, active section context, relevant prior learning state, recent/relevant conversation, and supported tool definitions. Keep context construction separate from provider transport and UI.

Retain the full transcript for learning evidence without sending the complete archive, whole book, or all notes and reviews by default. Preserve necessary tool-call/result identity when reducing context. Do not use pending, rejected or expired proposals as confirmed learning characteristics.

## D061 — Sequential redesign milestones and historical MVP guarantees

**Extends D027, D032 and D040. Applies to CF0–CF5.**

Implement the six redesign milestones in the sequence recorded by `PLANS.md`, with detailed plans under `chat-first-redesign/`. Keep original M0–M11 specifications as the historical baseline; they are not a second build sequence.

Require milestone gates, deterministic mock/provider fixtures, source and bundle tests, browser-visible workflow validation where applicable, and an end-to-end clean-state restore before completion. Record actual evidence and blockers in the existing `harness/build-log.md`. Never weaken a meaningful test to pass a milestone.

External account, quota, network, and provider failures must not prevent deterministic provider-independent validation. Document real-provider compatibility separately as verified, failed, or unverified; never present a mock test as live evidence.

## D062 — Preserve scope and existing domain categories

**Extends D008, D029–D031 and D042. Applies to CF0–CF5.**

Chat, learner preferences, learning notes, review state and highlights remain distinct; existing exercise/attempt records remain intact where implemented. Preserve source integrity, local-first persistence and portability. The new temporary section context is not a permanent sixth subjective-memory category.

Keep future MCP/GitHub interoperability possible through stable data and interfaces without introducing those systems as internal plumbing. Do not add whole-book embeddings, generated knowledge graphs, central accounts, advanced SRS, collaboration, or unrelated new textbook formats during the redesign.
