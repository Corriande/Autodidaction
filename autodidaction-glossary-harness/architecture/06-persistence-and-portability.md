# Autodidaction Desktop × GlossaryGarden
## 06 — Persistence and portability

### Purpose and decision status

A learner exports a Spanish vocabulary bank, opens it in a fresh installation and reads a new article. The application should recognize previously registered words, preserve corrections and distinguish recognition from assisted recall. It should be clear which examples traveled with the bank and why some original passages cannot be opened.

Use this as a design test alongside a second case. A learner with years of work in a single textbook should be able to open a valid legacy .autodidaction bundle and resume studying without reorganizing their history.

GG-D10 establishes the recovery and portability guarantees. GG-Q01, GG-Q03 and GG-Q04 leave membership, deletion policy and physical storage open for the GG-M03 review. The alternatives and field groups below guide the investigation. They do not establish a new archive extension, database schema or synchronization protocol.

## 1. Establish the current contract

During GG-M00, inspect the current Desktop revision. Start with the domain validators, local working repository, IndexedDB upgrade path, source identity, import and export code, approval receipts and startup restoration. Trace a saved note, a cropped highlight and an unfinished exercise through each boundary. Record the actual symbols, versions and fixtures.

| Inspect | Questions to answer |
| --- | --- |
| Source identity | What identifies the original PDF, an edition, a study history and an active reader instance? Can the same document have divergent histories? |
| Working writes | Which records and bytes are cloned, serialized or rewritten for one small change? What is committed together? Which operations can race across tabs? |
| Portable bundle | Which versions, paths, size limits, assets and cross-record checks are supported? Which optional fields identify older formats? |
| Restoration | Which state survives reload, a clean import or provider unavailability? What relies on browser state outside the bundle? |
| Removal | What is removed by closing a book, deleting one book or clearing local data? Inspect derived data and active pointers too. |

Use the architecture explorer as a historical lead. Validate its account of book-scoped snapshots against the checkout. Distinguish supported legacy formats from malformed fixtures. Phase 0 uses disposable data, read-only investigation and documentation. Leave production migrations to the implementation phases.

## 2. Assign responsibility for each record family

For every family, identify the authoritative copy, allowed readers and writers, revision boundary, recovery path and behavior when a related source disappears. The following are candidate groupings for the audit.

| Family | Required meaning after restoration | Risk to investigate |
| --- | --- | --- |
| Source and assets | Original identity, captured version, PDF or article content where included, source map, physical anchors and selected media | A changed PDF or article silently receiving the wrong annotations |
| Study state attached to a source | Reading location, study cursor, chat, highlights, problems, attempts and applicable preferences | Combining separate histories just because source bytes match |
| Subject and curriculum | Membership, intended objectives, sequencing and permitted links | Import broadening access to unrelated local history |
| Reusable knowledge | Stable identities, aliases, language-specific details, relationships and approved corrections | Duplicating a shared concept in every source or losing it with one book |
| Observations and evidence | Authorship, origin, interpretation status, activity direction, assistance and original outcome | Treating a derived claim as direct evidence or counting one event twice |
| Cards, review and activities | Material revisions, supported resumable state, targets, controlling reasons and dates | An edited card rewriting the meaning of an earlier answer |
| Operational records | Enough information to recognize completed operations and safely resume eligible work | Replaying imported proposals, restarting external jobs or duplicating accepted changes |
| Derived data | Rebuildable indexes, temporary analysis and rankings | Restoring obsolete claims or exposing excluded source material through caches |

Keep credentials, authentication sessions, provider secrets and machine-specific runtime handles outside portable learning data. Preserve approved corrections independently of disposable analysis. A learner must be able to restore saved content without asking an AI to recreate it.

## 3. Compare storage options on the same workload

Evaluate the three candidates in 02-shared-domain-model.md against the actual code. Include a simpler alternative if the repository already provides one.

| Candidate | Demonstration needed before selection |
| --- | --- |
| Existing book snapshots plus an index | Show where source-independent records live, how shared edits remain authoritative and how a bank survives removal of its contributing article. |
| Source-specific records alongside independent shared records | Show how related records commit together, how stale versions are detected and how exports capture one consistent state. |
| Generalized repository for all source and learning records | Demonstrate a concrete benefit worth the migration surface and preservation work for existing PDF behavior. |

Measure one note approval, a multirow vocabulary approval, one typed answer, a correction shared by two sources and a subject export. Hold the operations constant while increasing unrelated bank size and PDF asset size. Record record counts, bytes read or copied where measurable, elapsed time, peak memory where available and recovery behavior. Label estimates and unmeasured costs explicitly.

Identify whether a small learning update requires copying large immutable assets or loading unrelated books. Use the finding to justify the chosen write boundary. A portable export may assemble multiple independently stored records. The archive layout need not dictate the local write strategy.

## 4. Define the learner’s export choices

Before export, explain which records, source files, excerpts and learning history will travel. Show omitted dependencies and what remains usable without them. The table defines acceptance cases for evaluating a format.

| Export scope | Restore demonstration | Check for accidental inclusion |
| --- | --- | --- |
| Standalone book | Open an existing book with its supported source assets, locations, learning records and interaction history. Explain any references to shared material outside the export. | Other books, unrelated subject observations or an entire vocabulary bank pulled in through one link |
| Subject | Recover the selected curriculum, authorized sources, shared knowledge, observations, practice and review relationships. Reopen included passages and identify unavailable ones. | Other subjects reached through shared concepts, summaries or attachments |
| Vocabulary bank | Use registered items, forms, senses, grammar links and corrections in a new article. Preserve the evidence and examples explicitly included in the transfer. | Full articles, unrelated chat, source images or inferred claims copied from excluded records |

For each candidate format, describe how it identifies the package kind, format version, included record versions, source versions, assets, dependencies and intentional omissions. Make unsupported newer formats fail with a useful explanation before changing local data. Document the compatibility direction explicitly. Reading legacy files in the updated application does not establish that an older application can read new exports.

For every reference leaving the selected scope, choose an explicit treatment. Include an authorized dependency, retain a permitted unavailable-origin marker, omit an optional link, or explain why the selection cannot restore a required relationship. An omitted source may also require withholding its title, URL, quotation or derived summary. Validate the actual serialized output against the learner’s selection.

Capture a consistent revision across related records. If the learner edits a card during export, either recover a coherent snapshot or ask them to retry. Never pair one revision’s attempt with a different revision’s answer key.

## 5. Import and migrate safely

### A. Inspect before changing state

Read the supplied format and validate its supported structure, resource bounds, paths, record types and asset references. Preserve existing protections for PDF identity and page bounds. Check duplicate entries, malformed text spans and references crossing the declared scope. Treat imported chat, tool payloads and interactive specifications as untrusted data. Opening a bundle must never execute commands, authorize writes from an old message or contact a provider.

### B. Translate legacy meaning conservatively

Prepare a candidate state away from the active library. Preserve original identifiers where safe, timestamps, user wording, problem status, review reasons, hidden-answer rules and source provenance. Keep valid book-scoped topics available even if they have no shared concept identity. Do not infer mastery, merge topics by name or assign a subject solely from the book title.

Distinguish the local database upgrade from conversion of an imported file. Test each separately. Keep original fixtures unchanged. Record each supported source version, transformation, default and unresolved reference. Establish what recovery is possible if startup fails halfway through a local upgrade.

### C. Resolve collisions before committing

| Incoming condition | Expected handling |
| --- | --- |
| Identical record and history already present | Recognize the replay. Repeating an import leaves counts and schedules stable. |
| Same source content, different notes or progress | Preserve distinct histories until the learner selects an explicit reconciliation action. |
| Same record identity, divergent revisions | Surface the conflict. Avoid silent replacement based solely on wall-clock time. |
| Similar labels, different identifiers | Retain separate records unless an approved reconciliation establishes equivalence. |
| Identity must change to preserve both copies | Rewrite all affected references consistently, including nested links, evidence and activity targets. Verify the original local records remain intact. |
| Previously removed or restricted content returns through an older export | Disclose the proposed restoration and its scope. Do not silently reinstate permissions or revive rejected interpretations. |

Imported approval receipts may document a historical action. They cannot grant new authority in the receiving environment. Distinguish a duplicate import from a learner deliberately creating a separate study copy.

### D. Publish or recover

Validate the complete proposed result, explain conflicts and obtain the applicable learner choice for replacement. Recheck target revisions at commit time. Use the repository’s proven transaction mechanism or demonstrate a recoverable staging strategy for larger operations. Change active pointers only when their targets are usable. A failed import must leave the previous working state intact.

Exercise failures before any write, during asset staging, at final commit and after successful commit but before the interface acknowledges it. On restart establish which state became durable. Retry using the recorded operation outcome where available. Clear abandoned temporary material without deleting committed assets shared by other records.

## 6. Preserve integrity during ordinary use

Use one deliberately interrupted workflow to evaluate the proposed write model. A learner selects a form, a sentence and an existing grammar link from an article. The generated card remains unchecked.

1. Capture the reviewed rows, relevant source and target versions and allowed scope.
2. Identify any supporting record needed by the selection. Show it before approval. Keep the declined card outside the write set.
3. Simulate another tab editing the grammar link. Revalidate the affected selection and retain unaffected choices for review.
4. Commit the approved changes with enough evidence to distinguish a retry from a second deliberate action.
5. Interrupt the response after commit. Reload and retry. Verify one form, one saved sentence, the intended links and no card.

If partial success is proposed, specify the independent approval units and how the learner sees each outcome. A single approval represented as all-or-nothing must never leave an unexplained partial result. Test quota exhaustion, cancellation and stale replies after a subject switch.

## 7. Separate removal, retention and erasure

For GG-Q03, show the consequence of each operation before recommending a default.

- **Close a source.** Preserve saved study data. Define what happens to in-flight requests and resumable activities.
- **Remove subject membership.** Re-evaluate access to the source, linked notes, summaries and cached suggestions within that subject. Preserve independently authorized uses elsewhere.
- **Remove source content.** Inventory original bytes, extracted text, crops, quotations, copied card content and saved sentences. Identify what the learner may retain, what will become unavailable and what the operation actually deletes.
- **Erase selected learning history.** Trace evidence, derived interpretations, indexes, review reasons and embedded copies. Explain any dependencies that require removal, redaction or recalculation. Prevent a stale cache from restoring erased material.
- **Clear the local library.** Verify all in-scope stores, active pointers and temporary data. Explain that previously exported files remain independent copies.

Use a sentence saved from an article and a crop reused by two cards as examples. Demonstrate what remains after each operation. An unavailable source reference should never open a similar passage by guesswork.

## 8. Verification and Mobile handoff

Create fixtures from supported historical writers or existing verified test assets. Use a disposable populated profile to test non-destructive failure and a separate clean profile to prove independent restoration. Compare semantic outcomes as well as record counts. Record expected changes such as identifier remapping and omitted references.

| Milestone | Required evidence |
| --- | --- |
| GG-M03 | Storage comparison, ownership matrix, legacy compatibility inventory, deletion alternatives and recovery plan. Identify decisions needed before M04. |
| GG-M09 | Legacy standalone import, local upgrade, two-book subject round-trip, duplicate and divergent imports, interrupted writes and failed-import state comparison. |
| GG-M17 | Independent vocabulary transfer with corrections, ambiguous forms, selected examples and excluded source content. Use the imported bank on a new passage. |
| GG-M26 | Repeat with cards, attempts, review schedules, large assets, malformed archives, unavailable providers and concurrent edits. Inspect serialized exclusions and clean restoration. |
| GG-M28 | Publish the supported compatibility matrix, known limits, recovery instructions and shared semantics for a future Mobile port. |

The Mobile handoff should describe identity scope, provenance, supported versions, permissions, correction history, deletion effects, retry behavior and time semantics for review. Identify where hosted ownership, account isolation, file limits and interrupted transfers will require separate decisions. Keep Desktop storage details distinct from the portable contract. Mobile implementation and automatic synchronization remain outside this harness.

Record M03 recommendations in reports/architecture-audit.md and later verification in reports/validation-results.md. Document unresolved risks in reports/release-readiness.md. A successful round-trip in the original browser profile alone cannot establish portability.
