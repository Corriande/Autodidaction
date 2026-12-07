import { test, expect } from 'vitest';
import { MockTutorProvider } from '../src/tutor/MockTutorProvider';
import type { TutorRequest } from '../src/domain';
test('mock tutor is deterministic and has no persistence dependency', async () => {
  const provider = new MockTutorProvider();
  const request: TutorRequest = {
    userMessage: 'Help',
    pageContext: { pageNumber: 6, text: 'Linear independence' },
    sourceContext: { title: 'Book', neighborhood: [], indexEntries: [] },
    learnerContext: { preferences: [], notes: [], reviews: [] },
    recentChat: [],
  };
  expect(await provider.respond(request)).toEqual(await provider.respond(request));
  expect((await provider.respond(request)).message).toContain('page 6');
});
