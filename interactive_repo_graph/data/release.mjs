// Readiness is a curated assessment of the Desktop snapshot. Build-log results
// belong to the original run and are separate from the explorer's own tests.
export default function release(n, e) {
  const log = 'phase2_harness/harness/build-log.md';
  const readme = 'README.md';
  const smoke = 'e2e-production/smoke.spec.ts';
  const flagship = 'e2e/flagship.spec.ts';
  const adapters = 'server/adapters.ts';

  function checkpoint(key, label, status, summary, limit, refs, tests, assessments) {
    const id = 'release-' + key;
    n(id, 'desktop', label, 'release', summary, refs, tests, {
      status,
      limit,
      targets: Object.keys(assessments),
      basis: 'inferred',
    });
    for (const [target, why] of Object.entries(assessments)) {
      e(id, 'assesses', target, why, 'inferred');
    }
  }

  checkpoint(
    'checks',
    'Historical CF5 test record',
    'verified',
    'The final CF5 log records 209 unit and integration checks, 43 browser cases and one production smoke test passing. Fixture validation, type checking, lint and the Vite build also passed.',
    'These are recorded Desktop results from 19 December 2026. For a release candidate, run npm run check on the exact commit and retain the new counts, environment and failures separately.',
    [
      [log, '### CF5 gate · PASS', 'Recorded final gate', 14],
      [log, '16 mock tutor calls and one simulated lookup', 'Measured CF5 workload', 1],
      [flagship, "'CF5 fixture metrics',", 'Workload counters', 12],
      ['package.json', '"check": "npm run fixture:validate', 'npm run check', 3],
      [smoke, "test('built application renders a PDF", 'Production smoke coverage', 11],
    ],
    [flagship, smoke, 'tests/foundation.test.ts'],
    {
      app: 'The release check exercises the built application with a synthetic textbook.',
      mock: 'The offline provider keeps the browser suite independent of account access.',
    },
  );

  checkpoint(
    'subjects',
    'Subject workflows',
    'verified',
    'Desktop includes opt-in subjects, article preparation, practice evidence and independent exports. Browser fixtures cover selected controls, permission changes, missing origins, unavailable analysis and clean restoration.',
    'Repeat the five journeys after any change of scope or persistence. Live model accuracy, real input method coverage and third-party NLP services require separate evaluation.',
    [
      [
        'src/subjects/SubjectSpace.tsx',
        'refreshEditors((v)',
        'Invalidate editors after a remote change',
        8,
      ],
      ['src/subjects/evidence.ts', 'function reviewKey(', 'Unlinked exercise identity', 12],
      ['src/subjects/erasure.ts', 'export function eraseHistory', 'History dependency removal', 16],
    ],
    [
      'e2e/subjects.spec.ts',
      'e2e/preparation.spec.ts',
      'e2e/collection.spec.ts',
      'e2e/transfer.spec.ts',
      'e2e/continuity.spec.ts',
      'e2e/subjectRecovery.spec.ts',
      'tests/aiBudget.test.ts',
      'tests/resilience.test.ts',
    ],
    {
      'gg-storage': 'Subject commits check the active revision.',
      'gg-tutor': 'A disabled context stays off during tab navigation.',
      'gg-transfer': 'The import checks the manifest and archived files before publication.',
      'gg-shared': 'Attempt history retains the tested skill and answer direction.',
    },
  );

  checkpoint(
    'loopback',
    'Static hosting boundary',
    'verified',
    'The static guide can run on GitHub Pages. Live tutoring, search and separate extraction in Desktop need the local API. The CF5 production smoke exercised a built app served through Vite preview.',
    'Keep installation instructions separate from the guide URL. Verify that a fresh local preview answers the provider status request, rejects private file access and restores the offline study fixture.',
    [
      ['vite.config.ts', "name: 'desktop-entry'", 'Desktop entry during Vite builds', 9],
      ['server/plugin.ts', 'configureServer(server)', 'Development and preview hooks', 8],
      ['server/plugin.ts', 'const host = request.headers.host', 'Loopback checks', 12],
      [smoke, "request.get('/api/provider/status')", 'Local API assertions', 7],
      [readme, 'The production smoke test uses', 'Built application instructions', 3],
    ],
    [smoke, 'tests/provider-server.test.ts'],
    {
      gateway: 'The provider routes exist inside the local server process.',
      'provider-client': 'The browser posts to the same origin and needs a live handler.',
    },
  );

  checkpoint(
    'install',
    'Fresh installation',
    'unverified',
    'The README recommends Node 22 or 24 LTS. The CF5 benchmark names macOS, Chrome and Node 23.11.0. The recorded offline npm ci dry run skipped scripts, so that check leaves installation on the advertised versions open.',
    'Repeat a clean install, build and preview on each intended operating system and Node version. Check native dependencies, local file permissions and sign-out before promising platform support.',
    [
      [readme, 'Use Node.js 22 LTS or 24 LTS', 'Supported setup instructions', 8],
      [log, 'The npm lockfile also passed a separate offline', 'Lockfile check scope', 3],
      [log, 'Chrome 159.0.8154.110 on the local macOS', 'Benchmark environment', 3],
      ['server/provider.ts', 'private async save()', 'Delegated registration permissions', 15],
    ],
    [smoke, 'tests/provider-server.test.ts'],
    {
      app: 'The documented workflow starts a local Node process and a browser.',
      sessions:
        'Delegated registration relies on the host filesystem for persistence and access control.',
    },
  );

  checkpoint(
    'devices',
    'Touch and accessibility',
    'partial',
    'CF5 recorded no horizontal transcript overflow in Chrome at 390, 1024 and 1440 pixels. The suite exercised touch drawing, keyboard resizing and alternatives for mathematical and graphical content in a browser.',
    'Verify on physical devices and with assistive technology. Check focus after closing the tutor, drawing under zoom, chart descriptions and the order in which a screen reader announces a new reply.',
    [
      [log, 'Checked pointer and keyboard resizing', 'Physical testing limitation', 3],
      ['e2e/workspace.spec.ts', 'for (const width of [1440, 1024, 390])', 'Viewport matrix', 12],
      ['e2e/highlights.spec.ts', "test('M8 mobile touch drawing", 'Touch fixture', 10],
      ['e2e/interactive.spec.ts', "test('CF4 chart marks", 'Accessible chart rows', 8],
    ],
    ['e2e/workspace.spec.ts', 'e2e/highlights.spec.ts', 'e2e/interactive.spec.ts'],
    {
      panels: 'The narrow layout changes the focus and navigation path between chat and PDF.',
      highlight: 'Selection and crop confirmation must remain usable with touch input.',
      chart: 'A text alternative must communicate the data when the graphic is inaccessible.',
    },
  );

  checkpoint(
    'providers',
    'Model access and limits',
    'partial',
    'CF5 recorded a small set of successful operations on an existing ChatGPT registration. The API and custom routes had fixture coverage. The adapters can report some billing and rate-limit errors. TutorResponse carries no usage totals, remaining quota or reset time.',
    'Verify fresh sign-in, vision and each advertised model operation with authorized test accounts. Treat any estimate of cost or remaining use separately from provider-reported data.',
    [
      [log, '| ChatGPT sign-in, existing delegated', 'Recorded live and fixture coverage', 5],
      [adapters, 'function providerFailure(', 'Billing and rate-limit handling', 15],
      ['src/domain.ts', 'export const TutorResponseSchema', 'Returned fields', 8],
    ],
    ['tests/adapters.test.ts', 'tests/toolTransport.test.ts', 'e2e/providers.spec.ts'],
    {
      delegated:
        'The recorded test reused an existing registration and did not validate a fresh login.',
      capability:
        'A successful text probe cannot verify images, functions or account entitlements.',
      response: 'The validated message contract sets what the application can display.',
    },
  );

  checkpoint(
    'external',
    'OCR and search access',
    'unverified',
    'The CF5 record covers simulated document readings and search replies. It leaves live OCR, secondary vision, Brave and native search unverified. Source images can leave the device for extraction. Retrieval receives a separately approved topic.',
    'Before advertising a live route, test it with synthetic input and appropriate authorization. Check attribution, evidence storage permissions, failed retrieval and the handling of uncertain formula transcriptions.',
    [
      [log, '| Separate OCR or vision,', 'Recorded integration limits', 3],
      [readme, '### Optional document extraction', 'Separate endpoint disclosures', 9],
      ['src/ui/SearchSettings.tsx', 'Only use a Brave plan', 'Evidence storage notice', 5],
    ],
    [
      'tests/extraction.test.ts',
      'tests/searchTransport.test.ts',
      'e2e/extraction.spec.ts',
      'e2e/search.spec.ts',
    ],
    {
      'visual-endpoint':
        'An authorized extraction endpoint can receive original page or crop pixels.',
      brave: 'The independent route requires a plan that permits saving search evidence.',
      native: 'A supported model ID alone cannot establish a live account’s retrieval access.',
    },
  );

  checkpoint(
    'network',
    'Private network URLs',
    'partial',
    'The README recommends HTTP on loopback and HTTPS remotely. The compatible URL validator also accepts HTTP on private IPv4 ranges. The separate extraction service uses that validator too.',
    'Decide whether to allow unencrypted traffic across a private network. Align the guidance, validation and tests so users know when their source, tutoring context or optional authorization header can leave the computer over plain HTTP.',
    [
      [readme, 'Custom servers receive a nonstreaming POST', 'Endpoint guidance', 3],
      [adapters, 'export function compatibleUrl', 'Permitted hosts and schemes', 16],
      ['server/extraction.ts', 'const target = compatibleUrl', 'Shared validation', 6],
    ],
    ['tests/adapters.test.ts', 'tests/extraction.test.ts'],
    {
      compatible: 'The custom tutor permits more HTTP destinations than the README describes.',
      'visual-endpoint': 'The same URL rules apply when sending images for extraction.',
    },
  );

  checkpoint(
    'archive',
    'Offline restore',
    'verified',
    'The CF5 log records a clean restore with byte-identical PDF and crop assets and no inference or search replay. It also records a successful earlier MVP import and rejection of a corrupt archive without replacing valid state.',
    'Preserve representative older archives as regression cases. Document that import replaces the working book, extended files can fail in older builds and the archive includes sensitive conversation history.',
    [
      [log, 'Archived PDF and all canonical PNGs', 'Recorded restoration results', 3],
      [readme, '## Portable learning files', 'Compatibility and replacement', 5],
      ['src/bundle/bundle.ts', 'export async function importBundle', 'Archive reader', 12],
    ],
    [flagship, 'tests/bundle.test.ts', 'e2e/bundle.spec.ts', smoke],
    {
      bundle: 'A portable copy must preserve original assets and exclude provider sessions.',
      restore: 'A failed import must leave the prior working book usable.',
      checkpoint:
        'Opening an unfinished reading session must not silently repeat earlier model calls.',
    },
  );

  checkpoint(
    'scale',
    'Long study sessions',
    'partial',
    'A recorded offline sample reloaded 302 messages in 445 ms on one machine. The UI mounts the full transcript even though inference uses a bounded window. CF5 also recorded build warnings for large JavaScript chunks.',
    'Profile startup, scrolling, storage pressure and restore on slower hardware with substantially longer sessions and larger textbooks. The 256 MiB ZIP and 512 MiB expansion limits bound input size without guaranteeing sufficient memory.',
    [
      [log, 'Separate isolated offline measurement', 'Transcript sample', 3],
      [log, 'Known constraints remain as recorded per milestone', 'Build warnings', 3],
      ['src/ui/TutorPanel.tsx', 'data.state.chat.map((message)', 'Full history rendering', 8],
      ['src/bundle/bundle.ts', 'export const BUNDLE_LIMITS', 'Archive size limits', 6],
    ],
    [flagship, 'e2e/chat.spec.ts', 'tests/bundle.test.ts'],
    {
      transcript: 'Rendering cost can grow with the number and complexity of archived turns.',
      'history-window':
        'Reducing context limits model input without reducing the saved transcript.',
      bundle: 'Compressed and expanded sizes are checked separately.',
    },
  );
}
