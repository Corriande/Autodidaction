# Architecture explorer · WI-M28 through WI-M32

Local Desktop branch `intelligent_experience`, base `3bbddc2`. The [entry point](../../interactive_repo_graph/README.md) opens four synthetic questions. Use `node interactive_repo_graph/scripts/serve.mjs` for the standalone site at [localhost](http://127.0.0.1:5174/). Use `npm run dev` for [Desktop](http://127.0.0.1:5173/) and its [companion](http://127.0.0.1:5173/interactive_repo_graph/). The production build copies an explicit list of public assets under `dist/interactive_repo_graph/`. The guide never imports the running Desktop, opens its database, invokes an action or reads a learner configuration.

## WI-M28 · index and trace boundary

`node interactive_repo_graph/scripts/build.mjs --diff HEAD` compared the earlier map with the committed base without the uncommitted feature files. That check had no stale anchors and did not include the working feature files. `node interactive_repo_graph/scripts/build.mjs --check` reproduced its pinned `bccbc51` graph of 168 entities, 705 relations, 115 modules and 683 source links. **Earlier map** labels that historical implementation. Old URLs, annotations, the notebook and labs remain available. The historical PDF was not regenerated.

The [new shared index](../../interactive_repo_graph/paths.json) is generated separately. `node interactive_repo_graph/scripts/buildPaths.mjs --working` reads the referenced source files and tests from the working tree. The digest covers these inputs. The JSON also records a path and line for each declaration. Source extraction uses TypeScript to verify named declarations, read the 11 navigation entries, 13 tool IDs and the 24 operation bindings. The module names, editable status and classification come from the actual Desktop seed. The viewer does not ship effective private prompt text. The [curated paths](../../interactive_repo_graph/data/pathways.mjs) define example order, edges, alternatives, failure handling, explanations and test assignments. They require review after changes to implementation semantics. The [generator](../../interactive_repo_graph/scripts/buildPaths.mjs) checks the references. It cannot prove the interpretation of a paragraph or the completeness of an individual test.

The working run `working-251f27139f3b78` included the production handoff. A subsequent `--check` detected concurrent changes to application inputs. Rebuilt with `--working` and reran `--probe` and `--check` at `working-55bfe7e6e0cdc5`, SHA-256 `55bfe7e6e0cdc50c2db27acdb615f22e1c179f70a14452062b710a46a8739451`. The recorded index contained 82 entities including 34 journey steps, 52 symbols across 27 implementation files, 15 supporting test paths and 102 typed edges. All assigned references resolved. The current digest in `paths.json` takes precedence after another reviewed refresh. There is no external link to an uncommitted symbol. Working revisions show its path, name and local line. The generator also supports `--update HEAD` for a subsequently committed Desktop.

### Recorder and I09

`node interactive_repo_graph/scripts/testCapture.mjs` exercised the production recorder with synthetic IDs, an actual offline response and one in-memory chat write. The controlled tool, denial, retry, approval and stale-result events use the real recorder API with simulated provider passes. No network or tool service was contacted. **14 events, 3 dispatches**. One failed pass plus two successful passes matched the sum in the usage accumulator. The local answer contributed zero remote dispatches, consistent with the counting unit in I05. This test observes counting and projection. See [provider evidence](prompts.md) for the separate transport checks.

The test independently parsed the exported JSON, rejected an unknown field and an invalid event action, found no private marker and verified that recording was initially off. Stopping left the list unchanged. Clearing removed all events. The recorder keeps up to 400 events in tab memory. The viewer reads a deliberately selected JSON file, checks size, counts, allowed fields, IDs, values and ordering, marks provenance unverified and displays related code boundaries by a fixed lookup. The action category identifies related code, which may differ from the exact emitting call site. It cannot prove that an uploaded event happened. Saved files are independent of clearing either application. No private traces were placed in the graph. A scan with `rg -l '/Users/|/private/|[A-Z]:\\\\Users' interactive_repo_graph/*.{json,js,css,html,svg}` found no matching local path in the shipped files.

## WI-M29 · Experience

[Spanish reading](after/explorer-experience.png) begins at Home. Choose **Prepare reading** or search `article.prepare`. A pinned subject task and the discussion shortcut resolve the same subject operation. Without a usable file the path leads to Sources and back to preparation. A separate **Library** walkthrough covers PDF opening, source-free export, restore preview, switch, digest verification and a saved example after disconnection. The **Linear algebra** resume action keeps an unfinished problem through a discussion detour. **All workspaces** and search include entries absent from a personalized card.

## WI-M30 · Knowledge

[ES-01](after/explorer-knowledge.png) starts with the synthetic Article B occurrence *tuve* and familiar lemma *tener*. Follow local comparison, optional P14 ordering and selected-sentence approval. The saved example differs from a completed trial. Create a card and request help on the reverse prompt. The production skill, prompt direction and assistance stay with one origin even if other decks or chats refer to that event. Compare the saved review reason after correction. Extraction can reuse a compatible segment while the comparison changes.

LA-01 follows a written attempt in Book A to a diagram in Book B, a concept link, one submission, an independent review reason, correction and a later request. Branching before a hint does not create an attempt. Disconnecting a source does not invalidate a self-contained question. A different edition requires its own identity. See [integrated learner journeys](journeys.md) and [conversation controls](conversations.md) for the exercised application paths. The labels ES-01 and LA-01 are illustrative identities only.

## WI-M31 · Intelligence

[Branch before the hint](after/explorer-intelligence-1024.png) → inspect the allowed prefix → choose independent coaching → inspect P04 or P05 → follow the confirmed evidence into review. Later parent turns, private preferences and withdrawn interpretations stay outside the selected independent context. The diagram shows local resolution separately from a request and separates the proposal, approval, committed effect and later retrieval. **Tutor & recovery** includes validation, bounded tools on the supported textbook route, summary eligibility, one failed Refresh scope, correction and retry. Module details distinguish fixed operations from editable teaching, seed versions from runtime revisions and unavailable provider limits from observed usage. No live provider metadata or semantic quality claim is made.

## WI-M32 · maintenance and browser checks

Commands ran at the repository root with Node 23.11.0 and disposable installed Chrome profiles.

```sh
node interactive_repo_graph/scripts/buildPaths.mjs --working
node interactive_repo_graph/scripts/buildPaths.mjs --probe
node interactive_repo_graph/scripts/buildPaths.mjs --check
node interactive_repo_graph/scripts/testCapture.mjs
node interactive_repo_graph/tests/pathways.mjs
node interactive_repo_graph/tests/browser.mjs
node_modules/.bin/vite build --outDir artifacts/wi-atlas-dist
node interactive_repo_graph/tests/desktop.mjs artifacts/wi-atlas-dist
```

- The deliberate in-memory probe rejected a retired declaration, missing route, duplicate key, dangling target and unsupported edge. The clean rebuild matched. Initial generation exposed an unmapped P03, then passed with the selection policy mapped. A stale checked-in JSON fails with a rebuild instruction. An unresolved symbol reports its key.
- J11 and U03–04 passed scripted Chrome checks for all four paths, cross-view identity, keyboard search and Escape focus return, empty results, outline, back, inspector expansion, zoom through 200%, selected-step visibility and no horizontal overflow at 1920 × 1080, 1440 × 900, 1024 × 768, 720 × 450 and 390 × 844. The 200% check enlarged diagram and detail text. The 720 × 450 viewport modeled the available area at doubled browser zoom. No operating-system accessibility evaluation was performed. The first narrow view exposed a clipped active step. Replaced the offset calculation with positions relative to the scroll window, added a bounds assertion and inspected the [corrected view](after/explorer-intelligence-390.png). The earlier map suite separately passed graph navigation, simulations, source inspection, annotation isolation, responsive behavior and project subpath hosting.
- The production test built the viewer and Desktop together. Vite completed in 3.97 s with dependency and chunk size warnings. The disposable static-only preview blocked external access. A real Settings opt-in, local chat, stop and download yielded **3 redacted events, 0 remote dispatches**. The test opened the actual explorer link, selected the saved file, checked the rendered count, cleared both lists and returned to the exact conversation URL with two messages. A synthetic private question marker was absent from the file. Repeat against normal `dist` after `npm run build` with `node interactive_repo_graph/tests/desktop.mjs`.
- During test development, direct Node execution lacked the application's Vite environment and default middleware attempted to bind a WebSocket. The capture fixture now loads through Vite SSR with WebSockets and HMR disabled. A first compatibility check waited for a zero-area historical canvas. The corrected check requires its visible workspace node. Final browser tests passed. Live inference, remote GitHub access, publication, assistive hardware and human ease-of-use judgments remain unverified.


## Final candidate

At WI-M35, `node interactive_repo_graph/scripts/buildPaths.mjs --working` followed by `node interactive_repo_graph/scripts/buildPaths.mjs --check` identified `working-e4f6f365a47001`. Counts stayed at 82 records, 52 symbols, 11 surfaces, 13 actions, 24 modules and 102 edges. Reran the probe, testCapture, pathways, browser and desktop commands above successfully. `node interactive_repo_graph/tests/desktop.mjs` also passed on the final dist with three local trace events, zero remote dispatches, manual import, clear and task return. `python3 intelligent_experience/reports/check-candidate.py` compared the built pathways with their working copy.

