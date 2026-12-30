# Phase 2 · Conversations and shared learning

**Entry** — Verified WI-M05 identities, the WI-M02 request map and existing tutor path. Use architecture 03, 04 and 07. Keep the current reader usable while replacing singleton assumptions. Integrate the final source resolver when available. The combined phase demonstration requires verified source recovery.

## WI-M10 · Independent threads

Start with two threads asking about different topics at the same time. Identify mutable globals in UI state, streaming handlers, persisted chat keys, provider handles and pending tools. Replace implicit “current conversation” ownership with an explicit library, thread and operation identity. Route asynchronous updates by captured identity. Revalidate before display or mutation.

Expose new chat, switch, continue, and unclassified paths through an actual UI. Load previous single-chat states under their existing associations. Support a different model in the next turn with safe context reconstruction. Check that one partial response, retry, unsent draft or pending approval cannot show up in another thread. Verify both histories after restart. Run R06 on two histories with similar titles.

## WI-M11 · Branch through a message

Add a branch control on eligible visible messages. Freeze the prefix and lineage before creating a child. Keep the new branch independently nameable. Preserve the linked attempt handle without replaying any event, permission or previous tool call. If the selected turn is incomplete, offer a clear supported boundary. Handle a branch before a hint and one after an explicitly visible hint.

Before enabling independent-attempt mode, enforce its restrictions on historical inputs and provider state. If the complete selector is pending WI-M13, keep restricted flows safely isolated with no optional prior context and expose the narrower limitation. Run the branch portion of J04 through two siblings and a nested branch with later parent messages present. Stop before a deliberate later review when checking the one-attempt invariant. Count unrelated completed attempts separately. Compare event counts, stored IDs and context, then restore. One parent plus three branches still refers to one original attempt.

## WI-M12 · Organization and removal

Add search, pin, rename, archive, restore, assignment and deletion. Scope queries to the active library. Label organizational state separately from the policy for future tutoring. Test archive and eligibility independently. Preserve control over whether archived content participates in Refresh. A rename cannot count as study.

Build a deletion preview including retained prefixes, shared practice artifacts and affected summaries. Execute parent-only removal, inspect remaining children, then test explicit erasure on another copy. Confirm index invalidation, exports, future retrieval and late results. Cancel a deletion and compare full before and after inventories. Retain evidence of approval effects without preserving excluded content in diagnostics.

## WI-M13 · Context selector

Implement one policy evaluator shared by composer, prompt assembly, tool continuations and derived-result reads. Expose subject, material and prior learning independently. Display what each setting permits, including whether current subject memory can supply later observations to a branch. Distinguish starting a new conversation from actively excluding previous learning.

Test a normal turn followed by a restricted turn, a fresh session with one deliberately selected excerpt and a branch with no inherited coaching. Use MIX in the same profile as the active study material. Check serialized requests, retrieved records, images, previous provider sessions, tool output and generated UI. Switch subject and revoke a source while a response is in flight. A valid result in its old scope cannot write into a new one. Verify a still-allowed positive example alongside all exclusions.

## WI-M14 · Bounded continuity

Bind P18 and P19 through the minimum registry interface defined at WI-M02. Keep the same IDs, versions and fields that WI-M15 will consolidate. Use an explicit requested operation for tests, without automatic background dispatch. Build summaries from permitted turns through the selected cutoff. Include original dependency IDs and distinguish corrections, learner statements and unresolved questions. Merge only eligible context into a bounded cross-thread representation.

Exercise a long thread, an excluded archive, shared origins, an edited turn and a revoked source. Inspect retained evidence when the context budget is small. Prefer an honest incomplete summary or a reduced turn set to silent loss of required constraints. A stale response cannot repopulate a restricted cache. Do not increment a practice counter when building either summary.

## Exit

Demonstrate J04 and J06 with actual storage, narrow and broad selectors, a canceled turn and persistence across reload. Save a synthetic lineage diagram or table, request comparison and before/after event counts in reports/journeys.md. List provider continuation limits and P18/P19 validator evidence in reports/intelligence.md. Record unresolved concerns about live routes separately. Hand off the actual selector and invalidation functions to the registry and refresh work.
