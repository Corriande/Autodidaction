# Evaluation 01 — Regression and migration

## Purpose and timing

Establish whether a learner can upgrade Desktop, recover their work and keep studying across sources without silent changes to what they learned, approved or chose to share. This is a test specification. Report actual compatibility only after running the relevant checks against an identified candidate.

Use architecture/06-persistence-and-portability.md, the reviewed decisions on ownership and transfer, and the existing repository tests. Pair this suite with AC-04 and AC-05 in evaluation/00-acceptance-scenarios.md. Preserve the original tests and legacy fixtures.

| Milestone | Work |
| --- | --- |
| GG-M00 and GG-M03 | Inventory supported formats and baseline behavior. Identify test gaps and recovery paths. Limit Phase 0 to investigation, existing checks and documentation. |
| GG-M04 through GG-M08 | Add focused write, reload, rejection and restoration tests alongside each durable change. |
| GG-M09 | Run the combined legacy upgrade, book and subject transfer, collision and interrupted-write cases. |
| GG-M17 | Add vocabulary-only transfer, corrected analyses and selective approval cases. |
| GG-M23 | Extend coverage to card revisions, direction, assistance, attempts and review reasons. |
| GG-M26 and GG-M28 | Run the complete suite against the candidate. Publish observed compatibility, remaining limits and recovery instructions. |

## 1. Prepare isolated, reproducible starting states

Use disposable browser profiles or equivalent isolated test environments. Confirm the active profile and storage origin before resetting any state. Never run deletion, corruption, quota or interruption tests against a learner’s library. Keep original fixtures immutable and mutate only working copies.

| Fixture | Contents | Use |
| --- | --- | --- |
| LEGACY | A verified historical bundle and, where available, a pre-upgrade local database for each supported starting version | Exercise file import and application startup independently |
| SUBJECT | Two distinct textbooks sharing a concept, different passages on the same page number, one correction and a cross-source review | Detect broken provenance, duplicate identities and changed recommendations |
| LANGUAGE | Spanish forms, a contextual sense, an ambiguous occurrence, a grammar alias, a saved sentence and Japanese written variants and readings | Verify independent vocabulary transfer and correction scope |
| PRACTICE | A revised card, matching evidence, hinted reverse typing, a resumable textbook problem and a hidden answer | Verify skill-specific history and resumption |
| OCCUPIED | Existing unrelated records, distinctive synthetic markers, a selected source and a pending operation | Detect replacement, disclosure and stale writes |
| CLEAN | Fresh storage with no learning records, credentials, application caches or original source files outside the package | Prove independent restoration |

For each legacy fixture, record writer revision, format version, how it was produced, a reproducible content fingerprint and expected inventory. If an authentic starting version is unavailable, identify the gap. Label reconstructed fixtures separately. A bundle produced only by the new writer cannot establish historical compatibility.

Freeze the clock for deterministic schedule comparisons. Record the time zone, locale and runtime where they matter. Use a second run that crosses a due boundary to distinguish a legitimate change in due status from a changed stored date.

## 2. Define the comparison before running a migration

Build the expected inventory independently of the migration being tested. Compare raw records where appropriate and inspect learner-visible behavior after reopening. Use a documented mapping for intentionally remapped identifiers. Never discard unexpected differences merely to make snapshots agree.

| Area | Compare before and after |
| --- | --- |
| Sources and assets | Identity, version, included bytes, page count, physical location, printed label, selection region, crop and repeated text occurrence |
| Reading and conversation | Reader position, study cursor, message ordering, structured activities, source references and applicable preferences |
| Knowledge | Membership, concept identities, aliases, language, original spelling, form, sense, uncertainty and occurrence links |
| Memory | Authorship, approved wording, evidence, superseded interpretation, current correction and absence of rejected proposals from approved records |
| Practice | Material revision, attempt identity, outcome, direction, help received, difficulty and supported resumable status |
| Review | Target, controlling reason, scheduling inputs, stored due date, completion count and unscheduled state |
| Scope | Included and omitted sources, excluded subject markers, recognized unavailable origins, export contents and permissions |

Check relationships as well as counts. Two notes can survive while pointing to each other’s sources. One observation reached through two concepts should retain one identity. A historical attempt must still be interpretable after a card edit. A missing legacy field must not become fabricated evidence of completion, confidence or mastery.

## 3. Upgrade and transfer cases

Run each applicable case from its own initial snapshot. Reopen the application before comparing results. For each supported export, inspect the serialized contents and repeat the import in CLEAN with inference disabled.

| ID | Procedure | Required result |
| --- | --- | --- |
| RM-01 | Start the candidate against a copy of each supported pre-upgrade local database. Restart twice. | The upgrade preserves approved data and selection. Subsequent startup creates no duplicate records or repeated transformations. |
| RM-02 | Import each valid historical .autodidaction bundle into CLEAN, then into OCCUPIED. | Standalone study works without subject setup. Existing unrelated history survives. Any proposed replacement follows the reviewed conflict policy. |
| RM-03 | Export one textbook from SUBJECT. Inspect the package and restore it independently. | Included passages, assets and study history work. Shared links do not pull in another book or disclose unrelated notes. Omitted dependencies are explained. |
| RM-04 | Export SUBJECT and restore in CLEAN. Follow both occurrences and inspect current and historical evidence. | Both locations resolve correctly. The concept, approved correction and shared review retain their meaning without regenerating content. |
| RM-05 | Export LANGUAGE without full sources. Include one selected example and exclude another. Restore and prepare a fresh passage using the deterministic fixture provider. | Approved items and corrections guide the comparison. The excluded text stays absent. Restoration itself requires no model call. |
| RM-06 | Restore PRACTICE, inspect attempt history and resume a supported activity. | Past card content remains attributable. Assisted production stays distinct from matching. Hidden solutions remain protected. Resumption does not count as a new submission. |
| RM-07 | Export a restored state and import again in a second clean environment. | The same semantic inventory survives another round trip. Any allowed normalization or ID changes are documented. |
| RM-08 | Import a package with a declared unsupported future version. | Explain the compatibility limit before replacing data. The prior library remains usable. |

Record compatibility separately for startup upgrades, importing old files and reading new exports. Claim backward reading by an older application only if that exact direction was tested.

## 4. Replay, conflicting edits and concurrent operations

| ID | Intervention | Assertion |
| --- | --- | --- |
| RM-09 | Import the identical package twice, including an earlier approval receipt. | One logical copy of each accepted record and event remains. No imported message or receipt authorizes a fresh operation. |
| RM-10 | Import identical PDF bytes with a different study history. | Distinct notes, reading progress and attempts remain recoverable. Any reconciliation is explicit and reviewable. |
| RM-11 | Present divergent revisions of the same record. Cancel once, then apply a supported resolution on a fresh fixture. | Cancel leaves state intact. The chosen resolution updates all affected references consistently and preserves unrelated history. |
| RM-12 | Import overlapping subjects with similar concept labels, then correct a mistaken association. | Labels alone do not merge identities. The correction changes relevant retrieval without duplicating evidence or rewriting the source. |
| RM-13 | Edit a grammar target in a second tab after preview but before approval. | Revalidate the stale selection. Preserve unaffected choices for review and apply only the authorized values. |
| RM-14 | Edit a card while exporting the subject. | The restored package describes a coherent revision or the export reports a retryable conflict. No mixed answer key and attempt revision. |
| RM-15 | Switch scope or revoke access during an analysis request. Resolve the original request late. | No stale result is displayed or committed in the destination. Inspect cached summaries and later requests too. |

Where actual multi-tab behavior cannot be exercised, use a deterministic interleaving test and label its coverage. Keep browser verification distinct.

## 5. Interruptions and recovery

During implementation, use test-only failure injection at known persistence boundaries. Record the exact boundary reached. A simulated exception before any write does not verify recovery from partial staging or a lost acknowledgment.

Run RM-16 against a local upgrade, RM-17 against a subject import, RM-18 against selective vocabulary approval, RM-19 against a resumable card-generation job and RM-20 against an attempt submission. For each operation identify its approved unit of work, then exercise every applicable boundary.

| Boundary | Required observation after restart |
| --- | --- |
| Before validation completes | No destination mutation or changed active pointer |
| During staging or between related writes | Previous coherent state remains available or the documented recovery procedure restores it. No unexplained partial approval. |
| Immediately before commit | Stale targets and exhausted storage cannot publish incomplete relationships. |
| After commit, before acknowledgment | The result can be identified. Retrying the same operation creates no duplicate attempt, item, approval or schedule change. |
| After acknowledgment, during cleanup | Committed records and shared assets remain intact. Temporary leftovers can be removed safely. |

After each attempt retry, make a deliberate second attempt and verify it receives its own identity. For a generation job, preserve accepted rows, pending ranges and cancellation state. Imported work must not restart external inference automatically. For an upgrade failure, verify the recovery path using the preserved starting copy and record the steps a learner could actually take.

## 6. Damaged input, deletion and scale

**RM-21 — Invalid packages.** Create individual variants with a missing required asset, duplicate entry, invalid reference, unsupported record type, mismatched source, out-of-range page or broken text span. Exercise documented size and entry limits with bounded synthetic data. Distinguish a deliberately omitted optional origin from a corrupt required dependency. Follow the reviewed validation policy. Any rejected import must leave OCCUPIED unchanged after restart.

**RM-22 — Removal and erasure.** On independent copies, close a book, remove membership, remove source content, erase selected learning history and clear the disposable library. Before acting, record what the interface says will remain. Compare actual notes, excerpts, shared crops, caches, search results, exports and subsequent tutor requests against the promised scope. Check a crop referenced by two cards. Confirm that old pending results cannot restore erased material. Previously exported files remain independent copies.

**RM-23 — Scale.** Keep the target operation constant while separately increasing source asset size, unrelated vocabulary, occurrence count and practice history. Record actual dimensions, elapsed time, bytes or records rewritten where measurable, and memory if available. Check one note save, one vocabulary batch, one attempt, a subject export and a clean restore. Compare against the audited baseline and adopted limits. Report unmeasured quantities as unknown. Never exhaust the host to manufacture a quota failure.

**RM-24 — Provider independence.** Restore without credentials and with remote inference unavailable. Read saved content, inspect review reasons and run deterministic card modes. Exercise an optional NLP failure with the configured tutor still available. Confirm useful errors and no silent provider change. Separately record any capability requiring a live service.

## 7. Regression sweep and reporting

Run applicable repository type, lint, unit, integration, browser and production build checks discovered during GG-M00. Exercise the documented built Desktop startup path, including its local service where required. Include reader navigation, PDF extraction, OCR and vision routing, highlights, ordinary chat, draft and rejection paths, supported interactive lessons, hidden answers, review lookup and export. Compare new failures with the recorded baseline. Re-run impacted checks after fixes.

Append results to reports/validation-results.md. Give each variant a stable run ID such as RM-17-R02. Record candidate, fixture version, start state, injected boundary if applicable, exact command or UI sequence, expected and actual differences, restart result, recovery result and evidence link. Distinguish Passed, Failed, Blocked and Unverified. Never mark a variant passed solely because another version or storage path passed.

Publish a compatibility matrix with one row per tested starting version and transfer direction. Include known omissions, recovery steps and unresolved checks. Link the relevant rows from AC-04, AC-05 and reports/release-readiness.md. Escalate data loss, unauthorized writes, private scope disclosure, hidden-answer exposure and failed required journeys under the Phase 4 hold criteria. Keep the original failure evidence when recording a fix.

RM identifiers belong to this evaluation suite. RM-22 covers deletion only. The development milestone M22 remains retired under GG-D09.
