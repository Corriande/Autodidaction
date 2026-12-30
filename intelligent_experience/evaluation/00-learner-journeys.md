# J · Learner journeys and fixture identities

Test the same tasks before design, in both prototypes, during integration and at release. Preserve a before inventory outside the app under test. Run a fresh copy per scenario unless a continuation is specified. For each check record task text, entry point, exact clicks or keystrokes, resulting screen, focus and selection, durable changes, dispatches and recovery. Distinguish a navigation change from learning evidence. Use a fixed clock and stable synthetic IDs. Adapt the fixture representation to real schemas.

## Shared fixtures

| Fixture | Seed and independent expectation |
| --- | --- |
| EMPTY | Clean installation, empty library, no model, no prior sessions. Also test with an available controlled tutor. |
| RETURN | Combined ES and LA seeds below, an unclassified question, due Spanish review, one active math attempt, one completed past attempt, an archived chat, a pinned action, one dismissed suggestion. |
| ES | Article A contains “Tengo tiempo para leer.” Record recognition of tener only. Article B contains “Ayer tuve tiempo para leer.” No saved form tuve yet. Add “Hablamos por teléfono” and “Ayer hablamos por teléfono” as comparison spans. |
| LA | Book A page 7 contains a synthetic task about linear independence with a solution on a separate page. Book B has a related diagram. One concept, two possible occurrences. A parent chat has a question followed by a hint. Place unique synthetic answer markers in excluded text, crop and tool output. |
| MIX | RETURN plus an unrelated subject with a unique private marker in text, summary and archived record. One shared attempt is referenced from two threads. Add old and corrected versions of an observation. |
| OFFLINE | RETURN with no provider, connected originals removed, a complete saved problem, a saved excerpt and four distinct cards. |
| PARTIAL | Standard refresh for two changed subjects. One subtask succeeds, another fails, then a correction arrives before retry. |
| DENSE | Deterministically expand RETURN with at least 30 subjects, 100 threads, long titles and repeated filenames. Preserve the same target tasks. Record the seed and dataset sizes. |

For ES and LA create original synthetic files with explicit locators. Use harmless unique markers, never learner data. Store expected provenance and counts separately. R and I suites extend these fixtures.

## J01 · Enter without friction

On EMPTY reload Home. Locate Welcome, import, open material and new chat. Try each from a clean copy. Cancel model setup and import. Open a PDF directly without an interview. Verify the reader shows the requested page, no subject was forced and no inference occurred. A model-dependent action explains how to connect and preserves the draft. A new learner can still configure a subject manually.

## J02 · Ask or resume directly

Enter “What is a basis?” on Home without a subject or file. With the controlled tutor, submit once and continue in one thread. Return Home, reopen the thread and check the title and last turn. Follow a deep link to the reader, consult a note and return. Record how many fields had to be filled and whether the question was repeated. Cancel an unsent draft and verify it does not create a completed practice record.

## J03 · Prepare Spanish and carry learning forward

Start at the Spanish card, select Article B and request a short preview. Identify “tuve” as a form with no record under a recognized lemma. Inspect its sentence. On separate copies test ignore and mark familiar. Neither action should generate a card. In the main run save the sentence and one approved card with the sentence reference. Open the article at the occurrence. On a parallel copy of this same session, change form familiarity while extraction is still available. Rerun the preview. Expect new ranking inputs and reuse of eligible unchanged analysis without a new extraction call.

Disconnect the file. Practice the card in reverse with a hint. Expect one assisted event with the correct direction. Restore the learning state in a fresh session and review the card without the original. Open in original should request reconnection, reject a wrong edition and return to the right passage after a valid selection. After this cold restore, explicitly preparing the reconnected article may require fresh extraction. No source analysis cache travels with the state. Recheck that current form knowledge still influences the result.

## J04 · Resume a proof without spoiling it

From RETURN continue the active LA task. Branch at the question before the hint. Choose independent context and explain a geometric approach. The learner’s text must not include the protected marker. Inspect the assembled context and displayed assistance for protected markers and later parent turns. Link the Book B diagram to the same concept. Navigate back to the exact attempt and unfinished draft. Branching and linking must not create another attempt. After an explicit completion, inspect the review reason, disconnect both books and use the self-contained problem for a later review. Distinguish that deliberate later attempt from duplicates.

## J05 · Several entrances, one action

Start article preparation from Home, chat, a subject card and Sources on equivalent copies. Compare resolved capability ID, target, effect, consent and return route. The initiating surface can vary. Preview alone registers nothing. Remove the source, pin the action, inject a bad recommendation and disable AI. Find the pinned recovery path and All tools. Cancel reconnection without losing the original place.

## J06 · Control learning memory

In MIX inspect a statement, the observed attempt and the tutor interpretation derived from it. Open an unrelated chat with no previous learning. Search and archive the old thread. Toggle its eligibility separately. Test broad then restricted retrieval, correct a mistaken conclusion and issue the same question before refreshing. No stale or unrelated claim may reappear. Inspect branch survival after parent deletion and the explicit consequences of removing shared material.

## J07 · Choose practice or review

On OFFLINE inspect due work, including the controlling date and last review. Leave without starting. Play a prepared card, a matching board and typed recall. Resume an interrupted exercise and an existing lesson where supported. Check answers remain protected until permitted. Start one review deliberately, submit once and replay the acknowledgment. Compare attempts, hints, modality and scheduled effects to the independent inventory.

## J08 · Refresh with a correction

On PARTIAL inspect scope, archive inclusion, estimates and model route. Cancel before execution. Run Quick on one subject, then Standard with changed evidence. Interrupt and resume. Reject a proposed weakness and approve a different change. Inspect a rotating insight, pause it, open its evidence and start a draft conversation. Pause, dismissal and pinning survive navigation. Check I06 for stale work and usage. No dismissed suggestion returns unchanged.

## J09 · Personalize without lock-in

Start Welcome, give a goal, interrupt to study, return, amend the goal and accept only a subset of proposed changes. Reopen Learning Interview. Check that the old goal is not treated as current. Compare a custom tutor preset with the default, override one subject, switch routes, ask for a brief answer and reset only that override. Reimport a clean preset into EMPTY. No profile, private evidence or credentials should travel with it.

## J10 · Inspect the library and model

Compare imported bytes, current portable size, working storage, source availability, branch storage, note counts and activity dates to a known inventory. Drill into one topic and return. Switch between a provider with usage, a count-only adapter and an unavailable route. Verify stale allowance is never attached to the new route. Distinguish no usage data from a confirmed zero.

## J11 · Explain the system

Follow J03 and J04 through Experience, Knowledge and Intelligence. Fit just the relevant path, inspect a symbol, trace an approval to a single write, correct an observation and inspect the next retrieval. Find local-only operations and failed or excluded paths. Verify fixture labels and opt-in trace behavior. Return to the same selected node and then the learner task without rerunning it.
