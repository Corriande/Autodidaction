import { newId, type BundleState, type TutorRequest } from '../domain';
import { type ExtractionResult, extraction } from '../extraction/service';
import { tutorRuntime } from '../tutor/runtime';
import { mapPage, MapSchema, sanitizeStudyText, type PageMap } from './mapping';
import { PreparedSchema, type Prepared } from './schema';

export function routeName() {
  const e = extraction.getSnapshot(),
    t = tutorRuntime.getSession();
  return [
    e.role,
    e.model ?? '',
    t?.id ?? 'offline',
    t?.model ?? '',
    t?.capabilities.tools ? 'tools' : 'local',
  ]
    .join(' · ')
    .slice(0, 600);
}
export function mappingStale(p: Prepared) {
  return (!!p.model || p.method !== 'embedded') && p.route !== routeName();
}
export async function prepareEvidence(
  source: ExtractionResult,
  state: BundleState,
  read: (n: number) => Promise<ExtractionResult>,
  previous: PageMap | undefined,
  signal: AbortSignal,
): Promise<Prepared> {
  const session = tutorRuntime.getSession();
  const map = MapSchema.parse(await mapPage(source, state, read, previous));
  const limitations = map.limitations;
  const add = (s: string) => {
    if (limitations.length < 8) limitations.push(s.slice(0, 300));
  };
  let retryable = false;
  if (source.warning) add(source.warning);
  if (source.method === 'ocr' && !source.warning)
    add('Transcription only. Diagram meaning is unverified.');
  // Inference for mapping is isolated from transcript, approved records and app actions.
  if (session?.capabilities.tools) {
    const request: TutorRequest = {
      bookId: state.book.id,
      requestId: newId(),
      pageCount: state.book.pageCount,
      pageContext: {
        pageNumber: source.page,
        text: source.text,
        ...(source.image ? { image: source.image } : {}),
      },
      purpose: 'section-map',
      userMessage:
        'Call map_source_page for PDF page ' +
        source.page +
        '. Copy one to four short literal excerpts, preserving words, symbols and punctuation from the supplied text. If there is only an image, transcribe visible phrases. Omit answers. No learning actions.',
      learnerContext: { preferences: [], reviews: [], notes: [] },
      recentChat: [],
      sourceContext: { title: state.book.title, neighborhood: [], indexEntries: [] },
      allowSuggestions: false,
    };
    try {
      const { mapping } = await tutorRuntime.respond(request, signal);
      if (!mapping || mapping.page !== source.page) throw Error('Missing map');
      const safe = sanitizeStudyText(source.text);
      for (const x of mapping.items)
        if (
          map.items.length < 16 &&
          !map.items.some((i) => i.text === x.text && i.kind === x.kind) &&
          (safe.includes(x.text) || (!source.text.trim() && source.image && x.kind !== 'highlight'))
        )
          map.items.push(x);
      if (!source.text.trim())
        add('Image-derived reading. Check excerpts against the original page.');
    } catch {
      signal.throwIfAborted();
      add('Structured mapping failed. The local source remains available. Read forward to retry.');
      retryable = true;
    }
  } else if (session)
    add('Automated mapping unavailable with this connection. Local text matches only.');
  if (!source.text.trim() && !map.items.length)
    add('Original image available in the reader. No verified text or map.');
  signal.throwIfAborted();
  return PreparedSchema.parse({
    page: source.page,
    text: source.text,
    method: source.method,
    at: source.at,
    route: routeName(),
    model: session?.capabilities.tools ? session.model : source.model,
    mapVersion: 1,
    map,
    quality: limitations.length || source.status === 'partial' ? 'partial' : 'ready',
    retryable,
  });
}
