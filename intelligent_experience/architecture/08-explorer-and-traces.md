# 08 · Architecture Explorer and execution traces

Build a navigable explanation of the Desktop implementation as it exists at the candidate revision. Begin with learner questions and connect them to verified operations and code. Use data-driven vector or equivalent precise diagram rendering, real UI captures where helpful and an accessible alternative outline. Reuse existing graph tooling if it meets U03–U04.

## Shared index

Give each visible surface, action, operation, data kind, prompt, rule, provider boundary, test and return destination a stable logical key. For each node record a concise title, purpose, applicable states, direct children, related views, implementation status, references and last verified revision. A code reference includes project-relative path and symbol, optional line hint and the evidence that links it to the feature. A proposed item can point to a requirement but cannot impersonate an implementation.

Use typed directed edges such as opens, requires, reads, excludes, proposes, authorizes, writes, invalidates, resumes and verifies. Distinguish optional branches, fallback paths and actual runtime order. One shared knowledge identity can have many occurrences. Do not duplicate a subsystem in three independent hand-maintained diagrams. Generate action and prompt references from their registries. Validate target existence, unlinked primary actions, renamed symbols and dangling edges in the documentation build. Record any manually verified references.

## Three starting views

| View | First screen | Expand a selected path |
| --- | --- | --- |
| Experience | Home, open directly, resume and ask | Action, prerequisites, workspace, effect, error recovery, return route |
| Knowledge | Subject, source occurrence, reusable entry, learner evidence | Alternate forms or concepts, practice skill, correction, review projection and storage |
| Intelligence | Request, local resolution, inference, validation and learning effect | Instructions, allowed and excluded categories, tools, approval, versions, cost and subsequent retrieval |

Start with a small overview that fits the screen. Label the question each view answers. Selecting a node reveals its immediate path and useful adjacent choices. Provide search, breadcrumbs, zoom, fit current selection, keyboard traversal, an outline and back navigation that restores previous selection and viewport. Preserve the corresponding entity when switching views. Defer file paths and metrics to the inspector. Explain cycles by showing a subsequent turn rather than flooding the overview with crossing arrows.

Make adjacent questions useful. At a vocabulary form, invite inspection of why it was highlighted, which skill a hint counted toward and what changes if familiarity is corrected. At a proof branch, invite inspection of the inherited prefix and omitted evidence. Each expansion should answer a concrete question and offer a route back. Clearly label unverified, unavailable and proposed connections.

## Runtime trace contract

Maintain a separate redacted event stream behind deliberate local opt-in. Link events by synthetic trace, operation, parent and dispatch IDs. Record event order and time, surface and action ID, selected module versions, eligible and excluded category counts with reason codes, route, unit-labeled observed usage, tool outcome, approval category, committed effect or failure and invalidation. Distinguish deterministic work from local and remote inference. Track partial, retry and cancellation events. Link code by the shared logical key.

Default to no detailed content capture. Avoid raw prompts with learner text, hidden solutions, provider secrets, source excerpts, keystrokes, internal reasoning and private paths. An explicit short-lived local diagnostic view may show authorized application-visible request portions with appropriate redaction. Never expose excluded material through a tooltip. Stop capture on disable, offer clearing, bound retention and keep diagnostics outside ordinary exports. An inspector reads records and never reexecutes actions. Label sample traces distinctly from live observations.

## Required paths

For ES, follow the card on Home through article resolution, extraction, local comparison, P14 preview, selected sentence, card creation, typed hint, assisted event and later refresh. Show the alternate cached path and the change after correction. For LA, follow resume, branch before hint, independent scope, Book B diagram, one attempt and later review. Show why subsequent retrieval cannot use a withdrawn interpretation. Use both in the code-reference check and the learner-facing walkthrough.

At phase exit verify a selected path fits without losing readable labels, return preserves focus, the same event is recognizable across views, and a reader can distinguish a suggested operation from a committed mutation. Test J11 and I09. Include captures, index coverage and known missing references in reports/explorer.md.
