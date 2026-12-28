# Desktop learning across sources • GG-M00 through GG-M03

## Decision summary

On 2026-12-28 the working base is a69dd37, the supplied harness on top of a603391. The Desktop logic is still 0e6c798. The user named global_topics_glossary_flashcard_features directly, overriding the template branch name. Only the preceding explorer branch was pushed. The historical CF harness remains intact. See [the baseline and four probes](baseline.md) and [migration analysis](migration-plan.md).

Choose optional subject workspaces with their own versioned records, immutable PDF captures, a scoped conversational reader, and explicit approval. A learner can leave the subject and resume the unchanged book. A subject can exist with no sources. Adding the same book to two workspaces never grants one access to the other's records. The critical risk is mistaking a source fingerprint for authority over two study histories. Preserve separate capture IDs, reject conflicting imports, and never implicitly install a subject copy over the standalone one.

The alternatives below are design walkthroughs. Actual cross-source behavior is absent at baseline. The authorized autonomous review selected GG-D12 through GG-D19 on engineering evidence. No project-owner endorsement of individual choices is implied.

## Competing designs and common cases

Today App.open → Environment → WorkingRepository → one BundleState → assembleTutorRequest → ChatService → book-owned receipt. The new path adds explicit capture → subject membership → anchored occurrence → selected claim → bounded projection → temporary conversation or explicit approval → one version-checked commit. Standalone behavior remains independently usable.

| Case | Embed links in each book | Independent subject and separate immutable assets, selected | Replace Desktop stores with a normalized global graph |
|---|---|---|---|
| Algebra | Copy A's note into B for retrieval. Revocation must find every derived copy. Two book writes plus a linkage index for corrections. | Keep note A1 unclassified at first, then link to concept K1 at A p6 and B p6. An application attempt P1 remains unchanged when a correction narrows setup difficulty to comparing coefficients. Revoke A and invalidate the pending turn. B retains its own occurrence. | Join claims and evidence through ACLs. Good for shared live edits, but requires migrating all book paths and receipts. |
| Spanish | Fabricate article books and copy registries. Cannot export a consistent independent bank without an extra owner. | S1 registers hablar, S2 adds a form candidate hablábamos, keeps hablamos unresolved and inspects whole expressions. Accept an anchored sentence, skip a card. Retry checks revision and identity. A bank-only transfer omits text and keeps reusable entries. | Fine-grained indexed joins can scale beyond a single subject, with extra schema, migration and deletion complexity. |
| Legacy | New required fields risk breaking old archives. | Leave a standalone crop, in-progress attempt and review untouched. Import validates nested book before committing. A failed stage retains the old workspace. No new concept required. | Would require complete reconstruction of all source-specific validation before first use. |
| Cost and recovery | One or more complete archives per change, fragile distributed rollback. | One subject metadata rewrite per batch, no PDF rewrite during ordinary edits. Ageing large arrays are the principal downside. Compare revisions inside a single transaction. | Several record writes per event, better incremental indexes, larger rollback surface and Mobile schema burden. |

These operation counts are estimates. Reconsider finer-grained rows when measured serialization or contention impairs study. Never resolve homonyms by name. Membership permits use within the selected subject only. Deliberate cross-subject transfer uses an explicit copy with separate ownership. Revocation restricts future access, while a destructive removal must explain retained records. Previously exported copies are independent.

## First-use decisions and verification

| Decision | Evidence, choice, alternative and consequence | Verification |
|---|---|---|
| GG-Q01 / D12 | Environment owns one book. Use standalone or subject → authorized membership → capture. Avoid global preferences or implicit joins. Invalidate pending work on context changes. | Attach A twice under different subjects. Revoke one, reject a delayed reply. |
| GG-Q02 / D13 | SourcePanel order is author-owned. Keep “Chapter 2” separate from “start proofs unaided” and shared K1. A goal can refer to K1 without a compulsory topic tree. | Change one of two objectives without changing either book or the shared concept. |
| GG-Q03 / D14 | Clear currently addresses working books. Disconnect to withhold, remove content to leave labeled unavailable references, erase an entire subject to destroy its records. Avoid cascading deletion across histories. | Reopen a missing capture, inspect retained notes, confirm erasure separately. |
| GG-Q04 / D15 | A PDF-derived key collides across histories. Use independent IDB records plus archive assets and revision checks instead of a destructive schema conversion. | Stage bad assets, concurrent writes and a divergent import. Recover and repeat the clean import. |
| GG-Q05 / D16 | ConsentService provides a precedent. Discussion and previews have no learning write. Approve selected claims explicitly. Disclose and record intentional attempts, never passive exposure. | Reject, revise, double-submit and switch while pending. Compare persisted records. |
| GG-Q06 / D17 | Index matches are navigation hints. Use stable subject IDs and scoped aliases plus reversible reconciliation, avoiding automatic text deduplication. | Keep unrelated senses of basis. Undo a mistaken association and preserve attempts. |
| GG-Q07 / D18 | Retain scheduleReview UTC thresholds. Separate application, recognition, assisted and independent production. Avoid a shared mastery score. | Correct match after failed proof leaves proof practice due. Hint use stays visible. |
| GG-Q08 / D19 | TutorRuntime already selects providers. Project the immediate passage plus a small number of permitted current observations. Initial ceilings 8k passage characters, six observations, 4k personal text and one generation per explicit question. Cache only independent linguistic analysis by source version and route. | Compare A-E in M10. Change a correction and rerank without reanalysis. Exclude unrelated markers and answers. |

The transfer contract should carry IDs, provenance, authority, correction order, schedule inputs and language distinctions across platforms. Browser storage, rendering and provider sessions stay local. No new hosted service. Validation follows G01–07 with two PDF fixtures, paired articles, skill-specific attempts, archive failures and standalone regression. Repeat on the integrated tree at M26. Live provider verification is separate from deterministic behavior.

## Evidence at review

Fresh baseline npm fixture validation, type, lint, production build and 209 tests passed. Seven targeted Chrome cases and an isolated draft/dismissal probe covered actual authority and attempts. Eighteen focused environment, persistence and bundle tests passed. The broader Chrome sweep started alongside the investigation. No product files changed before the review. See [contract sketch](contracts.md) and the two audit appendices. Optional provider accounts were not exercised.

First-use work can share a change set while verifying dependencies in order. The model and storage contract precede the UI. Subject selection and membership precede source resolution, knowledge, memory and review. Archive validation precedes the controlled tutoring comparison. This avoids exposing half-written stores to a learner. Work outside a milestone's dependency chain can proceed independently.
