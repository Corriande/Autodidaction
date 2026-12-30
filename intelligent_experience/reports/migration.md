# Learning history migration and recovery

Candidate `intelligent_experience`, uncommitted on `3bbddc219c89eeea3937600b7216c947836b09ae`. [Run commands, measured results and field map](sources.md). All inputs to this exercise were synthetic. No learner database, provider credentials or paid inference used.

## Restore and reverse

1. Keep the old archive, original PDF or text, and the earlier browser profile. Start Desktop with `npm run dev` and use the loopback URL printed by Vite. Open **Sources → Import learning file**. For server-side browsing, restart with `AUTODIDACTION_LIBRARY_ROOT="/absolute/folder" npm run dev` and use **Server folder → Scan server folder**. Only the service operator can select this root. Browser-based file selection works independently.
2. Review counts, overlapping identities and omissions. Use **Recover original** on each embedded PDF or article to save a separate file. The input stays intact. Cancel to retain the current library. An ambiguous bulk message requires a separate omission decision. Cancel if personal writing is mixed with the passage and retain an edited excerpt before trying again.
3. Choose **Open as separate library**. The import writes to new, inactive stores, checks the starting version again and publishes one generation pointer. The previous stores remain intact. A stale preview or unsupported version requires reopening the input. A quota failure calls for freeing browser storage outside this library before retrying. A retry of a completed import shows that the identical file is active.
4. After reload inspect **Saved study material**, **Chats**, the subject's vocabulary, cards and evidence. Open a saved self-contained activity without reconnecting. Use **Connect files** or **Connect folder** in Sources, or the matching file chooser on the reader route. A renamed file must match by SHA-256. Validate the original page or text coordinates. The folder chooser depends on browser support. Choosing files does not send their content to a model. A later analysis or tutoring request can send selected evidence according to that operation.
5. **Export library** saves portable history. **Save Learning State**, **Export subject**, **Export textbook** and the vocabulary export are narrower source-free transfers. Keep originals separately. An optional private working copy when reconnecting a PDF stays local. **Return to previous library** switches back without merging. If a transfer fails, keep the input, open the earlier profile and retry from Sources. Earlier downloads cannot be erased remotely.

## Versions and boundaries

| Supported input | Result or recovery |
| --- | --- |
| IndexedDB `autodidaction` v1 and `autodidaction-subjects` v1 | Existing installation at the original key, no forced rewrite. Retain IDs, subject revisions and selection. Staged whole restores get independent generation suffixes. The subject fence remains local. |
| `autodidaction` 0.1.0 pre-CF book | Legacy PDF, map and learning records are readable. Separate PDF recovery, detached `autodidaction-history` 0.1.0 output and a reachable historical thread. |
| `autodidaction-subject` 1 | Validate each embedded book and article hash, preserve the input, offer separate recovery in Sources. New scoped archives are version 2 with detached nested books and UTF-16 text offsets. |
| `autodidaction-library` 1 | Strict manifest, typed workspace and chat state, path-to-ID and nested digest checks. Detached books and subjects only. A repeated receipt is idempotent. A different history is isolated. |
| Unknown or inconsistent versions | Reject before activation. Keep the original archive and use its producing version to recover a supported file. |

The scoped **Import subject** action retains its existing collision handling. A divergent revision can be kept as an independent copy. **Open Learning State** offers to download source-free previous history before a conflicting replacement. Prefer the Sources path for a complete isolated restore. Permission grants, pending jobs, generated caches, full source maps, page OCR and session paths are installation state. A selected crop, approved note, deliberate example, attempt, card and scheduled reason are history. A full article assembled from automatic card anchors is represented by versioned offsets. Other complete-source repetitions block export. Active generation checkpoints remain in the earlier local profile. No archive grants a new provider connection.

## Evidence and original inventory

The authentic pre-CF 0.1 fixture at `phase2_harness/harness/fixtures/legacy.autodidaction` entered version control at `0e6c798`. Earlier production commit is unknown. Its provenance is recorded in `phase2_harness/harness/build-log.md`. The working-store and legacy subject cases are reconstructed from synthetic fixtures. No live upgrade of an existing person's library was attempted.

```sh
git log --format='%h %s' --follow -- phase2_harness/harness/fixtures/legacy.autodidaction
node --input-type=module -e "import {readFileSync} from 'node:fs';import{unzipSync,strFromU8} from 'fflate';const z=unzipSync(readFileSync('phase2_harness/harness/fixtures/legacy.autodidaction'));console.log(Object.entries(z).map(([k,v])=>[k,v.length]));console.log(strFromU8(z['manifest.json']).slice(0,390))"
```

The 28,956-byte book had 10 pages, 12 messages, one review, one crop, a 12,273-byte PDF and a 2,601-byte map. The isolated browser's whole-library output measured 26,337 bytes, including one retained 17,883-byte PNG, without the original PDF or map. These two different scopes and their compression levels do not measure a compression ratio. After recovery the renamed PDF rendered the expected text at page 6. [Source screen](disconnected-library.png).

## Historical controls

The mappings below identify which earlier behaviors remain applicable. See the integrated run for the complete current test result. A reconstructed record does not establish compatibility with every historical producer.

| ID | Status and present check |
| --- | --- |
| RM-01 | Carried. `resilience` abort and retry first open, `subjectStore` v1 selection. |
| RM-02 | Adapted. `wiSources` restores CLEAN and OCCUPIED into separate generations. |
| RM-03 | Adapted. `transfer` detached scoped book, independent reconnect, prior embedded version accepted as input only. |
| RM-04 | Adapted. `transfer` two books, corrected historical evidence, fresh restore, both page locators and withheld source. |
| RM-05 | Carried. `preparation` LF24 selected example, omitted body, corrections and fresh vocabulary scope. |
| RM-06 | Carried. `collection` and `cards` restore saved deck, assisted evidence, error count and review reason. |
| RM-07 | Adapted. `subjectStore` imports and exports two rounds, comparing retained IDs and assets. |
| RM-08 | Carried. `subjectStore` rejects future versions on an occupied destination. |
| RM-09 | Carried. `wiSources` duplicate activation and `subjectStore` reimport preserve receipts. No automatic inference. |
| RM-10 | Carried. `subjectStore` same PDF bytes retain independent captures and notes. |
| RM-11 | Carried. `subjectStore` divergent revisions rejected before explicit fork. |
| RM-12 | Carried. `resilience` preserves same-label identities on link and unlink. |
| RM-13 | Carried. `subjectRecovery` second tab grammar change and independent reviewed choices. |
| RM-14 | Carried. `resilience` card edit concurrent with export and `subjectStore` stale revision guard. |
| RM-15 | Carried. `subjectRecovery` source revoked during simulated analysis. |
| RM-16 | Adapted. `resilience` failed initial open preserves v1. `wiSources` denies stale activation, injects failure before publication and tests lost acknowledgment after it. |
| RM-17 | Carried. `subjectStore` and `resilience` subject plus capture transaction abort, retry, lost reply. |
| RM-18 | Carried. `resilience` atomic approval and declined-item exclusion. |
| RM-19 | Adapted. `resilience` generation cancellation, accepted rows and pending ranges stay local. No new portable resume grant. |
| RM-20 | Carried. `resilience` hinted submission idempotence and distinct deliberate replay. |
| RM-21 | Carried. `subjectStore` and `resilience` future versions, references, duplicate IDs, counts, assets and links. |
| RM-22 | Carried. `resilience` removal, erasure, stale fence and independent copies. `cards` one unlink followed by explicit in-subject erasure. |
| RM-23 | Adapted. `scale` controls six operations while varying independent dimensions. Source bytes now excluded. |
| RM-24 | Carried. `continuity`, `collection` and `wiSources` demonstrate restored evidence and disconnected workflows with no live provider. |

## Limits

Detection of arbitrary copied text or credential-like writing is heuristic. Known source fields are excluded structurally. Preserve the earlier input when in doubt. The working stores and previous generations can retain originals by design. Source erasure within one active subject does not reach those independent copies. A hard process kill during staging can leave an inactive store. Simulated failure and restart boundaries do not model every operating-system crash. The UI reports missing local service, unsupported types, edition mismatch and duplicate selections. The HTTP checks ran on macOS loopback. Other filesystems, alternative browsers, remote providers and human usability are unverified.

## Acceptance and language case reconciliation

Source catalog `intelligent_experience/reference/inherited-cases.json`, sections `00-acceptance-scenarios.md` and `03-language-test-fixtures.md`. Controls cover the appropriate existing route or its replacement. File stems with no prefix are Vitest suites under `tests/*.test.ts`. Browser references are under `e2e/*.spec.ts`. Deterministic responses exercise semantics and application state, not teaching quality. Historical milestone numbers and release labels are superseded.

| Case | Disposition | Present evidence |
| --- | --- | --- |
| AC-01 | Adapted | Browser `subjects` links two math books, reads both after separate reconnection, applies a corrected note and checks withholding. |
| AC-02 | Carried | Browser `preparation` and `preparation` compare an empty and populated Spanish bank, selective learning, new forms, repeated source and independent transfer. |
| AC-03 | Adapted | Browser `collection`, `evidence`, `resilience` and `preparation` distinguish correction, matching, hinted recall and deliberate repeat. Automatic card anchors use offsets if the quotations would assemble the whole article. |
| AC-04 | Adapted | Browser `transfer`, `wiSources` and `subjectStore` validate nested histories without original bytes, preserve occupied state on damaged input and verify recovered files separately. |
| AC-05 | Carried | Browser `continuity` exercises a fresh standalone book and local review with the optional analysis endpoint available and unavailable. |
| LF-01 | Carried | `preparation` and `lexicon` compare knowledge levels, preserving form novelty under a known lemma. |
| LF-02 | Carried | `analysis` and `lexicon` preserve ambiguous isolated reading and distinguish temporal cues in context. |
| LF-03 | Carried | `preparation`, `lexicon` and `generation` preserve the B4 inflected expression and its components. |
| LF-04 | Carried | `preparation` saves one imperfect example without a vocabulary side effect. |
| LF-05 | Carried | `lexicon` and `preparation` retain the original bank sense and independently register the bench sense. |
| LF-06 | Carried | `preparation` and `evidence` distinguish familiar reading, recognition and assisted or independent production. |
| LF-07 | Carried | `preparation` tests S2 and S4 exclusions. Browser `subjectRecovery` covers revocation during a late request. |
| LF-08 | Carried | `lexicon` recognizes equivalent grammar labels while preserving distinct meaning or specificity. |
| LF-09 | Carried | `lexicon` and `preparation` correct a single interpretation without resolving a neighboring ambiguity. |
| LF-10 | Carried | `lexicon` and browser `subjectRecovery` revalidate competing proposals against the current registry. |
| LF-11 | Carried | `analysis` and `lexicon` retain the kanji spelling and dictionary reading without space boundaries. |
| LF-12 | Carried | The same normalized fixtures retain the kana occurrence separately, linked to the same lexical entry. |
| LF-13 | Carried | `analysis` and `lexicon` preserve polite past form, surface reading and dictionary reading independently. |
| LF-14 | Carried | `analysis` and `lexicon` retain unresolved alternatives for an isolated word. |
| LF-15 | Carried | The same suites distinguish the ordinary contextual reading without erasing the separate ambiguity. |
| LF-16 | Adapted | Browser `play` dispatches composition start and end, ignores intermediate typing and commits the hiragana answer once. Physical operating-system IME still unverified. |
| LF-17 | Carried | `article`, `analysis`, `lexicon` and `play` preserve UTF-16 spans and canonical equivalence without collapsing accent distinctions. |
| LF-18 | Carried | Browser `article` returns to the second B1 after reload. `preparation` groups repeated passages while retaining both coordinates. |
| LF-19 | Carried | `analysis` merges overlapping phrase ranges exactly once with independent components. |
| LF-20 | Carried | `analysis` rejects an invented span, reports partial coverage and retries failed windows. |
| LF-21 | Carried | `analysis` sends the permitted excerpt to a local lemma-only endpoint without attaching extra inference. |
| LF-22 | Carried | `analysis` and `preparation` separate unchanged analysis reuse, changed material and refreshed personal ranking. |
| LF-23 | Carried | `preparation` and `resilience` distinguish selected and declined rows and recognize a retry after a lost reply. |
| LF-24 | Adapted | `preparation` and browser `preparation` restore a source-free vocabulary projection twice with a chosen example, corrections, Japanese forms and distinct Spanish senses, then recognize transferred knowledge in a fresh passage. |

The focused reconciliation used `node_modules/.bin/vitest run tests/{article,analysis,lexicon,preparation,play,subjectStore,resilience}.test.ts`. All 59 checks passed. [Browser commands and results](sources.md) include the current acceptance run.

## R08–R10 · Final Desktop gate

The [integrated run](release.md) includes direct opening, outlines, authored Source Maps, tools, crop provenance, OCR and image handling, forward reading, lesson resumption, controlled dates, reviewed schedules, warmed analysis, matching and reverse typing. The [keyboard replay](journeys.md) complements the inherited play, practice, review, subjectRecovery, reading, scale and resilience checks.

`node --import tsx intelligent_experience/reports/measure-branches.mjs` varied independent branch and history sizes. The uncompressed chat catalog increased from 2,036 bytes for eight messages to 76,036 with 100 branches, still eight distinct messages across 808 projections. One hundred messages took 21,724 bytes alone and 454,524 bytes with 100 branches, still 100 unique messages across 10,100 projections. Build, validate and JSON round-trip measured 3.25, 3.65, 0.64 and 9.81 ms respectively in one warm-up-sensitive Node run. One workspace chat edit replaces one stored catalog including the shared ID lists. Disk write amplification and browser-specific eviction were not measured. The parent body is stored once. Review origin, attempt and correction tests are separate from this size probe.

