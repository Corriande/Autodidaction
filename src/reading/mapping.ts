import { z } from 'zod';
import type { BundleState, TOCNode } from '../domain';
import type { ExtractionResult } from '../extraction/service';
import { ExerciseSourceSchema } from '../learning/practiceSchema';
import { MarkerSchema } from './contracts';

const brief = (max: number) => z.string().trim().min(1).max(max);
const exercise = ExerciseSourceSchema.extend({
  status: z.enum(['verified', 'unavailable', 'unresolved', 'candidate']),
  reason: brief(300).optional(),
}).refine(
  (e) =>
    (e.status === 'verified') === !!e.solution &&
    (!e.endPage || (e.endPage >= e.page && e.endPage - e.page <= 3)),
  'An exercise needs a valid source range and a solution only when verified.',
);
export const MapSchema = z.strictObject({
  items: z.array(MarkerSchema).max(16),
  exercises: z.array(exercise).max(12),
  limitations: z.array(brief(300)).max(8),
});
export type PageMap = z.infer<typeof MapSchema>;
type Exercise = PageMap['exercises'][number];

const label = String.raw`(\d{1,6}(?:\.\d{1,6}){0,3}[a-z]?)\b[.:)]?\s*`;
const question = new RegExp('^(?:exercise|problem|question)\\s+' + label, 'i');
const answer = new RegExp(
  '^(?:answer|solution)(?:\\s+(?:to|for)\\s+(?:exercise|question|problem))?\\s+' + label,
  'i',
);
const numbered = /^(\d{1,6}(?:\.\d{1,6}){0,3}[a-z]?)[.):]\s+/i;
const exercisesHeading =
  /^(?:\d+(?:\.\d+)*\.?\s+)?(?:short |practice |review )?(?:exercises|problems|practice|questions)\b/i;
const keyHeading =
  /^(?:(?:appendix\s+\w+|(?:chapter|section)\s+[\d.]+)\s*[:.\-–—]?\s*)?(?:(?:selected|exercise|problem|worked)\s+)?(?:solutions|answers|answer key)\b(?!\s+(?:of|in|on|at|for linear)\b)/i;
const inlineAnswer =
  /(?:^|\s)(?:(?:the\s+)?(?:answer|solution|hint)(?:\s+(?:to|for)\s+(?:exercise|question|problem))?\s*(?=[:–—]|\d|is\b)|(?:answer key|solutions|answers)\b(?=\s*(?:[:–—]|to\b|on\b|at\b|for\b)))|^(?:answer|solution|hint)\s*(?=[.]|$)/i;
const continuation = /\b(?:continued|continues|cont\.)\b/i;
const keyTitle = /\b(?:solutions?|answers?|answer key)\b(?!\s+(?:of|in|for linear)\b)/i;
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

function lines(text: string) {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/([.?!])\s+(?=(?:exercise|problem|question)\s+\d)/gi, '$1\n')
    .split('\n')
    .map((s) => s.trim().replace(/^[#*]+\s*/, ''))
    .filter(Boolean);
}

/** For independent study, suppress an entire answer key, and inline answers until the next question. */
export function sanitizeStudyText(text: string): string {
  const safe: string[] = [];
  let hidden = false;
  for (const line of lines(text)) {
    if (keyHeading.test(line)) break;
    if (question.test(line)) hidden = false;
    if (hidden) continue;
    const start = line.search(inlineAnswer);
    if (start < 0) safe.push(line);
    else {
      if (line.slice(0, start).trim()) safe.push(line.slice(0, start).trim());
      hidden = true;
    }
  }
  return safe.join('\n').trim();
}

function pageText(source: ExtractionResult) {
  // Where CF1 supplies both representations, avoid double-counting an OCR echo.
  return source.text
    .split('\n[Embedded page text]\n')
    .at(-1)!
    .replace(/^\[(?:OCR transcription|Vision interpretation) of page [^\n]*\]\n/i, '')
    .trim();
}
function structuralPath(nodes: TOCNode[], page: number): TOCNode[] {
  const found = nodes.filter((n) => n.pageStart <= page && n.pageEnd >= page);
  if (found.length !== 1) return [];
  return [found[0], ...structuralPath(found[0].children, page)];
}
function scope(text: string) {
  const section = /\bsection\s+(\d+(?:\.\d+)*)/i.exec(text)?.[1];
  const chapter = /\bchapter\s+(\d+)/i.exec(text)?.[1] ?? section?.split('.')[0];
  return { chapter, section };
}
type Scope = ReturnType<typeof scope>;
function compatible(a: Scope, b: Scope) {
  return (
    !(a.chapter && b.chapter && a.chapter !== b.chapter) &&
    !(a.section && b.section && a.section !== b.section)
  );
}
function sectionAt(path: TOCNode[], text: string) {
  const heading = lines(text)
    .slice(0, 4)
    .find((s) => /^(?:chapter|section)\s+\d/i.test(s));
  return scope([heading, ...path.map((n) => n.title).reverse()].join(' '));
}

function studyItems(text: string, path: TOCNode[]): PageMap['items'] {
  const items: PageMap['items'] = [];
  const add = (kind: PageMap['items'][number]['kind'], value: string) => {
    const t = value.trim().slice(0, 500);
    if (t && items.length < 16 && !items.some((i) => i.kind === kind && i.text === t))
      items.push({ kind, text: t });
  };
  const rows = lines(text).filter((l) => !/^\d+$/.test(l));
  for (const [i, line] of rows.entries()) {
    if (question.test(line)) break;
    if (
      path.some((n) => same(n.title, line.replace(/^\d+(?:\.\d+)*\.?\s+/, ''))) ||
      /^(?:chapter|section)\s+\d/i.test(line) ||
      exercisesHeading.test(line) ||
      (i === 0 && /^\d+(?:\.\d+)*\.?\s+[A-Z]/.test(line))
    )
      add('heading', line);
    else if (/\bexample\b/i.test(line))
      add(
        'example',
        line.length < 24 && rows[i + 1] && !question.test(rows[i + 1])
          ? line + '\n' + rows[i + 1]
          : line,
      );
    else if (
      /\b(?:fig(?:ure)?\.?|diagram|table|equation|graph|chart)\s*\d|[a-z\d]\s*=\s*(?:[a-z\d]|\[)/i.test(
        line,
      )
    )
      add('visual', line);
    else if (
      /^definition\b|\b(?:is defined as|are called|is called|are .+ if\b)|^(?:a|an|the)\s+.{1,90}\bis\b/i.test(
        line,
      )
    )
      add('definition', line);
    else if (line.length > 20 && /[.!]$/.test(line)) add('concept', line);
  }
  const best = items.find((i) => i.kind === 'definition') ?? items.find((i) => i.kind === 'visual');
  if (best) add('highlight', best.text);
  return items;
}

interface Answer {
  number: string;
  text: string;
  page: number;
  scope: Scope;
}
function parsePage(text: string, page: number, path: TOCNode[], keyOnly = false) {
  const questions: Exercise[] = [],
    answers: Answer[] = [];
  let key = keyOnly,
    numberedList = false,
    current: Exercise | undefined,
    solution: Answer | undefined;
  let place = sectionAt(path, text);
  const addAnswer = (number: string, body: string) => {
    solution = { number, page, text: body.trim(), scope: place };
    answers.push(solution);
    current = undefined;
  };
  for (let line of lines(text)) {
    if (keyHeading.test(line) || /^(?:chapter|section)\s+\d/i.test(line)) {
      const next = scope(line);
      if (next.chapter) place = next;
      if (keyHeading.test(line)) key = true;
      current = solution = undefined;
      continue;
    }
    if (exercisesHeading.test(line)) {
      numberedList = true;
      current = solution = undefined;
      continue;
    }
    const a = answer.exec(line);
    if (a) {
      addAnswer(a[1], line.slice(a[0].length));
      continue;
    }
    const q = question.exec(line) ?? (key || numberedList ? numbered.exec(line) : null);
    if (q) {
      line = line.slice(q[0].length);
      if (key) {
        addAnswer(q[1], line);
        continue;
      }
      if (/^\(?continued\b/i.test(line)) {
        current = solution = undefined;
        continue;
      }
      current = { number: q[1], page, question: '', status: 'unresolved' };
      questions.push(current);
      solution = undefined;
    }
    if (/^(?:worked )?example\b|^(?:definition|hint)\b/i.test(line)) {
      current = solution = undefined;
      continue;
    }
    if (current) {
      const index = line.search(inlineAnswer);
      const body = (index >= 0 ? line.slice(0, index).replace(/\s*\(?see\s*$/i, '') : line).trim();
      current.question = [current.question, body].filter(Boolean).join('\n');
      if (index >= 0) {
        const tail = line.slice(index).trim(),
          marker = answer.exec(tail);
        if (marker) addAnswer(marker[1], tail.slice(marker[0].length));
        else if (/^(?:answer|solution)\s*(?:[:.–—]|is\b|$)/i.test(tail))
          addAnswer(current.number, tail.replace(/^(?:answer|solution)\s*(?:[:.–—]|is\b)?/i, ''));
        else current = undefined;
      }
    } else if (solution && (!solution.text || !/^\d+$/.test(line)))
      solution.text = [solution.text, line].filter(Boolean).join('\n');
  }
  return { questions, answers: answers.filter((a) => a.text && a.text.length <= 12000) };
}

function keyPages(state: BundleState, text: string, page: number, place: Scope, path: TOCNode[]) {
  const pages = new Map<number, { direct: boolean; key: boolean }>();
  const add = (n: number, direct: boolean, key: boolean) => {
    if (n > 0 && n <= state.book.pageCount && n !== page && !pages.has(n))
      pages.set(n, { direct, key });
  };
  for (const m of text.matchAll(
    /\b(?:answers?|solutions?|answer key)\s+(?:(?:are|see|on|at|in|the)\s+)*(pdf\s+)?(?:page|p\.)\s*(\d+)\b/gi,
  ))
    add(Number(m[2]), !!m[1], false);
  const visit = (nodes: TOCNode[]) => {
    for (const n of nodes) {
      if (!compatible(place, scope(n.title))) continue;
      if (keyTitle.test(n.title)) add(n.pageStart, false, true);
      visit(n.children);
    }
  };
  visit(state.sourceMap.toc);
  const visitIndex = (entries: BundleState['sourceMap']['index']) => {
    for (const e of entries) {
      if (!compatible(place, scope(e.term))) continue;
      if (keyTitle.test(e.term)) for (const n of e.pages) add(n, false, false);
      visitIndex(e.subentries ?? []);
    }
  };
  visitIndex(state.sourceMap.index);
  if ((path.at(-1)?.pageEnd ?? page) > page) add(page + 1, false, false);
  return pages;
}

/** Local evidence only. All extra page reads use the caller's cancellable CF1 route. */
export async function mapPage(
  source: ExtractionResult,
  state: BundleState,
  read: (page: number) => Promise<ExtractionResult>,
  previous?: PageMap,
): Promise<PageMap> {
  const page = source.page,
    { book, sourceMap } = state;
  function validate(result: ExtractionResult, expected: number) {
    if (
      result.bookId !== book.id ||
      sourceMap.bookId !== book.id ||
      result.page !== expected ||
      !Number.isInteger(expected) ||
      expected < 1 ||
      expected > book.pageCount ||
      result.region ||
      result.version !== source.version
    )
      throw new Error('The source page or extraction route changed.');
  }
  validate(source, page);
  const text = pageText(source);
  const path = structuralPath(sourceMap.toc, page);
  const place = sectionAt(path, text);
  const keyOnly = keyTitle.test(path.at(-1)?.title ?? '');
  const limits = new Set<string>();
  if (source.method === 'ocr')
    limits.add('OCR transcribes text only. Verify notation and diagrams against the PDF.');
  if (source.method === 'vision')
    limits.add('Visual interpretation is derived. Check details against the original page.');
  if (!text) limits.add('No usable text. Check the original page for visual material.');
  const fromText = source.method === 'embedded' || source.method === 'primary';
  const items = keyOnly
    ? []
    : studyItems(sanitizeStudyText(text), path).filter(
        (item) => fromText || item.kind !== 'highlight',
      );
  const local = parsePage(text, page, path, keyOnly);
  const counts = new Map<string, number>();
  for (const q of local.questions) {
    const id = q.number.toLowerCase();
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const exercises = local.questions
    .filter((q) => {
      if (!q.question || q.question.length > 12000) {
        limits.add('An incomplete exercise needs source inspection.');
        return false;
      }
      if (previous?.exercises.some((p) => p.endPage === page && same(p.number, q.number)))
        return false;
      if ((counts.get(q.number.toLowerCase()) ?? 0) > 1) {
        limits.add('Repeated exercise numbers on this page need a more specific source selection.');
        return false;
      }
      return true;
    })
    .slice(0, 12);
  if (local.questions.length > 12)
    limits.add('Only the first 12 exercise candidates were inspected.');
  const reads = new Map<number, ExtractionResult | undefined>();
  async function lookup(n: number) {
    if (reads.has(n)) return reads.get(n);
    if (reads.size === 2) {
      limits.add(
        'The two-page lookup limit was reached. Identify a specific answer page to continue.',
      );
      return;
    }
    let result: ExtractionResult;
    try {
      result = await read(n);
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') throw e;
      reads.set(n, undefined);
      limits.add('A referenced page could not be read. Check the original PDF.');
      return;
    }
    validate(result, n);
    reads.set(n, result);
    return result;
  }
  const last = exercises.at(-1);
  if (last && continuation.test(last.question) && page < book.pageCount) {
    const next = await lookup(page + 1);
    const nextText = next ? sanitizeStudyText(pageText(next)) : '';
    const more: string[] = [];
    for (const row of lines(nextText)) {
      const marker = question.exec(row);
      if (marker && (!same(marker[1], last.number) || !continuation.test(row))) break;
      if (
        keyHeading.test(row) ||
        exercisesHeading.test(row) ||
        /^(?:chapter|section)\s+\d/i.test(row)
      )
        break;
      more.push(row);
    }
    if (
      more.length &&
      /\bcontinued\b|^\s*\(?[b-z][.)]/im.test(more.join('\n')) &&
      last.question.length + more.join('\n').length < 12000
    ) {
      last.question += '\n' + more.join('\n');
      last.endPage = page + 1;
    } else limits.add('The end of a continued exercise could not be confirmed.');
  }
  const candidates = keyPages(state, text, page, place, path);
  if (last?.endPage === page + 1 && !candidates.has(page + 1))
    candidates.set(page + 1, { direct: true, key: false });
  const found = new Map<Exercise, Answer[]>();
  const attach = (q: Exercise, a: Answer) => {
    q.solution = { page: a.page, text: a.text };
    q.status = 'verified';
  };
  for (const q of exercises) {
    const matches = local.answers.filter(
      (a) => same(q.number, a.number) && compatible(place, a.scope),
    );
    if (!fromText) {
      q.status = 'candidate';
      q.reason = 'Confirm the transcription against the textbook before linking an answer.';
    } else if (matches.length === 1) attach(q, matches[0]);
    else if (matches.length > 1) {
      q.status = 'candidate';
      q.reason = 'Multiple answers share that number on the source page.';
    } else found.set(q, []);
  }
  if (found.size)
    for (const [n, ref] of candidates) {
      const other = await lookup(n);
      if (!other) continue;
      const otherPath = structuralPath(sourceMap.toc, n);
      const otherText = pageText(other);
      const key = parsePage(otherText, n, otherPath, ref.key);
      for (const [q, matches] of found) {
        const repeated =
          previous?.exercises.some((e) => same(q.number, e.number) && e.page !== page) ||
          state.practice?.some((e) => same(q.number, e.number) && e.page !== page);
        for (const a of key.answers) {
          if (!same(a.number, q.number) || !compatible(place, a.scope)) continue;
          if (other.method === 'ocr' || other.method === 'vision') {
            q.status = 'candidate';
            q.reason = 'The possible answer is a transcription. Verify it in the PDF.';
            continue;
          }
          const scoped =
            !!(place.section && place.section === a.scope.section) ||
            !!(place.chapter && place.chapter === a.scope.chapter && !place.section);
          const nearby = n === page + 1 && path.length && path.at(-1)?.id === otherPath.at(-1)?.id;
          if (
            !q.number.includes('.') &&
            ((repeated && !place.section) || (!scoped && (repeated || !(ref.direct || nearby))))
          ) {
            q.status = 'candidate';
            q.reason = 'The printed answer number needs a matching chapter or section.';
            continue;
          }
          matches.push(a);
        }
      }
    }
  for (const [q, matches] of found) {
    if (matches.length === 1) {
      attach(q, matches[0]);
      delete q.reason;
    } else if (matches.length > 1) {
      q.status = 'candidate';
      q.reason = 'Several matching answers were found. Check the answer page.';
    } else if (!q.reason) {
      q.status =
        candidates.size > reads.size || [...reads.values()].some((r) => !r)
          ? 'unresolved'
          : 'unavailable';
      q.reason = 'No unique textbook solution was verified within the inspected pages.';
    }
  }
  return MapSchema.parse({ items, exercises, limitations: [...limits].slice(0, 8) });
}
