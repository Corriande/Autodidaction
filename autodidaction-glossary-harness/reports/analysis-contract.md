# GG-M14 · Source analysis contract

Phase 2 integration against a441542 plus the working language changes. The executable contract is in [analysis.ts](../../src/subjects/analysis.ts), [linguistic.ts](../../src/subjects/linguistic.ts), [NlpSettings.tsx](../../src/subjects/NlpSettings.tsx) and [analysis.test.ts](../../tests/analysis.test.ts).

## Routing and authority

**Prepare → Analyze passage** uses the active tutor. Desktop asks for structured JSON through `requestStructured`, validates the provider envelope and parses only the message. The request contains an extraction instruction, a language code and one excerpt. It has no book or learner identifiers, personal evidence, previous messages, tool authority, attachments or proposed changes. A configured remote tutor can receive the excerpt. Failed calls stay on the selected route. Browser-only offline mock mode uses deterministic local examples and word segmentation.

**Models → Language analysis → Optional NLP endpoint** switches extraction for this tab. The endpoint receives the language and excerpt when the learner requests analysis. The conversation provider stays separate. **Use selected tutor** restores the default. Only HTTPS or HTTP on localhost, 127.0.0.1 and [::1] is supported. URLs with credentials, query strings or fragments are rejected. The browser omits credentials, sends no referrer, refuses redirects and requires CORS for another origin. The optional endpoint must accept POST with `Content-Type: application/json` and reply with the same media type. A cross-origin service must handle the browser's preflight. The timeout is 45 seconds per endpoint request. No settings, keys or cached analysis enter a portable file.

## Wire example and fixture

Run `npm test -- tests/analysis.test.ts -t LF-21`. The test opens an ephemeral loopback server, processes two actual POST requests and shuts it down. The first request is

```json
{"language":"es","text":"Hablamos por teléfono."}
```

A valid lemma-only response is

```json
{"items":[{"start":0,"end":8,"surface":"Hablamos","lemma":"hablar"}]}
```

Offsets are zero-based UTF-16 code units **relative to the exact request excerpt**, with an exclusive end. Surface text must match exactly, including casing, combining marks and punctuation. No surrogate pair can be bisected. Desktop converts accepted offsets to the original capture's coordinates. A record may add `pos`, `sense`, `reading` (dictionary), `surfaceReading` (observed), `expression` (boolean), `grammar` and `alternatives` (arrays of up to 12 strings), and `attributes` (up to 16 string values keyed by `^[a-z][a-zA-Z0-9_-]{0,39}$`). Each string is nonblank and at most 300 units. Missing arrays default to empty. Other fields are rejected. An adapter should emit one item per span with competing readings in `alternatives`. Matching duplicates collapse. Duplicate dictionary readings with identical other fields become alternatives. Conflicting duplicate records, malformed responses and invented locations invalidate their segment.

Each response allows 600 items and 150,000 UTF-8 bytes after JSON serialization, subject to tighter limits of the chosen tutor. The endpoint additionally enforces that byte bound while reading the body. A verified segment means the returned evidence passed validation. A route can omit words or features. The interface reports missing feature groups and coverage separately. A lemma-only response supplies no implied tense, reading, expression or proficiency.

## Coverage and reuse

Each segment owns up to 360 UTF-16 units and includes up to 96 neighboring units on each side, adjusted at surrogate boundaries. The segment containing an occurrence's start owns it. Nested expressions and repeated occurrences at different locations remain distinct. Expressions beyond the overlap can be missed. A run starts at most 12 network requests. Two consecutive service failures pause further dispatch. Retry resumes from verified segments. The source stays readable independently. Input is limited to 1,000,000 units. Results stop after the segment crossing 4 MB of serialized records per source. Large sources may require shorter captures.

The temporary cache holds four source analyses in tab memory. Keys include the caller's subject/source/version/page, SHA-256 of the exact text bytes, canonical language code, route, segmentation and contract revision. Changing the active analyzer, explicitly clearing the cache or reloading drops reuse. Closing the tab discards the cache. Cancellation or an analyzer change discards late responses. No source text is restored from the cache into storage. Prepare rechecks permitted sources and resolves corrections and personal comparisons against current learner records. Returned arrays are independent copies. Editing familiarity or a single occurrence does not invalidate the raw linguistic analysis. Successful segments are reusable within the open tab. Fresh tabs and browser reloads require new analysis.

## Verification

`npm test -- tests/analysis.test.ts tests/subjectTutor.test.ts tests/lexicon.test.ts tests/article.test.ts` passed 34 tests. `npm run typecheck` and scoped ESLint passed. The checks below measure client requests. Provider token use and billing are unknown.

| Cases | Route and evidence | Outcome |
| --- | --- | --- |
| A1–A3, B1–B7, LF-02 | Offline examples. All ten sentence focuses matched, including B2 alternatives and B3 preterite. A habitual cue selected present. | Passed, zero network calls |
| LF-11–LF-15 | Five Japanese fixture strings. Kana spelling, dictionary and surface readings, polite past, both isolated 今日 alternatives and the contextual ordinary reading were preserved. | Passed, zero network calls |
| LF-17–LF-19 | Decomposed and composed accents, a repeated B1, and B4 starting at offset 355 across a segment boundary. One expression and its separate verb remained. | Passed |
| LF-20, AI-11 | Fabricated span and separate service failure in three windows. Retry dispatched two windows and reused the remaining one. | Passed, 3 + 2 requests |
| LF-21, AI-08 | Real loopback lemma-only test. B2 and B4 showed missing grammar and expression fields without secondary inference. | Passed, 2 requests |
| LF-22, AI-09/10 | Deterministic configured tutor response. The initial result was edited locally and the untouched raw result reused. Changed text, capture, language and explicit cache clearing each dispatched again. | Passed, 1 + 0 + 4 calls |
| AI-12/14/15/16 | Quoted instructions stayed in source data. Hidden action fields, invalid URLs, oversize bodies, service failure, cancellation and route changes were exercised. Thirteen windows took two batches. | Passed, 12 + 1 requests for the long fixture |

An isolated Playwright Chrome probe used Vite on 127.0.0.1 port 5194 and a temporary HTTP service on a second loopback port. Create a subject, paste B2, open Models, reject an insecure remote HTTP URL, then enable a CORS-compatible local endpoint. Return the example above first with surface `FabricaX`, then with `Hablamos`. Prepare reported incomplete coverage and kept the article visible. Retry accepted the limited response. Another analysis reused the result. Switching to the offline tutor restored the competing tenses. Both POST bodies exactly matched the example and Chrome reported zero page errors. Passed.

**Unverified** — Live model accuracy, live account or paid API behavior, external NLP services and general language coverage. The offline mock illustrates specific Spanish and Japanese examples. For other text it primarily segments words and uses surface-derived lemma guesses. It does not perform reliable language identification, arbitrary morphology or exhaustive sense disambiguation.
