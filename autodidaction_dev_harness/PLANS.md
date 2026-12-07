# AutoDidaction MVP Build Plan

## Architecture

Primary modules:

```text
reader/
source/
tutor/
learning/
bundle/
persistence/
ui/
```

Suggested directional dependencies:

```text
UI
↓
domain services
↓
repositories / provider interfaces
↓
IndexedDB, PDF.js, ZIP, external provider
```

Avoid direct IndexedDB mutations from UI and direct persistence mutations from tutor providers.

## Shared domain types

Define and validate stable serializable types for:

- `BookMetadata`
- `SourceMap`
- `TOCNode`
- `IndexEntry`
- `ReaderState`
- `PageContext`
- `ChatMessage`
- `LearnerPreference`
- `LearningNote`
- `ReviewItem`
- `Highlight`
- `TutorRequest`
- `TutorResponse`
- `TutorStateProposal`
- `Manifest`
- `BundleState`

Use stable UUIDs and UTC ISO-8601 timestamps.

## Persistence model

IndexedDB stores live working state. Repositories isolate feature modules from raw IndexedDB.

Suggested stores:

- books
- readerState
- sourceMaps
- chatMessages
- preferences
- learningNotes
- reviews
- highlights
- highlightAssets
- metadata

## Portable bundle

Canonical structure:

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

Import must validate before mutation. MVP import replaces active local learning state; no merging.

## Source model

Use PDF.js for clean digital PDFs. Source stays canonical. Build a lightweight Source Map from, in order:

1. embedded outline;
2. prepared Source Map JSON;
3. book-specific parser;
4. manual fixture fallback.

No universal index parser is required.

Interpret page content just in time: text first when sufficient, page image/crop when equations/diagrams/tables/layout matter.

## Tutor

Provider interface:

```ts
interface TutorProvider {
  respond(request: TutorRequest): Promise<TutorResponse>;
}
```

Implement deterministic `MockTutorProvider` and live `OpenAITutorProvider` behind the same interface.

Tutor context builder is separate from provider invocation and includes only relevant source and learning memory.

Structured proposals are separate from user-facing tutor text and cannot directly mutate state.

## Learning memory

Maintain five separate categories: chat, preferences, notes, reviews, highlights. Preserve provenance links among pages, chat messages, highlights, notes, and review items.

## Milestones

```text
M0 Foundation
→ M1 Reader
→ M2 Persistence
→ M3 Bundle
→ M4 Source Map
→ M5 Tutor
→ M6 Chat
→ M7 Preferences
→ M8 Highlights
→ M9 Learning Notes
→ M10 Review
→ M11 End-to-End
```

Each milestone has an acceptance gate in `harness/build/`.

## Testing layers

- unit tests for pure domain logic;
- integration tests for repositories/bundles/context building;
- browser tests for visible workflows;
- deterministic fixture PDF/Source Map/highlight regions/mock provider.

Never rely only on the real-world textbook for automated tests.

## Error handling

Provider failure must preserve learning state. Failed bundle import must leave existing working state unchanged. Invalid PDF/source-map/structured proposals should fail clearly.

## Schema/versioning

Version persisted/bundle schemas. Keep a migration boundary even if the MVP initially supports only one version.

## Final review

After M11, review architecture, persistence, bundle integrity, privacy, UI, and test coverage; fix findings; rerun the complete validation suite.

## Completion rule

Complete only when all milestones pass, tests/typecheck/lint/build pass, M11 restores from a clean state, and post-build review findings are resolved.
