import { $, state as s, icon, route, esc } from './model.js';
import { contextLab, inferenceLab, aiEvent } from './ai-labs.js';
import { consentLab, portableLab, widgetLab, scheduleLab, studyEvent } from './study-labs.js';

const labs = [
  ['context', 'Context', 'Layers', 'What reaches the tutor?', contextLab],
  ['inference', 'Inference', 'Cpu', 'Where does computation happen?', inferenceLab],
  ['consent', 'Consent', 'ShieldCheck', 'When does an observation become a record?', consentLab],
  ['portable', 'Portability', 'Archive', 'What travels with the learning file?', portableLab],
  ['widgets', 'Activities', 'Shapes', 'What can an activity do offline?', widgetLab],
  ['schedule', 'Scheduling', 'Timer', 'When is a topic due again?', scheduleLab],
];
const current = () => labs.find(([k]) => k === s.param) || labs[0];
export function renderLabs() {
  const [key, , ic, title, render] = current();
  return `<div class="doc labs"><div class="page-title"><div><h1>${icon('FlaskConical', 25)}Interactive labs</h1><p>Illustrative scenarios using sample data. No model calls or changes to your books.</p></div></div>
 <div class="pills">${labs.map(([id, name]) => route('labs', name, id, key === id ? 'accent' : '')).join('')}</div>
 <h2 class="row">${icon(ic, 23)}${esc(title)}</h2><div id="lab-body">${render()}</div></div>`;
}
export function labEvent(key, value) {
  const body = $('#lab-body');
  if (!body) return;
  if (key.startsWith('ai-')) aiEvent(key, value);
  else if (key.startsWith('study-')) studyEvent(key, value);
  else return;
  const old = document.activeElement,
    attr = old.hasAttribute('data-change') ? 'data-change' : 'data-do';
  const active = old.getAttribute(attr);
  body.innerHTML = current()[4]();
  if (active)
    body
      .querySelector('[' + attr + '="' + CSS.escape(active) + '"]')
      ?.focus({ preventScroll: true });
}
