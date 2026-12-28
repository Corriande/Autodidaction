import { act, esc, link, pick } from './model.js';

// Small, deterministic examples. No access to Desktop state, connections or archives.
const controls = (...buttons) => `<div class="chips">${buttons.join('')}</div>`;
const button = (key, value, label, primary = false) =>
  act('study-' + key + ':' + value, '', label, label, primary ? 'accent' : '');
const evidence = (...ids) => controls(...ids.map((id) => link(id)));
const slider = (key, label, n, min, max, step) =>
  `<label class="study-scale">${label}<input type="range" aria-label="${label}" data-change="study-${key}" min="${min}" max="${max}" step="${step}" value="${n}"><strong>${n}</strong></label>`;
const card = (title, body) =>
  `<section class="card"><span class="eyebrow">${title}</span>${body}</section>`;
const pair = (left, right) => `<div class="grid study-grid">${left}${right}</div>`;
const scenario = (key, options, value) =>
  controls(
    pick(
      'study-' + key,
      options,
      value,
      key === 'activity' ? 'Choose an activity' : 'Choose a scenario',
    ),
    button(key, value, 'Reset'),
  );

const proposals = [
  ['note', 'Suggested note'],
  ['direct', 'Direct save'],
  ['review', 'Review suggestion'],
];
function draft(kind) {
  return { kind, revision: 1, status: kind === 'direct' ? 'saved' : 'suggested' };
}
let memory = draft('note');
export function consentLab() {
  const { kind, revision, status } = memory;
  const review = kind === 'review',
    direct = kind === 'direct',
    saved = status === 'saved';
  const topic = review ? 'Vector addition' : 'Adding vectors';
  const text =
    revision === 2
      ? 'I can add components. I want to practice drawing the sum.'
      : 'I used a sketch to check my sum.';
  const quote = direct
    ? 'Save a note [Adding vectors]: ' + text
    : 'How can I check my vector sum? I drew it on the axes.';
  const pending = !saved && status !== 'dismissed';
  const actions = pending
    ? controls(
        button('decision', 'save', 'Accept', true),
        revision === 1 ? button('decision', 'edit', 'Revise example') : '',
        status === 'suggested' ? button('decision', 'defer', 'Later') : '',
        button('decision', 'reject', 'Dismiss'),
      )
    : '';
  const result = saved
    ? review
      ? 'The review links back to page 12. Its priority sets the first due date. No review has been completed.'
      : 'The page and conversation links make this note eligible for later context. Retrieval still depends on the next request.'
    : status === 'dismissed'
      ? 'This proposal is closed. Its wording remains in the transcript.'
      : status === 'deferred'
        ? 'Later keeps this revision open. The learner can return to the card after reopening the book.'
        : 'The conversation and proposal are already in the transcript. A separate learning record needs approval.';
  return (
    scenario('memory', proposals, kind) +
    pair(
      card(
        '1 · Conversation on page 12',
        `<p>“${quote}”</p><h3>${direct ? 'Exact instruction' : review ? 'Proposed review' : 'Proposed note'}</h3><p>${topic} · ${text}</p>${review ? '<p>Priority 0.60 · Due in 3 days if accepted</p>' : ''}<p>Revision ${revision} · ${status}</p>${actions}`,
      ),
      card(
        '2 · Book state',
        `<div aria-live="polite"><h3>${saved && !review ? '1 note' : '0 notes'} · ${saved && review ? '1 review' : '0 reviews'}</h3><p>${result}</p><p>${saved ? (direct ? 'The fresh command supplies consent. ' : 'Acceptance checks the current revision and evidence. ') + 'The repository writes the record and receipt together.' : 'No approval receipt yet.'}</p></div>`,
      ),
    ) +
    evidence(
      direct ? 'commands' : 'memory-tool',
      'proposal',
      'consent',
      'receipt',
      review ? 'reviews' : 'notes',
      review ? 'scheduler' : 'context',
    )
  );
}

function decide(value) {
  if (!['suggested', 'deferred'].includes(memory.status)) return;
  if (value === 'edit' && memory.revision === 1) {
    memory.revision = 2;
    memory.status = 'suggested';
  } else if (value === 'defer') memory.status = 'deferred';
  else if (value === 'save') memory.status = 'saved';
  else if (value === 'reject') memory.status = 'dismissed';
}

const initialBook = () => ({
  open: 1,
  archive: 0,
  message: 'One book is open. Export a copy, add another note, then restore the earlier copy.',
});
let book = initialBook();
function transfer(action) {
  if (action === 'reset') book = initialBook();
  else if (action === 'save' && book.open) {
    book.open++;
    book.message = 'A new note is in IndexedDB. Earlier exports stay unchanged.';
  } else if (action === 'export' && book.open) {
    book.archive = book.open;
    book.message = 'The latest simulated file holds a snapshot of the open book.';
  } else if (action === 'clear' && book.open) {
    book.open = 0;
    book.message =
      'Desktop clears all local books and closes the reader. An exported file survives.';
  } else if (action === 'restore' && book.archive) {
    book.open = book.archive;
    book.message =
      'After validation, the archived version replaces this book and the PDF reader reopens. No tutor call is replayed.';
  } else if (action === 'invalid' && book.archive) {
    book.message =
      'A missing crop fails validation. The previous working state and the original export remain intact.';
  }
}

export function portableLab() {
  const { open, archive, message } = book;
  const row = (name, local, file) =>
    `<tr><th scope="row">${name}</th><td>${local}</td><td>${file}</td></tr>`;
  const item = (name) => row(name, open ? 'Saved' : '—', archive ? 'Included' : '—');
  return (
    controls(
      ...(open
        ? [
            button('book', 'save', 'Save note'),
            button('book', 'export', 'Export copy', true),
            button('book', 'clear', 'Clear local books'),
          ]
        : []),
      ...(archive
        ? [
            button('book', 'restore', 'Restore copy', !open),
            button('book', 'invalid', 'Try damaged copy'),
          ]
        : []),
      button('book', 'reset', 'Reset'),
    ) +
    card(
      'Snapshot comparison',
      `<p role="status">${message}</p><table class="study-table"><thead><tr><th>Simulated contents</th><th>IndexedDB</th><th>Last export</th></tr></thead><tbody>
 ${row('Learning notes', open || '—', archive || '—')}
 ${item('PDF, source map and crops')}
 ${item('Chat, approvals and submitted activities')}
 ${item('Preferences, highlights and reviews')}
 ${item('Reading checkpoint and practice history')}
 ${row('Active book pointer', open ? 'Set' : '—', 'Excluded')}
 ${row('Provider session and temporary controls', 'Excluded', 'Excluded')}
 </tbody></table><p>Desktop rebuilds the reader from saved PDF bytes. Model connections have their own lifecycle. This simulation never touches your files.</p>`,
    ) +
    evidence('working', 'bundle', 'clear', 'restore', 'sessions')
  );
}

const types = [
  ['plot', 'Function plot'],
  ['geometry', 'Vector geometry'],
  ['chart', 'Bar chart'],
  ['quiz', 'Linked quiz'],
];
const demo = (kind) => ({ kind, value: kind === 'quiz' ? '' : 1, event: null, reply: '' });
let lesson = demo('plot');
const rows = [3, 7, 5];
const choices = [
  ['', 'Choose a value'],
  ['a', '2'],
  ['b', '4'],
  ['c', '8'],
];
function payload(kind, n) {
  if (kind === 'quiz') return { answer: n };
  if (kind === 'chart') return { values: { row: n } };
  if (kind === 'geometry') return { values: { scale: n, 'v.x': 2 * n, 'v.y': n } };
  return { values: { a: n } };
}
function sketch(kind, n) {
  if (kind === 'quiz')
    return `<h3>What is 2²?</h3><p>Exercise 1 · Page 12</p>${pick('study-answer', choices, n, 'Select an answer')}`;
  const chart = kind === 'chart',
    plot = kind === 'plot';
  const label = chart
    ? 'Selected value · ' + rows[n]
    : plot
      ? 'y = ' + n + 'x²'
      : 'v = (' + 2 * n + ', ' + n + ')';
  const marks = chart
    ? rows
        .map(
          (v, i) =>
            `<rect x="${40 + i * 76}" y="${130 - 15 * v}" width="54" height="${15 * v}" rx="4" fill="${i === n ? '#f88fba' : '#79859e'}"/><text x="${67 + i * 76}" y="147" text-anchor="middle" fill="currentColor">${'ABC'[i]}</text>`,
        )
        .join('')
    : plot
      ? `<path d="M140 0V144" stroke="currentColor" opacity=".5"/><path d="M20 ${130 - 120 * n} Q140 ${130 + 120 * n} 260 ${130 - 120 * n}" fill="none" stroke="#f88fba" stroke-width="3"/>`
      : `<g transform="translate(20 130) rotate(-26.565)"><path d="M0 0H${Math.hypot(70, 35) * n}" stroke="#f88fba" stroke-width="3"/><path transform="translate(${Math.hypot(70, 35) * n} 0)" d="M0 0L-12 -6V6Z" fill="#f88fba"/></g>`;
  return `<h3>${label}</h3><svg class="study-figure" viewBox="0 0 280 155" role="img" aria-label="${label}"><path d="M20 10V130H265" fill="none" stroke="currentColor" opacity=".5"/>${marks}</svg>${
    chart
      ? pick(
          'study-row',
          rows.map((v, i) => [i, 'Row ' + 'ABC'[i] + ' · ' + v]),
          n,
          'Select a row',
        )
      : slider('factor', plot ? 'Parameter a' : 'Scale', n, 0.5, 3, 0.5)
  }`;
}
function submit(mode) {
  const { kind, value, event } = lesson;
  if (value === '' || lesson.failed || event?.attempt >= 1000) return;
  lesson.failed = mode === 'fail';
  lesson.event = { kind, attempt: (event?.attempt || 0) + 1, ...payload(kind, value) };
  lesson.reply =
    kind === 'quiz'
      ? value === 'b'
        ? 'Yes. Squaring gives 2 × 2 = 4.'
        : 'Try multiplying 2 by itself.'
      : kind === 'chart'
        ? 'Row ' + 'ABC'[value] + ' contains ' + rows[value] + '.'
        : kind === 'geometry'
          ? 'The endpoint moves along the same ray.'
          : 'At x = 1 this curve reaches ' + value + '.';
}
export function widgetLab() {
  const { kind, value, event, reply, failed } = lesson;
  const quiz = kind === 'quiz';
  const actions = failed
    ? button('feedback', 'retry', 'Retry feedback', true)
    : event?.attempt >= 1000
      ? '<p>Attempt limit reached.</p>'
      : value !== ''
        ? controls(
            button('activity-submit', 'send', quiz ? 'Submit answer' : 'Discuss', true),
            button('activity-submit', 'fail', 'Submit with outage'),
          )
        : '';
  const response = failed
    ? 'Feedback failed. Retrying reuses this turn and keeps the attempt count unchanged.'
    : reply;
  return (
    scenario('activity', types, kind) +
    pair(
      card(
        '1 · Local controls',
        `<fieldset class="study-controls" ${failed ? 'disabled' : ''}>${sketch(kind, value)}</fieldset><p>${failed ? 'Your answer is saved. A reply is required before another submission.' : 'Changes stay local until you submit.'}</p>${actions}`,
      ),
      card(
        '2 · Last submission',
        `<div aria-live="polite">${event ? `<h3>Attempt ${event.attempt}</h3><code class="study-event">${esc(JSON.stringify(event))}</code><p>Selected event fields. The stored turn links to the original activity.${quiz ? ' This linked quiz also records a practice attempt.' : ''}</p><h4>Illustrative feedback</h4><p>${response}</p>` : '<h3>No event yet</h3><p>Desktop validates the tool specification before displaying it. Submitting adds a user turn before the tutor receives the event and activity.</p>'}</div><p>Sample graphics and replies run entirely in this page.</p>`,
      ),
    ) +
    evidence('presentation', 'widget', 'lesson', kind, 'interaction', quiz ? 'attempts' : 'chat')
  );
}

const bands = [
  [0.8, 1],
  [0.6, 3],
  [0.4, 7],
  [0.2, 14],
  [0, null],
];
const initialReview = () => ({ priority: 0.6, stored: 0.4, day: 0, count: 0 });
let review = initialReview();
const daysFor = (p) => bands.find(([lower]) => p >= lower)[1];
const date = (day) => new Date(Date.UTC(2026, 0, 1 + day, 12)).toISOString().slice(0, 10);
export function scheduleLab() {
  const { priority, stored, day, count } = review;
  const interval = daysFor(priority);
  const due = interval ? date(day + interval) : 'Unscheduled';
  return (
    pair(
      card(
        '1 · Reassessment',
        `<h3>Vector addition</h3><p>${date(day)} · 12:00 UTC</p>${slider('priority', 'Priority', priority, 0, 1, 0.01)}
 <div class="study-bands">${bands
   .slice()
   .reverse()
   .map(
     ([min, d]) =>
       `<span class="${d === interval ? 'active' : ''}">${min.toFixed(2)}+<strong>${d ? d + 'd' : 'Off'}</strong></span>`,
   )
   .join('')}</div><p>Every day is exactly 24 hours. Below 0.20, the item has no due date.</p>`,
      ),
      card(
        '2 · Next date if accepted',
        `<div aria-live="polite"><h3>${due}</h3><p>Saved priority ${stored.toFixed(2)} · ${count} completed ${count === 1 ? 'review' : 'reviews'}</p>${count ? `<p>Last change · ${review.previous.toFixed(2)} → ${stored.toFixed(2)} · ${review.reason}</p>` : ''}<p>Accept records the reason and both priorities. ${interval ? 'This example then advances to the next due date.' : 'The example stays on this date for another manual review.'}</p></div>${controls(button('review', 'accept', interval ? 'Accept and advance' : 'Accept', true), button('review', 'reset', 'Reset'))}`,
      ),
    ) + evidence('reviews', 'reassessment', 'scheduler', 'review-context')
  );
}

export function studyEvent(key, value) {
  switch (key.replace(/^study-/, '')) {
    case 'memory':
      if (proposals.some(([id]) => id === value)) memory = draft(value);
      break;
    case 'decision':
      decide(value);
      break;
    case 'book':
      transfer(value);
      break;
    case 'activity':
      if (types.some(([id]) => id === value)) lesson = demo(value);
      break;
    case 'answer':
      if (choices.some(([id]) => id === value)) lesson.value = value;
      break;
    case 'row':
      if ([0, 1, 2].includes(+value)) lesson.value = +value;
      break;
    case 'factor':
      if (+value >= 0.5 && +value <= 3) lesson.value = +value;
      break;
    case 'activity-submit':
      submit(value);
      break;
    case 'feedback':
      lesson.failed = false;
      break;
    case 'priority':
      if (+value >= 0 && +value <= 1) review.priority = +value;
      break;
    case 'review':
      if (value === 'reset') review = initialReview();
      else if (value === 'accept') {
        review.previous = review.stored;
        review.reason =
          review.priority >= 0.6
            ? 'Practice the sketch again soon.'
            : 'The sketch makes sense now.';
        review.count++;
        review.stored = review.priority;
        review.day += daysFor(review.priority) ?? 0;
      }
      break;
  }
}
