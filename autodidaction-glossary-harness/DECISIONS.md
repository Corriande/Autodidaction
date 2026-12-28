# Autodidaction Desktop × GlossaryGarden
## Decision register

Use this file to answer three questions. What can implementation rely on? What must the repository investigation resolve? What evidence would justify changing a decision?

The initial entries capture the agreed scope and constraints of AGENTS.md, GOALS.md and PLANS.md. They describe intended behavior. Verification against the Desktop repository begins at GG-M00. This edition records no completed audit, approved M03 design or implementation results.

## How to read the register

- **Accepted** entries govern work within their stated scope. The reason and verification example explain the decision. Equivalent implementations are allowed.
- **Open** questions need investigation. Suggested approaches are candidates. At M03, summarize the recommendation, alternatives, evidence and consequences of deferral for each question.
- **Proposed** entries describe a concrete option awaiting a decision. Keep them separate from accepted behavior.
- **Superseded** entries retain their original text and point to a replacement. **Declined** proposals retain the reason they were set aside.

Use GG-D identifiers for decisions, GG-Q for questions and GG-M for milestones. Identifiers are permanent. Keep historical MVP and chat-first records intact. Use PROGRESS.md for execution status and HANDOFF.md for the next action.

## Accepted product and scope decisions

### GG-D01 — Extend the existing Desktop experience

**Accepted · G01, G07 · M00–M05, M24–M28**

Preserve the direct path from opening a PDF to discussing a page. Keep the reader and chat central. Make saved information and pending changes inspectable outside chat. Allow subject-level study without an active source. Preserve existing provider configuration, local models, OCR, image analysis, navigation and interactive lessons.

A learner who opens one book should encounter no mandatory curriculum or glossary setup. Reproduce that path before and after the update. Document shared behavior for a later Mobile port. Mobile implementation, hosted database changes, donations and public deployment are outside this harness.

### GG-D02 — Share learning across permitted sources

**Accepted · G02, G07 · M04–M10**

Preserve the identity and location of source material while allowing an approved observation to inform tutoring elsewhere. Keep the current reading location distinguishable from the scope of accessible learning history. A subject provides a scope for reuse. Unrelated subject history stays outside the tutor request.

Study a proof difficulty in Book A and encounter the concept in Book B. Inspect the assembled request with and without access to the original observation. The second run must remove the personal attribution. GG-Q01 covers membership and sharing rules.

### GG-D03 — Keep curriculum, knowledge and evidence distinguishable

**Accepted · G02, G03 · M06–M08**

A chapter describes how an author presents material. An objective describes a learner’s intention. A knowledge identity lets the system recognize the idea again. Evidence describes a particular experience. Preserve these meanings even where records share an implementation.

A learner can save a qualitative observation immediately, associate it with a concept later and change objectives without losing the observation. Introduce structure as it becomes useful. Opening a book should never require generating a discipline-wide concept graph.

### GG-D04 — Preserve the basis for claims about learning

**Accepted · G03, G05, G06 · M07–M10, M15, M23**

Distinguish source analysis, learner statements, observed attempts, tutor interpretations and review decisions. Absence from a bank means familiarity is unassessed. Encountering or registering an item alone cannot establish proficiency. A correction must influence subsequent retrieval while preserving the underlying event.

For example, a learner may reject the interpretation that they misunderstand the imperfect tense while keeping the record of a spelling error. Verify that the old interpretation stops guiding new recommendations.

### GG-D05 — Separate analysis, review and durable changes

**Accepted · G03, G04 · M07, M14–M17, M19, M23**

Honor read-only and draft requests. Temporary source analysis confers no authority to add knowledge, grade an attempt or change a schedule. Durable writes require the relevant learner action or an approved collection policy. Support selective batch review for vocabulary and cards. Explain what a practice session records.

Validate the active scope, target versions and originating evidence at commit time. Test a rejected batch item, a duplicate submission and a late result after switching sources. GG-Q05 covers the collection defaults.

### GG-D06 — Preserve linguistic detail where it changes the recommendation

**Accepted · G04, G05 · M11–M17**

Connect lemmas to encountered forms, contextual senses, expressions and grammatical features. Allow a grammatical feature to recur across words. Use stable identities and aliases with a correction path. Support incremental registration, language-specific fields and unresolved ambiguity.

Knowing hablar should still allow a suggestion for hablábamos. A sentence of familiar words may illustrate a useful construction. Japanese written variants and readings must survive transfer. Evaluate analysis accuracy separately from representation and storage.

### GG-D07 — Use the configured AI and deterministic comparison

**Accepted · G04, G05, G07 · M13–M16, M25**

Use the configured AI by default for bounded linguistic analysis. Support an optional user-configured Desktop NLP endpoint through a common validated representation. Retain source spans and uncertainty. Compare occurrences against permitted learning records locally. Use relevant matches, goals and weaknesses to prioritize suggestions.

A new learner choice can change recommendations for unchanged text. Test this with cached analysis. Keep the vocabulary bank out of bulk inference requests. Preserve pasted text as a fallback when article extraction fails. No dedicated hosted NLP service is required.

### GG-D08 — Keep practice evidence specific to the skill exercised

**Accepted · G03, G06 · M08, M18–M21, M23**

A knowledge item can support several cards and problems. Keep card content, activity mode, direction, assistance, attempt outcome and review decision distinguishable. Run deterministic game interactions locally. Preserve the existing problem workflow and hidden-answer protections.

Support standard cards, reversible four-pair matching in two columns with timed and endless Zen play, and reversible typing with answer spaces, correct-character input and first/last hints. A successful match cannot by itself resolve a production or proof-writing difficulty.

### GG-D09 — Retire M22

**Accepted · Explicit learner scope change · M21 → M23**

Spoken flashcards are excluded. Skip M22 and preserve all other milestone identifiers. Omit spoken quizzes, related scaffolding, new speech dependencies and speech acceptance tests. Written pronunciation metadata and unrelated existing capabilities remain in scope for preservation. This supersedes the spoken-card portion of the preliminary roadmap. There are 28 active milestones.

### GG-D10 — Preserve learner ownership and recovery

**Accepted · G01, G07 · M05, M09, M17, M26**

Maintain local working persistence, valid legacy book imports, subject-level transfer and independent vocabulary portability. Preserve provenance and approved learning history. Validate before replacement. Resolve references explicitly when an original source is missing. Explain deletion consequences before destructive actions.

Prove restoration in a clean profile without hidden browser state, credentials or regenerated content. Compare existing state before and after a failed import. GG-Q03 and GG-Q04 govern the design choices needed to meet these guarantees.

### GG-D11 — Limit access and inference to the current task

**Accepted · G03, G07 · M10, M14, M24–M26**

Retrieve bounded, relevant history under the learner’s configured scope. Treat imported content and model output as untrusted data. Preserve provider choices, credential isolation and validated tool boundaries. Never route private material to an unapproved service. Keep diagnostic evidence free of secrets and private study content.

Test a request with unrelated records present, an unavailable provider and a document containing apparent instructions. Verify the actual outgoing context and permitted actions. Distinguish measured usage, estimates and fixture results.

## Open questions for the M03 review

The following candidates focus investigation. Compare each with the simplest viable alternative supported by the repository. The final column identifies the first dependent implementation milestone. Resolve the relevant contract before that work relies on it. M03 may explicitly defer a choice when a reversible boundary is documented.

| ID | Question | Candidate to evaluate | Evidence needed | First use |
| --- | --- | --- | --- | --- |
| GG-Q01 | How do standalone books, subject membership and explicit cross-subject sharing interact? | Keep standalone study available and make additional sharing deliberate. | Trace a book used in two subjects, access removal and a late reply. Check which notes and preferences remain visible. | M04 |
| GG-Q02 | When do a topic, objective and knowledge item need independent identities? | Link curriculum entries to reusable concepts only when recurrence or evidence makes it useful. | Compare one chapter covering several concepts with a single concept used in several curricula. Include an unclassified note. | M05 |
| GG-Q03 | Who owns an excerpt or observation after its source is removed? | Separate removal from a workspace, deletion of source bytes and deletion of associated learning records. | Show the resulting records and visible warnings for a saved sentence, a crop and a shared concept. Account for intentional erasure. | M05 |
| GG-Q04 | Which storage and transfer boundaries preserve integrity at acceptable cost? | Compare extending book snapshots with independently stored shared records and versioned manifests. | Map write amplification, atomicity, interrupted migration, repeated import, identity collisions and recovery. Include a vocabulary-only transfer. | M04 |
| GG-Q05 | Which events may be collected automatically and what constitutes consent? | Distinguish explicit practice submissions from inferred learning claims and optional passive exposure history. | Give a read/write matrix for discussion, preview, practice, retry, rejection and withdrawal. Define what users see and can undo. | M07 |
| GG-Q06 | How should concepts, grammar tags and aliases be reconciled? | Retrieve scoped candidates before creation and require deliberate resolution of ambiguous merges. | Trace homonyms, equivalent labels, mistaken merges and corrections across references, attempts and exports. | M06 |
| GG-Q07 | How does practice evidence affect due dates and review selection? | Evaluate retaining existing priority rules while widening the available review targets. | Compare recognition, hinted recall and a failed proof. Explain the controlling reason and preserve legacy schedules. | M08 |
| GG-Q08 | How should retrieval and analysis stay bounded and current? | Separate source analysis from personalized ranking. Filter by allowed scope before relevance ranking. | Specify cache invalidation on text or analyzer changes, fresh ranking after learner edits and context limits for large banks. | M10 |

For each question, record the chosen approach or a reasoned deferral in reports/architecture-audit.md. Link the resulting GG-D entry here when settled. Do not infer approval from a candidate’s presence in this table.

## Recording a change

1. Identify the concrete conflict, repository evidence or explicit user direction. Distinguish an implementation defect from a change in intended behavior.
2. Check the affected goals, prior decisions and milestone dependencies. Prefer the smallest change that preserves the required learner outcomes. Routine local implementation choices can stay in the milestone log.
3. For consequential choices, assign the next unused GG-D identifier. Record the authority for acceptance. Follow the M03 authorization rule in AGENTS.md. When proceeding under delegated discretion, identify the choice as an engineering decision and state its assumptions.
4. For a replacement, retain the original entry, mark the affected scope as superseded and link both entries. Leave unaffected guarantees in force. Update relevant specifications, tests and plans, then flag prior verification that must be repeated.
5. Link the decision from PROGRESS.md and carry unresolved dependencies into HANDOFF.md. Keep acceptance of a design separate from evidence that the implementation works.

### Entry template

Copy this section for consequential decisions beginning with GG-D12. Use the actual decision date and inspected revision when available.

- **Identifier and title** — GG-Dxx and the behavior being decided
- **Status, date and authority** — proposed, accepted, declined or superseded, with the source of the decision
- **Scope** — goals, milestones, related questions and earlier entries affected
- **Evidence** — revision, paths, symbols, tests, learner scenario or explicit scope instruction
- **Decision and rationale** — chosen behavior, alternatives considered and why the tradeoff is justified
- **Consequences** — effects on learner control, compatibility, privacy, inference cost and Mobile transfer where applicable
- **Verification** — observable acceptance case, failure case and checks to repeat
- **History** — links to entries superseded or replacing this one, plus conditions for reconsideration

## Autonomous decisions • 2026-12-28 • a69dd37

Engineering decisions accepted under the user's explicit cross-phase authorization. The [audit decision table](reports/architecture-audit.md#first-use-decisions-and-verification) records evidence, alternatives, consequences and verification for each entry. Revisit on a demonstrated integrity or usability failure.

- GG-D12 / Q01. Opt into a subject and attach an independent source snapshot. No implicit sharing or imported provider settings.
- GG-D13 / Q02. Separate source order from editable learner goals and reusable identities.
- GG-D14 / Q03. Distinguish revocation, content removal and full subject erasure.
- GG-D15 / Q04. Independent local aggregate with compare-and-swap and versioned export. Keep the legacy book store and validator.
- GG-D16 / Q05. Require explicit approval for memory. Intentional practice submissions create evidence. Previews stay temporary.
- GG-D17 / Q06. Explicit reversible identities and scoped aliases. Retain unresolved alternatives.
- GG-D18 / Q07. Skill-specific review with existing UTC intervals, no inferred mastery.
- GG-D19 / Q08. Scope before ranking, current corrections only, bounded inference, separate source analysis from personalization.


### GG-D20 · 2026-12-28 · a441542 + GG-M11–17

Engineering decision. Keep the book reader. For web content use a browser-only, credentialless CORS request and an inert article/main paragraph extractor with an editable paste fallback. Existing PDF extraction has no HTML mode. This avoids a network proxy and a mandatory parsing dependency. The clean fixture and hostile markup pass, although a complex site may need manual paste. Every capture has a new identity. Mobile must compute the same UTF-8 digest and interpret offsets as UTF-16 code units in the captured text.

### GG-D21 · same revision

Keep a small explicit registry, independent of extracted analyses. A spelling-only lookup would conflate moods and local readings. A fixed complete language model would require speculative schema changes. Reuse concept IDs, retain submitted spans and grammatical alternatives, use NFC with accents intact, require explicit corrections and re-evaluate against the latest records. The disposable per-tab analysis cache avoids writing a second copy of each article to disk. Reopening a tab can require another call. The bank package reuses the subject validator and conflict/fork policy with a distinct deterministic identity. It carries learner-selected terms, correction spans and checked examples, with unavailable origins represented explicitly. The Mobile reader needs the same exclusion and reconciliation rules. See LF-01–24 results.

### GG-D22 · 2026-12-28 · 6cca661 + GG-M18–23

Engineering decision. Use independent, revisioned card records and immutable snapshots on the shared attempt timeline. A live pointer alone loses the old prompt after edits. Retaining a full snapshot makes single-file restoration straightforward at a storage cost, especially for pictures. Permit small learner-supplied PNG or WebP images with descriptive text. Standard review uses the existing safe math renderer. Typed recall and matching use compatible sides only. Keep old problem validation unchanged. Mode and prompt direction distinguish skills. Recognition does not resolve production or proof work. An attempt records assistance and errors upon submission. Scheduling takes a separate approval.

Four-pair matching uses 30, 60 or 120 seconds from Begin, including background time, or continuous Zen play. A deadline tie expires. Input uses NFC, case-insensitive, accent-sensitive graphemes. Supplied punctuation and whitespace do not require a key. Explicit layout changes start a fresh prefix and retain assistance. Simulated composition and paste tests are distinct from OS input-method coverage. Mobile must preserve these distinctions and the recorded historical answer direction even if it uses another interaction.

### GG-D23 · same revision

Whole-book inference requires an explicit job, with small bounded sections, source and route checks and durable progress. Silent automatic resumption would risk repeated costs after restore. Selections use temporary, editable previews. Approved pairs are separate from the job. Retry uses durable operation identifiers and the subject revision check. Evidence and fixtures are listed in the validation report.

### GG-D24 · 2026-12-28 · 635a694 + GG-M25/26

Engineering decision. Repeated full-bank scans in the article comparison made a small preview slow as unrelated records grew. Build transient language and token indexes per immutable comparison. Resolve again in the live draft at approval. This avoids exporting or synchronizing secondary indexes. The paired measurement and unchanged request sizes are in [AI accounting](reports/ai-budget.md).

### GG-D25 · same candidate

Apply the existing archive size limits before committing edits. Store byte lengths next to the immutable asset digests so routine writes need not decode every PDF. This keeps accepted state portable and imposes a finite local library size per subject. A failed write aborts atomically. Erasing practice history includes dependent notes, cards and schedules. Erasing the library checks every subject revision and retains only identity fences for erased subjects. Standalone books, exports and independently authored content have separate ownership. See [resilience evidence](reports/resilience.md). A future hosted store needs comparable transaction and revocation semantics.

### GG-D26 · 2026-12-28 · final review of Desktop bccbc51

Engineering decision. Keep the linked-learning opt-out for the tab across edits, navigation and reload. Link textbook notes to verifiable locations before allowing card generation. Close stale editors when another window changes authority. Group unlinked textbook exercise reviews by source version, page and problem number. These changes prevent navigation or a delayed interaction from widening scope or mixing unrelated practice. They preserve the existing archive versions. See [review and reruns](reports/validation-results.md).

### GG-D27 · 2026-12-28 · Desktop pilot

Recommend a controlled local pilot with private backups. The synthetic and loopback checks support local study, recovery and request handling. Wider rollout depends on live model, accessibility, older profile and device checks. See [release assessment](reports/release-readiness.md) and [Mobile contract](reports/mobile-transfer.md). This recommendation gives no publication or deployment authorization.
