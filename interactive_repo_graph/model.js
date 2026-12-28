export const $ = (s) => document.querySelector(s);
export const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
export const icon = (i, size = 17) =>
  `<svg class="icon" width="${size}" height="${size}" aria-hidden="true" focusable="false"><use href="./icons.svg#${i}"/></svg>`;
export const act = (action, ic, title, label = '', cl = '') =>
  `<button class="btn ${cl}" data-do="${esc(action)}" aria-label="${esc(title)}" title="${esc(title)}">${ic ? icon(ic) : ''}${esc(label)}</button>`;
export const dataset = await fetch('./graph.json')
  .then((r) => {
    if (!r.ok) throw Error('Missing snapshot');
    return r.json();
  })
  .catch(() => {
    $('#main').textContent =
      'Unable to open graph.json. Serve this folder over HTTP or restore the checked-in snapshot.';
    throw Error('Missing architecture snapshot');
  });
export const { nodes, edges, modules, revision, repository, changes } = dataset;
export const by = new Map(nodes.map((n) => [n.id, n])),
  get = (id) => by.get(id),
  kinds = (k) => nodes.filter((n) => n.kind === k);
export const live = (n) =>
  !['release', 'proposal', 'journey', 'historical', 'principle', 'question'].includes(n.kind);
export function ancestors(id) {
  const a = [];
  let n = get(id);
  while (n) {
    a.unshift(n);
    n = get(n.parent);
  }
  return a;
}
export const group = (id) => ancestors(id)[1]?.id || 'desktop';
export const inGarden = (id) => group(id) === 'garden';
export const groups = ['workspace', 'reader', 'tutor', 'learning', 'activities', 'storage'];
export const palette = {
  desktop: ['#b69bff', 'Layers3'],
  workspace: ['#68b1ff', 'PanelsTopLeft'],
  reader: ['#44d6b0', 'BookOpen'],
  tutor: ['#b399ff', 'Bot'],
  learning: ['#ffb467', 'BrainCircuit'],
  activities: ['#f88fba', 'Shapes'],
  storage: ['#58cce6', 'Database'],
  garden: ['#b3db79', 'Sprout'],
};
const icons = {
  panels: 'PanelLeft',
  composer: 'MessageSquareText',
  settings: 'Settings',
  pdf: 'FileText',
  map: 'Map',
  reading: 'BookOpenText',
  chat: 'Workflow',
  context: 'Layers',
  tools: 'Boxes',
  highlight: 'Highlighter',
  notes: 'NotebookText',
  reviews: 'Clock3',
  quiz: 'CircleHelp',
  plot: 'ChartSpline',
  chart: 'ChartColumn',
  database: 'HardDrive',
  bundle: 'Archive',
  schema: 'Braces',
  policy: 'ScrollText',
  consent: 'ShieldCheck',
  runtime: 'Cpu',
  preferences: 'SlidersHorizontal',
  extraction: 'ScanLine',
  search: 'Globe',
  practice: 'GraduationCap',
  geometry: 'Shapes',
  app: 'Monitor',
  providers: 'Cloud',
  transcript: 'MessageCircle',
  math: 'Sigma',
  scheduler: 'Timer',
  interaction: 'MousePointerClick',
  identity: 'Fingerprint',
  receipt: 'ClipboardCheck',
};
const symbols = {
  state: 'Database',
  component: 'PanelsTopLeft',
  schema: 'Braces',
  tool: 'Box',
  service: 'Cog',
  function: 'SquareFunction',
  model: 'Bot',
  adapter: 'Cable',
  policy: 'ScrollText',
  principle: 'Lightbulb',
  question: 'CircleHelp',
  journey: 'Route',
  release: 'ShieldCheck',
  historical: 'History',
  external: 'Globe',
  proposal: 'Leaf',
};
export const glyph = (id) => palette[id]?.[1] || icons[id] || symbols[get(id)?.kind] || 'Component';
export const color = (id) => palette[group(id)]?.[0] || palette.desktop[0];
export const tint = (id) => `style="--tone:${color(id)}"`;
export const link = (id, label = get(id)?.label, cl = '') =>
  `<button data-id="${id}" class="ref ${cl}" ${tint(id)}>${icon(glyph(id), 15)}<span>${esc(label)}</span></button>`;
export const tags = {
  verified: 'Tested',
  unverified: 'Live unverified',
  partial: 'Partial',
  historical: 'Historical',
  question: 'Open question',
  proposed: 'Proposed',
  principle: 'Principle',
};
export const status = (n) => `<span class="status ${n.status}">${tags[n.status]}</span>`;
export const repo = 'https://github.com/' + repository;
export const srcLink = (file, line, end, rev = revision) =>
  repo + '/blob/' + rev + '/' + file + (line ? '#L' + line + (end > line ? '-L' + end : '') : '');
export const route = (view, label, param = '', cl = '') =>
  `<button class="btn ${cl}" data-go="${view}" data-param="${esc(param)}">${esc(label)}${icon('ArrowRight', 15)}</button>`;
export const state = {};
export const match = (n) => !state.status || n.status === state.status;
export const allowed = (x) =>
  (state.gg || (!inGarden(x.from) && !inGarden(x.to))) &&
  (!state.rel || state.rel === x.type) &&
  (!state.basis || state.basis === x.basis);
export function relations(id) {
  return edges.filter(
    (x) =>
      (x.from === id || x.to === id) && allowed(x) && match(get(x.from === id ? x.to : x.from)),
  );
}
export const counts = (id) =>
  nodes.filter((n) => live(n) && group(n.id) === id && n.id !== id).length;
export function children(id) {
  const priority = get(id).featured || [];
  return nodes
    .filter((n) => n.parent === id && live(n))
    .sort((a, b) => (priority.indexOf(a.id) + 1 || 99) - (priority.indexOf(b.id) + 1 || 99));
}
export const pages = {
  map: ['Network', 'Architecture'],
  near: ['Focus', 'Neighborhood'],
  flow: ['Workflow', 'Execution flow'],
  journeys: ['Route', 'User journeys'],
  ai: ['Bot', 'AI affordances'],
  life: ['Database', 'Data lifecycle'],
  principles: ['Lightbulb', 'Design principles'],
  labs: ['FlaskConical', 'Interactive labs'],
  questions: ['CircleHelp', 'Design questions'],
  release: ['ShieldCheck', 'Release readiness'],
  inventory: ['FileCode2', 'Source index'],
  changes: ['GitCompareArrows', 'Revision changes'],
  garden: ['Sprout', 'GlossaryGarden'],
  notebook: ['NotebookPen', 'My annotations'],
};
export const pick = (key, options, val, label) =>
  `<select aria-label="${esc(label)}" data-change="${key}">${options.map(([k, v]) => `<option value="${esc(k)}" ${String(k) === String(val) ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>`;
