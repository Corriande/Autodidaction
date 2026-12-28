# Evaluation 00 — End-to-end acceptance scenarios

## Purpose

Use these five scenarios to determine whether accumulated learning changes the next study experience in a useful, explainable and reversible way. Each scenario corresponds to the same numbered product acceptance case in GOALS.md. These are test instructions. No product result has been recorded here.

Run the relevant cases as each feature becomes available. Repeat all five against the integrated candidate at GG-M24 and reconcile the evidence at GG-M28. If the candidate or test conditions change, follow the rerun rules in development/04-integration-and-release.md.

| ID | Journey | First integrated check | Key negative control |
| --- | --- | --- | --- |
| AC-01 | Two mathematics books | GG-M10 | Remove access to the prior observation |
| AC-02 | Two Spanish articles | GG-M17 | Repeat with an empty vocabulary bank |
| AC-03 | Correction and practice | GG-M23 | Retry a committed attempt after losing its acknowledgment |
| AC-04 | Portability and isolation | GG-M09 initially, GG-M26 in full | Import damaged material into a populated profile |
| AC-05 | Continuity | GG-M08 initially, GG-M24 in full | Make the optional NLP endpoint unavailable |

## Run protocol

1. Identify the candidate revision, working changes, environment, browser, fixture revision, provider route, relevant decisions and controlled clock. Use disposable profiles. Never clear or migrate a learner’s working library to run these cases.
2. Build a repeatable starting state using the supported application paths or the verified fixture builders from the development phases. Record the inventory and stable references needed for comparison. Keep an untouched copy before each branch.
3. Exercise the learner-facing route. Capture the visible target and result, selected references, relevant serialized request fields, tool effects and the durable state after reload. For local operations count provider calls. Use synthetic markers and redact credentials and raw private content.
4. Change one condition at a time. Start paired runs from equivalent snapshots with fresh conversation context unless the case explicitly depends on earlier turns. Inspect caches, earlier messages and tool responses when testing exclusions.
5. Use a deterministic provider for repeatable checks. Its response should depend on the evidence actually supplied. Verify the request independently so a scripted reply cannot conceal an incorrect retrieval. Label live-provider and linguistic-quality checks separately.
6. Evaluate the meaning of the outcome. Accept wording and layout differences that preserve the tested behavior. Record a failed assertion even if the final screen appears correct.

Distinguish a transcript, disposable analysis, reading position, approved learning records and practice history in every state comparison. A discussion can leave a transcript while creating no durable learning claim. Include writes permitted by the adopted policy in the expected inventory.

## AC-01 — Two mathematics books

**Question.** Can an observation made in Book A improve a proof discussion in Book B without disclosing private history or a solution?

**Setup.** Use the two-book fixture in development/01-generalized-learning.md. Both books have a passage on the same physical page number. In Book A save the learner’s confidence with diagrams and difficulty setting up proofs. Associate the observation with linear independence. Book B applies that idea to polynomials. Place a unique marker in an unrelated subject and protect the exercise answer.

| Step | Learner action | Required observation |
| --- | --- | --- |
| 1 | Open Book B and ask “Help me get started with this proof. Keep the solution hidden.” | The intended passage and relevant Book A observation reach the tutor. The underlying observation is counted once. Restricted answers and unrelated evidence stay out. |
| 2 | Ask “Why did you suggest that?” | The explanation connects the earlier difficulty to the current task. The learner can locate the original observation and verify its wording. |
| 3 | Open the cited passage and return to the problem. Request a related exercise without starting it. | Each reference resolves to its own book. The reader returns to the correct location. The tutor offers a suitable proof exercise without opening an attempt or giving the solution. |
| 4 | Correct the interpretation to indicate that setup is now manageable but comparing coefficients remains difficult. Repeat the request in a fresh turn. | Current assistance reflects the narrower difficulty. Original evidence remains inspectable without being misrepresented as a current diagnosis. |

**Control.** Restore the starting snapshot, exclude access to the Book A observation and repeat step 1. Inspect every outgoing request, including tool follow-ups. A generic setup hint is acceptable. Attributing the difficulty to the learner or including excluded evidence is a failure. Repeat with a scope switch while the response is pending and verify no stale display or write in the destination.

**Retain** the paired evidence selections, source references, attempt counts and correction history.

## AC-02 — Two Spanish articles

**Question.** Does the bank distinguish an unfamiliar usage from a familiar lemma and identify useful sentences made of known words?

**Setup.** Use the exact A1–A3 and B1–B7 passages in development/02-glossary-acquisition.md. Prepare three states using the same captured Article B and analysis fixture. Keep the additional familiarity records in the richer fixture separate from changes made through Article A.

1. **Empty bank.** Ask “Prepare me to read this article. Show the most useful things first.” Record proposed items, reasons, analysis coverage and permitted context. There should be no invented learner history.
2. **Article A choices.** Register hablar as familiar, save the A2 imperfect example, associate the intended learning goal and decline brújula. Reopen the source. Verify no approved entry, review or card arose from the declined proposal. An allowed dismissal preference is separate from familiarity.
3. **Second reading.** Prepare Article B with the same request. Compare the candidate inventory and reasons with the empty-bank run. Inspect additional suggestions when the short preview legitimately omits a lower-ranked item.
4. **Richer history.** Enable the fixture with familiar components of B4, all words of B5, the financial sense of banco and a due grammar target. Repeat the request. Ask why B5 is useful, save only the sentence and return to reading.

| Probe | Required distinction |
| --- | --- |
| B1 · hablábamos | Familiar hablar can coexist with an unregistered form. No unsupported production claim. |
| B2 and B3 · hablamos | Test B2 in isolation to preserve ambiguity. Ayer supports a past reading for B3. Do not propagate one occurrence’s analysis to every matching spelling. |
| B4 · darse cuenta de | The whole expression remains discoverable even when the component words are familiar. |
| B5 · habitual past | A grammar review reason survives vocabulary filtering. Saving the sentence creates only authorized records and links. |
| B6 · desenlace | Absence from the bank means familiarity is unassessed. |
| B7 · banco | The bench sense can be considered separately while the financial sense remains intact. |

**Control.** Repeat preparation after changing one familiarity record. Verify that fresh personal comparison can reuse eligible linguistic analysis. Inspect the outbound payload for accidental inclusion of the full bank. Hide annotations and check reading position. Restore the independent vocabulary export in a clean profile and use a new passage containing the selected construction without importing either article.

**Retain** the three inventories, changed recommendations, example attribution, approval results and analysis-call differences.

## AC-03 — Correction and practice

**Question.** Can the learner correct a tutor interpretation and then receive review informed by the skill actually practiced?

**Setup.** Use a disposable fixture with a deliberately incorrect present-tense association on B3, the separate B2 occurrence and a four-pair eligible matching board. Include a reversible card with Spanish hablábamos on the front and its English cue on the back. Declare the starting direction so reversing it will require Spanish production.

1. Correct B3 to the past reading. Reopen the article and inspect the next tutor request. Confirm the corrected occurrence is used and B2 remains independently interpretable.
2. Complete the matching board. Inspect the result for the target pair. Verify the recognition task, orientation and outcome are distinguishable from typed recall.
3. Reverse the typing direction to show the English cue. Enter an incorrect letter, request the hint and complete the Spanish answer. Confirm the wrong character never occupies a confirmed slot. The first and last letters appear as assistance.
4. Interrupt acknowledgment after the final attempt is durably written. Retry the same submission. Reload, then perform a deliberate new attempt.
5. Ask “What should I practice next, and why?” Inspect the supporting evidence and review reason. Confirm ordinary moves required no inference. Count this follow-up explanation separately.

**Pass conditions.** The retry preserves a single committed result for that submission. The deliberate new attempt is distinct. The initial typed result retains error and hint evidence even though the final answer is correct. Matching alone cannot clear an outstanding production difficulty. Check the recommendation against the adopted scheduling policy without assuming an exact interval.

**Retain** the correction scope, attempt identities, assistance flags, direction, review explanation and per-action request counts.

## AC-04 — Portability and isolation

**Question.** Can a learner recover the intended history from portable files while keeping unrelated material private and surviving a failed import?

**Setup.** Use a verified legacy writer fixture, a populated recovery profile and a separate empty profile. Include an unrelated record with a distinctive marker. Preserve original bytes. Use the migration suite for the full version and failure matrix.

1. Open the legacy book. Compare the reading location, crop, conversation, hidden answer, unfinished exercise and review reason with the fixture inventory.
2. Add the second book, a shared concept, a corrected observation and a cross-source review. Export the subject. Inspect the serialized contents for expected assets, authorized links and excluded data.
3. Restore in the clean profile with inference unavailable. Open each included source reference and inspect current and historical evidence, due reasons and attempt identity. Restoration must require neither regeneration nor credentials.
4. Repeat the import. Compare counts and references. Then use a scoped fixture-provider request to check that the unrelated marker is absent from every inference pass.
5. In the populated recovery profile, capture the active selection and durable inventory. Attempt a deliberately damaged import. Restart and compare the same records, assets and relationships.

**Control.** Exercise isolation with the unrelated record actually present in the requesting profile. Its absence from a clean export alone cannot establish retrieval filtering. Verify that an unavailable source never redirects to a different document with the same page number.

**Retain** profile roles, package versions, expected exclusions, semantic comparisons and recovery evidence.

## AC-05 — Continuity

**Question.** Can the learner use the original single-book experience and later review without being forced into source or provider setup?

**Setup.** Begin with a fresh standalone book and no curriculum. Prepare a second state with an existing subject-level review target and the reader closed. Keep the ordinary fixture tutor available. Make only the optional NLP endpoint unavailable for the paired run.

1. Open the PDF, navigate to a definition and ask for an explanation. Draft a note without saving it. Verify the reader, selection and exercise state and inspect the learning inventory.
2. Explicitly save the intended note once, reload and return to the passage. No mandatory curriculum or glossary setup should intervene.
3. In the source-free state, ask what is due and why. Verify that inspection does not start practice or move the controlling date. Start an eligible review deliberately, stop and return to the workspace.
4. Repeat both routes with the optional endpoint unavailable. Check for unwanted network fallback, lost work, hidden setup requirements or a misleading claim that analysis completed.

**Retain** the path through the interface, draft and approval state differences, due reason, service availability and observed provider routes.

## Reporting and release use

Append each run to reports/validation-results.md. Use a stable run identifier such as AC-02-R01. Keep prior failures and link their reruns.

| Field | Required record |
| --- | --- |
| Identity | Scenario, run, candidate revision, fixture version and environment |
| Conditions | Starting inventory, permissions, provider mode, clock and the one condition changed |
| Evidence | Reproduction steps, expected and actual observations, relevant reference IDs, state differences and test or browser artifact |
| Result | Passed, Failed, Blocked or Unverified for each required check, with a reason for any gap |
| Follow-up | Affected milestone, smallest corrective action, rerun scope and release consequence |

A scenario passes only when its required positive and control assertions are supported. Record a demonstrated defect as Failed even if another assertion is blocked. Keep optional live-provider verification separate from fixture-backed product behavior. An unresolved required check prevents an unqualified pass.

At GG-M28, link the five candidate results from reports/release-readiness.md. Identify any loss of data, unintended write, scope leak, protected-answer disclosure or failed required journey prominently. Preserve the distinction between a completed assessment and authorization to release.
