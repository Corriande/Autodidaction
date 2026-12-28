// Stable concept IDs point at implementation evidence. Labels may evolve without moving notes.
export default function study(n, e) {
  const learning = (id, ...args) => n(id, 'learning', ...args);
  const activity = (id, ...args) => n(id, 'activities', ...args);
  const observed = (a, verb, b, why) => e(a, verb, b, why, 'observed');
  const service = (file, anchor, symbol, lines = 9) => [
    'src/learning/' + file + '.ts',
    anchor,
    symbol,
    lines,
  ];
  const ui = (file, anchor, symbol, lines = 9) => [
    'src/ui/' + file + '.tsx',
    anchor,
    symbol,
    lines,
  ];
  const interactive = (file, anchor, symbol, lines = 9) => [
    'src/interactive/' + file,
    anchor,
    symbol,
    lines,
  ];
  const schema = (symbol, lines = 9) => [
    'src/domain.ts',
    'export const ' + symbol + ' =',
    symbol,
    lines,
  ];
  const consentTests = ['tests/consent.test.ts', 'e2e/consent.spec.ts'];
  const practiceTests = ['tests/practice.test.ts', 'e2e/practice.spec.ts'];
  const reviewTests = ['tests/reviews.test.ts', 'e2e/review.spec.ts'];
  const activityTests = ['tests/interactiveRender.test.ts', 'e2e/interactive.spec.ts'];
  const planeTests = ['tests/planes.test.ts', 'e2e/interactive.spec.ts'];

  learning(
    'commands',
    'Chat commands',
    'function',
    'A fresh message can be an instruction to the app. The local parser recognizes narrowly worded saves, edits, lookups and reading actions before a tutor is called.',
    [
      service('conversation', 'const literal = text.match(', 'localTurn', 14),
      service('conversation', 'const items = /preferences/', 'localTurn · list records', 10),
      service('conversation', 'const mark = text.match(', 'localTurn · selected highlight', 15),
      service(
        'conversation',
        'const reading = await readingTurn(',
        'localTurn · reading and practice',
        5,
      ),
      service('ChatService', 'if (draft && turn.direct', 'ChatService.localReply', 5),
    ],
    [...consentTests, 'tests/chat.test.ts'],
    {
      user: '“Save a preference: Use drawings” authorizes that wording. “Delete note 1” opens a preview. “Save this” requests clarification.',
      input:
        'A newly submitted user turn, its book and source page, and optional selection geometry.',
      output:
        'A local reply, possibly with a draft and a direct flag. Unrecognized turns can proceed to the tutor.',
      ai: 'Source passages, old turns and model output never enter this parser as new instructions.',
      guard:
        'A quoted highlight must resolve to a unique source run. A selection must belong to the requested page.',
      limit:
        'The grammar is deliberately small. Listing notes or preferences returns at most 20 entries, each truncated to 2,000 characters.',
    },
  );

  learning(
    'proposal',
    'Memory proposals',
    'schema',
    'A suggestion is part of an assistant reply. It can survive a reload before the learner decides whether to create a separate record.',
    [
      service('proposalSchema', 'export const ProposalSchema =', 'ProposalSchema', 16),
      service('consent', 'export function createProposal(', 'createProposal', 15),
      service(
        'ChatService',
        "if (request.purpose === 'chat' && this.suggestions)",
        'ChatService.runTurn',
        16,
      ),
      ['src/tutor/tools.ts', "name: 'propose_memory'", 'propose_memory', 12],
    ],
    consentTests,
    {
      input:
        'A note, preference, review or highlight draft with source evidence. The app supplies the book, origin turn, identity, revision and status.',
      user: 'Inspect the proposed wording and its evidence. “Stop suggesting memory” suppresses new suggestions for the session.',
      ai: 'The propose_memory tool returns a preview. ChatService considers up to five returned proposals per ordinary reply and skips identical drafts already present in the conversation.',
      state:
        'Suggested → deferred, dismissed or saved. A revision returns an open draft to suggested and increments its revision number.',
      guard:
        'A valid origin is an existing user message in this book. A model cannot attach an authorization receipt to a draft.',
      failure: 'An invalid suggestion is dropped while the usable reply remains.',
    },
  );

  learning(
    'consent',
    'Learner consent',
    'service',
    'ConsentService checks a specific proposal revision and applies it through the matching repository. The command that created a literal save can supply consent directly.',
    [
      ui('ProposalCard', 'async function perform(', 'ProposalCard.perform', 12),
      service('consent', 'function pending(', 'pending', 14),
      service('consent', 'const target = (value: Draft)', 'ConsentService.revise', 14),
      service('consent', 'async accept(messageId:', 'ConsentService.accept', 16),
      service('consent', 'switch (d.type)', 'ConsentService.accept · preferences and notes', 16),
      service(
        'consent',
        'await new ReviewRepository(',
        'ConsentService.accept · review and crop',
        16,
      ),
    ],
    consentTests,
    {
      user: 'Accept, revise, defer or dismiss a single card. An exact delete preview shows the current text. Changing the target requires a fresh proposal.',
      ai: 'A recommendation alone cannot invoke acceptance. Retrying the tutor and restoring a saved file do not replay the learner’s decision.',
      input:
        'Assistant message ID, proposal ID and revision, checked against the active book, originating turn, evidence and any recorded target version.',
      output:
        'One repository operation with a commit receipt. Defer and dismiss change only the proposal in the transcript.',
      failure:
        'A changed target, missing source, closed card, old revision or changed reader prevents the commit.',
      limit:
        'Direct sidebar edits, manual highlights and accepted sidebar drafts use their own explicit controls. This service governs conversational proposals.',
    },
  );

  n(
    'receipt',
    'consent',
    'Approval receipts',
    'state',
    'The repository calls a synchronous receipt function inside its state update. This joins the conversational decision and the saved record in a single commit.',
    [
      service('consent', 'const receipt: CommitReceipt =', 'CommitReceipt', 15),
      service('proposalSchema', 'export function unlinkReceipt(', 'unlinkReceipt', 5),
      service(
        'proposalSchema',
        "if (p.status === 'saved') {",
        'ProposalSchema · receipt check',
        11,
      ),
    ],
    consentTests,
    {
      input: 'The still-pending proposal and the record ID supplied by the target repository.',
      output:
        'A saved status, authorization ID, save time and record ID in the original assistant message.',
      guard:
        'The current proposal must still match the preview, even after an asynchronous crop render. An unresolved draft cannot carry saved-record fields.',
      state:
        'Deleting the record marks its receipt removed. A historical receipt no longer opens the missing record.',
      limit:
        'Deleting an approved record does not scrub the original wording from chat history. The receipt tracks consistency within the file. It does not authenticate its author.',
    },
  );

  learning(
    'highlight',
    'Source highlights',
    'feature',
    'A highlight ties a normalized page region to a separate image asset. The original crop remains available when zoom changes or a different tutor reads the book.',
    [
      schema('HighlightSchema', 11),
      service(
        'HighlightRepository',
        'async prepare(pageNumber:',
        'HighlightRepository.prepare',
        13,
      ),
      service('HighlightRepository', 'receipt?.(state, id);', 'HighlightRepository.save', 7),
      service(
        'HighlightRepository',
        'delete data.assets[highlight.assetId]',
        'HighlightRepository.delete',
        15,
      ),
      ui('HighlightsPanel', 'async function describe()', 'HighlightsPanel.describe', 15),
    ],
    ['tests/highlights.test.ts', 'e2e/highlights.spec.ts', 'tests/consent.test.ts'],
    {
      user: 'Draw a region and confirm the preview with an optional note, request an exact selection in chat, or approve a suggested highlight.',
      ai: 'The learner may request a description. The result is stored in aiDescription separately from userNote, extractedText and the original pixels.',
      input: 'An active PDF reader, a physical page number and validated relative coordinates.',
      state:
        'Saving writes metadata and crop bytes together. Deletion removes the asset, detaches active chat, note and review links, and marks old receipts removed.',
      guard:
        'The save closure verifies the reader and book again and rejects a second save of the same prepared ID. Updates allow only note and description fields.',
    },
  );

  learning(
    'notes',
    'Learning notes',
    'feature',
    'A saved insight can point back to pages, original highlights and specific messages. The tutor can retrieve a small selection when those references become relevant.',
    [
      schema('LearningNoteSchema'),
      service('LearningNotesRepository', 'function validateInput(', 'validateInput', 14),
      ui('NotesPanel', 'async function propose()', 'NotesPanel.propose', 11),
      service(
        'LearningNotesRepository',
        'state.notes = state.notes.filter(',
        'LearningNotesRepository.delete',
        8,
      ),
      [
        'src/tutor/context.ts',
        'const notes = state.notes',
        'assembleTutorRequest · note selection',
        14,
      ],
    ],
    ['tests/notes.test.ts', 'e2e/notes.spec.ts', 'tests/consent.test.ts'],
    {
      user: 'Save exact text in chat or revise a suggestion. The Notes panel also offers Draft learning note and lets you follow evidence links.',
      ai: 'The dedicated note request places an editable draft in panel state. Saving that draft requires a separate learner action.',
      input:
        'Body up to 20,000 characters, optional title up to 500, and optional page, chat and highlight links.',
      state:
        'Edits preserve record identity. Deleting a note also removes references from reviews and closes saved receipt links.',
      guard:
        'Source pages must be in bounds. Referenced messages and highlights must exist. Repeated links are deduplicated.',
      limit:
        'Ordinary context selects at most six relevant notes. Explicit note IDs and links from the selected review rank ahead of recency.',
    },
  );

  learning(
    'preferences',
    'Tutor preferences',
    'feature',
    'Explicit, book-specific instructions let the learner steer tutoring style. Saved instructions enter ordinary request assembly together.',
    [
      schema('LearnerPreferenceSchema', 6),
      [
        'src/ui/PreferencesPanel.tsx',
        'const preferences = new PreferenceRepository',
        'Preference editor',
        14,
      ],
      service('PreferenceRepository', 'async create(text:', 'PreferenceRepository.create', 16),
      service(
        'PreferenceRepository',
        'const normalized = LearnerPreferenceSchema',
        'PreferenceRepository.update',
        13,
      ),
      [
        'src/tutor/context.ts',
        'preferences: structuredClone(state.preferences)',
        'assembleTutorRequest · preferences',
        6,
      ],
    ],
    ['tests/preferences.test.ts', 'e2e/preferences.spec.ts', 'e2e/consent.spec.ts'],
    {
      user: 'Give the precise preference in chat, or approve a proposed instruction. Later edit or remove it in the Notes sidebar.',
      ai: 'Preferences can influence generated explanations. Whether the model follows an instruction is a behavioral question.',
      state:
        'A preference carries its own ID, book ID, timestamps and up to 2,000 characters. Edits affect future context and preserve its ID.',
      guard:
        'Empty values and exact duplicates fail validation. Deletion detaches conversational receipts.',
      limit:
        'Preferences belong to one book. No subject-wide profile or cross-book preference inheritance is implemented here.',
    },
  );

  learning(
    'practice',
    'Saved exercises',
    'feature',
    'Registering an identified textbook problem creates a practice record with its source and an initially empty attempt list. Discovering the problem during preparation is a separate step.',
    [
      service('practice', 'export async function registerExercise(', 'registerExercise', 16),
      service(
        'practice',
        'const candidates = sourceExercises(',
        'handlePractice · local registration',
        12,
      ),
      service(
        'practice',
        'const records = (state.practice',
        'registerExercise · deduplication',
        12,
      ),
      service('practiceSchema', 'export const PracticeSchema =', 'PracticeSchema', 16),
      [
        'src/bundle/bundle.ts',
        '...(state.practice ? { practice: state.practice }',
        'exportBundle · history',
        3,
      ],
    ],
    practiceTests,
    {
      user: '“Save exercise 1 on page 9” registers a matching question. Retrieve it by number, return to its page or explicitly mark it complete.',
      input:
        'Question number and text, physical page, optional end page and optional linked source solution.',
      guard:
        'The question must occur in PDF text across at most four consecutive pages after whitespace normalization. An attached solution must also occur on its cited page.',
      state:
        'One record per start page and case-insensitive problem number in a book. Version 1 records travel in metadata/history.json.',
      failure:
        'A reused number on the same starting page fails if its text differs. An image-only question can remain unregistered even when OCR helps a tutor discuss it.',
      limit:
        'The saved exercise contract assumes a numbered PDF question. General flashcards or article sentences need a more flexible source identity.',
    },
  );

  n(
    'attempts',
    'practice',
    'Practice attempts',
    'state',
    'The durable evidence is an actual submitted answer. Difficulty and completion are separate learner decisions, each recorded on a different object.',
    [
      service('practice', 'export function recordAttempt(', 'recordAttempt', 16),
      service('practice', 'export function rateAttempt(', 'rateAttempt · completeExercise', 14),
      service('practiceSchema', 'const submitted = new Set<string>()', 'validatePractice', 14),
      [
        'src/tutor/context.ts',
        'const practiceContext = state.practice',
        'assembleTutorRequest · practice',
        12,
      ],
    ],
    [...practiceTests, 'e2e/interactive.spec.ts'],
    {
      user: 'Submit a typed answer or answer a linked quiz, rate difficulty from 1 to 5, and mark the exercise complete independently.',
      input:
        'The saved exercise, answer text and optional user message ID. Linked quiz events use the event summary as the answer.',
      state:
        'An attempt has an ID, answer and time. A rating updates that attempt. The first completion sets completedAt on the exercise.',
      guard:
        'The same user message cannot count as a second submission. A conflicting answer or exercise for an existing message ID fails.',
      ai: 'The ordinary practice projection takes up to four same-page records, exposing question text, count and completion. An answer can still appear as recent conversation or current feedback.',
      limit:
        'No automatic priority change, mastery inference or review scheduling follows a practice answer.',
    },
  );

  n(
    'practice-guard',
    'practice',
    'Solution linking',
    'function',
    'A learner can link an answer page to a saved exercise. The local lookup accepts a single matching numbered label in the cited text.',
    [
      service('practice', 'function sourceSolution(', 'sourceSolution', 10),
      service('practice', 'const answer = sourceSolution(', 'handlePractice · link', 16),
      service('practice', 'if (matches.length !== 1)', 'handlePractice · disambiguation', 6),
    ],
    [...practiceTests, 'tests/answerProtection.test.ts'],
    {
      user: '“Link solution for exercise 1 on page 8” records a reference. “Show solution for exercise 1” reveals the saved text and page.',
      input: 'A unique saved exercise number and the text layer of the specified PDF page.',
      output:
        'A solution with page and text on the selected practice record. Revealing that record is a local turn.',
      failure:
        'Multiple saved exercises with the same number, ambiguous labels or missing text leave the answer unavailable. An existing reference to another page blocks relinking.',
      limit:
        'This command matches labeled answer text on one line. Matching labels cannot establish mathematical correctness. Guided reading also has its own source mapping logic.',
    },
  );

  learning(
    'reviews',
    'Review records',
    'feature',
    'A review records why a topic is worth revisiting and where its supporting evidence lives. Priority drives the next date independently of exercise completion.',
    [
      schema('ReviewItemSchema', 16),
      service('ReviewRepository', 'manualDraft(highlightId?', 'ReviewRepository.manualDraft', 16),
      service(
        'ReviewRepository',
        'async create(value: ReviewProposal',
        'ReviewRepository.create',
        16,
      ),
      ui('ReviewPanel', 'async function start(item:', 'ReviewPanel.start', 16),
    ],
    reviewTests,
    {
      user: 'Create a manual review, edit a tutor suggestion or accept a chat card. Start a due item or practice early from Review.',
      input:
        'Topic, priority from 0 to 1, reason, at least one source page and optional links to highlights, notes and chat.',
      ai: 'Review practice retrieves specific earlier evidence, including referenced older turns. A model can propose a topic, reason and priority.',
      state:
        'Creation initializes an empty history and count zero. A priority edit can move the date without recording a completed review.',
      guard:
        'The repository checks linked IDs and page bounds before writing. The application assigns scheduling fields.',
    },
  );

  n(
    'scheduler',
    'reviews',
    'Review schedule',
    'function',
    'A small deterministic rule converts review priority and a reference time into a due date. A due reminder can be dismissed without changing the schedule.',
    [
      service('scheduler', 'export function intervalDays(', 'intervalDays', 8),
      ['src/learning/clock.ts', 'export const appClock', 'Clock and due-state listeners', 9],
      service('scheduler', 'export function scheduleReview(', 'scheduleReview', 7),
      service('scheduler', 'export function getDueReviews(', 'getDueReviews', 12),
      ui('Practice', 'export function DueReminder(', 'DueReminder', 15),
    ],
    reviewTests,
    {
      input: 'Validated priority and timestamp. Dates use elapsed days of exactly 24 hours.',
      output:
        'Priority ≥ 0.8 gives 1 day, ≥ 0.6 gives 3, ≥ 0.4 gives 7 and ≥ 0.2 gives 14. Lower values leave the item unscheduled.',
      state:
        'Due items have a next date at or before now. The list sorts by earliest date, then descending priority, then ID.',
      user: 'Keep studying hides this reminder for the current book, review ID and due date in the mounted component.',
      limit: 'This rule does not learn intervals from past scores or estimate retention.',
    },
  );

  n(
    'reassessment',
    'reviews',
    'Review reassessment',
    'feature',
    'After a practice prompt, the learner submits an answer and receives an editable priority and reason. Only accepting that assessment advances review history.',
    [
      ui('ReviewPanel', 'async function assess()', 'ReviewPanel.assess', 11),
      ui('ReviewPanel', 'await reviews.reassess(', 'ReviewPanel · Accept reassessment', 9),
      service(
        'ReviewRepository',
        'const nextReviewAt = scheduleReview(',
        'ReviewRepository.reassess',
        16,
      ),
      schema('ReviewEventSchema', 7),
    ],
    reviewTests,
    {
      user: 'Inspect the supporting material, answer, edit the proposed priority or reason, and accept the final assessment.',
      ai: 'The review-practice and review-reassessment requests are different turns. An invalid reassessment leaves scheduling unchanged.',
      state:
        'Acceptance increments reviewCount, sets lastReviewedAt, appends the previous and new priorities and reason, and computes the next date.',
      guard:
        'The repository rejects a missing review, a book switch or a timestamp earlier than the previous review or creation.',
      limit:
        'Reassessment is handled through the Review panel and its own explicit acceptance button. It is excluded from the ordinary memory proposal tool.',
    },
  );

  activity(
    'presentation',
    'Activity dispatch',
    'function',
    'The dispatcher converts validated presentation arguments into a source-bound activity. It separates optional introductory text from the interactive object and the final explanation.',
    [
      interactive(
        'presentation.ts',
        'async dispatch(r: TutorRequest',
        'presentations.dispatch',
        16,
      ),
      interactive(
        'presentation.ts',
        '!r.practiceContext?.some(',
        'presentations · exercise identity',
        16,
      ),
      [
        'src/tutor/tools.ts',
        "if (output && tool?.operation === 'presentation')",
        'runToolLoop · ordered parts',
        8,
      ],
      interactive('presentation.ts', 'export function withParts(', 'withParts', 12),
    ],
    [...activityTests, 'tests/toolTransport.test.ts'],
    {
      input:
        'The current chat request, typed specification, optional intro and, for quizzes, optional saved practice ID.',
      output:
        'The app assigns a fresh ID, current book, PDF page, optional section and originating call ID. The model receives a compact ready result.',
      guard:
        'A linked quiz must match a question in the current practice context by ID, page and exact text. A non-illustrative chart must find its values in the chosen source.',
      failure:
        'A rejected call produces no activity. The tutor can still finish the turn with a text explanation.',
      limit:
        'The tool can place an activity within the current page context. That placement alone does not establish that the textbook contains the generated example.',
    },
  );

  activity(
    'widget',
    'Activity records',
    'schema',
    'The transcript keeps the full declarative specification next to the prose. A restored display can use the original values without contacting the model that proposed them.',
    [
      interactive('contracts.ts', 'export const ComponentSchema =', 'ComponentSchema', 13),
      interactive('contracts.ts', 'export const PartsSchema =', 'PartsSchema', 12),
      interactive(
        'contracts.ts',
        'export function validateInteractions(',
        'validateInteractions',
        16,
      ),
      ['src/domain.ts', 'validateInteractions(state, issue);', 'BundleStateSchema', 4],
    ],
    [...activityTests, 'e2e/flagship.spec.ts'],
    {
      input:
        'Version 1 component identity, tool call ID, book, page, optional section and practice references, and a typed quiz, plot, geometry or chart spec.',
      state:
        'Assistant parts retain display order. The joined text parts must equal the plain message content. Rebuilding a chart or board uses only the saved specification and latest submitted values.',
      guard:
        'A reply can contain up to 13 parts with at most six components and must end in text. Component IDs, call identity, source pages and practice links are cross-checked.',
      failure:
        'Malformed parts, invalid attempts or mismatched exercise links fail state validation before replacement.',
      limit:
        'An unsubmitted control position lives in the renderer. There is no continuous recording of gestures.',
    },
  );

  n(
    'lesson',
    'widget',
    'Lesson renderer',
    'component',
    'MessageContent walks ordered parts and locates the most recent submitted event for each component. Text-only chat still uses the same mathematical prose renderer.',
    [
      interactive('Lesson.tsx', 'if (!message.parts) return', 'MessageContent', 15),
      interactive('Lesson.tsx', 'function Visual(', 'Visual', 15),
      interactive('Lesson.tsx', '<LessonBoundary fallback=', 'Visual · lazy rendering', 12),
      interactive('Lesson.tsx', 'function Activity(props:', 'Activity', 15),
    ],
    ['e2e/interactive.spec.ts', 'e2e/flagship.spec.ts'],
    {
      user: 'Open the cited PDF page, choose an answer, explore a visual or discuss a selected value.',
      input: 'An assistant message, current transcript, submission callback and busy state.',
      state:
        'An IntersectionObserver mounts expensive visuals near the viewport with a 650 px margin. Pending feedback is derived from the last matching user message and its reply.',
      failure:
        'A renderer or chunk loading error falls back to a short textual description. It does not erase the activity from chat.',
      limit: 'A visual can unmount as it scrolls out of range. Values not yet submitted may reset.',
    },
  );

  activity(
    'quiz',
    'Multiple choice',
    'component',
    'An interactive question uses ordinary radio controls. The learner chooses locally, then submits one option for tutor feedback.',
    [
      interactive('contracts.ts', 'export const QuizSchema =', 'QuizSchema', 15),
      interactive('Lesson.tsx', 'function Question(', 'Question', 16),
      interactive(
        'contracts.ts',
        "if (s.kind === 'quiz') return !e.values",
        'validEvent · option identity',
        5,
      ),
    ],
    activityTests,
    {
      input:
        'present_multiple_choice supplies the question and two to six distinct options with short IDs and labels. There is no answer-key field.',
      user: 'The submitted selection remains visible. Try again becomes available once feedback exists. It starts another numbered attempt.',
      output:
        'The chosen ID becomes an interaction. The option label appears in the user-message summary. Only an explicitly linked textbook question also creates a practice attempt.',
      guard:
        'Duplicate labels are checked after normalization. A submitted ID must belong to the displayed options.',
      limit:
        'The app checks that a choice belongs to this question. Tutor feedback supplies an explanation and may be wrong.',
    },
  );

  activity(
    'plot',
    'Function plots',
    'component',
    'A bounded function description becomes numeric samples on a local JSXGraph board. Changing a parameter resamples the curve without a tutor request.',
    [
      interactive('planes.ts', 'export const PlotSchema =', 'PlotSchema', 16),
      interactive('Plane.tsx', 'function drawObjects(', 'drawObjects · curve samples', 16),
      interactive('planes.ts', 'export function validatePlane(', 'validatePlane', 14),
      interactive('Plane.tsx', 'onClick={() => onDiscuss(', 'Plane · explicit discussion', 6),
    ],
    planeTests,
    {
      input:
        'plot_functions accepts one to four named functions of x and up to three declared parameter sliders. Horizontal and vertical ranges default to −5 through 5.',
      user: 'Pan, zoom, reset and change slider values. The legend gives expressions and numeric examples.',
      output:
        'Discuss sends parameter values as an event. The next feedback request includes that event and the originating specification.',
      guard:
        'Each parameter must be used. Slider bounds, increments, initial values and submitted positions are checked against the grid.',
      limit:
        'The same curve can look different at a different zoom. A submitted event captures parameters but omits pan and zoom.',
    },
  );

  activity(
    'geometry',
    'Vector geometry',
    'component',
    'The app computes two-dimensional coordinates before rendering points, arrows, segments and polygons. Derived arrows start at the origin.',
    [
      interactive('planes.ts', 'export function geometryShapes(', 'geometryShapes', 16),
      interactive('planes.ts', "if (r.kind === 'sum')", 'geometryShapes · sum and matrix', 12),
      interactive('planes.ts', 'export const GeometrySchema =', 'GeometrySchema', 16),
      interactive('planes.ts', 'const scale = spec.scale ?', 'planeValues', 11),
      interactive('Plane.tsx', 'const equal = ', 'Graph · equal axes', 15),
    ],
    planeTests,
    {
      input:
        'visualize_vectors accepts up to 12 total objects. Four optional relations can sum earlier vectors or apply a 2 × 2 matrix to one.',
      user: 'Inspect coordinates in the legend and adjust a positive uniform scale up to 10 when a slider is provided.',
      output:
        'The event contains any scale and the last coordinate of each non-polygon shape. Validation recomputes those coordinates.',
      guard:
        'References must resolve to earlier vectors. Duplicate IDs, cyclic references and excessive coordinates fail validation.',
      limit:
        'This is a bounded plane with app-controlled movement. Arbitrary symbolic constructions and independent dragging of each vertex are outside the contract.',
    },
  );

  n(
    'expression',
    'plot',
    'Expression evaluator',
    'function',
    'A small arithmetic parser produces a tree of literals, variables, calls and binary operations. Only numeric coordinates reach the plotting engine.',
    [
      interactive('expression.ts', 'export function parseExpression(', 'parseExpression', 13),
      interactive('expression.ts', 'function check(node:', 'parseExpression · complexity', 12),
      interactive('expression.ts', 'export function evaluate(', 'evaluate', 16),
      interactive('expression.ts', 'for (let i = 0; i <= SAMPLES;', 'sampleCurve', 16),
    ],
    planeTests,
    {
      input:
        'Expressions up to 192 characters, with explicit multiplication, x, declared parameters, constants and allowlisted functions. Trigonometric functions use radians.',
      output:
        'A sample sweep evaluates 641 x positions. Invalid values, distant points and detected pole crossings split the SVG path.',
      guard:
        'The parser limits input to 80 tokens, depth 16 and four powers. Evaluation rejects non-finite results and restricts exponent magnitude to 32.',
      failure:
        'Unknown names and invalid syntax fail before rendering. A real-domain error can instead produce a gap in an otherwise valid curve.',
      limit:
        'Sampling cannot prove continuity or discover every narrow feature between adjacent sample points.',
    },
  );

  activity(
    'chart',
    'Data charts',
    'component',
    'The app maps a small inline dataset into a fixed Vega-Lite design and compiles it for local SVG rendering. The original rows remain inspectable in a table.',
    [
      interactive('chart.ts', 'export const ChartSchema =', 'ChartSchema', 16),
      interactive(
        'presentation.ts',
        "if (c.spec.kind === 'chart' &&",
        'presentations · data provenance',
        11,
      ),
      interactive('ChartView.tsx', 'export function chartSpec(', 'chartSpec', 16),
      interactive('ChartView.tsx', 'export function chartView(', 'chartView', 9),
      interactive('chart.ts', 'export function validateChart(', 'validateChart', 8),
    ],
    activityTests,
    {
      input:
        'present_chart accepts bars with category labels, lines or scatter plots with numeric axes, an optional series and a provenance label. Unspecified data is marked illustrative.',
      user: 'Inspect the data table, select a row locally and choose Discuss chart to share the selected row index.',
      guard:
        'A fixed field mapping, expression interpreter and refusing resource loader restrict execution. The schema caps rows at 500, series at eight, categories at 30 and encoded size at 48 KiB. Tool arguments impose another size limit.',
      failure:
        'If the drawing fails, the data table remains available. A selected row must be an integer inside the dataset.',
      limit:
        'For a claimed textbook transcription or learner dataset, each displayed value must appear in the corresponding text. This cannot verify the row pairings or interpretation.',
    },
  );

  activity(
    'math',
    'Mathematical prose',
    'component',
    'The Markdown renderer protects code spans while recognizing inline and display formulas. KaTeX generates local HTML and accessible MathML for valid mathematics.',
    [
      interactive('MathText.tsx', 'const maxLength = 2048', 'MathText · formula limits', 5),
      interactive('MathText.tsx', 'function protectedSpans(', 'protectedSpans', 14),
      interactive('MathText.tsx', 'const markup = renderToString(', 'Equation', 14),
      interactive('MathText.tsx', 'urlTransform={() =>', 'MathText · inert links and images', 10),
    ],
    activityTests,
    {
      input:
        'Plain message content, ordered text parts, quiz questions and answer labels. Both dollar and bracket delimiters are supported.',
      guard:
        'Only KaTeX output reaches the markup sink. Trust is disabled, macro expansion is bounded and unsupported directives are filtered. Prose links and images become inert text.',
      failure:
        'Malformed or blocked expressions show their original TeX. A message longer than 32,768 characters falls back to plain text.',
      limit:
        'Per render, at most 64 formulas are parsed, with up to 2,048 characters each and 8,192 TeX characters in total. Web citations have a separate link renderer.',
    },
  );

  n(
    'interaction',
    'widget',
    'Submitted interactions',
    'state',
    'An explicit submission appends a user turn and any linked practice attempt together before inference. This preserves the answer when the feedback request fails.',
    [
      service('ChatService', 'const prior = state.chat.filter(', 'ChatService.submit · order', 16),
      service('ChatService', 'if (component.practiceId)', 'ChatService.submit · practice link', 13),
      service('ChatService', 'if (currentUser.interaction)', 'ChatService.runTurn · feedback', 8),
      interactive('contracts.ts', 'export function validEvent(', 'validEvent', 10),
      interactive(
        'contracts.ts',
        'const e = m.interaction;',
        'validateInteractions · restored submissions',
        16,
      ),
    ],
    ['e2e/interactive.spec.ts', 'e2e/flagship.spec.ts', 'tests/practice.test.ts'],
    {
      user: 'Submit answer or Discuss creates a turn. Selecting a radio button, moving a slider or changing a row alone leaves the transcript untouched.',
      input:
        'Component ID, next attempt number, and either an option ID or validated numeric values. The application assigns event ID and timestamp.',
      output:
        'A readable user summary and a versioned event linked to the earlier component. The feedback request contains the original component and this event.',
      guard:
        'A stale reader, unknown component, duplicate attempt, unanswered prior attempt or out-of-grid value prevents a new submission.',
      failure:
        'Retry answer reuses the saved user turn. It does not record another practice attempt. A restored event must match the original activity and its derived summary.',
    },
  );

  // Fresh instructions can produce drafts or invoke an existing local operation.
  observed(
    'commands',
    'invokes',
    'reading',
    'A recognized section instruction enters readingTurn before ordinary tutoring.',
  );
  observed(
    'commands',
    'invokes',
    'practice',
    'handlePractice handles explicit exercise registration, retrieval, submission, rating and solution requests.',
  );
  observed(
    'commands',
    'reads',
    'preferences',
    'Preference lists and numbered edits use the current book’s records.',
  );
  observed(
    'commands',
    'reads',
    'notes',
    'Numbered note instructions resolve against the learner’s actual notes.',
  );
  observed(
    'commands',
    'supports',
    'proposal',
    'A recognized save or edit supplies a draft and the initiating message for a proposal.',
  );
  observed(
    'proposal',
    'depends on',
    'transcript',
    'The original user message must exist before the app can attach a proposal to a reply.',
  );
  observed(
    'consent',
    'validates',
    'proposal',
    'Acceptance rechecks the current revision, source references and any target record.',
  );
  observed(
    'consent',
    'authorizes',
    'notes',
    'The approved action selects creation, revision or deletion of the target note.',
  );
  observed(
    'consent',
    'authorizes',
    'preferences',
    'The accepted instruction is applied by PreferenceRepository.',
  );
  observed(
    'consent',
    'authorizes',
    'reviews',
    'A review draft uses the accepted evidence or falls back to the original page and turn.',
  );
  observed(
    'consent',
    'authorizes',
    'highlight',
    'Approval starts crop preparation and passes the receipt callback to the save step.',
  );
  observed(
    'consent',
    'writes',
    'receipt',
    'Acceptance binds a new authorization ID to this proposal and record inside the target update.',
  );
  observed(
    'receipt',
    'writes',
    'transcript',
    'The callback marks the corresponding proposal saved on the assistant message.',
  );

  // The sidebar and conversational routes share repositories.
  observed(
    'highlight',
    'invokes',
    'crop',
    'Preparation renders the original region before committing any metadata.',
  );
  observed(
    'highlight',
    'invokes',
    'prepare',
    'An explicit description request prepares the selected highlight as evidence.',
  );
  observed(
    'highlight',
    'invokes',
    'runtime',
    'Describe sends that prepared request to the active tutor and keeps its reply separate from the learner’s note.',
  );
  observed(
    'highlight',
    'writes',
    'environment',
    'Saving places the image bytes and highlight metadata in the same book update.',
  );
  observed(
    'highlight',
    'writes',
    'notes',
    'Deletion removes dangling highlight IDs from learning notes.',
  );
  observed(
    'highlight',
    'writes',
    'reviews',
    'Deleting a highlight also detaches its reference from review records.',
  );
  observed(
    'notes',
    'reads',
    'transcript',
    'A note can cite a message only if that ID exists in the conversation.',
  );
  observed(
    'notes',
    'reads',
    'highlight',
    'The repository checks referenced highlight IDs before saving.',
  );
  observed(
    'notes',
    'invokes',
    'chat',
    'Draft learning note requests an editable suggestion through ChatService.',
  );
  observed(
    'notes',
    'writes',
    'environment',
    'A confirmed note is written into the active book’s working state.',
  );
  observed(
    'notes',
    'writes',
    'reviews',
    'Deleting a note also removes the corresponding review links.',
  );
  observed(
    'notes',
    'invokes',
    'receipt',
    'When a note comes from a chat proposal the repository calls the receipt function inside the note transaction.',
  );
  observed(
    'preferences',
    'writes',
    'environment',
    'Preference changes are scoped to the open book and persist through the ordinary state update.',
  );

  observed(
    'practice',
    'reads',
    'pdf',
    'Registration checks normalized question text against the cited PDF pages.',
  );
  observed(
    'practice',
    'invokes',
    'practice-guard',
    'A link-solution instruction requests a unique label match on the specified page.',
  );
  observed(
    'practice',
    'writes',
    'attempts',
    'A submitted textual answer appends an attempt to the selected exercise.',
  );
  observed(
    'practice-guard',
    'reads',
    'pdf',
    'The answer lookup reads the actual text of the learner-specified page.',
  );
  observed(
    'practice-guard',
    'writes',
    'practice',
    'A unique match can attach the solution page and text to a saved problem.',
  );
  observed(
    'practice-guard',
    'supports',
    'answer-guard',
    'A saved answer identifies text and a source page that can be withheld during independent work.',
  );
  observed(
    'attempts',
    'reads',
    'transcript',
    'When a message ID is supplied, state validation checks the reference against the book’s user turns.',
  );
  observed(
    'attempts',
    'writes',
    'environment',
    'The environment stores answers and any later difficulty ratings on the existing exercise.',
  );
  observed(
    'reviews',
    'reads',
    'notes',
    'A manual review starts with links to notes citing the current page.',
  );
  observed('reviews', 'reads', 'transcript', 'Manual drafts can cite up to eight recent messages.');
  observed(
    'reviews',
    'reads',
    'highlight',
    'The repository checks linked highlights before saving a review.',
  );
  observed(
    'reviews',
    'invokes',
    'scheduler',
    'Creation and changes of priority call scheduleReview to calculate the next date.',
  );
  observed(
    'reviews',
    'invokes',
    'review-context',
    'Starting a review retrieves the original evidence associated with its ID.',
  );
  observed(
    'reviews',
    'invokes',
    'chat',
    'The Review panel can request either a new topic or a practice prompt for an existing item.',
  );
  observed(
    'reviews',
    'writes',
    'environment',
    'ReviewRepository stores source links, priority, dates and review history with the current book.',
  );
  observed(
    'scheduler',
    'reads',
    'reviews',
    'Due selection uses stored dates, priorities and IDs to build a stable ordered list.',
  );
  observed(
    'reassessment',
    'invokes',
    'chat',
    'Submitting a review answer requests a proposed priority and reason for that item.',
  );
  observed(
    'reassessment',
    'invokes',
    'scheduler',
    'The accepted priority and review time determine the next date.',
  );
  observed(
    'reassessment',
    'writes',
    'reviews',
    'Acceptance increments the count and appends a before-and-after event to that item.',
  );

  // An assistant lesson part and its submitted event remain separate transcript entries.
  observed(
    'presentation-tools',
    'invokes',
    'presentation',
    'Each chat-only teaching tool routes completed arguments to its typed dispatcher.',
  );
  observed(
    'presentation',
    'validates',
    'quiz',
    'The quiz schema checks question, option count, identifiers and distinct labels.',
  );
  observed(
    'presentation',
    'validates',
    'plot',
    'Function specifications must pass parameter and expression checks before display.',
  );
  observed(
    'presentation',
    'validates',
    'geometry',
    'Vector specifications must pass shape, coordinate and reference checks before display.',
  );
  observed(
    'presentation',
    'validates',
    'chart',
    'For a claimed transcription the dispatcher checks each row value against the declared text source.',
  );
  observed(
    'presentation',
    'reads',
    'practice',
    'A linked quiz requires an exact question, page and ID in the projected exercise list.',
  );
  observed(
    'presentation',
    'writes',
    'widget',
    'An accepted call builds a versioned part with an app-assigned identity and current source.',
  );
  observed(
    'widget',
    'depends on',
    'transcript',
    'The assistant message carries the ordered activity parts alongside its plain text.',
  );
  observed(
    'lesson',
    'reads',
    'widget',
    'The renderer dispatches each typed part according to its recorded specification.',
  );
  observed(
    'lesson',
    'reads',
    'transcript',
    'The most recent matching submission and any reply determine visible values and retry state.',
  );
  observed(
    'lesson',
    'renders',
    'quiz',
    'A multiple-choice part becomes a Question with radio controls.',
  );
  observed(
    'lesson',
    'renders',
    'plot',
    'A plot part mounts an interactive plane as it approaches the viewport.',
  );
  observed(
    'lesson',
    'renders',
    'geometry',
    'A geometry part uses the plane renderer with equal coordinate units.',
  );
  observed(
    'lesson',
    'renders',
    'chart',
    'A chart part mounts a lazy-loaded chart with a supporting data table.',
  );
  observed(
    'lesson',
    'renders',
    'math',
    'Both unstructured messages and individual text parts use MathText.',
  );
  observed(
    'quiz',
    'renders',
    'math',
    'The question and its options can contain locally typeset formulas.',
  );
  observed(
    'quiz',
    'invokes',
    'interaction',
    'Submit answer sends the selected option ID and next attempt number.',
  );
  observed(
    'plot',
    'invokes',
    'expression',
    'The plotting code samples the parsed expressions using current parameter values.',
  );
  observed(
    'plot',
    'invokes',
    'interaction',
    'Discuss submits current parameters after local exploration.',
  );
  observed(
    'geometry',
    'invokes',
    'interaction',
    'Discuss submits the scale and derived shape coordinates.',
  );
  observed(
    'chart',
    'invokes',
    'interaction',
    'Discuss chart identifies a selected row by its index.',
  );
  observed(
    'interaction',
    'reads',
    'widget',
    'The submission must match an existing specification and its permitted options or value ranges.',
  );
  observed(
    'interaction',
    'writes',
    'transcript',
    'A valid event becomes a user turn with a readable summary before inference begins.',
  );
  observed(
    'interaction',
    'writes',
    'attempts',
    'Only a quiz bound to an existing exercise also records an answer in practice history.',
  );
  observed(
    'interaction',
    'invokes',
    'chat',
    'After persistence ChatService prepares a feedback turn using the original activity and the new event.',
  );
}
