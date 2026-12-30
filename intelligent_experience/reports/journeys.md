
## J04 / J06 conversation controls · C2

[Conversation commands and evidence](conversations.md) include the synthetic four-way prefix, unseen parent hint, model switch, selected sentence with fresh context and actual keyboard navigation. M1 is the question, M2 the first step, M3 a hint, M4 a later discussion.

| Thread | Visible before | Parent-only removal | Explicit erasure on separate copy |
| --- | --- | --- | --- |
| Parent | M1 M2 M3 M4 | Removed | Removed |
| First sibling | M1 M2 | M1 M2 | Two redactions |
| Second sibling | M1 M2 | M1 M2 | Two redactions |
| Nested | M1 | M1 | One redaction |

Four distinct messages / nine visible rows become two / five after parent removal. One attempt ID throughout, zero new submissions. Restricted context retains the original question and work and excludes later tutoring. These are operation-level controls. Full submission, diagram, review and disconnected source behavior need the integrated journeys.


## Integrated actions IA1–4 · WI-M17 through WI-M27

Desktop 3bbddc2 plus ledger fingerprints. Controlled offline tutor, disposable Chrome and temporary IndexedDB. Commands run from root. `node_modules/.bin/vitest run tests/wiLearning.test.ts` passed seven boundary checks including one rejected model-supplied goal, unavailable plan step, invalid recommendations, stale results and double activation. `node_modules/.bin/playwright test --config artifacts/wi-ui.config.ts wiWorkspace.spec.ts` used the same isolated Vite setup as playwright.config.ts with port 5194, one worker and screenshots on failure. Use `npm run test:e2e -- wiWorkspace.spec.ts` on the checked-in configuration. For IA2 through IA4 append `-g J04`. IA1 passed direct entry, interview and width checks. J04 originally counted three messages, overlooking the saved work between problem and hint. Its accessible snapshot showed four separate messages. IA2 and IA3 exposed exact-label queries including the saved draft or option text. Switched to the accessible textbox and combobox names. IA4 passed the integrated proof journey, 4.0 s. The 390 px check exposed a navigation overlay on resize. Automatic rail collapse and Escape recovery added. Repeat under WI-M33.

| Milestone | Exercised behavior and evidence |
| --- | --- |
| 17 | J09 · Welcome → Goal → Next → Experience → Study now → Welcome. Working answer remained. Selected Goal alone, inspected current value in state. P08 rejects altered evidence. No saved Experience. |
| 18 | P09 accepted a draft Spanish subject and initial objective. P12 abstained with competing labels and kept the diagram unlinked until confirmation. P16 proposed feasible tasks without advancing them. P22 ignores unknown or dismissed actions. [P14 and keyboard J03](prompts.md) cover the new form and reuse. |
| 19 | P17 narrowed a hinted response, P20 retained the corrected note and P21 rejected repeated origins as independent support. One written submission ID even after acknowledgment replay. New deliberate submission received its own ID. J04 accepted an interpretation then corrected it locally. |
| 20 | Quick and Standard run independently. PARTIAL failed a second synthetic scope, reused the first, then made zero new calls unchanged. One correction invalidated the changed scope. Withdrawing access suppressed a late result. Starting twice did not create parallel work. Cancel preserved earlier records. Fixtures exercise executor failures, not actual network availability. |
| 21 | P23 rejects wrong counts and unsupported fields. P24 checks two distinct allowed examples and refuses revoked access. Active interpretation proposals display recorded assistance. Rotation paused across return from Refresh. Stored counts and activity dates remain available without a model. |
| 22 | J01–02 plus J04 · One real chooser, return to page 7 via history, one unclassified conversation resumed without resending. Discuss proof → branch at question → independent approach → return → link second book diagram → back to draft. Snapshot checks include later-parent text and synthetic answer markers. |
| 23 | EMPTY shows Welcome, composer, New chat, Open PDF and Import. No launch or navigation inference. One study question submitted with Enter. Preview of Refresh makes no model call. |
| 24 | Pinned unavailable preparation exposes reconnect, valid deterministic actions survive invalid rankings. UI proof and subject shortcuts use live versions and the existing editor. |
| 25 | J03 and J04 use saved subject data. The written problem has one ID and saves reasoning locally before a chat detour. Explicit submission creates one attempt and the requested review reason. See inherited play, mixed, review and practice suites for additional activity evidence. |
| 26 | J09 inspect current accepted statement and absent unapproved answer. J04 drill to the approved interpretation and save a correction, then reload with one recorded attempt. [Transfer checks](sources.md) cover bytes. |
| 27 | [Prompt and usage checks](prompts.md) cover compatible transport, synthetic partial and absent evidence, route switches, and controlled failures. |

Scripted runs measure controls and stored outcomes only. No human ease-of-use rating or assistive-technology certification.

## WI-M33 · Candidate f9bb0da2863c

Scripted Chrome on synthetic data. Same macOS installation as [baseline](baseline.md) and [Home trials](prototype-review.md). Compare the [old screen](before/home.png), [invitation](before/AEMPTY.png), [alternative](before/BEMPTY.png) and [integrated first visit](after/first1024.png). Prior runs reflect the implementation fingerprints in PROGRESS. Use the following commands from the Desktop root with the loopback server on the specified port. The two server forms below are alternatives. The temporary development configuration used port 5194, HMR off, one Chrome worker, and screenshots on failure. The production and development timing runs used 5192 and 5198 respectively.

```sh
npm run test:e2e -- wiAccess.spec.ts wiWorkspace.spec.ts wiChats.spec.ts wiPrompts.spec.ts wiSources.spec.ts
npm run preview -- --port 5192 --strictPort
WI_TEST_URL=http://127.0.0.1:5192 node intelligent_experience/reports/replay.mjs
WI_TEST_URL=http://127.0.0.1:5198 node intelligent_experience/reports/replay.mjs
```

### U01, U02 and U06 · Measurements

[Public UI runner](replay.mjs), [development results](after/dev-measurements.json), [built results](after/measurements.json). The runner overwrites only its synthetic after captures and measurements. The original prototype task used simulated responses, the candidate actually created the discussion and the deck. One field plus Enter, one resume, one chooser and three prepared-deck activations (Flashcards, Open practice, Begin practice) with a mode selection. Zero POSTs, uncaught page errors, redirections to setup, navigation backtracks or repeated entries of the question in each run. A switch to Home during the game retained the first card. All three activities yielded six intentional events in each fresh profile. No claim about human speed or preference.

| Screen and build | Question to reply | Resume draft | File selection to reader control | Prepared deck to first prompt |
| --- | ---: | ---: | ---: | ---: |
| 1024 × 768 dev | 48 ms | 13 ms | 307 ms | 100 ms |
| 1440 × 900 dev | 40 ms | 17 ms | 304 ms | 63 ms |
| 1024 × 768 built | 40 ms | 33 ms | 187 ms | 61 ms |
| 1440 × 900 built | 34 ms | 33 ms | 90 ms | 62 ms |

The original 1440 px file measurement was 291 ms. Variability and build caching preclude a speed claim. The original had no unclassified composer or independent branches. These are newly completable. Both prototypes offered a one-action simulated resume and selection. The candidate keeps those actions and adds explicit approval where an operation records learning. Subjects can fall below the fold on a crowded Home. The persistent Subjects destination and filter remain reachable. One conditional extra selection is necessary when two originals could satisfy a request. A silent first-match choice risked using the wrong source.

### Task evidence

| Journey | Starting conditions and controls | Observed effect, return and restriction |
| --- | --- | --- |
| J01 | EMPTY, keyboard Home → Open PDF → fixture → page 7 → Home → Back. Optional Welcome and manual subject creation tested independently. | No inference or classification. [Reader before](before/reader.png) and [after](after/reader.png). Canceled onboarding kept work. Missing originals go to [recovery](disconnected-library.png). |
| J02 | EMPTY → What is a basis? → Enter, type another draft, Home → Continue draft. | Same thread and draft, two turns. Separate cancellation in wiChats left no late reply or completed practice. |
| J03 | ES recognition → Analyze B → tuve → save sentence → review generation → approve one → export → separate import → reverse typed hint. | One approved sentence, card and assisted reverse event. Wrong edition rejected, renamed B accepted, explicit new preparation retained familiar lemma. Zero external calls. Decline and form-only variants created zero cards. [Before](before/prepare.png) · [new form](after/j03-tuve.png) · [assisted result](after/j03-assisted.png). |
| J04 | LA two synthetic PDFs, separate page 8 marker, write proof → discuss → hint → branch on problem → independent scope → diagram → return. Submit and schedule deliberately. | [Eligible prefix](after/branch.png), no later parent hint. The same draft returned twice. One submission after approval. [Review before](before/review.png) · [after](after/review.png). Import with two disconnected originals, inspect scheduled problem, explicitly retry and submit. Two total events. |
| J05 | Two subjects with the same filename. Home with selected subject and “Prepare this article”, subject tile, linked chat and Sources. | Four identical article.prepare target hashes, Analyze still awaiting action. No POST. Back preserved chat draft. Pin, remove original, reload → Reconnect → Back → All tools. No substitute source. |
| J06 | MIX → inspect, restrict, correct, archive, branch and remove parent. | [Conversation inventory](conversations.md) reconciles four unique messages and nine projections before deletion. [Memory before](before/memory.png) · [correction](after/memory.png). Updated text replaces superseded support immediately. |
| J07 | OFFLINE four cards, ordinary rating, four matching pairs and typed answer. Inspect review separately. | [Before](before/game.png) · [focused activity](after/game1024.png) · [counts](after/counts1024.png). Card back absent in the accessibility snapshot before reveal. No submission from opening Review. Timed and Zen results in play.spec.ts. |
| J08 | PARTIAL using controlled executor, then Chrome Quick → Standard → review, approve, correct and pause. Explicit chat preview and opt-in P24 separately. | [Pending interpretation](after/refresh.png) · [comparison](after/compare.png). Only changed work repeated. Zero pending on an unchanged repeat. An unsent comparison has zero turns. Pin and pause survived return. Partial network failure was simulated at the executor. |
| J09 | Welcome interrupted → choose Goal only → accept → correct → reuse existing Spanish → restore into new profile. | Current goal only, one subject, unapproved style absent. [Teaching settings](after/j09-preset.png). Separate preset reset, rollback and import. |
| J10 | Compare two-original and branch inventories, activate a 26,337-byte legacy-derived transfer, switch routes. | [Current model controls](after/j10-model.png), confirmed zero distinguished from unknown. See [storage checks](migration.md) and [measurement limits](intelligence.md). Browser-origin usage is an estimate. |
| J11 | [Previous map](before/graph.png) → [Experience](after/explorer-experience.png) → [Knowledge](after/explorer-knowledge.png) → [Intelligence](after/explorer-intelligence-1024.png). | [Walkthrough results](explorer.md). Keyboard path, trace redaction, rejection and return to the original thread without dispatch. |

### U03–U05 · Repairs and repeats

Chrome automation used Enter, Tab, reverse Tab, Escape, editable fields, explicit file selection, reduced motion, browser Back and accessibility snapshots. The paired controls use Playwright focus and direct field entry. Manual inspection covered the rendered invitation, [dense screen](after/dense.png), [narrow filter](after/filter.png), [CSS 200%](after/zoom.png), focused practice, [refresh](after/refresh.png) and [explorer](after/explorer-knowledge.png). Widths tested include 390, 720, 1024, 1440 and 1800. Dense expansion used 30 subjects, 100 threads, two chapter.txt files, long titles and mixed scripts. RETURN, MIX and PARTIAL checks reuse the same core elements in smaller isolated copies. They were not a single simultaneous learner session. CSS zoom emulates reflow, separate from native browser zoom. No human participants, screen-reader session, physical IME or formal certification.

The command prefix for IA5–10 was `node_modules/.bin/playwright test --config artifacts/wi-ui.config.ts wiWorkspace.spec.ts`. Replace the prefix with `npm run test:e2e -- wiWorkspace.spec.ts` for the ordinary isolated runner.

- IA5 added `wiAccess.spec.ts`. Late focus restoration raced a newer key action on J01, J04 and J05. Onboarding passed. Restore during layout with a bounded history. IA6 added `--repeat-each=2` and passed 14/14. Long titles obscured subject discovery on a narrow screen. Constrained the display to two lines and retained the accessible name. The responsive drawer now collapses on resize and restores focus with Escape.
- IA7 appended `wiAccess.spec.ts wiChats.spec.ts wiPrompts.spec.ts wiSources.spec.ts` after typecheck and lint. Passed 17/19. The new global Review assertion matched the preserved hidden reader too. Library export was temporarily disabled while loading an index unrelated to serialization. Removed that dependency and checked readiness at the button. IA8 appended `wiPrompts.spec.ts -g "J03|J04" --repeat-each=2` and passed 6/8. The hidden main still matched. IA9 used the visible schedule paragraph and passed 8/8. IA10 added deliberate disconnected retry and wrong-edition recovery, then passed 2/2 with `wiPrompts.spec.ts -g "Spanish|J04"`.
- Initial keyboard board replay sent the next selection during the pending write. Only one pair counted. Wait for each saved count, then continue. Both development and production runs reached the second board with four separate matches. The earlier card stayed unrevealed on the support detour. A new subject field now waits for the library before accepting Enter. See the [final gate](release.md) for full-suite failures and reruns.


Additional R09 proof. `WI_TEST_URL=http://127.0.0.1:5192 node intelligent_experience/reports/replay.mjs --timers` on the built preview first stopped when the test assumed the completed game's mode would still be the next selection. Explicitly reselect matching before each board. [Rerun](after/timer-measurements.json) passed at both sizes with scripted 30, 60 and 120 second deadlines. Advancing 121 more seconds left the subsequent Zen board active, without an old deadline. Six deliberate saved attempts, no POST or page error. The final launcher used `npm run preview -- --port 5192 --strictPort` via the equivalent Vite preview API in a disposable process.


An equivalent [saved runner configuration](browser.config.ts) resolves the temporary paths relative to the reports directory. For an isolated rerun use `node_modules/.bin/playwright test --config intelligent_experience/reports/browser.config.ts --workers=2`.
