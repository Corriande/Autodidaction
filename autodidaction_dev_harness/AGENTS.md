# AutoDidaction Agent Instructions

## Purpose

This repository is the implementation environment for the AutoDidaction MVP: an open-source, stateful AI textbook reader in which the textbook remains canonical and the learner owns the learning state.

## Authoritative files

Before implementation, read:

1. `GOALS.md`
2. `PLANS.md`
3. `DECISIONS.md`
4. the relevant `harness/build/*.md` milestone

Use `harness/build-log.md` as the execution record.

## Milestone loop

For each milestone:

1. Read the relevant plan and decisions.
2. Implement only the milestone scope.
3. Run tests, typecheck, lint, and build.
4. Exercise browser-visible behavior where the milestone requires it.
5. For persisted behavior, verify both write and restoration.
6. Fix failures before proceeding.
7. Record evidence in `harness/build-log.md`.

Do not proceed past a failed milestone gate.

## Test discipline

Never weaken, delete, skip, bypass, or rewrite a meaningful test merely to make the suite pass. If a test exposes a real contradiction with the settled architecture, record the evidence and update `DECISIONS.md` before changing the specification.

For `.autodidaction` portability tests, clear IndexedDB before import. A bundle restore does not count if hidden browser state contributed to the result.

`MockTutorProvider` is a first-class deterministic test dependency. External provider/authentication failures must not block provider-independent MVP completion.

## Scope discipline

Do not add the following to the MVP unless a later explicit decision changes scope:

- MCP as internal plumbing
- GitHub sync
- central AutoDidaction accounts/database/billing
- vector database or whole-book embeddings
- generated knowledge/dependency graph
- programmable pedagogy/arbitrary declarative actions
- classroom/collaboration features
- advanced spaced repetition
- EPUB/HTML/scanned-PDF support

## Architecture changes

Change settled architecture only when implementation evidence requires it. Record:

- the observed conflict;
- evidence;
- the smallest necessary change;
- the affected decision/milestone.

Then update `DECISIONS.md` and relevant build documents.

## Source integrity

The textbook is canonical. AI may interpret, explain, describe, or propose state, but must not silently replace source material.

Original visual highlight crops are canonical. Extracted text and AI descriptions are secondary representations.

## Learning-memory integrity

Keep these categories distinct:

1. chat history;
2. learner preferences;
3. learning notes;
4. review state;
5. highlights.

Do not collapse them into a hidden learner profile.

## Persistence integrity

Use IndexedDB as automatic working persistence and `.autodidaction` as the portable learner-owned document. Persist serializable domain objects rather than framework/PDF.js runtime objects.

Bundle import must validate before mutating existing working state.

## Build log

For every milestone record implementation, tests, browser evidence, failures/fixes, artifacts, known limitations, and blockers.

## Completion

Do not call the MVP complete until M0–M10 pass, M11 passes from a clean state, the full validation suite passes, and final architecture/persistence/privacy/UI/testing reviews are resolved.
