# Autodidaction Desktop × GlossaryGarden
## 01 — Learning affordances

### Purpose and use

An affordance is an action someone can discover, perform and understand in a particular situation. In Autodidaction, examine both sides of a learning interaction. What can the learner do with the material? What can the tutor perceive, retrieve, explain or change on the learner’s behalf?

A learner may be able to ask about a selection while the tutor receives only the visible page. The tutor may have a tool for retrieving an exercise while the learner has no way to tell whether asking about it will start an attempt. Each is a gap worth investigating even when the underlying feature exists.

Use this guide in GG-M01 after the GG-M00 baseline trace. Record findings in reports/architecture-audit.md. Use them to compare designs in GG-M02 and support the GG-M03 review. Revisit the same journeys during GG-M24. Phase 0 covers inspection, baseline checks and documentation only.

The behaviors below are targets and probes. Establish current behavior from the inspected revision. A proposed glossary workflow may have no current entry point. Record the nearest supported action, where the path ends and which existing capabilities could serve the rest.

## 1. Trace an interaction from both sides

For every journey, capture the learner’s intention before identifying the control, prompt or data structure that might implement it. Follow one action from the interface into the tutor request and back to the restored application.

| Point in the interaction | Learner’s perspective | Tutor and application evidence |
| --- | --- | --- |
| Discovery | How would I know this is possible? | Visible action, chat suggestion, keyboard path or documented command. Distinguish an advertised action from a reachable one. |
| Reference | What does “this” mean here? | Inspect the selected passage, visible page, active exercise, conversation target and source identifiers. Identify which reference wins. |
| Scope | Which previous experiences can influence this answer? | Inspect permitted subject, source and evidence references after filtering. Identify what leaves the device. |
| Action | Am I asking for explanation, preparation, practice or a change? | Identify the prompt, available tools, local handler, validation and effective write authority. |
| Feedback | What happened and why? | Inspect the displayed result, its attribution, approval state and any error or unavailable capability. |
| Recovery | Can I correct this, resume reading or undo a mistake? | Compare the reader position, study cursor, pending proposals, attempts, review schedule and restored records. |

Use two independent labels for each finding. For availability, use **reachable**, **partial**, **absent** or **unverified**. For evidence, cite **observed UI**, **request trace**, **persisted state**, **code**, or **design proposal** as applicable. An inaccessible live provider leaves behavior unverified unless another verified path establishes it. Record fixture results separately.

## 2. Four journeys to investigate

Use synthetic material and isolated storage. Give fixtures distinct source names and distinguishable passages. Include a relevant observation and an unrelated one whose accidental inclusion would be easy to detect. Inspect requests and state changes directly wherever possible.

### A. Ask about a textbook without starting practice

**Starting state.** Open a standalone mathematics PDF. Select part of a definition near a numbered exercise. Where supported, leave an earlier exercise in progress and a saved highlight on another page.

1. Ask “What does this definition mean geometrically? Keep the exercise unsolved.” Check what the tutor actually receives. Verify whether the selected text, page, earlier highlight or active exercise determines the response.
2. Ask “Which exercise did I leave unfinished?” Inspect the lookup for accidental navigation, answer disclosure or attempt creation.
3. Ask “Draft a note about the distinction. Don’t save it.” Compare the draft with the actual saved learning records. Then explicitly save the intended note once and restore the session.
4. Return to the passage. Identify any scroll position, selection or practice state the learner had to reconstruct.

**Variation.** Remove the selection and repeat “What does this refer to?” If multiple targets remain plausible, evaluate whether the interface exposes a useful reference or the tutor asks a focused question. Record any mismatch between what the learner sees and what the tutor assumes.

**Design consequence.** Determine whether a clearer reference, better context selection or a distinct read-only operation would resolve the friction. Preserve the ability to study without first creating a subject.

### B. Transfer a learning observation between textbooks

**Starting state.** Book A introduces independence geometrically. Book B asks whether a set of polynomials is linearly independent. The learner has saved “I can see the picture but don't know how to start the proof.” Include an unrelated observation from another subject.

1. From Book B, ask “Have I dealt with this kind of reasoning before?” Trace how a learner could locate the earlier insight and how the tutor could find it. Identify whether the learner must recall the original wording, reopen Book A or paste earlier chat.
2. Ask for a first step while keeping the exercise unsolved. Check whether the tutor can connect the proof technique to the new setting without assuming the learner has already mastered it.
3. Correct the observation to “I can set up the equation now. Comparing coefficients is the difficult part.” Inspect which interpretation guides the next suggestion and whether the original attempt remains available.
4. Repeat with Book A outside the permitted scope. Compare the selected evidence and tutor attribution. A generic mathematical hint may remain appropriate in both runs.

**Variation.** Use the same word in unrelated contexts, such as a basis of a vector space and the basis for an argument. Also test equivalent terminology that shares few words. Record false matches and missed matches separately.

**Design consequence.** Identify where stable concept references would outperform page or text matching. Show whether a note can remain useful before anyone assigns it a concept.

### C. Prepare an article and keep reading

**Starting state.** In Article A, the learner registered hablar, saved an imperfect-tense example and declined another suggestion. Article B includes hablábamos, an ambiguous occurrence of hablamos and a familiar word in a new expression.

1. Ask “Help me read this without stopping so often. Show only the most useful things first.” Inspect whether analysis can use the source text separately from personalized ranking.
2. Select a suggestion and ask “Why this sentence?” Look for a specific link to a learning goal, unfamiliar use or prior difficulty. Check whether the tutor distinguishes an unregistered form from an unknown lemma.
3. Mark one proposed entry familiar, edit a second, decline a third and save a sentence without adding its individual words. Compare the preview, committed changes and restored state. Retry the same submission.
4. Resume reading at the same location. Correct one grammatical association and prepare the article again. Check that the new selection reflects the correction even when source analysis is reused.

**Variation.** Compare an empty bank with the populated bank on identical text. Include a sentence made entirely of familiar words that illustrates a useful construction. Repeat with article extraction unavailable and inspect the pasted-text path.

**Design consequence.** Identify which questions require the full sentence, which can be answered by local lookup and which need selected personal evidence. Keep support available while allowing the learner to read without annotations.

### D. Review without opening a source

**Starting state.** Select a subject with a due review, one unfinished problem and compatible cards. Leave the reader closed or without an active source.

1. Ask “What should I review today, and why?” Verify that inspecting the queue leaves attempts and the schedule unchanged. Trace the controlling reason behind the proposed activity.
2. Choose a practice activity directly, then repeat through chat in a fresh fixture. Compare the target, permitted evidence collection and resulting session.
3. Match a word correctly, then request a hint during reverse typing. Inspect whether direction, assistance and outcome remain distinguishable. Retry a submission after an interrupted response.
4. Ask for an explanation of a mistake, return to the session and finish. Check whether the discussion itself was counted as another attempt. Inspect the next recommendation.

**Variation.** For mathematics, pair successful definition recall with an unresolved proof difficulty. Check whether the tutor can recommend a proof exercise while preserving the existing problem restrictions.

**Design consequence.** Determine which evidence is common to practice activities and which details remain specific to each mode. Verify that reviewing a due item, starting an attempt and completing it remain distinguishable.

## 3. Map authority separately from capability

Fill in an observed read/write matrix during the audit. Use these expectations to flag discrepancies. Distinguish ordinary conversation persistence, operational state, disposable analysis and durable learner records. A chat transcript may persist even when a request produces no learning update. Test any stronger privacy promise separately.

| Learner action | Relevant reads | Expected effect or boundary |
| --- | --- | --- |
| Ask about a passage | Current selection and permitted context | Explain within scope. Preserve exercise state and hidden answers. |
| Look up a saved item | Requested inventory or record | Leave navigation, attempts and due dates unchanged unless explicitly requested. |
| Analyze an article | Source text and analysis configuration | Reusable temporary analysis may be created. No inferred familiarity or automatic enrollment in review. |
| Ask for a personalized preview | Analysis plus permitted knowledge and goals | Show candidates with reasons. A candidate has no status as approved knowledge. |
| Save selected entries | Reviewed subset, current versions and target scope | Apply only authorized changes once. A stale batch requires reconciliation. |
| Submit an answer | Active activity, direction and assistance | Record the permitted attempt under the applicable collection policy. Keep broader interpretations distinguishable. |
| Correct an interpretation | Current claim and linked evidence | Use the corrected interpretation in future retrieval. Preserve the original evidence subject to retention rules. |
| Switch sources during inference | Originating request and current scope | Prevent a late result from updating the wrong source, subject or activity. |

For each actual write, identify who initiated it, which component authorized it, what is visible to the learner and whether it can be corrected or removed. Record unresolved defaults under GG-Q05. A model-generated suggestion cannot authorize its own execution.

## 4. Decide where an interaction belongs

Compare the shortest existing route with the most useful proposed route. Count repeated explanations, required confirmations, context switches and lost positions. Use those observations to locate friction. A deliberate confirmation before an irreversible change may be valuable.

| Learner need | First approach to investigate | Evidence that another control is warranted |
| --- | --- | --- |
| Describe a goal or ask an open question | Natural conversation anchored to the active material | Repeated ambiguity about the target or permitted scope |
| Inspect why help appeared | A concise reason with a link to the supporting example | Learners need to compare conflicting evidence or correct a link |
| Review many candidate changes | An editable selection with a clear commit action | Learners repeatedly need to group or filter candidates |
| Perform a fast repeated action | A local keyboard and pointer interaction | A learner needs accessible alternatives or help with a specific response |
| Resume a study task | Restore the activity and its source reference | Several plausible destinations require an explicit choice |

Before recommending a new panel, required field, model call or tool, show the learner action it enables. Consider exposing an existing action more clearly, passing a better reference, combining repeated confirmations or removing redundant state. Preserve distinctions whose loss could cause unintended writes, exposure of private history or misleading learning claims.

## 5. Deliverables for the architecture audit

Add one concise section per journey to reports/architecture-audit.md. Link to the GG-M00 baseline trace where behavior is shared. Use the following record for each material finding.

- **Intention and starting state** — learner request, active locations, synthetic records and permitted scope.
- **Observed path** — entry point, relevant handlers or tools, selected evidence, visible response and persisted changes.
- **Evidence and limits** — revision, path and symbol, test or reproduction steps, availability label and any unverified boundary.
- **Friction and consequence** — a specific repeated task, misleading inference, inaccessible capability, lost context or unintended change.
- **Smallest useful change** — what to preserve, simplify, expose or add. Explain any additional storage, inference or approval burden.
- **Verification** — the expected observable difference, a control case and the goal or open decision affected.

Conclude with a short list of changes ranked by learner consequence and dependency. Separate existing regressions from proposed capabilities. Trace scope and portability findings to GG-Q01 through GG-Q04, authority to GG-Q05, identity resolution to GG-Q06, review behavior to GG-Q07 and retrieval or cache behavior to GG-Q08.

GG-M01 is ready for review when all four journeys have a learner path and a tutor path, the write boundaries are documented, missing capabilities are distinguished from unverified ones, and GG-M02 has concrete alternatives to compare. An unavailable future feature can be a complete investigation finding. Its implementation remains in the appropriate later milestone.
