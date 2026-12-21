# M3 — Portable Bundle

## Purpose
Implement `.autodidaction`, a ZIP-based learner-owned document that reconstructs the application after browser working state is destroyed.

## Canonical structure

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

## Manifest
Include format, schemaVersion, created/updated timestamps, source title/author/file/hash, and pointers to all sections.

## Integrity
- embed original PDF bytes in personal MVP bundle;
- compute SHA-256;
- preserve highlight binary assets exactly;
- keep chat as JSONL;
- allow empty collections.

## Import validation order
1. valid ZIP;
2. manifest exists;
3. manifest schema valid;
4. supported version;
5. referenced files exist;
6. structured files parse/validate;
7. source PDF valid;
8. source SHA matches;
9. binary assets/internal references resolve.

Validate before any local mutation. Failed import must leave current state unchanged.

## Import semantics
MVP import replaces active working learning state. No merge required.

## UI
Use learner-facing actions such as `Save Learning State` and `Open Learning State`.

## Tests
ZIP round trip, source byte equality, representative state containing every category and one binary highlight, clear IndexedDB then import/reconstruct, reader position restore, invalid-bundle state preservation, and browser export/import.

## Acceptance
Bundle alone reconstructs required state after `clearAllWorkingState()` and all validation passes.
