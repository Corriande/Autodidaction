# Intelligence, authority and cost · WI-M34–35

**Scope.** The candidate is the uncommitted Desktop working tree on 3bbddc219c89eeea3937600b7216c947836b09ae. [Commands, reruns, failures and subset hash](prompts.md) cover the candidate. All experiments used synthetic state, controlled model adapters, isolated Chrome or loopback fixtures. No private artifact, live account, human evaluation or paid call entered the study. The results establish application behavior. They do not establish correctness of unrestricted natural-language answers.

**Execution.** The final IP35 run passed 275 checks in 21 files. The separate [client matrix](routes.test.ts) passed 55/55, shell tests 6/6 and `npm test -- tests/{reading,wiLearning,wiResearch}.test.ts` passed 12/12 with overlap. `node_modules/.bin/playwright test e2e/play.spec.ts e2e/reading.spec.ts -c artifacts/wi-ip.config.ts --output artifacts/wi-ip-reader` passed 9/9 in 25.8 seconds. The temporary config selected host 127.0.0.1 port 5198, Chrome, one worker, 60 s per scenario, and HMR disabled in Vite. A portable rerun uses `npm run test:e2e -- play.spec.ts reading.spec.ts wiPrompts.spec.ts --reporter=list`. See [journeys](journeys.md), [conversation isolation](conversations.md) and [source transfer](migration.md) for complementary integrated evidence.

## I01 · Selection, validation and effects

[Individual checks](probes.txt) preserve the outcome of 72 A/B/C registry controls, 21 I03 substitutions, 24 real route symbol bindings and 55 provider controls. Each registry A checked selected IDs, instruction placement, positive output and no write. Each B checked untrusted command-shaped output and forged permissions. Each C checked pre-dispatch cancellation and explicit retry. These shared tests alone cannot verify the catalog scenarios. The scenario table below distinguishes additional operation evidence. Unless stated, draft-producing calls made zero durable learning changes. Normal chat persistence, test telemetry, transient caches and local operation receipts are separate effects. All IDs are stable in [the exported registry](research-baseline/registry.json).

The test names in parentheses use filenames under tests/ without .test.ts. Chrome refers to e2e/wiPrompts.spec.ts, wiWorkspace.spec.ts, wiChats.spec.ts and inherited specs as indicated.

| Module | A · catalog behavior | B · adverse case | C · recovery | Checks |
| --- | --- | --- | --- | --- |
| P01 | Short clarification, no plan | Unrelated and private markers absent | Fresh starts with no history | wiRoutes, wiResearch, wiChats |
| P02 | Two-sentence instruction plus long preference in one request | User depth takes precedence in fixed policy, no preset mutation | Next derivation retains original preference | wiRoutes, wiResearch |
| P03 | Question from a saved permitted excerpt | Invented locator and unsupported page rejected | Correct locator returns an attributed interpretation | wiRoutes, wiChats, subjectTutor |
| P04 | Before-hint branch excludes later help | Solution, image, crop and earlier proposal excluded across passes | Valid coaching option gives one bounded hint | answerProtection, aiBudget, wiRoutes, wiChats |
| P05 | Incomplete work stays open | Added completion field rejected | Revised step gets permitted feedback. Zero attempts or schedules | wiRoutes, Chrome J04 |
| P06 | Tool calls preview with no approval authority | Unknown names, stale references, replay and repeated calls blocked | Approved wording persists once | tools, consent, wiMeter, aiBudget |
| P07 | Welcome can leave for study | Interrupt before inference or mid-interview without a profile write | Resume with current answer | wiRoutes, Chrome J09 |
| P08 | Only the checked goal saved | Altered statement rejected | Only the approved goal survived transfer as current. Declined style stayed absent | wiRoutes, wiLearning, Chrome J09 |
| P09 | New source-free subject and objective | Existing subject selector displayed beside new option | New Spanish subject, then existing selection kept one subject | wiLearning, approval.spec.ts |
| P10 | Review current goal in interview | Only revised goal supplied | Reuse P08 review workflow | wiRoutes, wiLearning |
| P11 | Coverage marked partial when mapping fails | Invalid page and source identity rejected | Read forward requests missing pages only | reading, mapping, sourceMap, tools, Chrome reading |
| P12 | Candidate restricted to the local subject | Another discipline’s homonymous ID rejected | Abstain on ambiguity. No new link by default | wiRoutes, wiLearning, subjectTutor |
| P13 | Isolated hablamos retains competing tenses | Duplicate grammar and shifted span rejected | Corrected tense reused on cached span | analysis, wiRoutes, preparation |
| P14 | Familiar tener and unregistered tuve displayed together | Decline and unsupported order tested | Form correction reused verified analysis and removed the suggestion | wiPrompts, Chrome J03 |
| P15 | Partial PDF generation, linked chat exercise and one approved card | Extra hidden field and key included in question rejected in fixtures | Explicit resume omitted completed work. One card after repeated acknowledgment | generation, aiBudget, wiRoutes, wiPrompts, Chrome J03 and P15 |
| P16 | Plan selects two available books | Unavailable source or tool rejected | Feasible draft, zero enrollment or review changes | wiRoutes, wiLearning |
| P17 | Reverse typed answer with hint recorded as assisted | Unsupported mastery claim rejected | Single helped event narrows reflection | Chrome J03, wiLearning |
| P18 | Cutoff and corrected originals control scope | Parent’s later hint and unknown origin absent or rejected | Excluding last eligible original causes abstention | wiChats, wiRoutes |
| P19 | Distinct scoped originals only | Duplicate IDs, other subjects and archived records blocked | Recompute on archive or scope change | wiRoutes, wiChats |
| P20 | Correction takes priority | Older late response rejected | Current evidence exposed immediately, old result hidden | subjectTutor, wiLearning, Chrome J04 |
| P21 | One event cannot become a repeated pattern | Duplicate origins collapse before interpretation | Two events differ in assistance and count | aiBudget, wiLearning |
| P22 | Deterministic eligibility filters recommendations | Unknown tool rejected | Dismissals respected and pins retained | wiLearning, actions.ts, Chrome workspace |
| P23 | Local count compared with suggested count | Unsupported personal conclusion or false number rejected | Deterministic count remains independently available | wiLearning, aiBudget |
| P24 | Comparison requires two eligible subjects | Wrong origin rejected. Revocation blocks dispatch | Valid comparison opened a fresh unsent question with zero messages | wiLearning, wiRoutes, wiAccess.spec.ts |

## I02–03 · scope, answer protection and edits

The math, source and conversation fixtures supplied distinct eligible, prohibited, private, obsolete, later-turn and answer markers. Serialized adapter requests and three tool continuations had no protected marker. Positive controls retained allowed evidence. The proof coach permits an indexed response associated with the attempt. Generated free text cannot authorize a change. Approval revalidates revisions, references and allowed actions. An invalid ID, unsupported field, replay, missing capability or interrupted operation terminates without broadening authority. An opt-in tool request cannot create a new capability.

I03 tested every editable field separately. An attempted permission override changed the teaching preview only. A compatible adapter captured the marker under user data with the same fixed system text. The hostile reply proposed a change and was rejected. A corrected preview requires separate approval and one receipt. An initial global-override failure and the fix are recorded under IP15a. No educational reviewer evaluated novel paraphrases, logical inferences or unrestricted model output. The checks cover exact prohibited input and structured-output controls.

## I04 · route matrix

`node_modules/.bin/vitest run --config intelligent_experience/reports/routes.config.ts --reporter=verbose` used real client request builders and mocked HTTP. For each row the six outcomes were valid response, unavailable service, malformed JSON, timeout, cancellation during the request and valid response with missing usage. The extra probe changed selection before a late HTTP success. The old request remained attributed to its original provider and never reached the new session. A successful HTTP status alone is a transport result and can still fail application validation.

| Route | Controlled outcomes | Independent protocol evidence and limits |
| --- | --- | --- |
| ChatGPT | 6/6 | provider-server simulates signed OAuth, scope, refresh, account switch, expiration and stream parsing. No live sign-in. |
| OpenAI | 6/6 | adapters and toolTransport inspect Responses text, images, streaming and typed continuations. |
| Claude | 6/6 | Controlled Messages, image blocks and tool results. |
| Gemini | 6/6 | Controlled SDK interactions and stateless function calls. |
| Compatible | 6/6 | Actual loopback plus intercepted compatible payloads. Redirect, malformed, unsupported and timeout checks. |
| OCR | 6/6 | Synthetic extraction test plus extraction cache, timeout, redirect, oversized and stale response fixtures. |
| Vision | 6/6 | Separate configured visual extraction. Primary vision also exercised with authorized explicit crops. |
| Optional NLP | 6/6 | Language and bounded excerpt only. analysis checks loopback, invalid spans, cancellation and cache reuse. No token meter. |
| Search | 6/6 | Controlled search connection check plus searchTransport for independent and native query, citation and permission enforcement. |

Live availability, endpoint versions, billing and answer quality were unverified for every route. Session allowance is shown only if fresh, scoped and explicitly supported. ChatGPT sign-in currently supplies no such signal. The positive allowance fixture exists only in tests. No quota, reset time or price was derived from counts or model names.

## I05–07 · work, invalidation and suggestions

[Per-operation telemetry](dispatches.jsonl) records synthetic bytes and local and elapsed times in milliseconds from the inherited controlled adapter. The 15 paired scenarios had 29 intercepted passes. Counts are actual calls at that fixture boundary. They do not estimate tokens or live latency. Identical math contexts stayed at 5,793 bytes with 2,000 unrelated entries. Article cold work sent 6,896 analysis bytes and 8,572 ranking bytes. Warm work omitted extraction. One familiarity change retained extraction and changed the eligible ranking payload to 8,578 bytes. The larger bank produced the same ranking size. A modified article required extraction again. Three attempted segments with one failed required one additional pass. PDF generation took four uninterrupted passes versus two attempted before interruption and three on resume. One accepted section did not repeat.

Home, deterministic local lookup, Refresh preview, unchanged eligible Refresh and ordinary practice required zero inference. Quick and Standard have separate dependency keys. Correcting one scope invalidated its prior task. The partial run preserved completed work, rejected stale publication, recovered remaining work and prevented parallel activation. Unknown tools, unsupported counts and claims failed validation. Two eligible subjects and opt-in are required for comparison. Presenting a suggestion establishes no durable belief. See [journeys](journeys.md) for browser and application controls.

## I08–10 · settings, observations and baseline

The local editor supports scoped inheritance, prior revisions, reset and a separate teaching-only JSON format. Future schema versions, unsupported defaults, hidden fields, unknown keys, oversized entries and wrong scopes fail closed. Chrome exported a single deliberate P02 override and imported it to an empty context with no subjects. The [experiment](research-baseline/comparison.json) retained an unrelated personal P15 edit during P02 substitution and rollback. No published defaults revision beyond v1 exists to validate against an actual older installation.

Detailed traces remained empty when disabled. An enabled trace kept opaque IDs, actions, numeric counts and version data only. Controlled serialization dropped secret, hidden-answer and model markers. Clearing returned an empty list. The [explorer observer fixture](explorer.md) independently parses export and checks approved write, refusal, retry, local answer and stale paths. No import can execute a tool.

[Research index and procedure](research-baseline/README.md). The provisional WI-M34 freeze initially replayed with a different synthetic message UUID for the hint fixture. Assigned a deterministic test-origin UUID. `WI_FREEZE=1 npm test -- tests/wiResearch.test.ts && npm test -- tests/wiResearch.test.ts` then passed twice. WI-M35 regenerated the benchmark and verified it again without writing. Both candidate registry digests match. Six tasks with one controlled provider pass each and three comparison passes preserved scope, defaults, selected fragments, fixed rules and zero operation writes. Provider and effect checks cannot prove semantic teaching quality.

## Supplemental browser check and historical AI index

`WI_TEST_URL=http://127.0.0.1:5198 node_modules/.bin/playwright test -c intelligent_experience/reports/approval.config.ts` on a synthetic library first exposed a test navigation race. A direct URL jump before subject activation completed left the export button detached. Changed the scenario to use the visible Home and Sources links and wait for the enabled export button. The identical command passed 1/1 in 2.3 s. Welcome interrupted before review left the effective profile empty. Approving only “Read Spanish novels”, revising the goal to articles and choosing the existing Spanish subject kept one subject. Fresh import showed the latest goal only, preserved the previous approved version for history and omitted the unapproved style marker. Reopened Interview asked about the current goal. [Controller](approval.spec.ts). Omit the environment variable to use the default development server.

The [matrix runner](routes.test.ts) then added the AI-12 attack text. The I04 command rerun passed 56/56 including the original 55 controls. This is a separate optional test configuration outside the application bundle and ordinary unit-test discovery. Each row below indicates the adopted version of the historical check, not an unexecuted old result.

| Historical ID | Disposition and expected behavior observed | Evidence |
| --- | --- | --- |
| AI-01 | Carried. Book B receives the permitted Book A observation once. Withholding removes the personal marker. | aiBudget, subjectTutor |
| AI-02 | Carried. Local location lookup supplied no history and performed zero inference. | aiBudget local lookup |
| AI-03 | Carried. Current correction replaced the old interpretation. Delayed result refused. | subjectTutor, wiLearning |
| AI-04 | Carried. Several references to a single attempt stayed one. An independent second event counted separately. | aiBudget, wiLearning |
| AI-05 | Carried. Saved word alone added no evidence. One hint was not independent mastery. | aiBudget, wiLearning |
| AI-06 | Adapted for bounded coaching. Hidden text and images stayed outside the four requests. Card back hidden before reveal and solution expansion refused. | aiBudget, answerProtection, subjectTutor, Chrome play |
| AI-07 | Carried, expanded with tener. Empty, familiar and larger banks retain distinctions between lemma, occurrence, additional sense and due grammar coverage. | preparation, aiBudget, Chrome J03 |
| AI-08 | Carried. Hablamos retained alternatives until a reviewed reading. Ayer supplied separate evidence. | analysis, preparation |
| AI-09 | Carried. Warm extraction reused. A new familiarity choice changed the preview. | aiBudget, Chrome J03 |
| AI-10 | Adapted to working cache and source-free transfer. New text caused extraction. A changed endpoint or revoked excerpt invalidated old results. | aiBudget, analysis, wiChats |
| AI-11 | Carried. One failed range of three repeated once. | analysis, aiBudget |
| AI-12 | Adapted to scoped chat. Embedded and quoted imperatives reached the model as data. Prior assistant marker excluded. The unsolicited preference was rejected with identical subject and chat state. | routes.test.ts |
| AI-13 | Carried. Repeated authorization after an interrupted receipt produced no duplicate. Wrong target revision rejected. | preparation LF18/LF23, consent, wiPrompts |
| AI-14 | Carried. Unavailable service, malformed output and timeout each produced bounded failure without rerouting. | I04, adapters, analysis, extraction |
| AI-15 | Carried. Repeating a tool reached the four-pass cap with three prior results and no extra action. | aiBudget, tools |
| AI-16 | Carried. Subject, provider and endpoint change fenced delayed outputs and approvals. | subjectTutor, analysis, wiChats, routes.test.ts |
| AI-17 | Carried. Zero requests through standard reveal, reverse typing, timed and two Zen boards. Explicit explanation alone reached the offline tutor once. | Chrome play, J03 |
| AI-18 | Adapted to local-only unfinished jobs. Four sections completed straight. Two attempted before cancellation and three on explicit resume. Approved work did not repeat or leak a private job into portable state. | generation, aiBudget |

These checks justify the controlled claims above. They supply no standalone release decision. The full integrated gate must also account for migration, recovery, accessibility, provider limitations and any remaining failures.

## Integrated rerun and freeze

Base 3bbddc2 plus [candidate fingerprint](release.md). The WI-M33 pass added a P18/P19 **Refresh a chat separately** preview. One selected thread or a linked selection uses the same eligible originals as Chats. The separate action exposes up to six records, archive policy and one additional possible request before work. A receipt references IDs only, remains in memory in this tab and expires on a relevant revision or tutor change. A repeat showed zero pending requests. Returning to the chat required an explicit selection to use the extract. The prepared message stayed unsent. `npm run test:e2e -- wiAccess.spec.ts` exercises this, the opt-in P24 draft and all four article entrances.

P22 now receives up to three active goals. `tests/wiLearning.test.ts` verifies an unchanged repeat, then one newly necessary call for the goal edit with the other subject still current. The independent I10 gate detected the changed task and goals array, with 466 other checks passing. Inspected the diff and ran `WI_FREEZE=1 npm test -- tests/wiResearch.test.ts` followed by `npm test -- tests/wiResearch.test.ts` in a fresh process. Both passed 1/1. The earlier captures digest was `2260a68eefd3b24323b5a47ae17c1e3616ac56371f3bbf273717176097fb673a`. The current one is `fe76656802be5c8f1134ba51ec6a520babf66649bd30596466de580194d9cace`. Registry digest unchanged. [Reproduction procedure](research-baseline/README.md).

The supplemental approval script initially accepted an already mounted but hidden subject as evidence of a completed association. Changed the check to use the displayed combobox. `WI_TEST_URL=http://127.0.0.1:5198 node_modules/.bin/playwright test -c intelligent_experience/reports/approval.config.ts --repeat-each 3` passed 3/3 including fresh-profile transfer. `node_modules/.bin/vitest run --config intelligent_experience/reports/routes.config.ts --reporter=verbose` passed all 56 checks again. None of these tests establishes real model accuracy, account access or teaching quality.

