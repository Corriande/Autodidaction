# U · Usability and accessibility evaluation

The question for a redesign is whether a learner can recognize the right action, predict what will happen and continue studying afterwards. Collect evidence at WI-M01, WI-M03–04, during workspace integration and again at WI-M33. Use J fixtures. Keep the same question, window, zoom, starting route and content across comparisons. Record any unavoidable difference.

## U01 · First use and competing layouts

Compare the current application with two interactive variants. Variant A centers a study invitation with immediate subject actions. Variant B centers one concrete resumption with a secondary invitation. Test EMPTY, RETURN and DENSE. A prototype may use a fixture for unfinished subsystems. Connect at least one route to the real app and label every simulated step. Use identical destination behavior to isolate layout.

Give tasks without naming UI controls. Examples include “I have five minutes to work on Spanish”, “I only want to read this PDF”, “Ask about linear independence without a textbook”, and “Continue yesterday’s unfinished argument”. Inspect the first visible screen before scrolling. Record the first plausible control, alternatives that compete with it, visible model status and how an unavailable model affects the task. On EMPTY, avoid disabled clutter and avoid a mandatory questionnaire.

## U02 · Task cost and selection rule

For each task log ability to start and complete, activations before useful work, navigational backtracks, repeated entries of context, requests, mistaken writes and whether the interruption returns to the right place. Count intentional confirmations separately. Entering a whole question is one input, not one action per letter. Record file chooser interactions separately. Compare like with like. Measure elapsed time on matching conditions and identify model waits.

At WI-M04 freeze targets before integration. Use these default acceptance rules unless stronger evidence supports a documented refinement.

- A supported direct open and an unclassified question require no preparatory classification. A visible unfinished task should open through one resume action when all prerequisites are present.
- No required action becomes unreachable when suggestions are missing. Avoid extra navigation on the three short routes. Record any unavoidable added step, its benefit and an alternative considered.
- Required journeys must complete with no lost active work, repeated context caused by navigation, unrequested inference or ambiguous state change. Returning from a support panel must not restart the task.
- Identify at least one measured improvement in the previously clunky paths. A newly reachable task counts. An improvement in average clicks cannot excuse one blocked task.

Discard a variant that fails a hard invariant. Repair common problems before choosing between two failing variants. Among viable options prefer successful task starts and correct return paths, then fewer unnecessary interactions and a simpler layout. Use Q01 for ties. Preserve the comparison and the reason for choosing. A prototype choice remains revisable at WI-M33.

## U03 · Keyboard and assistive interaction

Complete J01, J03, J04, J07 and J08 without a pointer. Inspect tab and reverse-tab order, visible focus, escape behavior, label association, heading structure, menu semantics and focus after navigation. A closed panel removes its controls from navigation. A dialog contains focus and restores it on exit. Expose timers, selected cards and progress without relying solely on color or motion. Check the accessibility tree for hidden solutions. Do not leak a card back through labels. Provide a keyboard path to essential graph details and image-based study actions. State what was examined with automation and what was checked with actual assistive technology.

## U04 · Space and continuity

Capture representative desktop windows around 1024 × 768, 1440 × 900 and a wide layout. Test at increased zoom including 200 percent. Inspect minimum supported width, long chat names, equations, mixed scripts, dense subjects and the graph inspector. Check clipped primary actions, overlapping panels, readable line lengths and internal scrolling. Collapsing a rail, switching views or changing window size must preserve draft, selection, active attempt and focus. Allow intentional panning within a document or graph while keeping controls reachable.

## U05 · Movement, attention and failure

Enable reduced motion. Verify the insight can remain still, be browsed manually and be opened from a permanent menu. Pause on focus and respect explicit pause. Rotation cannot steal focus or announce every transition. Trigger network failure, storage refusal, missing source, partial refresh and canceled onboarding. Confirm each explains what happened, what was retained and the shortest recovery action. Disable AI, remove recommendations and repeat the direct paths.

## U06 · Evidence and release

For each run in reports/journeys.md record candidate, revision, fixture, task, window, input method, observer type, expected result, path, measurements, artifacts, severity and retest. Pair before and after captures for Home, reader plus chat, a full game, Review, memory correction and the focused explorer. Use synthetic screenshots of actual screens. Where a surface did not exist, pair the candidate with the recorded absence and closest baseline route. Include failed states. Redact paths and credentials.

Separate scripted execution, visual inspection by the agent and voluntary human feedback. A person’s first choice or surprise must come from actual observation. Never invent participants or claim accessibility certification from these checks. Reproduce and repair any blocked required path or misleading action. If a human review is unavailable, state the uncertainty and continue the automated and visual evaluation.
