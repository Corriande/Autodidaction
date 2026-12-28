# Autodidaction Desktop × GlossaryGarden

## Mission

Extend the existing chat-first Desktop application so that learning from one source improves the learner’s next encounter with the same knowledge elsewhere. Demonstrate this with two mathematics textbooks and two Spanish articles. Keep opening a single PDF and starting a conversation straightforward.

Preserve the reader and conversation as primary learning surfaces. Use the sidebar for navigation, configuration and inspection. Let learners inspect, correct and use their learning state without having to maintain a formal knowledge hierarchy.

## Scope and location

This file governs the GlossaryGarden initiative. Paths below are relative to the directory containing this file. When installed alongside the Desktop project, read applicable repository instructions and preserve existing project files and unrelated working changes. Keep this harness separate from historical plans and logs. When launching from the repository root, explicitly include this document in the task instructions.

Work on Desktop. Document the shared domain semantics and Mobile transfer requirements. Mobile implementation, hosted database changes, donations and public deployment are outside this initiative.

**Spoken flashcards are excluded.** M22 is retired. Move directly from M21 to M23. Do not implement or scaffold spoken quizzes, introduce speech dependencies for cards, or require speech tests. Preserve unrelated existing capabilities. Written readings and pronunciation metadata remain valid vocabulary data.

## Start or resume a session

1. Confirm the requested scope, repository root, branch, revision and working changes. Identify the project’s package manager and actual validation commands. Preserve the learner’s files and use isolated fixtures for testing.
2. Read GOALS.md and the relevant part of PLANS.md. Check PROGRESS.md and HANDOFF.md for the last verified milestone, pending checks and next action. Consult relevant entries in DECISIONS.md.
3. Load the active phase document and only the architecture and evaluation sections needed for the task. Check the implementation, tests and schemas before relying on an earlier report. Treat the architecture explorer as a snapshot. Record discrepancies with file and symbol references.
4. Reconcile handoff claims with the working tree. Resume at the first unmet acceptance criterion within the authorized scope. If a document is missing, continue work supported by the available instructions and identify any specific decision or acceptance criterion that cannot be recovered.

Use GG-M00 through GG-M28 in logs and reports to distinguish this sequence from the historical MVP and CF0–CF5 redesign. There are 28 active milestones.

| Phase | Milestones | Instructions | Required outcome |
| --- | --- | --- | --- |
| 0 | M00–M03 | development/00-investigation.md | Repository audit, affordance analysis, proposed domain model and migration plan |
| 1 | M04–M10 | development/01-generalized-learning.md | Cross-source tutoring and portable learning history |
| 2 | M11–M17 | development/02-glossary-acquisition.md | Personalized preparation and reading across articles |
| 3 | M18–M21, M23 | development/03-flashcards-and-practice.md | Standard cards, matching, typing and shared review evidence |
| 4 | M24–M28 | development/04-integration-and-release.md | Integrated validation, updated explorer, release assessment and Mobile transfer specification |

## Investigation and review

For the initial investigation, trace one existing study interaction from the reader through prompt construction, tool execution, consent, persistence, retrieval and restoration. Identify where book identity constrains each operation. Separate verified behavior, design intent, inferred limitations and proposals. Include paths, symbols, baseline results and unresolved questions.

Evaluate simpler ways to achieve each new affordance. Explain which existing structures can be reused, which assumptions must change and which decisions affect portability or learner control. Test the proposed model on paper against both cross-source scenarios before committing to schemas.

At M03, deliver the design and migration proposal for the planned human review. Keep Phase 0 limited to investigation, baseline validation and documentation. Proceed into implementation when the user authorizes it, including through an explicit instruction to run across the checkpoint. Record the decision and any revisions. Later phase boundaries are verification points. Continue through authorized work without asking for routine implementation choices.

## Product and data rules

- **Separate source facts from learner knowledge.** Preserve source identity, locations and original wording. Distinguish extracted text, AI analysis, learner statements, observed attempts, interpretations and scheduling decisions. Keep temporary analysis separate from approved memory.
- **Keep knowledge reusable.** Support stable identities, aliases and multiple source occurrences. Preserve a path back to evidence. Avoid automatic merges based on names alone. A learning goal may span sources, and one source may support several goals. Allow learning without a current PDF.
- **Grow structure as needed.** Reuse existing concept and grammar identifiers before proposing additions. Keep free-form observations useful. Avoid generating a complete discipline taxonomy or conjugation inventory as a prerequisite for study.
- **Respect uncertainty.** Missing records indicate unassessed knowledge. Exposure, registration, recognition, production and application carry different evidence. Preserve ambiguous analyses. Check familiar lemmas for unfamiliar forms, senses, expressions and useful grammar in context.
- **Bound tutor context.** Retrieve relevant evidence within the learner’s permitted scope. Preserve local source context, exclude unrelated history and avoid sending entire knowledge banks to a model. Keep analysis independent of personalized tutoring wherever feasible.
- **Separate inference from application logic.** Default to the configured AI for linguistic analysis. Normalize and validate results from optional NLP adapters. Perform identity lookup, record validation, game mechanics and persistence locally. Keep cards separate from knowledge identities and attempts separate from mastery judgments.
- **Preserve agency.** Keep discussion, preview and commit distinct. Honor read-only requests. Require the applicable explicit action or approved collection policy for durable changes. Support selective batch approval. Revalidate scope, versions and evidence at commit time. Prevent duplicate writes on retry and stale replies after a source switch.

## Integrity and privacy

Preserve existing Desktop provider choices, local model and OCR capabilities, interactive lessons, practice restrictions and hidden-answer behavior. Treat documents, imported records and model output as untrusted input. Use validated tool arguments and bounded declarative activities. Never execute model-supplied code. Do not silently switch providers, enable paid services or forward private material to unrelated endpoints. Keep credentials out of learning records, exports, prompts and logs.

Maintain local working persistence and compatibility with valid legacy .autodidaction bundles. Validate before replacement. Preserve record identity, source provenance and learner-approved history across migration. Define ownership and deletion behavior for shared records before implementing destructive operations. Ensure failed imports and interrupted updates leave recoverable state. Test restoration without credentials, prior browser state or regenerated AI content.

## Milestone execution and evidence

1. Identify the learner-visible outcome, prerequisites, affected contracts and smallest useful test. Establish baseline failures separately.
2. Implement the active scope incrementally. Reuse established services where practical. Keep unrelated refactoring out of the change.
3. Run focused checks during development. Exercise visible behavior in a browser when applicable. For persistence changes, verify write, reload and clean-profile restoration using disposable data. Include failure, rejection and retry paths.
4. Run applicable integration, type, lint, build and regression checks at phase boundaries. Preserve meaningful tests. Document a superseded behavior and its replacement evidence before changing a conflicting expectation.
5. Use deterministic provider and source fixtures for repeatable checks. Report live-provider results separately as passed, failed or unverified. Continue independent work when external credentials or services are unavailable.
6. Update PROGRESS.md with milestone, status, affected modules, commands, outcomes and outstanding criteria. Keep HANDOFF.md concise with the current revision, relevant uncommitted changes, blockers and next concrete action. Record durable decisions and explicit supersessions in DECISIONS.md.

Mark a milestone complete only when its required outcomes have evidence. Identify blocked dependencies precisely and continue independent authorized tasks. Preserve the distinction between implementation completion and release readiness.

## End-to-end release checks

- **Mathematics.** A difficulty with proving linear independence in one book informs tutoring in a second. Both sources remain traceable after export and clean import. An unrelated subject contributes no private context.
- **Language.** Approved learning from one Spanish article changes suggestions in a second. A familiar lemma with a new usage remains discoverable. Declined suggestions leave no durable learning record.
- **Practice.** Language and mathematics cards work in compatible modes. Matching supports four pairs, timed and endless Zen play, and reversed columns. Typing supports reversed direction, answer spaces, correct-letter input and first/last-letter hints. Retried submissions preserve a single attempt. Recognition alone cannot clear a production weakness.
- **Continuity.** Legacy books and existing workflows survive migration. The architecture explorer and Mobile transfer report describe verified behavior, limitations and open decisions. Report remaining release risks explicitly.
