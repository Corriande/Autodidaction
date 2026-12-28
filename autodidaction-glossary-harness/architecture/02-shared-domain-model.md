# Autodidaction Desktop × GlossaryGarden
## 02 — Shared domain model

### Purpose and decision status

Use this model to compare implementation options in GG-M02 and prepare the GG-M03 review. It describes the meanings that must survive a change of source, activity, provider or storage location. The names, example identifiers and relationship diagram are design aids. Verify existing equivalents in the Desktop repository before introducing new types, tables, services or tools.

AGENTS.md governs execution. GOALS.md defines the learner outcomes. DECISIONS.md separates accepted constraints from GG-Q01 through GG-Q08. Each technical recommendation below remains a candidate until resolved through that process. Phase 0 produces analysis and documentation only.

## 1. The organizing principle

Keep three questions independently answerable.

1. **Where did this come from?** A source location, saved passage, conversation or activity establishes provenance.
2. **What is the learner working on?** A goal, concept, word form or other target gives an experience meaning beyond its original location.
3. **What happened, and what should happen next?** Evidence supports an interpretation. A review decision selects a future action for a reason.

Consider a learner who saves a note in Book A and later discusses the same idea in Book B. The original note still belongs to its original interaction. Its approved link to a shared concept makes it discoverable from Book B. The current scope determines whether that particular note may inform the response. A second copy of the note in Book B would create two places to correct the same observation.

## 2. Proposed relationship map

Read each arrow as a named relationship. The diagram shows possible paths through the data. Optional links can be absent. An arrow grants neither ownership nor permission to read the destination.

```mermaid
flowchart TD
    L[Learner] -->|studies within| S[Subject]
    S -->|organizes| O[Curriculum objective]
    S -->|includes| B[Source]
    S -->|makes available| K[Knowledge item]
    O -->|targets| K
    B -->|contains| P[Source location]
    P -->|provides context for| X[Occurrence]
    X -->|may refer to| K
    A[Practice activity] -->|may draw on| P
    A -->|exercises| K
    A -->|yields| E[Attempt evidence]
    N[Learning observation] -->|may cite| E
    N -->|may refer to| K
    N -->|may cite| P
    R[Review decision] -->|may use| E
    R -->|may use| N
    R -->|targets| T[Review target]
    T -->|may select| O
    T -->|may select| K
```

The same learner can open a standalone book, save an unclassified note or begin a review with no reader open. Preserve all three paths. A Desktop learner can be implicit in a local library. The model introduces no account requirement.

## 3. Meanings and minimum relationships

### Scope, sources and intent

| Concept | Role | Relationship to preserve |
| --- | --- | --- |
| Learner | The person whose history and preferences inform study | Keep personal claims distinguishable from source facts. A provider credential cannot serve as learner identity. |
| Subject | A learner-selected context for organizing and reusing learning | Can exist before any source is added. Membership and permission to reuse evidence require explicit semantics under GG-Q01. |
| Source | A particular work or captured version of learning material | Preserve existing PDF identity and its physical page system. For mutable text, distinguish the captured content from its URL. |
| Source location | A resolvable address within a particular source version | Support PDF pages and regions, text spans and suitable message references. A location must resolve to its intended material or report why it cannot. |
| Saved excerpt | A learner-selected passage, sentence or highlight | Preserve attribution and any approved annotation. Many knowledge items can refer to the same excerpt. |
| Curriculum objective | A desired learning outcome | Can span sources and draw on several knowledge items. A learner may state a goal before identifying any of them. |
| Topic | A useful grouping or label in a source or study plan | Preserve its original meaning. Resolve whether it needs an independent identity under GG-Q02. |

A textbook chapter can provide the sequence for one objective while another objective cuts across several chapters. Represent that overlap without rewriting the source map. Changing study order must leave the author’s order intact.

### Knowledge and occurrences

| Concept | Role | Relationship to preserve |
| --- | --- | --- |
| Knowledge item | A reusable identity for something that can recur | Stable within its identity scope. Labels may change. Support aliases and specialized attributes where they improve lookup or practice. |
| Occurrence | A particular use of an idea or expression in context | Bind it to the relevant location. Permit several candidate analyses and unresolved uses. A candidate match alone establishes no learning claim. |
| Knowledge relationship | A meaningful link between items | Distinguish a form of a lemma, a related concept and a possible equivalent. Each permits different inferences. |
| Registration | A learner decision to retain an item or declare familiarity | Preserve which decision was made. Adding a word for study and marking it familiar have different consequences. |

The bank is the set of reusable knowledge available in a particular scope. A lemma bank is its language-specific view. Compare a shared registry with specialized records against separate implementations using a common reference contract. A general concept should incur no requirement to store grammatical fields.

For Spanish, a single occurrence of hablamos may admit present and preterite analyses. Two possible readings of the same spelling do not establish two encounters. Conversely, a multiword expression may overlap several individual word occurrences. Keep enough sentence context to interpret both. A Japanese written form can have multiple readings, and the relevant reading may depend on the occurrence.

### Learning history and future action

| Concept | Role | Relationship to preserve |
| --- | --- | --- |
| Observation | A learner statement, saved note or attributed tutor interpretation | May stand alone, cite one or more experiences or refer to several items. Preserve authorship and the distinction between a quotation and an inference. |
| Practice material | A textbook problem, card or interactive lesson specification | Reusable content can be linked to several items. Retain specialized validation and hidden-answer rules. |
| Activity | One configured practice experience | Identifies the material, mode, direction and intended skill where relevant. A session may contain several activities. |
| Attempt evidence | What happened during one submitted attempt | Preserve the target, outcome, assistance and relevant context. Keep actual learner difficulty ratings distinct from estimated difficulty. |
| Review target | What deserves another encounter | May identify a concept, form, objective or particular activity material. Retain a skill distinction when it changes the next exercise. |
| Review decision | Why and when to revisit a target | Preserve the controlling reason, applicable scheduling rule and supporting references. Explain why an item has no due date when relevant. |

A card can be edited after an attempt. The design must retain enough information to interpret what the learner actually answered. Compare a material revision reference with a compact snapshot of the tested content. Include the cost of preserving removed content in the deletion analysis.

## 4. Identity, references and boundaries

Use the following cases to determine where the current identifiers suffice and where an independent identity earns its cost.

| Case | Required behavior |
| --- | --- |
| A learner renames a concept | Existing attempts and excerpts remain connected. |
| Two sources contain the same phrase | Each occurrence opens its own location. |
| A revised article moves a sentence | Verify the original anchor or disclose that it cannot be resolved. Never silently select a different occurrence. |
| Two topics share a title | Offer a possible match when useful. Preserve separate histories until equivalence is resolved. |
| Several activities assess one concept | Keep their results distinct and permit a combined evidence lookup. |
| An activity targets multiple items | Record a single attempt. Avoid awarding each item a success when the result cannot establish that. |
| An imported record collides with a local identifier | Detect whether the payload is an identical replay, a revision or a conflict before writing. |
| A source leaves a subject | Recompute permitted retrieval. Check saved excerpts and derived summaries for information that would otherwise outlive access. |

For GG-Q03, distinguish removing membership, deleting source content and erasing associated learning history. Show the effect of each on references, retained quotations, images, approved observations and exports. An unresolved origin can be represented honestly. Intentional erasure must cover retained copies within the requested scope.

## 5. From analysis to durable learning

Use the following lifecycle to inspect existing mechanisms. A single action can stop at any row.

| Stage | Example | What may change |
| --- | --- | --- |
| Analyze | Identify a sentence containing an unfamiliar use of llevar | Temporary, source-specific analysis under the applicable cache policy |
| Compare | Find the familiar lemma, then check the construction and permitted evidence | A derived comparison that can be recalculated when the learner’s state changes |
| Propose | Offer to save the construction and an example | A reviewable draft with explicit targets and source references |
| Commit | The learner saves the example and declines the card | Only the approved example and its authorized links |
| Practice | The learner submits a typed answer with a hint | The authorized attempt record, including assistance and direction |
| Interpret | The tutor suggests that recall needs work | A revisable interpretation, subject to the applicable memory policy |
| Schedule | A review becomes due under the selected policy | A review decision with a traceable reason |

Review each operation for scope, current target version, allowed effects and retry behavior. A changed source, revoked permission or edited proposal can invalidate a pending operation. A retry after successful submission should find the original result. A deliberate second attempt should remain distinct.

Keep source analysis reusable where appropriate. A change to the learner’s familiarity can invalidate personalized ranking without changing the underlying passage. A change to the text or analyzer may invalidate the analysis itself. Describe the dependencies and evidence needed for safe reuse under GG-Q08.

## 6. Walk the model through two small examples

The identifiers below are synthetic labels for tracing relationships. They imply no identifier format or storage layout.

### One proof difficulty, two books

- A learner saves observation N1 at passage A7. It reads “I can see the picture but don't know how to start the proof.” N1 can exist before classification.
- The learner accepts a link between N1 and concept K1, linear independence. Objective O1 concerns constructing proofs. K1 also appears in a separate objective on geometric reasoning.
- Passage B42 applies K1 to polynomials. Under the permitted scope, the tutor can retrieve N1 through K1 and offer a setup hint. B42 remains the active location. A7 remains the origin of N1.
- Attempt E1 shows that the learner can now set up the equation but needs help comparing coefficients. A new interpretation narrows the difficulty. Preserve the original statement as historical evidence and make the correction effective in subsequent retrieval.
- Repeat with A7 and its associated private history excluded. Inspect the outgoing request and any summaries. The tutor may still teach the technique without attributing the previous difficulty to this learner.

### One lemma, several kinds of familiarity

- The learner marks lemma K2, hablar, familiar in Article A. They save an example of the imperfect under grammar item K3.
- In Article B, occurrence X1 contains hablábamos. The analysis connects X1 to K2 and K3. Familiarity with K2 alone leaves productive recall of this form unassessed.
- The learner saves the sentence and later creates card C1. A matching activity and reverse typing activity reuse C1. Attempts E2 and E3 record successful recognition and assisted production respectively.
- A review decision can select productive recall without treating the learner as unfamiliar with the lemma. A single grammar interpretation may draw on evidence from several verbs. Show which events support it.
- Transfer the vocabulary bank without the article. Demonstrate which approved records remain useful, which source references are unavailable and which content was deliberately excluded.

## 7. Alternatives to compare at M03

| Candidate | Likely advantage to verify | Failure or cost to investigate |
| --- | --- | --- |
| Retain book snapshots and add a shared index pointing into them | Preserves existing book workflows and may minimize migration work | Source-independent records, access after deletion, lookup cost across many books and independent vocabulary transfer |
| Retain book-specific records and store shared learning records independently | Gives shared observations and review targets their own lifecycle | Consistency across writes, stale references and reconciling independently imported revisions |
| Generalize persistence across all sources and shared records | May simplify uniform queries and future Mobile mapping | Broad migration risk, changed legacy semantics and rewriting stable PDF-specific behavior |

These are comparison candidates. Start with the smallest viable extension discovered in the repository. Pursue a larger change only if evidence shows which required behavior it improves. Compare candidates against the same examples, including a failed write and clean-profile restoration. Record the shape and volume of data read or rewritten for one approved note and one vocabulary batch.

### Required GG-M02 output

In reports/architecture-audit.md, map each relevant meaning to an existing path and symbol, an extension or an identified gap. Show the proposed ownership, identity, permitted readers, authorized writers, export behavior and deletion consequences for each persisted record family. Include both example traces and the effect of a correction, a retry and an unavailable origin.

For the M03 review, connect the recommendation to GG-Q01 through GG-Q08. Identify the minimum contracts needed for M04, the choices that can wait and the evidence that would justify revisiting them. Distinguish Desktop storage details from the semantics a future Mobile implementation must preserve. Record accepted decisions in DECISIONS.md under the existing authorization procedure.
