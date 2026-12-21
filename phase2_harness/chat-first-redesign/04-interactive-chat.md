# CF4 — Interactive educational chat

## 1. Objective

Give AutoDidaction Desktop a dynamic, model-independent educational conversation. The tutor should be able to write readable equations, ask interactive multiple-choice questions, visualize functions and vectors, and display statistical charts directly in the chat. The learner should be able to manipulate a mathematical visualization or submit an answer without leaving the conversation or the original textbook.

The application supplies the rendering and interaction capabilities. A compatible model supplies bounded educational specifications through defined tools. This is not an attempt to obtain the native ChatGPT, Claude or Gemini interfaces through their endpoints, nor to generate and execute arbitrary miniature applications.

Preserve ordinary prose tutoring on all existing connections. Tool effectiveness depends on each model's actual instruction-following, mathematical reasoning and function-calling capabilities; the application must provide a clear interface and reliable validation without claiming that every model can use the tools equally well.

## 2. Prerequisites and governing decisions

Read `AGENTS.md`, `GOALS.md`, `PLANS.md`, `DECISIONS.md` and CF0–CF3. Relevant decisions: D009, D019, D023–D027, D041 as clarified, D045–D049, D052–D054, D056–D061.

CF0–CF3 must have passed their acceptance gates. Inspect the actual frontend framework, Markdown/chat renderer, theme and accessibility conventions, message schema and repositories, provider tool event normalization, existing CF2 proposal controls/authorization, CF3 active section and practice operations, bundle manifest and test infrastructure.

Extend the existing chat UI and CF1 registry/dispatcher. Reuse CF2 consent and CF3 source/practice/progression interfaces. Do not introduce another general-purpose chat framework, second state store, or provider-specific UI pipeline solely to achieve generative educational components.

Document implementation module paths, library decisions and schema changes against the actual repository before changing architecture.

## 3. Initial component and library selection

| Educational capability | Preferred implementation | Model input |
|---|---|---|
| Mathematical notation | KaTeX integrated with the existing Markdown pipeline | LaTeX math markup in ordinary text; no tool required |
| Multiple-choice practice | Native components in the existing frontend framework | Typed question/option specification |
| Mathematical function plots | JSXGraph | Restricted function expression(s), plot bounds, optional bounded parameters |
| Vectors and planar geometry | JSXGraph | Declarative 2D points, vectors, lines/segments, polygons and bounded transformations |
| Statistical data charts | Vega-Lite | Narrow chart/data/encoding specification converted to a trusted local Vega-Lite spec |

These are the initial selected libraries under D054. Before installing, inspect current maintained versions, official documentation, licensing/redistribution obligations, framework compatibility, bundle size, accessibility, performance and security configuration in the actual environment. Prefer the minimum renderer integration needed rather than a large new framework. Use pinned compatible dependencies through the existing package manager and project conventions.

Bundle required fonts, styles, renderer code and other assets locally; existing saved components should not require a CDN or external model/service to render. Lazy-load substantial rendering libraries when practical and handle renderer load failures gracefully.

If a library is materially incompatible, explain the evidence and follow the decision-change procedure in the harness; do not substitute arbitrary generated HTML/JavaScript or silently omit the agreed capability. Advanced math input (e.g. MathLive), diagrams such as Mermaid, general SVG/graphics generation, simulations, 3D visualization and code execution are deferred.

## 4. Architecture

```text
Common tutor context (CF1 + CF2 + CF3)
                   |
           selected primary model
                   |
     provider-specific tool invocation
                   |
        normalized CF1 tool event
                   |
     allowlisted presentation tool handler
     schema + semantics + resource validation
                   |
      serializable educational message part
                   |
           trusted local renderer
          /          |          \
      Quiz UI      JSXGraph     Vega-Lite
          \          |          /
          explicit learner interaction
                   |
    normalized, app-owned interaction event
                   |
          persisted conversation result
                   |
       relevant next tutor request (CF1)
                   |
      approved learning records only via CF2
```

Ordinary mathematical prose passes through the Markdown/KaTeX renderer without an extra model invocation or presentation-tool round trip.

Separate tool definitions, validated component specifications, frontend renderer registration, interaction event normalization and domain record authorization. The model selects and describes what to show; the application decides how to render it, which states are valid and which user actions cause network requests or durable records.

A presentation tool returns a structured result (including component identity or an actionable failure) through the existing CF1 tool-continuation mechanism. The renderer subsequently displays a validated message part. A delayed user interaction is an app-owned event, not another model-tool invocation or a fabricated tool response.

## 5. Structured conversation contract and persistence

### 5.1 Message parts

Extend the existing serializable chat message type to support ordered, discriminated, versioned message parts. Preserve the current text-message and CF2 proposal representations; migrate or provide compatible defaults for legacy messages. Do not replace existing JSONL transcript semantics.

Conceptual parts:

- Text/Markdown, including mathematical notation.
- Existing source references, original-source previews and CF2 consent proposals.
- Validated educational presentation parts: multiple choice, function plot, geometry/vector visualization, statistical chart.
- Relevant interaction results or linked interaction-event references, as appropriate to the existing transcript format.

Each educational part has a stable component ID, kind, schema version, authored specification, relevant source/book/section/practice reference when applicable, optional concise caption or accessible text summary, and originating message/tool-call reference. Provide a safe fallback description for rendering failure or unsupported versions. Distinguish source-linked visualizations from generated examples.

A component specification contains data, not executable JavaScript, DOM elements, event handlers, remote resource URLs, provider objects or HTML fragments. Validate at tool ingestion, at persistence boundaries, and before reconstructing components from imported bundles. Do not assume that the model or a previously saved message is trusted.

Preserve ordering when a tutor reply includes text before and after an educational component, or several distinct components. Show a single coherent reply rather than a separate vertical management interface. Do not display tool argument JSON to the learner as an ordinary assistant message.

### 5.2 Interaction events and continuation

Represent a deliberate submitted answer or selected visualization state with a stable event ID and component ID, event kind, validated selected values or answer option IDs, timestamp and relevant source/exercise context. Link to actual user input and associated message; do not permit the model to impersonate an interaction event.

Examples:

- Learner selects option B and presses Submit on a multiple-choice question.
- Learner adjusts a graph parameter locally and then explicitly chooses to discuss the current value with the tutor.
- Learner asks the tutor to explain the presently selected data point or visual state.

Persist the actual submitted interaction before requesting tutor feedback, using an idempotent path. If model inference fails, the learner's submitted answer remains recorded and the application can retry the follow-up without creating a duplicate event or exercise attempt. If a component has been superseded, deleted or belongs to another book/context, validate identity before any current-context side effects.

Normalize a deliberate interaction into the next tutor request with the original question/visualization identity and minimal relevant context. It may appear as an application-generated user-action message (visibly attributed to the actual learner action) that the tutor can address. Do not spoof the original provider call ID for a later user event. Keep the original tool call/result linkage intact for the creation turn, and treat feedback as a later conversational continuation unless a specific documented provider/runtime mechanism explicitly supports a waiting interaction.

Do not leave a streaming provider request open indefinitely awaiting a learner answer. Complete/continue the creation turn appropriately, then accept the user interaction through the app. The learner can still send normal messages instead of interacting with an offered component.

Local slider movement, zoom/pan, hover, selecting an option before submitting, legend toggles and graph dragging should not initiate an LLM call each time. Maintain local UI state; transmit only relevant values when the learner explicitly submits or asks for discussion. Preserve useful submitted state (e.g. chosen answer and submitted parameters) and optionally small current local display state if justified. Do not persist mouse trajectories, high-frequency event logs or inferred attention data.

### 5.3 Portable restore

Persist the authored versioned component specification and relevant submitted events in existing conversation state and `.autodidaction` bundles. Keep original source references and optional links to existing practice records. An imported multiple-choice answer or visualization must be viewable with its recorded state even if no provider is connected.

Do not rerun the original model or re-execute historical presentation tool calls on chat reopen. Reconstruct using trusted local renderers from the saved validated data. Avoid replaying older submitted answers or starting feedback inference on import. Preserve applicable existing completion, attempt and consent statuses; restored components must not create duplicate practice or learning records.

Define backward-compatible migration/defaults for existing text-only messages. Define handling of unknown schema versions: validate an allowed fallback representation and avoid executing unsupported content; if the incoming bundle is invalid under the existing manifest/schema rules, reject before replacing the current state. Document the policy and test both old and new bundles.

## 6. Mathematical notation in ordinary chat

Integrate KaTeX into the existing Markdown processing flow using compatible maintained parsing/rendering integration. Support clear inline and display math delimiters, recommend a canonical convention in the tutor instruction layer, and retain compatible existing Markdown behavior. For example, use LaTeX inline math for symbols and display math for equations, matrices and multi-step derivations. Explicitly verify supported delimiters and escaping with the chosen Markdown parser.

Requirements:

- Render equations in normal messages, source-linked explanations, option labels, safe component captions and mathematical feedback where appropriate.
- Support common textbook notation: fractions, roots, superscripts/subscripts, matrices, systems, vector notation, summations, integrals and derivatives within supported KaTeX features.
- Preserve Markdown styling, lists, code spans/fences, literal currency and source citations. Do not render delimiters inside code unintentionally.
- Retain original authored Markdown/LaTeX so copying, exporting and restoration do not lose the equation.
- Streaming partial math must not break the transcript. Render completed expressions safely; tolerate incomplete or malformed math and show readable escaped source or a concise fallback.
- Use safe KaTeX configuration: disable trusted/unsafe commands and external URL/image access, restrict macros, expansion/size and other resource consumption where supported, and integrate with existing safe-Markdown policy. Do not treat model-written LaTeX as executable code or arbitrary HTML.
- Check responsive long equations; use contained horizontal scrolling or an accessible alternate text view rather than expanding the entire chat column.

Provide semantic/screen-reader-accessible math output where supported by the chosen integration. Mathematical typesetting does not itself verify that an expression is correct, transcribe an unread PDF formula, or constitute a symbolic computer algebra system.

## 7. Presentation tool contract

Use the shared CF1 registry, translating definitions into each supported provider's function-tool schema format. Names are illustrative, adapt to repository conventions. Separate concise tools rather than one unrestricted generic render-anything tool.

| Tool | Purpose |
|---|---|
| `present_multiple_choice` | Ask a single question with selectable options and explicit submission |
| `plot_functions` | Show one or more mathematical functions on an interactive coordinate plane |
| `visualize_vectors` | Show 2D vector and geometry relationships, with bounded local interaction |
| `present_chart` | Plot labeled, supplied inline data using a supported statistical chart type |

The application generates stable component identifiers, sets supported schema versions and enforces renderer limits. The model does not choose an arbitrary component name, runtime function, style object or renderer library API.

Tool definitions include clear descriptions of when to use the tool, allowed fields and constraints, short examples where helpful, and normalized result/error types. Use a conservative schema subset portable across supported providers (e.g. primitive types, required fields, finite lists, explicit enumerations) and full independent application-side semantic validation. Adapters may need different provider-specific schema translations; do not weaken the underlying validation or advertise unsupported capabilities.

A successful presentation tool creates a serializable component associated with the current assistant message only after the full invocation is validated. Return a compact result such as component ID/type/status to the model, with sufficient context for continuation and no secrets. On failure return a clear bounded reason and allow a corrected call/fallback within CF1's loop limits. Coalesce/reject replayed calls with stable identity. A partial stream or malformed model response is never a valid render request.

### 7.1 Multiple-choice question

Implement as trusted native UI components, not an LLM-generated form.

**Initial schema:** question prompt (safe Markdown/math), ordered options with stable option IDs and labels, optional relevant source/practice reference, and a single-select response mode. Keep the initial implementation single-answer; do not add multi-question branching, multi-select or arbitrary scoring unless later justified. Use a small number of distinct nonempty options (suggested initial limit: 2–6), unique IDs, bounded text lengths and a clear submit action.

Illustrative tool arguments:

```json
{
  "question": "Which pair of vectors is linearly dependent?",
  "options": [
    {"id": "a", "label": "(1, 2) and (2, 4)"},
    {"id": "b", "label": "(1, 0) and (0, 1)"},
    {"id": "c", "label": "(1, 1) and (1, -1)"}
  ]
}
```

Render the question and a single-choice group with keyboard-accessible selection and explicit Submit. No answer is preselected/submitted automatically. Do not highlight the correct option, reveal a solution or send the response to the tutor before the user submits or asks for a hint.

Store the visible question/option specification independently of any solution or evaluation information. If an existing textbook exercise has a verified solution, use its existing separate reference. For tutor-generated questions, solution reasoning and any validated answer key, if retained, belong to appropriate separate evaluation context rather than the learner-facing initial component. The default workflow returns the learner's actual submitted answer to the tutor for pedagogical feedback, not an assumed deterministic grading result. An answer key produced by a model is not guaranteed correct; do not present it as verified textbook evidence or enforce unjustified mastery scores. Separation is pedagogical, not a claim of cryptographic secrecy in a learner-owned local bundle.

On submission:
1. Validate the selected option ID and component state; record one actual response event.
2. Update the message to show the submitted option (not necessarily correctness yet).
3. If linked to a source practice record, use the existing attempt lifecycle and user-authorized operations; avoid duplicating entries. A tutor-generated conceptual check can remain a conversation interaction without registering a source problem.
4. Continue tutoring with the actual question and submitted option, giving feedback/hints/solutions as pedagogically appropriate.
5. Any durable subjective note, inferred difficulty, teaching preference or review recommendation still requires CF2 authorization.

If feedback is pending or a provider is disconnected, preserve the answer and display the state honestly. A retry must not create a second attempt. Permit a new explicitly identified attempt or follow-up when pedagogically useful, not silent overwrite of the historical submitted response.

### 7.2 Function plotting with JSXGraph

Use a trusted local Cartesian plotting component. Its initial purpose is to visualize explicit real-valued functions, compare curves, and allow simple parameter exploration; not to simulate arbitrary programs or solve unrestricted symbolic equations.

**Initial schema:**
- Optional title and axis labels; finite ordered x/y bounds (or validated safe defaults).
- A bounded array of explicit functions of x with a label and restricted mathematical expression.
- Optional small array of named scalar parameters with finite min/max, step and initial value, used in the expressions.
- Optional in-schema points or annotations if supported by the initial renderer; no arbitrary SVG or DOM markup.

Illustrative tool arguments:

```json
{
  "title": "Effect of a coefficient on a parabola",
  "xRange": [-4, 4],
  "yRange": [-8, 8],
  "functions": [
    {"label": "y = a x^2", "expression": "a*x^2"}
  ],
  "parameters": [
    {"name": "a", "min": -2, "max": 2, "step": 0.25, "initial": 1}
  ]
}
```

The trusted renderer creates the board, axes, functions and controls. It constructs evaluation callbacks in repository-owned code, not from model-provided JavaScript. A learner may vary the scalar coefficient, observe the function locally, zoom/pan within safe bounds, reset the view, and optionally send the chosen parameter values to the tutor for explanation.

**Expression safety and mathematical fidelity.** Use a restricted, documented mathematical grammar and parse to an inspectable AST or equivalent validated representation. Evaluate only allowed numeric literals, the independent variable x, declared parameters, approved constants/operators and a small list of numeric math functions (such as basic trigonometric functions, square root, absolute value, exponential and logarithm). Require explicit multiplication in the canonical tool syntax; if supporting additional syntax, normalize it deterministically with tests. Define angle units and log conventions. Do not allow arbitrary property access, assignment, statements, object construction, imports, dynamic functions, custom callbacks or other executable language features. If adopting a math parsing library, explicitly restrict its grammar/functions and evaluation environment; a generic library's eval API is not a safety boundary. Never use JavaScript eval, Function, unrestricted math expression evaluation or unvalidated renderer expression strings.

Limit token count, expression depth, exponent/operation complexity, parameter count, sampling/refinement and evaluation time. Handle undefined values, singularities, out-of-domain points and non-finite results by plotting appropriate gaps or indicating unplottable regions. Do not connect a curve across a known discontinuity misleadingly. Preserve sensible axis ranges/aspect and labels. Test representative functions and known singularities (e.g. reciprocal, square root, logarithm) rather than relying solely on successful drawing of a parabola.

A reasonable starting envelope is up to four function series, three bounded sliders, and a fixed finite sampling/refinement budget, adjusted only with documented performance evidence. The renderer—not the model—sets resource limits.

### 7.3 Vectors and planar geometry with JSXGraph

Create a second trusted visualization mode or share the coordinate-plane foundation. Focus on the textbook use cases in linear algebra and elementary geometry: points, vector arrows, line segments, polygons and simple transformation demonstrations.

**Initial schema:**
- Finite ordered coordinate bounds, optional title/axis labels.
- Bounded declarative objects such as named points, vectors represented by start/end coordinates or origin plus components, line segments and simple polygons.
- Optional explicitly identified draggable points/vector endpoints or bounded scalar parameters where the renderer supports them.
- An accessible legend/description and optional source reference.

Illustrative tool arguments:

```json
{
  "title": "Vector addition",
  "xRange": [-1, 7],
  "yRange": [-1, 6],
  "vectors": [
    {"id": "u", "label": "u", "from": [0, 0], "to": [2, 1]},
    {"id": "v", "label": "v", "from": [2, 1], "to": [5, 3]},
    {"id": "sum", "label": "u + v", "from": [0, 0], "to": [5, 3]}
  ]
}
```

Support actual two-dimensional vector geometry: directional arrows, magnitude/direction comparison, head-to-tail addition, independent/dependent direction examples, and basis/linear transformation illustrations. For dynamic relationships such as a sum or a 2-by-2 linear transform, use a small explicitly implemented relation/template with mathematically defined local recomputation (e.g. sum of named vectors or matrix applied to a named vector) if offered as a draggable demonstration. Validate referenced IDs, prevent cyclic dependencies, and update derived geometry correctly. Do not allow arbitrary callback code or arbitrary relation expressions. Static generated illustrations may represent transformations without draggable behavior; label interaction honestly and do not allow a point to move independently while a dependent annotation falsely remains valid.

Use equal scaling on axes where geometry/directions require it. Apply shape/coordinate and object-count limits; use deterministic local arithmetic with appropriate tolerance, and reject missing or malformed coordinates. Allow simple view controls and reset. Return actual explicitly submitted coordinates/parameters to the tutor only when the learner requests discussion. No automatic graph-edit inference requests.

Initial scope is pedagogically relevant 2D vector graphics, not arbitrary model-drawn SVG, freeform whiteboarding, 3D vectors or a complete interactive geometry editor.

### 7.4 Statistical charts using Vega-Lite

Use a trusted application translator which constructs a restricted, valid Vega-Lite specification from a narrow educational chart contract. Do not expose the full Vega/Vega-Lite JSON grammar to the model as an unrestricted renderer API.

**Initial schema:**
- Supported chart type (bar, line or scatter).
- Title, labels/units and concise accessible description where relevant.
- Bounded inline tabular data with consistent named fields and finite numeric or bounded categorical values.
- Declared x/y field mappings and explicit data types; optional bounded grouping/series field.
- Optional source attribution for textbook, model-generated illustrative data, or later CF5 external evidence.

Illustrative tool arguments:

```json
{
  "chartType": "scatter",
  "title": "Illustrative observations of x and y",
  "x": {"field": "x", "type": "quantitative", "label": "x"},
  "y": {"field": "y", "type": "quantitative", "label": "y"},
  "data": [
    {"x": 1, "y": 2.1},
    {"x": 2, "y": 3.9},
    {"x": 3, "y": 6.2},
    {"x": 4, "y": 7.8}
  ],
  "provenance": "Illustrative generated data, not textbook measurements"
}
```

Construct approved mark, encodings, local inline data and styling in trusted code. Validate field names/types, data limits, required encodings, units, axis bounds and grouping. The renderer owns reasonable scales, legends, responsive size, colors, safe tooltips and available local interactions. Preserve line chart order and appropriate independent-variable scaling; use bar baselines/axis scaling that do not misleadingly exaggerate values. Provide an accessible chart description and a data table or alternative text representation for relevant data.

Prevent model-controlled URLs, remote data, image marks, links, external resource loaders, arbitrary expressions/signals/transforms, custom JavaScript, HTML tooltips, injected style/configuration, or anything beyond the allowed contract. Use restricted or disabled external resource loading and verify the local renderer path does not fetch network resources. Compile/interpret only trusted generated renderer specs with safe configuration appropriate to actual dependency versions. Do not evaluate raw model-authored Vega expressions.

Use a documented finite row/series/category and serialized-size budget (e.g. a conservative 1,000–2,000 inline rows maximum and substantially smaller default for pedagogical charts, subject to actual tests). Do not silently invent data, extrapolate a source chart from incomplete evidence or label generated illustrative points as empirical. Distinguish chart data transcribed from the textbook, data supplied by the learner, generated examples, and later retrieved external evidence. If extraction has not established exact numerical data, indicate that limitation rather than fabricating values.

Do not implement external search, automatic charting of arbitrary remote datasets, a general spreadsheet or raw plotting/code execution in CF4.

## 8. Tutor instruction extension and model capability fallback

Extend the common CF1/CF2/CF3 tutor instruction policy with a concise capability-aware presentation addendum. Supply actual registered tool definitions and a few compact valid examples. Avoid injecting a complete visualization-library manual into every request.

Suggested substance:

> Use readable mathematical notation in normal explanatory messages. When it would materially help the learner, use the available educational presentation tools to ask a focused multiple-choice question, plot a function, show a two-dimensional vector/geometric relationship, or present labeled data. Use only the documented tool fields and supported syntax. Choose sensible mathematical ranges and explain how a visualization relates to the question or original source; distinguish a generated illustrative example from verified textbook content.
>
> Do not include the answer in the initial multiple-choice display unless the learner has asked for it. Let the learner submit an answer or ask for feedback. Encourage local exploration rather than asking for a new model call on each adjustment. Use the actual submitted interaction to continue the lesson. Do not assume a correct answer or a slider change proves mastery. Suggest durable notes or review only through the existing consent process.
>
> If the desired tool or source evidence is unavailable, give an honest plain-text explanation, equation, table or lettered options. If the application rejects a specification, correct it within the available tool limits or offer a simpler alternative. Never produce executable code as an attempted presentation command, or claim a component was rendered if its tool failed.

Expose only tools supported by the selected provider route and model capability profile. A model that can generate text is not necessarily capable of valid function calling, nor is API protocol compatibility proof of reliable tool use. Tool-trained and less capable models may respond differently to identical declarations; evaluate functionality, validity and pedagogical quality separately. Prefer narrow, well-described tools and deterministic fixtures over vendor-specific prompts or claims of universal feature parity.

For a connection without usable tool calling, normal math/Markdown still renders. The tutor can ask plain-text multiple-choice questions, provide formula descriptions, values/tables and textual vector explanations. A structured-output-based fallback may be implemented only if supported by CF1's explicit capability/validation contract; arbitrary JSON or code fences in prose must remain inert. Never substitute a cloud model or billable tool without the learner's choice. Saved components from previous tool-capable sessions remain locally readable/interactable where meaningful even if the new provider cannot create them.

## 9. Learning-state and practice integration

Presentation specs and actual interaction events are part of the chat evidence, not automatically approved learner memory. They may reference the active section, textbook page or stored exercise. Use CF3's source-grounded preparation and retrieval to make a visualization relevant; do not derive exact source figures/equations from an unread diagram. Generated questions and examples can be useful pedagogical supplements if labeled appropriately.

A submitted answer can support feedback about the learner's reasoning. A tutor may notice a particular mistake, breakthrough or helpful geometric view and offer a CF2 proposal. The application must still bind user consent to any durable note, preference, highlight or review action. Do not introduce an automatic skill rating, hidden mastery field, inferred learning-style preference or new full practice database.

If an interactive question corresponds to a source exercise, reuse its identity and the existing CF2/CF3 attempt operation. Keep question, verified textbook solution and AI-generated feedback distinguishable. Do not alter a section's reading position or completion because the learner has answered a question, moved a vector or closed a chart. Repeated quizzes or chart interactions must not duplicate an existing accepted highlight or practice item.

Ensure the context builder includes only relevant authored component data, stable IDs and submitted results for the ongoing discussion. Do not send an entire historical visualization data archive or transient mouse/slider history on every turn. For large chart data, use relevant selected values or bounded context according to the existing request limits.

## 10. UX, security and performance

Integrate into the dedicated chat panel without making the conversation a tall wall of uncontrolled widgets. Use responsive, bounded component heights, sensible text/plot wrapping, labels and optional expansion where practical. Keep the chat composer, reader and sidebar accessible. Render math, charts and controls legibly at representative desktop and narrow widths. Do not reorder messages or reset source position when components resize, appear, or update.

Provide accessible radio/submit controls, keyboard navigation, readable status/error messages, labeled parameters, focus handling and color-independent distinctions. For a graph, provide enough textual context, coordinates/values or a small table to communicate the relevant relationship when graphical or pointer interaction is unavailable. Do not make color or hover the only way to identify a series. Preserve meaningful labels/legends and actual values.

Treat all inputs, including imported specs, model-generated labels and source-derived strings, as untrusted. Keep ordinary Markdown sanitized; escape/sanitize textual labels and tooltips without corrupting supported mathematical notation. Do not allow raw HTML/JS, active SVG, URL injection, script-capable tooltips, arbitrary external resources or model-generated event handlers. Use trusted renderer adapters with positive allowlists and tested parser/loader configuration.

Bound the number of components per turn, dimensions, data size, coordinate ranges, object counts, function expressions, local computation and lifetime of renderer objects. Establish actual documented resource limits in code and tests. Dispose of boards, event listeners, observers and chart instances on unmount or book/session changes. Avoid recreating renderer instances on every streamed token or drag event. Where practical, use lazy rendering of offscreen/unopened large components and bounded update frequency. Do not render a full PDF image inside each graph component.

A malformed component or rendering-library error must not crash the chat, delete a transcript, corrupt persisted state or cause an unseen save. Show a concise fallback with relevant data/prose, optionally allow retry of the local renderer, and keep ordinary chat and reader functional. Prevent invalid specs from entering the renderer; tolerate already imported supported specs whose dependency temporarily fails without triggering an LLM request.

## 11. Out of scope

- Reproducing native ChatGPT/Claude/Gemini chat UI or provider-specific graphics tools by undocumented means.
- Arbitrary model-generated React/HTML/SVG/JavaScript, executable notebooks, general programmable apps or remote renderer resources.
- Symbolic computer algebra, complex implicit equations, general simulations, 3D geometry or open-ended interactive drawing/editor tools.
- Advanced equation-entry editors, Mermaid diagrams or a second general-purpose chat framework.
- Comprehensive automated grading, hidden mastery scores, forced learning-note generation or auto-completion of sections.
- New web search integration, remote chart data lookup, citations from search providers or final end-to-end rollout validation (CF5).
- Separate Mobile application redesign, new database or portable document format.

## 12. Acceptance criteria

- [ ] Existing chat supports inline and display math, including matrices and multiline expressions, with safe parsing and sensible fallback for incomplete/invalid math.
- [ ] Native multiple-choice components render valid model-authored questions; the learner selects and explicitly submits an answer, with initial answer withholding and conversational continuation.
- [ ] JSXGraph function and 2D vector/geometry tools render bounded, validated descriptions, with meaningful local exploration and no inference call for ordinary local control events.
- [ ] Statistical bar/line/scatter charts render through trusted locally generated Vega-Lite specifications with correct data encodings, labels/provenance and accessible alternatives.
- [ ] Every presentation tool is integrated in CF1's validated registry with proper identity, complete streamed arguments, bounded execution and honest errors.
- [ ] Arbitrary model-authored code, malformed schemas, unapproved resource loads, malicious expressions, invalid source references and excessive resource requests are rejected safely.
- [ ] Learners can explicitly submit relevant interaction state for tutor feedback; event persistence/continuation is idempotent and failures remain recoverable.
- [ ] Existing CF2 consent and CF3 section/practice contracts are reused; visualization/quiz interactions do not auto-create subjective memory or mark sections mastered/completed.
- [ ] Components and meaningful submitted state restore from a clean bundle import without regenerating model outputs, repeating actions or requiring a provider/remote rendering service.
- [ ] Older text-only bundles and existing message/approval controls remain functional.
- [ ] Tool-limited connections retain useful ordinary chat and mathematical notation, offer plain-text alternatives, and do not misrepresent capability.
- [ ] Interactive components fit and remain usable in the existing workspace; accessible controls and reasonable resource usage are verified.
- [ ] Applicable tests, typecheck, lint and build pass; dependency decisions, validation evidence and live-model limitations recorded.

## 13. Required testing and validation

### Contract and mathematical rendering tests

1. Test normal prose, inline/display equations, matrices, source references, literal currency, code fences, escaped delimiters, incomplete streamed math and malformed/unsafe LaTeX. Verify stable markup, readable fallback and no external resources.
2. Exercise deterministic CF1 tool fixtures for each component, including streamed fragments, incorrect arguments/schema, duplicate invocation IDs, unknown component type, stale book reference, unsafe text payload and excessive object/row/size limits. Verify that only complete valid parts reach a trusted renderer.
3. Test expression parser/evaluator with known function values, parentheses/exponent precedence, declared parameters, trigonometric/log conventions, unknown variables, invalid syntax, division by zero, domain errors and discontinuities. Reject property access, assignment, arbitrary code, malicious expressions and excessive evaluation work.
4. Verify geometry coordinate/reference validation, equal aspect where needed, known vector addition and transformation examples, derived relation update and reset where offered. Reject invalid references/cycles/non-finite coordinates and excessive objects.
5. Verify bar, line and scatter mappings using known inline data. Confirm correct field types, axis scales, ordering, legend and descriptive provenance. Reject remote URLs, raw renderer expressions/transform specs, HTML-like labels as active content and over-budget datasets. Verify generated illustrative data is not labeled as retrieved source data.

### Browser-visible interactive learning

6. Use a deterministic tutor to render a multiple-choice question inside a normal reply with math. Verify keyboard selection, no answer leakage in the initial display, explicit submission, persisted answer and feedback continuation. Test duplicate clicks, provider error after submit, retry, a further clearly identified attempt, and a source-linked exercise.
7. Render the parameterized parabola and vector addition examples above. Manipulate sliders/view/allowed geometry locally, reset, and verify no model call per change. Explicitly send chosen values to the tutor and verify the next context contains the correct component/result.
8. Render representative line/bar/scatter charts with labels, tooltip/legend behavior and accessible data alternatives. Verify chat and original reader remain usable at representative panel widths, including narrow layouts; no lost draft/scroll state due to component resize.
9. In an active CF3 section, generate a visualization for a real source concept and a practice question, submit the answer and receive a CF2 learning-note proposal. Accept one and dismiss another. Verify only accepted records enter learning memory, and section progression does not auto-advance.
10. Exercise a tool-limited mock connection and rendering error fallback. Confirm ordinary math/text remains useful and previously saved valid components remain viewable. Check repeated mount/unmount, long transcript and bounded large input to catch renderer object/listener leaks and resource regressions.

### Persistence and end-to-end regression

11. Export a bundle with all component types, multiple-choice submission and feedback, relevant graph interaction state, ordinary Markdown/LaTeX, active section context, source references and approved/dismissed proposals. Clear IndexedDB completely and import with no provider credentials. Verify display/meaningful interaction state, source navigation, records and statuses restore without inference, duplicated events or remote renderer assets.
12. Open older valid bundles and verify migrations/defaults. Test invalid/tampered structured parts and unsupported schema handling under the documented import policy. Confirm invalid import cannot replace prior valid state.
13. Run CF0–CF3 regression tests and applicable full tests, typecheck, lint and build. Inspect real browser interactions, including actual request counts for local control changes and rehydration.

Where authorized live models are available, test a bounded set of equivalent educational requests across relevant supported connections. Record the selected route/model, tool validity and actual pedagogical correctness separately; use known functions/vectors/data to check correctness. Note fallback, schema translation, tool reliability and meaningful failures. Do not treat deterministic fixture behavior as evidence of real-model quality or claim all models are equally capable with the same tools.

## 14. Handoff to CF5

CF5 inherits the provider-independent presentation tools and bounded declarative component contract, safe math/visualization renderers, persisted interaction events and shared learning-state authorization rules. Its optional retrieval tools should provide source-attributed evidence to the tutor; any chart built from retrieved numerical data must remain labeled and obey the existing narrow chart schema rather than rendering remote code or raw URLs.

The final validation phase should include the full sequence: source preparation, chat-guided reading, original highlight, interactive practice and visualization, explicitly accepted learning observation, review scheduling, optional web retrieval, portable clean-state restore and meaningful continuation. Test negative paths and capability fallbacks as well as success.

Record actual dependencies/licenses and verification findings, schemas/tool interface and limits, safe evaluation/rendering choices, event and persistence lifecycle, browser/accessibility/performance evidence, live-model limitations, migration behavior and unresolved blockers in `harness/build-log.md` under CF4. Do not begin implementing CF5 before this milestone passes its acceptance gate.
