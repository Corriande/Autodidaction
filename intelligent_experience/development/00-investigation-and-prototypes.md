# Phase 0 · Investigate and prototype

**Entry** — Fresh checkout or unverified starting state. Read AGENTS.md, the phase 0 rows in PLANS.md, architecture 00, 01, 02, 06 and 07 as needed, and J, U, I01 and R01. Use real symbols from the checkout in reports. The deliverable is a measured choice between working paths and a defensible change plan.

## WI-M00 · Establish the baseline

1. Follow HANDOFF.md. Confirm which directory actually contains Desktop. Inventory existing instructions, package scripts, installed tools, build, tests, documentation generation, app entry points and isolated test mode. Run current build and representative tests before modifying behavior. Record external limitations separately from actual failures.
2. Trace startup to the reader, state loading, source selection, active chat, subjects, glossary, scheduling, provider adapters and explorer. For each list the owning path and symbol, public operation, store, persisted format and relevant tests. Mark observed, inferred, missing or proposed. Identify reused code behind multiple surfaces.
3. Inventory supported on-disk versions and portable formats. Generate or locate authentic synthetic outputs before changing the loader. Preserve earlier app-authored prompt text with secrets removed. Record clean test startup and shutdown commands.
4. Create reports/baseline.md and a historical case mapping for reference/inherited-cases.json. Keep at least one passing smoke example or a documented initial failure with a reproducible command. Repair a broken prerequisite minimally when needed to continue. Preserve original results.

## WI-M01 · Diagnose the experience

Use the same seed for the current UI and future prototypes. Run J01–J05 and a simple unclassified question. Inspect every entry into reading preparation, a saved vocabulary item, a deck, due reviews, active problems and knowledge corrections. Record missing destinations and actual steps. Capture the first screen, mid-task navigation and final return. Collect each baseline view requested by U06, including the current game, Review, memory and explorer. Record an absent view as a baseline gap with the nearest existing route and a clear explanation. Never fabricate a before image. Measure under U01–U02.

Follow one real existing operation from visible intent through scope, prompt assembly, tool handling, approval, persistence, reload and later retrieval. If it fails halfway, identify the exact boundary. Inspect assumptions such as global selected book, singleton chat, subject-only placement or duplicated commands. For each user complaint record observed friction, underlying cause, smaller repair and expected benefit. Avoid treating a missing button as proof that the domain operation is missing.

## WI-M02 · Inventory intelligence before redesign

Find application-authored instructions in code, assets, configuration and provider adapters. Trace an ordinary turn, a tool operation, a practice hint, a language preparation request and any existing summarizer. Record role ordering, context contributors, answer protection, tool set, validation, retries, telemetry and data effects per route. Preserve useful prior behavior before replacing anything.

Map each existing instruction to retain, split, combine or retire. Account for every P01–P24 entry including genuinely new capabilities. Identify deterministic steps that require no prompt. Establish operation IDs, prompt version references, redacted test interception, dispatch counting and the smallest common request shape for later work. Audit support for signed-in usage signals. Unsupported telemetry is a finding.

## WI-M03 · Compare working alternatives

Build two switchable prototypes using a shared thin action resolver, fixture adapter and route restoration handle. Keep the old route accessible for comparison. Do not duplicate production persistence or run a real conversion here. Use actual reader open or practice resume for at least one working path in each variant. Demonstrate the other stages using explicit fixture responders where necessary.

Variant A starts with a question or subject. Variant B starts with exact continuation. Keep capabilities and test data constant. Demonstrate new, returning, dense, missing-source, active-reader, vocabulary, no-model and partial-refresh situations. Walk J03 and J04 through both, including the return from a detour. Capture the same window sizes. Verify no initial dispatch. Describe which measurements are real and which steps are simulated.

## WI-M04 · Select and freeze

Use the U02 rules. Record the chosen design, rejected alternative, evidence, unresolved human questions and intended navigation grouping. Complete Q01–Q10 or their provisional containment conditions. Write a field migration map and a worked example of branch reachability. Include recovery for a pasted full article, repeated legacy import and directory change.

Freeze a release-scope matrix in reports/prototype-review.md before implementation. For each platform, store version, transfer format, action and provider route record required behavior, supported fallback, optional signals, applicable real or controlled evidence, commands and release impact. Cover the existing supported surface. An unavailable optional live meter can remain unverified. Required provider integration needs a working adapter and compatibility evidence appropriate to the claimed scope. Record missing proof openly. Do not redefine a requirement as optional after a failure.

Set initial budgets for dispatch counts per task, maximum tool and repair rounds, context and segment limits, cancellation and scale checks. Use actual observed provider constraints. Define enforcement and visible fallback. Record units and measurement method in reports/prototype-review.md before changing production behavior. Unknown optional metrics remain unknown.

## Exit

Show both prototype runs, the selected recovery routes, prompt coverage inventory, adoption order, migration risks and reproducible baselines. Estimate remaining effort by dependency and confidence using actual reusable code. Remove or isolate development-only prototype paths from release builds. Keep the selected layout easy to revise. On a full run update the ledger and proceed directly to WI-M05. If the source tree is absent or wrong, document that exact blocker rather than inventing an application.
