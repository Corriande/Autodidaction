# Autodidaction Desktop × GlossaryGarden
## Progress and verification record

### Current checkpoint

2026-12-28 • global_topics_glossary_flashcard_features • Desktop bccbc51 • explorer b24e005. All five phases and 28 active milestones are complete. GG-M22 remains retired. See GG-M28-R01 and GG-D26–27. The reporting commit follows the explorer and has no product changes. Use `git log -1` and `git status --short --branch` to identify the checkout. The preceding branch repo_graph0 was pushed at a603391. The feature branch stays local.

**Decision** — recommend a controlled local Desktop pilot with backups. No deployment or wider rollout. The [release assessment](reports/release-readiness.md) lists limits of remote inference, real older profiles, storage pressure and physical input methods. [Validation](reports/validation-results.md) includes all five journeys. [Architecture audit](reports/architecture-audit.md) records GG-Q01–08. [Mobile transfer](reports/mobile-transfer.md) defines the offline round-trip checks before hosted work.

### Updating the record

Use the milestone tables as the authoritative status list. PLANS.md holds the completion criteria. DECISIONS.md holds the rationale for consequential changes. Keep this checkpoint and HANDOFF.md aligned at every session boundary. Put the next reproducible action and any unfinished working changes in the handoff.

1. Confirm the selected milestone’s direct prerequisites and preceding phase exit. Check current code against prior evidence. Read only the relevant phase instructions, decisions and evaluation material.
2. Change the row to Active when work starts. Assign a record ID such as GG-M00-R01. Link the row to its latest dated record below or to a precise section in a report.
3. Record each required check, outcome and remaining gap. Update the checkpoint before pausing, changing milestones or handing off. Preserve earlier records when a later run changes the result.
4. At phase exit, record the demonstration and applicable broader checks in the exit table. Carry unresolved risks forward explicitly. If a later change invalidates a result, reopen the affected rows and exits, identify dependent results to revisit and retain the original evidence.

| Status | Meaning |
| --- | --- |
| Pending | Work has not started. Check prerequisites before selecting it. |
| Active | Work has begun. The latest record identifies the next unfinished criterion. |
| Blocked | A named prerequisite prevents further work on this row. Record the attempted recovery and condition for resuming. Continue independent authorized work. |
| Verify | Work is ready for checks or some required verification remains outstanding. |
| Complete | All required outcomes are evidenced against an identified revision or documented working tree. |
| Reopened | A previous completion needs another check. Record the cause and affected scope. |

Count only Complete rows as finished. There are 28 active milestones. GG-M22 is retired under GG-D09 and excluded from dependencies and totals. Spoken flashcards remain out of scope.

## Milestone tracker

The dependency column lists direct prerequisites within the phase. A dash means no additional dependency within that phase. The question column identifies the first milestone relying on a design answer. Consult the current resolution in DECISIONS.md before relying on it.

### Phase 0 — Investigation and design

| Milestone | Outcome | Depends on | Design questions | Status | Latest evidence |
| --- | --- | --- | --- | --- | --- |
| GG-M00 | Repository audit and baseline | — | — | Complete | GG-M00-R01 below |
| GG-M01 | Learner and tutor affordances | M00 | — | Complete | GG-M01-R01 below |
| GG-M02 | Shared domain alternatives | M01 | — | Complete | GG-M02-R01 below |
| GG-M03 | Architecture and migration review package | M02 | — | Complete | GG-M03-R01 below |

### Phase 1 — Cross-source learning

| Milestone | Outcome | Depends on | Design questions | Status | Latest evidence |
| --- | --- | --- | --- | --- | --- |
| GG-M04 | Subject workspaces | — | GG-Q01, GG-Q04 | Complete | GG-M04-R01 below |
| GG-M05 | Source identity and locations | M04 | GG-Q02, GG-Q03 | Complete | GG-M05-R01 below |
| GG-M06 | Knowledge identities and occurrences | M05 | GG-Q06 | Complete | GG-M06-R01 below |
| GG-M07 | Observations, corrections and evidence | M06 | GG-Q05 | Complete | GG-M07-R01 below |
| GG-M08 | Curriculum and review targets | M07 | GG-Q07 | Complete | GG-M08-R01 below |
| GG-M09 | Migration and portable state | M08 | — | Complete | GG-M09-R01 below |
| GG-M10 | Cross-source tutor retrieval | M08, M09 | GG-Q08 | Complete | GG-M10-R01 below |

### Phase 2 — Language acquisition

| Milestone | Outcome | Depends on | Design questions | Status | Latest evidence |
| --- | --- | --- | --- | --- | --- |
| GG-M11 | Language knowledge records | — | — | Complete | GG-M11-R01 below |
| GG-M12 | Grammar and morphology registry | M11 | — | Complete | GG-M12-R01 below |
| GG-M13 | Article ingestion and text anchors | — | — | Complete | GG-M13-R01 below |
| GG-M14 | Linguistic analysis and caching | M12, M13 | — | Complete | GG-M14-R01 below |
| GG-M15 | Vocabulary comparison and preview | M14 | — | Complete | GG-M15-R01 below |
| GG-M16 | Reading assistance and saved sentences | M15 | — | Complete | GG-M16-R01 below |
| GG-M17 | Batch approval and vocabulary transfer | M15, M16 | — | Complete | GG-M17-R01 below |

### Phase 3 — Cards and practice

| Milestone | Outcome | Depends on | Design questions | Status | Latest evidence |
| --- | --- | --- | --- | --- | --- |
| GG-M18 | Card records and activity contracts | — | — | Complete | GG-M18-R01 below |
| GG-M19 | Card generation and management | M18 | — | Complete | GG-M19-R01 below |
| GG-M20 | Standard cards and matching | M18 | — | Complete | GG-M20-R01 below |
| GG-M21 | Typed recall | M18 | — | Complete | GG-M21-R01 below |
| GG-M23 | Practice evidence and scheduling | M19, M20, M21 | — | Complete | GG-M23-R01 below |

### Phase 4 — Integration and release assessment

| Milestone | Outcome | Depends on | Design questions | Status | Latest evidence |
| --- | --- | --- | --- | --- | --- |
| GG-M24 | Chat-first workflow integration | — | — | Complete | GG-M24-R01 below |
| GG-M25 | Provider behavior and inference cost | M24 | — | Complete | GG-M25-R01 below |
| GG-M26 | Resilience, migration and regression | M24 | — | Complete | GG-M26-R01 below |
| GG-M27 | Architecture explorer refresh | M25, M26 | — | Complete | GG-M27-R01 below |
| GG-M28 | Release assessment and Mobile handoff | M27 | — | Complete | GG-M28-R01 below |

## Phase exits

A phase demonstration can use the milestone evidence directly. Link to the exact run and identify any additional checks. Document any remaining external verification separately. Passing an exit does not authorize deployment.

| Phase | Demonstration | Status | Evidence and outstanding limits |
| --- | --- | --- | --- |
| 0 | Review the audit and migration proposal. Trace permitted reuse, exclusion and correction. Account for all eight open design questions. | Complete | See dated checks below |
| 1 | Compare Book B with and without access to the proof observation from Book A. Restore both sources and review links in a clean profile. | Complete | See dated checks below |
| 2 | Compare Article B with an empty bank and after approved study of Article A. Check ambiguity, declined entries, corrections and independent vocabulary transfer. | Complete | See dated checks below |
| 3 | Compare matching with hinted reverse typing. Verify distinct evidence, retry safety, preserved proof difficulty and local game operation. | Complete | See dated checks below |
| 4 | Reproduce all five GOALS.md acceptance scenarios on the candidate revision. Link the release recommendation, limitations, explorer revision and Mobile transfer report. | Complete | See dated checks below |

### M03 review checkpoint

Review delivered for a69dd37 in [architecture audit](reports/architecture-audit.md). GG-D12 through GG-D19 settle Q01 through Q08 by engineering discretion. The user authorized automatic transition through M03 and later boundaries on 2026-12-28. First action after review was subject membership and local storage in GG-M04.

### Verification rules

Use Passed, Failed, Blocked or Unverified for individual checks. Identify the environment and distinguish deterministic fixtures, browser interaction and live-provider results. A fixture pass cannot establish live compatibility. If an optional provider is unavailable, state what remains unverified and continue applicable checks. If a required acceptance case cannot run, keep the criterion open.

Use isolated data for migration tests. Record the starting bundle version, import or failure path, clean-profile restoration and relevant before/after comparison. For tutor behavior, record which synthetic evidence was included or excluded and the observable effect. Avoid storing keys, private passages, raw prompts or learner histories in this log.

GG-M28 can complete with a recommendation to hold release if the assessment itself meets its criteria. Preserve failed checks and unresolved risks in the release report. Record the actual release recommendation separately in the current checkpoint.

## Execution records

No runs recorded. Append a dated entry for each substantive checkpoint. Use a stable heading such as GG-M00-R01 and link it from the corresponding row. Keep large outputs in the relevant report.

### Record template

- **Record ID, date and status** — milestone, run number, date and resulting status
- **Baseline** — branch, revision, relevant working changes and environment
- **Scope** — criteria attempted, affected modules, applicable decision IDs and changes to persisted data
- **Evidence** — exact commands or reproduction steps, fixture, expected and observed outcomes, check status and report links
- **Failures and recovery** — baseline issues, new failures, attempted fixes and remaining external limits
- **Handoff** — guarantees established, unresolved criteria, next concrete action and any condition for resuming

### 2026-12-28 · GG-M00-R01, GG-M01-R01, GG-M02-R01, GG-M03-R01

a69dd37 plus checkpoint diff. [Audit](reports/architecture-audit.md), [turn trace](reports/baseline.md), [migration](reports/migration-plan.md). npm test 209 passed, build, lint, fixture and types passed. Seven targeted Chrome cases passed. No live service testing. Review accepted under explicit delegation.

### 2026-12-28 · GG-M04-R01, GG-M05-R01, GG-M06-R01, GG-M07-R01, GG-M08-R01, GG-M09-R01, GG-M10-R01

f0a7c48 plus checkpoint diff. [Phase 1 controls and commands](reports/validation-results.md). 232 tests, lint, typecheck, build and two-PDF isolated Chrome transfer passed. Witnesses cover A–E on bounded serialized requests, no external model runs. Use model, store, subjectRequest and SubjectSpace as integration paths.

### 2026-12-28 · GG-M11-R01, GG-M12-R01, GG-M13-R01, GG-M14-R01, GG-M15-R01, GG-M16-R01, GG-M17-R01

a441542 plus checkpoint diff. [Phase 2 checks and handoff](reports/validation-results.md). 264 Vitest and 4 integrated Chrome cases passed plus lint and production build. See GG-D20/21, reports/analysis-contract.md, preparation.ts checkSelection. External model accuracy unverified.

### 2026-12-28 · GG-M18-R01, GG-M19-R01, GG-M20-R01, GG-M21-R01, GG-M23-R01

6cca661 plus checkpoint diff. [Phase 3 results](reports/validation-results.md). 286 tests, lint, build and all 14 integrated Chrome tests passed. Final B4 test and pagination rerun with 9 generation and card tests, scoped lint and typecheck. Snapshot and skill contracts in model, cardRules, mixedSchema. See GG-D22/23. Live model quality and OS input method unverified.

### 2026-12-28 · GG-M24-R01

8e57528 plus checkpoint diff. [Acceptance index](reports/validation-results.md). Five journeys passed in Chrome with deterministic providers and isolated storage. Unverified external routes remain. Narrow layout and keyboard checked. M25/26 may proceed independently.

### 2026-12-28 · GG-M25-R01

635a694 plus checkpoint diff. [Inference ledger](reports/ai-budget.md), [resilience runs](reports/resilience.md). 305 tests, lint, types, fixture and build passed. Recovery tests passed after observing the IDB version transaction abort. Full development and production Chrome gate in progress. No live provider inferences.

### 2026-12-28 · GG-M26-R01

e1f6e31 plus checkpoint diff. [Recovery matrix](reports/resilience.md) and [final review](reports/validation-results.md). Full npm run check passed on e1f6e31. Four further fixes passed focused checks and a new complete gate is running before the release decision. Profile, live model and physical failure limits remain explicit.

### 2026-12-28 · GG-M27-R01

bccbc51 plus checkpoint diff. [Explorer](../interactive_repo_graph/README.md) pins Desktop bccbc51. [Snapshot and browser checks](reports/validation-results.md) passed for all five new paths. The current guide has 168 entities and 705 relations. Remote source links and hosted Pages remain unverified.

### 2026-12-28 · GG-M28-R01

b24e005 plus checkpoint diff. [Decision](reports/release-readiness.md), [five journeys and gate](reports/validation-results.md), [Desktop guide](reports/desktop-guide.md) and [Mobile transfer](reports/mobile-transfer.md). Desktop bccbc51, explorer b24e005. The full `npm run check` passed fixture validation, 306 Vitest tests across 44 files, type checking, lint, production build, all 65 development Chrome cases (4.6 minutes) and one production smoke test. Recommend a controlled local pilot. Live providers, physical IME and authentic old profiles remain unverified.
