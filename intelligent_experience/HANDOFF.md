# Handoff for the next Codex session

## Current snapshot

WI-M35 · 29 December 2026. **Controlled local Desktop pilot recommended. Hold broader distribution.** [Release decision, scope and exact commands](reports/release.md), [guide](reports/desktop-guide.md), [recovery](reports/migration.md), [research handoff](reports/research-baseline/README.md).

The previous branch intellegent_experience was pushed before implementation. Local intelligent_experience starts from 3bbddc219c89eeea3937600b7216c947836b09ae. No new work staged, committed or published. The original initiative directory remains in place. Changes span the workspace, subjects, reader, provider and storage adapters, new viewer, tests, documentation and harness reports. Preserve all working files. Use `git status --short --branch` including untracked folders. `python3 intelligent_experience/reports/check-candidate.py` identifies ledger f9bb0da2863c and candidate 710fddaddd90 after the build.

All 36 milestone rows have scoped evidence. G8 passed 467 unit and integration tests, 84 dev browser scenarios and 5 built scenarios. The last verification reran `git diff --check`, the candidate integrity script and `node interactive_repo_graph/scripts/buildPaths.mjs --check` on working-e4f6f365a47001. The prior G7 run missed the review and text-layer acknowledgments. Both were repaired and rechecked. No active conversion, pending model approval or outstanding test restart. Use `npm run dev` to start a session. The existing 5173 server was checked. `npm run check` is the ordinary regression entry point.

No outstanding reproducible scoped gate failure. For broader readiness, actual account behavior, human usability, physical input methods and other browsers remain unverified. Avoid personal libraries or live services without separate authorization. For recovery, retain the input, use Sources to inspect and recover any original separately, then open the new library or return to the previous one. For a code change regenerate `node interactive_repo_graph/scripts/buildPaths.mjs --working`, rerun relevant checks, and compare `npm test -- tests/wiResearch.test.ts` with the frozen data before intentionally replacing a baseline. The separate research initiative has not started.

## First five minutes

Read AGENTS.md, GOALS.md, the active PLANS.md rows, PROGRESS.md and relevant DECISIONS.md entries. Confirm the working directory before using Git. For a Git checkout, these read-only commands establish a starting point.

```sh
git rev-parse --show-toplevel
git status --short --branch
git rev-parse HEAD
git diff --stat
git diff --cached --stat
```

If the checkout is supplied without Git metadata, record that fact and use a reproducible source snapshot identifier. Locate the actual application if the repository contains several projects. Check the package manifest, lockfile and local instructions before selecting a test runner. Do not invent a framework or install dependencies merely because a prior project used them.

## Resume after interruption

1. Compare the current source, schema, fixture and provider configuration versions with the previous snapshot. Identify unrelated edits and unfinished work. Do not reset a dirty tree.
2. Inspect logs and running tasks. Determine whether any write finished before its acknowledgment was lost. Use operation records and actual state to distinguish retry from intentional repetition. Never rerun an import against real data to find out.
3. Verify the last passed check or run a focused smoke test against its exact boundary. Mark affected milestones Recheck if the evidence is stale. Recover the current failing example before restructuring.
4. Select the first unverified criterion with satisfied dependencies. Open just the relevant guide, contract and evaluation cases. Continue through verified checkpoints without a routine confirmation pause.

## Replace the current snapshot at every handoff

Include the revision and dirty-tree summary, changed areas and ownership, exact last passing command, failing command with environment and fixture, report and run IDs, open decision or defect, pending jobs and any safely disposable resources. Name the next milestone, file or symbol, first action and what observable result would count as progress. Include unresolved risk to data or permission boundaries and what must remain disabled. Record an exact startup or reproduction command once discovered. Omit credentials, raw prompts containing learner context and full personal paths.

An adequate continuation might say that a reconnect chooser correctly rejected an edition mismatch, but cancel lost the selected page, identify the specific fixture and route handler, then point to the failing navigation test and expected restored selection. “Continue UI work” is insufficient.

## End of initiative

[WI-M35 assessment](reports/release.md) and [research baseline](reports/research-baseline/README.md) are the closing records for this run. See the current snapshot above before extending the release scope.
