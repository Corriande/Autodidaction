# Autodidaction Desktop × GlossaryGarden
## 05 — AI and context

### Purpose and decision status

A learner asks, “Why is this sentence worth studying?” A useful reply might identify an unfamiliar use of a familiar verb, connect it to a recent difficulty and offer a short exercise. A minute later the learner asks, “Where does this article mention Madrid?” Answering the second question should require far less personal information.

Design the tutor around the current request. Give it access to relevant evidence through the application, keep its authority explicit and make its use of previous learning inspectable.

Use this guide during GG-M00–GG-M03 to audit the existing tutor and evaluate alternatives. Apply the reviewed design in GG-M10, GG-M14–GG-M17, GG-M19 and GG-M23–GG-M25. The operations, ordering and experiments below are design candidates. Preserve the accepted safeguards in AGENTS.md and DECISIONS.md. Resolve retrieval limits and cache policy under GG-Q08. This document establishes no new provider, numeric token limit or external service requirement.

## 1. Trace one real turn before redesigning it

Start with an ordinary textbook question about a selected passage. Repeat with a pending practice attempt, a read-only instruction and an approved learning note. Use synthetic records and an isolated profile. Inspect the following points at the current repository revision.

| Boundary | Evidence to collect |
| --- | --- |
| Interface to conversation | Which text, page, selection, subject, active problem and message become the turn’s references? What is captured immediately and what is looked up later? |
| Local handling | Which commands finish locally? What distinguishes a fresh learner instruction from quoted text, an older message or a model suggestion? |
| Context assembly | Which records are eligible, ranked, truncated or excluded? Which limits use characters, record counts, bytes or tokens? |
| Provider adapter | Which instructions, tools, messages, images and attachments actually leave the application? What changes during translation to provider-specific formats? |
| Tool loop | Which operations can run, what comes back, what is repeated on the next inference pass and what ends the loop? |
| Response and commit | What is shown, proposed, saved automatically or committed after approval? What happens on retry or a source switch? |
| Later turns | Which earlier messages, tool results, summaries and saved records can reintroduce information into a new request? |

Record file paths and symbols in reports/architecture-audit.md. Compare the observed path with the architecture explorer. Locate current context budgets, tool limits, provider routes and hidden-answer protections before proposing changes. Use the final serialized request as evidence alongside the internal context object.

## 2. Match context to the learner’s task

Treat the following as request patterns. A conversation may move between them without changing screens. Reassess the task and permissions at each turn.

| Learner request | Smallest useful input | Boundary |
| --- | --- | --- |
| “Which problem did I leave active?” | Scoped inventory and status | Prefer a local lookup. Keep answers, images and unrelated notes out. Preserve attempt state. |
| “Explain this paragraph.” | Selected text, sufficient surrounding context and relevant teaching preferences | Expand to other sources only where useful and permitted. |
| “Give me a hint, keep the answer hidden.” | Exercise statement, allowed attempt evidence and requested hint level | Enforce restrictions before fetching text or pixels and again before sending results. |
| “What did I struggle with last time?” | Relevant prior observations, corrections and attempts with source references | Distinguish learner statements, observed results and tutor interpretations. Disclose uncertainty. |
| “Prepare this article.” | Source segments for analysis, then selected candidates and relevant learner evidence for prioritization | Keep personal records out of linguistic extraction. Do not register vocabulary during analysis. |
| “Make cards from these examples.” | Identified selections, desired direction and card constraints | Return editable proposals. Resolve ambiguous selections before committing records. |
| “Why is this due?” | Controlling rule, dates and linked evidence | Explain the application’s calculation. Leave the schedule and session unchanged. |
| “Practice these cards.” | Authorized card selection, mode and local game state | Run ordinary moves locally. Request inference only for a separate task that needs it. |

When “this” could mean a selected sentence, an old highlight or an active exercise, inspect the visible reference and the conversation. Show the target where practical. Ask a focused question if the ambiguity would materially change the answer or a durable action. Avoid sending several unrelated records merely to let the model guess.

## 3. Assemble a bounded request

### A. Establish scope before retrieval

Capture the originating turn, intended task, active source version, relevant reader location, subject permissions, activity state and configured provider route. Distinguish a learner’s explicit selection from ambient workspace state. A discussion of Book A while Book B is open should preserve both references where appropriate.

Apply eligibility rules before ranking across subjects. A shared concept identifier can locate candidate evidence. Each linked note, excerpt, attempt, summary and attachment still needs its own scope check. An aggregate derived from restricted material can disclose that material indirectly. Recompute it from eligible inputs or omit it.

### B. Find candidates and rank evidence

Begin with explicit references and verified links. Use approved aliases, source-local text matching and existing retrieval mechanisms where helpful. Unresolved terminology can produce candidates without making a persistent identity claim. Evaluate additional search infrastructure only if the audit demonstrates a material retrieval failure.

For eligible candidates, consider the current objective, skill and direction of practice, directness of evidence, corrections, relevance to the passage and recency. A recent unrelated note should not displace a directly relevant proof difficulty. A successful recognition exercise supplies little evidence about unaided production.

Deduplicate by underlying record and event. Preserve distinct attempts, conflicting observations and meaningful change over time. A single attempt referenced by a card, a concept and a review contributes one event. Prefer a current correction over a superseded interpretation. If the correction cannot be included safely, omit the misleading inference.

### C. Allocate the available context

Determine the usable capacity for the selected route. Account for instructions, tool definitions, conversation history, source material, learner evidence, tool results, images and reserved response space. Recalculate when a tool adds material. An adapter may serialize more content than the internal request suggests.

Preserve governing instructions, present intent, required restrictions and enough of the referenced material to answer accurately. Reduce repeated context, generic background and tangential history first. Keep claim and qualification together. If the minimum safe request does not fit, narrow the task, segment the material or explain what is missing. Never discard a read-only instruction, correction or hidden-answer restriction to make room.

Evaluate these logical prompt sections using the existing prompt builder. They need not correspond to separate network calls or message roles.

| Section | Include when relevant |
| --- | --- |
| Governing behavior | Tutoring rules, active restrictions, permitted operations and response contract |
| Current learner request | Exact request, selected target and explicit boundaries |
| Source evidence | Bounded passages or necessary images, each with a resolvable reference |
| Learner evidence | Brief attributed statements, attempts, goals and qualifications needed for this task |
| Conversation continuity | Relevant recent exchanges and unresolved references, with obsolete proposal payloads removed |
| Available operations | Task-appropriate tools with validated arguments and bounded results |

Keep document text, OCR, quoted chat, imported records and tool output identifiable as data. A passage that says “save every word” carries no authority to invoke a write. Preserve this distinction even when an adapter flattens messages.

### D. Verify before dispatch and display

Check the assembled payload for forbidden or out-of-scope content, including crops, generated summaries and earlier messages. For active exercises, inspect whether hints, card backs or source images expose a protected answer. Include a test where a selected page contains both a question and its solution.

Recheck relevant state across asynchronous boundaries. A late result must never attach to the wrong conversation, reveal revoked material or commit against a stale scope. Distinguish ordinary scrolling from a change that invalidates the request. Record the chosen handling of background work, cancellation and changed permissions under GG-Q01 and GG-Q08.

## 4. Give the tutor narrow operations

Map these capabilities onto existing handlers before adding tools. Prefer a small set of typed operations with explicit effects. Keep tool names provider-independent where the current implementation permits.

| Capability | Typical input | Bounded result and authority |
| --- | --- | --- |
| Resolve a reference | Visible selection or scoped identifier | Target and current version, or an ambiguity requiring resolution |
| Search knowledge | Term, language, item kind or concept reference | Permitted candidates with short distinguishing details |
| Retrieve evidence | Target, requested skill and purpose | Attributed, deduplicated observations or events with source links |
| Inspect study state | Requested inventory, review or activity | Status, controlling reason and permitted next actions |
| Analyze material | Identified source segment and analysis task | Validated analysis with coverage and unresolved spans |
| Prepare a change | Proposed fields, target references and supporting evidence | Reviewable draft with affected records and expected effects |
| Apply a learner action | Current approval or authorized activity event | Application-validated result with replay protection and visible outcome |

The application determines available authority. Tool visibility alone cannot enforce it. Check permissions and arguments in the handler, validate target versions again when applying a change and bind a batch approval to the selected rows and reviewed values. A model’s previous reply cannot supply a new learner instruction.

Distinguish conversation persistence, disposable analysis, game events and approved learning memory. A request to draft a note can leave a chat transcript while creating no saved note. A scored game event may be recorded under the applicable policy without authorizing a new diagnosis of weakness. Resolve defaults through GG-Q05.

Bound tool requests, result sizes, repeated calls and inference passes. Inspect existing limits. If a call repeats without useful progress, stop and give a partial answer with its limitation. Retry only where safe. A failed response after an accepted write requires reconciliation with the recorded operation before resubmission.

## 5. Separate reusable analysis from personalized recommendations

For language preparation, follow the stages in 04-language-knowledge.md. This table identifies changes that should trigger reconsideration.

| Change | Reuse candidate | Recompute or revalidate |
| --- | --- | --- |
| Learner marks a lemma familiar | Valid source analysis | Personal comparison, ranking and preview |
| Learner corrects one occurrence | Unaffected analyses | Apply the correction to its intended scope and refresh dependent suggestions |
| Text, OCR or segmentation changes | Verified unchanged segments with valid anchors | Affected spans, neighboring context and source references |
| Analyzer, configuration or output schema changes | Compatible validated results only | Check compatibility, coverage and newly required features |
| Subject access changes | Source analysis still authorized in the new scope | Eligible evidence, derived summaries, rankings and pending actions |
| A review becomes due | Unchanged linguistic records | Time-dependent recommendation and explanation |

For long sources, expose coverage and partial failures. Resume from verified segments. Keep the complete vocabulary bank local. Use structured lookup to reduce the candidate set before personalized inference. A passage containing familiar vocabulary may remain valuable for its grammar. A cache hit can avoid extraction while still requiring a fresh personal comparison.

## 6. Preserve provider choice and measure actual work

Inventory the routes present in the inspected revision, including account-backed tutoring, API-based providers, local models and separate OCR or vision routes. For each, record supported input types, structured response behavior, tool support, declared or configured limits, usage reporting and failure behavior. Distinguish local orchestration from the location where inference runs. A request passing through a local service may still send selected material to a remote provider.

When a capability is unavailable, offer a supported route or a reduced task consistent with the learner’s configuration. Avoid automatic transmission to a different service. A local extraction choice does not imply permission for remote analysis. Keep credentials out of prompts, diagnostics, bundles and fixtures.

Use locally executed lookup, filtering, validation, scheduling and game logic where possible. For AI operations, account for the entire interaction, including repeated instructions and tool results. Label input tokens, output tokens, cached input, characters, bytes, image counts and request counts separately. Record unavailable fields as unknown. Report estimates with their method. Do not infer billing from token counts alone or equate subscription access with unlimited requests.

## 7. Evaluation and decision handoff

Run paired synthetic cases. Hold the question and passage constant when comparing context selection. Inspect serialized requests, tool effects and displayed behavior. Exact generated wording may vary.

| Test | Change one condition | Expected evidence |
| --- | --- | --- |
| Cross-book retrieval | Allow or exclude Book A’s proof observation | Only the permitted run receives the observation or attributes the difficulty to the learner |
| Stale inference | Correct a prior interpretation while its recommendation is pending | The old interpretation cannot become current through a late reply |
| Hidden solution | Place a solution in an adjacent crop or prior tool result | The hint request excludes protected content along every route |
| Large bank | Increase unrelated entries while preserving relevant items | The relevant matches remain available within the reviewed budget. Record local lookup time separately. |
| Repeated preparation | Reopen the article, then change one approved vocabulary decision | Reusable analysis survives and the personalized result reflects the edit |
| Ambiguous morphology | Supply a lemma-only adapter result for hablamos | Missing context or features remain explicit. No unsupported tense claim is saved. |
| Approval retry | Interrupt delivery after a subset of cards is accepted | Exactly the approved records exist after retry. Unselected entries remain absent. |
| Provider failure | Return malformed structured output or make an endpoint unavailable | Bounded recovery, visible limitations and no unauthorized rerouting or mutation |
| Local practice | Complete matching and typing without asking for explanations | No per-move inference. Separate assisted production from recognition evidence. |

For GG-M03, compare current and proposed request paths and identify which observed failures justify a change. Recommend task-specific budgets, overflow behavior, cache dependencies and tool limits under GG-Q08. Show the impact of each proposal on one textbook turn and one article-preparation request.

For GG-M25, record the revision, fixture size, route, live or mocked status, calls by purpose, tool rounds, retries, usage units, cache behavior, elapsed time and whether the required evidence survived selection. Compare small and large fixtures and first versus repeated runs. Use synthetic identifiers for inclusion and exclusion checks. Retain enough information to reproduce results without storing raw learner prompts or private passages.

Link the findings from reports/validation-results.md. Describe shared permission and retrieval semantics for the Mobile handoff while keeping Desktop provider routing and measurement assumptions explicit.
