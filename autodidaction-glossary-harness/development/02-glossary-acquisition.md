# Phase 2 — GlossaryGarden knowledge acquisition

## Assignment

Implement GG-M11 through GG-M17 in Autodidaction Desktop. A learner can prepare an article, choose what to retain, read with optional help and benefit from those choices in a second article. They can carry their vocabulary bank to another installation without taking the articles with them.

### Entry and scope

Confirm the Phase 1 exit, authorized scope and current revision using AGENTS.md, PROGRESS.md and HANDOFF.md. Locate the verified subject, source, knowledge, consent, retrieval and transfer paths from Phase 1. Reuse those paths for language study. Preserve the two-book regression fixtures.

Read architecture/04-language-knowledge.md. Consult the reviewed GG-Q01 through GG-Q08 decisions where applicable, particularly reconciliation, consent, retrieval budgets and deletion. Record any remaining gap before implementing the dependent behavior. Follow the persistence and provider guidance in architecture/06-persistence-and-portability.md and architecture/05-ai-and-context.md.

| Milestone | Depends on | Goals | Learner-visible result |
| --- | --- | --- | --- |
| GG-M11 | Phase 1 exit | G02, G05 | Inspect related forms, meanings and uses without losing their distinctions |
| GG-M12 | GG-M11 | G03, G05 | Reuse and correct grammar labels across conversations |
| GG-M13 | Phase 1 exit | G01, G04, G07 | Open an article or pasted passage and return to the same sentence |
| GG-M14 | GG-M12, GG-M13 | G04, G05, G07 | Analyze material with visible coverage and recoverable errors |
| GG-M15 | GG-M14 | G04, G05 | Preview useful vocabulary and review opportunities before reading |
| GG-M16 | GG-M15 | G03, G04 | Inspect and save an example while preserving reading position |
| GG-M17 | GG-M15, GG-M16 | G03, G04, G05, G07 | Approve selected changes and transfer the bank independently |

GG-M13 can proceed independently of GG-M11 and GG-M12. Join the two paths at GG-M14. Add validation, persistence, reload and appropriate clean-import checks with each durable change. Keep card generation for GG-M19. GG-D09 excludes spoken cards. Mobile, hosted model infrastructure and deployment remain outside this phase.

## Shared fixtures

Use the following original snippets as deterministic test material. Preserve each sentence as a separately addressable passage. Surrounding context can disambiguate a sentence, so test B2 in isolation as well as in the article. Use synthetic article metadata and a local HTML fixture with navigation and footer text. Exercise the same content through paste and a small PDF where relevant.

| ID | Passage | Purpose |
| --- | --- | --- |
| A1 | Quiero hablar con mi vecina. | Mark hablar familiar at lemma level. |
| A2 | Cuando era niño, jugaba en el parque. | Save an imperfect example and associate an objective about habitual past actions. |
| A3 | Encontré una brújula en el cajón. | Decline brújula. Verify that declining creates no familiarity claim. |
| B1 | De pequeños, hablábamos todos los días. | Familiar lemma, previously unregistered form and relevant grammar. |
| B2 | Hablamos por teléfono. | Ambiguous present or preterite without further context. |
| B3 | Ayer hablamos por teléfono. | Same written verb, context supporting a past interpretation. |
| B4 | Me di cuenta de que faltaba algo. | Expression darse cuenta de with familiar components. |
| B5 | Antes jugaba aquí cada tarde. | Review sentence even when all words are registered. |
| B6 | El desenlace sorprendió al público. | An unassessed vocabulary candidate. |
| B7 | Se sentó en un banco del parque. | Familiar spelling with a new contextual sense. |

Prepare separate fixture states for an empty bank, Article A choices alone and a richer bank with B4’s components and B5’s vocabulary familiar. Leave the expression in B4 unregistered. In the richer fixture, register banco only in its financial sense. Check that B7 can surface the bench sense without erasing the financial one. Give the richer fixture a due grammar target under a controlled clock. Do not attribute those extra records to Article A. Add an unrelated subject with a unique marker to detect unintended disclosure.

For Japanese, include 食べる, たべる, 食べました and 今日 with candidate readings きょう and こんにち. Keep expected representations separate from provider accuracy judgments.

## GG-M11 — Language knowledge records

1. Extend the shared registry with language-scoped lexical identities and linked forms, senses, expressions, written variants and readings. Retain the original text separately from comparison keys. Support language-specific attributes through the reviewed validation boundary.
2. Distinguish a source occurrence, a proposed analysis, a saved knowledge item and a learner statement. Support overlapping spans, alternative readings and unresolved analyses. Keep a single occurrence when several interpretations compete.
3. Provide a minimal inspection and editing path. A learner can register a familiar lemma without a source, inspect linked forms and correct the scope of an association. Preserve existing general concept behavior.
4. Persist only the intended records. Avoid prepopulating conjugation tables or requiring a grammar curriculum before first use.

**Verify.** Round-trip Spanish and Japanese fixtures through storage and clean import. Preserve hablo versus habló, equivalent Unicode representations for lookup, the original surface text and the two distinct occurrences of hablamos. Confirm that a learner statement about hablar leaves productive recall of hablábamos unassessed.

**Handoff.** Identify the registry operations, supported attributes, extension validation and what the UI shows for missing information.

## GG-M12 — Grammar and morphology registry

1. Resolve proposed features against the permitted language registry using identity, aliases, descriptions and context. Reuse existing references where meaning agrees. Keep ambiguity visible and allow a genuinely new feature to be proposed.
2. Separate the grammatical analysis of a particular span from a reusable grammar concept and a learner’s study objective. A textbook lesson can link to the same construction as an article.
3. Support scoped corrections. Changing the interpretation of one occurrence must leave other plausible uses intact. Apply the reviewed reconciliation procedure to broader merges and repairs.
4. Revalidate pending proposals against the current registry at approval. Handle two conversations proposing equivalent features without silently duplicating an approved identity.

**Verify.** In separate conversations, propose pretérito imperfecto de indicativo, imperfect indicative, past tense and imperfect subjunctive. The first two should resolve together when descriptions agree. Preserve the broader third label and the different mood of the fourth. Correct B2 locally, leave B3 intact and verify the result after reload and import.

**Handoff.** Record how the analysis layer receives candidate identifiers, handles unknown tags and resolves corrections after cached analysis is reused.

## GG-M13 — Article ingestion and stable text locations

1. Add article URL and pasted-text entry points that lead into the existing reader and chat. Evaluate Mozilla Readability or the project’s existing extraction utilities against the fixture. Preserve attribution, captured text and available title, author and original address.
2. Treat imported pages as untrusted material. Display extracted reading content without executing page scripts. Use the reviewed retrieval boundary and respect access restrictions. Offer paste when extraction is unavailable or incomplete.
3. Segment paragraphs and sentences while retaining exact source spans. Define offset units and the mapping from normalized display text to the stored capture. Distinguish new captures of a changed URL.
4. Reuse the Phase 1 source resolver for opening a saved sentence, restoring position and reporting missing or changed content.

**Verify.** Exclude navigation and footer text from the clean fixture. Reopen the second of two identical sentences. Exercise combining accents, Japanese text without spaces, unavailable extraction, changed content and paste fallback. Reopen a PDF and verify navigation, selection and existing OCR behavior.

**Handoff.** Document the capture identity, span contract, attribution fields and fallback behavior needed by analysis.

## GG-M14 — Validated linguistic analysis

1. Use the configured tutor AI by default. Implement an optional user-configured NLP adapter in Desktop’s model settings. Both routes must support a common normalized result. Document the optional adapter’s actual request, response and capability contract with a runnable fixture.
2. Bind each segment to a captured source version. Include enough neighboring context for expressions crossing segment boundaries. Track coverage and failed ranges. Resume verified work without rerunning successful segments unnecessarily.
3. Validate returned spans against source text, apply response bounds and retain competing readings. Deduplicate overlapping segment results by location while preserving legitimate nested expressions. Keep missing provider features explicit.
4. Keep personal history outside the extraction request. Cache eligible results under the reviewed source, segmentation, analyzer and schema dependencies. Apply learner corrections when resolving the cached output. Never silently route a failed request to another provider.
5. Show progress, partial coverage and retry options. Preserve access to the source if analysis fails. Analysis alone grants no authority to register vocabulary, record proficiency or schedule review.

**Verify.** Compare a deterministic AI fixture with a lemma-only endpoint. Test invented spans, malformed results, overlap, one failed segment, changed text, an unavailable endpoint and a repeated unchanged request. Inspect serialized payloads and before/after learner records. Confirm the limited endpoint leaves unsupported distinctions unresolved.

**Handoff.** Record provider capabilities, cache dependencies, actual request counts and which live routes remain unverified.

## GG-M15 — Local comparison and pre-reading preview

1. Match validated occurrences to permitted knowledge locally. Keep separate findings for registration, familiarity, form, sense, expression, grammatical feature and due review. Allow several findings on one sentence.
2. Evaluate expressions and sentence-level opportunities before suppressing familiar components. Group repeated suggestions while retaining each source location. Treat unregistered items as unassessed.
3. Prioritize a bounded selection using the current reading goal and relevant evidence. Supply only the necessary candidates and context to the tutor. Allow a narrow request such as “Show only unfamiliar conjugations.”
4. Present a compact preview with reasons, accessible source passages and the option to start reading immediately. Distinguish an empty selection from incomplete analysis. Keep all suggested changes provisional.

**Verify.** Compare all three bank states on identical Article B text. Inspect B1 through B7 individually. Demonstrate that B4 and B5 remain available in the richer fixture. Check outgoing requests for the unrelated marker and bulk bank contents. Repeat with many unrelated entries and record context size under the reviewed budget.

**Handoff.** Document how each reason maps to a source span and eligible evidence. Preserve the fixtures for GG-M25.

## GG-M16 — Personalized reading and sentence collection

1. Offer optional reading annotations and chat explanations tied to the selected sentence. Allow reading with annotations hidden. Preserve position through inspection and return.
2. Explain why a sentence matters using permitted evidence. Distinguish a learner-declared goal from an inferred weakness. Let the learner correct an association or dismiss a suggestion.
3. Save an attributed excerpt with selected links and optional translation or explanation. Reuse the shared excerpt path. Support finding the sentence again through the source and relevant knowledge item.
4. Revalidate scope and source version before display and approval. Respect missing-origin and deletion behavior from Phase 1.

**Verify.** Save B5 alone, return to the same location and restore the excerpt from a clean export. Check that no additional word registrations, cards or reviews appeared. Change the relevant goal or permission and inspect the refreshed explanation. Verify that reading with annotations hidden remains usable.

**Handoff.** Identify the saved example references available to the vocabulary preview and future card generation.

## GG-M17 — Selective approval and independent transfer

1. Implement a reviewable batch with row selection, editing, familiar-at-selected-level registration, study registration, sentence-only saving and decline. Show any supporting records that a selected form needs. Keep decline distinct from a claim of knowledge.
2. Bind approval to reviewed values, versions and scope. Retain unaffected selections when another tab changes a target. Apply the agreed transaction boundary and make retry recover the original result after interrupted acknowledgment.
3. Support browsing and filtering by language, entry, form, source, grammar and review relevance where available. Preserve approved choices after reopening. Apply the reviewed dismissal policy.
4. Export and import the vocabulary bank independently. Include only authorized records and examples, preserve corrections and disclose omitted origins. Test a replay and a conflicting revision with the existing import path.
5. Define the GG-M19 input using selected target references, permitted example references, intended direction when known and relevant versions. Recheck eligibility when consumed. Until generation exists, keep this as a tested contract without a nonfunctional learner-facing button.

**Verify.** Edit one row, mark one familiar, decline one and select a form for study. Simulate a stale preview and a lost acknowledgment. Verify the authorized changes occur once. Restore the bank into an empty profile without either original article. Inspect the package for excluded text, unrelated notes and credentials.

## Phase exit — Demonstrate learning across articles

Use the integrated browser workflow with controlled fixtures. Keep the learner request and Article B text fixed across comparison runs. Preserve the baseline before approval.

| Run | Action | Required evidence |
| --- | --- | --- |
| A | Prepare Article B with an empty bank | No unsupported personal attribution. Record coverage and initial suggestions. |
| B | Complete A1–A3 in Article A, then prepare Article B again | Familiar hablar and unregistered hablábamos coexist. The saved example is traceable. The declined entry created no learning claim. |
| C | Use the richer bank | The expression and an all-familiar-word review sentence remain discoverable. Explain why each matters. |
| D | Correct one occurrence and repeat preparation | Affected advice changes while unrelated occurrences stay intact. Inspect cache reuse and request counts. |
| E | Transfer the bank into a clean profile and open fresh text containing the same construction | Approved knowledge guides the new preview. Omitted articles remain unavailable. The application can inspect stored knowledge without a live model. |

Finish with the Phase 1 two-book and standalone PDF checks. Run applicable type, lint, test, browser and build checks using the verified repository commands. Record deterministic results, actual linguistic accuracy checks and remaining live-provider gaps separately in reports/validation-results.md.

Update PROGRESS.md and HANDOFF.md with the revision, evidence, limitations and GG-M19 selection contract. Record consequential decisions in DECISIONS.md. When the exit criteria are satisfied and scope permits, proceed to GG-M18 in development/03-flashcards-and-practice.md.
