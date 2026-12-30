# Conversation evidence

## Baseline and contracts under investigation

On `3bbddc2`, `rg -n 'setItem|reply|async|control|selected' src/subjects/Tutor.tsx` identified a transient reply and one opt-out in session storage. `sed -n '135,150p;350,386p' src/domain.ts` showed PDF chat in one ordered list per book. `cat src/tutor/runtime.ts` showed a selected provider with a revocable session and request queue, without thread identity. `cat src/subjects/subjectRequest.ts` showed scoped observations, passage, selection and empty recent chat. Switching subjects currently replaces the first reply. Neither reader exposes an independent unclassified thread or a cutoff branch. Existing PDF and subject routes remain useful for tools, evidence and saved legacy records.

A representative synthetic exercise references one existing attempt. A learner sees a problem, their first step, a hint and a discussion. Two branches through the first step and another through the problem need only four unique messages for nine logical rows. The cutoffs must survive export, restoration and parent-only deletion. Explicit erasure must redact shared content while leaving the independent practice record. No branch copies a pending approval or starts an attempt.

Controlled checks below use fake records and isolated browser profiles. No live provider signal, human usability judgment or physical assistive-technology claim is intended.

### Baseline control

`npm test -- tests/{chat,subjectTutor,answerProtection}.test.ts` passed all 26 checks in 3 files at the initial Desktop revision. This covers the inherited archives, subject retrieval, and hidden-answer filters and does not establish independent threads.

## WI-M10 through WI-M14 · integrated run C2

Desktop `3bbddc2` plus the working conversation files. `shasum -a256 src/workspace/{Chat.tsx,chat*} tests/wiChats.test.ts e2e/wiChats.spec.ts | shasum -a256` produced `eed84eeab29cd6d41d229b5dbf9481b53f71bd2e879eb00b71e609c8076170b0`. Vitest on Node 23.11.0, React Strict Mode with disposable installed Chrome profiles and no external inference.

| Run | Exact commands and observed coverage |
| --- | --- |
| C1 | `npm test -- tests/wiChats.test.ts` passed 5 initial model checks. Adding selector controls brought this to 7, then legacy ingestion and dispatch checks brought it to 9. `node_modules/.bin/playwright test -c artifacts/wi-chat.config.ts` passed 3 checks mounting the component in an isolated temporary Vite host at 5198. Inspected its synthetic draft screenshot. |
| C2 | `npm test -- tests/{wiChats,chat,subjectTutor,answerProtection}.test.ts` passed 35 checks. `node_modules/.bin/eslint src/workspace/{Chat.tsx,chat*.ts} tests/wiChats.test.ts e2e/wiChats.spec.ts` passed. `node_modules/.bin/playwright test e2e/wiChats.spec.ts --reporter=list --output=artifacts/wi-chat-results` on the integrated #chats shell passed 3 cases in 3.9 seconds. Use the committed tests with development Vite to reproduce. |

Initial typecheck exposed a React ref initialization, a widened route string and an unused import. After corrections the check no longer reported chat errors. An early shell trial during integration encountered an unavailable Connections export. The first test passed after Vite reloaded. Reran the entire browser group on the ready shell, as recorded in C2. See the final build report for the complete project typecheck.

- **WI-M10.** Two similarly named unclassified threads retained distinct drafts. Asking about a basis records only a completed question and reply. The draft stays outside portable state. A provider request delayed by the browser fixture was canceled by switching context. Switching chats and reloading retained separate text without the late result. Ingesting the legacy bundle twice produced one linked thread with 12 historical IDs, without executing any historic proposal.
- **WI-M11.** The J04 fixture branched twice at the first step, nested another branch at the question, then branched after a visible hint. References retained their original problem ID. A missing message or cyclic parent fails validation. The keyboard Enter action on Branch here opened a clean composer without a copied draft.
- **WI-M12.** Pin, rename, archive, restore, eligibility, search and Escape from deletion were exercised. The current snapshot comparison rejects an outdated preview. Removing the parent retains shared messages. Explicit erasure redacts them and replies depending on them. These operations never erase separately saved learning records or previously downloaded copies.
- **WI-M13.** Context is assembled from eligible original statements, corrections and selected examples only. Prior model replies remain history and are excluded as learning evidence. An independent attempt retained the problem and excluded the hint, later replies, private profile and unrelated data. Fresh context allowed a deliberately selected sentence and excluded the problem. Withdrawal of that sentence stopped assembly. No images, tools or cross-provider session handles in this operation. Context details shows eligible records and count omitted for length.
- **WI-M14.** Explicit P18 and P19 select up to four extractive references among at most six records with a 4,000-character context limit. No scheduled automatic summarization. The long-thread control added 100 turns. Archived records needed explicit opt-in and an eligible source. Invalid IDs, duplicate origins, corrected statements, family cutoffs and pre-dispatch cancellation were exercised. A correction replaces the effective text and invalidates dependent replies across branches while the author can inspect the original. Summary selections are temporary and never increase attempts.

Five controlled request envelopes crossed the tutor boundary in the final dispatch test across compatible and OpenAI-shaped sessions. Each passed the actual transport schema. The independent coaching request accepted a permitted option, rejected an added answer field, and matched the captured attempt. An unknown summary ID was rejected, and cancellation prevented a sixth dispatch. This is controlled interception before provider transport. Live provider behavior, educational quality and physical keyboard or screen-reader use are unverified. The local thread store uses one browser storage record per active generation, so available quota and concurrent write timing still matter. The compare-before-write guard rejects a changed snapshot. It is not a distributed lock.

