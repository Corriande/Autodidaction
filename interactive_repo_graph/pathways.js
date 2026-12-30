import { readTrace } from './trace.js';
const graph = await fetch('./paths.json').then((r) => r.json());
const { stories, views, nodes, refs, edges, revision } = graph;
const lookup = new Map(nodes.map((n) => [n.id, n]));
const at = (s) => document.querySelector(s);
const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const capitalize = (s) => s[0].toUpperCase() + s.slice(1);
const button = (key, label, selected = false) =>
  `<button type="button" data-key="${esc(key)}" ${selected ? 'aria-current="step"' : ''}>${esc(label)}</button>`;
const source = (key) => {
  const r = refs[key];
  if (!r) return '<p>Reference missing at this revision.</p>';
  const text = esc(r.file + ' · ' + r.symbol + ' · L' + r.line);
  return revision.startsWith('working')
    ? text
    : `<a href="https://github.com/Corriande/Autodidaction/blob/${revision}/${r.file}#L${r.line}" target="_blank" rel="noreferrer">${text}</a>`;
};
const historyStack = [];
let events = [],
  scale = 100,
  outline = false;
const showTrace = new URLSearchParams(location.hash.slice(1)).get('trace') === '1';
let story = 'ES',
  view = 'experience',
  focus = 'home';
function fromURL() {
  const p = new URLSearchParams(location.hash.slice(1));
  const which = p.get('path'),
    where = p.get('lens'),
    node = p.get('item');
  story = Object.hasOwn(stories, which) ? which : 'ES';
  view = Object.hasOwn(views, where) ? where : 'experience';
  focus = lookup.has(node) ? node : stories[story].steps[0];
}
function focusKey(k) {
  const item = [...document.querySelectorAll('[data-key]')].find((e) => e.dataset.key === k);
  if (item) item.focus({ preventScroll: true });
}
function inspect(key) {
  const n = lookup.get(key);
  if (!n) return;
  const root = n.target || key;
  if (!stories[story].steps.includes(root)) {
    story = Object.keys(stories).find((k) => stories[k].steps.includes(root)) || story;
  }
  focus = key;
}
function jump(key) {
  const [kind, what] = key.split(':');
  if (kind === 'back') {
    const older = historyStack.pop();
    if (!older) return;
    ({ story, view, focus, scale, outline } = older);
    render();
    at('#steps').scrollTop = older.y;
    at('.record').open = older.trace;
    at('.refs').open = older.expanded;
    at('#evidence').scrollTop = older.detail;
    window.scrollTo(0, older.page);
    focusKey(older.control);
    return;
  }
  if (kind === 'search') {
    at('#find').showModal();
    at('#query').focus();
    results();
    return;
  }
  if (kind === 'close') {
    at('#find').close();
    return;
  }
  if (kind === 'clear') {
    events = [];
    render();
    focusKey('load');
    return;
  }
  if (kind === 'prev' || kind === 'next') {
    const { steps } = stories[story];
    const i = steps.indexOf(lookup.get(focus)?.target || focus);
    const id = steps[i + (kind === 'prev' ? -1 : 1)];
    if (!id) return;
    return jump('select:' + id);
  }
  const snapshot = {
    story,
    view,
    focus,
    scale,
    outline,
    y: at('#steps').scrollTop,
    detail: at('#evidence').scrollTop,
    page: scrollY,
    trace: at('.record').open,
    expanded: at('.refs').open,
    control: at('#find').open ? 'search' : key,
  };
  if (kind === 'story') {
    story = what;
    focus = stories[story].steps[0];
  }
  if (kind === 'view') view = what;
  if (kind === 'select') {
    at('#find').close();
    inspect(what);
  }
  if (kind === 'zoom') scale = Math.min(200, Math.max(85, scale + Number(what)));
  if (kind === 'outline') outline = !outline;
  if (kind === 'fit') {
    scale = 100;
    outline = false;
  }
  historyStack.push(snapshot);
  render();
  if (['view', 'zoom', 'outline'].includes(kind)) at('.refs').open = snapshot.expanded;
  focusKey(kind === 'select' ? 'select:' + (lookup.get(focus)?.target || focus) : key);
}
const traceItem = (e) => {
  const ref = graph.events[e.action];
  return `<li><strong>${e.order} · ${esc(e.surface)} / ${esc(e.action)}</strong>
 ${esc([e.reason, e.route, e.ids?.join(', '), e.version].filter(Boolean).join(' · '))}
 <small>${esc(['Trace ' + e.trace.slice(0, 7), e.activity && 'activity ' + e.activity.slice(0, 7), e.operation && 'operation ' + e.operation.slice(0, 7), e.dispatch && 'dispatch ' + e.dispatch.slice(0, 7), e.eligible != null && e.eligible + ' eligible', e.excluded != null && e.excluded + ' excluded', e.inputTokens != null && e.inputTokens + ' input tokens', e.outputTokens != null && e.outputTokens + ' output tokens', 'time ' + e.time + ' ms'].filter(Boolean).join(' · '))}</small>
 Related boundary · ${source(ref)} ${e.ids?.map((id) => button('select:' + id, id)).join('') || ''}</li>`;
};
function results() {
  const q = at('#query').value.trim().toLowerCase();
  const hits = nodes.filter((n) =>
    [n.id, n.name, n.ref, n.action, n.experience, n.knowledge, n.intelligence]
      .join(' ')
      .toLowerCase()
      .includes(q),
  );
  at('#hits').innerHTML = hits.length
    ? hits
        .map((n) => button('select:' + n.id, n.name + (n.action ? ' · ' + n.action : '')))
        .join('')
    : '<p>No matches. Try “hint”, “P18” or “review”.</p>';
}
function render() {
  const item = lookup.get(focus),
    root = item.target || focus;
  const { steps, name, question, event } = stories[story];
  const i = steps.indexOf(root);
  history.replaceState(null, '', `#path=${story}&lens=${view}&item=${focus}`);
  const before = steps[i - 1],
    after = steps[i + 1];
  const linking = edges.find((e) => e.story === story && e.from === before && e.to === root);
  const state = linking?.relation || 'start';
  const adjacent = item.target ? [item.target] : item.modules;
  const alternatives = {
    compare: ['ranking', 'typing', 'correction'],
    branch: ['scope', 'coach', 'next'],
    home: ['openPdf', 'ask', 'resume', 'prepare', 'recover'],
    openPdf: ['connect', 'source'],
    inspect: ['review', 'typing'],
    source: ['analysis', 'card'],
    refresh: ['partial', 'correction'],
    scope: ['branch', 'summary'],
    diagram: ['submit', 'review'],
    typing: ['attempt', 'refresh'],
  };
  const stepNodes = steps
    .map((id, index) => {
      const node = lookup.get(id);
      const label = node.name;
      return `<li><button data-key="select:${id}" ${root === id ? 'aria-current="step"' : ''}><span>${String(index + 1).padStart(2, '0')}</span>${esc(label)}</button></li>`;
    })
    .join('');
  at('#guide').className = view + (outline ? ' plain' : '');
  at('#guide').style.setProperty('--factor', scale / 100);
  at('#guide').innerHTML = `<header>
 <a class="home" href="./"><img src="./brand.svg" alt="" width="30" height="30">AutoDidaction <span>Architecture Explorer</span></a>
 <div><button data-key="back" ${!historyStack.length ? 'disabled' : ''}>← Back</button>${button('search', 'Search · /')}<a href="?reference=history#view=map">Earlier map ↗</a></div></header>
 <section class="lead"><nav aria-label="Walkthroughs">${Object.entries(stories)
   .map(([k, s]) => button('story:' + k, s.name, k === story))
   .join('')}</nav>
 <h1>${esc(question)}</h1><nav class="lenses" aria-label="Architecture views">${Object.entries(
   views,
 )
   .map(([k, v]) => button('view:' + k, v[0], k === view))
   .join('')}</nav></section>
 <div class="path"><aside>
 <div class="controls"><button data-key="zoom:-10" aria-label="Zoom out">−</button><small>${scale}%</small><button data-key="zoom:10" aria-label="Zoom in">+</button>${button('fit', 'Fit path')}${button('outline', outline ? 'Diagram' : 'Outline')}</div>
 <ol id="steps" aria-label="Selected path">${stepNodes}</ol></aside>
 <article id="evidence" tabindex="-1">
 <nav class="crumbs" aria-label="Path">${button('story:' + story, name)} / ${esc(views[view][0])} / Step ${i + 1} of ${steps.length}</nav>
 <div class="mark">${esc(event)} · Synthetic example</div>
 <h2>${esc(item.name)}</h2>
 <div class="flow"><button data-key="prev" ${before ? '' : 'disabled'}>‹ ${esc(lookup.get(before)?.name || 'Start')}</button>
 <span>${capitalize(state)}</span>
 <button data-key="next" ${after ? '' : 'disabled'}>${esc(lookup.get(after)?.name || 'End')} ›</button></div>
 <h3>${esc(views[view][1])}</h3><p>${esc(item[view])}</p>
 <section class="repair"><b>What if that changes?</b><p>${esc(item.recovery)}</p></section>
 ${view === 'intelligence' ? `<p class="versions">Application rules v${graph.versions.operationsVersion} · Teaching defaults v${graph.versions.defaultVersion}. ${item.category ? (item.editable ? 'Teaching is editable. Validation stays fixed.' : 'Fixed operation. No editable teaching field.') : 'A user override can change the teaching revision. Dispatch IDs and observed counts appear in a recorded trace.'}</p>` : ''}
 <nav class="related" aria-label="Related steps">${[...new Set([...adjacent, ...(alternatives[root] || [])])].map((k) => button('select:' + k, lookup.get(k).name)).join('')}</nav>
 ${
   focus === 'home'
     ? '<details><summary>All workspaces</summary><nav class="related">' +
       nodes
         .filter((n) => n.id.startsWith('surface.'))
         .map((n) => button('select:' + n.id, n.name))
         .join('') +
       '</nav></details>'
     : ''
 }
 <details class="refs"><summary>Implementation evidence</summary>
 <p>${item.status} · ${revision.slice(0, 14)} · ${item.paths.map((id) => stories[id].name).join(' / ')}</p>
 <p>${source(item.ref)}</p>
 ${item.category ? '<p>Version selection · ' + source('w/promptPreferences:promptRevision') + '</p>' : ''}
 ${item.target ? '<p>Related path · ' + source(lookup.get(item.target).ref) + '</p>' : ''}<p>Supporting check · ${esc(item.test)}</p>
 ${revision.startsWith('working') ? '<p>Local working revision. Open the project-relative path at the named symbol.</p>' : '<p>Code links require this revision on GitHub. You can also open the path locally.</p>'}
 </details>
 </article></div>
 <details class="record" ${events.length ? 'open' : ''}><summary>Inspect a redacted Desktop trace ${events.length ? '· ' + events.length + ' events' : ''}</summary>
 <p>In Desktop, open Settings and record events. Save the redacted trace and select it here. This local viewer cannot replay an operation or access your library.</p>
 <input data-key="load" aria-label="Read redacted trace" type="file" accept=".json">${events.length ? button('clear', 'Clear local view') : ''}
 <span role="status" id="traceStatus"></span>
 ${events.length ? `<p>Imported events · ${events.filter((e) => e.action === 'dispatch').length} dispatches · provenance unverified</p><ol>${events.map(traceItem).join('')}</ol>` : ''}
 </details>`;
  const rail = at('#steps'),
    active = rail.querySelector('[aria-current]');
  if (active)
    rail.scrollTop =
      active.getBoundingClientRect().top -
      rail.getBoundingClientRect().top +
      (active.clientHeight - rail.clientHeight) / 2;
}
document.body.className = 'pathways';
document.body.innerHTML =
  '<main id="guide"></main><dialog id="find" aria-label="Search paths"><div><input type="search" aria-label="Search operations" placeholder="Action, prompt or symbol" id="query"><button data-key="close">Close</button></div><div id="hits"></div></dialog>';
document.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-key]');
  if (b) jump(b.dataset.key);
});
document.addEventListener('keydown', (e) => {
  if (e.key === '/' && !at('#find').open) {
    e.preventDefault();
    jump('search');
  }
  if (e.key === 'Enter' && e.target.id === 'query') at('#hits button')?.click();
  if (e.target.closest('#steps') && ['ArrowDown', 'ArrowUp'].includes(e.key)) {
    e.preventDefault();
    jump(e.key === 'ArrowDown' ? 'next' : 'prev');
  }
});
at('#query').oninput = results;
document.addEventListener('change', async (e) => {
  if (e.target.dataset.key !== 'load') return;
  const file = e.target.files[0];
  if (!file) return;
  try {
    if (file.size > 700000) throw Error('Too large');
    events = readTrace(await file.text());
    render();
  } catch {
    at('#traceStatus').textContent = 'Unsupported trace. Choose a Desktop redacted JSON export.';
    e.target.value = '';
  }
});
fromURL();
inspect(focus);
render();
if (showTrace) {
  at('.record').open = true;
  at('.record summary').focus();
  at('.record').scrollIntoView();
}
addEventListener('hashchange', () => {
  if (location.hash.startsWith('#path=')) {
    fromURL();
    inspect(focus);
    render();
  }
});
