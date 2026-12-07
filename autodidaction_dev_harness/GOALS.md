# AutoDidaction MVP Goals

## Product goal

Build an open-source, stateful AI textbook reader.

Core thesis:

> The textbook teaches. The AI facilitates.

> A PDF reader that remembers what you’re learning.

> Your learning state is a file, not an account.

> Your tutor should belong to you.

## User outcome

A learner should be able to:

1. open a clean digital PDF;
2. read it in a PDF.js reader;
3. ask an AI tutor about the current page;
4. retain a persistent conversation;
5. write explicit tutoring preferences;
6. highlight an arbitrary rectangular page region;
7. preserve the original visual crop;
8. optionally attach extracted text, an AI description, or a user note;
9. save a durable AI-assisted learning note;
10. create a review item;
11. assign review priority and reason;
12. schedule it deterministically;
13. review it later against the original source;
14. save the complete learning state as `.autodidaction`;
15. close/clear the application;
16. reopen the bundle;
17. recover source and learning state;
18. continue naturally.

## Core principles

### The textbook remains canonical

Do not digest the book into a replacement curriculum, knowledge graph, or generated ontology. Use the source directly and interpret it just in time.

### Lightweight Source Map

The source map contains metadata, page count, TOC/section structure, and index term→page mappings. It is navigation structure, not a generated curriculum.

### Five learning-memory categories

#### Chat history
Rich evidence of the learning interaction. Preserve the full transcript, but send only recent/relevant context to the model.

#### Learner preferences
Explicit user-authored natural-language tutoring instructions. Never silently infer learning-style labels or personality traits.

#### Learning notes
Curated durable condensation of breakthroughs, resolved misconceptions, useful framings, connections, or questions worth returning to. User-triggered by default, editable, and source-linked.

#### Review state
Operational state for what should return and why. Use review priority, not mastery. The AI may propose priority/reason/source pages; the application schedules deterministically.

#### Highlights
Learner-marked source regions. Store page + normalized rectangle + canonical visual crop, with optional extracted text, AI description, and user note.

## Learning-memory hierarchy

```text
SOURCE textbook
→ HIGHLIGHT “this matters”
→ CHAT “what happened while learning”
→ LEARNING NOTE “what’s worth remembering”
→ REVIEW STATE “what should come back”
→ PREFERENCES “how I want to be taught”
```

This is conceptual, not a required chronological workflow.

## Tutor context

Build requests from only what is needed: current page, current page text/image, selected region, nearby structure, relevant index entries, learner preferences, relevant notes/reviews, and recent/relevant chat.

Do not send the entire PDF, Source Map, chat archive, notes, reviews, or highlights by default.

## Review loop

```text
READ
→ DISCUSS
→ PRACTICE
→ IDENTIFY WHAT SHOULD RETURN
→ REMEMBER
→ RESTORE
→ REVIEW
→ RETURN TO THE TEXT
```

## Portable learner-owned state

`.autodidaction` is a ZIP-based portable document containing the source, Source Map, learning memory, binary highlight assets, and operational state. It must restore after IndexedDB is fully cleared.

## Local persistence

- RAM = current interaction
- IndexedDB = automatic working persistence
- `.autodidaction` = portable saved document
- GitHub = optional future sync/versioning, not MVP infrastructure

## Provider goal

Use a provider abstraction with a deterministic mock provider. The intended live UX should use delegated ChatGPT/OpenAI authentication where available rather than requiring pasted API keys. External auth limitations must not block the rest of the MVP.

## Mobile goal

The reader and tutor must remain usable on mobile. PDF remains primary; tutor/memory surfaces may use drawers or sheets.

## Definition of done

The MVP proves:

> A textbook can become a persistent conversational learning environment without replacing the textbook or surrendering the learner’s state to a proprietary educational platform.

## Explicit non-goals

- MCP in the MVP
- GitHub sync in the MVP
- central accounts/database/billing
- knowledge graphs
- whole-book vector embeddings/vector DB
- generated curriculum/prerequisite graph
- sophisticated SRS/mastery modeling
- classroom/collaboration
- arbitrary programmable pedagogy
- EPUB/HTML/arbitrary scanned PDFs
