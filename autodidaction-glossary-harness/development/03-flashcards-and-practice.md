# Phase 3 — Flashcards and practice

## Assignment

Implement GG-M18 through GG-M21 and GG-M23 in Desktop. A learner can turn selected material into editable flashcards, practice in either direction and inspect how the results affect future review. Demonstrate the complete workflow with language and mathematics material.

GG-D09 retires M22. Move directly from M21 to M23. Exclude spoken quizzes, speech dependencies, scaffolding and related tests. Preserve written readings, pronunciation metadata and unrelated existing capabilities.

### Entry and execution

Confirm Phase 2 exit evidence, current revision and authorized scope. Read AGENTS.md, the Phase 3 plan, the current handoff and the GG-M17 selection contract. Locate the approved paths for knowledge references, source attribution, interactive rendering, memory proposals, attempt submission, scheduling and portable storage. Consult GG-D04, GG-D05, GG-D08 and the current resolutions of GG-Q05 and GG-Q07.

| Milestone | Depends on | Goals | Deliverable |
| --- | --- | --- | --- |
| GG-M18 | Phase 2 exit | G02, G06, G07 | Editable card library and shared activity result contract |
| GG-M19 | GG-M18 | G03, G04, G06 | Reviewed creation from individual selections through whole books |
| GG-M20 | GG-M18 | G01, G06 | Standard review and four-pair matching |
| GG-M21 | GG-M18 | G05, G06 | Reversible typed recall |
| GG-M23 | GG-M19, GG-M20, GG-M21 | G03, G06, G07 | Shared evidence, review decisions and mixed practice |

Use manually authored fixtures to test each mode independently after GG-M18. Connect generation and all modes in GG-M23. Add storage, validation, accessible interaction and clean restoration alongside each feature. Preserve ordinary reading and existing problem behavior.

## Shared fixtures

Carry forward Article B and the two-book proof example. Create a small deterministic deck with at least eight eligible pairs so consecutive boards can vary. Include a second deck with fewer than four eligible pairs. Use original examples or redistributable fixtures.

| Material | Exercise it supports | Boundary to check |
| --- | --- | --- |
| hablábamos ↔ we used to speak | Recognition and Spanish production | Record the tested direction and whether the accent required assistance. |
| banco del parque ↔ park bench | Context-specific meaning | A different sense of banco should not become an accepted answer automatically. |
| hablar and conversar, both paired with “to speak” | Ambiguous matching board | Avoid requiring the learner to guess an invisible card identity. |
| darse cuenta de ↔ to realize | Multiword typing | Preserve spaces, accepted spelling variants and visible answer length. |
| 食べる with the explicitly accepted reading たべる | Composition input | A reading is eligible only for a prompt that tests that reading. |
| Span, basis, rank and kernel with distinct concise definitions | Mathematics matching and review | Matching definitions alone leaves proof-writing evidence unchanged. |
| A source-linked diagram, formula and open-ended proof prompt | Standard review | Preserve safe rendering and explain any unavailable direction or mode. |

Add fixtures for one- and two-letter words, punctuation, equal prefixes, alternative answers of different lengths and composed versus decomposed accents. Use a controlled clock and reproducible shuffles in tests. Capture provider call counts without logging learner content.

## GG-M18 — Card library and activity results

**Outcome.** The learner can author, inspect, edit and organize a card once and use it in compatible activities.

1. Represent front and back content, permitted alternatives by direction, stable identity, revision, optional source locations and knowledge links. Preserve supported text, mathematical notation and image assets through the existing trusted renderer. Keep card identity independent of deck membership and knowledge identity.
2. Support a learner-authored card with no source. Show the original passage where available. Handle a missing source without redirecting to a different edition or losing independently retained content.
3. Allow selection from a deck, topic, source, vocabulary collection or review queue where applicable. Deduplicate repeated paths to the same card. Show which cards are eligible for the selected mode and direction, with reasons for exclusions and a useful alternative.
4. Keep canonical sides stable. Flipping, changing the prompt side or swapping matching columns changes presentation. It must never rewrite the card or silently reuse the wrong answer variants.
5. Agree on a result contract before implementing modes. Reuse existing activity and attempt mechanisms where compatible. Preserve the stricter validation of textbook problems.

| Result information | Use in later review |
| --- | --- |
| Session, activity and attempt identity | Distinguish a retried write from a new attempt |
| Card revision and relevant knowledge references | Recover what the learner actually saw after later edits |
| Mode, prompt side, answer side and skill | Distinguish recognition, self-assessment and typed production |
| Outcome and level of assistance | Separate correct, incorrect, skipped, revealed, assisted and interrupted cases as applicable |
| Error counts, learner rating and timing where relevant | Preserve meaningful observations without inferring difficulty from elapsed time alone |
| Event time and applicable policy | Explain when and why the result entered learning history |

Capture only information needed under the approved collection policy. Avoid storing raw keystroke streams. Explain what a session will record before the learner begins.

**Verify and hand off.** Restore a mixed deck in a clean profile without provider access. Edit a previously attempted card and verify the earlier result remains interpretable. Test direction-specific eligibility, removed assets, duplicate deck membership and source-independent authoring. Document the result contract and compatibility function used by all modes.

## GG-M19 — Generation and management

**Outcome.** The learner can create cards from a conversation, an approved selection or a whole PDF while controlling which proposals enter their collection.

1. Connect manual creation, chat, selected passages, saved sentences, vocabulary, highlights, learning notes, topics and textbook sections to a shared editable preview. Consume the GG-M17 selection contract. Revalidate target references, permitted examples, direction and versions when used. Do not regenerate declined rows from the surrounding article.
2. Keep source-derived claims traceable to the selected passage. Distinguish generated examples from direct quotations. Respect hidden answers and active practice restrictions. A generation request must not disclose a protected solution through a card back, crop or preview.
3. Let the learner edit both sides, inspect references, add accepted alternatives, change destination, deselect rows and cancel. Flag probable duplicates while keeping separate senses and complementary cards available. A reversed view of an existing pair may already satisfy the request.
4. For whole PDFs, establish the requested scope and provider route. Process bounded sections with source anchors. Show completed, remaining, failed and skipped ranges. Permit partial review, cancellation and explicit resumption. Do not silently restart paid inference on opening an imported bundle.
5. Preserve accepted work across cancellation. On resume, verify source revision and job state, avoid repeating completed work and reconcile already accepted rows. A late response from a canceled job must not commit cards.

**Verify and hand off.** Create cards from Article B and a mathematics passage. Use a multi-section fixture with an overlapping excerpt, a malformed response and an interrupted acknowledgment. Approve a subset, cancel, reload and resume. Compare exact card identities and references before and after retry. Confirm no duplicate approvals, hidden solutions or unrelated source content. Record call counts and remaining live-provider checks for GG-M25.

## GG-M20 — Standard review and matching

### Standard cards

Show one chosen side at a time. Provide reveal, flip, self-assessment, skip, source access and an explicit request for tutor explanation. Restore the learner’s place after discussion. Keep explanation content from revealing an active protected answer. Record the learner’s rating separately from any objectively checked result. Flipping alone supplies no evidence of successful recall.

### Four-pair matching

1. Render exactly two columns and four rows. Put all four prompts on one side and the shuffled counterparts on the other. Let the learner choose which column shows the front. Provide keyboard and pointer selection, visible focus and feedback beyond color.
2. Build boards from four distinct, unambiguous pairs. Check the rendered choices and accepted equivalents. If a deck cannot yield a fair board, explain why and offer another compatible activity or a broader selection. Never pad with duplicates.
3. Support selecting, revising and clearing a choice. On a mismatch, provide immediate feedback and allow another try. On a match, resolve that pair once. Prevent repeated activation and stale inputs from affecting a replacement board.
4. Deliver timed play and endless untimed Zen play. Keep the time rules visible before starting. If exact timed variants remain unspecified, use a configurable countdown with selectable durations as the initial implementation and document the choice. Define when the clock starts, how pauses or backgrounding affect it and how ties at expiry are handled.
5. In Zen mode, omit the countdown and automatically supply another board after each completion until the learner stops. Cycle fairly through eligible material. Support a deck of exactly four by reshuffling. An explicit stop must end the session cleanly.
6. Keep score and individual evidence distinguishable. Preserve completed pairs on exit. Expiry or interruption alone cannot establish that every remaining answer was wrong.

**Verify and hand off.** Exercise both column orientations, the ambiguous deck, fewer than four pairs, repeated clicks, keyboard-only play, expiry during selection, backgrounding, stop and restart. Run multiple Zen boards. Check that no old timer affects the next mode and that no ordinary move makes a provider request. Document the board eligibility rules and timing behavior.

## GG-M21 — Typed recall

**Outcome.** By default show the back and ask the learner to type the front. Allow the reverse direction and make the requested answer clear.

1. Display the answer length with visible slots for user-perceived characters. Preserve word boundaries. Make any automatically supplied punctuation or spacing understandable. Keep screen-reader feedback concise and avoid exposing the unrevealed answer through accessibility labels.
2. Accept only correct next characters into confirmed slots. Reject an incorrect character without advancing or erasing the accepted prefix. Give immediate feedback. Handle deletion, replacement, paste and rapid input consistently. Document the paste policy and how assisted input affects evidence.
3. Normalize canonically equivalent Unicode sequences for comparison while preserving display text. Make case and accent policies explicit. Test the meaningful contrast between hablo and habló. During keyboard composition, allow an uncommitted editing buffer and validate the committed result once. Never count intermediate Japanese composition events as failed guesses.
4. Resolve the tension between fixed slots and alternatives before rendering. One workable approach is to select a target spelling for the round and disclose its expected length. Keep compatible alternatives available and let the learner switch explicitly to a different-length accepted form without a false error. Test shared prefixes and prevent a hybrid assembled from incompatible alternatives.
5. The hint reveals the first and last letter of the target answer. Keep interior spaces visible. For one or two letters, reveal only the available positions and mark the result assisted. A hint alone must never create an unaided success. Preserve hint use across backspacing and retries of the same submission.
6. Support skip, next, direction change and exit. Apply a direction change at a clear prompt boundary. Do not transfer typed letters or hint state to another prompt. Record a completed result once.

**Verify and hand off.** Exercise both directions and all edge fixtures. Trace a wrong first character, a later correction, a hint and a successful completion. Confirm the visual slots, accepted value, assistance and error counts agree. Verify no per-keystroke inference or raw input log. Record actual browser and input-method coverage separately from simulated composition events.

## GG-M23 — Shared evidence and review

1. Connect reviewed results from each mode to the existing learner evidence and scheduling paths. Use the recorded GG-Q05 and GG-Q07 decisions. Preserve the established distinction between inspecting review, starting it, submitting a result and changing a due date.
2. Keep activity-specific evidence interpretable. Matching supports recognition among visible alternatives. Typed recall with constrained input includes immediate feedback. Preserve mistakes even when the final displayed answer is correct. A self-rating remains the learner’s judgment.
3. Associate evidence with the skill actually exercised. A multi-concept card can reference several targets without awarding independent mastery to each. Avoid double-counting a result reached through several decks, a topic and a review queue.
4. Support a mixed session of cards and textbook problems. Preserve answer protection, resumable states, activity-specific assistance and the learner’s place. Allow explanations without logging the discussion as another attempt.
5. Explain the next recommendation using relevant evidence and the controlling scheduling reason. If scheduling requires acceptance, keep proposed and committed changes separate. A success in matching must leave an unresolved production or proof difficulty visible.
6. Exercise interrupted writes, duplicate delivery and subsequent deliberate attempts. Restore the session history in a clean profile and inspect evidence after a card revision.

## Phase exit — One item, different evidence

| Run | Learner action | Required observation |
| --- | --- | --- |
| A | Generate and approve a language card and a mathematics card using the preceding fixtures | Each points to the intended material. Excluded rows remain absent. |
| B | Match the language item, then reverse direction and type it with a hint | Recognition and assisted production remain distinct. The review explanation reflects the applicable skill. |
| C | Match a definition, then resume an unfinished proof | The proof difficulty and hidden-answer protections survive. |
| D | Retry the last submission after a lost acknowledgment, then intentionally practice again | The retry produces no duplicate. The new attempt has a distinct identity. |
| E | Export, restore and play locally without inference access | Historical evidence remains inspectable. Standard reveal, matching and typing work without model calls. |

Repeat the Phase 1 and Phase 2 core journeys. Run applicable repository checks and browser tests. Link fixture revisions, observed call counts, accessibility checks, timer and input coverage, restoration results and known limitations in reports/validation-results.md. Update PROGRESS.md, HANDOFF.md and any affected decisions. When exit evidence is complete and scope permits, continue to GG-M24 in development/04-integration-and-release.md.
