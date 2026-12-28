import { test, expect } from 'vitest';
import { newSubject, SubjectSchema, allowed, type Anchor } from '../src/subjects/model';
import { newId } from '../src/domain';
test('second occurrence resolves in UTF16 and cannot redirect across versions', () => {
  const s = newSubject('Study'),
    id = newId(),
    version = 'a'.repeat(64);
  s.sources.push({
    id,
    title: 'One',
    text: '文。文。',
    version,
    kind: 'text',
    enabled: true,
    pages: 1,
  });
  const a: Anchor = { source: id, version, start: 2, end: 4, quote: '文。' };
  expect(allowed(s, a)).toBe(true);
  for (const bad of [
    { source: newId() },
    { start: 1 },
    { end: 5 },
    { quote: '文' },
    { version: 'b'.repeat(64) },
  ])
    expect(allowed(s, { ...a, ...bad })).toBe(false);
  s.sources[0].text = '文。別。';
  expect(allowed(s, a)).toBe(false);
  s.concepts.push({ id: newId(), label: 'Example', aliases: [], anchors: [a] });
  expect(SubjectSchema.safeParse(s).success).toBe(false);
});
