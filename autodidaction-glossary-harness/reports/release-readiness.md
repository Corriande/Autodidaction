# Desktop release assessment

## Recommendation

**Ready for a controlled local Desktop pilot with backups. Hold broad provider and cross-platform claims.** The tested scope is the local application in Chrome, offline practice and study, the synthetic tutor, and the documented provider and failure fixtures. Keep a known-good original book and subject export before relying on a new library. This assessment does not authorize publication, deployment, a branch push or a Mobile rollout.

The implementation candidate is `bccbc51` on `global_topics_glossary_flashcard_features`. The recoverable pre-feature branch is `repo_graph0` at `a603391`. The historical Desktop revision is `0e6c798`. Explorer and reporting commits follow the Desktop snapshot. The legacy schema and standalone store remain in place. No package, lockfile, Mobile, production database, hosted service or historical harness changes are needed.

## What the candidate supports

- A learner can stay with one book, take an independent capture into a subject or review without an open source. Cross-book observations require an approved, traceable relationship. The learner can inspect and correct the evidence or withdraw access.
- Article preparation supports paste, browser-permitted URL extraction and text-bearing PDF pages. Subject-local comparison distinguishes familiar lemmas, inflections, grammar, senses and phrases. A preview is provisional. A selected sentence need not create words or scheduled work.
- Learners can author cards or review generated proposals. Subject attempts preserve revisions, directions and assistance. Matching, standard and typed interaction are local. Accepting a schedule is a separate choice. An exercise can continue after a mixed session draft has been saved.
- A standalone learning file, an entire subject or a vocabulary-only subject can be restored without a configured model. Divergent subject histories remain separate. The standalone conflict prompt starts a backup download before replacement.
- The previous interactive architecture guide now describes the new routes. See the [guide](../../interactive_repo_graph/README.md) and [learner instructions](desktop-guide.md). The older PDF in output/pdf remains an earlier static snapshot.

## Release gates

A clean `npm ci` and build passed on standalone Node 24.11.1. On the existing Node 23.11.0 environment, `npm run check` passed fixture validation, 306 Vitest tests across 44 files, type checking, lint, production build, all 65 development Chrome cases (4.6 minutes) and one production smoke test.

See [the acceptance index](validation-results.md), [AI and performance measurements](ai-budget.md), [migration and recovery matrix](resilience.md) and [analysis adapter contract](analysis-contract.md). In addition to the complete check command, the built bundle was tested with a clean formula-card restoration and a combined language and mathematics deck. No physical device, accounting or inference-quality guarantee can be inferred from those tests.

## Remaining limits and mitigation

| Boundary | Learner impact and present mitigation | Next verification |
| --- | --- | --- |
| Remote AI, paid services and authentication | ChatGPT, OpenAI API, Claude, Gemini, search and extraction checks use fixtures or intercepted transport. Compatible and NLP paths include real loopback protocol checks. No billable call, quota lookup or live language accuracy review. Inspect suggestions before approval. | Use an authorized test account for each intended route. Check redaction, provider-reported usage, failure behavior and the original language fixtures with a qualified reviewer. |
| Linguistic coverage | Offline examples illustrate the behavior. General text splitting lacks dependable morphology. Limited adapters may omit context. The grammar registry reconciles explicit equivalents and aliases, leaving uncertain cases for review. | Score live services separately for Spanish mood, ambiguous readings and expression recall, and Japanese surface and dictionary readings. |
| Extraction and grounding | URL preview depends on CORS and page structure. Scans may lack usable text. Generated wording can be wrong even when its supporting quote exists. Use pasted text, standalone extraction or a manually authored pair. | Compare real scans and varied lawful web fixtures. Review sampled pairs against their original pages. |
| Storage and failure recovery | Browser storage is origin-specific. Limits of 32 MiB of metadata, 256 MiB per subject archive and 10,000 ZIP entries bound portable writes. Embedded images and immutable attempt snapshots can consume that budget. Keep exports private and back up early. | Test authentic older profiles with permission, storage pressure and a larger mixed-media history on representative machines. Injected aborts do not reproduce every power failure. |
| Device behavior | Chrome desktop and resized layouts were exercised. Browser composition tests simulate input events. Other browsers, physical Japanese input methods and assistive technology have no equivalent evidence. | Validate native IME, keyboard-only and screen-reader paths on intended platforms and repeat the transfer suite. |
| Performance | Large Vite chunks remain. A subject edit validates and rewrites its metadata. Captured PDFs are separate immutable assets. | Profile slower hardware and image-heavy libraries. Retain bounded retrieval and measure before splitting persistence or application modules. |

## Recovery and ownership

If an import fails, keep the working library, reopen the original file and inspect the error before trying again. Recover a conflicting revision as an independent copy. A failed generation request never authorizes a provider switch. Review completed work and resume explicitly. A source removal retains independent learner records and can leave quotations in the subject. Use the confirmed practice or subject erasure controls for a wider deletion. Exported copies remain separate and readable. To return to the standalone baseline, preserve exports and check out `repo_graph0` in a separate working directory. The older application can read standalone books and cannot open new subject packages.

See [the Mobile handoff](mobile-transfer.md) for the recommended first interoperability tests. No live Mobile compatibility is claimed.
