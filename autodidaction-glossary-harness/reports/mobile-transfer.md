# AutoDidaction Mobile transfer specification

This is a handoff for a future implementation. No Mobile code, service, account, hosted policy or database was changed. There has been no live Desktop-to-Mobile import or synchronization test.

## Recommended first milestone

Start with an offline reader for the Desktop fixtures in [the recovery matrix](resilience.md). Exchange the same files in both directions before adding hosted writes. Verify source identity, access boundaries and replay on two disposable accounts. A successful parse is insufficient. Compare links, current and prior interpretations, scheduling reasons, unavailable origins and the restored practice direction.

## Contract to keep

| Meaning | Desktop reference | Mobile requirement |
| --- | --- | --- |
| Active scope | [model.ts](../../src/subjects/model.ts), [SubjectSpace](../../src/subjects/SubjectSpace.tsx) | Bind a workspace ID and integer revision to each editor and request. Treat UUIDs as identities only. Resolve the authenticated owner and current permission for each reference separately. |
| Capture | [article.ts](../../src/subjects/article.ts), [store.ts](../../src/subjects/store.ts) | Keep immutable source ID, SHA-256 version and explicit membership. Two study snapshots of identical PDF bytes may have different histories. PDF pages are physical and one-based. Text locations use inclusive start and exclusive end in UTF-16 code units of the exact stored string. Validate quote and digest before navigation. |
| Knowledge | [concepts.ts](../../src/subjects/concepts.ts), [lexicon.ts](../../src/subjects/lexicon.ts) | Preserve concept IDs, original forms, sense, script, alternatives and grammar. A redirect is reversible. An occurrence correction overrides the analysis at its location. A goal is independent of that analysis. |
| Consent | [subjectRequest.ts](../../src/subjects/subjectRequest.ts) | Scope before ranking, deduplicate events, withhold protected answers and supply current permitted evidence only. Check parent note revisions. A proposal is temporary. An explicit approval or intentional submission is a separate event. |
| Practice | [cardRules.ts](../../src/subjects/cardRules.ts), [evidence.ts](../../src/subjects/evidence.ts) | Keep card identity independent of decks. Preserve snapshot revision, session, event, mode, prompt side, assistance, errors and rating. Never log raw key streams. Do not equate matching with production, or either with a proof. |
| Scheduling | [scheduler.ts](../../src/learning/scheduler.ts) | Priority at least 0.80 gives one day, 0.60 three days, 0.40 seven days and 0.20 fourteen days. Below 0.20 there is no due date. Use elapsed UTC days from the accepted reference time. Inspection and a proposed change must leave the date unchanged. |

### Vocabulary example

1. Capture “De pequeños, hablábamos todos los días.” Inspect the exact occurrence of *hablábamos* linked to the lemma *hablar*. Treat the analysis as untrusted. Preserve both the user's lemma-level statement and the absence of a production score.
2. Preview **Study form and meaning** and an independently selected sentence. Bind the requested values, source version, offsets, target IDs and expected subject revision to one batch operation. Include only the supporting lexical and grammar records shown in the preview. Do not grade the other words or create cards.
3. At commit, resolve current aliases and redirects, recheck eligibility, publish all selected rows and one receipt atomically. With a stale target, keep unaffected choices for review and require renewed approval. A retry after a lost acknowledgment must return the durable result. An edited batch requires a new operation.
4. Restore a vocabulary export. It has a distinct lineage. Verify linked forms and corrections and the separately selected example. Text stubs mark omitted sources. The new reader may use the approved lexical records on fresh text and must never fabricate navigation to the original article.

### Practice example

For a card with *hablábamos* on the front, show the English back and request typed Spanish. Reject the first wrong letter, reveal the first and last letters on request and commit a completed attempt with one error and assistance. Save the actual direction and snapshot even if another screen later edits the card. Retry with the same attempt identity and payload after a simulated lost response. There must be one history event. A new deliberate attempt gets a new ID. A recognition match for this card has another skill key. For the assisted example, approving priority 0.9 at 2026-01-15T12:00:00Z gives a due date of 2026-01-16T12:00:00Z. Retrying that approval must not move the date.

Use native composition callbacks and grapheme boundaries. Validate committed input once. Test Japanese input on actual target keyboards, including replacement, combining marks, paste and backspace. The Desktop composition test simulates browser events.

## Files and hosted boundaries

- Preserve standalone `.autodidaction` schema 0.1.0. Subject and independent bank packages are `.subject` ZIPs with stored entries, `subject.json`, format `autodidaction-subject` version 1 and included `books/<source UUID>.autodidaction` files. Validate byte limits, duplicate paths, digests, schema, IDs, references and every nested book before publication. See [store.ts](../../src/subjects/store.ts) and [bankCopy.ts](../../src/subjects/bankCopy.ts). Reject future versions without mutating the destination.
- A failed transfer keeps the prior active version usable. Stage blobs privately under the owner, validate them, then publish one manifest pointer and receipt in a transaction. Reconcile retry by owner, operation and reviewed content. Conflicting histories need an explicit separate copy or cancellation. Never silently overwrite the newer state. Keep exported files outside the automatic deletion promise.
- Desktop uses a single-origin IndexedDB transaction and a tab notification. A hosted client needs server-side authorization on reads, joins, downloads, model dispatch and every write. Treat synchronization cursors and signed download URLs as revocable capabilities. Revalidate outstanding requests and offline edits after a membership change. Purge cached evidence and reject stale callbacks. Keep a deletion fence so that an old device cannot resurrect erased history.
- Keep provider credentials, authentication and cache state out of archives. Model access, quota reporting, external search, private asset delivery, network retries, per-user storage limits, retention and deletion enforcement require separate Mobile design and testing. Browser CORS behavior and Desktop loopback endpoints are platform-specific. Do not auto-resume a paid job on restore.

Before enabling sync, replay [the five journeys](validation-results.md) with two devices, induced disconnection, distinct owners and revoked access. Gate launch on correct tenant isolation, authoritative conflict handling and real-device accessibility.
