// Conceptual containment is a reading aid. Actual dependency claims are separate edges.
export const groups = [
  [
    'workspace',
    'Workspace',
    'React mounts the PDF and conversation side by side. A collapsible sidebar switches management tasks without changing the book.',
    'ui/Workspace.tsx',
    'export function Workspace',
    'workspace',
    ['panels', 'composer', 'settings'],
  ],
  [
    'reader',
    'Source & reading',
    'Follow a physical page from PDF.js through navigation, local mapping and a resumable study cursor. Derived text supplements the original.',
    'reading/service.ts',
    'export class ReadingService',
    'reading',
    ['pdf', 'map', 'reading'],
  ],
  [
    'tutor',
    'Tutor engine',
    'A message passes through local commands or a source-grounded request. Only completed, scoped tool calls can return app-owned results.',
    'learning/ChatService.ts',
    'export class ChatService',
    'tutor',
    ['chat', 'context', 'tools'],
  ],
  [
    'learning',
    'Learning memory',
    'Standalone evidence belongs to its book. Subjects have a distinct registry for approved cross-source observations. A reading position is never a mastery judgment.',
    'learning/consent.ts',
    'export class ConsentService',
    'consent',
    ['highlight', 'notes', 'reviews'],
  ],
  [
    'activities',
    'Interactive lessons',
    'Typed lesson parts become local controls. Submitting an answer creates a new event and can request feedback.',
    'interactive/contracts.ts',
    'export const SpecSchema',
    'interactive',
    ['quiz', 'plot', 'chart'],
  ],
  [
    'storage',
    'Local storage',
    'Validated snapshots go to IndexedDB. The portable ZIP preserves the PDF, original crops, chat and study records without a provider session.',
    'persistence/WorkingRepository.ts',
    'export class WorkingRepository',
    'persistence',
    ['database', 'bundle', 'schema'],
  ],
  [
    'providers',
    'Model connections',
    'Tutor, document extraction and optional search use separate permissions. The loopback runtime owns credentials and protocol translation.',
    '../server/plugin.ts',
    'export function createProviderMiddleware',
    'providers',
    ['adapters', 'extraction', 'search'],
  ],
];
export const routes = [
  [
    'question',
    'Ask the tutor',
    'An ordinary question about a page with usable text, sent to an active remote tutor. Local commands follow a separate path.',
    [
      ['composer', 'Type a question with an optional passage.', 'Input'],
      ['chat', 'Capture the active reader and page, then queue the turn.', 'Browser'],
      ['transcript', 'Save the user message before attempting inference.', 'IndexedDB'],
      ['commands', 'No local command matches this question.', 'Browser'],
      ['prepare', 'Check the requested purpose and visual route.', 'Browser'],
      ['context', 'Select source, conversation and learning evidence.', 'Projection'],
      ['extraction', 'Use the embedded text without another image request.', 'Source'],
      ['runtime', 'Check the selected session and cancellation signal.', 'Session'],
      ['gateway', 'Accept a same-origin request with a temporary handle.', 'Loopback'],
      [
        'adapters',
        'Send instructions, selected context and available tools to the model.',
        'Model I/O',
      ],
      ['response', 'Normalize and validate the completed result.', 'Validation'],
      ['transcript', 'Append a reply linked to its user message.', 'IndexedDB'],
      ['composer', 'Render the saved conversation.', 'Output'],
    ],
  ],
  [
    'diagram',
    'Ask about a diagram',
    'A text tutor uses a separate vision endpoint. This trace follows a cache miss on a page without a protected answer. The recorded tests used a simulated endpoint.',
    [
      ['page-view', 'Display the original PDF page.', 'PDF'],
      ['composer', 'Ask the tutor to interpret the diagram.', 'Input'],
      ['chat', 'Save the prompt and its source page.', 'IndexedDB'],
      ['prepare', 'Detect the visual request and read the selected route.', 'Browser'],
      ['context', 'Assemble the text context and check for protected solutions.', 'Projection'],
      ['extraction-cache', 'Check for a matching reading or a job already in progress.', 'Memory'],
      ['extraction', 'Render the page at 1.5× or use the original selected crop.', 'Pixels'],
      ['visual-endpoint', 'Request a separate interpretation of this image.', 'Vision'],
      ['extraction-cache', 'Cache the labeled reading and uncertainty warning.', 'Memory'],
      ['prepare', 'Use the derived text and withhold the image from the text tutor.', 'Projection'],
      ['runtime', 'Ask the primary tutor to explain the derived evidence.', 'Model I/O'],
      ['chat', 'Prefix the reply with the extraction method, page and warning.', 'Validation'],
      ['transcript', 'Store the explanation and provenance together.', 'IndexedDB'],
    ],
  ],
  [
    'section',
    'Read a section',
    'Start a new section, prepare a bounded batch and let the learner decide when to finish.',
    [
      ['reading-bar', 'Choose Read forward or type a range in chat.', 'Input'],
      ['commands', 'Recognize the fresh instruction locally.', 'Browser'],
      ['reading', 'Start one cancellable preparation job.', 'Session'],
      ['boundary', 'Resolve an explicit range, mapped section or provisional extent.', 'Source'],
      ['checkpoint', 'Save the active section and starting cursor.', 'IndexedDB'],
      ['extraction', 'Read a source page through the selected route.', 'Source'],
      ['mapping', 'Collect local markers and exercise candidates.', 'Browser'],
      ['evidence', 'Optionally request a typed page map without learner history.', 'Optional AI'],
      ['checkpoint', 'Persist each completed page and any pause.', 'IndexedDB'],
      ['reading-bar', 'Inspect the evidence, move the cursor or finish deliberately.', 'Output'],
    ],
  ],
  [
    'save',
    'Save an observation',
    'An inferred insight passes through a learner decision. Dismissing the proposal leaves the conversation intact without creating a note.',
    [
      ['chat', 'Discuss a concept. The transcript records this exchange.', 'Input'],
      ['policy', 'Ask for concrete evidence and discourage broad inferences.', 'Instruction'],
      ['memory-tool', 'The model offers a draft through propose_memory.', 'Tool'],
      ['proposal', 'Bind the draft and source to this conversation.', 'Pending'],
      ['consent', 'Accept the current revision and recheck the evidence.', 'Decision'],
      ['notes', 'Prepare the approved note through its repository.', 'Record'],
      ['receipt', 'Commit a receipt and the record in one update.', 'Atomic write'],
      ['context', 'A later relevant turn may retrieve the note.', 'Reuse'],
    ],
  ],
  [
    'exercise',
    'Work an exercise',
    'Choose a mapped problem, ask for a hint and submit an answer. Registering the problem and recording the attempt are separate actions.',
    [
      ['mapping', 'Find numbered questions within a study page.', 'Source'],
      [
        'answers',
        'Check possible answer pages and retain only a unique verified solution.',
        'Validation',
      ],
      ['commands', 'Recognize the learner’s request to practice the mapped question.', 'Input'],
      [
        'practice',
        'Recheck the original question and any linked solution before saving.',
        'Record',
      ],
      [
        'answer-guard',
        'For a hint request, withhold recognized solutions and revealing images.',
        'Projection',
      ],
      ['runtime', 'Ask the tutor for a hint using the filtered request.', 'Model I/O'],
      ['commands', 'Match a fresh answer submission to the saved exercise.', 'Input'],
      ['attempts', 'Record the answer. A later rating can add difficulty.', 'Evidence'],
      ['working', 'Save the updated book. Completion remains separate.', 'IndexedDB'],
    ],
  ],
  [
    'activity',
    'Explore a plot',
    'A tool-assisted explanation leads to local exploration and a second turn when the learner requests feedback.',
    [
      ['tools', 'Receive a complete plot_functions call.', 'Tool'],
      ['expression', 'Check the function grammar and declared parameters.', 'Validation'],
      ['presentation', 'Bind the validated component to the active book and page.', 'Browser'],
      ['tools', 'Return a compact component receipt for the model’s continuation.', 'Tool'],
      ['widget', 'Save the validated specification with the assistant message.', 'Portable'],
      ['plot', 'Move a slider without making a request.', 'Local only'],
      ['interaction', 'Choose to discuss the selected values.', 'Submit'],
      ['chat', 'Save a submission event before requesting feedback.', 'IndexedDB'],
      ['runtime', 'Ask the tutor about the component and submitted values.', 'Model I/O'],
      ['transcript', 'Retain the linked answer alongside the submission.', 'IndexedDB'],
    ],
  ],
  [
    'history',
    'Restore previous study',
    'Open a portable document in a clean browser without a connected model. The importer checks the source before replacing the active book.',
    [
      ['app', 'Choose Open Learning State.', 'Input'],
      ['restore', 'Inspect ZIP limits, manifest pointers and the section inventory.', 'Validation'],
      ['schema', 'Validate the candidate state and cross-record references.', 'Validation'],
      ['pdf', 'Open a temporary reader to verify identity and embedded evidence.', 'Source'],
      ['restore', 'Close the temporary reader and verify the crop assets.', 'Validation'],
      ['environment', 'Queue replacement of the active book with the validated data.', 'Browser'],
      ['pdf', 'Create the working reader from the original PDF bytes.', 'Runtime'],
      ['working', 'Write the snapshot and active pointer in one transaction.', 'IndexedDB'],
      ['environment', 'Publish the saved snapshot and release the prior reader.', 'Browser'],
      ['lesson', 'Render saved activities without replaying submissions.', 'Output'],
      ['checkpoint', 'Continue from recorded coverage on request.', 'Reuse'],
    ],
  ],
  [
    'review',
    'Revisit a topic',
    'Practice a due item, then decide whether to accept a proposed reassessment. A prompt and an assessment use separate tutor turns.',
    [
      ['scheduler', 'Order due items by date, priority and ID.', 'Browser'],
      ['reviews', 'Choose a due item.', 'Input'],
      ['review-context', 'Retrieve linked pages, crops, notes and chat.', 'Projection'],
      ['runtime', 'Ask the tutor for a practice prompt.', 'Model I/O'],
      ['reviews', 'Submit a response to the practice prompt.', 'Input'],
      ['runtime', 'Request a reassessment tied to the selected review.', 'Model I/O'],
      [
        'reassessment',
        'Inspect or edit the proposed reason and priority, then accept.',
        'Decision',
      ],
      [
        'scheduler',
        'Apply the priority interval to UTC time or leave the item unscheduled.',
        'Browser',
      ],
      ['working', 'Persist the review and event history.', 'IndexedDB'],
    ],
  ],
  [
    'web',
    'Look up a public topic',
    'A single opt-in Brave lookup with usable sources. The retrieval service and ordinary tutor receive different inputs. The recorded tests used simulated search results.',
    [
      ['composer', 'Review the public query and explicitly confirm.', 'Input'],
      ['search-guard', 'Reject sensitive patterns and copied passages.', 'Validation'],
      ['transcript', 'Save the approved search as a user turn.', 'IndexedDB'],
      ['context', 'Prepare the tutor context separately from the public query.', 'Projection'],
      ['search-tool', 'Bind search_web to the approved topic and result limit.', 'Tool'],
      ['brave', 'Send a minimized query through the loopback adapter.', 'Retrieval'],
      ['search', 'Normalize returned evidence and isolate the retrieval result.', 'Browser'],
      ['runtime', 'Ask the tutor to explain the sources alongside the textbook.', 'Model I/O'],
      ['transcript', 'Append the answer and web evidence to the original question.', 'IndexedDB'],
      ['citations', 'Display the saved links, excerpts and tutor explanation.', 'Output'],
    ],
  ],
  [
    'export',
    'Export a learning file',
    'Build a portable snapshot without provider credentials or transient caches.',
    [
      ['app', 'Choose Save Learning State.', 'Input'],
      ['environment', 'Wait for pending changes and take a consistent snapshot.', 'Snapshot'],
      ['schema', 'Validate the book and related records.', 'Validation'],
      ['bundle', 'Encode original assets, JSON and ordered JSONL in a ZIP.', 'Archive'],
      ['app', 'Download the .autodidaction document.', 'File'],
    ],
  ],
];
export const principles = [
  [
    'canonical',
    'Teach from the original',
    'D057',
    'The PDF remains the reference even when text is derived.',
    'Canonical crops and book identity are enforced in code. Whether the model explains a diagram faithfully is still a judgment.',
    ['pdf', 'identity', 'crop', 'extraction', 'policy'],
  ],
  [
    'owned',
    'Own the learning file',
    'D058',
    'A study session must remain accessible without the original service.',
    'The importer validates before replacement. Browser quotas and the learner’s backup habits still determine durability.',
    ['bundle', 'restore', 'working', 'database'],
  ],
  [
    'permission',
    'Ask before saving an inference',
    'D046',
    'A proposal can be archived without becoming approved memory.',
    'Revision checks are mechanical. The usefulness and sensitivity of a suggestion depend on the tutor.',
    ['consent', 'proposal', 'receipt', 'notes', 'policy'],
  ],
  [
    'agency',
    'Separate progress from mastery',
    'D052',
    'Preparation, exposure, submission and understanding describe different events.',
    'The app stores attempts and explicit completion separately. It has no independent model of mastery.',
    ['checkpoint', 'attempts', 'reviews', 'scheduler'],
  ],
  [
    'choice',
    'Keep providers replaceable',
    'D047',
    'Protocol, entitlement and chosen model have separate constraints.',
    'Adapters share a contract. A text probe cannot establish tool or vision support.',
    ['capability', 'adapters', 'runtime', 'gateway'],
  ],
  [
    'limits',
    'Bound machine authority',
    'D049',
    'The model can propose only registered operations.',
    'Tool validation and scoped calls are code boundaries. Resistance to a misleading explanation still depends on model behavior.',
    ['tools', 'search-tool', 'policy', 'presentation'],
  ],
  [
    'private',
    'Minimize external disclosure',
    'D055',
    'Search requires its own authorization and a narrow query.',
    'Exact confirmation and a fixed transport limit disclosure. Heuristics cannot recognize every personal phrase.',
    ['search-guard', 'brave', 'native', 'citations'],
  ],
  [
    'continuity',
    'Keep the conversation visible',
    'D043',
    'Reading and discussion share one workspace.',
    'Layout and state preserve the draft across panel changes. On phones a dialog trades simultaneous visibility for space.',
    ['panels', 'composer', 'app'],
  ],
  [
    'safe-lesson',
    'Prefer declarative lessons',
    'D054',
    'A compact specification describes an interaction. Trusted components perform it.',
    'Validation restricts expressions and data. Sampling can miss narrow features and a valid specification can still teach a wrong idea.',
    ['widget', 'expression', 'chart', 'plot', 'interaction'],
  ],
];
export const questions = [
  [
    'meaning',
    'What counts as learning?',
    'Count an attempt',
    'Easy to audit, but guessing can look productive.',
    'Require a reflection',
    'Richer evidence costs attention and requires scoped consent.',
    ['practice', 'attempts', 'scheduler', 'notes'],
  ],
  [
    'remember',
    'When should a remark become memory?',
    'Keep a transcript only',
    'Preserves nuance but buries older observations outside the prompt window.',
    'Offer a typed proposal',
    'Makes evidence retrievable at the cost of more decision points.',
    ['transcript', 'history-window', 'proposal', 'consent'],
  ],
  [
    'specific',
    'Which observations need structure?',
    'Keep free-form notes',
    'Preserves the learner’s own phrasing. Harder to compare or aggregate.',
    'Add optional categories',
    'Better filtering, with a migration and a risk of false precision.',
    ['notes', 'schema', 'context'],
  ],
  [
    'budget',
    'How much context is enough?',
    'Prefer recency',
    'Simple and predictable. A relevant exchange can fall outside the window.',
    'Rank by topic and source',
    'Could rescue old evidence but introduces ranking errors and disclosure risk.',
    ['history-window', 'context', 'map', 'review-context'],
  ],
  [
    'authority',
    'Where should the model have discretion?',
    'Use exact command patterns',
    'Precise authorization with limited paraphrase coverage.',
    'Interpret intent, then preview',
    'More flexible language introduces an inference round and requires a fresh decision.',
    ['commands', 'tools', 'consent', 'policy'],
  ],
  [
    'surface',
    'When is a control better than chat?',
    'Describe a transformation',
    'Works on text-only routes. Exploring many values costs repeated turns.',
    'Ship a constrained control',
    'Local exploration becomes fast. Requires renderer and archive compatibility.',
    ['plot', 'widget', 'interaction', 'chat'],
  ],
  [
    'scope',
    'When should an insight cross books?',
    'Copy a note per book',
    'No new identity boundary. Copies can diverge.',
    'Reference a shared subject',
    'Subjects can reuse a permitted observation through a linked concept. A correction changes which wording the tutor can receive.',
    ['identity', 'notes', 'schema', 'bundle', 'gg-concepts', 'gg-tutor', 'gg-notes'],
  ],
  [
    'granularity',
    'How small should a concept be?',
    'Use a section',
    'Stable boundaries are easy to explain but can mix several skills.',
    'Use learner-named concepts',
    'Finer retrieval is possible, with duplicate names and ambiguity to resolve.',
    ['boundary', 'map', 'reviews', 'context'],
  ],
  [
    'compute',
    'Which work can skip inference?',
    'Try local matching first',
    'Fast, reproducible and private for digital text. Complex layouts may be missed.',
    'Ask a vision model first',
    'Potentially richer readings expose more source pixels and increase latency.',
    ['mapping', 'extraction', 'evidence', 'visual-endpoint'],
  ],
  [
    'forget',
    'What should deletion mean?',
    'Remove the canonical record',
    'Existing links can be cleaned while chat still contains the original wording.',
    'Offer a linked redaction pass',
    'More control over disclosure, but modifying historical evidence and prior exports is difficult.',
    ['notes', 'transcript', 'clear', 'bundle'],
  ],
];
export default function guide(n, e) {
  const ref = (file, anchor, symbol = anchor, lines = 8) => [file, anchor, symbol, lines];
  n(
    'desktop',
    null,
    'AutoDidaction Desktop',
    'system',
    'Study a standalone PDF with the tutor or open Subjects to connect books, articles and practice. Switch on GlossaryGarden to follow the subject workflows.',
    [
      ref('src/main.tsx', 'ReactDOM.createRoot', 'createRoot'),
      ref('phase2_harness/GOALS.md', '## Product goal', 'Product goal'),
    ],
    ['e2e/flagship.spec.ts', 'e2e-production/smoke.spec.ts'],
    {
      user: 'Read, discuss, practice and carry a book’s learning history to another browser.',
      ai: 'A selected tutor receives a purpose-specific projection. The offline mock uses deterministic examples.',
      limit:
        'This map follows the Desktop repository. A static hosting site can display this guide, but cannot run the tutor middleware.',
    },
  );
  for (const [id, label, summary, file, anchor, test, featured] of groups) {
    const path = file.startsWith('../') ? file.slice(3) : 'src/' + file;
    n(
      id,
      id === 'providers' ? 'tutor' : 'desktop',
      label,
      'subsystem',
      summary,
      [ref(path, anchor, anchor.split(' ').at(-1))],
      [test === 'persistence' ? 'tests/persistence.test.ts' : 'e2e/' + test + '.spec.ts'],
      { featured },
    );
  }
  e(
    'serialize-input',
    'transforms',
    'context',
    'tutorContent encodes the request as JSON and collects distinct images separately.',
    'observed',
  );
  e(
    'presentation',
    'transforms',
    'widget',
    'Validated arguments are bound to the current book and page as a versioned component.',
    'observed',
  );
  e(
    'panels',
    'implements',
    'principle-continuity',
    'Workspace keeps the reader and tutor mounted in the same layout.',
    'inferred',
  );
  e(
    'consent',
    'implements',
    'principle-permission',
    'Acceptance rechecks the preview inside the domain write.',
    'inferred',
  );
  e(
    'restore',
    'implements',
    'principle-owned',
    'A validated archive can supply all required book state.',
    'inferred',
  );
  for (const [id, label, summary, steps] of routes) {
    n('journey-' + id, 'desktop', label, 'journey', summary, [], ['e2e/flagship.spec.ts'], {
      steps,
      status: 'verified',
      basis: 'inferred',
    });
    // A single component can serve more than one purpose in the same journey.
    // Retain all those roles on its one support edge as well as the ordered trace.
    const roles = new Map();
    for (const [step, caption] of steps) roles.set(step, [...(roles.get(step) ?? []), caption]);
    for (const [step, captions] of roles)
      e(step, 'supports', 'journey-' + id, captions.join(' '), 'inferred');
  }
  for (const [id, label, d, summary, limit, targets] of principles) {
    n(
      'principle-' + id,
      'desktop',
      label,
      'principle',
      summary,
      [ref('phase2_harness/DECISIONS.md', '## ' + d + ' ', d, 7)],
      [],
      { limit, targets, basis: 'inferred', status: 'principle' },
    );
    targets.forEach((t) => e('principle-' + id, 'constrains', t, summary, 'inferred'));
  }
  // Systems affected by each hypothesis within the broader question.
  const impact = {
    meaning: [
      ['practice', 'attempts', 'scheduler'],
      ['attempts', 'notes'],
    ],
    remember: [
      ['transcript', 'history-window'],
      ['proposal', 'consent'],
    ],
    specific: [
      ['notes', 'context'],
      ['notes', 'schema', 'context'],
    ],
    budget: [
      ['history-window', 'context'],
      ['context', 'map', 'review-context'],
    ],
    authority: [
      ['commands', 'consent'],
      ['tools', 'policy', 'consent'],
    ],
    surface: [['chat'], ['plot', 'widget', 'interaction']],
    scope: [
      ['identity', 'notes', 'bundle'],
      ['identity', 'gg-concepts', 'gg-tutor', 'gg-notes'],
    ],
    granularity: [
      ['boundary', 'map'],
      ['reviews', 'context'],
    ],
    compute: [
      ['mapping', 'extraction'],
      ['visual-endpoint', 'evidence'],
    ],
    forget: [['notes'], ['notes', 'transcript', 'clear', 'bundle']],
  };
  for (const [id, label, a, aa, b, bb, targets] of questions) {
    n(
      'ask-' + id,
      'desktop',
      label,
      'question',
      'Compare two possible directions and inspect the systems that would change.',
      [],
      [],
      {
        impact: impact[id],
        options: [
          [a, aa],
          [b, bb],
        ],
        targets,
        status: 'question',
        basis: 'inferred',
      },
    );
    targets.forEach((t) => e('ask-' + id, 'questions', t, label, 'inferred'));
  }
  for (const [d, current, label, why, target] of [
    [
      'D034',
      'D043',
      'Reader-first layout',
      'The current desktop pairs the PDF with a persistent conversation.',
      'panels',
    ],
    [
      'D033',
      'D048',
      'Digital PDFs only',
      'Bounded OCR and vision support now exist. Scanned exercises still require source verification.',
      'extraction',
    ],
    [
      'D010',
      'D045',
      'Only authored preferences',
      'A tutor may propose a preference. Saving still requires learner authorization.',
      'preferences',
    ],
  ]) {
    n(
      'past-' + d.toLowerCase(),
      'desktop',
      label,
      'historical',
      why,
      [d, current].map((k) => ref('phase2_harness/DECISIONS.md', '## ' + k + ' ', k, 6)),
      [],
      { status: 'historical', targets: [target], basis: 'inferred' },
    );
    e('past-' + d.toLowerCase(), 'conflicts with', target, why, 'inferred');
  }
}
