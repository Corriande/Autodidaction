# Explorer implementation record

## WI-M28 through WI-M32 · Current walkthroughs

The current entry opens [four linked walkthroughs](./README.md). They use [paths.json](paths.json), independently generated from the referenced Desktop sources by [buildPaths.mjs](scripts/buildPaths.mjs). The [verification record](../intelligent_experience/reports/explorer.md) identifies source coverage, commands, synthetic trace boundaries and limitations. Use `node interactive_repo_graph/scripts/buildPaths.mjs --working` for an uncommitted checkout. To pin a reviewed commit, inspect `node interactive_repo_graph/scripts/buildPaths.mjs --diff HEAD`, update [path interpretations](data/pathways.mjs) and run `node interactive_repo_graph/scripts/buildPaths.mjs --update HEAD`. Keep the previous candidate pin until changes have been reviewed. Run `--probe` and `--check`, followed by `node interactive_repo_graph/scripts/testCapture.mjs` and both viewer browser suites. Run `npm run build` then `node interactive_repo_graph/tests/desktop.mjs` to verify the production handoff.

The earlier map and its original source pin remain available through **Earlier map**. The record below describes that historical entry.

## GG-M27 · Subject workspace refresh

The current [graph.json](graph.json) describes committed Desktop revision `bccbc5145423646a4029b33b1e5c85ad5ebc7cb4` on `global_topics_glossary_flashcard_features`. The comparison uses `0e6c798ebdfe050a2b7ddc42396f7d8fe063032e`. The extractor reads Git objects, so changes to the explorer and subsequent reports are outside the pinned Desktop implementation. See the [Desktop validation record](../autodidaction-glossary-harness/reports/validation-results.md) for the separate application gates.

The initial comparison found one stale standalone-clear confirmation. The new wording distinguishes standalone erasure from practice history, subject deletion and clearing the subject library. All 67 changed inventory paths now have an owner. The 115 TypeScript modules each have a direct excerpt. There are 129 distinct referenced files and 76 linked test paths. The graph retains existing node IDs for the implemented subject features. GG-D09 retired the former speech proposal. It is absent from the current graph. Personal annotations for a retired ID stay in the notebook.

The five additional traces follow the learner, application and provider through actual code paths. The final revision keeps the linked-learning opt-out within the tab, invalidates stale editors across tabs, scopes unlinked exercise reviews by source version, page and number, and checks that a textbook note has permitted source pages before card drafting. A separate hidden-span grammar activity remains an idea. The supporting language fixtures establish representation and routing. They do not establish live linguistic accuracy.

From the repository root, the refresh used these commands.

```sh
node interactive_repo_graph/scripts/build.mjs --diff bccbc51
node interactive_repo_graph/scripts/build.mjs --update bccbc51
node interactive_repo_graph/scripts/build.mjs --build
node interactive_repo_graph/scripts/build.mjs --check
node interactive_repo_graph/tests/browser.mjs
```

After updating the anchors, the independent rebuild matched the saved JSON. The Chrome run passed using the local Pages subpath. It exercised the overview, filters, each new trace, fit and zoom, focused neighborhoods, search for Deletion scope, inspection of eraseHistory, history navigation and both responsive widths. It also checked every node’s immediate neighborhood. The desktop captures `artifacts/atlas-garden.png`, `atlas-subject-evidence.png` and `atlas-subject-overview.png` showed distinct labels and no clipped entities, including all 27 subject features at 88% fit. At 390 pixels the overview opens at readable scale with panning. The list and inspector provide larger text for compressed neighborhoods.

The checks did not publish the site, access external source URLs, call live providers or refresh the historical PDF. The following sections preserve the original explorer build record and its original counts.

## Historical investigation and design

The baseline is the Desktop checkout of `Corriande/Autodidaction`, branch `chat_first_exp` at `0e6c798ebdfe050a2b7ddc42396f7d8fe063032e`. The new guide is being developed on `repo_graph0`. The requested Mobile-style Pages path is a deployment test path. No mobile implementation was inspected or changed.

The audit started with [agent instructions](../phase2_harness/AGENTS.md), [goals](../phase2_harness/GOALS.md), [plans](../phase2_harness/PLANS.md), [decisions](../phase2_harness/DECISIONS.md), [the six CF specifications](../phase2_harness/chat-first-redesign/) and [the implementation log](../phase2_harness/harness/build-log.md). Traces were checked against entry points, React components, repositories, runtime services, schemas, server adapters, tests and fixtures. The current implementation governs the descriptions. D034/D043, D033/D048 and D010/D045 are navigable examples of intentions that changed.

The main organizing question was what happens to one piece of evidence, from the learner's selected source through authorization and subsequent use. A hierarchy of responsibilities supports the first reading. Cross-cutting edges, ordered steps and stable IDs let the other views ask different questions of the same implementation.

| Stage             | Decision and verification                                                                                                                                                                                              |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Inventory      | Trace browser and server boundaries, from `src/main.tsx` through `src/ui/App.tsx`, `Environment`, `ChatService` and the loopback provider middleware. Index 84 TypeScript modules.                                     |
| 2. Contract       | Extract committed files, symbol locations and bounded source ranges. Keep human-readable interpretations in domain files. Check unique IDs, parents, links, anchors, statuses and optional fields.                     |
| 3. Graph          | Use deterministic top-down system cards, expandable nested children, SVG connectors and separate breadth-first neighborhoods. The provider subtree gets a second column at high density.                               |
| 4. Inspector      | Show applicable responsibilities, permissions, failures, limitations, relationships, relevant code and tests. Keep excerpts usable offline. Use pinned GitHub links for full files.                                    |
| 5. Perspectives   | Keep ordered handoffs independent of deduplicated edges. Validate repeated visits to the transcript, cache checks, PDF reconstruction before replacement and optional solution linking against actual execution order. |
| 6. Labs           | Simulate bounded context, repeated model passes, approval revisions, portable restoration, local activities and UTC review intervals. Separate the CF5 measured mock workload from hypothetical tokens.                |
| 7. Ideas          | Use principle and historical nodes plus ten comparisons with distinct impact lists. Store private annotations only in browser local storage.                                                                           |
| 8. GlossaryGarden | Separate seventeen proposed features across five phases. Require earlier-phase prerequisites and real Desktop targets. Reject observed edges involving a proposed entity.                                              |
| 9. Maintenance    | Compare Git blobs and TypeScript exports, report affected nodes, preserve earlier ownership where available, and require review for missing or ambiguous evidence.                                                     |
| 10. Integration   | Test both raw static subpath hosting and the Vite Desktop entry. Review multiple widths, dense expansion, source and neighborhood views. Recheck all Desktop gates.                                                    |

### Renderer choice

React Flow was a plausible choice for custom React nodes, interaction handling and a minimap, especially given the production React stack. Svelte Flow would add a second framework. ELK.js can route dense layered dependencies, but relocating all nodes on expansion would disrupt this map's stable system ordering. The guide needs a read-only reference, six standard system groups, deterministic neighborhood columns and static files runnable directly from a project path. Native browser modules, accessible HTML controls and SVG satisfy these needs without another runtime dependency or asset build. The trade-off is maintaining custom gesture, layout and camera code. If arbitrary editing or dense edge routing becomes central, reconsider that trade-off. This was a design evaluation, without benchmarking library implementations.

### Validation record

- The pinned graph passed `--build` and `--check`. All 84 indexed modules have a direct excerpt. The snapshot has 152 nodes, 614 relations, 604 source links including shared excerpts, 94 distinct referenced files and 51 related test files. A same-commit comparison produces no changed files. An earlier-revision comparison surfaced stale anchors.
- The browser suite runs a restricted loopback server beneath `/Autodidaction_mobile/` and rejects unexpected external requests. It checks the entry redirect, history and camera restoration, minimap, pan, fit, zoom, expansion, direction, depth, filtering, search, exact source links, annotation escaping and persistence, planning overlays, traces, comparisons, files and six labs. Captures are written under ignored `artifacts/`.
- Reviewed Chrome captures at 1440 × 900, 1100 × 780 and 390 × 844. Adjusted minimap clearance, high-density layout and the readable neighbor list. Verified that the existing Vite URL opens Desktop and that `/interactive_repo_graph/` loads all six system cards there.
- `npm run check` passed fixture validation, 209 unit and integration tests, type checking, lint, a Vite build, 43 Desktop browser tests and one production smoke test. The build retained the existing large-chunk warning. No live provider, account or search service was exercised.
- The guide's JS and MJS were checked separately with the repository ESLint configuration and browser/Node globals. The Desktop lint script targets Desktop files only.

### Coverage boundaries

The module inventory covers authored TypeScript under `src/` and `server/`. Tests, harness text and entry/configuration files support specific claims. The graph omits dependency internals, generated bundles, individual private helpers and unobserved runtime behavior. Local import analysis resolves literal relative paths. It cannot infer arbitrary dynamic resolution, call frequency or a complete call graph. Source excerpts are evidence locations and may end inside a longer function. Test paths are coverage leads.

Execution views illustrate particular branches and can omit retries, alternate providers and exceptional paths. The interactive models use educational examples. The measured sample was taken on one machine with a generated textbook and mock services. Real token consumption, delegated account limits and reset times, service availability, long-running memory behavior and external processing quality remain unverified. Browser emulation leaves physical touch interaction, assistive technology, other browser engines and a fresh installation on each supported platform open. The static Pages path was tested locally. Publishing, remote site configuration and GlossaryGarden implementation are outside this change.
