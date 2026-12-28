# GG-M26 · Recovery and scale

On 2026-12-28 the candidate was 635a694 plus the M26 working changes. The [phase results](validation-results.md) track the broader gates. The focused run used Node 23.11.0 on arm64, Vitest 4.1.12, fake IndexedDB and isolated Chrome profiles. Locale was en-US in America/New_York. Scheduling uses UTC. The practice checks fix 2026-01-15T12:00:00Z and cross the next due boundary without editing that date.

## Reproduction

From the repository root, the following unit command passed 76 tests across 12 files. Type checking and targeted lint passed. Use the verbose run to print the scale measurements. Chrome cases below use the local Vite development server and empty browser contexts. AC-04 also passed separately on port 5203 with hot reload off. No existing learner library or live model credentials were used.

```sh
npm test -- tests/{subjectStore,knowledge,preparation,evidence,resilience,scale,generation,article,cards,lexicon,bundle,persistence}.test.ts
npm test -- tests/{resilience,scale}.test.ts --reporter=verbose --silent=false
npm run typecheck
node_modules/.bin/eslint tests/{resilience,scale}.test.ts
npm run test:e2e -- e2e/{transfer,subjects,preparation,mixed,collection,subjectRecovery,continuity}.spec.ts
```

The unchanged historical file [legacy.autodidaction](../../phase2_harness/harness/fixtures/legacy.autodidaction) entered this checkout at 0e6c798. Its exact writer revision is unknown. Its SHA-256 is `b19f77871b1270cb2c087e87dc93b1622512149813ca2713e32ee2c25a6e0d45`. The [inventory](migration-plan.md) covers schema 0.1.0. The file contains 12 messages, page 6 at 125%, one crop and one scheduled review. It predates exercise records. AC-04 adds a synthetic companion book written by the current app with an open problem and a hidden solution. Local v1 is reconstructed by saving the historical fixture through WorkingRepository. No authentic old browser profile was available. The standalone database stays at v1 and needs no data conversion. Subject files use version 1. Older applications reading new exports were not evaluated.

## Case inventory

The case names identify supporting unit files under tests and Chrome cases under e2e. Destructive tests operate only on disposable copies.

| Case | Check and observed result |
| --- | --- |
| RM-01 | resilience and subjectStore reopened the populated standalone repository twice across first subject startup. The selected book, bytes and records survived. |
| RM-02 | bundle and transfer imported the original historical file. subjectStore verified coexistence with a populated book slot. The legacy import path remains independent of Subjects. |
| RM-03 | transfer exported just the first textbook. Original crop, PDF, review reason, chat and all learning files survived independent Chrome import. No subject or second-book entry was present. |
| RM-04 | transfer and subjects followed two distinct page-six links. The original note, correction, review, attempt and identifiers survived. One intercepted occupied-profile inference contained the current wording and excluded the unrelated note, old wording, hidden solution and practice response. |
| RM-05 | preparation inspected the selected vocabulary package, excluded unselected material and reapplied corrections and terms to a new passage without source files. |
| RM-06 | evidence, mixed, cards and collection retained historical revision, recognition, hinted production, open problem, assistance and due reason across independent checks. Resume and reveal added no submission. |
| RM-07 | subjectStore repeated two complete exports and clean restores including both same-byte textbook histories. |
| RM-08 | subjectStore rejected a future archive version before publication. |
| RM-09 | subjectStore and transfer replayed the same package with no duplicated record. The latter compared the full subject manifest and both embedded book hashes. |
| RM-10 | subjectStore retrieved two independent histories over identical source bytes, including their different page positions. |
| RM-11 | subjectStore verified that declining a divergent history leaves the occupied state intact. Explicit forking changed the subject ID and retained the earlier copy. This was exercised at the storage boundary. |
| RM-12 | resilience restored identically named concepts in different subjects and reversed one merge. Both original note references and the second subject survived. |
| RM-13 | subjectRecovery used a second Chrome tab to change a grammar proposal. The old approval became unavailable and unaffected choices survived for reinspection. |
| RM-14 | resilience raced an edit against an export. A successful earlier export must restore the original card. A stale export may instead request retry. The subsequent file restored the edited card and original attempt revision. |
| RM-15 | subjectRecovery revoked permission during analysis in another tab. No late marker appeared. analysis separately verifies aborted and changed-route replies cannot populate reusable results. |
| RM-16 | resilience aborted the first subject database transaction after creating the third store. The failed open originally produced an unhandled mirrored transaction rejection. Observing that promise fixed the error. Restart succeeded twice and retained the independent v1 book. |
| RM-17 | resilience aborted after successful book and metadata requests. Both rolled back. A simulated lost acknowledgment and retry restored one subject. subjectStore separately injected QuotaExceededError after two staged asset writes. |
| RM-18 | resilience replayed a two-row vocabulary and sentence approval. One receipt, one occurrence and one example survived. The declined term stayed absent. |
| RM-19 | resilience interrupted the PDF checkpoint and subsequent approval separately. One accepted card remained and explicit resume read only pages 5–6. No model call occurred. generation separately covers cancelled, failed and overlapping sections. |
| RM-20 | resilience and evidence replayed a hinted attempt with the same ID. One result remained until an intentional second attempt with its own ID. |
| RM-21 | subjectStore checked future, duplicate, malformed, missing, damaged, out-of-range and mismatched dependencies. resilience used 10,001 empty entries to exercise the entry limit. transfer rejected a damaged nested PDF and produced a byte-identical subject export after reload. |
| RM-22 | resilience retained two approved card copies of one crop and a saved quotation after source removal. Practice erasure removed dependent observations, derived cards and schedules while keeping independently authored material. A stale clear failed. A current clear removed all subjects. An older archive remained restorable and stale writers stayed fenced. subjectRecovery checks cross-tab clearing. |
| RM-23 | scale measured the isolated dimensions below. Each clean restore matched the saved subject exactly. |
| RM-24 | transfer and collection restored without inference. continuity compared available and failed optional NLP requests with the fixture tutor. A 503 left incomplete coverage and retry controls. The sole POST went to the selected fixture endpoint. |

In RM-18–20 the harness rejects stale revisions, aborts IndexedDB from the successful aggregate put callback before transaction completion, reopens the prior state, then throws on the consumer side after a successful commit. It reopens and retries the authorized operation, compares the entire aggregate and rejects stale publication. The single transaction has no persistent cleanup queue. These are deterministic fault injections, without a physical power loss or real disk exhaustion.

## RM-23 measurements

Each row is a single wall-clock sample in milliseconds. Setup and deletion are excluded. Each arm uses one generated PDF, the same 9,023-code-unit article, a concept linked across both sources, a two-row batch and one typed answer. The larger PDF contains 2 MiB of deterministic synthetic attachment data. The final JSON column measures UTF-8 subject content, excluding manifest wrapping. Archive bytes include the wrapped subject and book. Each of four edits made exactly one subject store put and zero book puts. Peak memory, physical I/O and browser frame timing are unknown.

| Additional load | PDF bytes | Final JSON bytes | Archive bytes | Note | Batch | Attempt | Correction | Export | Clean restore |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Control | 880 | 13,202 | 16,195 | 1.8 | 18.3 | 4.3 | 1.4 | 1.3 | 6.2 |
| Larger PDF | 2,098,950 | 13,202 | 2,114,774 | 0.7 | 1.8 | 0.7 | 0.6 | 9.2 | 11.6 |
| 3,000 vocabulary entries | 880 | 676,982 | 679,975 | 31.4 | 36.7 | 29.5 | 30.3 | 20.3 | 30.2 |
| 3,000 occurrences | 880 | 998,794 | 1,001,787 | 49.2 | 62.2 | 48.7 | 52.4 | 35.7 | 52.3 |
| 3,000 practice records | 880 | 508,202 | 511,198 | 17.0 | 17.5 | 16.1 | 16.1 | 12.5 | 19.3 |

The control ran first and includes cold initialization. The earlier baseline has no comparable subject operations. Larger metadata increases the cost of validating and rewriting the subject. The occurrence-heavy arm reached 62.2 ms for a batch. This merits browser profiling before supporting substantially larger banks. The storage guard checks the 32 MiB manifest, 256 MiB archive and 10,000-entry bounds. These limits do not guarantee available device space.

## Recovery

Keep an independent export before destructive edits. On quota or validation failure, preserve the original file, reopen the prior subject, check its saved revision and available space, then retry. For a conflicting import, cancel to preserve the current copy or explicitly import a separate history. If an acknowledgment is lost, reopen and inspect attempts or accepted cards before starting new work. Resume outstanding PDF sections explicitly. For an unsupported version retain the package and open it in a compatible release. Erasure does not recall independent exports.
