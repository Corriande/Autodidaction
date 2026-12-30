# AutoDidaction Desktop architecture explorer

The [current walkthroughs](./index.html#path=ES&lens=experience&item=home) follow four learner questions in [AutoDidaction Desktop](../README.md). Experience, Knowledge and Intelligence share the same selected step. The [reference index](paths.json) records a fingerprint of the local implementation and supporting tests. See [verification and limits](../intelligent_experience/reports/explorer.md) for the exact revision and launch checks.

Start with **Spanish reading** and select **Recognize a new form**. Change to Knowledge to compare a form with its lemma. Follow **Use a hint in reverse** to an assisted trial, then inspect a correction. Try **Linear algebra** and **Branch before the hint** to see how inherited history and the independent context differ. **Library** covers original-free recovery. **Tutor & recovery** follows requests through corrections, retry and the next turn.

Press `/` to search actions, names and symbols. Use up and down in the path list, or select **Outline**. **Fit path** centers the current step. **Back** restores the previous view, selection, expansion and scroll. Expand **Implementation evidence** for source locations. Working revisions show local paths and symbol names. Committed snapshots include GitHub links.

For local diagnostics open Desktop Settings and choose **Record events**. Stop when ready and **Save redacted trace**. Open the explorer link in Settings and select the saved file. Only an explicit import reaches this viewer. It keeps a bounded, read-only list in memory. **Clear local view** forgets the loaded list. Clear Desktop events separately and manage your downloaded file locally. The synthetic walkthroughs carry no personal trace.

**Earlier map** keeps the personal notebook, simulations and legacy deep links. It describes [Desktop bccbc51](https://github.com/Corriande/Autodidaction/tree/bccbc5145423646a4029b33b1e5c85ad5ebc7cb4) on `global_topics_glossary_flashcard_features`. The revision comparison starts at the previous guide’s Desktop snapshot, `0e6c798`. Follow the source excerpts offline through a local server. GitHub source links require the pinned commit to be available remotely.

## Open it

From the repository root, run the built-in Node server. It serves the Pages entry and public explorer files on loopback. It needs no package install.

```sh
node interactive_repo_graph/scripts/serve.mjs
```

Open [the local guide](http://127.0.0.1:5174/). You can pass another port as the last argument. The modules and JSON require HTTP. If you already run `npm run dev`, use [the Vite guide URL](http://127.0.0.1:5173/interactive_repo_graph/). Vite still opens Desktop at its root.

For GitHub Pages, the raw repository root [index.html](../index.html) forwards to `./interactive_repo_graph/` with the search string and fragment intact. Relative paths work at a project subpath, including `/Autodidaction_mobile/`. The sources and revision links here describe `Corriande/Autodidaction`. The implementation doesn't configure or publish a GitHub site. A curated static artifact needs only the root index, `.nojekyll` and this folder's top-level HTML, JS, CSS, SVG, JSON and license. Review everything exposed by the publishing source before enabling public access.

The Desktop build includes the public explorer assets under `dist/interactive_repo_graph/`. Desktop has a separate entry in [desktop.html](../desktop.html) selected by [vite.config.ts](../vite.config.ts). `npm run build` continues to create Desktop in `dist/`. The explorer has no backend, authentication, package bundle or external script requirements. Static hosting cannot provide Desktop's loopback tutor API.

## Earlier map tour

1. Select **Tutor engine → Context assembly**. The header of each system shows the size of its full subtree. Open the chevrons for more detail. **Links** explains each direction and distinguishes observed from inferred connections. **Source** opens short numbered excerpts, symbols and tests pinned to the examined commit.
2. Choose **Neighborhood** to fit the selected node with its connections. Purple indicates incoming and mint outgoing. Choose direction and depth, then try filtering by `reads` or observed evidence. The list icon beside the zoom controls searches the full neighborhood. Select any neighbor and choose **Neighborhood** again to follow it.
3. Drag to pan, scroll or pinch to zoom, and click the minimap to recenter. With the canvas focused, use the arrow keys, `+`, `-` and `0` to move, scale and fit. The percentage restores actual size. The focus icon fits the selected node. Use **Architecture** or the brand to return to the overview.
4. Press `⌘K`, `Ctrl+K` or `/` and try `assembleTutorRequest`, `propose_memory` or a file path. **Share** copies a deep link. Try [the diagram trace](http://127.0.0.1:5174/interactive_repo_graph/#view=flow&param=journey-diagram), [the prompt](http://127.0.0.1:5174/interactive_repo_graph/#node=policy&tab=source) or [the inference lab](http://127.0.0.1:5174/interactive_repo_graph/#view=labs&param=inference).
5. Compare **User journeys**, **AI affordances** and **Data lifecycle**. The six labs cover context selection, inference, consent, portability, submitted activities and scheduling. All scenarios use synthetic data. The recorded CF5 workload shows measured fixture counts and timings separately. Token values illustrate how repeated requests accumulate. They do not measure usage, quotas, pricing or reset times.
6. Open **Design questions** to compare possible directions. Select a node and use **Annotate** to attach a note, question or proposal. **My annotations** exports a JSON copy. Notes live in local storage under a stable node ID on this browser and origin. Ports and hosts have separate storage. Clearing site data removes notes. Links exclude annotations, lab inputs and camera coordinates. Avoid sensitive entries, especially on a shared origin.
7. Switch on **GlossaryGarden** to add the subject workspace to the hierarchy and neighborhoods. Its five columns group the implemented paths and their limits. The **Partial** badge identifies a remaining gap. Future ideas in boundary notes are outside the verified behavior.
8. **Release readiness** separates the historical regression record from live or operational work still needed. **Source index** follows local imports and exported names. **Revision changes** connects changed files to potentially affected concepts.

## Five subject and textbook traces

In **User journeys**, select a route and step through the ordered handoffs. Open each linked node for its source excerpt and tests.

- [One concept across two books](./index.html#view=flow&param=journey-bridge) follows correction, reuse and withholding.
- [From article to vocabulary](./index.html#view=flow&param=journey-article) separates extraction, ranking and approval.
- [From sentence to review](./index.html#view=flow&param=journey-cards) follows selected examples through two different kinds of practice.
- [Restore a subject](./index.html#view=flow&param=journey-transfer) covers validation, replay, clean import and unavailable sources.
- [From tutor call to consent](./index.html#view=flow&param=journey-authority) follows the standalone textbook tool path. Subject questions use their own scoped projection and approval checks.

## Reading the evidence

The snapshot contains 168 entities, 705 typed relationships, 115 indexed TypeScript modules and 683 source references, including shared evidence for ideas and journeys. The default map begins with 93 Desktop entities. The subject layer adds 27 features and a root. Other perspectives include 15 journeys with 140 steps, nine principles, three historical discrepancies, ten questions and ten release checks.

| Label                              | Meaning                                                                                                                   |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Tested                             | An implementation or workflow with identified test coverage. Simulated providers establish behavior under those fixtures. |
| Live unverified                    | Source or configuration is present and part of the behavior still needs a real environment.                               |
| Partial                            | The implementation has a specific coverage gap, fallback or known limitation.                                             |
| Historical                         | Earlier design intent with a subsequent decision or change.                                                               |
| Principle, open question, proposed | Curated reasoning about relevant code. Related excerpts establish the existing boundaries.                                |
| Observed relation                  | A curator identified a concrete invocation, read, write, validation or other code path.                                   |
| Inferred relation                  | Architectural grouping, interpretation, trade-off, journey or proposed impact.                                            |

The hierarchy groups responsibilities. Dashed cross-links can terminate on a collapsed parent. Neighborhood assigns each node to its first reachable side and shortest hop, with both directions marked when appropriate. At larger depths it uses grouped columns to limit overlapping paths. The list exposes complete labels and the inspector gives all matching incident relationships. On narrow screens the overview starts at readable width. Fit all gives a compressed global view.

Code and fixtures take precedence over superseded plans. For example, the reader-first plan evolved into a persistent conversation beside the PDF. Digital text now has bounded OCR and vision paths. Preferences can be proposed and still need authorization. See **Design principles → Superseded intentions** for the paired decision records.

## Maintenance and verification

[Maintenance instructions](AGENTS.md) describe the graph contract and update workflow. The [implementation record](BUILD.md) covers investigation, renderer selection, testing and limitations. Use the project's development dependencies and Chrome for checks.

```sh
node interactive_repo_graph/scripts/build.mjs --check
node interactive_repo_graph/tests/browser.mjs
```

The local [Lucide sprite](icons.svg) is generated by `scripts/icons.mjs` from the repository's installed package. See [the license](lucide-license.txt).
