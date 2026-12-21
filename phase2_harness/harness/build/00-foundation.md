# M0 — Foundation

## Purpose
Establish a buildable, testable application skeleton and the domain/schema boundaries required by later milestones.

## Required outcome
- TypeScript application scaffold.
- PDF.js dependency.
- IndexedDB abstraction/repository foundation.
- ZIP library.
- schema validation library.
- deterministic test runner and browser/E2E tooling.
- `MockTutorProvider` scaffolding.
- shared domain types and schema files.
- responsive reader/tutor shell.
- deterministic fixture directory wired into tests.

## Core types
Create serializable types for books, source maps, reader state/page context, chat, preferences, notes, reviews, highlights, tutor request/response/proposals, manifest, and bundle state.

Use UUIDs for IDs and ISO-8601 UTC timestamps.

## Schemas
Create validators for at least:
- manifest;
- source map;
- reviews;
- notes;
- highlights;
- preferences.

## Mock tutor
`MockTutorProvider` must return deterministic responses and structured proposals for tests.

## Fixture skeleton
Create `harness/fixtures/basic-book/` and reserve the deterministic PDF/Source Map/highlight regions.

## Tests
At minimum:
- application smoke test;
- mock provider test;
- valid/invalid schema test;
- minimal IndexedDB read/write test;
- in-memory ZIP containing `test.txt`;
- desktop and representative mobile browser smoke tests.

## Acceptance gate
Run project equivalents of:

```text
npm test
npm run typecheck
npm run lint
npm run build
```

All must pass. Record evidence in `harness/build-log.md` before M1.
