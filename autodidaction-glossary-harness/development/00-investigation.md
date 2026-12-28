# Phase 0 — Investigate Autodidaction Desktop

## Assignment

Run GG-M00 through GG-M03 in order in the Desktop checkout. Determine the smallest change that lets learning from one source improve tutoring in another while preserving standalone study and learner control. Deliver a repository-grounded proposal that the learner can evaluate before implementation.

**Primary output** is reports/architecture-audit.md relative to the harness root. Build it incrementally. Maintain PROGRESS.md and HANDOFF.md at each milestone. Use DECISIONS.md for consequential proposals and decisions, preserving the distinction between them. Keep the original architecture explorer available as a historical reference.

Phase 0 covers inspection, baseline validation and documentation. Leave application code, persistent schemas, dependencies, tests and production data unchanged. Use existing checks, disposable profiles, synthetic materials and temporary local analysis where useful. Do not implement the proposed design to prove that it works. Record a test plan for behavior that cannot yet be exercised.

## Starting or resuming

1. Follow AGENTS.md and the applicable repository instructions. Read GOALS.md, Phase 0 of PLANS.md, the current checkpoint and the latest relevant execution record. On resumption, verify the recorded revision and unfinished changes.
2. Identify the Desktop project root separately from the harness directory. Confirm the project contains source, manifests and tests. If only historical documentation is available, prepare the report structure and identify the missing checkout. Leave repository-dependent findings unverified.
3. Use one report throughout the investigation. Add the inspected revision and a stable heading for each finding. Link to existing traces from later sections. Avoid repeatedly reconstructing the same call chain.
4. Open a progress record when work begins. Advance a milestone only when its exit evidence is present. Track unavailable live capabilities separately from failures in deterministic tests.

| Milestone | Main question | Read when needed |
| --- | --- | --- |
| GG-M00 | What works today, and where does book identity constrain it? | architecture/05-ai-and-context.md and architecture/06-persistence-and-portability.md, baseline sections |
| GG-M01 | What can the learner and tutor actually do? | architecture/00-design-philosophy.md and architecture/01-learning-affordances.md |
| GG-M02 | Which structures enable the missing actions at the lowest cost? | architecture/02-shared-domain-model.md through architecture/06-persistence-and-portability.md, relevant sections |
| GG-M03 | What should change first, and how will we protect existing work? | DECISIONS.md, PLANS.md and the accumulated findings |

## GG-M00 — Establish the baseline

### 1. Identify the build under investigation

From the Desktop checkout, record the results of the following commands or their repository equivalents.

```sh
git rev-parse --show-toplevel
git branch --show-current
git rev-parse HEAD
git status --short --branch
```

Identify the package manager, workspace boundaries, relevant runtime versions, lockfile and available commands from repository files. Check the scope and side effects of scripts before running them. Preserve existing changes. If the checkout differs from the explorer snapshot, state both revisions where available.

### 2. Run the existing checks

Find the project’s established type, lint, unit, integration, browser and build checks. Run applicable checks with isolated fixtures. Record working directory, exact command, result, counts where available and a short explanation of any failure. Distinguish baseline failures, unavailable prerequisites and checks the repository does not provide.

Use the deterministic tutor first. Keep real authentication, local provider availability and external service verification separate. Never infer success from a historical test count. When a check cannot run, identify what can still be established from code and which observable behavior remains unknown.

### 3. Trace a complete study turn

Use a disposable PDF with a definition and an exercise. Select the definition, ask for a discussion with the answer hidden, draft a learning note and approve it through the supported path. Restore the session. Repeat the relevant part with approval declined. If the exact path differs, document the actual action sequence.

| Trace point | Find and record |
| --- | --- |
| Reader | Selected location, visible page, study cursor, active exercise and any precedence rules |
| Chat entry | Captured book or workspace, local command routing, saved user turn and asynchronous ownership |
| Prompt | Context eligibility, truncation, prior messages, preferences and answer protection for text and images |
| Provider and tools | Actual outgoing fixture payload, tool permissions, result bounds, retry behavior and where inference runs |
| Approval | Originating proposal, reviewed values, scope checks, duplicate prevention and effect of declining |
| Persistence | Records written together, assets touched, working revision and visible result after reload |
| Portability | Export the fixture and import into a separate clean profile. Verify the original source, approved note and exercise state without provider access. |

For each point include a path and symbol, the observed input and outcome, and a test or reproduction method. Keep raw private payloads out of the report. Where a step is inferred from code, label it accordingly.

### 4. Inventory book dependencies

Search outward from the traced handlers, validators, repository methods and selectors. Inspect preferences, notes, highlights, practice, review, tools, active-state pointers, deletion, import and export. Include direct book identifiers and indirect assumptions such as mandatory page numbers, one active reader or a lookup that searches only one snapshot.

For each dependency describe what the restriction protects. A physical page bound can preserve provenance while a mandatory page on every learning objective can impede source-free study. Classify each as preserve, extend, investigate or candidate for removal. Record discrepancies with the explorer and separate planned features from reachable behavior.

**Exit evidence:** a reproducible baseline, the study-turn trace, a book-dependency inventory and a preservation checklist. Identify the exact boundary of any unverified behavior. Link the report section from GG-M00 in PROGRESS.md.

## GG-M01 — Investigate learning affordances

Use the four journeys in architecture/01-learning-affordances.md. For each, compare the learner’s intended action with the information and authority actually available to the tutor.

| Journey | Paired probe | Question the comparison should answer |
| --- | --- | --- |
| Standalone study | Discuss and draft, then explicitly save | Which records change at each step? Does a lookup start an exercise or reveal an answer? |
| Two textbooks | Ask about the same proof with and without access to an earlier note | Can the tutor retrieve useful evidence without exposing unrelated history? |
| Article preparation | Compare an empty bank with a registered lemma and one grammar weakness | Where can source analysis be reused, and where must personal ranking change? |
| Source-free review | Inspect a due item, then intentionally begin practice | Can the learner see why it is due without mutating the schedule or opening a book? |

For each route, record the entry point, visible target, input available to the tutor, allowed operations, actual writes, feedback and return path. Use reachable, partial, absent or unverified as defined in the affordance guide. For future behavior, trace the nearest supported path and mark the precise missing step. Keep proposed walkthroughs separate from runtime evidence.

Produce a read/write matrix covering chat history, reader state, temporary analysis, approved memory, attempts and schedules. Include rejection, retry, correction and a late reply after a source switch. Explain when an action is discoverable only through a particular phrase or requires the learner to supply context already held by the application.

Identify simplifications before adding features. Compare exposing an existing action, passing a better reference, sharing an existing record or removing a redundant confirmation. Preserve safeguards that prevent unintended changes. Rank findings by learner consequence and implementation dependency.

**Exit evidence:** four paired journeys, the authority matrix, the highest-impact gaps and at least one concrete simplification to evaluate or a reason none was supported.

## GG-M02 — Compare candidate architectures

Begin with the smallest plausible extension of the verified implementation. Evaluate independent shared records alongside book-specific state. Consider a broader repository redesign when the evidence justifies its migration cost. Document why any candidate was eliminated.

### Common fixtures

Use the same examples for every viable candidate. Assign synthetic identifiers so the reader can follow references across diagrams, transactions and exports.

- **Mathematics.** Save an initially unclassified note in Book A about setting up an independence proof. Link it later to a concept also encountered in Book B. Correct the difficulty after an attempt. Remove access to Book A while a suggestion is pending. Trace what remains visible, retrievable and exportable.
- **Spanish.** Register hablar in Article A. In Article B encounter hablábamos, ambiguous hablamos and a familiar word in a new expression. Save one sentence, decline a card and retry the batch. Transfer the bank without the article and explain which evidence remains usable.
- **Continuity.** Open a standalone legacy book without a subject. Preserve an in-progress exercise, a review reason and a crop. Walk through a failed migration and recovery. Include a case where no new concept is needed.

### Compare the costs and guarantees

For each candidate, sketch the before-and-after data flow from learner action to authorized write, future retrieval and clean restoration. Map every proposed responsibility to an existing symbol, an extension or a gap. Distinguish authoritative records, derived indexes, temporary results and portable copies.

| Dimension | Evidence to compare |
| --- | --- |
| Identity and scope | A shared concept with two source occurrences, an unrelated homonym, an unclassified note and revoked access |
| Learning authority | What the learner approves, what an activity records and how a correction affects future assistance |
| Persistence | Records and assets touched by a note, a vocabulary batch and an attempt. Include concurrent updates and interrupted writes. |
| Portability | Legacy import, subject export, vocabulary-only export, collisions, replay and intentionally omitted origins |
| AI context | Exact evidence needed for one textbook hint and one article preview. Include filtering, cache invalidation, repeated inference and provider boundaries. |
| Change surface | Existing modules affected, tests preserved, new dependencies, rollback cost and implications for a later Mobile port |

Measure current behavior where feasible. Label proposed operation counts or costs as estimates and identify the assumptions behind them. Avoid assigning benchmark numbers to unbuilt designs. Reject a design that cannot preserve a required guarantee unless a specific mitigation is included. Explain what a more expensive design would enable that the minimal one cannot.

**Exit evidence:** comparable alternatives, common traces, a recommended design, its strongest drawback and the evidence that would justify revisiting it. Include the ownership and reference map needed for migration planning.

## GG-M03 — Prepare the review and implementation handoff

Begin the report with a one-page decision summary. Describe the change in learner-visible terms, the smallest viable design, what remains unchanged and the principal migration risk. Link the supporting evidence. Identify which choices require resolution before M04 and which can be deferred safely.

### Decision coverage

For every row, provide a recommendation, alternative, relevant finding, consequence, verification case and status. For a deferral, state the reversible boundary and latest decision point. Reconcile these first-use milestones against DECISIONS.md if the plan changes.

| Question | Review artifact | First use |
| --- | --- | --- |
| GG-Q01 | Subject membership, permitted reuse and revocation diagram | M04 |
| GG-Q02 | Example separating a source heading, objective and recurring concept | M05 |
| GG-Q03 | Effects of unlinking, removing content and erasing learning history | M05 |
| GG-Q04 | Storage comparison, transaction boundaries and recovery sequence | M04 |
| GG-Q05 | Collection and consent matrix for previews, practice and corrections | M07 |
| GG-Q06 | Alias resolution, ambiguous matches, deliberate merge and repair | M06 |
| GG-Q07 | Review reasons for assisted recall, successful recognition and failed proof | M08 |
| GG-Q08 | Proposed request budgets, overflow handling and cache invalidation cases | M10 |

### Migration and validation plan

1. Inventory every verified legacy format and supported writer. For each, identify fixtures, preserved semantics, defaults and unsupported inputs. Distinguish opening an old bundle from upgrading an existing local library.
2. Sequence incremental storage and validation changes alongside M04–M08. Specify the smallest testable change, dependencies, compatibility checks and recovery action for each step. Reserve M09 for combined validation.
3. Show how a failed import leaves the existing library intact. Address interruption before and after commit, repeated imports, stale approvals, missing assets and conflicting identities. Explain how users can recover existing work.
4. Map the five GOALS.md acceptance scenarios to deterministic fixtures, browser checks and any separate live-provider verification. Include the M10 two-book comparison, M17 independent vocabulary transfer and M26 full regression pass.
5. List any necessary change to the milestone sequence with the dependency or observed barrier that justifies it. Keep M22 retired under GG-D09. Document shared Mobile semantics without modifying Mobile code, hosted storage or deployment configuration.

### Review checkpoint

Verify the report demonstrates three distinct outcomes. One approved observation can help in another source. An unrelated or inaccessible observation stays private. A correction changes the next recommendation. Clearly label which outcomes have been observed in the current product and which were demonstrated through design walkthroughs.

Update the M03 review section in PROGRESS.md and the current snapshot in HANDOFF.md. Record the inspected revision, report path, unresolved questions, authorization scope and next concrete action. Review the working diff for unexpected application changes. Preserve pre-existing edits.

Delivery of the review package and permission to implement have separate statuses. Follow AGENTS.md. If authorization already explicitly covers the transition, record its source, resolve the necessary decisions within that authority and continue to the first eligible M04 action. Otherwise present the recommendation and the consequential choices for review, then stop at the checkpoint. Never mark a proposal accepted solely because the investigation is complete.

**Exit evidence:** reports/architecture-audit.md contains the baseline, observed journeys, before-and-after flows, comparison, all eight decision dispositions, migration and validation plan, risks and Mobile implications. The progress tracker and handoff agree on the next action. No Phase 0 finding depends on an undocumented change to Desktop.
