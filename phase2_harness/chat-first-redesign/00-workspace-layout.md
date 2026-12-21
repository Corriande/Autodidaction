# CF0 — Chat-first desktop workspace

## 1. Objective

Refactor the existing AutoDidaction Desktop interface into a three-column learning workspace. Make the original PDF reader and AI conversation simultaneously visible, prominent, and independently usable. Consolidate secondary management interfaces into a smaller sidebar.

This milestone changes information architecture and presentation, not the substantive tutoring, learning-memory, extraction, or persistence architecture. It must leave the existing application functional while establishing a workspace that subsequent milestones can extend.

## 2. Prerequisites and governing decisions

Read `AGENTS.md`, `GOALS.md`, `PLANS.md`, and `DECISIONS.md`. Relevant decisions include D002, D015–D021, D036–D037, D043–D044, D058–D059 and D061.

Prerequisite: the existing MVP is the implementation baseline. Inspect the current workspace composition, PDF.js integration, chat renderer and state, provider settings, highlight workflow, source navigation, existing learning-memory/practice/review controls, responsiveness, and relevant tests.

Record baseline functionality in `harness/build-log.md`. Identify where the existing UI and domain state are coupled; refactor incrementally rather than rewriting the reader or tutor.

## 3. Scope

Implement:

- Three-column desktop workspace with a management sidebar, PDF reader, and AI chat.
- Sidebar navigation between existing management surfaces.
- Resizable primary panels, collapsible sidebar, independent scroll behavior, and responsive layouts.
- Consolidated PDF navigation/zoom/highlight toolbar.
- Dedicated chat panel with persistent composer and compact source/model context.
- Preservation of existing workflows, learning state, and visual design language.

Do not implement future extraction providers, section preparation, new model tool-calling architecture, consent proposals, or interactive educational components in CF0.

## 4. Proposed workspace structure

At a comfortable desktop width, use a left management sidebar, central PDF reader, and right AI chat.

```text
┌──────────────────────────────────────────────────────────────────────┐
│ AutoDidaction                  Open PDF • Open State • Save State    │
├──────────────┬─────────────────────────────┬─────────────────────────┤
│ SIDEBAR      │ PDF READER                  │ AI CHAT                 │
│ Models       │ Book / current page         │ Active model / context  │
│ Contents     │ Page navigation · zoom      │                         │
│ Highlights   │ Select / draw highlight     │ Conversation history    │
│ Notes        ├─────────────────────────────┤                         │
│ Review       │                             │                         │
│              │ Original PDF page          │                         │
│ Selected     │                             │                         │
│ management   │ Existing source overlays    │                         │
│ panel        │                             │ Selected source context │
│              │                             ├─────────────────────────┤
│              │                             │ Chat composer           │
└──────────────┴─────────────────────────────┴─────────────────────────┘
```

The proposed initial width allocation is approximately 18% sidebar, 42% reader, and 40% chat. Treat these as starting proportions, not rigid pixel values. Use practical minimum dimensions that accommodate the actual application controls, sensible resizing bounds, and responsive behavior based on available space. The user should be able to allocate extra space to either primary panel.

The sidebar placement and starting ratios are design defaults, not a requirement to preserve a specific wireframe pixel-for-pixel.

## 5. Functional requirements

### 5.1 Global header

Preserve the application name, existing open-PDF, open-learning-state, save-learning-state, and storage/status actions. Keep file operations independent of the selected sidebar tab and chat scroll position.

Do not introduce mandatory account creation or a separate navigation shell unrelated to studying. Use the established green-and-cream visual design, typography and control styling where practical.

### 5.2 Management sidebar

Provide clearly identifiable menu entries for:

| Menu | Content |
|---|---|
| Models | Existing tutor/provider selection, authentication, connection configuration and status |
| Contents | Existing table of contents, index, source map and page navigation |
| Highlights | Browsing and managing saved highlights, crops and associated notes |
| Notes | Browsing existing learning notes; temporary access to existing note and learner-preference creation controls until CF2 |
| Review | Review tracking, scheduling and controls; existing practice/problem history if implemented |

Only the selected management section is displayed in the sidebar content area. Do not stack every management interface vertically together. Keep the menu readily accessible as its selected content scrolls.

Preserve all existing management actions and data access. If an existing surface requires more width than the sidebar normally provides, use a resizable/expanded section, suitable drawer, or another focused presentation without moving it into the chat history.

The sidebar must collapse without losing the current conversation, active PDF, selected context, or pending user work. Reopening it restores access to the relevant management state. Use accessible names for icon-only controls.

### 5.3 PDF reader

Support the existing PDF document, page rendering, navigation, zoom, text selection, and highlight overlays without changing canonical source semantics.

Place these controls at the top of the reader column:

- Book title and page location.
- Previous/next page and direct page navigation.
- Existing zoom controls and fit-to-width behavior where applicable.
- Manual text or rectangular highlight creation and cancellation.
- Existing source selection and annotation actions.

Retain the existing manual highlight confirmation window and optional note field. Preserve selection geometry through zoom and panel resizing; verify that page-relative normalized coordinates still map to the intended region and saved crops remain unchanged.

The viewer's content scrolls independently. Resizing the reader must not create document-wide horizontal overflow, reset page selection, or silently change saved highlight coordinates. Maintain the existing zoom/fit behavior; any adaptation must preserve the visible source position as reasonably as possible and distinguish PDF scale from panel width.

### 5.4 AI conversation

Give the conversation a dedicated primary column. Its content area scrolls independently of the PDF and sidebar.

Keep a compact tutor header indicating the active provider/model and relevant current book/page context, where the existing state supports it. Show selected page/crop/highlight context near the composer or relevant message, with an action to clear a selected attachment. Do not place the full provider configuration, notes forms, and unrelated management controls above the conversation.

Keep the message composer visible and operable at the bottom of the chat column, including in long conversations. Preserve existing send, streaming, loading, cancellation, error, retry, and transcript behavior where implemented.

Prepare the layout to accommodate future section status, Read forward, inline learning-state proposals, and educational components. Reserve an appropriate place for the Read forward action, but do not display an operational-looking button for an unimplemented feature. CF3 introduces the actual shared section-forward workflow and wires its button and conversational command.

Keep text wrapping, code/equation content, message spacing, and oversized source attachments manageable within the chat width. Do not clip user-authored content or make the entire application horizontally scrollable.

### 5.5 Panel behavior and screen adaptation

At desktop widths where both panels meet usable minimum dimensions:

- Reader and chat are co-primary and visible simultaneously.
- Sidebar is smaller than either primary panel by default.
- Panel dividers support pointer resizing and discoverable keyboard-accessible alternatives.
- Sidebar can collapse and reopen.
- Each panel has its own scroll region; management content cannot scroll the composer out of view.
- Header, reader toolbar, and composer remain reachable without scrolling through unrelated controls.

When available width does not permit three usable columns, collapse or simplify the sidebar and adapt the PDF/chat layout using an appropriate tab, split view, drawer, or other responsive treatment. Preserve access to the source, chat, management functions, and active state. Do not attempt to redesign the separate AutoDidaction Mobile application.

Use established application framework and UI primitives. A new UI framework, component library, or custom window manager is not required merely to implement responsive panels.

## 6. State and architectural requirements

Use existing authoritative book, reader, chat, highlight and learning-state services. Keep purely visual state (sidebar selection/collapse and panel sizes) separate from learning-domain state.

Implement explicit communication between panels through existing shared state or domain events. In particular:

- Navigating through Contents updates the visible PDF page and relevant tutor context.
- Selecting a saved highlight can navigate to its source location and expose the appropriate selection context.
- Changing models updates the tutor connection without discarding history.
- Changing sidebar selection or panel size does not remount domain state, reload the PDF unnecessarily, clear draft messages, or create duplicate conversations.
- Opening a different book or restoring a bundle uses the existing deliberate document-switch/import workflow.

Avoid parallel copies of active-book or source-selection state in independently mounted panels. Do not let visual navigation silently mutate durable learning records.

Keep the component boundaries compatible with CF1–CF4: model settings can be extended; chat can receive structured content; reader navigation/highlight operations can later be invoked through validated domain tools; section progress can be displayed without replacing existing source controls.

## 7. Persistence requirements

This is primarily a workspace/UI milestone. Preserve current IndexedDB repositories, learning-memory categories, source assets and `.autodidaction` bundle compatibility.

If layout preferences are persisted, store them in appropriate installation-local UI settings, with safe defaults and validation. Do not make existing portable bundles depend on panel configuration. Do not persist framework components or DOM/PDF.js runtime objects.

Preserve all existing learning data, source coordinates, IDs, and provenance. A layout migration must not change the meaning of existing notes, preferences, practice/review records, or highlights.

Existing bundle export and import must still work. Verify clean-state restoration when testing persisted behavior and document any schema changes; avoid unnecessary schema changes in this milestone.

## 8. Explicitly out of scope

- Removing standalone note/preference entry workflows before validated CF2 replacements.
- Adding or replacing AI provider protocols, OCR engines, or secondary extraction settings (CF1).
- Implementing new conversational learning-state mutations or approval logic (CF2).
- Section boundary detection, preparation, Read forward inference, or active section context (CF3).
- New graph, quiz, chart, equation or generative-UI infrastructure (CF4).
- External web search or full cross-provider validation (CF5).
- New learning-state format, centralized accounts, sync infrastructure, MCP plumbing, or the separate Mobile redesign.

## 9. Acceptance criteria

CF0 is complete when all of the following hold:

- [ ] The PDF reader and AI chat are prominent, simultaneously visible primary panels at a suitable desktop width.
- [ ] The sidebar is smaller by default, collapsible, and displays one selected management section at a time.
- [ ] The user can resize panels within sensible bounds without breaking the reader or composer.
- [ ] The chat composer remains reachable while scrolling lengthy conversations, PDF content, or management sections.
- [ ] Model selection and existing configuration/authentication UI are located in Models, not embedded in the chat's vertical scroll sequence.
- [ ] Page navigation, zoom, source selection and manual highlight creation are accessible in the reader.
- [ ] Manual highlight confirmation and optional note functionality remain operational.
- [ ] Existing notes, learner preferences, highlights, practice/review and file-management workflows are preserved.
- [ ] Switching sidebar tabs, resizing panels, or collapsing the sidebar preserves current book, reader position, chat history and active/draft interaction state.
- [ ] Existing source navigation/selection behavior remains coherent with the tutor's context.
- [ ] Narrow-screen layouts remain usable without uncontrolled overflow or inaccessible primary actions.
- [ ] Existing learning-state bundles still export and restore from a cleared IndexedDB state.
- [ ] Future features are not presented as operational before their implementation.
- [ ] Applicable tests, typecheck, lint and build pass; evidence is recorded.

## 10. Required testing and validation

Inspect existing tests and use the deterministic mock provider and fixture PDF/Source Map. Extend the current test harness instead of requiring live authentication to verify layout.

### Browser-visible scenarios

1. Open a fixture textbook, navigate a page, send a tutor message, and verify the reader and conversation remain visible and coherent.
2. Switch between all implemented sidebar sections, including a long browsing list or settings view. Verify the composer and PDF position remain usable.
3. Resize reader/chat/sidebar as applicable, collapse and reopen the sidebar, and verify no duplicate chats, lost draft text, unintended document resets, or uncontrolled overflow.
4. Create a manual highlight, add an optional note, save it, and navigate back from the highlights browser. Repeat at another zoom or panel width and compare the canonical source region.
5. Exercise representative desktop and narrow viewport widths (for example, 1440, 1024, and 390 CSS pixels, adapted to the existing app's supported environment). Verify panel access, independent scrolling, visible controls and keyboard navigation.
6. Exercise existing notes, preferences, review scheduling, practice records (if implemented), model settings, and error states.
7. Save a bundle, completely clear IndexedDB, reopen the bundle, and verify page, source, transcript, highlights and existing learning state restore independently.

Record actual viewport checks and screenshots or equivalent browser evidence as appropriate. Do not claim that live-provider authentication was tested if only the mock path was exercised. Perform applicable unit/integration tests and the full required typecheck, lint and build.

## 11. Handoff to CF1

The next milestone must inherit:

- A working Models sidebar surface into which provider capabilities and optional extraction configuration can be added.
- A dedicated chat panel with stable composer and clear source/model context.
- A working original-source reader and manual highlighting path, with synchronized source state.
- Unchanged or compatibly migrated learning-state persistence and bundle restoration.
- Preserved management functionality, including legacy note/preference creation until CF2.
- Documented component/state boundaries, tests, known limitations and build evidence.

Record implementation, test results, browser observations, regressions/fixes, design deviations, persistence findings and handoff guarantees in `harness/build-log.md` under CF0. Do not begin implementing CF1 before this milestone passes its acceptance gate.
