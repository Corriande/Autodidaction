// Freeze the generation at page load. Old editors must never write into a new library.
export const pointerKey = 'autodidaction:active-generation';
export type Generation = { id: string; previous?: string; bytes?: number; receipt?: string };
export function activeGeneration(): Generation {
  if (typeof localStorage === 'undefined') return { id: '' };
  return JSON.parse(localStorage.getItem(pointerKey) || '{"id":""}');
}
export const generation = activeGeneration();
export const storageKey = (base: string, id: string) => (id ? base + ':wi:' + id : base);
export const libraryKey = (base: string): string => storageKey(base, generation.id);
if (typeof window !== 'undefined')
  window.addEventListener('storage', (e) => {
    if (e.key === pointerKey && activeGeneration().id !== generation.id) location.reload();
  });
