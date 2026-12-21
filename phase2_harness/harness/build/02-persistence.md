# M2 — Persistence

## Purpose
Implement automatic local working persistence through IndexedDB behind repository/service boundaries.

## Stores
Use explicit DB name/version and stores for:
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

## Rules
- feature modules use repositories, not raw IndexedDB;
- stable UUIDs;
- ISO-8601 UTC timestamps;
- plain serializable objects only;
- Blob/binary support required;
- multi-book records cannot collide;
- startup hydration centralized;
- provide `clearAllWorkingState()` for tests;
- use transactions for logically related writes;
- debounce only where appropriate.

## Reader state
Persist current page, zoom, last-opened time, and active-book association.

## Book identity
Use a stable book ID/fingerprint independent of local path.

## Refresh behavior
After refresh restore all working metadata. If the browser requires reselecting a local PDF because file permission cannot persist, document that limitation honestly; the bundle milestone will provide full restore.

## Tests
Prove repository CRUD, binary Blob round trip, hydration, refresh restoration, clear-all, transaction behavior, and multi-book isolation.

## Acceptance
All automated checks and browser refresh behavior pass and are recorded in the build log.
