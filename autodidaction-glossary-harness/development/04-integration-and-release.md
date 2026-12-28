# Phase 4 — Integration, validation and release assessment

## Assignment

Run GG-M24 through GG-M28 on the integrated Desktop application. Resolve failures in the agreed workflows, establish what the candidate actually supports and provide a release recommendation that another person can reproduce. Deliver an updated architecture explorer and a transfer specification for Mobile.

This phase ends with an assessment. Publishing, deploying, changing hosted infrastructure, implementing Mobile and adding donations remain outside scope. Preserve GG-D09. M22 is retired and spoken flashcards are excluded.

### Entry and evidence

Read AGENTS.md, the Phase 4 plan, the current progress record and handoff. Confirm the Phase 3 exit. Locate the baseline audit, reviewed decisions, fixture builders and prior validation results. Use the applicable evaluation documents as they become available.

| Milestone | Depends on | Goals | Required result |
| --- | --- | --- | --- |
| GG-M24 | Phase 3 exit | G01–G06 | Complete learner journeys across chat, reader and sidebar |
| GG-M25 | GG-M24 | G03, G04, G07 | Reproducible measurements of inference, routing and retrieval behavior |
| GG-M26 | GG-M24 | G01, G03, G07 | Recovery, compatibility, regression and build evidence |
| GG-M27 | GG-M25, GG-M26 | G02, G07 | Explorer reconciled with the verified implementation |
| GG-M28 | GG-M27 | G01–G07 | Release decision, learner guidance and Mobile transfer specification |

Identify the candidate by revision, relevant uncommitted changes, build configuration and fixture versions. Record platform, browser, provider route and clock controls when they influence a result. Use disposable profiles and synthetic material. Compare against the GG-M00 baseline. State when an older result cannot be reproduced.

Maintain one evidence index in reports/validation-results.md. Give each run an identifier and record scenario, candidate, fixture, action or command, expected and observed behavior, status and supporting artifact. Use Passed, Failed, Blocked or Unverified. Distinguish deterministic fixtures, browser observations and live provider results. Preserve evidence of a failure when recording the successful rerun.

GG-M25 and GG-M26 may proceed independently after GG-M24. If a fix changes a shared path, invalidate affected evidence in both tracks. Recheck the impacted journeys before advancing. Continue independent work when an optional live connection is unavailable.

## GG-M24 — Integrate the learner experience

**Outcome.** A learner can move from reading to conversation, deliberate study and back without losing the passage, confusing the active subject or accidentally changing learning history.

Run each journey below against the candidate using the fixtures from Phases 1–3. Start from a clean, documented state. Where a choice can be made through either chat or a direct control, exercise both routes in separate runs.

| GOALS.md scenario | Main run | Control or recovery run |
| --- | --- | --- |
| 1. Two mathematics books | Ask for a first step on the polynomial proof in Book B. Inspect the earlier observation and open its original passage in Book A. Return to Book B. | Exclude the earlier evidence and repeat. Check the outgoing request, personal attribution and hidden solution. |
| 2. Two Spanish articles | Register hablar, save the imperfect example and decline brújula in Article A. Prepare Article B and inspect the new form, ambiguous use, expression and review sentence. | Compare with an empty bank. Hide annotations, save only a sentence and verify that its component words were not registered automatically. |
| 3. Correction and practice | Correct a grammar association, revisit the passage, match the word and use a hint during reverse typing. Inspect the resulting review reason. | Interrupt acknowledgment and retry. Confirm one recorded attempt for each distinct submission and no unsupported claim of unaided recall. |
| 4. Portability and isolation | Import the legacy book, add shared learning and restore the export in a fresh profile. Follow both source references and inspect the correction and due reason. | Attempt a damaged import into a populated profile. Compare records and active selection before and after. Check every provider request for unrelated history. |
| 5. Continuity | Open a standalone PDF, ask a question, draft a note without saving and resume reading. Then open review without an active book. | Disable the optional NLP service. Verify both journeys remain usable and no unapproved provider receives the material. |

Check navigation by keyboard, visible focus, accessible labels, text scaling, narrow Desktop layouts and return of focus after a dialog closes. Inspect loading, empty, unavailable, cancellation and error states. Verify that progress feedback distinguishes a partial analysis from a completed search with no suggestions. Confirm that a learner can find the original source and correct the basis of a recommendation.

Record friction as a reproducible action and consequence. Prefer repairing the existing route before adding controls. Prioritize incorrect scope, unintended persistence, inaccessible actions and lost position. Recheck affected chat and direct paths after fixes.

**Exit evidence.** Link all five journeys and paired controls, including observed writes and restoration where applicable. Mark gaps precisely. Keep failed required criteria open.

## GG-M25 — Evaluate AI behavior and inference cost

Use architecture/05-ai-and-context.md and the adopted GG-Q08 limits. Measure the whole interaction from learner action through final response, including local operations, analysis segments, tool calls, follow-up inference and retries.

1. Inventory configured routes and capabilities from the candidate. Identify where extraction, OCR, vision, NLP, tutoring and search actually execute. Record which material crosses each boundary. Use authorized connections only.
2. Run a fixed textbook question and a fixed article preparation request. Grow the unrelated bank while keeping relevant evidence constant. Compare inclusion, exclusion, payload size, local lookup time and response quality.
3. Repeat article preparation with an unchanged capture, then change only the learner’s familiarity or an occurrence correction. Verify fresh personal ranking and appropriate reuse of linguistic analysis. Change the source text separately to test invalidation.
4. Exercise malformed output, an incomplete segment, unavailable NLP, an exhausted tool budget and a stale response after a subject switch. Confirm bounded recovery and honest coverage reporting.
5. Run standard reveal, timed matching, consecutive Zen boards and typed recall after loading the material. Verify zero per-move inference. Count a separately requested explanation independently.
6. Inspect the final serialized payload and subsequent tool messages for excluded evidence, hidden solutions, provider secrets and accidental full-bank transmission. Use synthetic markers in fixtures. Keep raw prompts and sensitive content out of the report.

For each run capture fixture size, selected evidence identifiers, model requests by purpose, tool rounds, cache hits, retries, elapsed time and any loss of required context. Separate provider-reported input, output and cached tokens from estimates, characters, bytes and image counts. Label unknown quantities explicitly. For a truncated run, report work already performed. Do not infer charges from a subscription label or an unavailable usage field.

**Exit evidence.** Provide paired measurements, a route-by-route verification matrix and explanations for regressions or budget overruns. Identify which live checks remain outstanding and what effect they have on release claims.

## GG-M26 — Test migration, resilience and regression

Use architecture/06-persistence-and-portability.md. Preserve original fixture bytes. Compare observable state and semantic relationships as well as record counts. Run destructive checks only against disposable copies.

| Stress case | Required check |
| --- | --- |
| Legacy local upgrade and file import | Exercise each supported version separately. Reopen notes, highlights, chat, reading position, unfinished exercises and review reasons. |
| Book, subject and vocabulary exports | Restore each supported selection in a separate empty profile with inference unavailable. Confirm expected inclusions and omissions in the serialized package. |
| Repeated import and conflicting identities | Preserve corrections, distinguish divergent histories and prevent duplicate attempts or unintended merges. |
| Interrupted operations | Interrupt before commit, during staging and after commit before acknowledgment. Test a vocabulary batch, a card-generation job and an attempt. Resume without repeating accepted work. |
| Storage or reference failure | Exercise insufficient space, malformed bundles, missing assets and stale source versions. Preserve the prior working state and show the recovery path. |
| Removal and concurrent changes | Revoke membership or edit a target from a second session while work is pending. Check stored records, cached suggestions, exports and late replies. |
| Scale and degraded service | Exercise a large bank, a long source and offline or unavailable providers. Check responsiveness, bounded work and continued access to saved material. |

Run the repository’s applicable type, lint, unit, integration, browser and production build checks. Exercise the documented Desktop startup path with the built application, including any required local service. Confirm local provider configuration, existing interactive lessons, reference navigation and answer restrictions still work within the verified environment.

**Exit evidence.** Link commands, fixture versions, outcomes, relevant before-and-after comparisons, fixes and reruns. Distinguish baseline defects from new regressions. Document recovery limitations and unverified environments.

## GG-M27 — Refresh the architecture explorer

Locate the existing explorer, its source model, generation process and validation scripts. Preserve its interaction conventions and historical references. Record the Desktop revision described by the graph and any relevant working changes. If only a PDF snapshot is available, record the missing source and prepare a precise update inventory. Keep the interactive refresh unverified until the editable explorer is available.

Trace the following paths from actual user actions to code symbols and stored results.

- A Book A observation used in Book B, including exclusion after a scope change.
- A captured article through linguistic analysis, local lookup, personalized ranking and learner-approved vocabulary.
- A saved sentence through card creation, activity evidence and a later review reason.
- A subject export through validation, clean restoration and handling of an unavailable source.
- A tutor request through local computation, provider boundaries, tool calls, consent checks and the final write.

Show learner and tutor actions separately where that clarifies authority. Distinguish implemented paths, remaining proposals and unverified behavior. Update obsolete book-only assumptions while preserving genuine physical PDF constraints. Confirm that removed features and historical counts are not presented as current.

Validate graph references, edge endpoints, linked files and symbols. Open the explorer and exercise overview, search, focused subgraphs, fit-to-view, zoom, detail inspection and return navigation where supported. Check readability of the densest new view. Keep private paths, credentials and real study records out of examples.

**Exit evidence.** Record generation and validation commands, the artifact location, revision coverage, representative navigation checks and any remaining discrepancy.

## GG-M28 — Decide release readiness and prepare transfer

Reconcile the final candidate with the recorded runs. Repeat all five acceptance journeys on the release candidate. Reuse Phase 4 evidence only when it covers the same candidate and conditions. If late fixes affect the explorer, refresh the affected references and rerun its checks.

### Desktop documentation

Provide installation, startup and local service instructions verified against the candidate. Describe provider configuration, optional NLP setup, capability limits and what can operate without inference. Walk through opening a legacy book, studying across sources, preparing an article, approving vocabulary, practicing cards and exporting a bank. Explain recovery, supported formats, sensitive export contents and what happens when a source is removed.

### Required reports

| Artifact | Contents |
| --- | --- |
| reports/validation-results.md | Candidate identity, baseline comparison, five acceptance journeys, controls, measured inference behavior, migration evidence, regression commands and outstanding checks |
| reports/release-readiness.md | Recommendation, verified scope, unsupported claims, known defects, user impact, mitigations, recovery steps and the smallest next verification or repair |
| reports/mobile-transfer.md | Shared domain meanings, identity and scope rules, consent, correction, retry semantics, scheduling, transfer examples, Desktop-specific assumptions and unresolved Mobile dependencies |

For Mobile, trace one approved vocabulary batch and one practice attempt through the shared contract. Identify what a hosted implementation would need to preserve when authority, storage and display live in separate systems. Include expected results for repeated delivery, interrupted transfer and revoked access. Do not claim live interoperability without an actual test.

### Decision and handoff

Recommend **hold** for unresolved data loss, scope leaks, unintended writes, hidden-answer exposure or failed required journeys. If evidence for a required guarantee is missing, identify the unverified guarantee and the exact check needed. A limitation confined to an optional provider can be disclosed with a narrower verified release scope when all required workflows remain intact. A passing build alone is insufficient release evidence.

A completed assessment may recommend a hold. Keep failed upstream criteria open and respect the milestone dependencies in PLANS.md. If a blocker prevents reaching GG-M28, issue an interim risk summary without marking dependent milestones complete.

Update PROGRESS.md and HANDOFF.md with the candidate, report locations, actual decision, unresolved risks and next authorized action. Record any consequential changes in DECISIONS.md. End with the release recommendation and Mobile handoff. No publication or deployment is authorized by this document.
