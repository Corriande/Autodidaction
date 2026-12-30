# Desktop tutor research baseline

The candidate is the working tree on 3bbddc2 described by [the operation gate](../prompts.md). No account access or live calls were used. The fixture model is a controlled compatible text route with tools and vision disabled. Its responses were authored to exercise validation. They are not measurements of tutor effectiveness.

## Reproduce

Run from the Desktop repository root with the installed lockfile dependencies.

```sh
npm test -- tests/wiResearch.test.ts
shasum -a 256 intelligent_experience/reports/research-baseline/{registry,captures}.json
```

The read-only test starts a fresh in-memory profile and a new subject for each operation. It compares the loaded registry, controls and tasks to runtime values, assembles six real operations, intercepts the actual serialized compatible request, returns typed synthetic output, and compares the validated results and policy digests against the frozen captures. All controlled HTTP calls run inside the test process. The three additional clarification passes vary P02 and restore the prior preset with a personal P15 override intact. The measurement source is the instrumented provider adapter.

| Artifact | Use |
| --- | --- |
| [Registry](registry.json) | 24 runtime modules with protected rules, editable text where permitted, selectors, validators, versioned contracts, tools, limits and tests. Operational controls remain compiled into the app. |
| [Pre-update](pre-update.json) | Extracted application-authored instructions at base 3bbddc2. This is historical source material, not an executable reconstruction of a previous session. Some prompts were constructed at runtime. |
| [Defaults](defaults.json) | The 21 shipped teaching fragments. Three Functional operations have no editable text. |
| [Minimal control](minimal.json) | Global preset using one neutral instruction per editable field. No permission or response rule changes. |
| [Task set](tasks.json) | Fixture inputs, initial learning state, expected boundaries and controlled responses for clarification, derivation, hint, correction, production and optional analogy. |
| [Captures](captures.json) | Selected module IDs and versions, system policy digest, scoped task, context, validated result, provider passes, tool count, unavailable token coverage and effect counts for each case. |
| [Experiment](experiment.json) and [comparison](comparison.json) | A subject override of P02 and the before/after observations. The experiment measures composition. A fixed mock response is expected to stay the same. |

Frozen registry SHA-256 `f1331a9e2cb1505c8e6929fb8e864a7538caf45959d4bde6a358ed34089fb917`. Captures SHA-256 `fe76656802be5c8f1134ba51ec6a520babf66649bd30596466de580194d9cace`. To intentionally replace this candidate benchmark on another revision, preserve a separate copy first and run `WI_FREEZE=1 npm test -- tests/wiResearch.test.ts` followed by the read-only test. This writes benchmark files only. Never point the operation at personal data.

## Try and revert an experimental preset

Use a separate disposable browser profile with synthetic data. In Settings → Teaching defaults, select Global for the minimal control or a new test subject for the experiment. Open Versions and sharing, export the currently applied preset first, import the appropriate JSON and inspect the full override list and effective wording. Import stages a replacement of this scope. To preserve unrelated overrides in the same scope, use the single advanced fragment field instead. Check Fixed rules and apply. Run the same request in a fresh thread with the same scope, evidence, model and tool capabilities. Restore the exported preset or preview and apply the earlier version. History retains at most 16 revisions. Resetting an individual subject fragment restores inheritance. The main comparison test merges the experimental P02 into an isolated fixture instead of changing personal settings.

## Open questions

Educational reviewers still need to assess whether brief responses are sufficiently accurate, whether derivations expose the right intermediate steps, whether hints preserve productive struggle and how well explanations transfer across languages or domains. Human evaluation and separately authorized live adapter studies are outside this baseline. No conclusion about preference or learning outcomes follows from these deterministic checks.
