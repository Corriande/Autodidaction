import { useSyncExternalStore } from 'react';
import { z } from 'zod';
import { newId, type BundleData } from '../domain';
import { libraryKey } from './sourcesKey';
import { exportChats, stageChats } from './chatStore';
import { type Subject } from '../subjects/model';
import { saveSubject } from '../subjects/store';

const uuid = z.string().uuid(),
  field = z.string().trim().min(1).max(1000);
import { labels as profileFields } from './learning';
const preference = z.strictObject({
  id: uuid,
  at: z.string().datetime(),
  label: z.enum(profileFields),
  value: field,
  support: field,
  enabled: z.boolean(),
});
const problem = z.strictObject({
  id: uuid,
  subject: uuid,
  concept: uuid,
  question: field,
  at: z.string().datetime(),
  origin: uuid.optional(),
});
const facts = z
  .strictObject({
    id: uuid,
    rev: z.int().nonnegative(),
    profile: z.array(preference),
    problems: z.array(problem),
    pins: z.record(uuid, z.array(z.string().max(48)).max(20)),
    dismissed: z.array(z.string().max(180)),
  })
  .refine(
    (v) =>
      new Set([...v.profile, ...v.problems].map((i) => i.id)).size ===
      v.profile.length + v.problems.length,
    'Duplicate library identity',
  );
export type Facts = z.infer<typeof facts>;
export type Problem = Facts['problems'][number];
const base = 'autodidaction:workspace:1';
const store = libraryKey(base);
const empty = (): Facts => ({
  id: newId(),
  rev: 0,
  profile: [],
  problems: [],
  pins: {},
  dismissed: [],
});
export const notifyLibrary = () => window.dispatchEvent(new Event('wi:library'));
let previous: string | undefined, current: Facts;
export function readFacts(): Facts {
  let raw = localStorage.getItem(store);
  if (!raw) {
    raw = JSON.stringify(empty());
    localStorage.setItem(store, raw);
  }
  if (raw !== previous) {
    current = facts.parse(JSON.parse(raw));
    previous = raw;
  }
  return current;
}
export function listenLibrary(cb: () => void) {
  window.addEventListener('storage', cb);
  window.addEventListener('wi:library', cb);
  return () => {
    window.removeEventListener('storage', cb);
    window.removeEventListener('wi:library', cb);
  };
}
export const useFacts = () => useSyncExternalStore(listenLibrary, readFacts);
export function editFacts(fn: (data: Facts) => void, expected = readFacts().rev) {
  const data = structuredClone(readFacts());
  if (data.rev !== expected) throw Error('Library changed. Review the new values before saving.');
  fn(data);
  data.rev++;
  localStorage.setItem(store, JSON.stringify(facts.parse(data)));
  notifyLibrary();
}
export function effectiveProfile(w: Facts) {
  return profileFields.flatMap((label) => {
    const v = w.profile.filter((x) => x.label === label).at(-1);
    return v?.enabled ? [v] : [];
  });
}
export function getProfile() {
  return effectiveProfile(readFacts()).map((x) => x.label + ' — ' + x.value);
}
export function exportWorkspace(omit = true) {
  return { version: 1 as const, library: facts.parse(readFacts()), chats: exportChats(omit) };
}
export function stageWorkspace(
  input: unknown,
  key: (base: string) => string,
  legacy: BundleData[] = [],
) {
  const candidate = z
    .strictObject({ version: z.literal(1), library: facts, chats: z.unknown() })
    .parse(input);
  stageChats(candidate.chats, key, legacy);
  localStorage.setItem(key(base), JSON.stringify(candidate.library));
}
export async function amend(s: Subject, fn: (draft: Subject) => void) {
  const copy = structuredClone(s);
  fn(copy);
  const saved = await saveSubject(copy, s.rev);
  notifyLibrary();
  window.dispatchEvent(new CustomEvent('wi:subject-edit', { detail: saved.id }));
  return saved;
}
export function scratch(id: string, value?: string) {
  const key = libraryKey('wi:local:' + id);
  if (value !== undefined) localStorage.setItem(key, value);
  return localStorage.getItem(key) || '';
}
