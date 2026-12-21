import { protectAnswers } from '../reading/context';
import { extraction, type ExtractionResult } from '../extraction/service';
import { assembleTutorRequest, requiresVisualInspection, type BuildTutorOptions } from './context';
import { noVisionMessage } from './providers';

export async function prepareTurn(
  options: BuildTutorOptions,
  primaryVision: boolean,
  signal?: AbortSignal,
) {
  const route = extraction.getSnapshot();
  const semantic =
    options.purpose === 'highlight-description' || requiresVisualInspection(options.userMessage);
  if (route.role === 'primary' && !primaryVision && (semantic || options.visual))
    throw new Error(noVisionMessage);
  if (options.purpose === 'highlight-description' && route.role === 'ocr')
    throw new Error('OCR only transcribes the crop. Select a vision model to describe it.');
  const { request, answerWithheld } = await assembleTutorRequest({ ...options, visual: false });
  if (answerWithheld) {
    // Never pass a known key to visual extraction or reattach its unfiltered page image.
    signal?.throwIfAborted();
    const source: ExtractionResult = {
      bookId: options.reader.book.id,
      page: request.pageContext.pageNumber,
      version: route.version,
      at: new Date().toISOString(),
      status: 'partial',
      method: 'embedded',
      fidelity: 'PDF text',
      text: request.pageContext.text ?? '',
      warning: 'Answer material withheld during practice.',
    };
    return { request, source };
  }
  const highlight = request.selectedHighlights?.[0];
  const visual =
    options.visual ??
    (semantic ||
      /\b(equation|diagram|figure|table|graph|visual layout)\b/i.test(options.userMessage));
  const source = await extraction.prepare({
    reader: options.reader,
    page: request.pageContext.pageNumber,
    highlight,
    visual: !!highlight || visual,
    semantic,
    primaryVision,
    signal,
  });
  signal?.throwIfAborted();
  if (route.version !== extraction.getSnapshot().version)
    throw new Error('Document extraction changed. Retry this question.');
  if (source.image && !highlight) request.pageContext.image = source.image;
  const derived = source.method === 'ocr' || source.method === 'vision';
  if (derived || source.warning) {
    request.pageContext.text = derived
      ? source.text
      : [source.warning, source.text].join('\n').slice(0, 18000);
  }
  if (!primaryVision || route.role !== 'primary') {
    // Keep the original bytes in the local repository. Never forward them through a text-only route.
    for (const item of [
      ...(request.selectedHighlights ?? []),
      ...(request.reviewContext?.highlights ?? []),
    ])
      item.image = '';
    if (request.purpose === 'highlight-description') request.purpose = 'chat';
  }
  protectAnswers(request, options.data.state);
  return { request, source };
}
