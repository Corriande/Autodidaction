# Autodidaction Desktop × GlossaryGarden
## 04 — Language knowledge

### Purpose and status

A learner preparing to read a Spanish article asks, “Which words and uses are worth learning before I start?” An effective answer may include a familiar verb, an expression composed of familiar words and one sentence worth revisiting for its grammar. It may omit dozens of unregistered names. The learner should be able to inspect the reasons, correct a suggestion and start reading.

This specification applies the shared domain model to GG-M11 through GG-M17. It also defines the information needed by GG-M19 and GG-M23. Use it during GG-M02 to test whether the proposed architecture supports these experiences. Phase 0 remains investigative. Example identifiers, field groups and algorithms are design candidates. Preserve the open decisions in DECISIONS.md, particularly GG-Q05 through GG-Q08.

## 1. Keep three kinds of information distinguishable

| Layer | Example | When it changes |
| --- | --- | --- |
| Source analysis | Article B contains hablábamos at a specific location. The analyzer proposes hablar and first-person plural imperfect indicative. | The captured text, segmentation, analyzer or interpretation changes. |
| Reusable linguistic knowledge | A Spanish verb entry for hablar has a linked form and examples of the imperfect. | The learner accepts, edits or reconciles a reusable entry under the applicable policy. |
| Learner evidence | The learner reports recognizing the form and later needs a hint to produce it. | A statement, authorized attempt, correction or review event supplies evidence. |

An analysis can cover a whole book even when the learner saves three items. A learner can register familiar words before importing a source. A saved example can remain useful without a card or scheduled review.

Reuse the general knowledge identities, source references, observation history and review mechanisms described in 02-shared-domain-model.md. Language-specific tools supply the linguistic distinctions needed to interpret a passage. Preserve the option to link a grammar textbook lesson to the same construction encountered in an article.

## 2. What can recur across sources?

| Unit | Information to retain when relevant | Distinction to preserve |
| --- | --- | --- |
| Lexical entry | Language, lemma, part of speech where useful, aliases and stable identity | Identical spellings can refer to different entries. A translation can change without changing identity. |
| Written form or reading | Original spelling, script, reading and applicable variants | One spelling may have several readings. One reading may correspond to unrelated words. |
| Inflected form | Observed text, candidate lexical entry and feature combination | One form can admit multiple analyses. The same features can occur across many lemmas. |
| Sense | Contextual meaning, explanation, optional translation and supporting examples | Familiarity with one sense supplies limited evidence about another. |
| Expression | Reusable phrase or pattern and the parts that realize it in context | Expressions may overlap individual words and include variable or separated parts. |
| Grammar feature or construction | Language-scoped identity, description, aliases and relevant examples | A grammatical description of a token and a study objective involving that feature serve different purposes. |
| Occurrence | Source version, exact span or spans, surrounding sentence and candidate links | Repetition creates distinct occurrences. Competing interpretations of one occurrence share its provenance. |
| Saved sentence | Learner-selected excerpt, attribution, optional explanation, translation and links | Saving the sentence alone records no judgment about every word in it. |

Use stable references where the learner must be able to find, correct or practice something independently. For a single encounter, a feature bundle attached to the occurrence may suffice. A learner who wants to practice one form repeatedly needs an addressable target for that form. Compare these alternatives before creating a permanent record for every analyzed token.

### Preserve the difference between a spelling and its use

Consider three occurrences of hablamos.

| Source sentence | Candidate interpretation | Appropriate behavior |
| --- | --- | --- |
| Todos los viernes hablamos por teléfono. | Present habitual reading | Consider the present use in this sentence. |
| Ayer hablamos por teléfono. | Preterite reading | Look for evidence about the past use even if the learner already recognizes the spelling. |
| Hablamos por teléfono. | Context insufficient in isolation | Retain plausible readings. Ask for clarification only if the distinction affects the proposed action. |

If the learner corrects the third example after reading the next paragraph, scope the correction to that occurrence. Preserve both possible readings in the broader lexical representation. A spelling-only cache must never propagate that local decision across the corpus.

## 3. Grow a consistent grammar registry through use

The registry answers “Have we already given this grammatical distinction an identity?” The curriculum answers “Does the learner want to work on it?” A registry entry can exist without a lesson, scheduled review or claim of weakness.

Use the following reconciliation procedure as a candidate for GG-Q06.

1. Establish the language of the passage or relevant span. Preserve uncertainty for ambiguous or mixed-language material.
2. Retrieve a bounded selection of existing identifiers, canonical labels, aliases, descriptions and examples. Prefer an existing identifier when the intended meaning agrees.
3. Interpret the label in context. Check grammatical category, scope and any distinguishing features before equating names. Preserve the original source label for attribution.
4. Handle a clear match by referencing the existing identity. For a related but broader term, preserve the relationship without merging. For an unclear label, keep an unresolved candidate. For a genuinely useful new distinction, prepare a proposed addition.
5. Apply the approved write policy. Validate returned identifiers against the permitted registry. Recheck the registry at commit time so two conversations proposing the same feature do not silently create duplicate approved identities.
6. Preserve corrections across reload, reanalysis and import. Distinguish changing a display label, redirecting one occurrence and merging two records. Revisit dependent recommendations after a correction.

### Consistency test across conversations

In one conversation the tutor encounters the Spanish label pretérito imperfecto de indicativo. In a second it uses imperfect indicative. Resolve both to the same Spanish identity when the descriptions agree. In a third, the label past tense is too broad to establish that identity. In a fourth, imperfect subjunctive must remain distinguishable despite the shared word imperfect.

A textbook may introduce a finer distinction later. Keep prior examples accessible while allowing a more specific classification for those that support it. Earlier evidence should retain its original level of precision.

## 4. Support language differences without requiring a universal inventory

Establish a small common contract for language, original text, location, candidate identity, analysis provenance and optional features. Permit validated language-specific fields. Make missing analyzer capabilities visible. Keep an absent feature distinguishable from a feature explicitly ruled out by context.

| Fixture | What it exercises | What to verify |
| --- | --- | --- |
| Spanish hablo and habló | Accent-sensitive identity and matching | Search convenience does not erase the grammatical distinction or original spelling. |
| Spanish darse cuenta de in “Me di cuenta de que faltaba algo.” | An inflected expression | Retrieve the whole expression while retaining the component analyses. |
| Japanese 食べる, たべる and 食べました | Written representation, reading and inflection | Preserve the original surface text, the reading of the dictionary form and the inflected use separately. |
| Japanese 今日 with candidate readings きょう and こんにち | Context-dependent reading | Keep more than one reading available. Associate the selected reading with its actual occurrence. |
| A sentence containing a quoted phrase in another language | Mixed-language scope | Avoid silently assigning every token to the subject’s default language. |

Preserve original text and derive lookup keys separately. Document text normalization and offset units. Test combining accents, repeated sentences, Japanese text without spaces and selection boundaries. A comparison key must never replace the original source text. Keep written reading and pronunciation metadata available. GG-D09 excludes spoken cards and speech infrastructure.

## 5. From a source to a personalized reading preview

### A. Capture and segment the material

Accept the existing PDF path, accessible article extraction and pasted text. Retain source attribution, capture identity and text locations. Preserve the distinction between an original PDF and its extracted or OCR-derived text. When extraction is unreliable, show the uncertain passage and allow correction or a pasted alternative.

For long sources, work in bounded segments with enough neighboring context to resolve references and expressions. Keep progress and identify uncovered ranges. Deduplicate overlap by source location. Two identical sentences at different locations must remain independently addressable.

### B. Produce validated analysis

Use the configured AI by default. Accept a compatible optional Desktop NLP endpoint through the same normalized output contract. Represent what each provider actually returned. An endpoint supplying only lemmas and morphology may leave senses or multiword expressions unresolved. Any additional inference must respect the configured routing and data permissions.

Validate each proposed occurrence against its segment and source version. Bound response size and reject malformed spans or invented references. Preserve usable results from unaffected segments. Record uncertainty and incomplete coverage. A failed analysis cannot establish that a passage contains no new vocabulary.

Cache eligible source analysis separately from personal recommendations. Evaluate cache dependencies including text version, extraction or segmentation revision, analyzer configuration and output schema. Resolve approved corrections when reading cached candidates. A learner edit should refresh the affected comparison without forcing another full-document inference when the analysis remains valid.

### C. Compare locally, then prioritize

Use deterministic lookups for approved identities, registered forms, recorded senses, linked evidence and due targets. Allow multiple findings for the same occurrence. Keep sentence context available until expression and grammar checks finish.

| Finding | Candidate response |
| --- | --- |
| Familiar lemma and use with no current learning reason | Omit it from the short preview. |
| Unregistered lemma | Offer it if useful for comprehension or the learner’s objective. Let the learner mark it familiar. |
| Registered for study with little evidence | Preserve the existing entry and offer reinforcement when useful. |
| Known lemma with a new form or sense | Explain the difference and let the learner save just that use. |
| Familiar components in an unfamiliar expression | Present the expression in its sentence and avoid redundant component suggestions. |
| All words familiar but a relevant construction is due | Recommend the sentence as a contextual review opportunity. |
| Ambiguous or poorly extracted text | Indicate uncertainty or defer the suggestion. Avoid unsupported proficiency changes. |

Give the tutor a bounded candidate set, relevant sentence context, current goal and permitted learning evidence. Ask it to prioritize what helps the learner understand this source. Consider recurrence, relevance to the passage, learning goals, difficulty and due reviews. Keep the reasons inspectable. Exact ranking weights and context budgets remain open under GG-Q08.

Distinguish “no suggestions selected,” “no registered match,” and “analysis incomplete.” The learner should be able to read now, inspect additional candidates or request a narrower view such as new conjugations only.

## 6. Reading, sentence collection and batch approval

Keep the original passage readable. Offer optional annotations and a brief explanation of why a passage matters. Let the learner return to the same location after inspecting a word or saving an example.

A sentence can be valuable for several reasons. In “Llevábamos tres años viviendo allí,” a learner might know llevar, want to remember the duration construction and benefit from reviewing the imperfect. Permit one saved excerpt, multiple relevant links and independent decisions about which items to study.

| Learner action | Intended durable effect |
| --- | --- |
| Mark the lemma familiar | Record the learner’s statement at the selected level. Leave other senses and forms unassessed. |
| Add this form for study | Link the form to its lexical entry without claiming successful recall. |
| Save only this sentence | Retain the selected excerpt, attribution and explicitly accepted annotations. |
| Edit a suggested interpretation | Make the corrected scope clear before applying it to an occurrence or a shared entry. |
| Decline or skip | Create no approved vocabulary, mastery claim, card or review. Define any dismissal preference separately under GG-Q05. |
| Request cards for selected items | Pass the selected targets and permitted examples into the GG-M19 preview. Keep card approval and study evidence distinct. |

When a selected form needs a missing parent entry, disclose the minimum supporting record before saving. If a suggestion is stale, show which choices need reconsideration. Retain unaffected selections. A repeated submission after an interrupted response must recover the previous outcome without duplicating entries or examples.

Support browsing and filtering by language, lemma, form, source, grammar and review relevance where data permits. Vocabulary-only transfer should preserve approved distinctions and explicitly selected examples. Explain excluded source material and unavailable origins. Importing the bank must preserve learner corrections without silently merging conflicting identities.

## 7. What practice can establish

Keep the tested direction, activity, target, assistance and outcome available to the shared evidence system. Matching a form to a meaning supports recognition. Producing it from a cue with a hint supplies evidence of assisted recall. Neither alone establishes spontaneous use in conversation.

A repeated difficulty across several verbs may justify proposing a grammar-level observation. Show the supporting examples and check alternatives such as unfamiliar spelling or one irregular verb. Do not generalize one failed card to an entire tense. A learner can correct the interpretation without losing the attempt. Review selection and due dates follow the shared policy resolved under GG-Q07.

## 8. Verification and handoff

Use paired fixtures that vary one condition at a time. Record source references, selected candidates, excluded evidence, visible reasons, permitted writes and restoration results. Distinguish a successful data round-trip from accurate linguistic interpretation.

| Milestone | Required demonstration |
| --- | --- |
| GG-M11 | Round-trip Spanish forms and Japanese variants and readings. Preserve separate occurrences and unresolved candidates. |
| GG-M12 | Run the four-conversation registry test, correct one occurrence and exercise a duplicate proposal from another session. |
| GG-M13 | Reopen the second of two identical sentences. Verify attribution, pasted fallback and unchanged PDF navigation. |
| GG-M14 | Compare configured AI and a limited adapter fixture. Exercise malformed spans, partial coverage, overlapping segments and cache invalidation. |
| GG-M15 | Compare the same article with an empty bank and a populated bank. Preserve a useful all-familiar-word sentence and an unfamiliar expression. |
| GG-M16 | Explain the relevance of a sentence, save only that excerpt, return to reading and inspect the restored links. |
| GG-M17 | Edit, decline and approve different rows. Retry the batch, reopen the source and transfer the vocabulary bank independently. |
| GG-M19 and GG-M23 | Generate cards only from selected targets. Compare successful matching with hinted reverse typing and inspect the resulting review reason. |

For the M03 review, identify which distinctions require durable identities, which can stay attached to occurrences and which are derived at request time. Show how a learner correction changes a later suggestion across sources. Record the smallest compatible approach, unresolved policies and evidence needed to justify additional structure.
