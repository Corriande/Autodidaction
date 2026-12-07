import { TimestampSchema, nowISO } from '../domain';
const key = 'autodidaction:test-clock';
let fixed: string | undefined =
  import.meta.env.DEV && typeof sessionStorage !== 'undefined'
    ? (sessionStorage.getItem(key) ?? undefined)
    : undefined;
const listeners = new Set<() => void>();
export const appClock = {
  now: () => fixed ?? nowISO(),
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
/** Explicit deterministic browser-test clock. Production builds reject overrides. */
export function setTestTime(value: string) {
  if (!import.meta.env.DEV)
    throw new Error('Clock overrides are only available during development tests.');
  fixed = TimestampSchema.parse(value);
  sessionStorage.setItem(key, fixed);
  for (const listener of listeners) listener();
}
export function clearTestTime() {
  fixed = undefined;
  if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(key);
  for (const listener of listeners) listener();
}
