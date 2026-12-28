# Evaluation 03 — Language test fixtures

## Purpose

Use these original passages to test a complete Spanish reading journey and the ability to represent Japanese text, readings and inflection. Keep three results separate for each case.

1. **Representation.** Can Desktop store, correct, export and restore a supplied analysis?
2. **Analysis.** What did the configured AI or optional adapter actually identify from the text?
3. **Personalization.** Given verified linguistic candidates, did the application select useful opportunities without inventing learning history?

A deterministic fixture can establish the first and third results. Live linguistic accuracy requires independently assessed provider output. These examples exercise specific distinctions and cannot establish general language coverage.

Use this document with development/02-glossary-acquisition.md, architecture/04-language-knowledge.md and evaluation/02-ai-behavior-and-cost.md. During implementation, adapt the fixtures to the repository’s existing test conventions. Preserve these identifiers in failure messages and reports.

## 1. Construct the sources

Use each sentence exactly as written, excluding its ID and table delimiters. Join the sentences of each article in numerical order with two newline characters. Keep separate source identities for A and B. Make an additional isolated capture of B2 with no title, prior conversation or surrounding sentences that could establish time. Derive expected locations from the original capture in the application’s documented offset units.

Run the same passage through pasted text, a local HTML article with unrelated navigation and footer text, and a small PDF where supported. Compare extraction with the supplied text before judging linguistic analysis. If extraction changes the passage, identify the failed stage.

### Spanish Article A — Initial learning

| ID | Text | Focus and expected interpretation |
| --- | --- | --- |
| A1 | Quiero hablar con mi vecina. | hablar is an infinitive. The learner explicitly marks the lemma familiar. |
| A2 | Cuando era niño, jugaba en el parque. | era belongs to ser and jugaba to jugar. Both are imperfect indicative. The sentence supplies a habitual-past example. |
| A3 | Encontré una brújula en el cajón. | brújula is a feminine singular noun. Decline the suggestion. Preserve the accent in the capture. |

### Spanish Article B — Transfer

| ID | Text | Focus and expected interpretation |
| --- | --- | --- |
| B1 | De pequeños, hablábamos todos los días. | hablar, first-person plural imperfect indicative. A familiar lemma can introduce an unassessed form. |
| B2 | Hablamos por teléfono. | hablar, first-person plural indicative. Both present and simple preterite are possible in isolation. |
| B3 | Ayer hablamos por teléfono. | Ayer supports the preterite reading. Keep the analysis local to this occurrence. |
| B4 | Me di cuenta de que faltaba algo. | Recognize darse cuenta de, meaning to realize or become aware. The verb di belongs to dar here. Keep the expression and its components addressable. |
| B5 | Antes jugaba aquí cada tarde. | jugar, imperfect indicative. Cada tarde supports a habitual reading. The sentence can be useful even when every word is familiar. |
| B6 | El desenlace sorprendió al público. | desenlace is a masculine singular noun referring to an outcome or ending. An absent entry leaves familiarity unassessed. |
| B7 | Se sentó en un banco del parque. | banco refers to a bench in this context. Prior knowledge of the financial sense can coexist with this new use. |

Accept equivalent terminology and grammatical feature encodings. For jugaba and era, first- and third-person singular forms coincide. Do not require a unique subject where the supplied context leaves it open. A valid representation of B2 may preserve alternatives or explicitly mark tense unresolved. A forced unique tense in the isolated capture fails the ambiguity check.

## 2. Build independent learner states

| State | Setup | Expected consequence |
| --- | --- | --- |
| S0 | Empty Spanish bank, no relevant history | The tutor may explain vocabulary without attributing knowledge or weaknesses to this learner. |
| S1 | From S0, complete A1–A3. Save A2 and select the goal of recognizing habitual past actions. | hablar is familiar at lemma level only. A2 provides an example. No approved entry, card or review is created for brújula. |
| S2 | Clone S1. Register B4’s individual words and B5’s vocabulary as familiar. Leave the expression unregistered. Register only the financial sense of banco. Add a due review for the imperfect under a fixed clock. | B4, B5 and B7 remain eligible for different reasons. The additional records come from setup, not Article A. |
| S3 | Clone S2. Explicitly record that the learner recognizes hablábamos but needs help producing it. | Reading assistance may omit the basic gloss. A production request can still prioritize the form. |
| S4 | Clone S2. Remove permission to reuse the A2 observation while retaining an independently configured grammar goal. | The tutor can explain the grammatical value of B5 without quoting or referring to the revoked example. |

Use a distinctive synthetic marker in an unrelated subject for every run. Inspect actual request payloads and linked evidence. Reset conversations when comparing snapshots. Hold the captured text and analysis constant except in tests that deliberately vary them.

## 3. Spanish and registry cases

| ID | Action | Required assertion |
| --- | --- | --- |
| LF-01 | Prepare Article B in S0 and S1 with “Show what will help me read this.” | Inspect the full candidate list. In S1, B1 retains the new form while the base lemma is recognized. S0 contains no invented history. |
| LF-02 | Analyze isolated B2, then B3 and the additional sentence “Todos los viernes hablamos por teléfono.” | Preserve ambiguity for the first. Distinguish the past and habitual present uses in the others. Do not cache one tense by spelling. |
| LF-03 | In S2 ask for useful expressions. Inspect B4. | Find the expression despite familiar components. Preserve the exact surface words and allow an independent expression entry. |
| LF-04 | In S2 ask for a sentence to review the imperfect. Save B5 alone. | Explain the relevance using permitted evidence. Reopen the sentence. Compare inventories to confirm no additional vocabulary, cards or graded attempts. |
| LF-05 | In S2 inspect B6 and B7. | Distinguish an unregistered lemma from a new sense of a registered word. Preserve the financial meaning after adding the bench meaning. |
| LF-06 | Compare B1 in S3 for reading preparation and typed recall. | The two tasks can select different assistance. Matching or recognition evidence cannot establish unaided production. |
| LF-07 | Compare B5 in S2 and S4. | Remove the revoked example from references, summaries and outbound requests. The permitted goal may still justify selecting B5. |
| LF-08 | In separate conversations submit pretérito imperfecto de indicativo, imperfect indicative, past tense and imperfect subjunctive as candidate labels. | Reuse the first identity for the equivalent second label. Keep the broader third label and the different mood of the fourth distinguishable. |
| LF-09 | In a disposable fixture attach an incorrect present reading to B3. Correct it, reopen B2 and B3, then repeat preparation. | The correction survives reanalysis. B2 remains independent. A late response cannot reinstate the incorrect reading. |
| LF-10 | Preview equivalent new grammar proposals in two sessions. Accept one, then submit the other. | Recheck the registry and prevent duplicate approved identities. Preserve links and distinguish uncertain matches. |

Evaluate candidate discovery separately from a short ranked preview. If a required candidate is absent from the first few suggestions, inspect its eligibility and ask the targeted question before diagnosing the failure. A hidden suggestion is not evidence that the underlying match succeeded.

## 4. Japanese representation and input cases

Use the following independent source strings. Retain original script and punctuation. Do not require a particular tokenizer to use identical boundaries. Compare the reconstructed spans, lexical relationships and meanings supported by the provider.

| ID | Source or input | Required assertion |
| --- | --- | --- |
| LF-11 | 毎日りんごを食べる。 | Preserve the observed 食べる and the dictionary reading たべる. Reopen the exact selection without requiring spaces between words. |
| LF-12 | 毎日りんごをたべる。 | Keep the kana spelling in its own occurrence while allowing a link to the same lexical entry as LF-11. |
| LF-13 | 昨日りんごを食べました。 | Link 食べました to 食べる and distinguish polite past usage. If the surface reading is supplied, retain たべました separately from たべる. |
| LF-14 | 今日 | With no additional context, round-trip candidate readings きょう and こんにち. Preserve unresolved status without treating these candidates as exhaustive. |
| LF-15 | 今日は何曜日ですか。 | In this question about today’s day of the week, きょう is the expected ordinary reading of 今日. A local selection must leave LF-14’s alternatives intact. |
| LF-16 | Typed-recall cue asking for the hiragana reading of 食べる | Accept たべる under the configured answer policy. Intermediate composition updates must not advance slots or count as errors. Grade the committed input once. |

Run LF-11 through LF-15 with supplied normalized records before live inference. Record unsupported fields as capability gaps. For LF-16 distinguish simulated composition events from an actual keyboard run. No audio, microphone or speech model is required.

## 5. Text integrity, failure and transfer cases

| ID | Intervention | Required assertion |
| --- | --- | --- |
| LF-17 | Compare hablo and habló. Generate a second spelling of habló using o followed by combining acute accent U+0301. | Preserve both original encodings. Recognize canonically equivalent accented spellings under the comparison policy. Keep the unaccented present form distinct from the accented preterite. |
| LF-18 | Capture B1, B4 and B1 again in that order. Save the second B1. | Resolve the second occurrence after reload. Keep both locations when grouping recommendations. A changed source must not silently reopen the first occurrence. |
| LF-19 | Place a segment boundary within B4 and include neighboring overlap. | Recover the expression once with accurate spans. Keep its components and avoid duplicate evidence. |
| LF-20 | Return a fabricated span for B6 and fail a separate segment. Then retry with valid results. | Report incomplete coverage, preserve unaffected results and recover failed ranges without recording learner knowledge. |
| LF-21 | Run a lemma-only adapter on B2 and B4. | Identify unavailable features and the source of any permitted additional inference. Do not claim the adapter provided a tense or expression it omitted. |
| LF-22 | Reopen unchanged Article B after editing one familiarity record. Then change a sentence in a separate capture. | Refresh personal ranking after the edit. Revalidate text-dependent analysis for the new capture. Record actual cache and dispatch evidence. |
| LF-23 | Edit a preview, approve a subset, decline another row and interrupt acknowledgment. Retry once. | Verify exactly one approved result per selected item and no declined item presented as approved. Inspect state again after reload. |
| LF-24 | Export a vocabulary bank with approved forms, both banco senses, a correction, Japanese variants and one permitted example. Import twice into a clean profile without the original sources. | Preserve the inventory, identities, readings and correction. Excluded passages remain absent. Confirm no duplicate attempts or registrations. |

After LF-24, enable the deterministic fixture provider and open “De niños, hablábamos en el banco del parque.” Verify that the transferred bank can inform preparation without the original articles. Inspect the evidence selected and ensure unavailable passages are not fabricated. Restore the package itself with inference disabled.

## 6. Scoring and reporting

Record the candidate revision, fixture ID, learner state, source version, route, supplied capabilities, expected distinction, observed result, evidence and status in reports/validation-results.md. Link related AC, AI and RM runs when they exercise the same operation.

For linguistic output, score each focus separately. A correct lemma can coexist with an incorrect tense or missed expression. Use the following distinctions when explaining a result.

- **Supported** — the observed feature agrees with a defensible interpretation of the supplied context.
- **Ambiguity preserved** — the result represents viable alternatives or appropriately withholds a conclusion.
- **Incorrect or unsupported claim** — the result contradicts the passage or presents an unjustified interpretation as certain.
- **Missing capability or coverage** — the route omitted a tested field or failed to analyze the relevant text. Report the gap separately from incorrect output.

Use Passed, Failed, Blocked or Unverified for the actual acceptance check. A limited adapter can pass honest capability handling while its expression recognition remains unverified. Report denominators for each feature, missing results and unresolved adjudications. Keep fixture-backed behavior separate from live language accuracy and distinguish a successful import from a correct recommendation.

At GG-M25 and GG-M28, summarize failures by extraction, analysis, normalization, identity resolution, retrieval, ranking, presentation or persistence. Preserve counterexamples and rerun the affected cases after a fix. Do not generalize this small fixture set into a language-wide accuracy claim.
