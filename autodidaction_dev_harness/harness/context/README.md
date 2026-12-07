# AutoDidaction Harness Context

## Purpose
This directory contains supporting implementation context, not authoritative product specification.

Authoritative sources remain:

```text
AGENTS.md
GOALS.md
PLANS.md
DECISIONS.md
harness/build/*.md
```

If a context file conflicts with those sources, the authoritative file wins.

## What belongs here
- research notes;
- API/provider/auth notes;
- PDF.js implementation observations;
- browser behavior notes;
- fixture documentation;
- temporary debugging notes;
- screenshots/visual interaction references;
- external-library constraints discovered during implementation.

## What does not belong here
Do not create alternate goals/architecture/milestone definitions here. If evidence requires an architectural change, record it in `harness/build-log.md`, update `DECISIONS.md`, and update the affected milestone specification.

## Research/context note rule
Record the question, source/documentation consulted, relevant finding, implementation consequence, and date checked. Distinguish verified behavior from assumptions.

## Fixture/browser/debug notes
Machine-readable fixture expectations belong in `harness/fixtures/`, while prose observations may live here. Browser-specific notes should name browser/version, observed behavior, test, and consequence. Debugging notes should record observed symptom, cause, and fix—not stream-of-consciousness logs.

## Codex usage
Consult context selectively for the current milestone rather than loading every note automatically.

## Promotion
If a context discovery becomes a permanent architectural rule, promote it to `DECISIONS.md`; if it becomes required behavior, update the relevant `harness/build/*.md`.

Use this directory for helpful implementation memory, not project truth.
