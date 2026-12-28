# Autodidaction Desktop × GlossaryGarden
## Product goals and acceptance criteria

### The outcome that matters

Learning from one source should make the next source easier to approach. A learner who has already explained a difficulty, practiced a skill or registered familiar vocabulary should see that experience reflected in later tutoring, even when the next author uses different terminology or puts familiar knowledge to a new use.

The clearest demonstration is a change in what the tutor offers. Given the same new passage, a learner who recognizes a word but struggles to produce it should receive different help from someone encountering that word for the first time. Both learners should be able to see why the suggestion appeared, correct its basis and continue reading.

This document defines the outcomes for the Desktop update. AGENTS.md governs execution. PLANS.md sequences the work. Use the goal identifiers below to connect implementation decisions and acceptance evidence to learner needs. These goals describe proposed behavior. Verify existing behavior against the repository during Phase 0.

## G01 — Preserve the simplest study session

A learner can open a PDF, ask about a page, discuss a problem and return later without first defining a subject, importing a curriculum or maintaining a glossary. Keep the reader and conversation central. Make saved knowledge, relevant evidence and pending changes inspectable through the workspace.

A learner can also begin from a subject with no book open. They can ask what needs review, revisit a saved example or practice a selected collection. When several sources are available, make the active reading location and the scope of shared learning history understandable.

Preserve existing navigation, source maps, highlights, notes, practice, interactive lessons, review, provider choices, local models and independent OCR or image analysis. Keep a discussion-only request free of unintended study updates.

## G02 — Let knowledge travel between sources

Keep the following meanings distinguishable even if the implementation shares records or services.

| Term | Question it answers | Example |
| --- | --- | --- |
| Subject | Which learning history may inform this session? | Linear algebra |
| Source and location | Where did this example come from? | A proof on page 42 of a particular edition |
| Curriculum objective | What does the learner intend to achieve? | Prove independence without relying on a diagram |
| Knowledge item | What can be recognized again elsewhere? | Linear independence |
| Occurrence | How does this source use the item? | Independence of a set of polynomials |
| Learning evidence | What happened in a particular interaction? | Needed a hint to set up a linear combination |
| Interpretation | What might explain the evidence? | The learner may rely on geometric intuition |
| Review decision | What should be revisited, when and why? | Try a proof in a new setting at the next review |

A source can contribute to multiple objectives. One objective can draw on multiple sources. Preserve the author’s sequence and wording alongside the learner’s own goals. A change to a study plan should leave the source and prior evidence intact.

Reuse stable knowledge identities across relevant occurrences. Allow alternative terminology, corrections and deliberate merges with traceable history. Similar names alone are insufficient evidence of equivalence. Keep unrelated subjects isolated. Phase 0 should determine how learners explicitly share relevant knowledge across subject boundaries.

## G03 — Give the learner control over structure and interpretation

Source authors provide material and sequences. Learners choose objectives, scope and priorities. The tutor can identify recurring ideas, suggest connections, infer possible difficulties and recommend practice. Let this structure develop through use.

Retain free-form observations such as “I can see why this works geometrically, but I lose the argument when the author switches to symbols.” A learner should be able to save that insight immediately and associate it with a concept later.

Distinguish source analysis, learner statements, observed attempts and tutor interpretations. Let learners inspect the evidence behind a suggestion and correct an interpretation without erasing the original attempt. An accepted correction should affect subsequent retrieval. Avoid universal mastery scores inferred from sparse evidence.

Keep preview, approval and persistence distinct. Honor requests to look up, discuss or draft without saving. Explain what a practice session records. Capture attempts under the applicable learner action or approved collection policy. Handle repeated submissions safely.

## G04 — Use prior knowledge to prepare for reading

Support article extraction from accessible URLs, pasted text and existing PDF material. Preserve attribution and a way back to the relevant passage. Offer pasted text when a page cannot be extracted reliably.

Before reading, let the learner request a manageable selection of useful vocabulary, unfamiliar usages and review opportunities. During reading, keep assistance optional. Show why a sentence matters in light of a goal or prior difficulty. Let learners save that sentence with its location, relevant knowledge, optional translation and explanation.

Use the configured AI for linguistic analysis by default. Allow a Desktop user to configure a compatible local or remote NLP endpoint. Normalize and validate results, retain ambiguous cases and reuse applicable cached analysis. Compare records programmatically. Ask the tutor to prioritize candidates using relevant context. Keep familiar words available when evaluating whole sentences and expressions.

A vocabulary preview should let the learner correct an analysis, mark words already familiar, select new entries, skip suggestions and optionally create cards in one reviewable batch. A learner may save a sentence without adding every word to the bank. Reopening the passage should respect prior choices.

## G05 — Represent language knowledge at the useful level

Support a portable vocabulary bank that includes words the learner already knows. Keep lemmas connected to their forms, senses, expressions and source occurrences. Allow grammatical knowledge to accumulate across words, conversations and textbooks.

| Encounter | Desired interpretation |
| --- | --- |
| A familiar verb in a familiar use | Usually omit it from new vocabulary suggestions. |
| A familiar verb in an unregistered form | Offer the form when useful. Preserve familiarity with the lemma. |
| A familiar spelling with several possible analyses | Use the sentence or retain uncertainty. |
| A new sense or expression made of familiar words | Evaluate the whole usage before filtering. |
| A sentence illustrating a known weakness | Offer contextual review even if every word is familiar. |
| A word absent from the bank | Treat familiarity as unassessed. Let the learner decide. |

Reuse language-scoped grammar identifiers and aliases across AI interactions. Allow new distinctions when supported by examples. A grammar textbook can organize study, and a learner can begin with an article alone. Avoid prepopulating every conjugation or requiring an exhaustive grammar inventory.

Use Spanish to exercise inflection, contextual meaning and grammar. Use Japanese examples to verify that written forms, kana readings and inflections can coexist without being forced into Spanish-specific fields. Treat linguistic accuracy and schema flexibility as separate evaluation questions.

## G06 — Connect practice to the skill being developed

Create, edit, organize and preview cards from chat, manual entry, vocabulary selections, saved sentences, highlights, notes, topics, sections and whole PDFs. Long generation jobs should show progress, support cancellation and resume without duplicating accepted work. Preserve source links where applicable.

A single concept can support several cards and exercises. A card can reference several knowledge items. Support text, mathematical notation and suitable image material. Offer compatible activities by source, topic, deck, selected knowledge or review queue.

| Activity | Required learner experience |
| --- | --- |
| Standard cards | Flip, reverse direction, self-assess, revisit the source and ask for an explanation. |
| Matching | Match four shuffled pairs in two columns of four. Switch which column shows the front. Support timed play and an endless untimed Zen mode. |
| Typing | Show either side and ask for the other. Display answer spaces, accept correct next characters only and offer a first-and-last-character hint. Support skipping, accepted variants, accents and composition-based input. |
| Existing problems and interactive lessons | Retain their distinct response formats, hidden-answer protections and learning history. |

Execute deterministic game interactions locally. Preserve direction, assistance and outcome where relevant. Distinguish recognition, unaided recall, spelling and conceptual application. A learner who matches definitions reliably but struggles to construct proofs should receive opportunities to practice proofs. Show the evidence and scheduling reason behind a review recommendation.

Spoken flashcards are excluded. M22 is retired. M23 follows M21.

## G07 — Keep learning data portable and inference bounded

Keep Desktop usable with local working storage and learner-controlled exports. Preserve valid legacy book imports and support portable subject learning state and independent vocabulary transfer. Validate imports before replacing data. Make the effects of deleting a source clear, including what happens to saved excerpts, references and shared learning history.

Select context using the active request, source, allowed knowledge links, goals and relevant evidence. Keep prompts bounded as the collection grows. Avoid transmitting unrelated conversations, entire vocabulary banks or credentials. Respect the configured provider and distinguish temporary analysis from durable memory.

Document shared data meanings and behavior for a later Mobile port. This initiative excludes Mobile implementation, hosted database changes, donation integration and public deployment.

## Product acceptance

Use reproducible examples and compare observable outcomes. Record which evidence the application selected and what the learner could do next. Exact tutor wording may vary.

1. **Two mathematics books.** In Book A the learner records confidence with diagrams and difficulty with proofs. In Book B a new example uses polynomials. The tutor retrieves the relevant observation, connects it to the example and offers a proof exercise while preserving both source locations. Repeat with the observation excluded. The personalized claim should disappear.
2. **Two Spanish articles.** In Article A the learner registers hablar, saves an imperfect-tense example and declines another suggestion. Article B contains hablábamos, ambiguous hablamos and a useful expression composed of familiar words. Surface relevant new uses, preserve ambiguity where needed and explain a review sentence. Verify the declined item created no durable learning record.
3. **Correction and practice.** Correct a mistaken grammar association, then revisit the same passage. Confirm the correction informs retrieval. Complete matching and use a hint during reverse typing. Verify distinct evidence, no duplicate attempt after retry and no unsupported claim of unaided production.
4. **Portability and isolation.** Import a legacy book, add shared learning, export and restore in a clean profile. Verify references, corrections and review reasons without regenerating content. Confirm a failed import leaves the prior state intact and unrelated subject history stays out of tutor requests.
5. **Continuity.** Repeat an ordinary single-book session without setting up a curriculum. Open a source-independent review afterward. Both paths should remain usable even when an optional NLP service is unavailable.

At the M03 review, identify which proposed structures each scenario actually requires. Leave storage boundaries, consent defaults, tag reconciliation rules and scheduling algorithms open for evidence-based design. Record consequential decisions and their effects on learners before implementation.
