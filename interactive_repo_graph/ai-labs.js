// Synthetic records only. Caps follow src/tutor/context.ts, src/reading/context.ts
// and src/tutor/tools.ts at the graph revision. Nothing here opens a learner file.
import { act, esc, link, pick } from './model.js';

const choices = {
  scenario: [
    ['chat', 'Ask about text'],
    ['diagram', 'Explain a diagram'],
    ['mapping', 'Map one page'],
    ['review', 'Practice a review'],
  ],
  history: [
    ['600', '600 characters'],
    ['1700', '1,700 characters'],
    ['3400', '3,400 characters'],
  ],
  diagram: [
    ['primary', 'Tutor with vision'],
    ['secondary', 'Separate vision'],
    ['blocked', 'Text only'],
  ],
  mapping: [
    ['on', 'Tools enabled'],
    ['off', 'Tools disabled'],
  ],
  review: [
    ['vision', 'Tutor with vision'],
    ['text', 'Text only'],
  ],
  job: [
    ['chat', 'Tutor question'],
    ['search', 'Confirmed search'],
    ['local', 'Save a preference'],
    ['fixture', 'Recorded CF5 run'],
  ],
  model: [
    ['hosted', 'OpenAI API'],
    ['local', 'Local LLM'],
    ['delegated', 'ChatGPT sign-in'],
  ],
  source: [
    ['text', 'PDF text'],
    ['crop', 'Crop to tutor'],
    ['ocr', 'Local OCR'],
    ['vision', 'Local vision'],
  ],
  cache: [
    ['miss', 'Cache miss'],
    ['hit', 'Cache hit'],
  ],
  lookup: [
    ['brave', 'Brave Search'],
    ['native', 'Native search'],
  ],
  rounds: [
    ['0', '0'],
    ['1', '1'],
    ['2', '2'],
    ['3', '3'],
  ],
};
const defaults = Object.fromEntries(
  Object.entries(choices).map(([k, values]) => [k, values[0][0]]),
);
const s = { ...defaults, history: '1700', rounds: '1' };

export function aiEvent(key, val) {
  if (!key.startsWith('ai-')) return;
  const field = key.slice(3);
  if (!Object.hasOwn(choices, field) || !choices[field].some(([v]) => v === String(val))) return;
  s[field] = String(val);
  if (s.model !== 'hosted') s.lookup = 'brave';
}

const fmt = (value) => value.toLocaleString('en-US');
const control = (key, label, options = choices[key]) =>
  `<label><span>${label}</span>${pick('ai-' + key, options, s[key], label)}</label>`;
const links = (...ids) => `<div class="chips">${ids.map((id) => link(id)).join('')}</div>`;
const switches = (key, label) =>
  `<div class="ai-switch" role="group" aria-label="${label}">${choices[key]
    .map(([value, name]) =>
      act(
        'ai-' + key + ':' + value,
        '',
        key === 'rounds' ? name + (value === '1' ? ' tool round' : ' tool rounds') : name,
        name,
        s[key] === value ? 'accent' : '',
      ).replace('<button ', '<button aria-pressed="' + (s[key] === value) + '" '),
    )
    .join('')}</div>`;

function historyStrip(sent) {
  // Newest messages get first claim on the character budget. Partial coverage
  // of an older turn is its suffix, so the fill starts at the right edge.
  const length = Number(s.history);
  let remaining = sent ? 12000 : 0;
  const widths = Array.from({ length: 18 }, (_, i) => {
    const take = i < 8 ? Math.min(length, remaining) : 0;
    remaining -= take;
    return take;
  }).reverse();
  const count = widths.filter(Boolean).length;
  const partial = widths.find((n) => n > 0 && n < length);
  return `<article class="card">
    <div class="ai-line">${link('history-window')}<strong>${count} of 18 messages</strong></div>
    <div class="ai-history" aria-hidden="true">${widths
      .map((n) => `<i><b style="width:${(100 * n) / length}%"></b></i>`)
      .join('')}</div>
    <div class="ai-line"><small>Oldest</small><small>Newest</small></div>
    <p>${
      sent
        ? `<strong>${fmt(12000 - remaining)} of ${fmt(18 * length)} characters.</strong> Take the newest eight messages, stopping at 12,000 characters. ${partial ? 'Only the final ' + fmt(partial) + ' characters of the oldest included message fit.' : 'All eight fit in full.'}`
        : 'No prior turns enter this request. All 18 remain in the archive.'
    }</p>
    <p>The new question has its own field. Prior proposals, activity parts, submissions and web evidence are stripped from projected history. Their wording can still appear in the text.</p>
  </article>`;
}

export function contextLab() {
  const mapping = s.scenario === 'mapping',
    review = s.scenario === 'review',
    diagram = s.scenario === 'diagram';
  const blocked = diagram && s.diagram === 'blocked';
  const local = mapping && s.mapping === 'off';
  const sends = !blocked && !local;
  const ordinary = sends && !mapping;
  const source = blocked
    ? 'This question requires visual inspection. A text-only tutor without a vision route stops before inference.'
    : local
      ? 'The browser still runs local page matching. Without enabled tools, the tutor receives no mapping request.'
      : mapping
        ? 'Only page 6 text, book identity, title, page count and request metadata accompany a fixed mapping instruction. No neighboring sections or learner history.'
        : diagram
          ? s.diagram === 'secondary'
            ? 'A separate vision endpoint reads the original crop and returns a labeled description. The tutor receives derived text and highlight metadata without crop pixels.'
            : 'The selected highlight anchors the source page. The vision tutor receives the original crop, its metadata and the page text.'
          : review
            ? 'The first review source sets the page. A separate evidence block follows the stored links, even for messages outside the recent window.'
            : 'The reader is on page 6. The question and selected text supply lexical matches alongside the section title. The PDF stays in the browser.';
  const rule =
    blocked || local
      ? 'No model instructions or tools are dispatched.'
      : mapping
        ? 'The shared policy and a fixed prompt request one to four literal excerpts. Only map_source_page is exposed. Its schema accepts up to eight items.'
        : review
          ? 'The shared policy accompanies a review-practice request. The chat-only tools are unavailable. A later reassessment still requires approval.'
          : 'The shared policy asks the tutor to distinguish evidence from inference. With tools and suggestions enabled, it can read the prepared page, propose memory or build an activity. Search needs its own confirmation.';

  // The main learnerContext and reviewContext are separate fields. References
  // can overlap, so the review block must not inflate these main-field counts.
  const rows = [
    ['preferences', 'Preferences', 3, 3, 'All saved instructions'],
    ['notes', 'Notes', 14, 6, 'Nine match. Selected links first, then newest edits.'],
    [
      'reviews',
      'Reviews',
      10,
      6,
      'Seven match. Selected review first, then priority. Due IDs come from this subset.',
    ],
    [
      'practice',
      'Exercises',
      12,
      4,
      'Last four of five on this page. Question, attempt count and completion flag.',
    ],
    ['map', 'Index entries', 28, 6, 'First six of eight matching normalized substrings'],
    [
      'checkpoint',
      'Page markers',
      11,
      8,
      'First eight at the active reading cursor, plus up to four exercise prompts',
    ],
  ];
  return `<section class="ai-lab">
    <div class="ai-controls">${switches('scenario', 'Context scenario')}</div>
    <div class="ai-controls">
      ${mapping ? control('mapping', 'Tutor capability') : diagram ? control('diagram', 'Diagram route') : review ? control('review', 'Review route') : ''}
      ${ordinary ? control('history', 'Characters per prior message') : ''}
      <small>Illustrative book · No learner data</small>
    </div>
    <div class="grid">
      <article class="card"><div class="eyebrow">01 · Source selection</div>
        <h3>${blocked ? 'Vision required' : local ? 'Local mapping only' : mapping ? 'One isolated page' : diagram ? 'Selected crop' : review ? 'Linked review evidence' : 'Current PDF page'}</h3>
        <p>${source}</p>
        ${ordinary ? '<p>Page text is capped at 18,000 characters. A text selection can add 4,000. The question has its own 20,000-character limit.</p>' : ''}
        ${links(...(mapping ? ['mapping', 'mapping-tool'] : diagram ? ['prepare', 'extraction'] : review ? ['review-context'] : ['context', 'map']))}
      </article>
      <article class="card"><div class="eyebrow">02 · Model access</div>
        <h3>${sends ? 'Policy and permitted tools' : 'No request sent'}</h3><p>${rule}</p>
        ${ordinary && !review ? '<p>This example assumes no withheld answer. During ordinary practice, a recognized key can suppress images and filter source text.</p>' : ''}
        ${links(...(sends ? ['policy', 'tools', ...(ordinary && !review ? ['answer-guard'] : [])] : ['capability', 'prepare']))}
      </article>
    </div>
    <div class="grid">
      <article class="card">
        <div class="eyebrow">03 · Main request</div><h3>Sent / stored</h3>
        <p>${ordinary ? 'The colored share enters this request. The archive remains intact.' : 'These saved records stay outside this operation.'}</p>
        ${rows
          .map(([id, title, total, amount, why]) => {
            const sent = ordinary ? amount : 0;
            return `<div class="ai-record"><div class="ai-line">${link(id, title)}<strong>${sent} / ${total}</strong></div>
            <div class="ai-bar" aria-hidden="true"><b style="width:${(100 * sent) / total}%"></b></div>
            ${ordinary ? '<small>' + why + '</small>' : ''}</div>`;
          })
          .join('')}
      </article>
      <div class="ai-stack">
        ${historyStrip(ordinary)}
        ${
          review
            ? `<article class="card"><div class="eyebrow">Additional review block</div>
          <h3>Explicit links reach further</h3>
          <p>Example from this book · 3 pages, 2 highlights${s.review === 'vision' ? ' with original crops' : ' with image bytes removed'}, 4 notes and 5 older messages. Some records can also appear in the main request.</p>
          <p>Limits · 10 distinct pages, 5 highlights, 20 notes and 30 messages of up to 4,000 characters each.</p>${links('review-context', 'serialize-input')}</article>`
            : `<article class="card"><h3>What stays local?</h3>
            <p>The complete archive, source PDF, unrelated records and provider registration are outside the model prompt. The selected text itself may still contain personal information.</p>
            ${links('bundle', 'serialize-input', 'sessions')}</article>`
        }
      </div>
    </div>
  </section>`;
}

// Invented text token quantities illustrate replay cost. They are independent
// of source character limits, SDK usage reports, image units and pricing.
function passChart(passes) {
  const input = passes.reduce((sum, p) => sum + p.input, 0);
  const output = passes.reduce((sum, p) => sum + p.output, 0);
  const max = Math.max(1, ...passes.map((p) => p.input + p.output));
  return `<article class="card">
    <div class="eyebrow">Hypothetical text tokens</div>
    <div class="ai-line"><h3>${fmt(input + output)} total</h3>
      <div class="chips"><span class="ai-key ai-in">${fmt(input)} input</span><span class="ai-key ai-out">${fmt(output)} output</span></div>
    </div>
    ${passes
      .map(
        ({ name, input, output, meaning }) => `<div class="ai-record">
      <div class="ai-line"><strong>${esc(name)}</strong><small>${fmt(input)} in · ${fmt(output)} out</small></div>
      <div class="ai-bar" aria-hidden="true"><b style="width:${(input / max) * 100}%"></b><i style="width:${(output / max) * 100}%"></i></div>
      <small>${meaning}</small>
    </div>`,
      )
      .join('')}
    <p>${passes.length ? 'Invented numbers for comparing calls. No tokenizer, image charges, provider caching, hidden reasoning or pricing are modeled. Desktop does not report account balances or reset times through this response.' : 'No model request is needed for this operation.'}</p>
    ${links('response', 'tools')}
  </article>`;
}

// Observations from the first stable CF5 run. Keep the logged sample separate from
// synthetic token examples. See release-checks and e2e/flagship.spec.ts.
function measuredRun() {
  const timings = [
    ['Prepare three pages', 232],
    ['Pause and resume', 298],
    ['Export and inspect', 94],
    ['Import and compare', 1398],
    ['Restore visuals and crops', 912],
    ['Prepare remaining pages', 433],
  ];
  const peak = Math.max(...timings.map(([, v]) => v));
  return `<section class="ai-lab">
 <div class="ai-controls">${switches('job', 'Operation')}</div>
 <article class="card"><h4>Recorded workload · Offline fixture</h4>
 <h2>One study session across eight pages</h2>
 <p>The first stable CF5 run used a synthetic book, the mock tutor and a simulated search. The browser test recorded call counts and elapsed times. It collected no provider token counts.</p>
 <div class="ai-stats"><div><strong>60</strong>Saved messages</div><div><strong>16</strong>Mock tutor calls</div><div><strong>1</strong>Simulated lookup</div></div>
 </article>
 <div class="grid">
 <article class="card"><h3>Selected steps</h3>
 ${timings.map(([label, ms]) => `<div class="ai-record"><div class="ai-line"><span>${label}</span><strong>${fmt(ms)} ms</strong></div><div class="ai-bar"><b style="width:${(100 * ms) / peak}%"></b></div></div>`).join('')}</article>
 <article class="card"><h3>How to read this sample</h3><p>The full test took 11.85 seconds on the recorded macOS and Chrome setup. The bars compare individual operations and omit other parts of the test. They include browser and test overhead.</p>
 <p>Many turns can come from local commands or submissions. A saved message count alone cannot establish inference cost. The simulated provider also skips real service latency.</p>
 <p>Open Desktop test record → Source for the original measurements and the counters that produced them.</p>
 ${links('release-checks', 'mock', 'commands', 'transcript')}</article></div></section>`;
}
export function inferenceLab() {
  if (s.job === 'fixture') return measuredRun();
  const local = s.job === 'local',
    search = s.job === 'search',
    chat = s.job === 'chat';
  const secondary = chat && ['ocr', 'vision'].includes(s.source),
    hit = secondary && s.cache === 'hit';
  const native = search && s.lookup === 'native';
  const model = choices.model.find(([v]) => v === s.model)[1];
  const rounds = local ? 0 : Number(s.rounds);
  const passes = [],
    path = [];
  const stage = (id, name, why) => path.push({ id, name, why });
  stage(
    local ? 'commands' : 'context',
    'Browser',
    local
      ? 'An explicit “Save a preference” command is parsed and validated locally.'
      : 'The browser projects the source and relevant saved records into a bounded request.',
  );
  if (local) {
    stage(
      'consent',
      'Authorization',
      'The explicit instruction authorizes this exact change. No tutor proposal is needed.',
    );
    stage(
      'working',
      'IndexedDB',
      'The accepted preference is saved with this book. A future tutor request can include it.',
    );
  } else {
    if (secondary) {
      const role = s.source === 'ocr' ? 'OCR' : 'Vision';
      stage(
        hit ? 'extraction-cache' : 'visual-endpoint',
        hit ? role + ' cache hit' : 'Local ' + role,
        hit
          ? 'The 32-entry memory cache reuses a reading for the same source, settings and intent. The primary tutor still receives its text.'
          : 'A separate local endpoint receives pixels and instructions. Only the labeled reading goes forward. OCR can transcribe but cannot explain a diagram.',
      );
      if (!hit)
        passes.push({
          name: 'Local ' + role,
          input: 90,
          output: 320,
          meaning: 'Read one image. Image units excluded.',
        });
    } else if (chat) {
      stage(
        'extraction',
        s.source === 'crop' ? 'Original crop' : 'Embedded text',
        s.source === 'crop'
          ? 'The vision-capable primary tutor receives the image directly. No separate reading is cached.'
          : 'Adequate PDF text and a nonvisual question avoid a separate extraction request.',
      );
    }
    if (search) {
      stage(
        'search-guard',
        'Public topic',
        'The learner confirms one checked topic. Search bypasses the ordinary visual extraction route.',
      );
      stage(
        s.lookup,
        native ? 'Hosted search' : 'Brave Search',
        native
          ? 'An eligible OpenAI API model runs an isolated retrieval request with one hosted tool use.'
          : 'A single external lookup returns up to five sources. The search request contains no learner profile or PDF.',
      );
      if (native)
        passes.push({
          name: 'Native retrieval',
          input: 130,
          output: 380,
          meaning: 'Public query and retrieval instructions → evidence.',
        });
    }
    stage(
      s.model === 'hosted' ? 'openai' : s.model === 'local' ? 'compatible' : 'delegated',
      model,
      (s.model === 'local'
        ? 'A loopback compatible model performs inference on this device.'
        : s.model === 'delegated'
          ? 'Hosted inference uses the selected ChatGPT registration.'
          : 'Hosted inference uses a separate API account.') +
        (search
          ? ' Usable results accompany the tutor request. No results would skip this pass.'
          : ' The prompt includes instructions, context and enabled tool definitions.'),
    );
    if (rounds)
      stage(
        search ? 'search-tool' : 'tools',
        'Tool continuation',
        search
          ? 'Matching retrieval calls reuse the same evidence. No further external lookups occur.'
          : 'The server validates each call and returns its result under the original call ID. The next model request carries the continuation.',
      );
    stage(
      'transcript',
      'Transcript',
      'A completed reply is validated and saved locally.' +
        (search
          ? ' Saved citations reopen without another lookup.'
          : ' A proposed record still needs approval.'),
    );
    const base = 1400 + (search ? 500 : secondary ? 320 : 0);
    for (let i = 0; i <= rounds; i++) {
      const final = i === rounds;
      passes.push({
        name: 'Tutor ' + (i + 1) + (final ? ' · answer' : ' · tool request'),
        input: base + 240 * i,
        output: final ? 360 : 80,
        meaning:
          (i
            ? 'Replay the original request and ' +
              i +
              (i === 1 ? ' call/result pair.' : ' call/result pairs.')
            : 'Start with the prepared request.') +
          (final ? ' Return the reply.' : ' Emit one complete call.'),
      });
    }
  }
  return `<section class="ai-lab">
    <div class="ai-controls">${switches('job', 'Operation')}</div>
    ${
      local
        ? ''
        : `<div class="ai-controls">
      ${control('model', 'Primary tutor')}
      ${chat ? control('source', 'Source path') : control('lookup', 'Retrieval', s.model === 'hosted' ? choices.lookup : choices.lookup.slice(0, 1))}
      ${secondary ? control('cache', 'Derived reading') : ''}
      <div><span>Tool rounds</span>${switches('rounds', 'Tool rounds')}</div>
    </div>`
    }
    <div class="ai-stats" aria-live="polite">
      <div><strong>${passes.length}</strong>Model requests</div><div><strong>${search ? 1 : 0}</strong>Web lookups</div><div><strong>${local ? 0 : 1 + rounds}</strong>Tutor passes</div>
    </div>
    <small>Scenario only · No requests sent. Model requests include tutor passes and any separate model calls.</small>
    <div class="grid"><article class="card">
      <div class="eyebrow">Execution path</div><h3>Where work happens</h3>
      <ol class="ai-path">${path.map(({ id, name, why }) => `<li>${link(id, name)}<p>${why}</p></li>`).join('')}</ol>
    </article>
    <div class="ai-stack">${passChart(passes)}
      ${
        local
          ? ''
          : `<article class="card"><h3>Why calls add up</h3>
        <p>Each enabled loop allows three batches and six calls in total. This example uses one call per batch, then a final answer. Each continuation adds an illustrative 80 tokens of call arguments and 160 of tool results to the next input.</p>
        <p>${
          search
            ? 'The app initiates one lookup. The example adds 500 evidence tokens to a base of 1,400. Native retrieval requires an eligible API route.'
            : 'The example starts with 1,400 input tokens. A secondary reading adds 320 tokens even on a cache hit. Only the separate reading call is saved.'
        }</p>
        ${links(...(search ? ['search', 'native', 'search-tool'] : ['extraction-cache', 'serialize-input']))}
      </article>`
      }
    </div></div>
  </section>`;
}
