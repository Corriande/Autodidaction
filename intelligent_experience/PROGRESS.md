# Implementation progress

**Current snapshot** — 36 of 36 verified for the controlled Desktop scope. [Final gate and boundaries](reports/release.md) · [Handoff](HANDOFF.md).

## Recording rules

Each row owns its current state. Update the heading snapshot, row and HANDOFF.md in the same working change when a milestone advances. Preserve previous runs in reports/ with unique run IDs. Replace the dash in the evidence column with the actual command record or report anchor. The revision can be a base revision plus a recorded diff fingerprint for uncommitted changes. Identify the relevant fixture version and any runtime constraints.

| Status | Meaning | Required follow-up |
| --- | --- | --- |
| Pending | No verified work recorded | Check dependencies |
| Active | Work started or a failing test is being repaired | Record current step and reproducible failure |
| Blocked | A required dependency cannot presently be met | Specify affected criterion and smallest recovery step |
| Recheck | Prior evidence invalidated by a change | Link prior run, identify changed assumption and rerun |
| Verified | All criteria for this increment passed with evidence | Name the test runs and report path |

For each individual check use Passed, Failed, Blocked or Unverified. Track optional capability gaps separately. A passing mock run cannot certify a live account signal. A known failing baseline may be verified as an observation in WI-M00–04. Resolve or classify its actual impact before WI-M35.

| Milestone | Work | Status | Revision | Checks and evidence | Remaining |
| --- | --- | --- | --- | --- | --- |
| WI-M00 | Inventory checkout, repository instructions, existing harnesses, schemas, tests and commands | Verified | 3bbddc2+e01db8b83de7 | [WI-M00-R1](reports/baseline.md) | See report |
| WI-M01 | Audit discoverability and trace a real study turn | Verified | 3bbddc2+e01db8b83de7 | [WI-M01-R1](reports/baseline.md) | See report |
| WI-M02 | Inventory prompts, tools, providers, local analyzers and telemetry | Verified | 3bbddc2+e01db8b83de7 | [WI-M02-R1](reports/prompts.md) | See report |
| WI-M03 | Prototype two Home layouts with the same data | Verified | 3bbddc2+e01db8b83de7 | [WI-M03-R1](reports/prototype-review.md) | See report |
| WI-M04 | Choose layout, migration strategy and risk controls | Verified | 3bbddc2+e01db8b83de7 | [WI-M04-R1](reports/prototype-review.md) | See report |
| WI-M05 | Adapt existing state into one library with stable references | Verified | 3bbddc2+b7fb145261d2 | [WI-M05-R1](reports/sources.md) | See report |
| WI-M06 | Introduce source-free serialization and export inspection | Verified | 3bbddc2+b7fb145261d2 | [WI-M06-R1](reports/sources.md) | See report |
| WI-M07 | Configure a local server library root | Verified | 3bbddc2+b7fb145261d2 | [WI-M07-R1](reports/sources.md) | See report |
| WI-M08 | Add website-style on-demand and multi-file session connections | Verified | 3bbddc2+b7fb145261d2 | [WI-M08-R1](reports/sources.md) | See report |
| WI-M09 | Migrate and reconnect legacy bundles | Verified | 3bbddc2+b7fb145261d2 | [WI-M09-R1](reports/sources.md) | See report |
| WI-M10 | Support independent conversations | Verified | 3bbddc2+b7fb145261d2 | [WI-M10-R1](reports/conversations.md) | See report |
| WI-M11 | Branch at a chosen message | Verified | 3bbddc2+b7fb145261d2 | [WI-M11-R1](reports/conversations.md) | See report |
| WI-M12 | Organize, find and remove threads | Verified | 3bbddc2+b7fb145261d2 | [WI-M12-R1](reports/conversations.md) | See report |
| WI-M13 | Add explicit context controls | Verified | 3bbddc2+b7fb145261d2 | [WI-M13-R1](reports/conversations.md) | See report |
| WI-M14 | Build bounded thread and cross-chat continuity | Verified | 3bbddc2+b7fb145261d2 | [WI-M14-R1](reports/conversations.md) | See report |
| WI-M15 | Consolidate prompt runtime, P06 and settings | Verified | 3bbddc2+b7fb145261d2 | [WI-M15-R1](reports/prompts.md) | See report |
| WI-M16 | Connect tutor, source, hint, feedback, analysis and generation | Verified | 3bbddc2+b7fb145261d2 | [WI-M16-R1](reports/prompts.md) | See report |
| WI-M17 | Welcome, Learning Interview and profile drafts | Verified | 3bbddc2+b7fb145261d2 | [WI-M17-R1](reports/journeys.md) | See report |
| WI-M18 | Subject formation, knowledge links, reading preview and shortcuts | Verified | 3bbddc2+b7fb145261d2 | [WI-M18-R1](reports/journeys.md) | See report |
| WI-M19 | Observations, conflicts and evidence patterns | Verified | 3bbddc2+b7fb145261d2 | [WI-M19-R1](reports/journeys.md) | See report |
| WI-M20 | Orchestrate Quick and Standard Refresh | Verified | 3bbddc2+b7fb145261d2 | [WI-M20-R1](reports/journeys.md) | See report |
| WI-M21 | Publish insights and optional discoveries | Verified | 3bbddc2+b7fb145261d2 | [WI-M21-R1](reports/journeys.md) | See report |
| WI-M22 | Integrate stable shell and route restoration | Verified | 3bbddc2+5e9277911ded | [WI-M22-R1](reports/journeys.md) | See report |
| WI-M23 | Finish first-visit and returning Home | Verified | 3bbddc2+5e9277911ded | [WI-M23-R1](reports/journeys.md) | See report |
| WI-M24 | Make subject cards and Continue studying actionable | Verified | 3bbddc2+5e9277911ded | [WI-M24-R1](reports/journeys.md) | See report |
| WI-M25 | Integrate reading, Knowledge, Practice and Review | Verified | 3bbddc2+5e9277911ded | [WI-M25-R1](reports/journeys.md) | See report |
| WI-M26 | Complete learning state inspector | Verified | 3bbddc2+5e9277911ded | [WI-M26-R1](reports/journeys.md) | See report |
| WI-M27 | Connect route selection and usage indicators | Verified | 3bbddc2+5e9277911ded | [WI-M27-R1](reports/intelligence.md) | See report |
| WI-M28 | Consolidate instrumentation and reference index | Verified | 3bbddc2+5e9277911ded | [WI-M28-R1](reports/explorer.md) | See report |
| WI-M29 | Experience view | Verified | 3bbddc2+5e9277911ded | [WI-M29-R1](reports/explorer.md) | See report |
| WI-M30 | Knowledge view | Verified | 3bbddc2+5e9277911ded | [WI-M30-R1](reports/explorer.md) | See report |
| WI-M31 | Intelligence view | Verified | 3bbddc2+5e9277911ded | [WI-M31-R1](reports/explorer.md) | See report |
| WI-M32 | Link traces and all three views | Verified | 3bbddc2+5e9277911ded | [WI-M32-R1](reports/explorer.md) | See report |
| WI-M33 | Repeat comparative usability and accessibility runs | Verified | 3bbddc2+f9bb0da2863c | [WI-M33-R2](reports/journeys.md) | See report |
| WI-M34 | Evaluate intelligence, privacy and usage | Verified | 3bbddc2+f9bb0da2863c | [WI-M34-R1](reports/intelligence.md) | See report |
| WI-M35 | Verify release and freeze baseline | Verified | 3bbddc2+f9bb0da2863c | [WI-M35-R2](reports/release.md) | See report |

## Run history

A check report records preconditions, trigger, expected and actual behavior, changed records, excluded data, dispatch totals and evidence location. For a regression keep both the failing and repaired run. If the implementation tree changes after validation, revisit affected rows before carrying the release assessment forward.

Append a row on each state transition. Link detailed logs rather than copying payloads. Reconcile counts from the table before ending a session.

| Run | Milestone | From → to | Observed result | Evidence and next action |
| --- | --- | --- | --- | --- |
| Initial | WI-M00 | Pending | Harness prepared only | Inspect Desktop checkout |
| WI-M00-R1 | WI-M00 | Pending → Verified | Baseline build and Vitest passed. Recorded three inherited browser failures and before captures. | [Evidence](reports/baseline.md) |
| WI-M01-R1 | WI-M01 | Pending → Verified | Baseline build and Vitest passed. Recorded three inherited browser failures and before captures. | [Evidence](reports/baseline.md) |
| WI-M02-R1 | WI-M02 | Pending → Verified | Dispatch and prompt inventory, controlled request and trace tests. | [Evidence](reports/prompts.md) |
| WI-M03-R1 | WI-M03 | Pending → Verified | Both variants completed the simulated detours and real opens. Selected invitation plus exact resume, froze budgets. | [Evidence](reports/prototype-review.md) |
| WI-M04-R1 | WI-M04 | Pending → Verified | Both variants completed the simulated detours and real opens. Selected invitation plus exact resume, froze budgets. | [Evidence](reports/prototype-review.md) |
| WI-M05-R1 | WI-M05 | Pending → Verified | Existing book and subject stores projected through one index. Legacy fixtures and two memberships passed. | [Evidence](reports/sources.md) |
| WI-M06-R1 | WI-M06 | Pending → Verified | Portable serializer and inherited checks passed. Recheck whole library in integration. | [Evidence](reports/sources.md) |
| WI-M07-R1 | WI-M07 | Pending → Verified | Root service isolated loopback and boundary checks passed. | [Evidence](reports/sources.md) |
| WI-M08-R1 | WI-M08 | Pending → Verified | Session files matched by digest and recovered an independent moved book. | [Evidence](reports/sources.md) |
| WI-M09-R1 | WI-M09 | Pending → Verified | Chrome source recovery, activation and rollback passed under synthetic control. | [Evidence](reports/sources.md) |
| WI-M10-R1 | WI-M10 | Pending → Verified | Branch lineage and context controls passed nine focused, 26 inherited and three Chrome cases. | [Evidence](reports/conversations.md) |
| WI-M11-R1 | WI-M11 | Pending → Verified | Branch lineage and context controls passed nine focused, 26 inherited and three Chrome cases. | [Evidence](reports/conversations.md) |
| WI-M12-R1 | WI-M12 | Pending → Verified | Branch lineage and context controls passed nine focused, 26 inherited and three Chrome cases. | [Evidence](reports/conversations.md) |
| WI-M13-R1 | WI-M13 | Pending → Verified | Branch lineage and context controls passed nine focused, 26 inherited and three Chrome cases. | [Evidence](reports/conversations.md) |
| WI-M14-R1 | WI-M14 | Pending → Verified | Branch lineage and context controls passed nine focused, 26 inherited and three Chrome cases. | [Evidence](reports/conversations.md) |
| WI-M15-R1 | WI-M15 | Pending → Verified | Registry and application routes passed controlled checks. Real providers remain unverified. | [Evidence](reports/prompts.md) |
| WI-M16-R1 | WI-M16 | Pending → Verified | Registry and application routes passed controlled checks. Real providers remain unverified. | [Evidence](reports/prompts.md) |
| WI-M17-R1 | WI-M17 | Pending → Verified | Seven operation probes and IA1–4 browser evidence include approval, branch, correction and partial retry. | [Evidence](reports/journeys.md) |
| WI-M18-R1 | WI-M18 | Pending → Verified | Seven operation probes and IA1–4 browser evidence include approval, branch, correction and partial retry. | [Evidence](reports/journeys.md) |
| WI-M19-R1 | WI-M19 | Pending → Verified | Seven operation probes and IA1–4 browser evidence include approval, branch, correction and partial retry. | [Evidence](reports/journeys.md) |
| WI-M20-R1 | WI-M20 | Pending → Verified | Seven operation probes and IA1–4 browser evidence include approval, branch, correction and partial retry. | [Evidence](reports/journeys.md) |
| WI-M21-R1 | WI-M21 | Pending → Verified | Seven operation probes and IA1–4 browser evidence include approval, branch, correction and partial retry. | [Evidence](reports/journeys.md) |
| WI-M22-R1 | WI-M22 | Pending → Verified | IA6 passed 14/14 keyboard and reflow runs including J05 and discovery. Rerun after connection and summary fixes. | [Evidence](reports/journeys.md) |
| WI-M23-R1 | WI-M23 | Pending → Verified | IA6 passed 14/14 keyboard and reflow runs including J05 and discovery. Rerun after connection and summary fixes. | [Evidence](reports/journeys.md) |
| WI-M24-R1 | WI-M24 | Pending → Verified | IA6 passed 14/14 keyboard and reflow runs including J05 and discovery. Rerun after connection and summary fixes. | [Evidence](reports/journeys.md) |
| WI-M25-R1 | WI-M25 | Pending → Verified | IA6 passed 14/14 keyboard and reflow runs including J05 and discovery. Rerun after connection and summary fixes. | [Evidence](reports/journeys.md) |
| WI-M26-R1 | WI-M26 | Pending → Verified | IA6 passed 14/14 keyboard and reflow runs including J05 and discovery. Rerun after connection and summary fixes. | [Evidence](reports/journeys.md) |
| WI-M27-R1 | WI-M27 | Pending → Verified | Current provider and partial usage, unknown fields and route change exercised in Chrome. No live accounts. | [Evidence](reports/intelligence.md) |
| WI-M28-R1 | WI-M28 | Pending → Verified | Static, browser, and trace handoff passed for 52 implementation symbols. Regenerate after edits. | [Evidence](reports/explorer.md) |
| WI-M29-R1 | WI-M29 | Pending → Verified | Static, browser, and trace handoff passed for 52 implementation symbols. Regenerate after edits. | [Evidence](reports/explorer.md) |
| WI-M30-R1 | WI-M30 | Pending → Verified | Static, browser, and trace handoff passed for 52 implementation symbols. Regenerate after edits. | [Evidence](reports/explorer.md) |
| WI-M31-R1 | WI-M31 | Pending → Verified | Static, browser, and trace handoff passed for 52 implementation symbols. Regenerate after edits. | [Evidence](reports/explorer.md) |
| WI-M32-R1 | WI-M32 | Pending → Verified | Static, browser, and trace handoff passed for 52 implementation symbols. Regenerate after edits. | [Evidence](reports/explorer.md) |
| WI-M33-R1 | WI-M33 | Pending → Active | Repeat on the final build, including focus restoration, connection, and chat-context previews. | [Evidence](reports/journeys.md) |
| WI-M33-R2 | WI-M33 | Active → Verified | Final dev and production keyboard, timing, reduced motion, stale input and disconnected return checks passed. No human participants. | [Evidence](reports/journeys.md) |
| WI-M34-R1 | WI-M34 | Pending → Verified | Repeated 56 route checks, 3 approval runs and the isolated I10 comparison after the goal projection change. No live calls. | [Evidence](reports/intelligence.md) |
| WI-M35-R1 | WI-M35 | Pending → Active | Integrated checks passed. Reconciling distribution and recoverable scope. | [Evidence](reports/release.md) |
| WI-M35-R2 | WI-M35 | Active → Verified | G8 passed 467 unit and integration tests, 84 dev browser checks, 5 built scenarios and separate explorer checks. Controlled local pilot only. | [Evidence](reports/release.md) |
