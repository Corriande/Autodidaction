import {
  $,
  esc,
  icon,
  act,
  groups,
  get,
  nodes,
  edges,
  live,
  group,
  children,
  ancestors,
  allowed,
  match,
  glyph,
  color,
  tint,
  relations,
  state as s,
  pick,
  tags,
} from './model.js';
let surface,
  world,
  mini,
  boxes = [],
  positions = {},
  paths = [],
  bounds,
  view = { x: 0, y: 0, z: 1 },
  observer,
  mode = '',
  listing = [];
const pt = (x, y) => `left:${x}px;top:${y}px;`;
const pos = (b) => pt(b.x, b.y) + `width:${b.w}px;height:${b.h}px;`;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi));
const mid = (b) => b.x + b.w / 2;
function remember(id, x, y, w, h, block = true) {
  const b = { id, x, y, w, h };
  positions[id] = b;
  if (block) boxes.push(b);
  return b;
}
function wire(d, col = '#51596c', dashed = false) {
  paths.push(`<path d="${d}" stroke="${col}" ${dashed ? 'stroke-dasharray="5 5"' : ''}/>`);
}
function dot(x, y, c) {
  paths.push(
    `<circle cx="${x}" cy="${y}" r="3.8" stroke="${c}" stroke-width="1.6" fill="#171b25"/>`,
  );
}
function joint(x, y, a, b, c) {
  if (x === a) {
    wire(`M${x} ${y}V${b}`, c);
    return;
  }
  const r = Math.min(11, Math.abs(a - x) / 2, Math.abs(b - y) / 3),
    dir = Math.sign(a - x);
  const t = (y + b) / 2;
  wire(
    `M${x} ${y}V${t - r} Q${x} ${t} ${x + dir * r} ${t} H${a - dir * r} Q${a} ${t} ${a} ${t + r} V${b}`,
    c,
  );
}
function qualifies(id) {
  return (
    match(get(id)) &&
    (!(s.rel || s.basis) || edges.some((e) => (e.from === id || e.to === id) && allowed(e)))
  );
}
function summary() {
  if (s.view === 'near' || s.node)
    return '<span class="in">● Incoming</span><span class="out">● Outgoing</span>';
  const visible = new Set(
    nodes
      .filter((n) => (live(n) || (s.gg && n.status === 'proposed')) && qualifies(n.id))
      .map((n) => n.id),
  );
  const count = edges.filter(
    (e) =>
      allowed(e) &&
      (s.rel || s.status || s.basis
        ? visible.has(e.from) || visible.has(e.to)
        : visible.has(e.from) && visible.has(e.to)),
  ).length;
  return `<span>${visible.size} nodes</span><i></i><span>${count} connections</span>`;
}
function architecture(w) {
  const filter = s.status || s.rel || s.basis;
  const selected = s.node;
  const list = groups.concat(s.gg ? ['garden'] : []);
  const rowsOf = (id) =>
    id === 'garden' ? nodes.filter((n) => n.parent === 'garden') : children(id);
  function flatten(id, depth, open) {
    const out = [];
    const full = rowsOf(id);
    const options = filter ? full : open ? full : depth === 0 ? full.slice(0, 3) : [];
    for (const n of options) {
      const nest = flatten(n.id, depth + 1, s.open.has(n.id));
      if (filter && !qualifies(n.id) && !nest.length) continue;
      out.push({ n, depth, dim: filter && !qualifies(n.id) }, ...nest);
    }
    return out;
  }
  const sets = list
    .map((id) => ({ id, rows: flatten(id, 0, s.open.has(id)) }))
    .filter(({ id, rows }) => !filter || qualifies(id) || rows.length);
  // Reserve a second column within the tutor card for the provider tree.
  const split = sets.some(
    ({ id, rows }) =>
      id === 'tutor' && rows.length > 18 && rows.some((r) => r.n.id === 'providers'),
  );
  const dense = split || sets.reduce((a, b) => a + b.rows.length, 0) > 46;
  const cols = dense ? 3 : w < 537 ? 1 : w < 779 ? 2 : 3,
    W = 266,
    G = 54;
  const rowHeight = dense ? 24 : 34,
    wide = (cols + Number(split)) * (W + G) - G;
  const root = remember('desktop', (wide - 286) / 2, 0, 286, 76);
  let html = `<button data-id="desktop" style="${pos(root)}" class="hub"><span class="root-brand"><img src="./brand.svg" alt=""></span><span><b>AutoDidaction Desktop</b><small>Local-first learning system</small></span></button>`;
  let y = 141;
  if (!sets.length)
    return `<div class="emptygraph" style="${pt(root.x + 26, 0)}">No matching systems. ${act('reset-filter', 'RotateCcw', 'Clear filters', 'Clear filters')}</div>`;
  for (let i = 0; i < sets.length;) {
    const line = sets.slice(i, i + cols + Number(i > 0 && split));
    const extra = split && line.some((b) => b.id === 'tutor');
    let max = 0,
      offset = (wide + G - (line.length + Number(extra)) * (W + G)) / 2;
    for (const [k, { id, rows }] of line.entries()) {
      const n = get(id),
        c = color(id),
        x = offset;
      const double = split && id === 'tutor';
      const first = double
        ? rows.filter((r) => !ancestors(r.n.id).some((a) => a.id === 'providers'))
        : rows;
      const second = double ? rows.filter((r) => !first.includes(r)) : [];
      const box = remember(
        id,
        x,
        y,
        double ? 2 * W + G : W,
        67 + Math.max(first.length, second.length) * rowHeight,
      );
      offset += box.w + G;
      const total = nodes.filter((t) => group(t.id) === id && t.id !== id).length;
      const opened = s.open.has(id);
      if (i === 0) joint(mid(root), 76, mid(box), y);
      else {
        // Route additional tiers through dedicated channels instead of other cards.
        const side = k === 0 ? -1 : 1;
        const lane = split
          ? k === 0
            ? -24
            : k === line.length - 1
              ? wide + 24
              : k * (W + G) - G / 2
          : cols === 1
            ? -24
            : line.length === 1
              ? wide + 22
              : mid(box) + side * (W / 2 + 24);
        const a = mid(root),
          b = mid(box),
          r = 10,
          d = Math.sign(lane - a),
          last = Math.sign(b - lane);
        wire(
          `M${a} 76 V98 Q${a} 108.5 ${a + d * r} 108.5 H${lane - d * r} Q${lane} 108.5 ${lane} 118.5 V${y - 36} Q${lane} ${y - 26} ${lane + last * r} ${y - 26} H${b - last * r} Q${b} ${y - 26} ${b} ${y - 16} V${y}`,
          id === 'garden' ? '#839f61' : '#51596c',
          id === 'garden',
        );
      }
      dot(mid(box), y, c);
      max = Math.max(max, box.h);
      let body = '';
      [first, second].forEach((part, idx) =>
        part.forEach(({ n: t, depth, dim }, j) => {
          const sub = rowsOf(t.id).length;
          const cellWidth = double ? W + G / 2 : W;
          remember(
            t.id,
            x + 9 + idx * cellWidth,
            y + 57 + j * rowHeight,
            cellWidth - 18,
            rowHeight - 2,
            false,
          );
          body += `<div class="leaf ${dim ? 'dim' : ''}" style="${pt(8 + idx * cellWidth, 56 + j * rowHeight)}width:${cellWidth - 18}px;padding-left:${depth * 13}px"><button data-id="${t.id}" data-kind="${esc(t.kind)}" title="${esc(t.label)} · ${esc(t.kind)} · ${tags[t.status]}">${icon(glyph(t.id), 16)}<span>${esc(t.label)}</span></button>${sub ? `<button data-do="toggle:${t.id}" class="fold" aria-label="Expand ${esc(t.label)}" aria-expanded="${s.open.has(t.id)}">${icon(s.open.has(t.id) ? 'ChevronDown' : 'ChevronRight', 14)}</button>` : ''}</div>`;
        }),
      );
      html += `<section class="box ${dense ? 'dense' : ''} ${id === 'garden' ? 'plan' : ''}" style="${pos(box)}--tone:${c}"><div class="box-head"><button data-id="${id}" class="box-title"><i>${icon(glyph(id), 19)}</i><b>${esc(n.label)}</b></button><button data-do="toggle:${id}" class="fold" aria-expanded="${opened}" aria-label="${opened ? 'Collapse' : 'Expand'} ${esc(n.label)}" title="${total} entities · ${opened ? 'Collapse' : 'Expand'}"><span>${total}</span>${icon(opened ? 'ChevronUp' : 'ChevronDown', 15)}</button></div><div class="leaves">${body}</div></section>`;
    }
    y += max + 54;
    i += line.length;
  }
  dot(mid(root), 76, '#b69bff');
  if (selected && positions[selected]) {
    const linked = new Map();
    for (const e of relations(selected)) {
      const id = e.from === selected ? e.to : e.from;
      const anchor = positions[id] ? id : group(id);
      if (
        !positions[anchor] ||
        anchor === selected ||
        anchor === 'desktop' ||
        e.type === 'contains'
      )
        continue;
      linked.set(anchor, e.from === selected ? 'out' : 'in');
    }
    // A direct edge can terminate on a rolled-up parent. The inspector names the exact endpoints.
    for (const [id, direction] of linked) {
      const a = positions[selected],
        b = positions[id];
      if (group(id) === group(selected)) continue;
      const start = direction === 'out' ? a : b,
        end = start === a ? b : a;
      const dir = mid(start) <= mid(end) ? 1 : -1;
      const sx = mid(start) + (dir * start.w) / 2,
        sy = start.y + Math.min(27, start.h / 2),
        ex = mid(end) - (dir * end.w) / 2,
        ey = end.y + Math.min(27, end.h / 2);
      const col = direction === 'out' ? '#66d6bd' : '#a997ff';
      wire(`M${sx} ${sy} C${sx + dir * 45} ${sy} ${ex - dir * 45} ${ey} ${ex} ${ey}`, col, true);
      dot(ex, ey, col);
    }
  }
  return html;
}
function neighborhood(w) {
  const center = s.focus || 'chat',
    seen = new Set([center]),
    buckets = [[], []];
  let layer = [center];
  for (let distance = 1; distance <= s.depth; distance++) {
    const next = [];
    for (const key of layer) {
      for (const e of relations(key).sort(
        (a, b) => Number(a.basis === 'inferred') - Number(b.basis === 'inferred'),
      )) {
        const incoming = e.to === key,
          id = incoming ? e.from : e.to;
        if ((s.dir === 'in' && !incoming) || (s.dir === 'out' && incoming) || seen.has(id))
          continue;
        seen.add(id);
        next.push(id);
        buckets[incoming ? 0 : 1].push({ id, edge: e, via: key, distance });
      }
    }
    layer = next;
  }
  const [inc, out] = buckets;
  listing = buckets;
  const vertical = w < 580,
    big = Math.max(inc.length, out.length);
  const columns = (len) => (len > 10 ? Math.min(5, Math.ceil(Math.sqrt(len / 5))) : 1);
  const W = 220,
    G = 11,
    H = 61,
    across = columns(vertical ? big : inc.length);
  const Q = across * (W + G) - G,
    total = Math.max(...buckets.map((items) => Math.ceil(items.length / columns(items.length))));
  const y = vertical
    ? Math.ceil(inc.length / across) * H + 70
    : Math.max(70, (total * H - 85) / 2 + 28);
  const root = remember(center, vertical ? (Q - 232) / 2 : Q + 78, y, 232, 90);
  let html = `<button class="hub center" data-id="${center}" style="${pos(root)}--tone:${color(center)}"><i>${icon(glyph(center), 23)}</i><span><small>Selected entity</small><b>${esc(get(center).label)}</b></span></button>`;
  buckets.forEach((items, side) => {
    if (!items.length) return;
    const cols = vertical ? across : columns(items.length);
    const x = vertical ? 0 : side ? Q + 388 : 0,
      top = vertical
        ? side
          ? y + 163
          : 30
        : root.y + 45 - (Math.ceil(items.length / cols) * H) / 2;
    const col = side ? '#65dcbd' : '#b49aff';
    html += `<strong class="band" style="${pt(x, top - 27)}color:${col}">${side ? 'Outgoing' : 'Incoming'} · ${items.length}</strong>`;
    items.forEach(({ id, edge, via, distance }, j) => {
      const b = remember(id, x + (j % cols) * (W + G), top + Math.floor(j / cols) * H, W, 49);
      const n = get(id);
      const exact = relations(via).filter((e) => [e.from, e.to].includes(id));
      const verbs = [...new Set(exact.map((e) => (e.to === via ? '← ' : '→ ') + e.type))].join(
        ' · ',
      );
      html += `<button class="neighbor" data-id="${id}" title="${esc(get(via).label + ' ' + verbs + ' ' + n.label + ' — ' + edge.why)}" style="${pos(b)}--tone:${color(id)}">${icon(glyph(id), 17)}<span><b>${esc(n.label)}</b><small>${distance > 1 ? 'Hop ' + distance + ' via ' + esc(get(via).label) + ' · ' : ''}${esc(verbs)}</small></span></button>`;
      if (cols === 1 && !vertical) {
        const start = side ? root.x + root.w : root.x,
          tx = side ? x : x + W,
          d = side ? 1 : -1;
        wire(
          `M${start} ${y + 45}C${start + d * 44} ${y + 45} ${tx - d * 46} ${b.y + 24} ${tx} ${b.y + 24}`,
          col + '99',
          edge.basis === 'inferred',
        );
        dot(tx, b.y + 24, col);
      }
    });
    if (vertical || cols !== 1) {
      const rail = vertical ? Q / 2 : side ? root.x + root.w + 43 : root.x - 43;
      if (vertical) wire(`M${rail} ${side ? y + 90 : y}v${side ? 41 : -38}`, col);
      else
        wire(
          `M${rail} ${top}V${top + Math.ceil(items.length / cols) * H - 10} M${rail} ${y + 45}H${side ? root.x + root.w : root.x}`,
          col,
        );
    }
  });
  if (!big) {
    const empty = remember('empty', root.x, y + 112, 232, 48);
    html += `<div class="emptygraph" style="${pos(empty)}">No matches in this direction.</div>`;
  }
  return html;
}
function extent(bs) {
  const x = Math.min(...bs.map((b) => b.x)),
    y = Math.min(...bs.map((b) => b.y)) - 30,
    w = Math.max(...bs.map((b) => b.x + b.w)) - x,
    h = Math.max(...bs.map((b) => b.y + b.h)) - y;
  return { x: x - 30, y, w: w + 60, h: h + 14 };
}
function transform() {
  const { x, y, z } = view;
  world.style.transform = `translate(${x}px,${y}px) scale(${z})`;
  surface.style.backgroundPosition = `${x}px ${y}px`;
  surface.style.backgroundSize = `${Math.max(14, 22 * z)}px ${Math.max(14, 22 * z)}px`;
  world.classList.toggle('far', z < 0.53);
  world.classList.toggle('close', z > 1.25);
  $('#percent').textContent = Math.round(z * 100) + '%';
  const r = mini.querySelector('rect:last-child');
  Object.entries({
    x: -x / z,
    y: -y / z,
    width: surface.clientWidth / z,
    height: surface.clientHeight / z,
  }).forEach(([k, v]) => r.setAttribute(k, v));
}
function fit(b = bounds, cap = 1.24, initial = false) {
  const W = surface.clientWidth,
    H = surface.clientHeight,
    vertical = W < 537;
  const z = clamp(
    Math.min((W - 24) / b.w, initial && vertical ? cap : (H - 158) / b.h, cap),
    0.035,
    2.4,
  );
  view = {
    x: W / 2 - (b.x + b.w / 2) * z,
    y: initial && vertical ? 76 - b.y * z : (H - 54) / 2 - (b.y + b.h / 2) * z,
    z,
  };
  transform();
}
function zoom(factor, x = surface.clientWidth / 2, y = surface.clientHeight / 2) {
  const z = clamp(view.z * factor, 0.04, 2.6),
    d = z / view.z;
  view = { x: x + (view.x - x) * d, y: y + (view.y - y) * d, z };
  transform();
}
function paint(initial = true) {
  boxes = [];
  positions = {};
  paths = [];
  const html =
    s.view === 'near' ? neighborhood(surface.clientWidth) : architecture(surface.clientWidth);
  bounds = extent(boxes);
  world.innerHTML = `<svg class="wires" aria-hidden="true" fill="none" stroke-width="1.6">${paths.join('')}</svg>${html}`;
  const selected = s.node || s.focus;
  if (selected) {
    const neighbors = relations(selected);
    world.querySelectorAll('[data-id]').forEach((el) => {
      const id = el.dataset.id;
      el.classList.toggle('selected', id === selected);
      if (id !== selected) {
        el.classList.toggle(
          'incoming',
          neighbors.some((e) => e.from === id),
        );
        el.classList.toggle(
          'outgoing',
          neighbors.some((e) => e.to === id),
        );
      }
    });
  }
  mini.setAttribute('viewBox', [bounds.x, bounds.y, bounds.w, bounds.h].join(' '));
  mini.innerHTML =
    boxes
      .map(
        (b) =>
          `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="13" fill="${color(b.id)}" opacity=".65"/>`,
      )
      .join('') + '<rect fill="#9c91ff19" stroke="#b9adff" vector-effect="non-scaling-stroke"/>';
  if (initial) {
    const target = positions[s.node];
    fit(bounds, 1.22, s.view === 'map' && !s.node);
    if (target && s.view === 'map' && (surface.clientWidth < 537 || view.z < 0.65))
      fit(extent([target]), 1.15);
  } else transform();
}
export function graphAction(action, id) {
  if (action === 'reveal') {
    const b = positions[id];
    if (b && (view.z < 0.9 || surface.clientWidth < 537))
      fit(
        extent([
          {
            ...b,
            w: Math.min(b.w, surface.clientWidth - 85),
            h: Math.min(b.h, Math.max(120, surface.clientHeight - 225)),
          },
        ]),
        1.16,
      );
  }
  if (action === 'zoom-in') zoom(1.2);
  if (action === 'zoom-out') zoom(1 / 1.2);
  if (action === 'fit') {
    fit();
  }
  if (action === 'actual') zoom(1 / view.z);
  if (action === 'fit-node') {
    const b = positions[s.node || s.focus || 'desktop'];
    if (b) {
      fit(extent([b]), 1.85);
    }
  }
}
export function listNeighbors() {
  return listing
    .map(
      (items, side) =>
        `<h4>${side ? 'Outgoing' : 'Incoming'} · ${items.length}</h4>${items.map(({ id, distance, via, edge }) => `<button data-id="${id}" ${tint(id)}>${icon(glyph(id))}<span>${esc(get(id).label)}<small>${distance} · ${esc(get(via).label)} ${side ? '→' : '←'} ${esc(edge.type)} · ${edge.basis}</small></span></button>`).join('')}`,
    )
    .join('');
}
// History entries keep their camera only while the canvas dimensions match.
export function camera() {
  if (!surface?.isConnected) return null;
  return { view: { ...view }, w: surface.clientWidth, h: surface.clientHeight };
}
export function unmount() {
  observer?.disconnect();
  observer = null;
}
export function mount(keep = false, restore = null) {
  const near = s.view === 'near',
    active = [s.status, s.rel, s.basis].filter(Boolean).length;
  $('#main').innerHTML =
    `<div class="surface" tabindex="0" role="region" aria-label="Interactive architecture map"><div class="world"></div></div>
 <div class="float tools">${act('filters', 'SlidersHorizontal', 'Filter graph', 'Filters' + (active ? ' · ' + active : ''), active ? 'on' : '')}
 ${
   near
     ? pick(
         'dir',
         [
           ['both', 'Both directions'],
           ['in', 'Incoming'],
           ['out', 'Outgoing'],
         ],
         s.dir,
         'Direction',
       ) +
       pick(
         'depth',
         [
           [1, 'Depth 1'],
           [2, 'Depth 2'],
           [3, 'Depth 3'],
         ],
         s.depth,
         'Neighborhood depth',
       )
     : act(
         'expand',
         s.open.size ? 'Minimize' : 'Expand',
         s.open.size ? 'Collapse all' : 'Expand all',
         s.open.size ? 'Collapse all' : 'Expand all',
       )
 }
 ${active ? act('reset-filter', 'X', 'Clear graph filters') : ''}</div>
 <div class="float counts">${summary()}</div>
 <div class="float zoom">${act('zoom-out', 'Minus', 'Zoom out')}<button id="percent" data-do="actual" title="Actual size"></button>${act('zoom-in', 'Plus', 'Zoom in')}<em></em>${act('fit', 'Scan', 'Fit all')}${s.node || near ? act('fit-node', 'Focus', 'Fit selected node') : ''}${near ? act('list', 'ListTree', 'List all neighbors') : ''}</div>
 <svg class="minimap" tabindex="0" role="button" aria-label="Minimap. Click to center or press Enter to fit all"></svg>`;
  surface = $('.surface');
  world = $('.world');
  mini = $('.minimap');
  const recover =
    restore && restore.w === surface.clientWidth && restore.h === surface.clientHeight;
  if (recover) view = { ...restore.view };
  const same = recover || (keep && mode === s.view);
  mode = s.view;
  paint(!same);
  const pan = (dx, dy) => {
    view.x += dx;
    view.y += dy;
    transform();
  };
  const contacts = new Map();
  let moved = false;
  surface.onpointerdown = (e) => {
    if (e.button > 0) return;
    moved = false;
    contacts.set(e.pointerId, [e.clientX, e.clientY]);
  };
  surface.onpointermove = (e) => {
    const prev = contacts.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev[0],
      dy = e.clientY - prev[1];
    if (!moved && Math.hypot(dx, dy) < 4) return;
    moved = true;
    surface.setPointerCapture(e.pointerId);
    if (contacts.size === 2) {
      const [a, b] = Array.from(contacts.entries()).find(([key]) => key !== e.pointerId)[1];
      const dist = Math.hypot(a - prev[0], b - prev[1]);
      const r = surface.getBoundingClientRect();
      if (dist > 2)
        zoom(
          Math.hypot(e.clientX - a, e.clientY - b) / dist,
          (e.clientX + a) / 2 - r.x,
          (e.clientY + b) / 2 - r.y,
        );
    } else pan(dx, dy);
    contacts.set(e.pointerId, [e.clientX, e.clientY]);
  };
  const end = (e) => contacts.delete(e.pointerId);
  surface.onpointerup = surface.onpointercancel = end;
  surface.onpointerleave = (e) => {
    if (!surface.hasPointerCapture(e.pointerId)) end(e);
  };
  surface.onclick = (e) => {
    if (moved && e.detail) {
      e.stopPropagation();
      moved = false;
    }
  };
  surface.onwheel = (e) => {
    e.preventDefault();
    const r = surface.getBoundingClientRect();
    zoom(Math.exp(-clamp(e.deltaY, -180, 180) * 0.002), e.clientX - r.x, e.clientY - r.y);
  };
  surface.onkeydown = (e) => {
    const move = {
      ArrowDown: [0, -55],
      ArrowUp: [0, 55],
      ArrowRight: [-55, 0],
      ArrowLeft: [55, 0],
    }[e.key];
    if (move) {
      e.preventDefault();
      pan(...move);
    } else if (['+', '=', '-', '0'].includes(e.key))
      graphAction(e.key === '0' ? 'fit' : e.key === '-' ? 'zoom-out' : 'zoom-in');
  };
  mini.onpointerdown = (e) => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(mini.getScreenCTM().inverse());
    pan(
      surface.clientWidth / 2 - view.x - p.x * view.z,
      surface.clientHeight / 2 - view.y - p.y * view.z,
    );
  };
  mini.onkeydown = (e) => {
    if (e.key === 'Enter') fit();
  };
  let last = surface.clientWidth + 'x' + surface.clientHeight;
  observer = new ResizeObserver(() => {
    const size = surface.clientWidth + 'x' + surface.clientHeight;
    if (last !== size) {
      last = size;
      paint(true);
    }
  });
  observer.observe(surface);
}
