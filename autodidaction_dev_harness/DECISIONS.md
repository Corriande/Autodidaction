# AutoDidaction Architectural Decisions

This file records settled MVP decisions.

## D001 — PDF.js reader
Use PDF.js as the reader/rendering foundation.

## D002 — Textbook is canonical
The source remains the primary pedagogical authority.

## D003 — No generated knowledge graph
Do not build a whole-book generated dependency/concept graph for MVP.

## D004 — Lightweight Source Map
Use metadata, page count, TOC/section hierarchy, and index term→page mappings.

## D005 — Just-in-time source understanding
Interpret current/relevant pages when needed instead of pre-digesting the whole book.

## D006 — Preserve original source
Prefer original page/crop evidence over AI-normalized substitutes.

## D007 — No comprehensive hidden learner model
Do not collapse learning state into inferred learner traits.

## D008 — Five learning-memory categories
Chat, preferences, learning notes, review state, highlights remain distinct.

## D009 — Chat is rich evidence
Preserve full transcript; reduce only the model context window.

## D010 — Preferences are user-authored
No silent learning-style/personality inference.

## D011 — Notes are curated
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
Structured proposals must be validated and accepted by application logic.

## D026 — Provider abstraction
Tutor provider is an interface, not application architecture.

## D027 — Mock provider is first-class
Deterministic mock is required for tests and offline development.

## D028 — Delegated ChatGPT/OpenAI auth intended for live path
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
OCR-heavy arbitrary scans are out of scope.

## D034 — PDF visually primary
Tutor/memory surfaces support reading rather than replacing it.

## D035 — Mobile is first-class
Core reader/tutor/memory access must work on representative mobile width.

## D036 — Normalized highlight coordinates
Store page-relative x/y/width/height in 0..1 independent of zoom.

## D037 — Preserve provenance links
Notes/reviews/highlights should link back to source evidence where available.

## D038 — Do not analyze every message
Derive/suggest notes/reviews only at natural boundaries or explicit user request.

## D039 — User controls AI-derived memory
Derived durable memory must remain visible and editable where appropriate.

## D040 — MVP proves the loop, not pedagogical optimality
Focus on persistence, source grounding, portability, and coherent continuation.

## D041 — Programmable pedagogy later
Arbitrary declarative actions are post-MVP.

## D042 — Keep future GitHub/MCP compatibility without speculative layers
Use stable inspectable state formats and boundaries, but do not build unused infrastructure.
