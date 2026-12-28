# Phase 1 — Generalized learning across sources

## Assignment

Implement GG-M04 through GG-M10 in the existing Desktop application. By the end of the phase, a learner can study a concept in one textbook, encounter it in another and receive help informed by an earlier experience. They can inspect the connection, correct it, restrict its use and carry the result to a clean installation. Opening a single PDF must remain straightforward.

### Entry and execution rules

1. Read AGENTS.md, the Phase 1 section of PLANS.md, the current checkpoint and the latest handoff. Confirm the GG-M03 review package and authorization to implement. Reconcile reports/architecture-audit.md with the current revision and any changes since the baseline.
2. Locate the actual handlers, schemas, repository boundaries and tests identified by the audit. Use the reviewed design. The examples below name responsibilities and test data. Map them to existing code before adding abstractions.
3. Before each milestone, check the decisions listed below and any supersessions. If a required question remains open, resolve it within documented authority or isolate the affected work and record the specific choice needed. A candidate in an architecture document alone does not settle a decision.
4. Deliver each change through a usable learner action, the underlying domain behavior and focused regression checks. Include persistence and restoration as records are introduced. GG-M09 verifies the combined migration.
5. Preserve existing provider routes, local models, OCR, vision, interactive lessons, source maps and hidden-answer behavior. Leave article ingestion, language analysis, card games and Mobile implementation to their designated work.

| Milestone | Depends on | First-use decisions | Goals |
| --- | --- | --- | --- |
| GG-M04 | Phase 0 exit | GG-Q01, GG-Q04 | G01, G02 |
| GG-M05 | GG-M04 | GG-Q02, GG-Q03 | G01, G02, G07 |
| GG-M06 | GG-M05 | GG-Q06 | G02, G03 |
| GG-M07 | GG-M06 | GG-Q05 | G02, G03 |
| GG-M08 | GG-M07 | GG-Q07 | G02, G03, G06 |
| GG-M09 | GG-M08 | Recheck GG-Q01, GG-Q03, GG-Q04 | G01, G07 |
| GG-M10 | GG-M08, GG-M09 | GG-Q08 | G01, G02, G03, G07 |

## Shared test setup

Use synthetic or existing redistributable fixtures. Keep identifiers stable across milestones. Build most records through supported application paths so the demonstration exercises the same writes as an ordinary session.

| Fixture | Content and purpose |
| --- | --- |
| Book A | A geometric introduction to linear independence, an exercise and a solution. Include a highlight or crop. Save the learner statement “I can see the picture, but I need help setting up the proof.” |
| Book B | A passage about independence of polynomials. Give it a distinct source identity. Reuse a physical page number from Book A to reveal page-only lookups. |
| Shared subject | Linear algebra, with an objective to begin an independence proof unaided. Keep a separate objective for geometric reasoning. |
| Unrelated subject | Include a distinctive synthetic note about the same term. Keep its contents outside the active scope. Use a unique marker to detect accidental inclusion. |
| Text fixture | Two identical sentences at different positions in a captured text. Use the second occurrence to test location resolution without building an article reader. |
| Legacy bundle | A verified pre-update export with a known reading position, notes, chat, highlight, unfinished attempt and review reason where supported. Preserve the original bytes. |

Capture a baseline inventory before migration. Keep the original learner statement, later tutor interpretation and correction distinguishable. Use a controlled clock where review dates matter. Keep the fixture provider deterministic and capture requests at the adapter boundary. Record any live-provider verification separately.

## GG-M04 — Subject workspaces

**Outcome.** A learner can move among a standalone book, a subject with books and a subject with no open source. They can tell which history the tutor may use.

1. Implement the reviewed membership and storage boundaries. Keep source identity independent of the current workspace. Apply the approved rules for preferences and shared access.
2. Expose subject creation, selection, naming, source association and a simple learner-authored goal through existing workspace patterns. Support ordinary PDF opening without mandatory classification.
3. Separate active subject, current source, reader location and study activity where their lifetimes differ. Define the restored selection when a prior source is missing or no longer permitted.
4. Make subject changes invalidate or revalidate pending operations that depend on the previous scope. Do not silently attach an earlier response to the newly selected workspace.

**Verify.** Open a standalone PDF in a fresh profile. Create the two subjects, switch between them and reopen the application. Open a subject without a source. Exercise the approved behavior for an attempted second membership. Remove a membership and confirm the original document and permitted history remain accessible through the intended paths.

**Handoff.** Record how a caller obtains the current scope, how it detects a scope change and which local records now persist. Identify the exact fallback when restoration cannot reopen the original selection.

## GG-M05 — Generalized source references

**Outcome.** A saved reference returns to the intended material even when another source has the same page number or sentence.

1. Preserve the existing PDF identity, page bounds, selection geometry, source maps, navigation and extraction. Isolate PDF-specific validation behind the reviewed source boundary.
2. Add the smallest text reference path needed to locate the repeated-sentence fixture. Retain source version, location units and enough information to detect a mismatch. Keep source-free goals independent of reader coordinates.
3. Distinguish source headings and structural navigation from curriculum topics. Preserve the original author’s ordering when the learner reorganizes study.
4. Implement approved behavior for removing membership, removing content and erasing learning history. Surface the effect on quotations, crops and dependent records before a destructive action. Verify using disposable data only.

**Verify.** Resolve Book A’s selected region after Book B was last active. Reload and navigate to the second identical sentence. Change the captured text and confirm an obsolete reference cannot open the wrong sentence. Exercise a missing source and an invalid location. Check that ordinary page navigation, selection and OCR still work.

**Handoff.** Document the common reference contract, type-specific validators and the visible behavior for unavailable, stale or inaccessible material.

## GG-M06 — Concept identities and occurrences

**Outcome.** Both books can refer to one concept while retaining their own terminology, examples and locations.

1. Implement scoped creation, search, rename, aliases and occurrence links. A learner can find the concept from either passage and navigate back to each permitted occurrence.
2. Separate finding a likely match, linking one occurrence and reconciling existing records. Preserve local wording. Use the reviewed process for ambiguous matches, deliberate merges and repair.
3. Show what a reconciliation affects. Preserve evidence, historical references and distinct events. Ensure a shared concept never expands permission to inspect a linked source.
4. Keep a simple passage or note usable without classification. Avoid eagerly cataloguing every heading or generating a complete concept hierarchy.

**Verify.** Link both passages to linear independence. Rename the concept and find it by an alias. Compare mathematical “basis” with “the basis for an argument.” Verify that similar labels remain independent. Exercise a deliberate duplicate merge, reload and repair an incorrect association. Inspect reference counts and event identities before and after.

**Handoff.** Record how retrieval distinguishes an occurrence, a shared identity and a candidate match. Identify which interface Phase 2 can reuse for lexical and grammar identities.

## GG-M07 — Subjective learning observations

**Outcome.** The learner can save a free-form insight, connect it later and correct the tutor’s interpretation without losing the original experience.

1. Preserve existing learning notes, attribution and originating references. Support the scopes established in the audit. Distinguish learner statements, recorded events, tutor interpretations and recommendations.
2. Connect Book A’s initially unclassified note to the shared concept. Make it discoverable from the subject and passage without duplicating the underlying observation.
3. Extend existing proposal and consent paths. Capture the reviewed content, originating turn, target revision and applicable scope. Revalidate before applying changes. Respect read-only requests and approved collection rules.
4. Preserve a reproducible pre-correction fixture for GG-M10. Exercise a correction. Record that the learner can now start the proof but struggles to compare coefficients. Preserve the earlier event and ensure the current interpretation is available to subsequent retrieval.

**Verify.** Compare a discussion, a draft, a rejected proposal and a saved note. Inspect actual writes separately for conversation history and learning memory. Submit an approval twice and confirm one durable result. Switch subjects or edit the target while approval is pending. Verify no unauthorized write. Reload and inspect the original attempt and current correction.

**Handoff.** Describe how a consumer distinguishes current interpretations from historical evidence. List invalidation rules for correction, withdrawal and scope change.

## GG-M08 — Curriculum and review targets

**Outcome.** A learner can decide what to practice across books, understand why it is due and begin review with the reader closed.

1. Connect the learner’s objective to relevant concepts, passages and eligible activities. Allow multiple objectives to share a concept. Preserve book-specific review labels and source order.
2. Generalize review targets under GG-Q07. Keep the reason, controlling date and relevant evidence inspectable. Preserve valid legacy schedules and explicitly represent an unscheduled target.
3. Keep inspecting due items, starting an activity, submitting an attempt and changing a schedule distinct. Retain the existing textbook exercise checks, solution visibility rules and attempt-resumption semantics.
4. Support review initiated at subject level. If an activity needs a missing source, explain the dependency and offer available alternatives without fabricating a page or silently changing the target.

**Verify.** With a fixed clock, inspect a due target and compare state before and after the lookup. Start review without an open book. Confirm that geometric understanding alone leaves the proof objective unresolved. Reorder or archive one objective and inspect the other. Resume a legacy exercise and confirm its answer stays hidden until permitted.

**Handoff.** Record how due reasons are computed, what changes a schedule and how a later practice mode can contribute evidence without duplicating a review.

## GG-M09 — Combined migration and portability

**Outcome.** A learner can restore approved history and cross-source links independently of the original browser profile.

Use architecture/06-persistence-and-portability.md for the full failure matrix. Test a local database upgrade separately from importing a portable file. Establish a known populated profile for failure checks and a distinct empty profile for restoration.

| Operation | Confirm after reopening |
| --- | --- |
| Import a valid legacy book | Original positions, assets, conversation, approved notes, attempt states and review reasons survive. Opening it requires no subject setup. |
| Export and restore the shared subject | Both books, source anchors, one shared concept, linked observation, correction and review remain usable without credentials or a model call. |
| Repeat an import | Counts, identities, attempt history and controlling review dates remain stable. |
| Import divergent histories for identical source bytes | The approved conflict path protects independent study histories. No silent overwrite or name-based merge occurs. |
| Remove a source or revoke access | Retained records, unavailable origins, erased material and exported data match the reviewed policy. |
| Interrupt a write or import | Inspect before commit, after staging and after commit before acknowledgment. Restore a coherent state and retry without duplicate events. |
| Supply damaged or unsupported material | The existing working state and active selection survive. Show an actionable explanation. |

Inspect serialized output for accidental inclusion of unrelated records, credentials, hidden caches and unselected sources. Compare meaning as well as record counts. Document expected remapping, intentional omissions and compatibility direction. Repeat integrity checks after the language and practice records arrive in GG-M26.

**Handoff.** Record the tested versions, fixture provenance, exact upgrade and recovery steps, known limits and remaining risks. Preserve the two-book export for GG-M10.

## GG-M10 — Knowledge-aware tutor context

**Outcome.** The tutor can use permitted history to offer better help on a new passage. The learner can inspect and correct the basis for that help.

1. Implement the reviewed retrieval strategy using architecture/05-ai-and-context.md. Establish the target, scope, activity and restrictions before ranking. Check eligibility of each linked record, summary, attachment and prior message.
2. Prefer relevant evidence for the skill being requested. Deduplicate repeated paths to the same event. Include a current correction when presenting an earlier difficulty or omit the misleading claim.
3. Enforce the reviewed request and tool budgets. Preserve the immediate learner instruction, necessary context and hidden-answer restrictions through provider serialization and subsequent tool calls. Keep existing standalone tutoring usable when the bank is empty.
4. Expose the basis for a personal recommendation through an existing learner-facing path. Revalidate pending requests when evidence, source or permissions change. Exercise both cached and fresh paths.

### Controlled phase exit demonstration

Restore the GG-M09 export into an isolated profile. Use the same Book B passage and the prompt “Help me get started with this proof. Keep the solution hidden.” Start each comparison from a controlled fixture state with no prior answer leaking between runs.

| Run | Change | Required evidence |
| --- | --- | --- |
| A | Permit the original Book A observation before its correction | The selected context contains the relevant observation once. The tutor can offer a setup hint and explain its source. |
| B | Exclude the observation and its derived history | Inspect every outgoing request. No private marker, quoted note or unsupported personal attribution appears. A generic hint remains appropriate. |
| C | Permit the corrected history | Current assistance reflects the narrower difficulty. The learner can inspect the original statement without it being treated as a current diagnosis. |
| D | Change scope while the reply is pending | The result cannot appear in the wrong workspace or update its learning state. |
| E | Increase unrelated history while keeping the target fixed | Relevant evidence fits the reviewed budget. Unrelated markers and solution material stay excluded. |

Use a preserved pre-correction snapshot for A and B and the corrected export for C. Create the pre-correction snapshot during GG-M07 or reproduce it through supported fixture actions. Do not edit a production export by hand. Inspect the assembled request independently of the mock tutor response. A scripted answer alone cannot establish correct retrieval.

## Completion and transition

Run the applicable broader checks identified in GG-M00. Repeat the standalone PDF path, both source-location lookups, subject-level review and clean restoration. Report any baseline gaps separately from new regressions. Link exact commands, fixture revisions, browser evidence, request comparisons and unresolved checks from PROGRESS.md. Store longer results in reports/validation-results.md.

Update HANDOFF.md with the verified revision, working changes, phase exit outcome, reusable contracts and next action. Record consequential decisions in DECISIONS.md. Keep failed criteria open. When the exit evidence is complete and the authorized scope includes Phase 2, continue to GG-M11 using development/02-glossary-acquisition.md.
