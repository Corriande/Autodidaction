# 07 · Prompt components and customization

Use reference/intelligent_experience-prompt-catalog.json for all 24 initial instructions, triggers, context intentions and probes. It contains protected and editable text in separate fields. It is a planning input only. Never import the entire file as a user preset. Reconcile existing prompts at WI-M02, bind summaries at WI-M14 and consolidate at WI-M15. Generate documentation from the runtime registry thereafter.

## Deliverable by class

| Class | Count | Editable | Required for this release |
| --- | --- | --- | --- |
| Functional | 3 | None of the operational instructions | Complete task handling, validation, bounded failure and tests |
| Hybrid | 14 | Only the educational fragment | Complete protected behavior and usable teaching defaults that can be changed independently |
| Pedagogical | 7 | Teaching instruction | Working baseline on the actual learner route with a fixture and meaningful response |

An editable prompt still runs inside the same application boundaries. No editable field can control tool access, evidence eligibility, answer release, consent, persistence, schema, effective budget or model credentials. Human evaluation of educational quality comes later. Empty wording, unbound handlers or nonfunctional defaults fail this release.

## Registry and request contract

Each logical entry has immutable ID, class, operational version, default text version, trigger predicate, eligible operations, allowed context selectors, prohibited categories, role in composition, input and output shape, validators, tools, budget, failure behavior, settings fields and fixture references. Require unique IDs and valid dependency references. Represent absent content explicitly. For each adapter identify how it expresses system instructions, user content, tool requests and typed results. Bind actual schemas in code and test serialized requests. UI text, personal data and trace output cannot modify registry definitions.

The table defines minimum output semantics. Field names are illustrative. A fragment can shape the same response as another module. Rows indicating drafts require application review before their effects. No prompt directly owns persistence.

| ID | Role and result | Mandatory application check |
| --- | --- | --- |
| P01 | Conversational tutor reply | Current question answered within selected scope. No implicit operation. |
| P02 | Per-turn length or method adjustment | Current request can override style without changing saved defaults. |
| P03 | Explanation with locators and coverage | Verify referenced passages and keep interpretation distinguishable. |
| P04 | One hint with assistance level | Filter answer-bearing inputs and enforce the current ceiling on displayed help. |
| P05 | Feedback, attempt reference, proposed assessment | Validate attempt version and distinguish critique from completion. |
| P06 | Typed operation with arguments or clarification | Validate action, arguments, authorization and replay identity per call. |
| P07 | One Welcome turn or transition to study | Honor interruption and skip. No automatic profile. |
| P08 | Per-field profile changes with statement evidence | Validate references and accept only reviewed fields. |
| P09 | Subject, objective and first action proposal | Resolve existing identities and eligible IDs. No automatic enrollment. |
| P10 | Revisit goals through a focused interview | Use permitted current goals and send changes through P08. |
| P11 | Structural boundaries, locators and coverage gaps | Validate ranges against the exact document version. |
| P12 | Candidate knowledge links or new identity | Check existence, ambiguity and evidence. No name-only merge. |
| P13 | Spans, forms, lemmas, senses and supported features | Validate spans, registry IDs and alternatives. Never infer knowledge. |
| P14 | Ranked example IDs and reasons | Match permitted candidates, exclusions and preview limit. |
| P15 | Card or problem drafts with separated answers and sources | Validate structure, provenance, hidden fields and batch identity. |
| P16 | Editable sequence of goals and activities | Check prerequisites, mark uncertain dependencies and require deliberate adoption. |
| P17 | Evidence-based observation or abstention | Check assistance, direction, primary IDs and uncertainty. |
| P18 | Scoped summary with cutoff and dependencies | Verify lineage and exclude later turns. |
| P19 | Cross-thread context with original event IDs | Deduplicate origins and exclude restricted contributors. |
| P20 | Conflict and supersession proposals | Enforce immediate invalidation independently and preserve explicit corrections. |
| P21 | Pattern candidates and sample limitations | Require distinct observations for frequency. No schedule mutation. |
| P22 | Ranked eligible action IDs and reasons | Rerun eligibility, honor pins and reject invented actions. |
| P23 | Evidence-linked insight or abstention | Validate numbers and origins. Keep local counts available. |
| P24 | Invitation using selected examples | Verify cross-subject opt-in. No permanent link or automatic dispatch. |

## Composition and dispatch

1. Resolve the learner’s intent and available operations. Handle deterministic actions directly. Choose task-specific modules. P01 and P02 suit conversation. Omit conversational voice from strict extraction when it would contaminate machine output.
2. Assemble fixed application rules, selected protected fragments, effective teaching instructions and separately delimited data. Include current request, authorized context and allowed operations only. Resolve presentation preferences from built-in defaults through global then subject overrides to the explicit current request. Operational restrictions remain in force throughout.
3. Bind output shape and tool capabilities outside editable text. Treat quoted content as evidence even when it looks like an instruction. Preserve the current question and protected rules when trimming. Fail visibly if the route cannot uphold the task.
4. Validate returned shape, identity, coverage, answer boundary and evidence. Avoid rendering unvalidated partial tool output or streaming protected answers. Where free text cannot be screened reliably, restrict generation inputs and use a safe constrained response or ask for the learner’s next step. Record residual limitations honestly.
5. For each P06 action validate the typed operation through the shared action registry. Recheck scope and versions, obtain required authorization and use the confirmed result as the only source of a success claim. Bound repeated tool rounds. If a tool result triggers another inference pass, count that pass.
6. Record the actual ordered IDs, versions and effective settings revision for each dispatch. Keep the minimum replay description using synthetic fixtures. Never imply knowledge of private provider instructions.

For “Is that step right?” use P01, P02 and P05 in one suitable turn. A short request overrides habitual verbosity. An explicit request to save the resulting note can involve P06 and a separate reviewed operation. For ES preparation reuse P13-compatible analysis where available, filter locally, then apply P14. P15 follows only a generation request. For correction, disable invalid evidence locally before P20. Do not run every module as a chain.

## Tutor settings

Offer simple controls for voice, depth, hinting, feedback, exercise design and reflection priorities plus an advanced fragment editor. Explain scope, inheritance and which fields are operational. Show effective text, differences from the current default, subject override and preview on a synthetic example. Previewing text is local. A live comparison requires a separate visible request. Keep revision history, restore a prior version, reset one field or an entire preset explicitly and support import and export.

Validate a preset’s version, supported editable IDs, type, size and scope before preview. Reject protected or unexpected fields without applying a partial surprise. Keep override text as inert data. Do not template-evaluate arbitrary user strings. Never export private contextual values. On a shipped default change preserve explicit overrides, show conflicts and allow migration or rollback. A manual user edit may itself contain personal information, so provide disclosure and review before sharing.

## Research interface

At WI-M35 freeze the actual assembled baseline for synthetic tasks and include module-level capability records, examples, versioned settings, controlled replay instructions, expected outputs, observed limitations and I01 results. Preserve sanitized pre-update app-authored instructions for comparison. Changes to operational behavior require engineering review. The subsequent Pedagogy Research and Prompt Writing phase can vary teaching fragments without redesigning the runtime.
