import {
  esc,
  icon,
  act,
  nodes,
  get,
  kinds,
  glyph,
  tint,
  link,
  status,
  route,
  pick,
  state as s,
  dataset,
  modules,
  revision,
  changes,
  srcLink,
  pages,
  repo,
} from './model.js';
import { renderLabs } from './labs.js';

const chips = (ids) => `<div class="chips">${ids.map((id) => link(id)).join('')}</div>`;
const options = (list) => list.map((n) => [n.id, n.label]);
const selected = (list) => list.find((n) => n.id === s.param) || list[0];
const body = (intro, content, controls = '') =>
  `<div class="doc"><div class="page-title"><div><h1>${icon(pages[s.view][0], 25)}${pages[s.view][1]}</h1><p>${intro}</p></div>${controls}</div>${content}</div>`;
const info = (id) =>
  `<article class="card" ${tint(id)}>${link(id, undefined, 'title')}<p>${esc(get(id).summary)}</p></article>`;
const tab = (i, label) => act('step:' + i, '', label, label, i === s.step ? 'accent' : '');

function journeys() {
  const list = kinds('journey');
  return body(
    'Pick a learning activity to follow its execution, including where data crosses a boundary.',
    `<div class="grid">${list.map((n) => `<article class="card"><div class="row">${link(n.id, undefined, 'title')}<small>${n.steps.length} steps</small></div><p>${esc(n.summary)}</p><div class="ribbon">${n.steps.map(([id, , stage]) => `<button data-id="${id}" ${tint(id)} title="${esc(stage + ' · ' + get(id).label)}" aria-label="${esc(get(id).label)}"></button>`).join('')}</div>${route('flow', 'Follow execution', n.id)}</article>`).join('')}</div>`,
    route('life', 'Trace a record'),
  );
}
function flow() {
  const list = kinds('journey'),
    n = selected(list),
    i = Math.min(n.steps.length - 1, s.step);
  const [id, text, stage] = n.steps[i],
    t = get(id);
  const details = [
    ['Input', t.input],
    ['Output', t.output],
    ['Authorization', t.guard],
    ['Lifetime', t.state],
    ['Failure', t.failure],
  ];
  return body(
    'Select any step to see what runs, what changes and how the next step starts.',
    `<article class="card">
 <div class="row">${link(n.id, undefined, 'title')}${status(n)}</div><p>${esc(n.summary)}</p>
 <div class="ribbon">${n.steps.map(([, label], j) => `<button data-do="step:${j}" title="${esc(label)}" aria-label="Step ${j + 1}" class="${j === i ? 'now' : j < i ? 'done' : 'pending'}"></button>`).join('')}</div>
 <div class="row">${act('step:' + Math.max(0, i - 1), 'ArrowLeft', 'Previous step')}<strong>Step ${i + 1} of ${n.steps.length}</strong>${act('step:' + Math.min(n.steps.length - 1, i + 1), 'ArrowRight', 'Next step', '', 'accent')}<span class="stretch"></span>${route('journeys', 'All journeys')}</div></article>
 <div class="trace"><div class="steps">${n.steps.map(([key, , tag], j) => `<button data-do="step:${j}" class="step ${i === j ? 'current' : ''}" ${tint(key)}><i>${j + 1}</i><span><b>${esc(get(key).label)}</b><small>${esc(tag)}</small></span>${icon('ChevronRight', 15)}</button>`).join('')}</div>
 <section class="card pinned" ${tint(id)}><h4>${esc(stage)} · Step ${i + 1}</h4><h2>${esc(text)}</h2>${link(id)}<p>${esc(t.summary)}</p>${details.map(([title, v]) => (v ? `<h4>${title}</h4><p>${esc(v)}</p>` : '')).join('')}${i < n.steps.length - 1 ? `<hr><h4>Next handoff</h4>${act('step:' + (i + 1), 'CornerDownRight', n.steps[i + 1][1], get(n.steps[i + 1][0]).label)}` : route('life', 'Inspect data lifetimes')}</section></div>`,
    pick('param', options(list), n.id, 'Learning activity'),
  );
}
function ai() {
  const paths = [
    [
      'observe',
      'Observe',
      'A window into one book',
      'The browser chooses the evidence before the model sees it. A page tool reads that prepared excerpt.',
      ['context', 'history-window', 'page-tool', 'review-context', 'answer-guard'],
      'context',
    ],
    [
      'interpret',
      'Interpret',
      'Text, pixels or derived text',
      'Connection capabilities determine the route. A separate visual service can see an original image even when the tutor sees only derived text.',
      ['capability', 'extraction', 'visual-endpoint', 'extraction-cache', 'mapping-tool'],
      'inference',
    ],
    [
      'retrieve',
      'Retrieve',
      'A confirmed public query',
      'Permission is scoped to the approved topic. Follow the local privacy checks and the route to external evidence.',
      ['search-guard', 'search-tool', 'brave', 'native', 'citations'],
      'inference',
    ],
    [
      'generate',
      'Generate',
      'Instructions and bounded tools',
      'A teaching instruction guides the reply. Allowed functions, validation and the renderer limit what a model can produce.',
      ['policy', 'tools', 'presentation-tools', 'response', 'lesson', 'interaction'],
      'widgets',
    ],
    [
      'modify',
      'Propose & save',
      'Who can change a learning record?',
      'A proposal can persist inside the reply. Authorizing a separate record takes another decision. Explicit commands have their own path.',
      ['proposal', 'memory-tool', 'consent', 'commands', 'receipt', 'reassessment'],
      'consent',
    ],
    [
      'connect',
      'Connect',
      'Model access and session boundaries',
      'Provider settings change which images and tools can be used. Configured sessions and account registration have different lifetimes.',
      [
        'providers',
        'runtime',
        'sessions',
        'adapters',
        'delegated',
        'compatible',
        'openai',
        'claude',
        'gemini',
      ],
      'inference',
    ],
  ];
  const [id, , title, summary, systems, lab] = paths.find((p) => p[0] === s.param) || paths[0];
  return body(
    'Explore the boundary between instruction, model capability, application authority and learner choice.',
    `<div class="pills">${paths.map(([k, label]) => route('ai', label, k, k === id ? 'accent' : '')).join('')}</div>
 <article class="card feature"><h2>${title}</h2><p>${summary}</p><div class="chips">${route('labs', 'Try a scenario', lab, 'accent')}${link('policy', 'Read tutor instructions')}</div></article>
 <div class="grid">${systems.map(info).join('')}</div>`,
  );
}

// A record's selection for a request is distinct from its presence in a file.
const lifetimes = [
  [
    'transcript',
    'Conversation',
    'composer',
    'chat',
    'history-window',
    'bundle',
    'A reply can refer to a saved user message. Only a bounded recent window enters ordinary chat. Clearing working books leaves exported copies alone.',
  ],
  [
    'highlight',
    'Highlights',
    'manual-mark',
    'crop',
    'context',
    'bundle',
    'Deleting a highlight also removes the asset and detaches links. A selected highlight can supply evidence for an AI turn.',
  ],
  [
    'notes',
    'Learning notes',
    'proposal',
    'consent',
    'context',
    'bundle',
    'Related notes can surface in a later request. Deletion detaches review and receipt references.',
  ],
  [
    'preferences',
    'Preferences',
    'commands',
    'consent',
    'context',
    'bundle',
    'Edits change future tutor instructions. A deletion can’t retract a request already sent.',
  ],
  [
    'attempts',
    'Exercise attempts',
    'practice',
    'interaction',
    'context',
    'bundle',
    'A linked submission creates evidence. Practice summaries are selected by page. Completion remains a separate decision.',
  ],
  [
    'reviews',
    'Review history',
    'proposal',
    'scheduler',
    'review-context',
    'bundle',
    'An accepted reassessment advances history. Priority controls the next date. Passing that date does not delete the evidence.',
  ],
  [
    'map',
    'Source structure',
    'pdf',
    'index',
    'context',
    'bundle',
    'Sections and index entries travel with the book. A matching index entry may be included in a turn.',
  ],
  [
    'checkpoint',
    'Section progress',
    'boundary',
    'mapping',
    'reading',
    'bundle',
    'Old page maps retire as the preparation window advances. Reading position and review status are independent.',
  ],
  [
    'extraction-cache',
    'Derived evidence',
    'crop',
    'visual-endpoint',
    'extraction',
    'environment',
    'Derived results can be reused in memory. Later records may preserve excerpts. Clearing the cache or leaving the session discards the cache itself.',
  ],
  [
    'sessions',
    'Tutor connection',
    'settings',
    'gateway',
    'runtime',
    'adapters',
    'A handle expires on idle timeout or server termination. Delegated registration is installation-local and separate from the book.',
  ],
];
function lifecycle() {
  const [key, , from, modify, read, end, comment] =
      lifetimes.find((p) => p[0] === s.param) || lifetimes[0],
    book = end === 'bundle';
  const chain = [
    ['Origin', from],
    ['Processing', modify],
    ['Record', key],
    ['Retrieval', read],
    [book ? 'Portable copy' : 'Boundary', end],
  ];
  return body(
    'Follow one record from creation through later use. Select a stop to inspect the implementation.',
    `<div class="pills">${lifetimes.map(([k, name]) => route('life', name, k, k === key ? 'accent' : '')).join('')}</div>
 <div class="card"><div class="row">${link(key, undefined, 'title')}<span class="status">${book ? 'Book state' : key === 'sessions' ? 'Installation' : 'Temporary'}</span></div>
 <p>${comment}</p><div class="chain">${chain.map(([label, id]) => `<button data-id="${id}" ${tint(id)}><small>${label}</small>${icon(glyph(id), 24)}<b>${get(id).label}</b></button>`).join('')}</div></div>
 <div class="grid">${[key, read, book ? 'clear' : end].map(info).join('')}</div>`,
    route('labs', 'Test portability', 'portable'),
  );
}
function principles() {
  const section = (name, k) =>
    `<h2>${name}</h2><div class="grid">${kinds(k)
      .map(
        (n) =>
          `<article class="card">${status(n)}<h3>${link(n.id, undefined, 'title')}</h3><p>${esc(n.summary)}</p>${n.limit ? `<h4>Enforcement and limits</h4><p>${esc(n.limit)}</p>` : ''}${chips(n.targets)}</article>`,
      )
      .join('')}</div>`;
  return body(
    'Interpretations grounded in code and project decisions. Select a principle to inspect its sources.',
    section('Design commitments', 'principle') + section('Superseded intentions', 'historical'),
    route('questions', 'Compare alternatives'),
  );
}
function questions() {
  const list = kinds('question'),
    n = selected(list),
    impacted = n.impact[s.step - 1] || n.targets;
  return body(
    'These are open hypotheses. Compare the trade-offs and attach a personal question to the idea.',
    `<div class="pills">${list.map((q, i) => route('questions', String(i + 1).padStart(2, '0'), q.id, q === n ? 'accent' : '').replace('data-param=', `title="${esc(q.label)}" data-param=`)).join('')}</div>
 <article class="card feature">${status(n)}<h2>${esc(n.label)}</h2><div class="chips">${tab(0, 'Compare both')}${n.options.map(([name], i) => tab(i + 1, name)).join('')}</div></article><div class="grid">${n.options.map(([name, description], i) => (s.step > 0 && s.step !== i + 1 ? '' : `<article class="card"><h4>Hypothesis ${i ? 'B' : 'A'}</h4><h2>${esc(name)}</h2><p>${esc(description)}</p>${chips(n.impact[i])}</article>`)).join('')}</div>
 <h3>Systems in play</h3><p>${link(n.id, 'Inspect or annotate this question')}</p><div class="grid">${impacted.map(info).join('')}</div>`,
    pick('param', options(list), n.id, 'Design question'),
  );
}

function garden() {
  const items = kinds('proposal').filter((n) => n.phase);
  const n = selected(items),
    next = items.filter((t) => t.requires.includes(n.id));
  const pathway = (ids) => ids.map((id) => route('garden', get(id).label, id)).join('');
  return body(
    'Proposed architecture only. Select a feature in the dependency order to examine its impact on Desktop.',
    `<div class="roadmap">${['Scope', 'Content', 'Shared records', 'Services', 'Practice']
      .map(
        (label, i) =>
          `<div><h4>0${i + 1} · ${label}</h4>${items
            .filter((t) => t.phase === i + 1)
            .map((t) => route('garden', t.label, t.id, t === n ? 'accent' : ''))
            .join('')}</div>`,
      )
      .join('')}</div>
 <article class="card plan"><div class="row">${link(n.id, undefined, 'title')}${status(n)}</div><p>${esc(n.summary)}</p><h4>Proposed migration</h4><p>${esc(n.migration)}</p><h4>Regression risk</h4><p>${esc(n.risk)}</p>
 <div class="grid"><div><h4>Requires</h4><div class="chips">${pathway(n.requires) || 'Start with existing book identities'}</div></div><div><h4>Enables</h4><div class="chips">${pathway(next.map((t) => t.id)) || 'End of this proposed path'}</div></div></div></article>
 <h2>Impact on existing systems</h2><p>These are candidates for reuse or extension. Select a system to check its current boundaries.</p>
 <div class="impact">${n.targets.map((id) => `<article class="card" ${tint(id)}>${link(id, undefined, 'title')}<h4>${n.reuse.includes(id) ? 'Candidate for reuse' : 'Needs extension'}</h4><p>${esc(get(id).summary)}</p><h4>Constraint to preserve</h4><p>${esc(get(id).guard || get(id).state || get(id).limit || get(id).failure || get(id).output || 'Preserve existing behavior and test coverage.')}</p></article>`).join('')}</div>`,
    route('map', 'See layer on map'),
  );
}
function release() {
  const list = kinds('release');
  return body(
    `Evidence at <code>${revision.slice(0, 7)}</code>. Logged checks apply to their original environment. These checkpoints do not certify a new build.`,
    `<div class="pills">${[
      ['', 'All checkpoints'],
      ['partial', 'Partial'],
      ['unverified', 'Live unverified'],
      ['verified', 'Tested'],
    ]
      .map(([k, t]) => route('release', t, k, k === s.param ? 'accent' : ''))
      .join('')}</div>
 <div class="grid">${list
   .filter((n) => !list.some((t) => t.status === s.param) || n.status === s.param)
   .map(
     (n) =>
       `<article class="card">${status(n)}<h3>${link(n.id, undefined, 'title')}</h3><p>${esc(n.summary)}</p><h4>Before shipping</h4><p>${esc(n.limit)}</p>${chips(n.targets)}</article>`,
   )
   .join('')}</div>`,
  );
}
const fileSearch = `<input type="search" id="file-search" aria-label="Filter files and exports" placeholder="Filter files and exports…">`;
const external = (f, title = f, line = 0, rev = revision) =>
  `<a target="_blank" rel="noreferrer" href="${esc(srcLink(f, line, line, rev))}">${esc(title)} ${icon('ArrowUpRight', 13)}</a>`;
function inventory() {
  const files = Object.keys(modules);
  const f = files.includes(s.param) ? s.param : 'src/main.tsx',
    m = modules[f] || modules[files[0]];
  const show = (paths) =>
    `<div class="chips">${paths.map((p) => (files.includes(p) ? route('inventory', p, p) : external(p))).join('') || '<small>None indexed</small>'}</div>`;
  const related = nodes.filter((n) => n.refs.some((r) => r.file === f && !r.via));
  return body(
    `${files.length} source modules at <code>${revision.slice(0, 7)}</code>. Follow local imports, exported symbols and their curated architecture entries.`,
    `<div class="inventory"><div>${fileSearch}<div class="file-list">${files.map((p) => `<button data-file="${esc([p, ...modules[p].symbols.map((t) => t.name)].join(' '))}" class="${f === p ? 'chosen' : ''}" data-go="inventory" data-param="${esc(p)}">${esc(p)}</button>`).join('')}</div></div>
 <article class="card"><h3>${external(f)}</h3><h4>Architecture entries</h4>${related.length ? chips(related.map((n) => n.id)) : '<p>No direct excerpts in the curated graph.</p>'}
 <h4>Imports</h4>${show(m.imports)}<h4>Imported by</h4>${show(files.filter((p) => modules[p].imports.includes(f)))}
 <h4>Named exports</h4><div class="exports">${m.symbols.map((t) => external(f, t.name + ' · L' + t.line, t.line)).join('') || 'None indexed'}</div></article></div>`,
  );
}
function compare() {
  const prev = dataset.previous;
  const list = changes.filter(
    (c) =>
      !['added', 'modified', 'removed', 'affected'].includes(s.param) ||
      (s.param === 'affected' ? c.nodes.length : c.type === s.param),
  );
  return body(
    `<a target="_blank" rel="noreferrer" href="${repo}/compare/${prev}...${revision}">${prev.slice(0, 7)} → ${revision.slice(0, 7)} ${icon('ArrowUpRight', 14)}</a> · ${changes.length} changes in tracked source, tests and documentation. Potential impact is based on file references.`,
    `<div class="pills">${[
      ['', 'All files'],
      ['added', 'Added'],
      ['removed', 'Removed'],
      ['modified', 'Modified'],
      ['affected', 'Linked to nodes'],
    ]
      .map(([k, name]) => route('changes', name, k, k === s.param ? 'accent' : ''))
      .join('')}</div>
 ${
   list
     .map(
       (
         c,
       ) => `<section class="change" data-file="${esc([c.file, ...c.added, ...c.removed].join(' '))}"><div class="row">${external(c.file, c.file, 0, c.type === 'removed' ? prev : revision)}<span class="status">${esc(c.type)}</span></div>
 ${c.added.length ? `<p class="out">+ ${esc(c.added.join(', '))}</p>` : ''}${c.removed.length ? `<p class="removed">− ${esc(c.removed.join(', '))}</p>` : ''}${chips(c.nodes)}${c.previousNodes?.length ? `<small>Previously linked to ${esc(c.previousNodes.join(', '))}</small>` : ''}</section>`,
     )
     .join('') || '<p>No files in this category.</p>'
 }`,
    fileSearch,
  );
}
function notes(list) {
  return body(
    'Saved in this browser on this site. Open a node and choose Annotate to add a private note, question or proposal.',
    list.length
      ? `<div class="grid">${list.map((a) => `<article class="card annotation"><h4>${esc(a.type)} · ${esc(a.when)}</h4><p>${esc(a.body)}</p>${get(a.id) ? link(a.id) : esc(a.id + ' · retired')}</article>`).join('')}</div>`
      : `<article class="card"><h2>No annotations yet</h2><p>Try a design question and record your own approach.</p>${route('questions', 'Explore questions')}</article>`,
    list.length ? act('export', 'Download', 'Export notes', 'Export JSON') : '',
  );
}
export function renderView(notebook) {
  return {
    journeys,
    flow,
    ai,
    life: lifecycle,
    principles,
    questions,
    garden,
    release,
    inventory,
    changes: compare,
    notebook: () => notes(notebook),
    labs: renderLabs,
  }[s.view]();
}
