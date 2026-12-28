# Desktop verification record

All runs use disposable synthetic material. Local logs and screenshots under artifacts/ are ignored. Reproduce from the versioned tests. No paid provider, personal library, hosted database or Mobile changes.

## GG-M00–03 · baseline a69dd37

npm run check passed fixture generation, type checks, lint, 209 Vitest tests, 43 development Chrome tests, one production browser case and the build. See [architecture review](architecture-audit.md), [turn trace](baseline.md) and [compatibility plan](migration-plan.md).

## GG-M04–10 · f0a7c48 plus Phase 1 changes

- GG-M04/05/09 · tests/subjectStore.test.ts and subjectAnchors.test.ts cover identity, revisions, same-PDF isolation, invalid and conflicting imports, replay, unavailable origins, erase and versioned repeated spans. No silent bulk migration. Existing single-book archives stay independently readable.
- GG-M06–08 · tests/knowledge.test.ts exercises reversible redirects, consent, corrections, review and goal links. Chrome smoke also created a source-free subject, merged and undid two concepts, linked a goal, discarded then approved a note, corrected it, scheduled review, cancelled practice then completed one attempt and verified it after reload.
- GG-M10 · tests/subjectTutor.test.ts restores separate pre/post-correction exports. Captured compatible-provider request body includes the selected marker exactly once in A, excludes it in B, uses only the current correction in C, discards a late response in D and is unchanged with 2,000 unrelated records in E. Synthetic same-digest captures for these controls. Tool use is disabled for these bounded subject requests. No inference-quality claim follows from scripted replies.
- npm test (232 passed), npm run lint, npm run build (tsc and Vite passed with large-chunk warning). npx playwright test e2e/subjects.spec.ts exercises two distinct PDFs using legacy.autodidaction and a generated polynomial example on page six. After reload and export, a separate Chrome profile navigated Book B, saw relevant Book A help and lost that attribution on withholding Book A. The standalone workflow remained on page six. Local loopback tests need a runner with permission to bind sockets.
