# WI-M35 · Desktop release assessment

**Recommend a controlled local Desktop pilot on macOS Chrome. Hold broader distribution.** The synthetic, offline and controlled-adapter checks below passed on this candidate. They support a local pilot with a backup of the original library. They cannot establish production service reliability, accuracy of live teaching, behavior on other filesystems or accessibility for every user. No implementation changes have been published.

## Launch and identity

From the project root with lockfile dependencies installed, run `npm run dev` and use [Desktop](http://127.0.0.1:5173/) or [the explorer](http://127.0.0.1:5173/interactive_repo_graph/). Both entry points and the Home module were checked on the existing loopback server. A new clone needs `npm ci` first. For the built app run `npm run build` then `npm run preview`. A static-only copy can use the standalone viewer and browser files. Provider APIs and operator-configured folder access require the local service. Use a fresh profile for trials. See [Desktop guide](desktop-guide.md) and [restore procedure](migration.md).

- 2026-12-29, Node 23.11.0, npm 10.9.2, Vite 6.4.6, Vitest 4.1.12, installed Chrome with isolated profiles. Synthetic basic-book ten-page input, 12,273 bytes, SHA-256 `6be03727424acc012dbdba65f977d7845dfa55123bf8b9bd51fd4967a7099cfa`. Legacy book 0.1.0, subject v1, working store v1, new detached subject v2, library v1. [Fixture provenance](migration.md).
- Pre-implementation `git push -u origin intellegent_experience` then `git switch -c intelligent_experience`. Both the former tracking ref and current HEAD were `3bbddc219c89eeea3937600b7216c947836b09ae`. Only the previously supplied initiative directory was untracked at the outset. The update remains local, unstaged, on the correctly spelled new branch. The dirty tree includes 75 modified tracked files plus new workspace, tests, server modules, harness evidence and viewer assets. No credential files or working libraries in the deliverable.
- `python3 intelligent_experience/reports/check-candidate.py` hashes relative paths and file contents in the documented order. Ledger `f9bb0da2863cb126cddf596d5d9088941e8a2ebd0bad313c6eea37872e2198f3`. With launch files, lockfile and configuration, `710fddaddd904055d6e6b5e5dd554508cbfeed0477f1f546c3c550c4205abc88`. The 90-file assembled dist digest is `9d4af994543b5d2446fa89f66e2693aa9115222b33a8938c80852af906515dd2`. The path and canary checks passed. They compare the viewer with the generated index and reject private path patterns, fixture markers, test clock, recognizable key strings, source archives and maps. The explicit viewer asset list excludes reports, traces, fixtures, inputs and old PDF. A bounded string scan cannot detect arbitrary secrets.

## Integrated gate

Full gate G8 ran the pieces below on the same final implementation. Commands ran from root. The development browser pass used the isolated port 5194 config from the working session. It points at the same e2e directory, uses installed Chrome, no HMR, a 50 second timeout and separate failure output. It runs in parallel with the other lane, independent of Vite preview. The standard single-worker project command for a fresh rerun is `npm run check`. G8 used two lanes with previous incomplete attempts documented below.

```sh
npm run fixture:validate && npm test && npm run typecheck && npm run lint && npm run build
node_modules/.bin/playwright test --config artifacts/wi-ui.config.ts --workers=2
npm run test:e2e:production -- --output artifacts/wi-final-prod
node interactive_repo_graph/tests/desktop.mjs
python3 intelligent_experience/reports/check-candidate.py
git diff --check
```

| Verification | Result |
| --- | --- |
| Input and domain tests | Fixture valid, all 10 text pages checked. **467/467** Vitest checks in 51 files. |
| Static and distribution | TypeScript, ESLint and Vite build passed. Build 4.10 s. Dependency annotation and chunk-size warnings remain. Diff whitespace clean. |
| Desktop development | **84/84** Chrome scenarios, 1.7 minutes. All prior AC flows, reader, lessons, OCR, local analysis, consent, tools, providers, practice and new workspace routes. |
| Built application | **5/5** Chrome scenarios, 7.1 seconds. Reader import and reconnect, Home, unclassified chat, protected proof, disconnected retry, corrections, onboarding and responsive layout. Separate built keyboard runner passed both sizes and all three matching timers. |
| Supplemental gates | 56/56 provider controls, 3/3 approval reruns, both explorer browser suites, index and failure probes, controlled trace, built handoff and fresh-profile comparison passed. Separate repetitions overlap. Do not sum these with the main suite. |

### Failure record

The [baseline](baseline.md) had 306 passing Vitest tests and three failed browser checks in eight selected cases. The affected scenarios passed in G8 with the current detached-source contract. Earlier gate IDs identify intermediate working states on the same base.

- G1–G3 used `npm run check`. G1 caught a mismatched skill in the shared-erasure fixture. G2 required an import attribute for JSON during Playwright discovery. G3 passed 432 tests and 78 of 79 Chrome scenarios. The sticky tutor obscured a narrow Source Map control. Fixed the layout and verified that scenario. The [source report](sources.md) records the separate export failure, provenance repair and retest.
- G4 used `npm run check`. Passed 466 tests and 83 development scenarios. Built smoke passed 4/5 because a newly added saved-problem assertion ran against an earlier bundle. Rebuilt the candidate. G5 detected a changed P22 contract, 466/467. Inspected the actual goals payload and repeated the [freeze and rollback](intelligence.md). G6 passed 467 tests and 83/84 development scenarios. Enter could arrive at the legacy subject name field before persistence was ready. Disable entry during loading.
- G7 ran the G8 commands with the two-worker development suite before production. Passed 467 tests, build and 82/84 development scenarios. The review check could read the editable reason before the commit. The tutor check could read the previous page’s ready flag. Wait for a rendered schedule article and the canonical passage in the text layer. Preserved all original behavior assertions. G8 passed all affected tests. See [journey repairs](journeys.md) for individual trials and [provider retests](prompts.md) for request-level failures.

## Outcome and milestone reconciliation

[Progress](../PROGRESS.md) records earlier revisions. The final check above covers the following rows on the candidate fingerprint. Each scoped restriction is intentional or explicitly unverified below.

| Goals | WI milestones | Reproduced evidence and recovery |
| --- | --- | --- |
| G01, G02, G03 | 00–04, 22–25, 33 | [Measured Home decision](prototype-review.md), [J01–05](journeys.md). Direct file, independent question, resumed work, four preparation entrances and a missing pinned material. |
| G04 | 05–09, 35 | [Source inventory](sources.md) and [R01–05, R10](migration.md). Preview, separate original recovery, cold transfer, conflicting history, lost acknowledgment and rollback. |
| G05, G06 | 10–14, 19 | [Branch trials](conversations.md) and [J04, J06](journeys.md). Independent prefix, shared deletion, archived eligibility, immediate correction and stale response suppression. |
| G07, G08 | 18, 24–25 | [Spanish and mathematics](journeys.md), [AC-01–05, LF-01–24 and RM-01–24](migration.md). Multiple occurrences, protected card sides, matching, typing, later intentional attempts and disconnected use. |
| G09, G10 | 15–21, 26 | [J08–09](journeys.md), [prompt controls](prompts.md). Edited goal, unchanged refresh, failure and selective retry, separate continuity preview, correction, scoped teaching override and rollback. |
| G11 | 02, 27, 34 | [I01–10 and AI-01–18](intelligence.md). P01–24 with shared registry controls and separate workflow evidence. Unknown token, allowance and reset values remain distinguishable from zero. |
| G12, G13 | 22–23, 28–33 | [Explorer and traces](explorer.md), [U01–06](journeys.md). 52 symbols, 24 modules, 102 typed connections. Equivalent keyboard controls and return to the task after inspecting a redacted trace. |
| G14 | 15–16, 34–35 | [Frozen research handoff](research-baseline/README.md). Six controlled tasks and reversible single-fragment comparison. Three fixed operations and 21 editable teaching fragments. No educational optimization performed. |

## Boundaries and follow-up

- All account, model, OCR, search and quota claims here are limited to controlled inputs or the documented local tests. Credentials, personal records and paid services were excluded. A later explicitly authorized pilot could check actual provider metadata and responses. No live teaching quality conclusion follows from these runs.
- Scripted Chrome tests, visual inspection and CSS zoom emulation provide the accessibility evidence. Native zoom, screen readers, physical IME, other browsers and voluntary learner observation remain unverified. Test those before broad distribution. Prototypes simulated unfinished subsystems. The most crowded Home can require scrolling or the persistent subject filter.
- Preserve the original archive and files. Recovery covers real legacy fixture input and simulated storage failures. It does not certify every historic installation, hard process failure or disk limit. Inactive generations can remain after interruption. Origin storage limits apply to the thread catalog. A typed copy in a personal field may escape bulk detection. Keep transfers private. Earlier connected generation drafts can require another preview after the P15 version change. Existing approved cards survive.
- A separate broad release decision should review these limits against the intended platforms and provider routes. Continue local regression checks using synthetic copies. No Mobile, spoken flashcards, publication, merge, deployment or post-update push.


An equivalent [saved runner configuration](browser.config.ts) resolves the temporary paths relative to the reports directory. For an isolated rerun use `node_modules/.bin/playwright test --config intelligent_experience/reports/browser.config.ts --workers=2`.
