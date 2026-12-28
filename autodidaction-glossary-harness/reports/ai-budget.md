# GG-M25 · AI behavior and inference accounting

**Candidate** 635a694 plus the M25 changes, including indexing in preparation and local answers in Tutor. Desktop, Node 23.11.0, Vite, Vitest and headless Chrome. The [baseline](baseline.md) supported single-book context and had no equivalent bank or article workflow. Compare paired controls within this candidate.

## Reproduction and accounting

- `npm test -- tests/aiBudget.test.ts --disableConsoleIntercept=true` passed six checks. [Meter](../../tests/aiBudget.test.ts) records the complete compatible adapter JSON at the final HTTP dispatch boundary, including instructions, tools and all subsequent messages. Provider replies are deterministic fixtures. Timings start at the operation, include validation and local processing, and stop on the returned result. Fixtures are prepared before measurement. No actual external inference, rendering, network latency or authentication is timed.
- `npx playwright test e2e/play.spec.ts` passed six cases in a disposable Chrome profile on fresh Vite. Local mock calls and provider POSTs were counted independently. The separate AC-01 test in e2e/subjects.spec.ts covers navigation, correction, two clean imports, withholding and a delayed reply after a subject switch.
- The focused suite covered tests/{aiBudget,adapters,analysis,answerProtection,article,extraction,generation,preparation,provider-server,search,searchTransport,subjectTutor,toolTransport,tools,tutorContext,evidence,play}.test.ts. Initial 138 tests passed. The final meter rerun added the local-response case. Type checking and focused lint passed.

The small fixture contains the target records only. Large adds 2,000 unrelated concept, lexical and note triples, extending the M10 and M15 growth controls. One observation per row, in order, with cold-start overhead. No timing threshold was defined. The first article growth probe took 30.30 ms for local lookup. After indexing it took 3.31 ms with identical serialized inputs. This is a regression probe, not a benchmark.

## Paired measurements

Each comma-separated entry is a separate dispatch, in order. Characters are UTF-16 code units. Bytes are UTF-8 JSON body sizes excluding HTTP headers. Local time measures request assembly or lookup, included in elapsed time. A dash means that phase was not timed separately. No images were sent. No retries, tool rounds, background calls or cache hits occurred except where identified.

| Fixture and purpose | Outgoing characters | Outgoing bytes | Response bytes | Local / elapsed ms |
| --- | --- | --- | --- | --- |
| Math, one A observation | 5792 | 5793 | 319 | 2.26 / 12.69 |
| Math, large | 5792 | 5793 | 319 | 1.12 / 1.87 |
| Math, withheld A | 5672 | 5672 | 242 | 0.69 / 1.17 |
| Math, corrected A | 5797 | 5798 | 333 | 0.55 / 0.91 |
| B1–7 cold, extraction then requested ranking | 6887,8547 | 6896,8572 | 6293,138 | 1.70 / 3.69 |
| Warm, one hit, ranking only | 8547 | 8572 | 138 | 0.31 / 0.88 |
| Familiar lemma, one hit, fresh ranking | 8556 | 8578 | 138 | 0.36 / 0.92 |
| Familiar lemma, large, cold | 6887,8556 | 6896,8578 | 6293,138 | 3.31 / 7.48 |
| New capture, large | 6904,8556 | 6913,8578 | 6565,138 | 2.29 / 5.62 |
| Protected standalone tool loop | 19185,19576,19967,20358 | 19187,19578,19969,20360 | 262 each | 0.30 / 4.13 |
| Three windows, malformed middle | 7090,7186,7090 | same | 7242,126,7242 | — / 1.92 |
| Explicit retry, two cache hits | 7186 | 7186 | 8746 | — / 1.08 |
| Four PDF sections | 6114 × 4 | same | 243 × 4 | — / 1.79 |
| Interrupted during second section | 6114 × 2 | same | 243 × 2 | — / 2.01 |
| Resume sections 2–4 | 6114 × 3 | same | 243 × 3 | — / 0.92 |

Total across independent comparisons is 29 simulated HTTP dispatches, 249,157 outgoing characters, 249,311 outgoing bytes and 47,645 fixture response bytes. The cancelled response was constructed but discarded. Zero of 29 bodies contained a prohibited test marker, key, handle or image. Usage coverage is 0/29. Input, output and cached tokens, billing units and prices are unknown. No token or monetary estimate is justified. Cache hits refer to Desktop source reuse. No live provider quality or entitlement claim follows.

## Behavior ledger

All runs below **Passed** for the specified fixture behavior. IDs refer to evaluation/02. Exact assertions and unsupported cases remain in the named tests.

| IDs | Evidence retained and outcome |
| --- | --- |
| AI-01–03 | Both sizes retained the one A setup difficulty exactly once on B page 6. Withholding removed personal attribution. Correction replaced the old interpretation with coefficient help. The original remained inspectable. AC-01 and subjectTutor block late results. Page lookup initially produced generic offline guidance and now returns the current location locally with zero dispatches. |
| AI-04–05 | The initial mock did not distinguish available difficulty evidence. Local inspection now counts one hinted attempt linked to two decks, a concept and an approved review once, then two after a distinct attempt. No answer text or mastery claim. Saved vocabulary alone supplies no attempt. Zero dispatches or inspection writes. |
| AI-06 | answerProtection, evidence and meter cover inline text, prior reveal, selected content, images and protected card sides. The standalone loop preserved the hint restriction and safe page excerpt on every pass. |
| AI-07–10 | preparation covers S0–S4. B1 retained an unregistered form of a familiar lemma, B4 the expression, B5 due grammar and B7 a new sense. The limited endpoint made no tense claim. A separate offline B3 analysis supplied the contextual past reading. Two warm paths reused extraction while fresh comparison changed reasons. New text forced extraction. analysis and subjectTutor cover route or permission changes. |
| AI-11–12 | Of 180 occurrences, 120 survived a malformed middle window. One retry restored all 180. Hostile source instructions remained data. No tool authority or automatic registration. |
| AI-13–14 | preparation, evidence and generation replay approval receipts without repeated effects. Changed revisions fail closed. analysis and adapters cover malformed spans, unavailable endpoints, timeouts, oversized bodies and no rerouting. |
| AI-15–16 | Three page-read rounds produced three validated tool results. Pass four requested another read and was stopped before execution. All four requests counted. Scope switching while pending produced no destination reply or write in AC-01. |
| AI-17 | Chrome measured zero model calls and zero provider POSTs during standard review (372 ms), assisted reverse typing and composition (404 ms), two completed Zen boards (625 ms), and timed matching with simulated expiry and restart (1,108 ms cumulative with Zen). Prefilling an explanation kept the count at zero. Sending it produced one offline call, 437 request characters, 47 ms from prefill checkpoint, with the reviewed card still open. |
| AI-18 | The interrupted run retained section one. Resume repeated only the interrupted dispatch and processed sections three and four. Four distinct approvals survived replay. generation also covers overlapping excerpts, a malformed response, protected page skipping, restoration and stale versions. |

No unsupported personal attribution was observed in the four measured math responses. No unexpected durable mutation was observed in the AC-01 before/after comparison or replay controls. No observed overflow of the 6-observation / 4,000 personal-character limit or the 10-choice / 4,000-character ranking input limit. Full wire bodies include separate instructions and envelopes.

## Route matrix

Fixture checks passed. Live remote accounts, models and service quality remain **Unverified**. The browser and local server paths are separate from the eventual location of inference.

| Configuration | Execution and material | Verification and failure behavior |
| --- | --- | --- |
| Offline mock | Desktop fixture rules, scoped text | Passed deterministic cases. Limited language coverage. |
| PDF text and paste | Browser PDF.js and local segmentation | Passed. Unreadable pages need extraction or a pasted alternative. |
| Article URL | Browser requests one public URL, processes inert HTML | Passed fixtures. Blocked extraction offers paste. |
| ChatGPT | Loopback credential service forwards authorized context to Responses | Synthetic subscription and server checks passed. Expired or changed credentials require reconnecting. |
| OpenAI API | Loopback to Responses, scoped text and enabled images | Streaming and structured transport passed. Incomplete results rejected. |
| Claude API | Loopback to Messages, text and enabled image blocks | Multipart and tool tests passed. Invalid replies rejected. |
| Gemini API | Local Google SDK to configured model, text and enabled images | Mocked SDK transport passed. Errors sanitized. |
| Compatible server | Configured local or remote chat completions, optional key, enabled images and tools | Real loopback fixture and measured mocked dispatches passed. Redirects and timeouts rejected. |
| OCR | Independent compatible endpoint receives document image or crop | Synthetic image and failure checks passed. No tutor credentials shared. |
| Vision | Independent compatible extraction role receives selected pixels | Fixture isolation passed. Unsupported vision fails explicitly. |
| Optional NLP | Direct credentialless browser POST of excerpt and language | Real loopback passed. Failed windows stay incomplete. See [contract](analysis-contract.md). |
| Brave | Local search service forwards authorized public query and count | Mock GET passed. Private queries and invalid results rejected. |
| Native OpenAI search | Supported API model, confirmed public topic, one search | Fixture citations passed. Unsupported models blocked. |
| Native Claude search | Supported API model, confirmed topic, one search | Fixture parsing passed. Invalid execution rejected. |

Native search is unavailable through the subscription, Gemini and compatible routes in this implementation. Before making external quality or cost claims, repeat the fixed synthetic passages with separately authorized accounts, capture provider usage and independently assess the returned interpretations. No credentials or real learner content were used here.
