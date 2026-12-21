# M10 — Review

## Purpose
Implement operational review state: what should come back, why, and when—without pretending to quantify mastery.

## ReviewItem

```ts
interface ReviewItem {
  id: string;
  bookId: string;
  topic: string;
  priority: number;
  reason: string;
  sourcePages: number[];
  relatedHighlightIds?: string[];
  relatedNoteIds?: string[];
  relatedChatMessageIds?: string[];
  createdAt: string;
  updatedAt: string;
  lastReviewedAt?: string;
  nextReviewAt?: string;
  reviewCount: number;
  history?: ReviewEvent[];
}
```

Priority is 0..1 and means “worth reviewing soon,” not mastery/ability/confidence.

## AI vs application responsibility
AI may propose topic, priority, reason, source pages, and evidence references. Application validates and computes dates deterministically.

## Scheduler

```text
0.80–1.00 → 1 day
0.60–0.79 → 3 days
0.40–0.59 → 7 days
0.20–0.39 → 14 days
0.00–0.19 → unscheduled
```

Implement as a pure/testable scheduler with injected reference time. Due means `nextReviewAt <= now`. Order due items deterministically, preferably earliest overdue then higher priority.

## Creation boundaries
Create/suggest review at meaningful boundaries: explicit learner request, exercise difficulty, resolved misconception, unresolved confusion, section transition, review completion. Do not analyze every message.

## Review loop

```text
difficulty
→ review state
→ deterministic schedule
→ due
→ retrieve source + relevant memory
→ practice
→ AI proposes reassessment
→ validate/update priority
→ reviewCount++
→ lastReviewedAt/history
→ reschedule
```

Priority may rise or fall. A low-priority item can become unscheduled without deletion.

## Source grounding
Review retrieves source pages first and, where referenced, original highlight crops, learning notes, and targeted chat messages. Do not turn review into context-free cards by default.

## Persistence/bundle
Store `learning/reviews.json`, validate all references/timestamps/priority/count, and preserve schedule/history exactly through export→clear→import.

## Tests
Scheduler boundaries, invalid priorities, fixed-time due query/order, proposal validation, create/edit/delete, review session and reassessment, increase/decrease/unscheduled transition, history/count/lastReviewed, refresh, bundle round trip, evidence retrieval, desktop/mobile.

## Acceptance
The full operational loop must work and no mastery model may be introduced. Run tests/typecheck/lint/build and record evidence.
