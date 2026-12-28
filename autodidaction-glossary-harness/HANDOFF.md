# Autodidaction Desktop × GlossaryGarden
## Session handoff

Keep one current checkpoint here. Replace the snapshot and next action at each handoff. Preserve the instructions below them. Store dated execution history in PROGRESS.md and durable choices in DECISIONS.md. A fresh session should be able to identify its first useful action from this page alone.

## Current snapshot

| Field | State |
| --- | --- |
| Last verified milestone | None. All 28 active milestones are pending. |
| Resume at | Phase 0 · GG-M00 · Repository audit and baseline |
| Scope | Investigation, baseline validation and documentation. Check the current user instruction for the authorized stopping point. |
| Desktop checkout | Root, branch, revision and working changes unverified |
| Work in progress | No Desktop work recorded. Preserve any changes found in the checkout. |
| Latest evidence | No execution records yet. Establish a fresh baseline. |
| Blockers | None reported. Repository access, dependencies and provider availability remain unverified. |
| Decisions affecting the next step | GG-D01 and GG-D11. Carry GG-Q01 through GG-Q08 into the architecture review. |
| Review boundary | M03 implementation authorization unrecorded. Follow AGENTS.md before M04. |
| Scope exclusion | GG-D09 retires M22. Continue directly from M21 to M23. Spoken flashcards are excluded. |

## Next action

Locate the Desktop checkout and read the repository instructions that apply there. From the checkout, inspect the working state with these read-only commands.

```sh
git rev-parse --show-toplevel
git branch --show-current
git rev-parse HEAD
git status --short --branch
```

Confirm the checkout contains Desktop source and tests. Record a detached HEAD by revision if applicable. If only the harness or architecture explorer is present, identify the missing checkout and record the limitation. Do not report a repository audit based solely on the explorer.

Read the manifest, lockfile and project instructions to identify the package manager and validation commands. Open GG-M00-R01 in PROGRESS.md when the audit starts. Capture baseline results using isolated fixtures. Trace one real study interaction from a reader selection through context assembly, tool execution, approval, persistence and restoration. Record code paths and symbols in reports/architecture-audit.md. Distinguish observed behavior from assumptions.

The first handoff should identify the last verified step of that trace, the next unverified step and the smallest check needed to establish it.

---

## Resuming an interrupted session

1. Read applicable repository instructions and this harness’s AGENTS.md. Check the current request against the scope recorded above. Read GOALS.md, the active portion of PLANS.md and the corresponding row and latest execution record in PROGRESS.md.
2. Consult only the relevant decision entries, phase instructions, supporting specifications and evidence. For GG-M00, begin with development/00-investigation.md when available. If a referenced document is absent, continue the work supported by existing instructions and flag any unrecoverable requirement.
3. Compare the recorded revision and working changes with the checkout. Inspect relevant staged, unstaged and untracked files. Preserve unrelated work. If another session changed a dependency, identify which previous checks are affected before relying on them.
4. Confirm prerequisites, preceding phase exit and authority for the next action. The tracker governs recorded status. The checkout and reproducible evidence establish which claims still hold. Reconcile discrepancies in the tracker and mark invalidated results for rechecking.
5. Resume at the first unmet criterion. Reproduce a pending failure with the narrowest useful check. Avoid repeating a complete audit or live inference request solely because the session changed.

## Transferring unfinished work

Update the snapshot whenever ownership changes, a blocker interrupts progress or the session approaches a context or usage limit. Keep it short enough to scan. Include the following details when applicable.

- **Position** — active GG-M identifier, exact criterion, status, latest GG-Mxx-Rxx record and last verified milestone.
- **Checkout** — branch, revision, pending files and the purpose of each relevant change. Distinguish pre-existing edits from agent changes. Mark uncertain ownership explicitly.
- **Evidence** — last passing check, first failing or unverified check, exact command or browser steps, working directory, fixture and expected outcome. Link longer reports. Identify mock versus live results.
- **Operational state** — relevant local services, restart commands, pending jobs and recovery instructions. A different machine may have none of the previous session’s processes, browser storage or uncommitted files.
- **Decision boundary** — applicable GG-D or GG-Q entries, what remains reversible, any explicit authorization and the scope it covers. Keep the M03 proposal separate from permission to implement it.
- **Next action** — give one concrete instruction with the file or symbol to inspect, the action to take and the observation that would resolve the criterion. For a blocker, include the resume condition and any independent authorized work.

Before switching machines, verify that referenced changes and fixtures will be available to the receiving agent through the authorized project workflow. Identify any local-only files. Preserve unfinished work without silently discarding, publishing or overwriting it. Keep credentials, private study material and raw provider payloads out of the handoff.

## Recovery rules

- **Unexpected interruption.** If the snapshot is stale, reconstruct the last supported state from the tracker, working tree and test artifacts. Record uncertainty. Check whether an interrupted import, proposal or generation job already committed changes before retrying it.
- **Unavailable provider.** Continue deterministic checks where possible. Record the exact missing live verification and what capability would allow it to run. Never substitute a paid or external provider without authorization.
- **Changed learning contract.** Identify affected migrations, retrieval behavior and prior acceptance cases. Link the decision or unresolved question. Reopen only affected checks and verify dependent results.
- **Phase boundary.** Link the exit demonstration and outstanding limits. At M03 include the review package, decisions, deferrals and authorization status. At M28 link the release assessment and Mobile transfer report. This file remains the engineering session handoff.

Before leaving, compare the snapshot with the current checkpoint in PROGRESS.md. Both should identify the same active work, evidence, blockers and next action. If the next session could begin by running an ambiguous or destructive operation, rewrite that step as a precise inspection or reversible check.
