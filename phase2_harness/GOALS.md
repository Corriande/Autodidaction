# AutoDidaction Desktop — Product Goals

## Product goal

Build an open-source, stateful AI textbook learning environment in which learners can study from an original textbook, discuss it with an AI tutor, practice what they are learning, and retain a portable record of their learning experience.

The core thesis remains:

> The textbook teaches. The AI facilitates.

> A PDF reader that remembers what you’re learning.

> Your learning state is a file, not an account.

> Your tutor should belong to you.

The chat-first redesign extends this thesis:

> The textbook is the canonical learning medium. Conversation is the primary means of interacting with the tutor and creating learning records. AutoDidaction preserves the learning experience.

The purpose is not to replace textbooks with AI-generated courses, nor to make learners maintain an elaborate knowledge-management system. Valuable learning state should emerge from the ordinary act of studying.

## Target learner experience

A learner should be able to:

1. Open a PDF textbook and navigate its original pages.
2. Read the textbook while maintaining a persistent, simultaneously visible tutoring conversation.
3. Configure a preferred AI provider, whether hosted or local, and optionally connect a separate OCR or vision model for document understanding.
4. Ask questions about the current page, a diagram, an equation, a selected highlight, or a relevant previous section.
5. Continue through the textbook by pressing Read forward or asking the tutor to prepare the next section.
6. Study a coherent section with the tutor grounded in its relevant pages, concepts, examples, exercises, and available solution references.
7. Learn through discussion, interactive questions, mathematical notation, graphs, charts, and other supported educational components.
8. Direct the tutor to create a highlight, save a learning note, remember a tutoring preference, or arrange a review.
9. Review and accept, revise, defer, or dismiss the tutor's proactive suggestions about what is worth remembering.
10. Create manual highlights when desired, preserving the original crop and optionally supplying a note.
11. Browse saved highlights, notes, textbook navigation, practice history, and review information without leaving the learning workspace.
12. Revisit material through scheduled reviews grounded in the original source and the learner's approved learning records.
13. Save the complete required learning state as a portable `.autodidaction` document.
14. Clear or close the application, reopen the bundle, recover the source and learning state, and naturally resume learning, including an unfinished section.

The ordinary study session should require very little interaction with management interfaces. The learner should be free to read independently, converse extensively, or alternate between these activities.

## Chat-first desktop workspace

The PDF reader and AI chat are co-primary surfaces. Neither is a subordinate utility buried among unrelated management controls.

The desktop workspace has three principal areas:

- **PDF reader:** original source, page navigation, zoom, text selection, manual highlight creation, and annotations.
- **AI chat:** persistent tutoring conversation, current source context, Read forward, learning-state proposals, and interactive educational activities.
- **Sidebar:** model configuration, contents/index/source navigation, browsing saved highlights and notes, and practice/review tracking and controls.

The main areas remain independently usable and scrollable. The learner can configure panel sizes and collapse the sidebar. Navigation or inspection of saved data should not displace or reset the active learning conversation.

New general learning notes and learner preferences are created conversationally, not through dedicated standalone entry forms. Manual highlight confirmation may still include an optional note field. Management surfaces remain available for inspection, correction, and removal of saved information.

## Core principles

### The textbook remains canonical

Use the original source directly. The tutor interprets, explains, contextualizes, and facilitates practice; it does not silently replace source material with summaries or generated alternatives.

Original page images and highlight crops remain available where their visual content matters. Extracted text, OCR, AI descriptions, and external information are secondary representations or supplementary material. Clearly distinguish what comes from the textbook from what the tutor infers or retrieves elsewhere.

### Lightweight Source Map and progressive understanding

The Source Map remains navigation structure: metadata, page count, table of contents, section hierarchy, and index term-to-page mappings, as available. It is not a generated curriculum or a whole-book concept graph.

Interpret the book just in time. Read forward prepares a coherent current or next section, using source structure and relevant page content to establish its extent. Identify the concepts, definitions, examples, candidate highlights, practice problems, and available solutions needed for studying that section.

Keep preparation incremental and bounded. Retain a resumable active section context rather than performing comprehensive textbook preprocessing before the learner begins. Use original page references and selectively reusable extraction results to avoid unnecessary repeated analysis.

Section preparation, reading progression, practice completion, and demonstrated understanding are distinct. Merely viewing or advancing through pages does not establish mastery. No section is silently skipped or treated as completed because its content has been analyzed.

### The learner retains intellectual agency

The tutor may offer explanations, questions, hints, interactive practice, and review suggestions, but should adapt to the learner's instructions and permit independent reading.

Proactive suggestions should benefit learning rather than interrupt it. Surface meaningful observations at appropriate points, not an exhaustive interpretation of every message. Do not impose a fixed generated curriculum, learning-style classification, or automated judgment of the learner.

### Five learning-memory categories

The established categories remain distinct and inspectable.

#### Chat history

Rich evidence of the actual learning interaction. Preserve the full conversation, including structured interactive messages and their relevant submitted results. Send only recent or relevant context to the model.

A suggested observation in conversation is not automatically an accepted learning record.

#### Learner preferences

Natural-language instructions about how the learner wants to be taught. A preference may be explicitly stated by the learner or proposed by the tutor on the basis of relevant observed interactions and then accepted.

The learner can inspect, correct, or remove these preferences conversationally. Never silently infer or persist personality traits, broad learning-style labels, or unconfirmed preferences.

#### Learning notes

Curated durable observations about important learning experiences: breakthroughs, resolved misconceptions, difficulties, helpful perspectives, connections, demonstrated understanding, and questions worth returning to.

Notes may be user-requested or proactively proposed by the tutor. Ground proposals in specific evidence and source references where available. Preserve the distinction between observations, tentative interpretations, and confirmed facts.

#### Review state

Operational information about what should return, why it should return, and when it should return. The tutor may propose relevant review items, priorities, reasons, and source references. The application schedules reviews deterministically.

Review priority indicates the value of revisiting material, not percentage mastery or a psychological assessment.

#### Highlights

Learner-authorized regions of the original textbook, created manually or through chat. Store the source page, normalized page-relative region, and canonical visual crop, with optional extracted text, description, and note.

Manual creation retains an approval window with optional note entry. A clear conversational instruction to create a specific highlight authorizes the operation without an additional modal. Proactive suggestions to save highlights require acceptance.

Preserve existing practice-problem records and their provenance where implemented. Practice problems, answers, attempts, difficulty ratings, and scheduling information have their own operational purposes; do not conflate them with accepted subjective observations.

### Consent-based accumulation of subjective data

The tutor is encouraged to recognize valuable observations about the learner's understanding and learning experience and suggest them for saving.

A proposal must be accepted before entering durable learning memory. The learner can revise, defer, or dismiss proposals. Explicit user instructions to save specified information constitute authorization for that operation. Inferred observations must not be silently added to learner preferences, notes, or review state.

The tutor may use accepted observations to provide more relevant explanations and practice in subsequent interactions. The application must make accumulated learning state accessible and correctable rather than constructing a hidden learner profile.

## Learning loop

The original learning-memory hierarchy remains useful:

```text
SOURCE textbook
→ HIGHLIGHT “this matters”
→ CHAT “what happened while learning”
→ LEARNING NOTE “what is worth remembering”
→ REVIEW STATE “what should come back”
→ PREFERENCES “how I want to be taught”
```

This is conceptual, not a prescribed chronology.

The chat-first progression loop is:

```text
PREPARE SECTION
→ READ AND DISCUSS ORIGINAL SOURCE
→ PRACTICE AND EXPLORE
→ IDENTIFY VALUABLE OBSERVATIONS
→ APPROVE AND SAVE RELEVANT LEARNING STATE
→ REVIEW WHEN APPROPRIATE
→ CONTINUE THROUGH THE TEXTBOOK
```

Durable records should be saveable throughout the process, not only upon section completion. The active section context is resumable working state; it is not a sixth permanent learner-memory category.

## AI provider and document-understanding goals

Learners should be able to use their chosen compatible hosted or local AI model rather than being tied to one vendor.

Preserve existing provider integrations, including delegated ChatGPT authentication where available, API-key connections, and OpenAI-compatible custom endpoints. Support independently configurable document extraction for cases where the primary tutor lacks vision or where a specialized OCR/vision model is preferable.

By default, use the selected primary provider for compatible document analysis, supported by embedded PDF text extraction when sufficient. A learner may explicitly select a separate OCR or image-analysis connection for relevant pages and highlights. Make the limitations of an OCR-only provider clear when a task requires semantic interpretation of diagrams or visual material.

Expose actual model capabilities and graceful alternatives. Do not assume all models support image input, streaming, function calling, structured responses, or native web search.

## Dynamic educational conversation

Provide a bounded set of application-rendered educational tools that compatible AI models can use consistently.

The initial scope includes:

- Mathematical notation and equations in ordinary chat messages.
- Multiple-choice questions with answer submission and conversational feedback.
- Function plotting, vectors, and geometric visualizations.
- Statistical graphs and charts.
- Web search through supported native tools or an optional configured external search service.

Interactive components should contribute to the learning conversation, not become isolated exercises. Preserve useful interaction results and allow the tutor to suggest relevant learning observations based on demonstrated work.

Rendering and interaction belong to AutoDidaction, rather than depending on the native UI of a particular model provider. Mathematical specifications and tool requests are bounded and validated. Arbitrary executable model-generated applications are not an initial goal.

Web search supplements the textbook and must not obscure source provenance. External retrieval is optional; a learner using local inference should not be silently switched to a cloud or paid service.

## Tutor context

Construct requests from the material relevant to the current task: current page or region, source map references, active section context, selected highlights, approved preferences, relevant learning notes/reviews/practice history, and relevant conversation.

Do not send the entire PDF, complete chat archive, or all learning records by default. A portable document that preserves full history is not a requirement to send that entire history on every request.

## Portable learner-owned state

Preserve the existing ZIP-based `.autodidaction` format and its core purpose: a portable learner-owned document containing the original textbook, Source Map, learning memory, canonical highlight assets, and required operational state.

Extend it compatibly to support structured interactive messages and essential resumable section state. Existing valid learning-state bundles must remain importable without loss. Restoration from a clean installation must not require private application state, regeneration of saved content, or a particular AI provider.

Local persistence roles remain:

- RAM: current interaction.
- IndexedDB: automatic working persistence.
- `.autodidaction`: portable saved learning document.
- GitHub: optional future sync/versioning, not required infrastructure.

Keep endpoint credentials, access tokens, and other secrets separate from exported learning state. Learners must explicitly choose external providers and understand when source material leaves their device.

## Narrow-screen usability

The redesign targets the Desktop application. Preserve usable PDF, chat, navigation, and learning-memory workflows at narrower widths through appropriate responsive behavior.

Do not redesign the separate AutoDidaction Mobile application as part of this initiative. Preserve opportunities for shared domain concepts and portable state without adding speculative cross-platform infrastructure.

## Definition of done

The chat-first redesign proves:

> A learner can progress through an original textbook in a persistent, interactive conversation, using their preferred compatible AI provider, while collecting meaningful learning records under their own control and retaining the ability to resume from a portable document.

Completion preserves the original MVP's guarantees and establishes reliable section progression, conversational state management, optional document-understanding providers, educational interactions, and external retrieval. The deterministic mock remains a first-class means of demonstrating the workflow without requiring paid services or live authentication.

## Explicit non-goals

- Comprehensive upfront textbook processing or a replacement curriculum.
- Whole-book embeddings, vector databases, generated knowledge or prerequisite graphs.
- Hidden learner profiling, automated mastery assessments, or sophisticated spaced-repetition modeling.
- Central AutoDidaction accounts, databases, billing, or mandatory cloud infrastructure.
- GitHub sync or MCP as internal plumbing.
- Classroom collaboration, new textbook formats, or a universal scanned-PDF processing pipeline.
- Arbitrary programmable pedagogy, unrestricted model-generated executable code, or generalized agentic desktop control.
- Recreating every feature of native ChatGPT, Claude, or Gemini interfaces.
- Redesigning the separate AutoDidaction Mobile client.

Optional extraction of relevant scanned pages or regions, validated educational tools, and progressive section analysis are specifically in scope; they do not reopen the broader exclusions above.
