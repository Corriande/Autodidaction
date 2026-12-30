# Autodidaction
## Workspace and Intelligence Redesign
### Product and architecture brief for the next Desktop harness

**Status.** This is the proposed design baseline following the GlossaryGarden implementation. It consolidates product decisions, assigns work to two initiatives and identifies what the repository audit must establish. It contains no claims that the updated interface or intelligence behavior has already been verified. Keep it alongside the harness as a reference.

## 1. Product identity

**Autodidaction is a personal learning workspace that remembers what you have studied and helps you decide what to explore next.**

A learner can bring their own materials, model and methods of study. Their history can outlast the file they were reading, the conversation in which an idea emerged and the model they used. They decide which parts of that history may shape a new session.

The clearest test of the redesign is a return visit. A learner with five minutes should find a useful activity without opening a textbook. A learner with a specific passage should be able to open it immediately. A learner with only a question should be able to start a conversation without first organizing a curriculum.

### Principles for resolving design conflicts

1. **Start with the immediate intention.** Reading, asking, collecting, practicing and reflecting are different actions. Make their effects predictable.
2. **Keep navigation stable and recommendations personal.** A familiar action remains findable even if the tutor stops recommending it.
3. **Pair conversation with direct interaction.** Use chat to express an intention. Use a selection, preview, game or editor when that gives the learner more precise control.
4. **Keep the simplest route short.** A single PDF, an unclassified chat and independent review each work without an onboarding interview.
5. **Make shared memory inspectable.** Show why an earlier experience matters, where it came from and how to correct or exclude it.
6. **Spend inference deliberately.** Deterministic actions run locally where possible. The learner can see the scope and likely cost of optional reflection.
7. **Preserve ownership and portability.** Separate learning history, original materials and tutor configuration. Keep secrets and machine settings local to their installation.
8. **Verify the experience.** A passing feature test says little about whether a learner can find the feature, use it and return to the task they were doing.

## 2. What changes after GlossaryGarden

| Existing direction to preserve | New product decision |
| --- | --- |
| The reader and tutor support close study of textbooks. | Home becomes the normal launch surface. Explicit source links and resume actions can go straight to reading. |
| Subjects connect learning across sources. | A subject becomes a reusable study context and a source of shortcuts. Knowledge, practice and review also have independent entry points. |
| A book can carry a study history. | One library-level learning state can hold many subjects, sources and conversations. All new learning-state exports exclude original source files. |
| Tutor history supports continuity. | Multiple conversations and branches share only the permitted learning history. A fresh thread can retain educational continuity. |
| AI assistance operates during study. | An explicit Intelligence Refresh can reconsider changed evidence and prepare recommendations outside the conversation. |
| The explorer documents implementation. | Three coordinated views explain the learner experience, knowledge relationships and intelligence flow. |

Preserve the earlier safeguards for source attribution, hidden solutions, review semantics, consent, multilingual knowledge, deterministic games and legacy recovery. Spoken flashcards remain excluded. The original Desktop harness and GlossaryGarden records remain historical evidence. Use WI identifiers for this initiative.

## 3. The learner experience

### First visit

Offer four immediate routes. Start a Welcome conversation, import an existing learning state, open material or begin a new chat. If the learner chooses an AI action with no configured provider, explain how to connect one. Keep manual setup and non-inference actions available.

Welcome is a real, optional conversation that the learner can revisit as a Learning Interview. Ask one useful question at a time. Explore goals, current experience, interests, strengths, difficulties, resources and teaching preferences only as relevant. Let the learner interrupt the interview to study. Offer a small editable proposal covering a profile, a first subject, a learning objective and a useful first action. The learner may accept some, change others or save nothing.

### Returning Home

| Region | Main action | Secondary detail |
| --- | --- | --- |
| Header | Inspect or switch the active tutor model | Route, availability and the most useful supported usage measure |
| Central invitation | “What are you studying today?” | Start typing, add material, choose subject and inspect memory scope |
| Subject cards | Continue or review within a subject | Last study or practice, due work, a few relevant actions and New subject |
| Continue studying | Resume a specific unfinished activity | Exact destination such as a passage, thread or partially completed deck |
| Learning state | Open the inspector | Save status, measured size, connected versus referenced sources, conversations and rotating insights |
| Intelligence Refresh | Review changes and start optional processing | Last successful refresh, pending changes, selected scope and any partial failure |

Keep due counts and recent study information close to the action they support. Keep library-wide storage and memory information in the inspector. Avoid repeating the same activity across every section. Provide useful empty states when there is no recent history, scheduled work or model connection.

### Stable navigation and adaptable workspaces

The following destinations describe capabilities. Prototype their grouping before fixing the number of permanent sidebar entries.

| Destination | Main surface | Continuity to preserve |
| --- | --- | --- |
| Home | Study invitation and recent activity | Current library and last useful destinations |
| Chats | Search, select, pin, archive, rename, branch or create a thread | Thread lineage and selected context |
| Sources | Browse the catalog, connect files or open a reader | Availability, original references and last location |
| Subjects | Goals, curriculum, associated sources and recommended actions | Learner-defined priorities and pinned tools |
| Knowledge | Concepts, vocabulary, grammar, forms, senses and saved examples | Evidence and links to source occurrences across subjects |
| Practice | Problems, interactive lessons, cards, matching and typed recall | Full activity space and optional tutor help |
| Review | Due work, controlling reasons and review sessions | Inspect without beginning or changing a review |
| Learning state | Inspect, correct, export and manage personal history | Storage details, memory provenance and recovery |
| Settings | Models, Tutor, memory, refresh, sources and appearance | Distinct provider and teaching preferences |

Use a collapsible navigation rail. Let a game occupy the main surface. A reader can use the width for text and discussion without forcing a permanent conversation list beside the existing panels. Preserve the active selection, scroll position, unanswered problem and route back when opening a supporting view.

### One capability, several entrances

“Prepare an article” may start from a Spanish card, a pasted URL on Home, a source or a chat request. Each route should resolve the same action, show the same relevant choices and apply the same authorization rules. A capability registry should describe the action’s stable ID, purpose, required inputs, availability, scope, side effects, destination and recovery path for missing prerequisites.

Recommended precedence for the prototype is learner pins, current opportunities such as unfinished work, personalized recommendations and stable defaults. Validate eligibility before display and again at execution. A pinned action with a missing file can offer reconnection. Reserve a consistent route to all applicable tools. AI output may select registered IDs and give reasons. The application owns execution. If a recommendation is invalid, fall back gracefully.

### Two journeys to prototype before committing to the layout

**Spanish · Prepare an article.** The learner chooses Spanish on Home, adds an article and asks for a short preview. The configured language analysis route identifies *tuve* in a sentence. The app finds *tener* in the learner’s vocabulary and sees no recorded encounter with this form. The preview labels the form as unrecorded and lets the learner mark it familiar, save the sentence, make a card or ignore it. The learner saves a sentence and reads the article. Later, they practice that card in typed recall without connecting the article again. “Open in original” asks to reconnect if necessary and returns to the passage.

**Linear algebra · Resume a proof.** The learner opens an unfinished proof about linear independence from Home. They branch the discussion before a hint, restrict prior context and try a geometric argument. The tutor can discuss their reasoning without revealing the saved solution. The learner links a useful diagram from a second book to the same concept and resumes the proof. One attempt appears in the record. A later review can ask for an algebraic justification even when neither book is connected, provided the saved problem contains everything needed.

**What these journeys share.** A subject organizes intentions. A source supplies occurrences. A knowledge entry links those occurrences. A practice activity produces evidence about a particular skill. A learner can recognize a verb form without being able to produce it, or visualize independence without being able to prove it. Preserve those distinctions when suggesting what to do next. A missing record establishes only what the app has yet to observe.

When preserving existing GlossaryGarden features, check how the implementation handles ambiguous forms, alternate names and subject-specific fields. Reuse existing identities where supported. Offer review of uncertain links and avoid generating a full curriculum as a prerequisite for studying. Keep ordinary cards, reversible 2 × 4 matching with timed and endless Zen modes, and reversible typed recall with visible spaces, correct-letter entry and first/last-letter hints discoverable from Practice. Test that hints and repeated guesses are represented honestly in evidence.

## 4. Learning state, source access and tutor ownership

| Boundary | Contents | Portability |
| --- | --- | --- |
| Learning state | Source identities and metadata, subjects, goals, chats and branches, approved observations, knowledge, practice, reviews and learner-selected artifacts | One source-independent state format. Preserve scoped subject and vocabulary transfers where supported. |
| Source library | Original PDFs, articles, ebooks and other material the reader can access | Managed independently. Users may reconnect originals after moving the state. |
| Tutor configuration | Editable behavioral instructions, preferences, presets, subject overrides and version information | Independently exportable. Sharing a preset must exclude learning history and credentials. |
| Installation and working data | Provider credentials, absolute paths, connection grants, disposable caches, temporary jobs and local diagnostics | Outside portable learning and tutor exports. |

**Export rule.** No new export option bundles the learning state with original sources. Exclude full-source OCR, unapproved material and disposable copies that would recreate the source indirectly. Preserve deliberately saved sentences, excerpt images, notes, flashcards and other learner-selected material under a disclosed retention policy. Inspect transcripts, source maps and cached payloads for accidental source duplication. Explain what is portable before saving. Review edge cases such as a pasted full article in a message during the audit.

**Local server.** Let the learner choose an authorized source-library root on the server. Preserve arbitrary nested folders. Keep folder organization independent of subjects. Resolve remembered relative locations against the authorized root and verify source identity before reattaching. Detect moved, changed, duplicate or unavailable files. Prevent paths or links from escaping authorized access. Keep local roots out of exports.

**Website-style access.** Support on-demand file selection and session-level connection of multiple files or folders where available. Prefer local reading. Explain when content will be transmitted for inference. Reconnect only when the requested action requires original material. An unavailable file can still have a catalog entry, saved observations and approved excerpts. Offer a route to proceed with those alone. Verify which features still require a local service. Public hosting is a separate decision.

**Legacy migration.** Read valid historical bundles, preserve the original file and give the learner a recoverable way to save or reconnect its embedded sources before discarding any temporary copies. Never overwrite user files silently. Replace older source-inclusive export expectations with paired tests for state-only restoration and later verified source reconnection.

## 5. Conversations and learning memory

Each conversation has its own messages, subject association, selected sources and effective memory scope. Support unclassified conversations, reassignment, search, rename, archive, deletion, pinning, branching from a selected message and continuation with a different model. Show the context selector near the composer. Its three independent questions are “Which subject?”, “Which material?” and “Which previous learning may inform this reply?”

A branch inherits the visible conversation prefix through the chosen point. It must not inherit subsequent messages from the parent, replay tool calls, duplicate approved notes or create additional practice attempts. The default branch shares permitted current learning memory. For an independent attempt, offer a way to restrict memory and explain that a branch can otherwise receive later shared observations. Resolve deletion of a parent with surviving branches during design.

Keep working conversation history, thread summaries, cross-conversation context, subject memory, the learner profile, original evidence and derived interpretations distinguishable. Archiving affects organization. Define separately whether a thread may contribute to future context. A learner should be able to start fresh, restrict a session to selected sources or exclude prior personal interpretations without erasing history.

A learner statement, an observed attempt, an AI interpretation and a summary of that interpretation have different evidentiary weight. Preserve lineage to original records. Count an event once even if it appears in several summaries or branches. Revalidate summaries, recommendations and pending work after correction, deletion or access changes. Prevent stale conclusions from returning through a cache or archived thread.

## 6. Intelligence and the homepage

### Intelligence Refresh

Home can render from saved state and deterministic queries without inference. An explicit refresh uses the selected tutor route to process changes across a visible scope. Distinguish a last successful refresh from an attempted or incomplete run.

1. **Preview.** Show changed records, relevant subjects, inclusion of archived material, selected tasks, model route and estimated workload where available. Let the learner narrow scope or cancel.
2. **Prepare locally.** Resolve permissions before ranking, detect new, edited, deleted and invalidated records, and reuse compatible intermediate results.
3. **Interpret.** Update relevant thread summaries, consolidate eligible cross-conversation context, examine primary evidence and reconcile earlier claims. Use bounded calls. A logical task may reuse another task’s output or run within the same request.
4. **Review.** Present proposed profile, memory, goal or schedule changes with reasons and supporting evidence. Apply only authorized changes. Keep display suggestions distinguishable from durable beliefs about the learner.
5. **Publish results.** Refresh eligible shortcuts, insights and discoveries using the current permitted state. Respect pins and dismissals. A rejected interpretation must never appear as an accepted fact.
6. **Recover.** Track successful work by task and scope. Preserve completed results on cancellation, identify gaps and resume only eligible work. Invalidate unsafe or stale outputs immediately even if a new refresh has not run.

Start with Quick and Standard options. Quick can refresh selected summaries and presentation. Standard adds changed evidence and memory reconciliation. Leave a full-history Deep refresh for later evaluation of cost and usefulness. The learning interview lets a person revise their own goals independently of any refresh.

### Learning state inspector and insights

Show the imported file size separately from the current export size or its estimate, working storage, attachments, caches and connected source bytes. Make differences in units and scope visible. Provide drill-downs for source availability, chat count and size, last study and review dates, notes and highlights by topic, knowledge, memory, practice results, schedules and storage. Shared branch prefixes should not inflate total stored bytes. Count registered words accurately and reserve claims about proficiency for evidence that supports them.

Rotate three kinds of insights. Compute counts locally. Tie interpretations to inspectable evidence. Frame interdisciplinary discoveries as invitations. Support manual navigation, pause, dismissal, pinning, reduced motion and a stable menu for opening any category. A learner can open a new conversation from an insight and inspect the selected context before proceeding.

### Model and usage

Keep model selection accessible from Home and the current workspace. Distinguish account allowance and reset times, request or session consumption, and context-window utilization. Report only metrics supported by the route, with scope, freshness, units and estimate labels. Show request counts and feature-level attribution when tokens are unavailable. Expose cost only with applicable billing evidence or clearly explained estimates. Treat an unavailable metric as unknown.

Audit the actual signed-in route and test whether supported account-limit and thread-usage signals are available. Do not promise universal quota visibility or equate a Codex allowance with all ChatGPT use. Verify behavior across configured API, local, OCR and vision routes. Keep ordinary tutor configuration independent from model selection.

## 7. Prompt architecture and division of work

Harness A owns the operational contracts, working defaults, prompt registry, settings, validation, instrumentation and evaluation surfaces. Harness B owns literature review, pedagogical hypotheses, editable wording, comparative trials and proposed improvements. Every required operation should work before the research pass.

| ID | Trigger and responsibility | Class |
| --- | --- | --- |
| P01 | Ordinary conversation — tutor identity and behavior | Pedagogical |
| P02 | Change of depth or teaching approach — adapt to the current request | Pedagogical |
| P03 | Source question — explain with attribution and scope | Hybrid |
| P04 | Practice hint — calibrate assistance | Hybrid |
| P05 | Open response — evaluate reasoning and give feedback | Hybrid |
| P06 | Application action — choose and invoke allowed tools | Functional |
| P07 | Welcome — conduct an optional learning interview | Pedagogical |
| P08 | Interview pause or completion — draft profile changes | Hybrid |
| P09 | New subject — propose objectives and starting actions | Hybrid |
| P10 | Learning Interview — revisit preferences and goals | Pedagogical |
| P11 | Source preparation — analyze structure | Functional |
| P12 | New concept encounter — identify relevant knowledge links | Hybrid |
| P13 | Language analysis — extract and normalize linguistic candidates | Functional |
| P14 | Reading preparation — prioritize useful examples | Hybrid |
| P15 | Practice request — generate cards or exercises | Hybrid |
| P16 | Curriculum request — propose an adaptable study sequence | Pedagogical |
| P17 | Meaningful interaction — propose a learning observation | Hybrid |
| P18 | Long conversation or refresh — summarize a thread | Hybrid |
| P19 | Refresh — consolidate permitted cross-conversation context | Hybrid |
| P20 | Correction or conflict — reconcile existing interpretations | Hybrid |
| P21 | Refresh — interpret patterns in learning evidence | Hybrid |
| P22 | Subject creation or refresh — recommend registered actions | Hybrid |
| P23 | Refresh — write supported homepage insights | Pedagogical |
| P24 | Discovery request — suggest connections across permitted subjects | Pedagogical |

These are 24 logical modules, independent of the number of files or requests. Inventory the current instructions and decide which to retain, split, replace or combine. Avoid unnecessary model calls. A module may be a reusable instruction fragment.

**Editable boundary.** Expose tutor identity, communication style, teaching approaches, feedback preferences, exercise design, reflection priorities and optional subject overrides. Keep tool definitions, protected-answer handling, schema requirements, source access, consent and operational validation under application control. Hybrid modules separate editable educational judgment from protected behavior. Enforce permissions in code. Imported presets cannot confer tools or authority.

Offer understandable settings and an advanced editor with preview, version history, comparison with defaults, reset, import and export. Preserve customizations when defaults change. Prioritize an explicit current request over habitual style preferences within the allowed task. A learner asking “Is that right?” can receive a concise answer even if they usually enjoy detailed proofs.

**Handoff to research.** From the implemented registry generate a capability reference listing each module’s purpose, trigger, available context, protected contract, editable fields, tools, outputs, examples and tests. Tag baseline versions so the research agent can compare revisions without first reconstructing the repository.

## 8. Architecture explorer

Rebuild the hierarchy around user journeys. Use the current implementation as the source of truth. Keep one shared set of references across three views.

| View | Starting question | Trace |
| --- | --- | --- |
| Experience | What can I do from here? | Entry point → visible action → workspace → next action → return path |
| Knowledge | What is remembered and where did it come from? | Source occurrence → shared identity → learner evidence → correction → review |
| Intelligence | Why did the AI respond this way? | Request → application instructions → eligible and excluded context → provider → tool loop → approval → durable change → future retrieval |

Start with a readable overview. Expand a selected path, fit only relevant nodes to the viewport and offer search, breadcrumbs, back navigation and links across views. Put implementation references and measured details in the inspector. Use synthetic screenshots of actual screens when they clarify a transition. Show unavailable paths, current limitations and proposals distinctly.

Follow one sentence from article preparation into a vocabulary entry, practice attempt, review suggestion and later refresh. Show which parts were local, where inference occurred and how one correction changes future context. Repeat with the proof example. Represent glossary capabilities throughout the core architecture.

Add opt-in, local execution tracing. Record operation and prompt versions, context categories, scoped synthetic references, exclusions, routing, call counts, observed usage, tools and state effects. Default to redaction. Permit deliberate inspection of application-visible request content under an appropriate local setting. Keep credentials, private diagnostics and provider-internal instructions or reasoning outside the explorer and routine exports.

## 9. Harness A delivery sequence

Proposed planning envelope — 26 documents, 36 active WI milestones. These are work units. Estimate effort after inspecting the checkout. Build the smallest supporting contracts early enough to test dependencies. Carry regression checks through each phase.

| Phase | Milestones and work | Exit demonstration |
| --- | --- | --- |
| 0 — Investigation and prototype | WI-M00 repository baseline, M01 UX audit, M02 prompt and provider inventory, M03 working prototypes, M04 design and migration review | Compare key journeys with the existing UI. Resolve high-impact choices before expensive changes. |
| 1 — Learning state and sources | WI-M05 library state, M06 source-free exports, M07 server directory, M08 on-demand connections, M09 migration and reconnection | Import an old bundle, save the new state, restore without originals and reconnect the correct file after a move. |
| 2 — Conversations | WI-M10 independent threads, M11 branching, M12 organization and archive, M13 context selector, M14 summaries and cross-chat context | Branch a conversation, preserve one attempt, inspect shared history and start a restricted fresh chat. |
| 3 — Intelligence infrastructure | WI-M15 registry, M16 tutor baseline, M17 Welcome and profile, M18 subjects and actions, M19 memory reconciliation, M20 refresh orchestration, M21 insights and discovery | Conduct an interview and refresh changed evidence. Reject an inference and verify its absence from future recommendations. |
| 4 — Workspace | WI-M22 application shell, M23 Home, M24 subject cards and recent activity, M25 feature workspaces, M26 state inspector, M27 model usage | Start each core activity from Home and return without losing place. Show useful behavior with no model attached. |
| 5 — Explorer | WI-M28 instrumentation, M29 experience graph, M30 knowledge graph, M31 intelligence graph, M32 execution traces | Trace the same action across views to current code and inspect a redacted live or fixture-backed execution. |
| 6 — Validation | WI-M33 usability, M34 intelligence and cost, M35 regression, documentation and release assessment | Present reproducible evidence, limitations, migration guidance, prompt capability reference and release recommendation. |

**Dependency adjustments.** Define a minimal route and action contract in M03–M04 so the prototype can be reused before M22. Establish prompt identifiers and a baseline trace format during M02. M14 can build on existing summarization paths or the minimum registry needed for P18–P19. M15 consolidates that work. Instrument calls as they are implemented so M27 can display actual data before the full M28 inspector. WI-M22 is the application shell. The earlier GG-M22 remains retired.

**Document allocation.** Six governing documents, nine architecture specifications, seven development guides and four evaluations. The architecture set covers philosophy, workspace navigation, state and sources, conversations, memory and context, refresh, providers and usage, prompt components and explorer design. Evaluation covers learner journeys, migration, intelligence contracts and usability. Generated reports sit outside the document count.

### Prototype and release criteria

Use realistic seeded states for first launch, returning study, many subjects and conversations, missing files, an active reader, vocabulary practice, no connected model and a partial refresh. Compare alternative Home layouts before committing to a visual hierarchy.

Measure whether a learner can discover and complete the intended action, how often they must restate context, whether they can predict a write, and whether they return to the right place. Compare against the current build. Record human observations separately from scripted and agent-run checks. Include keyboard, focus, resizing, reduced motion and error recovery. Review representative screens at real desktop sizes. Keep a human design review at the prototype stage as a recommended opportunity unless execution instructions specify otherwise.

Block a positive release recommendation for unresolved data loss, unauthorized disclosure, hidden-answer leaks, duplicate learning events, unwanted inference or failed required journeys. Distinguish unsupported optional routes from failures affecting ordinary use. Public deployment, Mobile implementation, hosted infrastructure and donations are separate work.

## 10. Harness B and the research handoff

Plan a separate research and pedagogical refinement harness of roughly 20 documents and 15–20 milestones. Research can proceed alongside Harness A. Final prompt revisions depend on the capability reference and stable baseline.

Study conversational pacing, instructional scaffolding, learner modeling, adaptive assistance, educational feedback, domain-specific teaching and published prompt design. Distinguish educational findings from LLM-specific evidence and proposed instruction wording. Translate findings into testable hypotheses.

Compare minimal instructions, the archived pre-update tutor, the working redesign baseline, research-refined defaults and personalization under controlled scenarios. Hold the model, task and context constant when isolating a prompt change. Include short clarifications, extended derivations, hints, corrections, language production and speculative interdisciplinary discussion. Evaluate with blinded comparisons where practical and personal learner review. Preserve the ability to roll back defaults without overwriting user-authored configurations.
