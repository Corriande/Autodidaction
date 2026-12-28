# Autodidaction Desktop × GlossaryGarden
## 00 — Design philosophy

### The question behind this update

What should become possible the second time a learner encounters an idea because Autodidaction was present the first time?

A learner might want a shorter explanation, a reminder of a previous example, a harder exercise, or simply the freedom to keep reading. The value of accumulated learning data lies in the quality of these choices. Sometimes the most useful result is that the tutor knows which explanation it can leave out.

Use this document when comparing designs during GG-M01–GG-M03 and when evaluating later changes to the learning experience. GOALS.md defines the required outcomes. DECISIONS.md records settled constraints and open questions. The examples here illustrate those principles and leave storage, interface layout and scheduling choices open for investigation.

## 1. Start with the learner’s immediate intention

A learner opens a mathematics textbook because they want to understand a passage. They open a Spanish article because they want to read it. The learning tools should help them return to that activity with as little interruption as possible.

Preserve three equally legitimate ways of engaging with material.

- **Read independently.** Keep the source legible, preserve position and make help available on demand. Opening a passage alone establishes no claim about understanding.
- **Explore a question.** Let the learner ask, compare, speculate, request a hint or draft an observation. Respect the scope of that request. A learner can explore a misconception without having it become a persistent description of them.
- **Study deliberately.** Let the learner select material, save an example, practice a skill or build a curriculum. Make the consequences of these actions visible and recoverable.

A learner may move among all three in a single conversation. Avoid requiring a global mode change each time their intention shifts. Preserve the distinction between where the reader is looking, what the tutor is discussing and which learning activity is active.

## 2. Give chat and direct interaction complementary jobs

Conversation is particularly useful when the learner can describe an intention more easily than they can specify a sequence of operations. “Help me read this article without stopping every few lines” invites the tutor to consider vocabulary, grammar, current goals and review history together.

Direct interaction is particularly useful when the learner needs to compare options, inspect evidence, make several precise changes or repeat a fast action. A vocabulary preview lets the learner skim twenty suggestions, correct two meanings, mark familiar words and choose three cards. Requiring twenty conversational confirmations would interrupt reading. Silently registering all twenty would take the decision away from the learner.

Let the learner start in either place. A saved sentence should support a follow-up question in chat. A suggestion in chat should lead back to its source. A flashcard session should run locally between questions and let the learner ask for an explanation when needed. Apply the same permission and validation rules whichever surface initiates an action.

**Design check.** Can the learner inspect what the tutor is referring to, change the proposed action and return to the same passage without reconstructing their request?

## 3. Give different kinds of structure different authors

| Contributor | What they contribute | Boundary to preserve |
| --- | --- | --- |
| Source author | Wording, definitions, examples, chapter order and exercises | Keep original context available when the tutor paraphrases or connects ideas. |
| Learner | Goals, priorities, self-assessments, corrections and choices about shared history | A learner may follow a textbook closely, skip around or study without a textbook. |
| AI tutor | Interpretations, candidate relationships, relevant examples and practice suggestions | Show the basis of consequential interpretations and allow correction. |
| Application | Stable references, scope checks, validated changes, scheduling rules and restoration | Make saved decisions reproducible even if the model or provider changes. |

A grammar textbook may supply a complete sequence of lessons. Another learner may discover the same grammar through reading. Both should be able to acquire and revisit the same grammatical knowledge. Likewise, a learner can study a chapter on bases while pursuing a personal goal of writing clearer proofs.

Keep the source sequence, the learner’s curriculum and the identities of recurring ideas independently addressable. Changing one should preserve the meaning and history of the others.

## 4. Add structure when it changes a learning decision

Before introducing a required field, relationship, classification or AI call, identify the action it improves. Would it help retrieve a relevant observation, recognize a recurring difficulty, distinguish two skills, explain a recommendation or restore a learning session? If the answer is unclear, preserve the information in its simplest useful form and test the need against a real example.

| Situation | Useful initial representation | Reason to add structure later |
| --- | --- | --- |
| “I lose track when the author switches to symbols.” | A free-form observation linked to the passage | The same difficulty recurs in another proof and could guide tutoring across books. |
| A learner saves a striking sentence | Original text, location and optional explanation | The learner wants to find other examples of a particular construction. |
| An article contains an unfamiliar verb form | A source occurrence with a candidate analysis | The learner chooses to practice that form or compares it with another occurrence. |
| Two authors use similar terminology | Separate references with a possible connection | Context confirms a shared concept and the connection improves retrieval. |

This principle permits rich temporary source analysis. A tutor may need to examine every sentence to find three useful examples. Only a small subset may deserve a place in the learner’s permanent study history.

For language, a normalized lemma and morphology often make a lookup possible. For mathematics, identical terminology can conceal different assumptions, and different terminology can describe the same idea. Use subject-specific evidence to establish a match. Generalize the ability to connect encounters and retrieve relevant history while preserving those differences.

## 5. Treat knowledge as contextual and revisable

A learner can recognize a word, fail to produce it and still use one of its forms correctly in a familiar expression. A learner can explain a geometric picture and struggle to construct a symbolic proof. Preserve these distinctions whenever they affect what the tutor should offer next.

Keep a traceable path from an observation to its interpretation and any resulting recommendation. For example, a learner used a first-and-last-letter hint during reverse typing. That event supports a claim about assisted recall in that direction. It gives little information about the learner’s ability to understand the same word in a novel.

When evidence is sparse, the tutor can ask a narrow question, offer an optional exercise or leave the matter unresolved. When observations conflict, preserve enough context to explain the difference. A learner’s correction should change subsequent assistance. Retain the original event under the applicable retention rules without continuing to present a rejected interpretation as current.

Use explicit review reasons. The learner should be able to discover why a topic is due, what kind of practice is recommended and which evidence shaped that recommendation. Keep the scheduling algorithm open under GG-Q07.

## 6. Use the knowledge bank before, during and after study

### Two mathematics textbooks

**First encounter.** In Book A the learner understands the picture of two nonparallel vectors but needs help setting up a proof. They save “I can see independence, but I don't know what equation to start with.” Preserve that wording and the example it refers to.

**Next encounter.** Book B asks whether a set of polynomials is linearly independent. If the relevant observation is in scope, the tutor can point out the shared proof technique and ask whether the learner wants a first step. A useful hint might ask them to form a linear combination equal to the zero polynomial. Respect existing exercise and hidden-answer restrictions.

**New evidence.** The learner sets up the equation unaided but has trouble comparing coefficients. Preserve the improvement and the narrower difficulty. A later review can focus on coefficient comparison. If the learner only wanted a discussion, leave the proposed update unsaved.

**Control case.** With access to Book A removed, the tutor can still offer a mathematically appropriate hint. It loses the basis for saying that this learner previously struggled with that step. Inspect the selected evidence as well as the generated response.

### Two Spanish articles

**First encounter.** The learner registers hablar as familiar and saves a sentence illustrating the imperfect. They decline another vocabulary suggestion. The bank now has limited evidence about a lemma and an example worth revisiting.

**Next encounter.** Article B contains hablábamos. Preserve familiarity with hablar while checking whether this form or its use merits attention. For hablamos, consider the sentence before choosing between present and preterite. If the evidence remains ambiguous, retain that uncertainty. Evaluate multiword expressions and useful grammar even when all component words are familiar.

**New evidence.** The learner says the form is easy to recognize but difficult to produce. Offer reverse typing or an appropriate contextual exercise. Let them save the sentence without generating cards for every word. A later successful matching round supplies recognition evidence while the production question remains open.

**Control case.** Run the same source analysis with an empty bank and again after a learner correction. The analysis of the text may remain reusable. The selection and explanation of learning opportunities should respond to the changed evidence. A declined suggestion must not reappear as an approved record.

### What transfers between subjects

Both journeys depend on identifying a relevant prior encounter, checking whether it may be used, recognizing what has changed and choosing a useful response. The knowledge bank earns its place when it helps the tutor distinguish a new application of a familiar idea from an entirely new learning need. The learner should benefit even if they never open the bank directly.

## 7. Allocate work according to what it requires

| Task | Tutor or configured analysis provider | Application |
| --- | --- | --- |
| Understand a passage | Interpret context, propose senses or identify a proof technique | Extract and locate source material, validate spans and retain uncertainty |
| Find relevant history | Suggest candidate concepts and explain why an example matters | Enforce scope, look up identifiers, resolve approved aliases and bound retrieved evidence |
| Prepare a learning update | Draft an observation, a set of cards or a review suggestion | Show the proposed change, validate current targets and apply authorized changes once |
| Run practice | Generate suitable material or explain a difficult response | Present cards, check deterministic input, handle hints and retain permitted attempt evidence |
| Revisit a decision | Explain the connection between evidence and recommended study | Restore saved records and expose the controlling scheduling rule and references |

Use the learner’s configured AI as the default language analyzer. A compatible optional endpoint can supply the same validated linguistic information. Provider choice should leave the meaning and portability of approved learning records intact.

Keep the context sent for analysis as narrow as the task permits. A request to identify verb forms generally needs the relevant sentences. A request to choose which forms this learner should practice also needs selected evidence about that learner. Preserve this distinction in requests, caching and evaluation.

## 8. Evaluate proposed architecture against learner consequences

For each consequential proposal at M03, show one concrete learner action it enables, the simplest implementation that could support it, and the cost of getting it wrong. Use the following questions to identify tradeoffs.

- Can someone open a single book without organizing a workspace first?
- Can a learner discover why an example was selected and correct the evidence behind it?
- Can a source be removed without an unexplained loss of approved learning or an unintended retention of private material?
- Does the same suggestion still make sense when the relevant history is unavailable?
- Which parts remain usable when a provider fails or the learner changes models?
- Can the learner recover their study history from a clean installation without regenerating it?
- Can a reviewer point to a distinct benefit for both the mathematics and language journeys when a feature is proposed as shared infrastructure?

Use the answers to inform GG-Q01 through GG-Q08. Preserve any unresolved choice in the review package with its consequences and earliest dependent milestone. These principles leave the precise schema, sharing defaults, collection policy, matching rules and scheduling algorithm for repository-grounded design.
