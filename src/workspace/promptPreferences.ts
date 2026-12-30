import { libraryKey } from './sourcesKey';
import { z } from 'zod';
import {
  defaultVersion,
  operationsVersion,
  editSchema,
  selectionSchema,
  moduleFor,
  type Edits,
  type Guidance,
} from './promptRegistry';
import type { PromptId } from './meter';

const preset = z.strictObject({
  format: z.literal('autodidaction-tutor'),
  version: z.literal(1),
  scope: z.enum(['global', 'subject']),
  defaults: z.int().positive().max(defaultVersion),
  edits: editSchema,
});
const entry = z.strictObject({ at: z.string().datetime(), preset });
const log = z.array(entry).max(16);
type Preset = z.output<typeof preset>;
function key(subject?: string) {
  return libraryKey(
    'autodidaction.tutor.v1.' + (subject ? z.string().uuid().parse(subject) : 'global'),
  );
}
export function blank(subject?: string): Preset {
  return {
    format: 'autodidaction-tutor',
    version: 1,
    scope: subject ? 'subject' : 'global',
    defaults: defaultVersion,
    edits: {},
  };
}
export function historyFor(subject?: string) {
  if (typeof localStorage === 'undefined') return [];
  const raw = localStorage.getItem(key(subject));
  if (!raw) return [];
  try {
    return log.parse(JSON.parse(raw));
  } catch {
    throw Error('Unsupported stored tutor settings. Preserve your local data before recovery.');
  }
}
export const currentPreset = (subject?: string) =>
  historyFor(subject).at(-1)?.preset ?? blank(subject);
export function readPreset(raw: string, subject?: string) {
  if (raw.length > 60000) throw Error('Preset is too large.');
  try {
    const p = preset.parse(JSON.parse(raw));
    if (p.scope === blank(subject).scope) return p;
  } catch {
    /* reject the entire preset */
  }
  throw Error('Invalid tutor preset. Check version, scope and editable fields.');
}
export function savePreset(p: Preset, previous: string, subject?: string) {
  const safe = readPreset(JSON.stringify(p), subject);
  const history = historyFor(subject);
  if (JSON.stringify(history) !== previous)
    throw Error('Tutor settings changed. Reopen the editor before saving.');
  localStorage.setItem(
    key(subject),
    JSON.stringify([...history.slice(-15), { at: new Date().toISOString(), preset: safe }]),
  );
}
export function compose(ids: PromptId[], subject?: string, draft?: Edits): Guidance {
  const chosen = selectionSchema.parse(ids);
  const global = currentPreset().edits;
  const local = subject ? currentPreset(subject).edits : global;
  const teaching: Edits = {};
  for (const id of chosen) {
    const m = moduleFor(id);
    if (!m.teaching) continue;
    const fallback = subject ? (global[id] ?? m.teaching) : m.teaching;
    teaching[id] = draft ? (draft[id] ?? fallback) : (local[id] ?? fallback);
  }
  // Local change detector. No subject identity or private text enters the diagnostic stream.
  let revision = 2166136261;
  const content = JSON.stringify([chosen, teaching]);
  for (let i = 0; i < content.length; i++)
    revision = Math.imul(revision ^ content.charCodeAt(i), 16777619);
  return {
    ids: chosen,
    revision: [operationsVersion, defaultVersion, (revision >>> 0).toString(16)].join('.'),
    teaching: editSchema.parse(teaching),
  };
}
export const promptRevision = (ids: PromptId[], subject?: string) => compose(ids, subject).revision;
