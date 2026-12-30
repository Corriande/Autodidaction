# 03 · Conversations, branches and history

The conversation is a place to study, never the sole owner of knowledge. Separate the visible transcript, the context sent on a particular turn and any durable learning effects. Use J02, J04, J06, J09, R06 and I02.

## Thread contract

Map existing records to a stable thread ID and library, title, optional subject or associations, selected material references, memory policy, timestamps, pinned and archived state, revision and optional lineage. Preserve unclassified threads through import, rename and reassignment. Keep provider choice distinct from identity. Record actual route and configuration version per submitted operation without secrets.

Represent turns with stable IDs, parent references or equivalent ordering, role, content parts, source locators, effective scope revision and confirmed operation references. Separate unsubmitted drafts from messages. Keep system instructions, tool payloads and private diagnostics out of the portable transcript. Use display-safe references to tool results. Distinguish learner, assistant and quoted source text even after summarization.

## Navigation and organization

- Create a thread from Home, Chats, Welcome, an insight, a subject or an activity. Preselect only the context implied by the entry. Show it before submission. A draft from an insight must not dispatch a request until submitted.
- Search titles and eligible visible content locally where supported. Respect library boundaries and explicit content removal. Offer pinned, recent, archived and subject filters. Rename and archive should never create learning evidence.
- Reassigning a thread changes organization and prospective defaults. Preserve historical message attribution. Preview any memory scope expansion. Do not relabel attempts or prior approvals by moving a chat.
- When switching views preserve the draft per thread. When switching providers rebuild permitted context. Do not reuse a remote conversation handle with another model or narrower scope. If provider continuity cannot exclude old material, create a fresh request context.
- Model a turn as drafted, submitted, streaming, completed, interrupted or failed. Capture request identity before dispatch. A canceled or partial reply cannot authorize tools, become a completed observation or silently append to whichever thread is now visible.

## Branch semantics

A branch at visible message K inherits the visible prefix through K and starts with a new thread identity. The parent retains its later history. Use immutable shared references or a lossless equivalent. A later edit to a parent must not silently rewrite a child’s historical prefix. Corrections, explicit erasure and permission changes still apply across projections. Branching from a child respects every ancestor cutoff. Validate imports against cycles and missing prefix dependencies.

Example — parent messages 1–4 contain a question, an attempt, a hint and a solution discussion. Branch after 2. The child initially has exactly 1–2. The old attempt ID remains one event. It has no inherited tool authorization, no pending execution and no access to 3–4 merely by parentage. A later approved observation may still be relevant through enabled shared memory. Explain that distinction next to the branch controls.

Offer an independent-attempt context that suppresses later or shared coaching, problem answers and derived hints. Preserve the problem and permitted work through the cutoff. If a chosen prefix already contains a visible hint, explain that a restricted context cannot make the learner unsee it. Offer an earlier branch or clean conversation. Branching alone never starts a new attempt. Explicitly choosing a new attempt uses the normal practice command.

## Composer and context changes

Show three independent choices near the composer — subject, material, prior learning. Make the effective selection and exclusions inspectable without reading raw payloads. A fresh chat has no preceding turns. The learner may still choose allowed shared memory. An explicitly fresh context disables prior learning, prior summaries and inherited provider state. The current question and deliberately supplied material remain usable.

When changing scope during an active turn, cancel or quarantine stale results, invalidate dependent previews and reevaluate authorization. Avoid broadening a narrower local selection when changing subject. Keep a thread’s retrieval eligibility distinguishable from whether it can be browsed manually.

## Removing or retaining history

Before deleting a thread, calculate shared prefix reachability and list effects on branches, search, pending tasks and linked evidence. Default thread removal preserves prefixes required by surviving branches and independently saved artifacts. Explain what remains, with a separate path for explicit erasure across surviving copies. Provide a cancellable preview. When removing shared content replace invalid references with a visible missing-content state or a consented redaction. Do not leave an accessible original in a derived index.

Archive changes organization. Eligibility is a separate policy and can be changed without deleting text. Apply any chosen archive filter at retrieval time. On correction, erasure or permission withdrawal, invalidate thread summaries, cross-chat context, response caches, rankings and in-flight approvals before a new query can use them. Preserve only permitted metadata necessary to prevent resurrection. Previously exported independent files cannot be recalled.

## Required evidence

Show the parent, two sibling branches and a nested child before and after restore. Count distinct messages and practice events. Repeat archive, scope restriction, model switch and parent removal. Inspect the actual payload for an independent retry. Demonstrate the absence of post-cutoff messages and prove the approved attempt was neither lost nor replayed.
