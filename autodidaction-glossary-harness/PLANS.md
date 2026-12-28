# Autodidaction Desktop × GlossaryGarden
## Development sequence and verification plan

Use this plan to choose the next unit of work and identify what must be true before dependent work can proceed. AGENTS.md governs execution. GOALS.md defines G01–G07 and the learner outcomes. DECISIONS.md records settled choices and supersessions. Record actual status in PROGRESS.md and the next runnable step in HANDOFF.md. This roadmap makes no claim about completed implementation.

## How to execute the plan

There are 28 active milestones. Use GG-Mxx identifiers in logs. M22 is retired. Spoken flashcards, speech scaffolding and speech tests are excluded. The sequence goes directly from M21 to M23.

Work in phase order by default. Each row lists direct prerequisites within its phase. Every row also inherits the preceding phase’s exit criteria. A dash means no additional prerequisite. Independent rows may be reordered within the authorized phase if that reduces rework. Check the earlier work and its evidence before relying on it. A missing optional provider should leave fixture-based work available.

| Phase | Scope | Read when active | Exit demonstration |
| --- | --- | --- | --- |
| 0 | M00–M03 | development/00-investigation.md | Trace the old system and review the proposed change |
| 1 | M04–M10 | development/01-generalized-learning.md | Prior learning changes tutoring in a second book |
| 2 | M11–M17 | development/02-glossary-acquisition.md | A second article benefits from choices made in the first |
| 3 | M18–M21, M23 | development/03-flashcards-and-practice.md | Distinct practice modes produce useful, distinguishable evidence |
| 4 | M24–M28 | development/04-integration-and-release.md | Reproduce the learning journeys, verify migration and report release readiness |

The first session can stop after M03 with a reviewable design. Apply the authorization rule in AGENTS.md before product implementation. Later exits are verification points. Continue through authorized work without requiring a separate approval for each milestone.

### Evidence required throughout

- Start from an observable learner action. Trace what the application reads, what the tutor receives, what changes and what survives restoration. For investigations, cite the repository revision, paths, symbols and tests supporting each claim.
- Add deterministic examples alongside the behavior they exercise. Test the scope boundary or failure case as well as the successful path. Use isolated profiles and synthetic study data. Keep secrets and personal study content out of reports.
- For each implemented persistent feature, cover write, reload and clean-profile import as applicable. Implement incremental storage changes with the feature that needs them. M09 validates the combined migration. M26 repeats the checks after language and card records exist.
- Use focused checks during a milestone. At phase exit run the applicable broader suite and the demonstration below. Record actual commands, results, browser evidence, fixtures, remaining risks and precise reproduction steps. Separate mock results from live-provider checks.
- A failed required check leaves its criterion open. Record the failure, isolate its effect and continue independent work. Reopen affected checks when later changes invalidate their evidence.

## Phase 0 — Establish what must change

Keep this phase to inspection, baseline validation and documentation. Use the repository as the authority on current behavior. Use the explorer snapshot and earlier harnesses to locate assumptions worth verifying.

| ID | Depends on | Goals | Work and completion evidence |
| --- | --- | --- | --- |
| M00 | — | G01, G07 | Establish revision, working changes and baseline checks. Trace one ordinary study turn from reader through prompt, tools, approval, storage and restoration. Inventory book-specific assumptions and existing capabilities to preserve. Record discrepancies with the explorer. |
| M01 | M00 | G01, G02, G03, G04 | Map learner and tutor actions for single-book study, cross-book study, article preparation and source-free review. For each, identify available context, allowed writes, friction and missing capabilities. Flag structures that could be simplified. |
| M02 | M01 | G02, G03, G05, G06, G07 | Compare a minimal extension with any more extensive redesign the audit justifies. Walk both textbook and article examples through proposed identities, evidence, retrieval, consent and deletion rules. Identify the smallest design that supports both and explain remaining tradeoffs. |
| M03 | M02 | G01–G07 | Produce the migration sequence, compatibility matrix, dependency changes, test strategy and Mobile implications. Identify decisions that would be costly to reverse. Distinguish recommended defaults from accepted decisions. |

### M03 review package

Deliver reports/architecture-audit.md with links to the relevant design sections, a before-and-after data flow, baseline failures and a short list of decisions for review. Cover subject membership and sharing, topic versus concept identity, ownership after deletion, correction and merge behavior, automatic evidence collection, scheduling semantics and portable formats. Include a recovery path for failed migrations.

Demonstrate on paper how one approved note travels to another source, how an unrelated note stays private, and how a learner correction changes the next suggestion. Identify any need for new infrastructure. Record the approved scope and revisions before M04, following AGENTS.md. Keep proposed decisions marked as such until resolved.

## Phase 1 — Establish cross-source learning

Build a working path through the existing reader and chat. Use a small pair of textbook fixtures throughout. Preserve single-book operation at every step.

| ID | Depends on | Goals | Work and completion evidence |
| --- | --- | --- | --- |
| M04 | — | G01, G02 | Introduce subject selection, membership and goals under the reviewed design. Open a standalone PDF without setup, open a subject without a book, switch scope and restore the correct selection. |
| M05 | M04 | G01, G02, G07 | Generalize source references while retaining PDF-specific navigation, extraction and physical locations. Resolve a PDF selection and a text passage fixture after reload. A missing source must never silently redirect a reference. |
| M06 | M05 | G02, G03 | Establish stable knowledge identities, aliases, search, occurrence links and explicit reconciliation. Link two passages to one concept, keep similar names distinct and verify that a deliberate merge preserves references and history. |
| M07 | M06 | G02, G03 | Support qualitative observations and linked evidence at the relevant scope. Save an unclassified note, link it later, correct an interpretation and recover the underlying attempt. Verify a draft or rejected proposal leaves no approved memory. |
| M08 | M07 | G02, G03, G06 | Support goals and review targets across sources. Explain the controlling due date and reason. Start a source-free review and preserve existing textbook problem and hidden-answer behavior. |
| M09 | M08 | G01, G07 | Validate versioned persistence and transfer. Round-trip legacy books and a shared subject. Exercise repeated imports, conflicting identities, source removal and interrupted writes. Compare records before and after failed operations. |
| M10 | M08, M09 | G01, G02, G03, G07 | Retrieve a bounded selection of permitted cross-source evidence. Inspect the assembled request, verify relevant inclusion and unrelated exclusion, and reject a stale result after a scope switch. Repeat after a correction. |

### Exit demonstration — Two textbooks

Use the same Book B passage and tutor request in two runs. In one run include an approved Book A observation about difficulty constructing proofs. In the other remove access to that observation. Capture selected references and the offered activity. Only the authorized run should attribute the difficulty to the learner. Confirm both source locations and a shared review survive clean import. Recheck a standalone legacy book.

## Phase 2 — Acquire language knowledge from reading

Use Spanish for the complete reading journey. Use Japanese fixtures to check the representation of written variants, readings and inflections. Report accuracy separately from the ability to store a result.

| ID | Depends on | Goals | Work and completion evidence |
| --- | --- | --- | --- |
| M11 | — | G02, G05 | Extend knowledge records with language, lemma, forms, senses, expressions and optional language-specific attributes. Round-trip related Spanish forms and Japanese readings without collapsing distinct records. |
| M12 | M11 | G03, G05 | Resolve grammatical features against a language-scoped registry. Demonstrate alias reuse across two conversations, a genuinely new feature, an ambiguous match and a correction that preserves prior evidence. |
| M13 | — | G01, G04, G07 | Ingest accessible articles and pasted text. Preserve attribution and stable passage locations. Test unavailable extraction, pasted fallback, repeated sentences and reopening a saved passage. Keep the PDF path working. |
| M14 | M12, M13 | G04, G05, G07 | Normalize bounded linguistic analysis from the configured AI and an optional user-configured NLP adapter. Validate source spans, handle malformed or ambiguous results and cache by relevant source and analysis version. Test retries, changed text and unavailable endpoints. Analysis alone creates no learning claims. |
| M15 | M14 | G04, G05 | Compare occurrences with the bank locally. Build a pre-reading preview that distinguishes unassessed lemmas, new forms, senses, expressions, due items and ambiguous uses. Check whole sentences before excluding familiar words. Verify the full bank stays out of inference requests. |
| M16 | M15 | G03, G04 | Surface optional in-reading suggestions with specific reasons. Save a sentence with attribution, links and optional explanation. Reopen its location and confirm that saving it did not register every token. |
| M17 | M15, M16 | G03, G04, G05, G07 | Support editing, selective batch approval, already-familiar entries, declines, filtering and independent vocabulary transfer. Validate stale previews and repeated submissions. Preserve choices on reopen. Specify the selected-item input for card creation in M19. |

### Exit demonstration — Two articles

Register hablar in Article A, save an imperfect example and decline another proposed entry. Prepare Article B with hablábamos, ambiguous hablamos and a new expression made from familiar words. Verify the preview distinguishes these cases and explains a useful review sentence. Correct one association and rerun. Compare with an empty bank. Check that cached linguistic analysis can be reused while recommendations reflect the changed learning state. Export the vocabulary bank and verify it can be used without importing the original articles.

## Phase 3 — Practice across subjects

Keep card content, activity configuration, individual evidence and review decisions distinguishable. Define the result contract with M18 so each mode emits useful data before M23 integrates scheduling.

| ID | Depends on | Goals | Work and completion evidence |
| --- | --- | --- | --- |
| M18 | — | G02, G06, G07 | Implement editable cards, decks, accepted variants, source and knowledge links, reversible direction and activity compatibility. Restore language and mathematics cards including supported notation and image material. Explain unavailable modes for unsuitable answers or insufficient pairs. |
| M19 | M18 | G03, G04, G06 | Create cards manually and from chat, approved vocabulary, saved passages, highlights, notes, topics, sections and whole PDFs. Preview, edit, select and deduplicate. Cancel and resume a multi-section job without duplicating accepted cards. |
| M20 | M18 | G01, G06 | Deliver standard flip, direction, self-assessment, source access and explanation. Deliver shuffled four-pair matching in two columns of four, reversible sides, timed play and continuous untimed Zen boards. Verify mode transitions, timing, stopping and local play without per-match inference. |
| M21 | M18 | G05, G06 | Deliver reversible typing with visible answer spaces, correct input only, first/last hints, skipping and accepted alternatives. Verify accents, multiple words, grapheme boundaries and composition input. Record errors and assistance without retaining unnecessary raw keystrokes. |
| M23 | M19, M20, M21 | G03, G06, G07 | Integrate attempts with shared review. Preserve direction, skill, assistance and outcomes. Verify idempotent retry, review reasons and a mixed session with textbook problems. A matching success must leave an unresolved production difficulty visible. |

### Exit demonstration — One knowledge item, different evidence

Create a card from Article B and another from a mathematics passage. Match familiar answers, reverse direction and use a hint during typing. Inspect the evidence and resulting review recommendation. Confirm that a successful definition match leaves a recorded proof difficulty intact. Restore the session history from an export. Verify that no game requires a model call for each move.

## Phase 4 — Verify the integrated Desktop release

| ID | Depends on | Goals | Work and completion evidence |
| --- | --- | --- | --- |
| M24 | — | G01–G06 | Walk the complete journeys through chat, reader and sidebar. Verify discoverability, keyboard access, corrections, refusal paths, read-only requests and return to the original reading position. Resolve redundant controls and inconsistent scope indicators. |
| M25 | M24 | G03, G04, G07 | Measure context growth, request counts, cache reuse and retries on small and large fixtures. Inspect provider routing and structured-output failures. Label measured tokens, estimates and character counts separately. Record which live paths were exercised. |
| M26 | M24 | G01, G03, G07 | Repeat migration and resilience checks on the full model. Test legacy imports, large banks, broken references, deletion, interrupted updates, duplicate proposals and provider failure. Run applicable repository regression, type, lint and build checks. |
| M27 | M25, M26 | G02, G07 | Refresh the architecture explorer from the verified revision. Trace knowledge, provenance, retrieval, consent, computation, practice and portability. Check source references and distinguish shipped behavior from proposals and unverified paths. |
| M28 | M27 | G01–G07 | Reconcile acceptance evidence with the release candidate. Deliver setup, migration and usage guidance, remaining risks, release recommendation and Mobile transfer specification. Identify any outstanding verification and the smallest next step. |

### Exit demonstration — Release decision

Reproduce all five acceptance scenarios in GOALS.md against the candidate revision. For each, link the fixture, action, expected result, actual result and relevant test or browser evidence. Recheck affected results after fixes. Summarize validation in reports/validation-results.md and the release decision in reports/release-readiness.md. Record shared semantics, Desktop-specific assumptions and unresolved Mobile dependencies in reports/mobile-transfer.md.

A completed assessment may recommend holding release. Identify data-loss risks, unintended writes, scope leaks and failed required journeys prominently. Report environmental limits separately from demonstrated defects. This plan ends with a Desktop release assessment and Mobile handoff. Deployment, Mobile implementation, hosted database changes and donations remain outside scope.
