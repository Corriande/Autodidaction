// Standalone textbook workflow. Literal anchors are resolved when the atlas is built.
export default function readerAtlas(n, e) {
  const app = 'src/ui/App.tsx',
    tutor = 'src/ui/TutorPanel.tsx',
    panel = 'src/ui/Workspace.tsx';
  const env = 'src/app/Environment.ts',
    pdf = 'src/reader/PdfReader.ts',
    view = 'src/ui/PdfView.tsx';
  const source = 'src/source/sourceMap.ts',
    crops = 'src/reader/crop.ts',
    domain = 'src/domain.ts';
  const service = 'src/reading/service.ts',
    boundary = 'src/reading/boundary.ts',
    mapping = 'src/reading/mapping.ts';
  const prep = 'src/reading/prepare.ts',
    section = 'src/reading/schema.ts',
    commands = 'src/reading/commands.ts';
  const bar = 'src/ui/ReadingBar.tsx',
    guard = 'src/reading/context.ts';
  const store = 'src/persistence/WorkingRepository.ts',
    db = 'src/persistence/database.ts';
  const chat = 'src/learning/ChatRepository.ts',
    bundle = 'src/bundle/bundle.ts';
  const unit = (name) => 'tests/' + name + '.test.ts';
  const browser = (name) => 'e2e/' + name + '.spec.ts';

  n(
    'app',
    'workspace',
    'Desktop entry',
    'Component',
    'React mounts App at the document root. App observes the active environment, coordinates file operations and passes the same book and selection to the reader, sidebar and tutor.',
    [
      ['src/main.tsx', 'ReactDOM.createRoot', 'ReactDOM.createRoot', 5],
      [app, 'export function App()', 'App', 8],
      [app, 'void environment.hydrate();', 'App · hydration', 10],
      [app, 'async function openBundle(', 'openBundle', 12],
      [app, '<TutorPanel', 'App · shared selection', 12],
      ['src/ui/errors.ts', 'export function userError(', 'User-facing validation errors', 7],
    ],
    [browser('workspace'), browser('persistence'), browser('canonical')],
    {
      user: 'Open a PDF or restore a saved study document. Follow a saved highlight back to its original page, or inspect a note from chat.',
      state:
        'The page and zoom belong to the book. A pending rectangle, selected passage, focused message and active sidebar tab are transient UI state.',
      guard: 'A candidate archive must finish importing before App calls Environment.replace.',
      failure:
        'A rejected file operation appears in the shared error banner. The prior book remains available.',
    },
  );
  n(
    'panels',
    'workspace',
    'Study workspace',
    'Component',
    'Workspace arranges a collapsible library, the PDF and the tutor. The five library panels stay mounted when the active tab changes.',
    [
      [panel, 'const [sidebar, setSidebar]', 'Workspace · split state', 13],
      [panel, 'onKeyDown={(e)', 'Workspace · keyboard resizing', 8],
      [panel, 'className="library-body"', 'Workspace · panel slots', 12],
      [tutor, '<button className="mobile-only primary"', 'TutorPanel · phone dialog', 11],
    ],
    [browser('workspace'), browser('tutor')],
    {
      user: 'Drag a separator or focus it and press the left or right arrow. On phones, Open tutor brings the conversation into a dialog.',
      input:
        'App supplies sidebar content by name and passes the reading surface and conversation as two children.',
      state:
        'Panel proportions and collapsed state are held in React. They are absent from the portable document.',
      limit:
        'A narrow viewport changes the layout. The mobile tests simulate screen size and touch in Chrome.',
    },
  );
  n(
    'composer',
    'workspace',
    'Tutor conversation',
    'Component',
    'TutorPanel displays the archived turns, pending choices and activity controls. It distinguishes a regular question, a reading command, a search preview and an activity submission.',
    [
      [tutor, 'async function send(command?', 'TutorPanel.send', 14],
      [tutor, 'await chatService.send(', 'TutorPanel · question inputs', 13],
      [tutor, 'const submit = useCallback', 'TutorPanel.submit', 12],
      [tutor, 'data.state.chat.map((message)', 'TutorPanel · transcript', 16],
      [tutor, 'async function confirmSearch()', 'TutorPanel.confirmSearch', 12],
    ],
    [browser('chat'), browser('workspace'), browser('search'), browser('interactive')],
    {
      user: 'Ask about a selected passage or highlight, stop an answer, retry a failed turn, respond to a proposal or submit an activity.',
      ai: 'The model receives a request assembled downstream. Rendered history can be much longer than the model context.',
      input:
        'Typed question, selected text and rectangle, highlight ID and optional image request. Reading controls send a dedicated command with no attached selection.',
      state:
        'The draft belongs to this mounted panel. A completed response clears the submitted text only if the learner has not edited it.',
      failure: 'A question with no recorded answer can be retried by its existing message ID.',
      limit:
        'The transcript iterates over the full chat array. Long documents can increase rendering costs.',
    },
  );
  n(
    'settings',
    'workspace',
    'Model settings',
    'Component',
    'The Models panel hosts separate controls for the primary tutor, document extraction and optional web search. Applying a connection and testing it are distinct actions.',
    [
      [app, 'Models: (', 'App · Models panel', 9],
      ['src/ui/ProviderSettings.tsx', 'async function test()', 'ProviderSettings.test / apply', 13],
      [
        'src/ui/ExtractionSettings.tsx',
        'const result = await extraction.test',
        'ExtractionSettings.apply',
        14,
      ],
      [
        'src/ui/SearchSettings.tsx',
        'async function configure(action:',
        'SearchSettings.configure',
        16,
      ],
    ],
    [browser('providers'), browser('extraction'), browser('search')],
    {
      user: 'Choose the tutor first. Configure separate transcription or visual interpretation when needed. Select and apply a search route independently.',
      output:
        'The selected tutor is activated in the runtime. The other two forms update their respective connection services.',
      guard:
        'The tutor text probe establishes a text response only. Image extraction and search use their own explicit sample operations.',
      limit:
        'Declared capability, successful probe and successful operation on a particular textbook are different levels of evidence.',
    },
  );
  n(
    'page-view',
    'workspace',
    'Page canvas',
    'Component',
    'PdfView aligns a canvas, selectable PDF.js text and the saved highlight overlay. A resize re-renders the page at its new display scale.',
    [
      [view, 'const observer = new ResizeObserver', 'PdfView · resize', 8],
      [view, 'const scale = Math.max', 'PdfView · viewport', 13],
      [view, 'layer = new TextLayer', 'PdfView · selectable text', 14],
      [view, 'function capture()', 'PdfView.capture', 16],
      ['src/ui/HighlightLayer.tsx', 'onPointerUp={(e)', 'HighlightLayer · pointer release', 14],
    ],
    [browser('reader'), browser('highlights'), unit('reader')],
    {
      user: 'Browse pages, zoom, select text, draw a rectangle or open an existing highlight from its handle.',
      input:
        'Current PDF, one-based physical page, user zoom, viewport width and screen pixel density.',
      output:
        'A selected passage and optional normalized bounding box, or a drawn page-relative region.',
      guard:
        'Both ends of a text selection must belong to the current text layer. Superseded render and text-layer tasks are cancelled during cleanup.',
      limit:
        'A multi-line selection is represented by a single bounding rectangle that may also enclose neighboring text.',
    },
  );
  n(
    'manual-mark',
    'workspace',
    'Highlight preview',
    'Component',
    'A drawn rectangle opens a confirmation dialog with original PDF pixels. The draft captures the book reader and physical page before the learner adds an optional note.',
    [
      [app, 'setPending({ page:', 'App · capture source', 9],
      ['src/ui/ConfirmHighlight.tsx', 'void highlightRepository', 'ConfirmHighlight · prepare', 14],
      ['src/ui/ConfirmHighlight.tsx', 'async function save()', 'ConfirmHighlight.save', 12],
      [
        'src/learning/HighlightRepository.ts',
        'if (state.book.id !== bookId ||',
        'HighlightRepository · commit guard',
        9,
      ],
    ],
    [unit('highlights'), browser('highlights')],
    {
      user: 'Inspect the exact crop, type a note and save, or cancel and leave the book unchanged.',
      ai: 'This path runs locally. A learner can later request a separate derived description.',
      state:
        'The preview and save callback stay in the dialog until confirmation. Saving commits binary and metadata together.',
      guard:
        'The repository checks the original reader again at commit time and refuses a duplicate or stale preview.',
    },
  );
  n(
    'reading-bar',
    'workspace',
    'Section controls',
    'Component',
    'ReadingBar renders the active boundary, cursor and prepared-page count above chat. The details drawer exposes page evidence, warnings and exercise candidates.',
    [
      [bar, 'const job = useSyncExternalStore', 'ReadingBar · job state', 12],
      [bar, "{button('Read forward')}", 'ReadingBar · start and pause', 12],
      [bar, 'p.map.exercises.map', 'ReadingBar · exercise action', 13],
      [commands, 'export async function readingTurn', 'readingTurn', 16],
    ],
    [browser('reading'), browser('flagship')],
    {
      user: 'Read forward resumes unfinished work. Start here follows a PDF detour. Next reading page moves the study cursor. Finish and Skip carry different outcomes.',
      input:
        'The live job status comes from the reading service. The durable cursor and available maps come from the book snapshot.',
      output:
        'Most controls send the same text commands the learner can type. The in-progress Pause control interrupts the service directly.',
      limit:
        'Prepared pages measure work done by the application. They do not establish learner comprehension.',
    },
  );

  n(
    'pdf',
    'reader',
    'PDF reader',
    'Service',
    'PdfReader opens exact source bytes through a same-origin PDF.js worker. It keeps its own copy of the PDF so transferring a buffer to the worker cannot detach the export source.',
    [
      [pdf, 'static async open(bytes:', 'PdfReader.open', 14],
      [pdf, 'async getText(pageNumber:', 'PdfReader.getText', 13],
      [pdf, 'async pageContext(', 'PdfReader.pageContext', 12],
      [pdf, 'async destroy()', 'PdfReader.destroy', 6],
    ],
    [unit('reader'), browser('reader'), unit('environment')],
    {
      input:
        'Uint8Array and original file name. The metadata title falls back to the file name when empty.',
      output:
        'One-based pages, embedded text, optional page images, and serializable book metadata alongside the live PDF proxy.',
      state:
        'Embedded text is cached by page in this reader and cleared on destruction. There is no explicit entry cap on this text map.',
      failure:
        'Empty bytes and out-of-range pages fail. A damaged load destroys the loading task and reports an error.',
      limit:
        'Scanning a page as an image does not supply a selectable text layer. The separate extraction route can obtain derived text.',
    },
  );
  n(
    'identity',
    'reader',
    'Book fingerprint',
    'Function',
    'A SHA-256 digest of the original PDF provides a stable book key. Book identity follows the bytes across a rename, while an edited PDF normally opens a different working record.',
    [
      ['src/reader/hash.ts', 'export async function sha256(', 'sha256', 5],
      ['src/reader/hash.ts', 'export function bookIdFromHash(', 'bookIdFromHash', 11],
      [pdf, 'id: bookIdFromHash(hash)', 'PdfReader · metadata', 10],
      [env, 'const existing = await this.repository.load', 'Environment.open · resume', 10],
    ],
    [unit('reader'), unit('bundle'), browser('persistence')],
    {
      output:
        'A full hexadecimal digest plus a shorter UUID-shaped ID with fixed version and variant bits.',
      guard:
        'Import compares the freshly opened PDF with the declared byte count, digest, page count and book ID.',
      limit:
        'Identity is document-specific. Two editions do not automatically share learning records. A matching digest checks consistency with the manifest and does not authenticate the publisher.',
    },
  );
  n(
    'map',
    'reader',
    'Source Map',
    'Schema',
    'The book’s lightweight navigation record stores provenance, metadata, section ranges and index entries. On a first open, PDF bookmarks can supply nested sections without a full page scan.',
    [
      [domain, 'export const SourceMapSchema', 'SourceMapSchema', 16],
      [source, 'export async function fromEmbeddedOutline', 'fromEmbeddedOutline', 16],
      [source, "provenance: 'embedded-outline'", 'fromEmbeddedOutline · result', 8],
      [source, 'export function attachPreparedSourceMap', 'attachPreparedSourceMap', 16],
      ['src/ui/SourcePanel.tsx', 'const map = attachPreparedSourceMap', 'SourcePanel.load', 7],
    ],
    [unit('sourceMap'), browser('source'), unit('domain')],
    {
      user: 'Browse Contents or load a prepared JSON Source Map with section hierarchy and index entries.',
      state:
        'The map travels with the book. A newly opened PDF without usable bookmarks starts with empty navigation collections.',
      guard:
        'Attachment requires matching page count and either book ID or normalized title. Supplied authors must agree when both are present. IDs and nested ranges are checked.',
      limit:
        'The embedded-outline path emits an empty index. The app does not automatically transcribe a printed index. Matching title and page count alone may not distinguish similar editions.',
    },
  );
  n(
    'index',
    'reader',
    'Index & nearby sections',
    'Function',
    'Index search flattens nested entries and ranks normalized matches. A separate range lookup picks the deepest covering section and a small set of neighbors for tutoring.',
    [
      [source, 'export const normalizeIndexTerm', 'normalizeIndexTerm', 3],
      [source, 'export function lookupIndexTerm(', 'lookupIndexTerm', 16],
      [source, 'export function getSectionForPage(', 'getSectionForPage', 16],
      [source, 'export function getTOCNeighborhood(', 'getTOCNeighborhood', 16],
      [
        'src/ui/SourcePanel.tsx',
        'lookupIndexTerm(state.sourceMap, query).map',
        'SourcePanel · term results',
        12,
      ],
    ],
    [unit('sourceMap'), browser('source'), unit('tutorContext')],
    {
      user: 'Find an index term and jump directly to a referenced PDF page.',
      output:
        'Exact matches rank ahead of prefixes and other substrings. Nearby sections include the parent when available, with descendant lists removed.',
      ai: 'The context builder can include nearby headings and selected index entries without sending the complete table of contents.',
      limit:
        'Matching uses Unicode normalization and literal text. It does not infer synonyms, lemmas or concepts.',
    },
  );
  n(
    'crop',
    'reader',
    'Original PDF crop',
    'Function',
    'A normalized region is cropped from a fresh 2× render of the PDF page. This separates the saved image from browser zoom, screen density and overlay styling.',
    [
      [crops, 'export const HIGHLIGHT_RENDER_SCALE', 'HIGHLIGHT_RENDER_SCALE', 4],
      [crops, 'export async function createHighlightCrop(', 'createHighlightCrop', 16],
      [
        crops,
        'const bytes = new Uint8Array(await blob.arrayBuffer())',
        'createHighlightCrop · optional text',
        9,
      ],
      [crops, 'export async function locateRun(', 'locateRun', 15],
      ['src/reader/coordinates.ts', 'export function normalizedToPage(', 'normalizedToPage', 11],
    ],
    [unit('highlights'), unit('reader'), browser('highlights')],
    {
      input:
        'The current reader, physical page and top-left rectangle with coordinates normalized to the page.',
      output:
        'PNG bytes, dimensions and optional intersecting text runs. A quoted line can locate a region only when it matches one full run unambiguously.',
      guard:
        'The region must satisfy RegionSchema. Rendering at the canonical scale must stay within 32 million page pixels.',
      failure:
        'Optional text extraction can fail without invalidating the crop. A missing canvas context or encoding failure prevents the crop from being saved.',
      limit:
        'Intersecting glyph runs may extend outside the rectangle. Original pixels remain the primary source.',
    },
  );
  n(
    'reading',
    'reader',
    'Read forward',
    'Service',
    'ReadingService coordinates one cancellable preparation job per environment. It resumes an unfinished section by default, revisits stale maps and fills consecutive missing pages.',
    [
      [service, 'export const BATCH', 'BATCH', 7],
      [service, 'async forward(target:', 'ReadingService.forward', 16],
      [service, 'const todo = active.pages', 'ReadingService · batch selection', 16],
      [service, 'const evidence = await prepareEvidence', 'ReadingService · checkpoint', 16],
      [service, 'async close(finished:', 'ReadingService.close', 15],
      [service, 'return Promise.race([', 'ReadingService · slow jobs', 9],
    ],
    [unit('reading'), browser('reading'), browser('flagship')],
    {
      user: 'Request a section by name or physical range, continue preparing it, pause, move the reading cursor or explicitly finish or skip.',
      ai: 'Each job schedules up to three study pages. Boundary checks and targeted answer lookups can require additional extraction. A tool-capable tutor can classify each prepared page.',
      state:
        'Each completed page updates the working checkpoint separately. A slow batch returns a status after about 1.2 seconds and continues in the background.',
      guard:
        'Reader replacement and changes to tutor or extraction settings abort pending work. The service checks active section and reader again before saving.',
      failure:
        'A partial retryable map pauses the batch. Completed pages are preserved and the next request can retry missing evidence.',
    },
  );
  n(
    'boundary',
    'reader',
    'Section boundaries',
    'Function',
    'The resolver honors an explicit physical range, otherwise follows the Source Map or inspects nearby headings. It can keep two distinct sections on one PDF page.',
    [
      [boundary, 'export const INSPECTION_PAGES', 'BoundarySchema', 15],
      [boundary, 'async function identity(', 'boundaryIdentity', 14],
      [boundary, 'function structure(toc:', 'structure', 16],
      [boundary, 'async function discover(', 'discover', 16],
      [boundary, 'const shared = following?.start', 'resolveBoundary · shared page', 12],
    ],
    [unit('boundary'), unit('reading')],
    {
      input:
        'Physical anchor, optional title, page range or prior boundary, current PDF identity and Source Map.',
      output:
        'A stable boundary ID, physical extent, evidence, optional printed labels and continuation anchor. Uncertain ranges carry a provisional flag.',
      guard:
        'The resolver validates book identity and range. A numbered heading from nearby source text can guide discovery. A vision description alone cannot establish a printed heading.',
      failure:
        'Repeated section titles or conflicting ranges call for an explicit page range. Sparse structure limits discovery to three nearby pages.',
      limit:
        'The full named parent can span several smaller reading units. Selecting a position inside the parent can instead resolve an introductory gap or nested subsection.',
    },
  );
  n(
    'mapping',
    'reader',
    'Page mapping',
    'Function',
    'Local line and heading rules identify definitions, examples, possible visuals, candidate highlights and numbered questions. Each result carries its own limitations.',
    [
      [mapping, 'export const MapSchema', 'MapSchema', 7],
      [mapping, 'function studyItems(', 'studyItems', 16],
      [mapping, 'function parsePage(', 'parsePage', 14],
      [mapping, 'export async function mapPage(', 'mapPage', 16],
      [mapping, 'const fromText = source.method', 'mapPage · source quality', 12],
    ],
    [unit('mapping'), unit('reading')],
    {
      input:
        'An extraction result, current book and structural path, a bounded read callback and optional previous page map.',
      output:
        'Up to 16 markers, 12 candidate exercises and eight limitations per page. A candidate becomes a saved exercise only through an explicit practice action.',
      guard:
        'Extra page results must agree with the book, requested page and route version. The local marker extractor suppresses highlight suggestions from derived OCR or vision text.',
      limit:
        'The parser depends on English labels and line structure. Dense scans, unfamiliar labels and repeated question numbers can require source inspection.',
      status: 'partial',
    },
  );
  n(
    'evidence',
    'reader',
    'AI-assisted mapping',
    'Service',
    'After local mapping, a connected tutor with tools can supply typed markers for a single page. The request deliberately omits the learner’s chat, preferences, reviews and notes.',
    [
      [prep, 'const map = MapSchema.parse', 'prepareEvidence · local map', 12],
      [prep, "purpose: 'section-map'", 'prepareEvidence · isolated request', 15],
      [prep, 'const safe = sanitizeStudyText', 'prepareEvidence · merge', 16],
      [prep, 'export function mappingStale', 'mappingStale', 3],
    ],
    [unit('reading'), unit('tools'), browser('reading')],
    {
      ai: 'The mapping prompt asks for one to four literal excerpts via map_source_page. The app checks the returned page and merges distinct excerpts against safe text.',
      input:
        'The source page text and optional image, book identifier, page count, title and an empty learner context. Suggestions are disabled.',
      state:
        'The checkpoint retains text, method, route label, model when available, timestamp, map and quality. A route mismatch can mark model-derived evidence stale.',
      failure:
        'No tool-capable session leaves local matches. Failed structured mapping preserves local evidence, adds a warning and requests an explicit retry.',
      limit:
        'Image-only readings can contribute non-highlight markers with a warning. The tests exercise the mapping contract. Accuracy on a particular scan depends on the selected model.',
      status: 'partial',
    },
  );
  n(
    'answers',
    'reader',
    'Solution matching',
    'Function',
    'Local matching separates question text from possible textbook solutions. It considers direct references, nearby pages, chapter and section scope, and known solution headings.',
    [
      [mapping, 'function keyPages(', 'keyPages', 16],
      [mapping, 'async function lookup(n:', 'mapPage.lookup', 14],
      [mapping, 'const scoped =', 'mapPage · answer scope', 15],
      [mapping, 'if (matches.length === 1) {', 'mapPage · answer status', 16],
      [commands, 'const record = await registerExercise', 'readingTurn · confirm exercise', 14],
    ],
    [unit('mapping'), browser('flagship'), browser('reading')],
    {
      input:
        'Numbered exercise, local answers, previous-page candidates, existing practice, Source Map contents and reference pages.',
      output:
        'A verified match includes source page and answer text. Candidate, unresolved and unavailable remain distinct outcomes.',
      guard:
        'At most two distinct additional page lookups per mapped page, shared with continuation checks. A derived OCR or vision answer alone cannot verify a match.',
      failure:
        'Ambiguity, an unreadable reference or a lookup budget limit preserves the question without inventing an answer.',
      limit:
        'Verified denotes a textual match under the current rules. It does not certify mathematical correctness.',
    },
  );
  n(
    'answer-guard',
    'reader',
    'Answer protection',
    'Function',
    'For ordinary tutoring in a reading or practice context, protectAnswers removes recognizable keys and prior solution reveals from the request. Asking for a hint can therefore send less than the visible page.',
    [
      [guard, 'export function protectAnswers(', 'protectAnswers · scope', 16],
      [guard, 'for (const item of r.practiceContext', 'protectAnswers · history', 13],
      [guard, 'page.text = redact(safe)', 'protectAnswers · images', 7],
      ['src/tutor/prepareTurn.ts', 'if (answerWithheld)', 'prepareTurn · early return', 15],
      [
        'src/tutor/prepareTurn.ts',
        'protectAnswers(request, options.data.state)',
        'prepareTurn · final filter',
        3,
      ],
    ],
    [unit('answerProtection'), unit('mapping'), browser('flagship')],
    {
      ai: 'The section projection supplies questions and solution status. Known answer-bearing page images, crops and inconsistent selections are withheld during independent study.',
      guard:
        'The ordinary chat filter checks the request before optional extraction and again after enrichment. An explicit answer or solution request can bypass the filter.',
      state:
        'The source PDF, crop bytes, full transcript and saved solution remain intact. Only the request projection changes.',
      limit:
        'Pattern matching cannot guarantee that every unlabeled answer, paraphrase or model-generated inference is hidden.',
    },
  );
  n(
    'checkpoint',
    'reader',
    'Reading checkpoint',
    'State',
    'A portable versioned working set separates the learner’s reading cursor from the PDF viewport and the furthest prepared page. This allows a source detour without losing the study position.',
    [
      [section, 'export const WINDOW', 'ReadingSchema', 16],
      [service, 'async move(n?', 'ReadingService.move', 10],
      [service, 'if (a.pages.length === WINDOW)', 'ReadingService · retirement', 10],
      [section, 'p.page !== a.retiredThrough', 'validateReading', 12],
      [guard, 'r.sectionContext = SectionContextSchema.parse', 'addReadingContext', 16],
    ],
    [unit('reading'), browser('reading'), browser('flagship')],
    {
      state:
        'The active section stores its boundary, reading/finished/skipped status, cursor, consecutive page maps, retired-through counter and optional pause. Last finished and last left retain boundary metadata.',
      output:
        'The tutor sees a compact cursor projection including up to eight markers and four questions. The saved document retains the bounded working set.',
      guard:
        'The 24-map window can retire old pages. It pauses before removing the current page. Cached preparation has no effect on review priority or exercise completion.',
      limit:
        'Finish or Skip marks the existing section. Replacing it installs a new active map. There is no archive of every historical page map.',
    },
  );

  n(
    'environment',
    'storage',
    'Active environment',
    'service',
    'Environment owns the current PDF reader and book snapshot. A promise queue orders hydration, edits, file replacement, export snapshots and clearing within one application instance.',
    [
      [env, 'private exclusive<T>', 'Environment.exclusive', 6],
      [env, 'hydrate() {', 'Environment.hydrate', 14],
      [env, 'async open(bytes:', 'Environment.open', 16],
      [env, 'async update(change:', 'Environment.update', 11],
      [env, 'snapshotForExport():', 'Environment.snapshotForExport', 6],
      [env, 'async replace(data:', 'Environment.replace', 14],
    ],
    [unit('environment'), browser('persistence'), browser('bundle')],
    {
      user: 'Reload to resume the last active book, or reopen the same PDF to recover its local records.',
      state:
        'An edit clones the current data, applies a change, timestamps the book and saves. Subscribers see the new snapshot only after a successful write.',
      guard:
        'Exports wait for preceding changes and use a separate copy. A failed save during replacement disposes of the candidate reader.',
      failure:
        'A rejected operation reports its error to the caller. The queue can still run later operations.',
      limit:
        'The queue is local to this instance. It cannot coordinate two open tabs, and cloning includes the original PDF and crop bytes.',
    },
  );
  n(
    'schema',
    'storage',
    'Learning state schema',
    'schema',
    'BundleStateSchema is the shared contract for working state and portable documents. Zod checks each record, then validates relationships across the entire book.',
    [
      [domain, 'export const BundleStateSchema = z', 'BundleStateSchema', 15],
      [domain, 'validateProposals(state, issue)', 'BundleStateSchema · feature checks', 16],
      [domain, 'const chatPositions =', 'BundleStateSchema · references', 16],
      [domain, 'export interface BundleData {', 'BundleData', 5],
    ],
    [unit('domain'), unit('bundle'), unit('consent'), unit('interactiveRender')],
    {
      input:
        'Book and reader metadata, Source Map, chat, preferences, notes, reviews, highlights and history. Older documents can omit practice and reading.',
      output:
        'BundleData pairs the parsed state with the source PDF bytes and a dictionary of crop bytes.',
      guard:
        'Checks include unique record IDs, same-book associations, page ranges, real provenance targets and valid reply ordering. Feature validators check proposals, reading, interactions, web evidence and practice.',
      limit:
        'A valid shape and references cannot establish that a recorded explanation or an extracted solution is correct.',
    },
  );
  n(
    'working',
    'storage',
    'Working repository',
    'service',
    'WorkingRepository commits one book and its related state together. Loading by book ID or by the active-book pointer reconstructs the same BundleData shape used for export.',
    [
      [store, 'function binaryAssets(', 'binaryAssets', 15],
      [store, 'async save(data: BundleData)', 'WorkingRepository.save', 16],
      [store, 'const records: [StoreName', 'WorkingRepository · transaction', 16],
      [store, 'async load(bookId?: string)', 'WorkingRepository.load', 12],
      [store, 'await Promise.all([...operations, completion])', 'WorkingRepository · rollback', 10],
    ],
    [unit('persistence'), unit('environment'), browser('persistence')],
    {
      input:
        'A complete working snapshot with one PDF, structured records and the corresponding binary highlight assets.',
      output:
        'Local Blob values become byte arrays on load. The structured book data passes through the domain schema again.',
      guard:
        'Save checks the PDF size and exact crop asset membership. The active-book pointer is written in the same transaction as the ten book records.',
      failure:
        'A write failure aborts the transaction. The previous working data remains available.',
      limit:
        'This path rewrites a full snapshot. The portable document flow performs additional fingerprint and image checks.',
    },
  );
  n(
    'database',
    'storage',
    'IndexedDB',
    'state',
    'The idb wrapper opens the origin’s autodidaction database at version 1. Ten named object stores keep PDFs, learning data and image assets in the browser.',
    [
      [db, 'export const DATABASE_NAME', 'STORES', 14],
      [db, 'export const openDatabase', 'openDatabase', 8],
      [store, "tx.objectStore('books').get(id)", 'WorkingRepository · store reads', 10],
    ],
    [unit('persistence'), browser('persistence')],
    {
      state:
        'Books, reader state, Source Maps, messages, preferences, notes, reviews, highlights, assets and metadata are keyed by book ID. Metadata also holds the active ID and optional reading and practice records.',
      guard:
        'The database upgrade callback creates missing stores. Database version and portable document schema version are independent.',
      limit:
        'Origin changes, browser storage limits and clearing site data can affect availability. A downloaded document is the portable copy.',
    },
  );
  n(
    'transcript',
    'storage',
    'Chat transcript',
    'state',
    'ChatRepository appends turns to the active book. An assistant reply points back to a saved user message and inherits its original page, session and highlight links.',
    [
      [domain, 'export const ChatMessageSchema', 'ChatMessageSchema', 15],
      [chat, 'async append(value:', 'ChatRepository.append', 10],
      [chat, 'async appendReply(userMessageId:', 'ChatRepository.appendReply', 16],
      [chat, 'pageNumber: user.pageNumber', 'ChatRepository · provenance', 7],
      [chat, 'export function findChatAnswer(', 'findChatAnswer', 14],
    ],
    [unit('chat'), browser('chat'), browser('flagship')],
    {
      user: 'Return to the original question after navigating to another page. A failed response can leave a saved user message awaiting a retry.',
      guard:
        'The reply transaction checks the book and original turn again. A second reply for an answered question reuses the existing answer.',
      state:
        'Messages may carry proposals, web citations, lesson parts and interactions. The tutor selects a smaller context from these saved turns.',
      limit:
        'For older documents without explicit reply IDs, an adjacent unlinked assistant message can count as the reply.',
    },
  );
  n(
    'bundle',
    'storage',
    'Portable export',
    'function',
    'Save Learning State writes a .autodidaction ZIP. Its manifest identifies the book and files. A fixed ZIP timestamp and stable asset ordering make repeated exports of unchanged data reproducible.',
    [
      [app, 'const bytes = await exportBundle(data)', 'App · file download', 5],
      [bundle, 'export const BUNDLE_FILES', 'BUNDLE_FILES / BUNDLE_LIMITS', 16],
      [bundle, 'export async function exportBundle(data:', 'exportBundle', 16],
      [bundle, '[BUNDLE_FILES.history]: json(', 'exportBundle · history and assets', 16],
      [bundle, 'const manifest = ManifestSchema.parse({', 'exportBundle · manifest', 11],
      [bundle, 'const zipped = zipSync(archive,', 'exportBundle · archive', 7],
      ['src/bundle/download.ts', 'export function downloadFile(', 'Trigger a local download', 10],
    ],
    [unit('bundle'), browser('bundle'), browser('canonical'), browser('flagship')],
    {
      user: 'Download the complete study document to carry it to another browser or recover it after clearing local data.',
      input:
        'A queued snapshot of the active book, all learning records, original PDF and binary crops.',
      output:
        'The PDF and Source Map sit under source/. Chat uses one JSON record per line. Other learning collections and highlights use JSON. History includes the reader position and optional reading and practice.',
      guard:
        'Export checks the PDF fingerprint, crop set and image decodability. Each crop receives a manifest digest. The format has no provider credential or session store.',
      limit:
        'The unencrypted file contains the book and personal study history. Limits include 256 MiB compressed, 512 MiB expanded, 10,000 entries and 32 MiB per JSON or JSONL section.',
    },
  );
  n(
    'restore',
    'storage',
    'Document import',
    'function',
    'Open Learning State validates the archive and reconstructs the book before the UI replaces any working data. It temporarily opens the PDF to check recorded identity and source evidence.',
    [
      [bundle, 'function inspectArchive(bytes:', 'inspectArchive', 16],
      [bundle, 'export async function importBundle(bytes:', 'importBundle', 14],
      [bundle, 'const chat = chatLines.map', 'importBundle · chat and history', 15],
      [bundle, 'if (state.reading) {', 'importBundle · reading evidence', 16],
      [bundle, 'const crop = required(asset.path)', 'importBundle · crop verification', 10],
      [app, 'const candidate = await importBundle', 'App · replace on success', 7],
    ],
    [unit('bundle'), unit('reading'), browser('bundle'), browser('flagship')],
    {
      user: 'Reopen a saved book and continue with its highlights, chat, learning records and activities without connecting a tutor.',
      input:
        'A bounded ZIP with a supported manifest version and known paths. Reading and practice are optional in older history records.',
      guard:
        'Duplicate, unexpected and unsafe paths fail. Import checks page count, fingerprint, book ID, boundary identities, embedded text and each crop’s declared size, digest, type and decodability.',
      failure:
        'A bad transcript line reports its line number. A rejected candidate leaves the existing working book in place.',
      limit:
        'The importer checks stored crop bytes against the manifest. It does not re-render every marked rectangle or independently reproduce OCR and vision output.',
    },
  );
  n(
    'clear',
    'storage',
    'Clear working state',
    'function',
    'The confirmed clear action empties the local book stores, removes the active snapshot and disposes of the PDF reader. A separate repository method can delete a single book by ID.',
    [
      [app, 'Clear standalone textbooks and their learning state?', 'App · user confirmation', 8],
      [env, 'async clear()', 'Environment.clear', 13],
      [store, 'async clearAllWorkingState()', 'WorkingRepository.clearAllWorkingState', 9],
      [store, 'async deleteBook(bookId:', 'WorkingRepository.deleteBook', 12],
    ],
    [unit('persistence'), browser('persistence'), browser('bundle')],
    {
      user: 'Export any books you want to keep before choosing Clear working state. You can reopen a downloaded file later.',
      state:
        'A read-write transaction clears every named object store, including the active-book pointer. The environment publishes an empty view after success.',
      limit:
        'This command clears the standalone library. Subject snapshots are kept. Files already downloaded remain outside IndexedDB. Provider connections have a separate lifecycle.',
    },
  );

  const observed = (from, type, to, why) => e(from, type, to, why, 'observed');
  observed(
    'app',
    'invokes',
    'environment',
    'Mount hydrates the active book. File actions and page or zoom changes use the same environment.',
  );
  observed(
    'app',
    'renders',
    'panels',
    'App supplies the library slots, reading surface and tutor as children of Workspace.',
  );
  observed(
    'app',
    'renders',
    'page-view',
    'The loaded reader, physical page number, zoom and highlight callbacks reach PdfView together.',
  );
  observed(
    'app',
    'renders',
    'composer',
    'The shared selection, book snapshot and navigation callbacks reach TutorPanel.',
  );
  observed(
    'app',
    'renders',
    'manual-mark',
    'A completed rectangle sets pending state and opens the crop dialog.',
  );
  observed(
    'app',
    'invokes',
    'bundle',
    'Save waits for snapshotForExport, serializes the book and downloads a file.',
  );
  observed(
    'app',
    'invokes',
    'restore',
    'Open Learning State reads the chosen file into bytes and imports a candidate.',
  );
  observed(
    'app',
    'invokes',
    'clear',
    'The library’s clear action requests explicit confirmation before removing local books.',
  );
  observed(
    'panels',
    'renders',
    'settings',
    'The Models slot contains the three independent connection forms.',
  );
  observed(
    'panels',
    'renders',
    'map',
    'Contents exposes section links, index search and prepared map loading.',
  );
  observed(
    'panels',
    'renders',
    'highlight',
    'The Highlights slot can jump to a saved region and show the tutor.',
  );
  observed(
    'panels',
    'renders',
    'notes',
    'The Notes slot links saved observations to highlights and conversation.',
  );
  observed(
    'panels',
    'renders',
    'preferences',
    'A book-scoped PreferencesPanel appears alongside learning notes.',
  );
  observed('panels', 'renders', 'practice', 'The Review slot includes the book’s practice list.');
  observed(
    'panels',
    'renders',
    'reviews',
    'ReviewPanel exposes saved review items and links back to their evidence.',
  );
  observed(
    'composer',
    'invokes',
    'chat',
    'Send, retry, cancel, activity submission and confirmed search each have a ChatService path.',
  );
  observed(
    'composer',
    'reads',
    'transcript',
    'The conversation renders each saved turn and shows Retry answer for unresolved questions.',
  );
  observed(
    'composer',
    'renders',
    'proposal',
    'Each proposed memory receives a card linked to its originating message.',
  );
  observed(
    'composer',
    'renders',
    'lesson',
    'MessageContent receives the saved message, surrounding chat and a submit callback.',
  );
  observed(
    'composer',
    'renders',
    'citations',
    'Messages with web evidence use WebEvidence to show the recorded sources.',
  );
  observed(
    'composer',
    'renders',
    'reading-bar',
    'The conversation hosts section controls and supplies their send callback.',
  );
  observed(
    'composer',
    'reads',
    'search',
    'The preview checks search availability before the learner confirms a query.',
  );
  observed(
    'settings',
    'invokes',
    'runtime',
    'Applying a primary connection changes the tutor session.',
  );
  observed(
    'settings',
    'invokes',
    'extraction',
    'The document form tests and configures a route for handling source images.',
  );
  observed(
    'settings',
    'invokes',
    'search',
    'A separate form configures the optional web search route.',
  );
  observed(
    'page-view',
    'invokes',
    'pdf',
    'The canvas and selectable text layer use the same physical PDF page.',
  );
  observed(
    'page-view',
    'renders',
    'highlight',
    'The overlay places saved regions using normalized coordinates at the current scale.',
  );
  observed(
    'page-view',
    'supports',
    'manual-mark',
    'Pointer release hands the rectangle back to App for inspection before saving.',
  );
  observed(
    'manual-mark',
    'invokes',
    'highlight',
    'The dialog requests a prepared crop, then commits only after the user saves.',
  );
  observed(
    'reading-bar',
    'reads',
    'checkpoint',
    'Cursor, prepared count, limitations and candidate questions come from the active section.',
  );
  observed(
    'reading-bar',
    'invokes',
    'reading',
    'The bar subscribes to live job state and can pause preparation directly.',
  );
  observed(
    'reading-bar',
    'invokes',
    'composer',
    'Reading buttons pass commands back through the tutor send callback.',
  );

  observed(
    'pdf',
    'invokes',
    'identity',
    'Opening the source hashes its original bytes and derives the book ID.',
  );
  observed(
    'index',
    'reads',
    'map',
    'Index entries and nested section ranges come from the active book’s Source Map.',
  );
  observed(
    'crop',
    'invokes',
    'pdf',
    'Crop generation retrieves the source page for a fresh render and optional text runs.',
  );
  observed(
    'reading',
    'invokes',
    'boundary',
    'Starting a section resolves the requested position or range before preparing pages.',
  );
  observed(
    'reading',
    'invokes',
    'extraction',
    'One read callback supplies the main page and bounded lookups for headings and solutions.',
  );
  observed(
    'reading',
    'reads',
    'runtime',
    'The job checks vision capability and cancels on a tutor session change.',
  );
  observed(
    'reading',
    'invokes',
    'evidence',
    'Each page is mapped independently with an abort signal and optional previous page.',
  );
  observed(
    'reading',
    'writes',
    'checkpoint',
    'A successful page is committed separately so interrupting the next one preserves prior work.',
  );
  observed(
    'reading',
    'invokes',
    'environment',
    'Each update verifies that the original reader and active section still match.',
  );
  observed(
    'boundary',
    'reads',
    'map',
    'Section names and nested physical ranges guide structural resolution.',
  );
  observed(
    'boundary',
    'reads',
    'pdf',
    'PDF page labels supply optional printed numbers alongside physical positions.',
  );
  observed(
    'boundary',
    'invokes',
    'identity',
    'The resolver reuses the hash helpers to bind a section extent to this PDF fingerprint.',
  );
  observed(
    'boundary',
    'depends on',
    'extraction',
    'Heading discovery requests nearby text through the reading service’s bounded callback.',
  );
  observed(
    'mapping',
    'reads',
    'map',
    'The structural path and known answer headings narrow possible matches.',
  );
  observed(
    'mapping',
    'invokes',
    'answers',
    'Exercise candidates trigger a scoped search for matching answer evidence.',
  );
  observed(
    'answers',
    'reads',
    'practice',
    'Existing exercises help interpret question numbers when a solution page appears later.',
  );
  observed(
    'answers',
    'depends on',
    'extraction',
    'Continuation and solution lookups share a small budget for additional source pages.',
  );
  observed(
    'answers',
    'supports',
    'practice',
    'An explicit register action can carry a matched answer and its source page into practice.',
  );
  observed(
    'evidence',
    'invokes',
    'mapping',
    'Local markers and candidate questions are produced before optional inference.',
  );
  observed(
    'evidence',
    'invokes',
    'runtime',
    'A tool-capable session can receive a section-map request with no learner history.',
  );
  observed(
    'evidence',
    'depends on',
    'mapping-tool',
    'The optional enrichment expects a map_source_page result for the requested physical page.',
  );
  observed(
    'evidence',
    'supports',
    'checkpoint',
    'Prepared evidence records source method, route, quality, warnings and retryability for each page.',
  );
  observed(
    'answer-guard',
    'reads',
    'practice',
    'Saved solutions associated with this source page contribute strings to withhold.',
  );
  observed(
    'answer-guard',
    'reads',
    'checkpoint',
    'Candidate exercises in prepared pages can reveal an answer before an exercise is registered.',
  );
  observed(
    'answer-guard',
    'constrains',
    'context',
    'The filter removes known solution text and withholds images where an answer may be visible.',
  );
  observed(
    'checkpoint',
    'depends on',
    'boundary',
    'The active identity and physical extent bound the cursor and prepared page sequence.',
  );
  observed(
    'checkpoint',
    'supports',
    'context',
    'The tutor sees bounded marker and question lists for the reading cursor.',
  );

  observed(
    'environment',
    'invokes',
    'pdf',
    'Opening, hydrating and replacing a book create a fresh PDF.js reader from source bytes.',
  );
  observed(
    'environment',
    'writes',
    'map',
    'On first open only, usable embedded bookmarks populate the book’s initial Source Map.',
  );
  observed(
    'environment',
    'invokes',
    'working',
    'Hydration loads the active record. An edit saves its candidate snapshot before notifying React.',
  );
  observed(
    'working',
    'depends on',
    'schema',
    'Both save and load parse the structured state against BundleStateSchema.',
  );
  observed(
    'working',
    'writes',
    'database',
    'All ten stores and the active pointer participate in the same write transaction.',
  );
  observed(
    'working',
    'reads',
    'database',
    'A single read transaction fetches the related records for one book.',
  );
  observed(
    'schema',
    'validates',
    'map',
    'Page count and book ID must agree with the rest of the document.',
  );
  observed(
    'schema',
    'validates',
    'transcript',
    'Conversation checks include referenced highlights and reply provenance.',
  );
  observed(
    'schema',
    'validates',
    'proposal',
    'The shared refinement checks proposals and their links to learning records.',
  );
  observed(
    'schema',
    'validates',
    'widget',
    'Message parts and submitted interactions are checked together on the saved book.',
  );
  observed(
    'schema',
    'validates',
    'practice',
    'Practice references must remain valid within this book.',
  );
  observed(
    'schema',
    'validates',
    'checkpoint',
    'Reading validation checks the active boundary, cursor and consecutive prepared pages.',
  );
  observed(
    'transcript',
    'invokes',
    'environment',
    'Message appends and duplicate reply checks run inside serialized book updates.',
  );
  observed(
    'bundle',
    'depends on',
    'schema',
    'Export parses the complete state before writing any archive entries.',
  );
  observed(
    'bundle',
    'validates',
    'identity',
    'Source size and recomputed SHA-256 must agree with book metadata.',
  );
  observed(
    'bundle',
    'reads',
    'crop',
    'The archive preserves original crop bytes and records their image types, sizes and digests.',
  );
  observed(
    'bundle',
    'reads',
    'transcript',
    'Chat is serialized as one JSON object per line in learning/chat.jsonl.',
  );
  observed(
    'bundle',
    'reads',
    'checkpoint',
    'Optional section progress and practice travel inside metadata/history.json.',
  );
  observed(
    'bundle',
    'supports',
    'restore',
    'The manifest and fixed file paths give the importer a versioned inventory to check.',
  );
  observed(
    'restore',
    'depends on',
    'schema',
    'Imported sections must form a single valid book before any local replacement.',
  );
  observed(
    'restore',
    'invokes',
    'pdf',
    'A temporary reader checks the source identity, physical page count and embedded text.',
  );
  observed(
    'restore',
    'validates',
    'boundary',
    'Each saved boundary ID is recomputed against the embedded PDF fingerprint.',
  );
  observed(
    'restore',
    'validates',
    'crop',
    'The loader verifies each declared asset’s digest, byte count, format and decodability.',
  );
  observed(
    'restore',
    'supports',
    'environment',
    'App passes a complete validated candidate to replace, which saves before swapping readers.',
  );
  observed(
    'clear',
    'invokes',
    'environment',
    'The environment queues the clear action and disposes of the prior reader after success.',
  );
  observed(
    'clear',
    'invokes',
    'working',
    'The repository clears every named store in one transaction.',
  );
}
