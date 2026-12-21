# M6 — Chat

## Purpose
Implement persistent chat as the rich subjective evidence/archive of the learning process.

## Required outcome
- user and assistant messages persist;
- stable IDs and UTC timestamps;
- deterministic ordering;
- full transcript restores after refresh and bundle import;
- tutor receives only a reduced recent/relevant subset;
- failed provider calls do not corrupt history.

## ChatMessage
Conceptually:

```ts
interface ChatMessage {
  id: string;
  bookId: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  sessionId?: string;
  pageNumber?: number;
  highlightIds?: string[];
}
```

## Persistence
Use append-oriented `ChatRepository`. Do not store chat only inside UI/provider state.

## Bundle
Serialize one message per line to `learning/chat.jsonl`. Validate every imported line and reject duplicate IDs/malformed records.

## Send flow

```text
persist user message
→ build tutor context
→ provider call
→ persist assistant response
```

On provider failure, retain the user message and support retry without duplicating it.

## Archive vs tutor context
The full transcript is durable evidence. It is not the default prompt context. Centralize a deterministic reduction policy, initially last-N or character-budget based. Future relevant older-message selection may be added without embeddings.

Do not automatically summarize the full chat into a hidden learner model.

## References
Messages may optionally reference current page/highlights. Preserve references through export/import.

## Security/UI
Render message text safely. Desktop and mobile chat must remain usable.

## Tests
- append/order/IDs/timestamps;
- full archive vs reduced tutor context as separate assertions;
- refresh restoration;
- bundle JSONL round trip;
- malformed line and duplicate ID rejection;
- provider failure/retry without duplicate user message;
- mobile browser flow.

## Acceptance
M6 passes only when the full archive persists independently from the reduced model-context window and all checks pass.
