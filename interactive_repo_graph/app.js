import {
  $,
  esc,
  icon,
  act,
  dataset,
  nodes,
  edges,
  modules,
  revision,
  get,
  live,
  inGarden,
  groups,
  children,
  ancestors,
  glyph,
  color,
  tint,
  link,
  tags,
  status,
  repo,
  srcLink,
  route,
  state as s,
  relations,
  pages,
  pick,
} from './model.js';
import { mount, unmount, graphAction, listNeighbors, camera } from './graph.js';
import { renderView } from './views.js';
import { labEvent } from './labs.js';

const $main = $('#main'),
  panel = $('#inspector'),
  dialog = $('#finder'),
  opts = $('#options');
let stack = [],
  cursor = -1,
  noticeTimer,
  notebook = [],
  nav = false;
const cameras = new Map();
let lastGraph = '';
const storage = 'autodidaction:architecture:annotations:v1';
try {
  const old = JSON.parse(localStorage.getItem(storage) || '[]');
  if (Array.isArray(old))
    notebook = old.filter(
      (x) =>
        typeof x?.body === 'string' &&
        typeof x.id === 'string' &&
        typeof x.key === 'string' &&
        ['Annotation', 'Question', 'Proposal'].includes(x.type),
    );
} catch {
  /* Browser privacy settings can disable local storage. Saving reports an explicit error. */
}
function toast(msg) {
  const m = $('#message');
  m.textContent = msg;
  m.classList.add('show');
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => m.classList.remove('show'), 2900);
}
function save(notes) {
  try {
    localStorage.setItem(storage, JSON.stringify(notes));
    notebook = notes;
    return true;
  } catch {
    toast('Local storage unavailable. Keep a copy before closing.');
    return false;
  }
}
const isGraph = () => s.view === 'map' || s.view === 'near';
const defaults = {
  view: 'map',
  node: '',
  focus: '',
  tab: 'about',
  param: '',
  step: 0,
  dir: 'both',
  depth: 1,
  rel: '',
  basis: '',
  status: '',
  gg: false,
};
function encode() {
  const q = new URLSearchParams();
  for (const k in defaults) if (s[k] !== defaults[k]) q.set(k, s[k]);
  if (s.open.size) q.set('open', [...s.open].join(','));
  return '#' + (q.toString() || 'view=map');
}
function readHash() {
  Object.assign(s, defaults);
  const q = new URLSearchParams(location.hash.slice(1));
  for (const k of Object.keys(defaults)) if (q.has(k)) s[k] = q.get(k);
  if (!Object.hasOwn(pages, s.view)) s.view = 'map';
  if (!get(s.node)) s.node = '';
  if (!get(s.focus)) s.focus = '';
  if (!['about', 'links', 'source', 'notes'].includes(s.tab)) s.tab = 'about';
  if (!['in', 'out', 'both'].includes(s.dir)) s.dir = 'both';
  if (!Object.hasOwn(tags, s.status)) s.status = '';
  if (!edges.some((e) => e.type === s.rel)) s.rel = '';
  if (!['inferred', 'observed'].includes(s.basis)) s.basis = '';
  s.gg = s.gg === 'true' || s.view === 'garden' || [s.node, s.focus].some((id) => inGarden(id));
  s.step = Number.isInteger(+s.step) ? Math.max(0, +s.step) : 0;
  s.depth = [1, 2, 3].includes(+s.depth) ? +s.depth : 1;
  s.open = new Set((q.get('open') || '').split(',').filter((id) => get(id)));
  if (s.view === 'near' && !s.focus) s.focus = s.node || 'chat';
  if (s.view === 'map' && s.node) showAncestors(s.node);
}
function showAncestors(id) {
  const trail = ancestors(id);
  let expanded = false;
  trail.slice(1, -1).forEach((n, j) => {
    if (!s.open.has(n.id) && (j > 0 || !(n.featured || []).includes(trail[j + 2].id))) {
      expanded = true;
      s.open.add(n.id);
    }
  });
  return expanded;
}
function update(replace = false) {
  const h = encode();
  if (h !== stack[cursor]) {
    if (!replace || cursor === -1) {
      stack = stack.slice(0, cursor + 1);
      cursor++;
    }
    stack[cursor] = h;
    history[replace ? 'replaceState' : 'pushState']({ cursor }, '', h);
  }
}
function move(v, param = '', id = '', focus = '') {
  Object.assign(s, { view: v, param, node: id, tab: 'about', focus, step: 0 });
  if (v === 'garden' || inGarden(id) || inGarden(focus)) s.gg = true;
  if (v === 'near') s.focus = focus || id || 'chat';
  if (!isGraph()) Object.assign(s, { basis: '', status: '', rel: '' });
  if (v === 'map') {
    s.open.clear();
    Object.assign(s, { basis: '', status: '', rel: '' });
  }
  render();
}
function select(id, tab = 'about') {
  if (!get(id)) return;
  const refocus = s.view === 'near' && !$('.world [data-id="' + id + '"]');
  if (refocus) s.focus = id;
  const keep = !!s.node && !refocus;
  s.node = id;
  s.tab = tab;
  if (inGarden(id)) s.gg = true;
  if (s.view === 'map' && !live(get(id)) && get(id).status !== 'proposed') {
    const view = {
      journey: 'journeys',
      release: 'release',
      question: 'questions',
      principle: 'principles',
      historical: 'principles',
    }[get(id).kind];
    if (view) return move(view, id, id);
  }
  const expanded = s.view === 'map' && showAncestors(id);
  render(keep && !expanded, true);
  if (isGraph() && s.view === 'map' && expanded) graphAction('fit-node');
}
function near(id) {
  Object.assign(s, { depth: 1, dir: 'both' });
  move('near', '', '', id);
}
function menu() {
  const navBtn = (v) =>
    `<button class="nav-item ${s.view === v ? 'active' : ''}" data-go="${v}" ${s.view === v ? 'aria-current="page"' : ''}>${icon(pages[v][0], 17)}${pages[v][1]}${v === 'notebook' && notebook.length ? `<small>${notebook.length}</small>` : ''}</button>`;
  const section = (title, list) =>
    `<div class="nav-block"><h4>${title}</h4>${list.map(navBtn).join('')}</div>`;
  $('#rail').innerHTML =
    `<button data-do="home" class="brand"><img src="./brand.svg" alt=""><span>Earlier Desktop<small>Historical · ${revision.slice(0,7)}</small></span></button>
 <nav><a class="nav-item" href="./">← Current walkthroughs</a>${section('Explore', ['map', 'near', 'flow', 'journeys', 'ai', 'life'])}
 ${section('Investigate', ['labs', 'principles', 'questions', 'release'])}
 <div class="nav-block"><h4>Subject workspace</h4><div class="proposed ${s.view === 'garden' ? 'active' : ''}">${navBtn('garden')}<button role="switch" aria-checked="${s.gg}" aria-label="Show GlossaryGarden layer" data-do="layer"><i></i></button></div></div>
 ${section('Workspace', ['notebook', 'inventory', 'changes'])}</nav>
 <a class="git" href="${repo}/tree/${revision}" target="_blank" rel="noreferrer">${icon('Github', 19)}<span title="${esc(dataset.baseline)}">${esc(dataset.baseline.replaceAll('_', ' '))}<small>${revision.slice(0, 7)} · Desktop</small></span>${icon('ArrowUpRight', 14)}</a>`;
}
function bar() {
  const current = get(s.node || s.focus);
  const crumbs = ancestors(current?.id)
    .slice(1, -1)
    .filter((n) => groups.includes(n.id));
  $('#bar').innerHTML =
    `${act('menu', 'Menu', 'Navigation', '', 'hamburger')}<div class="history">${act('back', 'ArrowLeft', 'Go back')}${act('forward', 'ArrowRight', 'Go forward')}</div><div class="crumbs">
 <button data-go="${s.view}">${pages[s.view][1]}</button>${crumbs.map((n) => icon('ChevronRight', 14) + link(n.id)).join('')}${icon('ChevronRight', 14)}<strong>${esc(current?.label || { map: 'Overview', flow: 'Trace', labs: 'Simulations', garden: 'Impact map', inventory: 'Modules', changes: 'Compare' }[s.view] || 'Overview')}</strong></div>
 <button class="search" data-do="search" aria-label="Search architecture">${icon('Search', 16)}<span>Search architecture…</span><kbd>⌘ K</kbd></button>${act('share', 'Link', 'Copy share link', 'Share', 'share')}`;
  $('[data-do=back]').disabled = cursor < 1;
  $('[data-do=forward]').disabled = cursor === stack.length - 1;
}
function detail() {
  const n = get(s.node);
  panel.hidden = !n;
  if (!n) {
    panel.innerHTML = '';
    return;
  }
  const local = notebook.filter((x) => x.id === n.id);
  const links = relations(n.id);
  const neighbors = () =>
    ['from', 'to']
      .map((k) => {
        const list = links.filter((e) => e[k] === n.id);
        return `<h4>${k === 'from' ? 'Outgoing' : 'Incoming'} · ${list.length}</h4>${list.map((e) => `<div class="connection"><small>${esc(e.type)} · ${e.basis}</small>${link(k === 'from' ? e.to : e.from)}<p>${esc(e.why)}</p></div>`).join('') || '<p>None in this selection.</p>'}`;
      })
      .join('');
  const fields = {
    user: 'Learner action',
    ai: 'Tutor role',
    input: 'Inputs',
    output: 'Outputs',
    state: 'State & persistence',
    guard: 'Validation & authorization',
    failure: 'On failure',
    migration: 'Migration path',
    risk: 'Regression risk',
    limit: n.kind === 'release' ? 'Next check' : 'Limits & trade-offs',
  };
  const about = () => `<p class="lead">${esc(n.summary)}</p>
 ${n.kind === 'journey' ? route('flow', 'Trace this journey', n.id) : n.kind === 'question' ? route('questions', 'Compare approaches', n.id) : n.parent === 'garden' ? route('garden', 'Explore workspace', n.id) : ''}
 ${Object.entries(fields)
   .map(([k, v]) => (n[k] ? `<h4>${v}</h4><p>${esc(n[k])}</p>` : ''))
   .join('')}
 ${n.options ? n.options.map(([t, text]) => `<h4>${esc(t)}</h4><p>${esc(text)}</p>`).join('') : ''}
 ${n.targets ? '<h4>Related systems</h4><div class="chips">' + n.targets.map((t) => link(t)).join('') + '</div>' : ''}
 ${
   children(n.id).length
     ? '<h4>Inside this system</h4><div class="chips">' +
       children(n.id)
         .map((t) => link(t.id))
         .join('') +
       '</div>'
     : ''
 }
 ${n.refs.length ? `<h4>${n.refs[0].via ? 'Related evidence' : 'Implementation evidence'}</h4><button data-do="tab:source" class="file">${icon('FileCode2')}<span>${esc(n.refs[0].symbol)}<small>${n.refs[0].file}:${n.refs[0].start}</small></span>${icon('ChevronRight', 14)}</button>` : ''}
 <h4>Classification</h4><p>${n.status === 'verified' ? 'Test coverage is recorded for this area. This does not establish every behavior on a live model.' : n.status === 'proposed' ? 'Planning hypothesis. No implementation is asserted for this proposal.' : n.status === 'question' ? 'Open comparison. Neither option is a settled decision.' : n.status === 'unverified' ? 'Verified source location. Live deployment or model behavior still needs testing.' : tags[n.status]} ${n.basis === 'curated' ? 'Curated from source.' : 'Architectural interpretation.'}</p>`;
  const source = () =>
    `<p>${n.refs.some((r) => r.via) ? 'Related implementation sites. These are evidence for the systems involved, not code for the idea.' : 'Excerpts from the pinned Desktop snapshot.'} <code>${revision.slice(0, 7)}</code></p>${n.refs
      .map(
        (r, i) =>
          `<details class="excerpt" ${!i ? 'open' : ''}><summary>${esc(r.symbol)}<small>${esc(r.file)} · L${r.start}–${r.end}</small></summary><pre>${r.code
            .split('\n')
            .map((line, j) => `<span><i>${j + r.start}</i><code>${esc(line)}</code></span>`)
            .join(
              '',
            )}</pre><a href="${srcLink(r.file, r.start, r.end)}" target="_blank" rel="noreferrer">View on GitHub ${icon('ArrowUpRight', 13)}</a></details>`,
      )
      .join(
        '',
      )}<h4>Related tests · ${n.tests.length}</h4>${n.tests.map((t) => `<a class="testfile" href="${srcLink(t)}" target="_blank" rel="noreferrer">${icon('FileCode2', 14)}${t}</a>`).join('')}`;
  const notes = () =>
    `<p>Private to this browser and site origin. Shared links omit annotations. Avoid sensitive material.</p><form id="note-form">${pick(
      'note-kind',
      ['Annotation', 'Question', 'Proposal'].map((v) => [v, v]),
      'Annotation',
      'Annotation type',
    )}<textarea aria-label="Annotation" maxlength="8000" placeholder="Record a thought about ${esc(n.label)}…" required></textarea><button class="btn accent">Save annotation</button></form>${local.map((a) => `<article class="annotation"><h4>${esc(a.type)} · ${esc(a.when)}</h4><p>${esc(a.body)}</p>${act('edit:' + a.key, 'Pencil', 'Edit annotation')}${act('delete:' + a.key, 'Trash2', 'Delete annotation')}</article>`).join('')}`;
  panel.style.setProperty('--tone', color(n.id));
  panel.innerHTML = `<div class="detail-head"><div class="row"><span class="eyebrow">${icon(glyph(n.id), 16)}${esc(n.kind)}</span>${status(n)}<div class="stretch"></div>${act('close', 'X', 'Close inspector')}</div><h2>${esc(n.label)}</h2>
 <div class="row">${act('focus', 'Focus', 'Fit neighborhood', 'Neighborhood', 'accent')}${act('tab:notes', 'NotebookPen', 'Annotate node', 'Annotate')}</div></div>
 <div class="tabs">${[
   ['about', 'Details'],
   ['links', 'Links ' + links.length],
   ['source', 'Source'],
   ['notes', 'Notes' + (local.length ? ' ' + local.length : '')],
 ]
   .map(
     ([k, t]) => `<button data-do="tab:${k}" class="${s.tab === k ? 'chosen' : ''}">${t}</button>`,
   )
   .join('')}</div>
 <div class="detail-content">${{ about, links: neighbors, source, notes }[s.tab]()}</div>`;
  const form = $('#note-form');
  if (form)
    form.onsubmit = (e) => {
      e.preventDefault();
      const body = form.querySelector('textarea').value.trim();
      if (!body) return;
      const key = form.dataset.key || crypto.randomUUID(),
        a = {
          id: n.id,
          key,
          body,
          type: form.querySelector('select').value,
          when: new Date().toISOString().slice(0, 10),
        };
      if (save([a, ...notebook.filter((x) => x.key !== key)])) {
        detail();
        menu();
        toast('Saved on this browser');
      }
    };
}
function render(keep = false, onlyPanel = false, fromHistory = false) {
  if (lastGraph) {
    cameras.set(lastGraph, camera());
    if (cameras.size > 120) cameras.delete(cameras.keys().next().value);
  }
  if (!fromHistory) update();
  lastGraph = isGraph() ? encode() : '';
  menu();
  bar();
  detail();
  if (isGraph()) {
    unmount();
    mount(keep, fromHistory || (onlyPanel && !s.node) ? cameras.get(lastGraph) : null);
  } else if (onlyPanel && s.view === 'notebook') $main.innerHTML = renderView(notebook);
  else if (!onlyPanel) {
    unmount();
    $main.innerHTML = renderView(notebook);
    $main.scrollTop = 0;
  }
}
function search(listOnly = false) {
  dialog.innerHTML = `<div class="finder-input">${icon('Search', 20)}<input aria-label="Search by concept, symbol or path" placeholder="Search nodes, symbols, files, questions…" autocomplete="off">${act('dismiss', 'X', 'Close search')}</div><div id="matches"></div>`;
  const input = dialog.querySelector('input'),
    matches = $('#matches');
  function populate() {
    const q = input.value.trim().toLowerCase(),
      tokens = q.split(/\s+/);
    if (listOnly) {
      matches.innerHTML = listNeighbors();
      matches
        .querySelectorAll('button')
        .forEach((b) => (b.hidden = !tokens.every((t) => b.textContent.toLowerCase().includes(t))));
      return;
    }
    const results = nodes
      .map((n) => {
        const title = n.label.toLowerCase(),
          symbols = [n.id, ...n.refs.filter((r) => !r.via).map((r) => r.symbol)]
            .join(' ')
            .toLowerCase();
        const text = [
          title,
          symbols,
          n.summary,
          n.kind,
          n.input,
          n.output,
          n.user,
          n.ai,
          n.guard,
          n.state,
          n.limit,
          n.failure,
          n.migration,
          n.risk,
          n.options?.flat().join(' '),
          n.steps?.flat().join(' '),
          ...n.refs.filter((r) => !r.via).map((r) => r.file + ' ' + r.code),
          ...n.tests,
        ]
          .join(' ')
          .toLowerCase();
        const score =
          title === q || n.id === q
            ? 0
            : title.startsWith(q)
              ? 1
              : title.includes(q)
                ? 2
                : symbols.includes(q)
                  ? 3
                  : tokens.every((t) => text.includes(t))
                    ? 4
                    : 5;
        return { n, score };
      })
      .filter((x) => x.score < 5)
      .sort((a, b) => a.score - b.score);
    const files = Object.entries(modules).filter(
      ([p, m]) =>
        q &&
        tokens.every((t) =>
          (p + ' ' + m.symbols.map((t) => t.name).join(' ')).toLowerCase().includes(t),
        ),
    );
    matches.innerHTML = `<h4>${q ? results.length + ' nodes · ' + files.length + ' files' : 'Start exploring'}</h4>${(q ? results.map((r) => r.n) : ['chat', 'context', 'reading', 'consent', 'bundle', 'tools', 'garden'].map(get)).map((n) => `<button data-id="${n.id}" ${tint(n.id)}>${icon(glyph(n.id))}<span>${esc(n.label)}<small>${esc(n.kind)} · ${esc(n.refs[0]?.symbol || '')}</small></span>${status(n)}</button>`).join('')}${files.map(([f]) => `<button data-go="inventory" data-param="${f}">${icon('FileCode2')}${f}</button>`).join('')}`;
    matches.scrollTop = 0;
  }
  input.oninput = populate;
  dialog.onkeydown = (e) => {
    if (['ArrowUp', 'ArrowDown', 'Enter'].includes(e.key)) {
      e.preventDefault();
      const buttons = [input, ...matches.querySelectorAll('button:not([hidden])')],
        index = buttons.indexOf(document.activeElement);
      if (e.key === 'Enter') buttons[Math.max(index, 1)]?.click();
      else
        buttons[
          Math.max(0, Math.min(buttons.length - 1, index + (e.key === 'ArrowDown' ? 1 : -1)))
        ]?.focus();
    }
  };
  if (listOnly) {
    input.placeholder = 'Filter neighbors by name, relation or hop';
    input.setAttribute('aria-label', input.placeholder);
  }
  populate();
  dialog.showModal();
  input.focus();
}
function filters() {
  opts.innerHTML = `<form><div class="row"><h2>Graph filters</h2><div class="stretch"></div>${act('dismiss', 'X', 'Close filters')}</div>
 ${[
   [
     'status',
     'Implementation status',
     Object.entries(tags).filter(
       ([k]) =>
         s.view === 'near' ||
         ['verified', 'partial', 'unverified'].includes(k) ||
         (s.gg && k === 'proposed' && nodes.some((n) => n.status === k)),
     ),
   ],
   ['rel', 'Relationship type', [...new Set(edges.map((e) => e.type))].sort().map((t) => [t, t])],
   [
     'basis',
     'Evidence',
     [
       ['observed', 'Observed in code'],
       ['inferred', 'Architectural inference'],
     ],
   ],
 ]
   .map(
     ([key, label, values]) =>
       `<label>${label}${pick(key, [['', 'All'], ...values], s[key], label)}</label>`,
   )
   .join('')}
 <p>Hierarchy keeps parent groups for orientation. Neighborhood filters apply to connected nodes.</p><div class="row">${act('reset-filter', '', 'Reset filters', 'Reset')}<div class="stretch"></div><button class="btn accent">Apply filters</button></div></form>`;
  opts.querySelector('form').onsubmit = (e) => {
    e.preventDefault();
    opts.querySelectorAll('select').forEach((t) => (s[t.dataset.change] = t.value));
    opts.close();
    s.node = '';
    render();
  };
  opts.showModal();
}
function setNav(on) {
  nav = on;
  document.body.classList.toggle('drawer', on);
  $('#shade').hidden = !on;
}
document.addEventListener('click', async (e) => {
  if (e.target.matches('dialog')) {
    const r = e.target.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      e.target.close();
    return;
  }
  const b = e.target.closest('button');
  if (!b) return;
  if (b.id === 'shade') {
    setNav(false);
    return;
  }
  const { id, go, param, do: action } = b.dataset;
  if (!id && !go && !action) return;
  e.preventDefault();
  setNav(false);
  if (dialog.open) dialog.close();
  if (opts.open) opts.close();
  if (id) {
    if (dialog.contains(b)) {
      Object.assign(s, { rel: '', basis: '', status: '' });
      s.node = '';
      if (!isGraph() && live(get(id))) {
        s.view = 'map';
        s.param = '';
        s.step = 0;
      }
      if (s.view === 'near') {
        s.focus = id;
        s.node = '';
      }
    }
    select(id);
    return;
  }
  if (go) {
    if (go === 'near') return near(s.node || s.focus || 'chat');
    move(go, param || '');
    return;
  }
  const [a, v] = action.split(':');
  switch (a) {
    case 'menu':
      setNav(true);
      break;
    case 'home':
      move('map');
      break;
    case 'back':
    case 'forward':
      history.go(a === 'back' ? -1 : 1);
      break;
    case 'search':
      search();
      break;
    case 'list':
      search(true);
      break;
    case 'filters':
      filters();
      break;
    case 'reset-filter':
      Object.assign(s, { rel: '', status: '', basis: '' });
      render();
      break;
    case 'share':
      try {
        await navigator.clipboard.writeText(location.href);
        toast('Link copied');
      } catch {
        window.prompt('Copy this view link', location.href);
      }
      break;
    case 'dismiss':
      break;
    case 'tab':
      s.tab = v;
      update();
      if (isGraph()) lastGraph = encode();
      bar();
      detail();
      break;
    case 'focus':
      near(s.node);
      break;
    case 'close':
      s.node = '';
      s.tab = 'about';
      render(false, true);
      break;
    case 'layer':
      s.gg = !s.gg;
      if (!s.gg) {
        if (s.status === 'proposed') s.status = '';
        if (s.view === 'garden' || [s.node, s.focus].some((k) => inGarden(k))) return move('map');
      }
      if (!isGraph()) return move('map');
      render();
      break;
    case 'toggle': {
      const opening = !s.open.has(v);
      if (opening) s.open.add(v);
      else s.open.delete(v);
      if (s.node !== v && ancestors(s.node).some((t) => t.id === v)) s.node = '';
      render();
      if (opening) graphAction('reveal', v);
      break;
    }
    case 'expand':
      if (s.open.size && s.node) {
        s.node = '';
        s.tab = 'about';
      }
      s.open = s.open.size
        ? new Set()
        : new Set(nodes.filter((n) => children(n.id).length || n.id === 'garden').map((n) => n.id));
      render();
      break;
    case 'fit':
    case 'actual':
    case 'zoom-in':
    case 'zoom-out':
    case 'fit-node':
      graphAction(a);
      break;
    case 'step': {
      const top = $main.scrollTop;
      s.step = Number(v);
      render();
      $main.scrollTop = top;
      const active = $('.step.current');
      if (active) {
        const r = active.getBoundingClientRect(),
          frame = $main.getBoundingClientRect();
        if (
          r.left < frame.left ||
          r.right > frame.right ||
          (top > 100 && (r.top < frame.top || r.bottom > frame.bottom))
        )
          active.scrollIntoView({ block: 'nearest', inline: 'center' });
      }
      break;
    }
    case 'edit': {
      const n = notebook.find((t) => t.key === v),
        f = $('#note-form');
      f.dataset.key = v;
      f.querySelector('textarea').value = n.body;
      f.querySelector('select').value = n.type;
      f.querySelector('textarea').focus();
      break;
    }
    case 'delete':
      if (
        confirm('Delete this annotation from this browser?') &&
        save(notebook.filter((t) => t.key !== v))
      ) {
        menu();
        detail();
        if (s.view === 'notebook') render();
      }
      break;
    case 'export': {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(
        new Blob([JSON.stringify(notebook, null, 2)], { type: 'application/json' }),
      );
      a.download = 'architecture-notes.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      break;
    }
    default:
      labEvent(a, v);
  }
});
document.addEventListener('change', (e) => {
  const el = e.target,
    k = el.dataset.change;
  if (!k || el.closest('dialog') || k === 'note-kind') return;
  if (k === 'param') {
    move(s.view, el.value);
    return;
  }
  if (['dir', 'depth'].includes(k)) {
    s.node = '';
    s.tab = 'about';
    s[k] = k === 'depth' ? +el.value : el.value;
    render();
    return;
  }
  labEvent(k, el.value);
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'file-search') {
    const q = e.target.value.toLowerCase();
    document
      .querySelectorAll('[data-file]')
      .forEach((row) => (row.hidden = !row.dataset.file.toLowerCase().includes(q)));
  }
});
document.addEventListener('keydown', (e) => {
  if (
    ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') ||
    (e.key === '/' && !e.target.closest('input,textarea,select'))
  ) {
    e.preventDefault();
    if (!dialog.open && !opts.open) search();
  }
  if (e.key === 'Escape' && !dialog.open && !opts.open) {
    if (nav) setNav(false);
    else if (s.node) $('[data-do=close]').click();
  }
});
window.addEventListener('popstate', (e) => {
  readHash();
  if (stack[e.state?.cursor] === encode()) cursor = e.state.cursor;
  else {
    stack = [encode()];
    cursor = 0;
    history.replaceState({ cursor }, '', encode());
  }
  render(false, false, true);
});
readHash();
update(true);
render();
