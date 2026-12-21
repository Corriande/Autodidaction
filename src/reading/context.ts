import type { BundleState, TutorRequest } from '../domain';
import { sanitizeStudyText } from './mapping';
import { SectionContextSchema } from './contracts';

export function addReadingContext(r: TutorRequest, state: BundleState) {
  const a = state.reading?.active;
  if (!a) return;
  const b = a.boundary,
    p = a.pages.find((p) => p.page === a.cursor);
  r.sectionContext = SectionContextSchema.parse({
    id: b.id,
    title: b.title,
    start: b.start,
    end: b.end,
    cursor: a.cursor,
    provisional: b.provisional,
    progress: a.progress,
    prepared: a.retiredThrough + a.pages.length - b.start + 1,
    limitations: p?.map.limitations ?? ['This page has no available map. Use the original source.'],
    items: p?.map.items.slice(0, 8) ?? [],
    questions:
      p?.map.exercises.slice(0, 4).map((e) => ({
        number: e.number,
        page: e.page,
        question: e.question.slice(0, 2000),
        solutionStatus: e.status,
      })) ?? [],
  });
}

/** Return true when the original page or a crop could reintroduce a withheld answer. */
export function protectAnswers(r: TutorRequest, state: BundleState) {
  const a = state.reading?.active;
  if (
    (!a && !state.practice?.length) ||
    r.purpose !== 'chat' ||
    /^(?:reveal|show|check) (?:the )?(?:answer|solution)/i.test(r.userMessage)
  )
    return false;
  const page = r.pageContext;
  const relevant = [
    ...(a?.pages.flatMap((p) => p.map.exercises) ?? []),
    ...(state.practice ?? []).filter(
      (e) =>
        e.solution?.page === page.pageNumber ||
        (e.page <= page.pageNumber && page.pageNumber <= (e.endPage ?? e.page)),
    ),
  ];
  const answers = new Set(relevant.flatMap((e) => (e.solution ? [e.solution.text] : [])));
  const redact = (s: string) => {
    // Avoid replacing short answers like "1" or "A" throughout unrelated prose.
    if (answers.has(s.trim())) return '[answer withheld]';
    for (const answer of answers) if (answer.length >= 4) s = s.replaceAll(answer, '[…]');
    return s;
  };
  // A PDF text layer can put a numbered solution on the same line as its question.
  for (const item of r.practiceContext ?? []) item.question = sanitizeStudyText(item.question);
  r.recentChat = r.recentChat.map((m) => ({
    ...m,
    content:
      m.role === 'assistant' && /^Textbook solution · PDF page \d+\n/.test(m.content)
        ? '[answer withheld]'
        : m.role === 'assistant' &&
            /^(?:Saved for practice\. )?Exercise [\w.]+ · PDF page /.test(m.content)
          ? redact(sanitizeStudyText(m.content))
          : redact(m.content),
  }));
  if (!a && !relevant.length) return false;
  const original = page.text ?? '',
    safe = sanitizeStudyText(original);
  if (
    !relevant.some((e) => e.solution?.page === page.pageNumber) &&
    safe.replace(/\s+/g, ' ') === original.trim().replace(/\s+/g, ' ') &&
    !/\b(?:solutions?|answers?|answer key)\s*(?:\d|:|$)/im.test(original)
  )
    return false;
  page.text = redact(safe);
  delete page.image;
  // The source image and arbitrary selections are not separable from the answer key.
  delete r.selectedHighlights;
  if (page.selectedText && !page.text.includes(page.selectedText)) delete page.selectedText;
  return true;
}
