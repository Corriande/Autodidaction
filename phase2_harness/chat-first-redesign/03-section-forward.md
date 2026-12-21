# CF3 — Read forward and resumable section preparation

## 1. Objective

Implement the central chat-first textbook progression workflow: the learner can select **Read forward** or ask the tutor to continue reading with them, and AutoDidaction identifies the relevant current or next section, prepares its original source content, and makes that content available throughout a guided learning conversation.

The purpose is to close the context gap that arises when a learner reads several pages independently and only occasionally asks the AI a question. Rather than waiting for a page-specific request or pre-processing the entire book, the application prepares a coherent section on demand. The tutor can then explain, ask questions, suggest highlights and help the learner practice against a shared, source-grounded understanding of the material.

On Desktop, the PDF reader and chat remain co-primary surfaces. The original page can be shown in the reader while the tutor walks the learner through it; duplicating all page images inside chat is unnecessary. Section preparation and the original PDF are complementary, not a replacement source.

## 2. Prerequisites and governing decisions

Read `AGENTS.md`, `GOALS.md`, `PLANS.md`, `DECISIONS.md` and CF0–CF2. Relevant decisions: D002–D006, D008–D009, D015–D024, D032, D037, D043, D045–D052, D056–D061.

CF0–CF2 must have passed their acceptance gates. Inspect the actual PDF.js reader state, page numbering and selection logic, Source Map representation, CF1 provider capabilities/extraction and cache interfaces, CF2 permissions and learning-state operations, existing practice/review records, persistence and bundle schemas.

Reuse these established interfaces. Do not create a second PDF reader, a new provider pipeline, parallel memory repository, or whole-book concept graph to implement section forward.

Document the actual module and schema changes in the build log; names and payloads in this specification are conceptual.

## 3. Intended learner experience

A learner can open a book, begin at a meaningful point, and then use the chat as the principal interaction surface:

```text
Read forward button / conversational request
                    |
        Resolve current or next section
                    |
       Prepare source pages incrementally
                    |
        Active section context available
                    |
     Read and discuss original PDF in reader
                 /     \
      Explore a concept  Work a source exercise
                 \     /
          Suggest useful observations
              and source highlights
                    |
       Save specifically authorized records
                    |
     Continue, pause/resume, or finish section
                    |
             Read forward again
```

For example, suppose the learner is on PDF page 27 in a linear algebra textbook. The application identifies the current relevant subsection and its extent from verified structural/source evidence. It obtains the original source representations of those pages, maps definitions, examples, diagrams and exercises, and locates any applicable textbook answer references. The chat begins with the portion appropriate to the learner's current position rather than summarizing the whole chapter or skipping to an exercise.

The tutor can say, for example, “Let's look at the vector orientation definition on this page,” move or link the reader to the corresponding source on request, and suggest saving the precise region. If the learner asks to work through a source exercise, the tutor can retrieve the question while withholding its solution until appropriate. If a perspective helps resolve confusion, the tutor may propose a learning note under CF2. The learner can continue naturally using short prompts without repeatedly scrolling away from the conversation or manually selecting every page as model context.

The learner need not use every feature on each section. They may read independently, ask their own questions, decline proposed highlights and notes, skip practice explicitly, or pause. No fixed generated curriculum is imposed.

## 4. Scope and architectural boundaries

Implement a shared section-progression service with these responsibilities:

1. Resolve the appropriate book, starting cursor, structural section and bounded page range.
2. Prepare required source pages through the CF1 document-extraction pipeline.
3. Map page-linked concepts, definitions, examples, candidate highlights, exercises and relevant solution references on demand.
4. Persist bounded active working context and preparation progress sufficient for resumption.
5. Make relevant section evidence available to the tutor through the common context builder and validated tools.
6. Coordinate reader navigation, reading cursor and learner-directed section transitions without conflating preparation with completion.
7. Reuse CF2's user-authorized learning-state and practice/review operations.

The existing Source Map is the navigational skeleton, not the output of section preparation. The new ActiveSectionContext is temporary operational state about one selected section (or bounded portion of a larger section), not a sixth permanent subjective-memory category.

```text
PDF reader / Read forward / chat command
                   |
           Section progression service
             /          |          \
    Source Map     Preparation       Reader and
    + boundaries   coordinator      reading progress
                       |
             CF1 extraction service
                       |
             Source-grounded mapping
                       |
               ActiveSectionContext
                       |
       CF1 context builder / tool dispatcher
                       |
             Tutor conversation
                       |
           CF2 proposals and approved
           learning-state operations
```

Keep boundary resolution, extraction, structured mapping, progression state and UI separable enough to test independently. A model may recommend boundaries, interpret source and propose learning actions; application code validates bounds, stores actual progress and controls side effects.

## 5. Entry points and progression semantics

### 5.1 One shared operation

Expose a compact **Read forward** action in the chat panel established by CF0, accessible without scrolling the transcript. A request such as “read forward,” “continue reading,” “let's go through the next section,” or a specific request for a page range should reach the same underlying service.

The button uses the current authoritative book/reader/active-section state. The tutor may invoke a typed tool through the CF1 registry for a corresponding conversational request. Both must share request validation, lifecycle and persistence; no separate button-only and chat-only implementation.

For models lacking reliable tool calling, the app-owned Read forward action still works. Recognize a small deterministic set of explicit progression requests if appropriate to the existing architecture; otherwise provide an actionable chat prompt to use the local operation. Do not execute arbitrary JSON or natural-language fragments from assistant responses as commands.

Use a concise status near the chat header, in a relevant conversation item, or alongside the existing action: current section label, page extent, progress and actions actually available. CF3 does not add an entire new permanent section-management screen or clutter the PDF toolbar with a second flow.

### 5.2 Distinguish resume, begin, advance and finish

| Situation | Default Read forward / continue behavior |
|---|---|
| No active section, currently reading partway through a book | Begin with the meaningful section containing the current reader position; start tutoring at the current cursor |
| Active section resolving/preparing | Show current progress; reuse the same job rather than starting a duplicate |
| Active section partially prepared, failed, or paused | Resume useful preparation or reading from the last reliable checkpoint |
| Active section prepared but not finished | Continue tutoring at its learning cursor; do not jump to a later section |
| Learner explicitly marks section finished | Record learner-directed completion/progression separately from mastery, and make the following section eligible |
| Active section finished | Resolve the next section from the completed boundary and source structure |
| Learner explicitly requests another section or page range | Resolve the requested target; if replacing unfinished work, make the effect clear and preserve approved records |
| End of book or no valid following range | Report that state and offer a learner-selected return/review; never wrap or fabricate content |

Distinguish “continue” from a deliberate request to skip or advance beyond an unfinished section. A skipped section is not a completed section. When the tutor needs clarification about whether “next” means the next page/exercise or next section, ask a concise question.

Maintain the actual current visible PDF page separately from the learning cursor and last reliable completed-section boundary. The reader may be used for side navigation, review, answer-key lookup, index exploration or manual reading. Moving it for reference does not automatically replace active section identity or mark earlier material studied. If a learner has deliberately navigated away and requests to read from this new location, honor the explicit anchor; if there is ambiguity with an unfinished active section, offer resume or start here.

Record learner-directed section completion based on an explicit instruction/action, including a conversational confirmation such as “I'm done with this section.” Do not require that every candidate highlight be approved or every optional exercise completed. Do not infer completion merely because pages were prepared or viewed, the tutor has no more questions, or the end of a range is displayed.

## 6. Section boundary resolution

### 6.1 Sources and precedence

Use the existing lightweight Source Map and original page metadata, not a generated whole-book dependency map. Relevant evidence includes:

- Explicit learner-specified section/title, page range or starting point.
- Reliable active context or completed-section boundary.
- Table of contents, hierarchy, PDF outline/bookmarks and available printed-to-PDF page mappings.
- Actual headings, subheadings, nearby page text or images, exercise headings and section transitions.
- Index entries as cross-reference evidence; an index alone does not establish complete section boundaries.

Resolve to a coherent next learning unit. Prefer a meaningful subsection at an appropriate granularity rather than preparing a huge chapter unnecessarily. If a learner explicitly chooses a chapter or a larger unit, respect the requested extent but process it in bounded batches. If Source Map hierarchy is sparse, use relevant nearby source evidence through the configured extraction service.

A model can propose a title and bounds based on the actual structural evidence supplied. Validate any proposed page range, ordering and anchor against the book; keep evidence and uncertainty. Do not trust an invented chapter heading or page label merely because it appears in plausible model output.

Distinguish the PDF's stable physical page index and user-visible page label/printed page number. Use the established canonical internal indexing convention for tools and persistence, and display understandable labels. When adjacent titles begin on the same PDF page, allow coarse shared boundary pages with distinct section identities and source/heading anchors; avoid omitting the trailing text of one section or the beginning of another. If reliable region-level boundary coordinates are unavailable, preserve the shared page and use heading/text evidence rather than fabricating regions.

### 6.2 Bounded fallback behavior

If a complete section cannot be confidently resolved:

- Ask the learner to identify the relevant heading or page range; or
- Offer a clearly labeled bounded provisional reading range from the current page, with the starting/ending pages and the limitation visible.

A provisional batch is not an inferred actual chapter boundary. Do not claim a section is finished when that batch is exhausted unless the learner explicitly establishes completion or the real boundary is subsequently found. Reuse previous source evidence when extending the range.

Use a configurable, documented finite page inspection/batch budget for boundary discovery. Do not scan the whole book or perform mandatory full-document OCR to find the next heading. A very large section should be represented by its verified extent plus bounded sub-batches, with the continuation cursor and total/known extent preserved. Never silently truncate a chapter and call it complete.

At every entry point validate page bounds, current book fingerprint and section identity. Two sections with similar titles or identical page numbers in different PDFs must remain distinct.

## 7. Progressive section preparation

### 7.1 Source acquisition

After boundary resolution, create a preparation job for the selected section or its next bounded batch. For each relevant page, acquire source evidence through CF1:

1. Resolve physical page and relevant region/heading information.
2. Use embedded text when adequate; request source images and OCR/vision through the selected route when layout, scanned text, formulas, diagrams, tables or crops require it.
3. Render original source page images through PDF.js when needed, at sufficient but bounded fidelity. Keep each page's canonical PDF reference available so the reader can display it and the tutor can request the original image or crop.
4. Reuse valid analysis from CF1's extraction cache, preserving result provenance.
5. Normalize extraction status and limitations, then map reliable source content.

The user does not need to watch each rendering or attach each page to the chat manually. On Desktop, original-page references and on-demand images are preferable to retaining full-resolution duplicate images or uploading every page to the primary tutor on every turn. This is a source preparation and retrieval layer; do not reduce the book to text summaries alone. Where the user uses a secondary OCR connection, never claim that an OCR transcription establishes what a diagram visually means unless suitable visual evidence was obtained.

An existing authorized primary multimodal model may consume original pages directly for justified extraction/mapping. Avoid automatically sending both the original image and redundant extracted content on every turn. Respect CF1 routing and remote-content disclosure and do not switch to an unconfigured provider on failure.

### 7.2 Page/section mapping

Produce source-linked, structured working information for each prepared page and section. Include what is actually useful for upcoming tutoring:

| Working element | Expected content |
|---|---|
| Structural information | Verified heading/subheading, page/region references, where material begins or continues |
| Concepts / definitions | Concise descriptors, mathematical notation where reliable, source links |
| Examples / methods | Worked examples, explanations and meaningful perspectives in the source, not learner-specific observations |
| Visual content | Reference to relevant diagram/table/equation and verified description, if actual visual interpretation available |
| Candidate highlights | Brief reason why a region may be useful; source identity/page and validated region when available; unresolved location if not established |
| Practice candidates | Source problem label, question text/notation or original region reference, related source concepts and solution lookup clues |
| Limitations | Missing extraction, uncertain transcription, unresolved exercise/solution references or incomplete mapping |

Map enough to support a coherent guided reading session. Do not generate an exhaustive taxonomy, external factual claims, artificial mastery labels, a full alternative textbook or a persistent concept graph. Do not infer a learner preference or difficulty from the content's perceived complexity. The map describes the source, while CF2 records the learner's actual experience.

Treat the source-linked map as a derived, working representation. Keep reference and provenance explicit. The original PDF remains canonical. When locating a highlight or exercise region, use trustworthy PDF text geometry or original visual evidence; if coordinates are unavailable, retain a page/heading reference and resolve the crop at time of preview/save through CF2.

Use a bounded structured result contract with validation of page references, schema, lengths and counts. Map using actual provider capabilities—typed app-owned tool calls or explicitly supported schema-constrained output as appropriate—and never execute arbitrary freeform model text as a data mutation. If a provider cannot produce validated structured mapping, preserve verified source text/images and structural information, label automated mapping unavailable or partial, and allow ordinary discussion, manual page guidance and explicit candidate registration through the existing user-controlled paths. Do not manufacture a complete map for a text-only or tool-limited model.

Separate retrieval/extraction from mapping sufficiently to reuse the former. A changed mapping prompt/schema may require rebuilding derived mapping without repeating valid original extraction.

### 7.3 Bounded execution, progress and recovery

Prepare pages in order where possible, using bounded batches and concurrency consistent with CF1 and the selected runtime. Choose conservative documented limits for pages per batch, token/image budget, memory, concurrency, retries, tool calls and solution cross-reference inspection. These are execution bounds, not silently imposed textbook boundaries.

Check cancellation before expensive operations and before committing late results. Track request identity, progress and relevant generation/configuration identifiers. Deduplicate repeated requests, reuse partial work and avoid overlapping primary model requests where the runtime cannot support them reliably. Do not let clicking the Read forward button repeatedly initiate repeated charges.

Expose actionable status such as resolving section, preparing page n of known total, partial context ready, paused, failed, or section ready. Distinguish extraction completion from successful map creation and from actual reading completion. If large parts of the range are still unprocessed, show partial coverage. The learner may start reading with reliable prepared pages while the remaining explicitly initiated preparation proceeds in bounded work, or pause it. Do not force a long opaque blocking preprocessing step before any useful tutoring can occur.

If the service cannot proceed due to provider failure, rate limit, missing capability or cancellation, preserve completed page results and last reliable learning cursor. A retry or resume should process only remaining or invalidated work, not reprocess every page. Failed preparation must not jump the reader ahead or erase the active section or previously approved learning records.

## 8. Exercise discovery and solution linking

### 8.1 Candidate practice records

During preparation, identify actual textbook exercises in the bounded section, including end-of-section exercises where applicable. Preserve their original question text or source representation, problem identifier/number, source page/crop and relevant concept attribution. Avoid mistaking worked examples, captions or rhetorical questions for assigned exercises. Handle exercises that span pages or have multiple parts.

Store these initially as section-local practice candidates. Do not automatically add every exercise to the durable practice list or log it as attempted. When the learner requests to save or practice an identified exercise, use the existing source-linked CF2 practice services and authorization rules. Reuse an existing saved record with the same verified source identity where applicable rather than generating duplicates.

It should be possible for the learner to practice an exercise even if no solution has been located. Do not condition independent practice on exhaustive solution discovery.

### 8.2 Solution discovery

Use source-faithful matching, not semantic similarity alone. The practice candidate's exercise label, chapter/section identity and original problem context should guide solution lookup:

1. Check the same page or nearby section for a verified solution or worked answer explicitly corresponding to the exercise.
2. Use reliable Source Map entries, answer/solutions appendix headings, exercise references, index mappings and explicit cross-references where available.
3. Request targeted additional source pages through CF1 from the relevant answer location, even when outside the prepared section. Validate that the printed exercise identifier, chapter/section and solution actually correspond.
4. If needed, ask the learner where the textbook answers can be found, as in the existing Mobile study workflow.
5. Record a linked verified source solution, a candidate location awaiting verification, an unresolved/not-yet-looked-up status, or an unavailable outcome with reason.

Bound lookup breadth and total extra pages/inference. Do not expand a chapter preparation into indiscriminate searches of the entire book or its answer appendix. Prioritize solutions where obvious linkage exists; allow more targeted lookup when the learner chooses an exercise. If a source solution spans pages, retain the appropriate references. If the book has repeated problem numbers per chapter, disambiguate them. Do not label a generic worked example or generated solution as the textbook answer.

### 8.3 Preserve the learning interaction

Keep question material and solution references separate in the working context and any existing practice record. When preparing or presenting a question, do not surface its solution automatically in a chat card, ordinary message, or context passed to a tutor that is supposed to let the learner solve independently. If a PDF page visibly contains the solution next to the question, avoid automatically exposing that region during a guided independent attempt; use a faithful question crop or link and let the learner choose to inspect the original page. Do not conceal or alter the underlying PDF.

Offer hints, intermediate checks, feedback and full answers in accordance with the learner's request and agreed teaching preferences. Retrieve the verified solution when helpful for checking or explanation; label a tutor-generated alternative separately when no textbook answer is verified. Do not mark it as source-derived.

Use the existing practice attempt/history flow. Record actual submissions and user-reported difficulty/completion as authorized; do not derive mastery or silently save subjective observations. CF4 will add richer multiple-choice and visual tools using these same practice contexts, not replace exercise discovery.

## 9. ActiveSectionContext and persistence

### 9.1 Data contract

Define a validated, versioned serializable section working-state representation compatible with the existing repository. Conceptual contents:

| Field group | Responsibility |
|---|---|
| Section identity | Stable book fingerprint/ID, section ID, heading/path and verified extent or provisional range, anchor and boundary evidence |
| Preparation status | Per-page or per-batch state (pending, processing, extracted, mapped, partial/failed), relevant extraction references/essential results and limitations |
| Working map | Ordered source-linked definitions/concepts/examples/visual references, candidate highlights and exercises; not approved memory |
| Solution references | Separate verified/candidate/unresolved solution state tied to actual exercise identity and source |
| Reading cursor | Learner-directed current position and last reliable checkpoint within the section |
| Lifecycle | Preparing, ready/partial, studying, paused/failed, learner-finished, or explicitly left/skipped as appropriate; distinguish preparation status from progression status |
| Pending work | Bounded resumable queue/cursor, lookup targets and relevant version/configuration provenance |
| Links to accepted records | Stable references to existing authorized notes/highlights/practice/reviews, where useful to avoid duplicates |

Exact field names and lifecycle partitioning should adapt to the current domain model. Do not store provider runtime objects, raw unbounded streams, full duplicate PDF images, executable handlers, secrets, or arbitrary serialized code.

The app owns preparation and learning-progress state. An LLM cannot set arbitrary section progress or completion properties. User-directed events and validated service operations control transitions. Treat partial data honestly: a valid extracted page with missing map or unresolved solution is different from a wholly unprocessed page.

### 9.2 Working-state lifecycle

Persist the active section and useful completed work through the existing local persistence mechanism. Retain bounded extraction caches under CF1's policy. Store source references instead of duplicating PDF pages; persist essential derived content for resumption when the cache alone would be insufficient.

When a learner pauses, changes sidebar tabs, moves the reader temporarily, reloads the app or changes the provider, preserve relevant working state and authoritative accepted records. A provider/configuration change may invalidate pending or incompatible extraction/mapping work, but not the original PDF, verified source references or approved learning records. Clearly mark stale derived data rather than pretending it was produced by the newly selected model.

When moving to a new section, retire obsolete temporary context according to the documented retention policy. Preserve the last reliable completed/left-section boundary and any minimal operational reference required for continuity. Preserve the full transcript and authorized durable records independent of temporary candidate storage. A declined highlight or unapproved note cannot become durable merely because the learner finishes the section.

Do not require section-end batch saving as the sole moment to create durable records. Apply approved CF2 operations at the time of acceptance, and optionally offer a concise end-of-section review of remaining meaningful proposals/candidates; save only those that the learner accepts. Cleanup of working context must not delete existing learning notes, source crops, review schedules or registered practice records.

### 9.3 Portable state and clean restoration

Extend existing `.autodidaction` and IndexedDB schemas with the minimum necessary non-secret active-context state and versioned defaults/migrations. Choose the concrete file/type placement against the current manifest and repository, documenting it explicitly.

A mid-section export must contain enough of the established bounds, learning cursor, preparation coverage, essential derived page/mapping content, candidate/solution references and pending-work checkpoints to restore a meaningful session after IndexedDB is fully cleared. A cache key whose underlying result is unavailable after import is not sufficient for a page claimed prepared; include essential content or clearly mark that further preparation is needed. Do not export the entire transient cache.

After import, reconstruct original page/crop references from the embedded PDF. Display already prepared context and existing chat without a live provider. Resuming unfinished inference may require reconnecting a model, and may invalidate incompatible processing results. Do not silently start a paid preparation request on import, automatically replay earlier tool calls or approvals, or mark pending pages prepared.

Old valid bundles without an active section must restore as before and can begin a new section when the learner requests it. Validate the new optional section state and source references before replacing the existing state; malformed imports must leave prior working state intact.

## 10. Tutor orchestration and chat/reader synchronization

Extend the common CF1 request builder with the current active section identity, available structural/map context, relevant prepared pages, source and practice references, learner-directed cursor, approved CF2 learning memory and recent conversation. Include limitations and page coverage when needed. Use a bounded relevant subset; a section map of 20 pages is not an instruction to send 20 original images, all notes or all exercise solutions in every turn.

At the beginning of a usable section, orient the learner concisely and offer to start or resume with the first relevant concept/page. Do not lecture through an entire batch automatically. Use the original reader for the current source; show linked page/region references in chat and allow an explicit request or source navigation affordance to synchronize the reader. Render a small original-source crop in chat when helpful (for example, a highlight preview or exercise), using existing CF2 mechanisms. CF3 does not require a parallel image-based reader inside chat.

Use CF1's tool registry to expose narrow capabilities as appropriate:

- Begin/resume a section or request an explicit next range.
- Retrieve current section progress or relevant mapped page/concept/candidate references.
- Retrieve a validated original source page/region or its normalized analysis.
- Navigate the reader to a specific source location.
- Retrieve an exercise candidate and separately request verified solution lookup when appropriate.
- Record learner-directed progression through approved application events, without inferred completion.

Use existing CF2 tools for save/propose/approve operations, not a privileged section-wide commit tool. A model suggestion about a highlight must still route to the canonical crop and authorization logic. Keep tool inputs/results scoped to valid active/current book references; do not expose unsanitized provider credentials, arbitrary access to filesystem, or unrestricted network access.

Extend the CF2 common instruction policy with a short section-specific addendum. Suggested substance:

> When Read forward is active, tutor from the current section and the learner's actual position. Use the prepared source map and retrieve specific original pages/crops or verified exercise references as needed. Tell the learner if preparation is incomplete or if a relevant diagram or answer is unavailable. Guide them through relevant material at their pace, not a prewritten lecture. Ask before treating a section as finished or skipping unfinished material. Offer meaningful highlights, learning notes, preferences and review suggestions through the existing approval system, and save only authorized records. Do not mistake page exposure, extraction or exercise availability for understanding. Keep solution content separate during independent practice. Respect due review state and the learner's choice whether to review or continue.

Where a tutor lacks suitable tools, retain available section context and the local Read forward controls. The learner can still discuss source text, navigate and save explicitly through the trusted fallback paths. Clearly describe missing automated extraction/mapping capabilities. Do not promise parity across every local model.

## 11. Out of scope

- Whole-book preprocessing, exhaustive OCR/index extraction, persistent course/concept graph or generated replacement curriculum.
- Automatically analyzing every page the learner scrolls to in the background outside a requested preparation scope.
- Comprehensive full-book exercise/solution indexing, online solution retrieval (CF5 is optional external search), or invention of missing textbook solutions.
- Automatically approving learning notes/highlights/preferences or auto-advancing/marking a section learned on preparation.
- New educational quiz, graph/chart renderer and interactive app/tool infrastructure (CF4).
- A second reader, chat-only page-image delivery requirement, or redesign of the separate AutoDidaction Mobile app.
- A new persistence backend, external scratch-document service or cloud account requirement merely to retain section context.

## 12. Acceptance criteria

- [ ] The chat Read forward action and conversational progression route invoke the same validated section service.
- [ ] Current section, next section, resume, explicit advance, specified range and end-of-book behavior are distinguishable and source-grounded.
- [ ] Boundary resolution uses the existing Source Map plus actual source evidence where needed; unclear bounds use learner guidance or an explicitly labeled bounded fallback.
- [ ] Physical PDF indices/printed labels and shared-page section boundaries do not silently omit or skip content.
- [ ] Incremental page preparation uses CF1 extraction and cache services; valid completed work is reusable, with visible coverage, cancellation and bounded recovery.
- [ ] Source-linked working mapping includes verified structures, concepts, definitions, examples, visual references, highlight candidates, exercise candidates and solution status where available.
- [ ] Solution discovery is targeted and verified, including out-of-section references when appropriate; unavailable/ambiguous solutions are not fabricated or shown prematurely.
- [ ] Preparation, reading position, learner-directed completion, practice and review status remain separate. A preparation failure, navigation to an answer key or skipped section does not mark material learned.
- [ ] The PDF reader and chat stay synchronized meaningfully without redundant full-page image rendering in chat or unwanted conversation resets.
- [ ] Section candidates use CF2 canonical source and consent services; no automatic durable learner observations or duplicate practice/highlight records result from preparation.
- [ ] The context builder supplies relevant section evidence and limitations without sending the entire prepared chapter or answers by default.
- [ ] An exported unfinished session restores meaningfully after clearing IndexedDB; old bundles remain valid and import never automatically starts inference or commits proposals.
- [ ] Tool-limited and failed-provider states retain honest local controls and usable prior material.
- [ ] Applicable tests, typecheck, lint and build pass; evidence and live-model limitations are recorded.

## 13. Required testing and validation

Use the CF1 deterministic provider/extraction fixtures, CF2 consent/domain fixtures, and an original or authorized fixture textbook with a known Source Map. Prefer a compact fixture with multiple adjacent sections, a shared boundary page, differing printed/PDF page numbers, several source concepts and exercises whose solutions include same-section and indexed appendix examples. Include one missing or ambiguous solution and one visual/scanned page. Fixture examples need not match a specific commercial textbook.

### Boundary and progression tests

1. Begin on the first and a middle page of a subsection, resume an unfinished section, explicitly request the next section, mark a section finished, skip a section deliberately, and reach book end. Verify reliable cursor/boundary identity, no skipped pages and no unsupported completion claims.
2. Test nested chapters/subsections, two headings on one page, misaligned printed numbering, missing or conflicting TOC/index and an explicitly specified range. Use bounded fallback or clarification for uncertain boundaries; assert valid source bounds and no full-book scan.
3. Navigate to a distant source/solution page during a session and return; verify section identity and learning cursor remain coherent.

### Preparation and mapping tests

4. Prepare a fixture section using embedded text, a primary vision fixture and a separate OCR/vision fixture. Verify distinct provenance, source references, original-page rendering availability, cache reuse, limits and relevant context selection.
5. Fail extraction or mapping midway, cancel, retry/resume, switch model/configuration and trigger repeated Read forward while work is pending. Verify completed valid work is preserved, stale callbacks cannot corrupt state, no duplicate jobs or unnecessary extraction occur, and partial coverage is correctly shown.
6. Test a long section with a finite batch budget. Verify known full section extent survives partial batches and partial preparation never implies completion. Test structured-output failure, invalid references and tool-limited fallback.
7. Verify map/region validation, candidate identity and original crop generation. OCR-only results must not establish semantic diagram understanding or nonexistent bounding rectangles.

### Exercise, learning state and browser workflows

8. Find a same-section exercise/answer and an answer in a later appendix via a verified reference. Test repeated exercise identifiers, multi-part/cross-page exercise, missing or ambiguous solution and lookup budget exhaustion. Assert separation of question and solution, no invented linkage, and honest generated-solution attribution when appropriate.
9. In the browser workspace, open a fixture PDF, use Read forward, see useful partial or prepared context, navigate source from chat, discuss a concept, accept one suggested highlight, dismiss another, practice an exercise, submit a response, accept a meaningful note, and choose a suggested review. Verify canonical crop, existing domain operations, no unauthorized saves and correct independent reading/practice/review status.
10. Exercise an ordinary short follow-up like “continue” during reading and after finishing. Verify the reader/chat proceed from the actual relevant context. Decline suggestions or pause; verify uninterrupted studying and stable state. Test missing-capability and cancelled-preparation UI and local fallback.

### Persistence and regression

11. Export midway through a partially prepared section with a verified solution reference, accepted highlight/note, unapproved candidate and independent learning cursor. Clear IndexedDB fully, reopen and verify meaningful section/reader/chat state, essential preparation evidence, pending work and prior saved records without live credentials. Resume with the deterministic provider and check incomplete work only. Verify no automatic inference on import or duplicate learning-state writes.
12. Finish and advance or explicitly discard temporary context; verify old working artifacts are retired within policy while transcript, approved records and source assets remain intact. Test importing an old bundle and invalid section references. Run CF0–CF2 regression suite.

Run applicable full test, typecheck, lint and build commands. Record actual browser-visible results, failures and fixes. Where authorized live connections are available, perform a bounded smoke test on a real section and review extraction accuracy, boundary reasoning and practical preparation latency; record unverified or failed capabilities honestly. Deterministic fixtures establish lifecycle/contract behavior, not universal textbook comprehension.

## 14. Handoff to CF4 and CF5

CF4 inherits source-grounded section context, the current learning cursor, candidate exercise and verified solution references, source navigation, CF1 typed tool and event interfaces, and CF2 approval/learning-state services. Educational questions, graphs, vectors and charts should enrich the existing guided session and use these references—not require a competing lesson state machine. Local exploration does not itself mark a section completed or create inferred subjective memory.

CF5 inherits the integrated source-first learning workflow, bounded preparation and privacy constraints. External search is optional supplementary evidence; it must not silently replace textbook solution discovery or expand the section service into unlimited retrieval. End-to-end validation should include pausing and restoring unfinished preparation plus chat-driven record creation and interactive learning.

Record actual interfaces, boundary resolution rules, provider/route limitations, resource budgets, temporary context and schema lifecycle, solution matching rules, progress UI, browser/fixture evidence, migration behavior and known issues in `harness/build-log.md` under CF3. Do not begin implementing CF4 before this milestone passes its acceptance gate.
