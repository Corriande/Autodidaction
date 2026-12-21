# M5 — Tutor

## Purpose
Implement source-grounded tutoring through a provider abstraction and a separate context builder.

## Provider interface

```ts
interface TutorProvider {
  respond(request: TutorRequest): Promise<TutorResponse>;
}
```

Implement `MockTutorProvider` first and `OpenAITutorProvider` behind the same interface.

## TutorRequest
May contain pageContext, sourceContext, learnerContext, recentChat, and userMessage. Keep provider-independent domain structure.

## TutorResponse

```ts
interface TutorResponse {
  message: string;
  proposals?: TutorStateProposal[];
}
```

Structured proposals are validated separately and cannot mutate state directly.

## Context builder
Include only what is needed:
- current page/page text;
- current section/nearby TOC;
- page image when visual content matters or explicitly requested;
- selected region/text;
- relevant lexical index entries;
- learner preferences;
- relevant notes/reviews;
- recent/relevant chat.

Do not send entire PDF, Source Map, chat archive, or all memory.

## Tutor philosophy
- textbook is primary pedagogical source;
- use supplied source before substitutes;
- preserve author terminology where practical;
- distinguish source-derived claims from supplemental AI explanations;
- never claim “the textbook says” without supplied evidence;
- retrieve more source or say more source is needed when context is insufficient.

## Auth/provider UX
Reader must work without authentication. Intended live path is delegated ChatGPT/OpenAI sign-in where available; isolate connection states: not connected/connecting/connected/error. If external auth blocks implementation, document it and continue with mock provider.

## UI
Desktop side panel; mobile drawer/sheet/full-screen secondary surface. Keep PDF primary.

## Tests
Context inclusion/exclusion, page text, preference hook, visual image path, Source Map context, proposal validation, deterministic mock, provider error handling, desktop/mobile UI, and optional live smoke test.

## Acceptance
Mock path proves real end-to-end wiring; live-provider availability is not allowed to block provider-independent MVP progress.
