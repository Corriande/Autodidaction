# AutoDidaction Build Log

This file records implementation progress and verification evidence. Use it as an operational record, not a product specification.

For each milestone record what was implemented/tested, browser validation, failures/fixes, artifacts, decisions/discoveries, blockers, and completion evidence. Do not mark a milestone complete without evidence.

## Project status

```text
Current milestone: M11 — End-to-End (complete)
Overall status: M0–M11 PASS; all final implementation reviews resolved
Final MVP status: PASS
```

## Environment

```text
Runtime: Node.js 23.11.0 (README recommends supported Node 22/24 LTS)
Package manager: npm 10.9.2; committed package-lock.json
Framework: React 19.3.1 / Vite 6.4.6
TypeScript version: 5.9.3
PDF.js version: 6.5.438 (same-origin worker)
Test runner: Vitest 4.1.12
Browser/E2E tool: Playwright 1.65.2, installed Chrome channel
Schema validator: Zod 4.6.7
IndexedDB library/adapter: idb 8.0.4; fake-indexeddb 6.2.9 in unit tests, real browser IndexedDB in E2E
ZIP library: fflate 0.8.3
Primary browser: Google Chrome 158.0.8127.108
Secondary/mobile browser or viewport: Chrome 390 x 844 responsive viewport and CDP touch-input checks; no physical-device/Safari claim
Operating system: macOS 15.6.1 (24G90)
```

## Milestone records

M0–M11 all pass. The execution records below retain each milestone's implementation, failures/fixes and evidence; final acceptance results follow the M11 and review records.

## Cross-milestone architectural changes

No settled architecture was replaced. Narrow fixture metadata and rectangle corrections were based on actual PDF generation, rendering and measurement, documented in the fixture records. Provider capability research is documented in `harness/context/provider-auth.md`.

## Deferred post-MVP work

MCP, GitHub sync, programmable pedagogy, advanced scheduling, embeddings/graphs, centralized accounts, EPUB and OCR-heavy scanned-PDF support remain outside this MVP.

## M0 — Foundation execution (2026-12-05)
Status: PASS
- Created root React/TypeScript/Vite application with responsive reader/tutor shell, domain schemas, isolated IndexedDB foundation, ZIP library and deterministic mock scaffold.
- 10 unit tests passed: schema validity/rejection, mock determinism, real fake-indexeddb connection recreation, ZIP round trip. Typecheck, lint, production build passed.
- Playwright ran installed Chrome at 1440px and 390px: both shell/overflow smoke tests passed.
- npm registry required authorized network access. Browser test server required authorized local socket access. npm 10 peer resolver crashed upgrading Vitest; --legacy-peer-deps completed install. Patched PDF.js 6.2+, Zod 4.6+, Vitest 4.1.12; audit reports zero vulnerabilities. Host Node 23 works but supported Node 22/24 recommended.
- Fixture finalization ongoing before M1 acceptance; no fixture-based acceptance asserted yet. No architectural change.

## M1 — Reader execution (2026-12-05)
Status: PASS
- Implemented `PdfReader` with same-origin PDF.js worker, stable SHA-256/UUID book identity, retained original PDF bytes, bounded 1-based page access, cached lazy text extraction, page image/Blob rendering, selected text, and loading-task teardown. UI supports local PDF opening, direct/previous/next navigation, zoom, selectable text layer, and responsive page fitting.
- Pure coordinate helpers convert screen/page/normalized rectangles, clip out-of-page regions, and reject negligible selections. Reader state remains plain data, separate from PDF.js objects.
- Canonical fixture finalized: 10 pages, 12,273 bytes, SHA-256 `6be03727424acc012dbdba65f977d7845dfa55123bf8b9bd51fd4967a7099cfa`. All pages visually inspected and text verified with PDF.js. Page 4 candidate crop omitted the first definition line; Page 6 candidate was 15 points too low. Corrected measurements from actual PDF content and recorded rationale in fixture README; no architecture changes. Fixture validation passes without warnings and verifies text/crop coverage at scales 1 and 2.
- Automated validation: 16 unit tests, typecheck, lint, production build, and fixture validation passed. Lazy-access test spies actual document page access and verifies only the requested page is read, with subsequent extraction cached.
- Browser validation: `npm run test:e2e -- e2e/reader.spec.ts` passed 2/2 in installed Chrome (desktop and 390×844 mobile). Tested page 1→6→7→6 navigation, disabled lower bound, zoom to 125%, actual text-layer selection, lazy page image/context creation, document switching, and invalid-PDF recovery retaining the valid document. No fatal browser errors. Mobile reader remains within viewport width.
- Visual inspection: `artifacts/m1-desktop.png` and `artifacts/m1-mobile.png` show legible PDF rendering, usable controls, primary reader layout, and no document-wide overflow. Desktop zoom intentionally scrolls within the reader pane.
- Failures/fixes: removed obsolete `isEvalSupported` PDF.js option; replaced an absolute ambient TypeScript browser-module declaration with typed dynamic browser import. Fixture scripts use `node --import tsx` because the tsx CLI IPC listener is sandbox-restricted.
- Known limitations: clean digital PDFs only, as scoped. Live persistence belongs to M2; no persistence claim at this gate. No external M1 blocker.

## M2 — Persistence execution (2026-12-05)
Status: PASS
- Added `WorkingRepository` over the ten explicit IndexedDB stores, preserving plain state plus original PDF and binary assets; atomic saves, clear-all, multi-book content identity, and centralized `Environment` hydration/mutation queue isolate UI from storage.
- Automatic restoration reconstructs the original PDF from saved bytes, not a remembered file path or browser permission handle. Page, zoom, last-opened time, and active-book association persist.
- Automated validation: root reports 24 unit/integration tests across six files passing (including the final synchronous transaction rollback regression), plus typecheck, lint, and production build. Tests cover actual connection recreation, byte/Blob restoration, failed writes/switches, queued updates, clear-all, and multi-book isolation.
- Browser validation: `npm run test:e2e -- e2e/reader.spec.ts e2e/persistence.spec.ts` passed 3/3 (9.2s). Verified all ten named stores initially empty, actual book/reader records after opening, page 6 and 125% zoom plus rendered source text restored after desktop and 390×844 mobile reload without reselecting PDF, then every store empty after clear and reload. No fatal browser errors.
- Reader regression now explicitly expects same-content reopening to resume its saved position rather than reset; different valid PDF starts at page 1, switching back restores page 6, and invalid PDF leaves the valid working document intact. This follows M2's stable identity requirement rather than weakening M1 validation.
- Visually inspected `artifacts/m2-restored-desktop.png`, `artifacts/m2-restored-mobile.png`, and `artifacts/m2-cleared.png`; controls and reader remain usable, with zoom overflow contained inside the reader pane.
- Fixes/discoveries: TextLayer now imports the same PDF.js build as the reader to avoid duplicate runtimes. No architecture change or external blocker. Portable restoration is deferred to M3 and is not claimed by this milestone.

## M3 — Portable bundle execution (2026-12-06)
Status: PASS
- Added ZIP export/import in `src/bundle/bundle.ts` with canonical manifest/section pointers, full original PDF bytes, Source Map, JSONL chat, reviews/preferences/notes, highlight metadata and hashed binary assets, and reader/history metadata. Identical input yields deterministic ZIP bytes.
- Import validates archive/path/size/version/structured schemas, duplicates, source PDF identity/hash/size/page count, binary fingerprints/types, and cross-record provenance before `Environment.replace` may write IndexedDB. Export and import size constraints agree. UI exposes Save Learning State and Open Learning State on desktop/mobile.
- Automated validation after review fixes: 31 tests, typecheck, lint, production build all PASS (root verification). Integration tests use representative five-category state and a real binary crop, destroy IndexedDB before restoration, compare source/crop bytes and state, and reject malformed/duplicate/unresolved records without changing valid state.
- Browser gate rerun after the final fingerprint-ID/size fixes: `npm run test:e2e -- e2e/bundle.spec.ts` PASS 1/1 (8.1s). Actual browser download inspected for all nine canonical empty-asset ZIP entries, manifest/version/pointers, source bytes/hash, Source Map association, and empty learning collections.
- Cleared every one of ten IndexedDB stores, reloaded, and asserted no book or PDF remained. Supplying only the downloaded `.autodidaction` file reconstructed exact initial state and source bytes, page 6/125% zoom, and selectable source text. Navigation to page 7 followed by reload proved restored state remains writable.
- Three browser failure regressions passed: non-ZIP input, unsupported schema version, and corrupt embedded PDF each leave the entire persisted state unchanged. No fatal browser errors.
- Visually inspected `artifacts/m3-restored-desktop.png` and `artifacts/m3-restored-mobile.png`; export/import controls remain available and mobile viewport has no page-wide overflow. Actual 9,065-byte sample retained as `artifacts/m3-fixture.autodidaction`.
- No architecture changes or external blocker. Browser UI categories will be filled in later milestones; all-category portability is already covered by integration tests, while M11 remains the required final composed acceptance flow.

## M4 — Source Map execution (2026-12-06)
Status: PASS
- Added prepared-map identity/page/author validation, lexical exact/prefix/substring index lookup, nested most-specific sections, lightweight neighborhood, and embedded outline extraction (named and explicit destinations, without scanning pages).
- 36 tests, typecheck, lint, build passed. Source tests include real PDF outline data and IndexedDB/bundle restoration.
- Chrome Source Map workflow passed (6.5s): fixture load, nested page7, index navigation, invalid-map preservation, refresh, export→clear every store→import, restored map and mobile navigation. Visual evidence: artifacts/m4-source-desktop.png and m4-source-mobile.png.
- Fixed mobile contents/index navigation to scroll the reader back into view; browser asserts reader toolbar is visible after navigation. No architectural change or external blocker.

## M5 — Tutor execution (2026-12-06)
Status: PASS
- Added separate context builder, deterministic fixture-backed `MockTutorProvider`, provider runtime/interface, validated structured responses, and live `OpenAITutorProvider` through the local server. Context uses current page/text/selection, nearby source structure and lexical index matches, explicit preferences, bounded relevant notes/reviews, and reduced chat. Images are added for visual questions or explicit selection, never the full PDF.
- Root final verification: 54 tests, typecheck, lint, and production build PASS, including provider lifecycle/failure regressions and latest callback expiry handling.
- Browser verification: `npm run test:e2e -- e2e/tutor.spec.ts` PASS 2/2 (6.1s). Inspected actual runtime TutorRequests: page 6, extracted source and selected text, correct section and relevant index, bounded neighborhood, no full PDF/map/assets, default text-only request, and an explicit PNG page-image request. Canonical fixture response matches deterministic expected text.
- Mock provider failure retains the question and preserves complete durable working state; retry returns the expected follow-up response. Ordinary M5 tutor interactions do not create any learner-memory records. Chat persistence is intentionally M6.
- Visually inspected `artifacts/m5-tutor-desktop.png` and `artifacts/m5-tutor-mobile.png`: PDF stays primary with a scrollable desktop tutor panel, and the 390px mobile tutor opens a usable full-screen dialog with visible response/form/close control. No fatal browser errors or page-wide overflow.
- Live provider connection states, delegated ChatGPT authorization/local API-key path, model selection, callback validation, refresh/disconnect, and provider-response validation are implemented and covered by controlled tests. No real-account consent or live inference smoke was performed; deterministic acceptance uses the offline mock and does not depend on external authentication.
- Fixed browser fixture loading for Node's JSON import rules; adjusted screenshot capture for native mobile dialogs. Visual-image auto-detection remains active when the explicit image checkbox is unchecked. No architecture change or provider-independent blocker.

## M6 — Chat execution (2026-12-06)
Status: PASS
- Added append-oriented ChatRepository and serialized ChatService. User messages persist before inference; assistant messages retain explicit reply references. Stable IDs, session/page references, UTC timestamps, full ordering, and pending unanswered messages survive refresh and portable restoration. Retry reuses the saved user identity and recognizes existing/legacy answers.
- Full validation after review fixes: 64 tests, typecheck, lint, production build PASS (root verification). Browser suite `e2e/chat.spec.ts` plus evolved `e2e/tutor.spec.ts` passed 4/4 (15.1s).
- Browser proves 12 messages remain in the full archive while the actual TutorRequest contains at most eight. Provider failure adds exactly one durable user message (13 total); refresh retains it; retry adds one assistant (14) with no duplicate user. Exact IDs/order/content and reply references are retained.
- Exported chat JSONL equals the full 14-message archive. Malformed JSONL and duplicate-ID bundles each leave existing state unchanged. Cleared all ten stores, imported only the bundle, restored all 14 messages, continued to 16, and refreshed again with exact transcript equality. Ordinary conversation creates no preferences/notes/reviews/highlights.
- Literal HTML in a user message renders as text without injected DOM or script execution. Mobile conversation survives refresh and continues in the tutor dialog. Visually inspected `artifacts/m6-chat-desktop.png` and `artifacts/m6-chat-mobile.png`; no fatal browser errors.
- M5 failure assertions deliberately evolved with M6: failure now preserves the newly authored chat message and supports an explicit Retry answer action, while source/reader/preferences/notes/reviews/highlights/history remain unchanged. No assertion was weakened to hide a failure.
- Cross-milestone review fixes: saved provider-registration selection is available in connection UI; account-generation checks prevent stale credential refresh from undoing account switches; highlight assets must actually decode before export/import, rejecting header-only malformed images. Root added targeted regressions, including two refresh-race tests and native crop decode validation. A browser corrupted-crop-with-updated-hash test will accompany real highlight creation in M8.
- No architectural change or provider-independent blocker. Live real-account authorization/inference remains separately untested; deterministic chat uses the mock.

## M7 — Preferences execution (2026-12-06)
Status: PASS
- Added explicit PreferenceRepository create/list/update/delete and Preferences UI with bounded natural-language text, empty/duplicate rejection, stable IDs/creation timestamps, and visible user-authored instructions. No inferred learner profile fields are stored.
- Root full validation: 69 tests, typecheck, lint, production build PASS. Browser `e2e/preferences.spec.ts` passed 2/2 (10.4s).
- Desktop browser created the canonical geometric preference, rejected an exact duplicate, disabled blank creation, rejected blank editing without mutation, edited while preserving identity/createdAt, and verified the next actual TutorRequest contained the edited text. Ordinary chat before creation produced no preference records.
- Restored the canonical preference through refresh and ZIP export; inspected `learning/preferences.json`; cleared all ten stores and imported only the bundle. Exact IDs/text/timestamps restored and the next TutorRequest included the restored preference, producing the deterministic geometric explanation. Deletion removed the preference from subsequent requests and remained deleted after refresh.
- Mobile browser used keyboard focus/Tab/Enter to create and edit a preference, verified explicit tutor-context injection, and deleted it. Visually inspected `artifacts/m7-preferences-desktop.png` and `artifacts/m7-preferences-mobile.png`; no fatal browser errors, overflow, or material usability issue.
- No architectural changes or external blocker. Preference authoring remains separate from chat and all other learning memory.

## M8 — Highlights execution (2026-12-06)
Status: PASS
- Added explicit rectangular highlight mode with mouse/touch pointer capture, normalized top-left page coordinates, clipped/rejected invalid gestures, zoom-independent overlays, PDF.js crop rendering at scale 2, intersecting text extraction, and transactional metadata/binary creation and deletion. Original PNG bytes remain canonical; learner notes and explicitly requested AI descriptions are separate editable/derived representations.
- Root full validation: 75 tests, typecheck, lint, production build PASS. Browser `e2e/highlights.spec.ts` passed 2/2 (17.2s).
- Drew the validated Page 6 equation region with real mouse input, verified original PNG header/decoded preview dimensions, saved the canonical learner note, and compared rendered overlay bounds against normalized geometry at 125% zoom and after refresh. The original crop remains legible and includes the complete boxed condition.
- Explicit Ask tutor about highlight sends exactly the selected page/crop/note; decoded request-image bytes equal the original persisted PNG. Optional description failure leaves all state and crop bytes unchanged; successful AI-derived description never alters geometry or binary source.
- Exported archive contains exact original asset bytes and matching SHA-256. A truncated PNG with correctly recomputed manifest byteSize/SHA is rejected by image decoding before mutation. Cleared all ten stores and reloaded, then imported only the bundle: complete metadata, zoom/position, note/description, overlay, and original crop bytes restore exactly.
- Created Page 4 text-region crop and verified all expected definition fragments. Deletion removes crop assets and metadata transactionally; deleting the chat-referenced Page 6 highlight also removes dangling chat references. Refresh confirms no orphan metadata/assets/overlays.
- Mobile test dispatched real Chrome touch events and observed pointerType `touch`, created a real crop, saved a note, asked the tutor through the mobile dialog, resized 390→430px, and refreshed. Overlay alignment and original bytes remain stable; no document-wide overflow or fatal errors.
- Visually inspected `artifacts/m8-highlight-desktop.png` and `artifacts/m8-highlight-mobile.png`; source equation, preview, note, and controls are usable. Actual exported sample and unmodified crop retained as `artifacts/m8-highlight.autodidaction` and `artifacts/m8-original-crop.png`.
- Coordinates are page-relative x/y/width/height in 0..1; crop is PNG at 2× PDF points. The validated visual region is approximately x=.24183,y=.165404,width=.51634,height=.161616. No architectural change or external blocker.

## M9 — Learning Notes execution (2026-12-06)
Status: PASS
- Added LearningNotesRepository with validated manual creation, proposal-to-draft conversion without writes, stable-ID updates/deletion, source/chat/highlight reference validation, and cleanup of review references. NotesPanel supports editable AI drafts, manual fallback, deliberate save/cancel, editing/deletion, provenance navigation, and explicit Discuss note context.
- Root final validation: 85 tests, typecheck, lint, build PASS, including selected-note source retrieval and stale-note regression. Notes browser passed 2/2 (16.2s); highlight regression passed 2/2 (17.2s).
- Canonical browser flow drew a Page 6 highlight, held two chat turns with zero automatic notes, requested an AI draft, and verified notes remained empty until explicit acceptance. Edited the second sentence before saving; exact user-authored body became canonical with page 6, four or more existing chat IDs, and the selected highlight ID as provenance.
- Verified source-page navigation, highlight inspection, and targeted conversation navigation (`data-focused=true`), plus actual TutorRequest inclusion through Discuss note. Provider drafting failure preserved existing notes; manual creation/edit/delete still worked. Cancelled draft did not persist. Stable IDs/createdAt were retained on edits.
- Refresh restored exact note/provenance. Inspected `learning/notes.json`, cleared all ten stores, and imported only the bundle; exact edited body/IDs/timestamps/references restored. Discuss note used restored context; another edit and refresh proved imported notes remain writable with provenance intact.
- Mobile manual note creation/edit/source navigation/delete passed without invoking a provider. Visually inspected `artifacts/m9-notes-desktop.png` and `artifacts/m9-notes-mobile.png`; no fatal browser errors or viewport overflow.
- M8 usability fix verified with real mouse dragging across source text inside a saved Page 4 highlight: text selection succeeds and asset bytes remain unchanged. Highlight overlays no longer intercept text; a separate inspect handle retains selection access. All prior crop/touch/zoom/restoration checks still pass.
- Notes remain deliberate durable insights, separate from chat, preferences, highlights, and reviews. No architecture change or external blocker.

## M10 — Review execution (2026-12-06)
Status: PASS
- Added validated manual/proposed review creation, editable priorities/reasons, deterministic UTC scheduling, due-count display, practice sessions with original page/crop/note/chat evidence, explicit reassessment acceptance, history/count/last-reviewed dates, editing, deletion, and unscheduled reference items. DEV-only clock injection persists across reload without entering exported learner state.
- Root final validation: 94 tests, typecheck, lint, build, and fixture validation PASS, including queued cross-book send safety. Browser `e2e/review.spec.ts` passed 2/2 (14.9s).
- Fixed clock January 15 at 12:00 UTC: deterministic proposal priority 0.82 stayed a draft until accepted, then scheduled January 16 with count zero and no history. Page 6, original crop, edited note, and prior chat IDs were linked. Refresh retained exact state.
- Inspected exported review JSON; cleared all ten stores and reloaded to an empty environment; imported only the bundle. Exact complete state and crop bytes restored. Advancing to January 16 made the review due, and the actual practice request retrieved the original PDF text, byte-identical crop, canonical note, and referenced chat. Evidence was displayed in the review session.
- Reassessment remained a proposal until acceptance; 0.82→0.45 produced count one, lastReviewedAt January 16, a single preserved history event, and nextReviewAt January 23 (+7 days). Reload retained exact review data. Manual create/edit/delete and transitions between priority 0.1 unscheduled and 0.9 scheduled also passed with stable IDs.
- Mobile author→due→practice→reassess completed at 390px without page-wide overflow. Visually inspected `artifacts/m10-review-evidence.png`, `artifacts/m10-review-desktop.png`, and `artifacts/m10-review-mobile.png`; source/crop and scheduling/history are legible. No fatal browser errors.
- No architectural change or external blocker. The complete composed canonical workflow remains M11; live account consent/inference is separately untested.

## M11 — Canonical workflow evidence (2026-12-06)
Status: PASS — canonical proof, final reviews and complete validation suite passed
- Added `e2e/canonical.spec.ts`, one composed clean-state scenario following the authoritative 28-step harness flow. Targeted Chrome execution PASS 1/1 (18.5s); typecheck and lint PASS. Initial test-only corrections added an explicit wait for PDF loading and aligned note provenance property names with the domain schema; no application changes were required.
- Explicitly cleared all ten IndexedDB stores before launch and verified empty state, no PDF/assets, and no fatal errors. Opened the 10-page basic-book fixture, checked source SHA-256, loaded the prepared Source Map, verified TOC/index and canonical Page 6, and exercised two persisted source-grounded chat turns.
- Created the explicit geometric preference and inspected its next actual request. Drew the measured Page 6 rectangle with real mouse input; verified normalized overlay at 125% and original PNG bytes; saved the canonical highlight note and verified the exact crop/page/note in the request. Accepted an edited learning-note draft only after confirming no automatic note write, with page/chat/highlight provenance.
- Accepted canonical review priority 0.82 at fixed January 15 12:00 UTC, next due January 16. Complete pre-export state held 12 chat messages, preference, highlight+crop+note, edited learning note, and review with linked evidence. Refresh retained the entire snapshot exactly.
- Exported `artifacts/m11-complete.autodidaction`: 10 canonical entries (nine standard files plus one PNG asset), manifest 0.1.0, exact source bytes/hash, Source Map, every learning collection, original asset bytes/size/hash. Destroyed all ten stores, reloaded to verified empty state, and supplied only this file. Entire state, source PDF and asset bytes restored exactly, including page 6/125%, chat IDs/order/content, preference, overlay/note, note provenance, review schedule/history, and Source Map lookup.
- “Continue where we left off.” succeeded only with the restored context validated by the mock. Actual request included restored preference/note/review and bounded recent chat. Original 12 messages remained identical and continued to 14.
- Advanced the clock to January 16, made the review due, and inspected actual retrieved source text, byte-identical crop, edited note, and exact referenced chat IDs. Reassessment remained a draft until explicit acceptance; 0.82→0.45 produced count 1, last-reviewed January 16, one history event, and January 23 next-review (+7d). Exported `artifacts/m11-evolved.autodidaction` with 18 messages and the evolved review.
- Reduced 390px mobile smoke reused the restored environment: refreshed schedule/crop, continued conversation in the tutor dialog, returned to Page 6 through note provenance, and verified no document-wide overflow. Invalid-schema bundle preserved every category and both binary sources; provider failure persisted one unanswered user without changing memory, then retry added only its assistant response (22 final messages).
- Visually inspected destroyed/restored desktop, reviewed card, mobile continuation/source-return, and original crop screenshots in `artifacts/m11-*`. `artifacts/m11-proof.json` records hashes, IDs, schedule/history, store destruction, zero fatal browser errors and zero external HTTP requests. Live real-account authorization/inference was not performed and is not part of deterministic acceptance.

## Final implementation reviews (2026-12-06)

- **Architecture boundaries — PASS.** Reviewed source/reader, context/provider, services/repositories, UI and plain-data schemas. Source stays canonical, the five learning-memory categories remain separate, and providers can return validated proposals but cannot mutate persistent state. No excluded account, collaboration, embedding, graph, OCR, MCP or GitHub-sync subsystem was introduced.
- **Persistence and bundle integrity/privacy — PASS after fix.** Found that export could capture the previous UI snapshot while an already-submitted edit was still persisting. Added `Environment.snapshotForExport()` as a queue barrier and wired export to its isolated committed snapshot. A delayed real IndexedDB write followed by export/import proves the latest preference survives and the returned snapshot cannot mutate live state. Independently reviewed fail-closed import, schema/reference/version checks, PDF/crop hashes and crop decoding, transaction rollback, original bytes/provenance, and credential exclusion/local protection. OAuth state/nonce/signature and account-generation refresh/disconnect protections remain covered by injected-transport tests.
- **UI/mobile usability — PASS after fixes.** Inspected desktop and 390px mobile screenshots and exercised mouse, touch, text selection, navigation, forms, provenance, restored continuation and review. Fixed duplicate sibling React keys in memory panels, kept Close tutor visible while a long mobile conversation scrolls, and added an explicit SVG favicon after a strict console check exposed a 404. Canonical E2E now asserts the close control stays in the viewport and no console errors occur.
- **Test coverage and failure handling — PASS after fixes.** Reviewed observable restoration, original crop preservation, request payload inspection, validated drafts, deterministic dates/history, failed imports/providers and post-import writes. Found manual review creation selected every note on the page although evidence is capped at 20; moved draft construction to `ReviewRepository.manualDraft()` with the matching bound. A 26-note regression proves a valid review can be saved and its evidence retrieved. A full browser run exposed a test reloading 35ms after requesting asynchronous clear; tests now await the visible empty state before reload and retain exact empty-store assertions. No required test or assertion was weakened or skipped.
- Targeted regression evidence: environment/review 11 tests, typecheck and changed-file lint passed; preferences browser 2/2 passed after the clear wait. The final complete fixture/unit/static/build/development-browser/production-browser run follows all fixes, with its output saved to `artifacts/final-validation.log`.

## Final acceptance results (2026-12-06)

Status: PASS — M0–M11 complete; no remaining material review findings.

- Final command: `CI=1 npm run check`, exit code 0. Full output: `artifacts/final-validation.log`.
- Fixture validation: PASS, all 10 pages and both crop scales verified, zero validation warnings/errors.
- Unit/integration: **96/96 tests in 15 files PASS**.
- Typecheck: PASS. ESLint: PASS. Production build: PASS.
- Development browser suite: **20/20 PASS** in installed Chrome, including the canonical M11 scenario after every final fix. Desktop, responsive mobile and actual touch drawing are covered.
- Built production application: **1/1 PASS**, exercising real PDF.js worker rendering, offline tutor, export, complete clear/reload, bundle-only restore, mobile fit, provider status and denial of private credentials paths.
- Canonical restoration: every persisted category compared exactly after all ten stores were emptied and reloaded; source and original crop bytes also matched exactly. Final proof has zero fatal errors, zero console errors and zero external HTTP requests.
- Bundle evidence: `artifacts/m11-complete.autodidaction` (28963 bytes), `artifacts/m11-evolved.autodidaction` (29606 bytes), manifest/schema 0.1.0. `artifacts/m11-proof.json` records the final regenerated IDs, hashes and review history.
- Continuation: 12 original messages restored unchanged, then 14 after continuation; subsequent review/mobile/failure-retry flows reached 22 persisted messages. Review priority 0.82 became due January 16 under the controlled test clock; accepted 0.45 reassessment produced count 1, one history event, and January 23 next review. Imported state remained writable.
- Four final reviews: architecture PASS; persistence/bundle integrity/privacy PASS; UI/mobile PASS; test coverage/failure handling PASS. Concrete findings and regression evidence are recorded above.
- Live provider: localhost OpenAI OAuth/API-key paths and injected transport/security regressions are implemented and pass. Actual account authorization and live inference were **not exercised** because this run did not have user account consent/credentials. Mock mode needs neither and completes the full MVP independently.
- External blockers: **none for M0–M11 completion**.
- Known non-blocking limits: clean digital PDFs only; browser storage quotas/clearing policies; 256 MiB compressed/512 MiB expanded bundle limits; deterministic basic review scheduling; live inference requires the local runtime and an eligible authenticated account. Mobile validation used Chrome emulation/touch input, not a physical device or Safari. Build retains upstream Zod annotation notices and PDF.js-related large-chunk warnings; these are not suppressed or test failures.

The demonstrated result is a persistent conversational textbook environment whose complete learning state can be restored from a learner-owned file without an account.
