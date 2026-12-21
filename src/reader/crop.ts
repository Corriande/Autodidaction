import { RegionSchema, type Region } from '../domain';
import type { PdfReader } from './PdfReader';
import { normalizedToPage } from './coordinates';

export type CanvasFactory = () => HTMLCanvasElement;
export const browserCanvas: CanvasFactory = () => document.createElement('canvas');
export const HIGHLIGHT_RENDER_SCALE = 2;

/** Optional text is selected from intersecting glyph runs; the original raster remains canonical. */
async function textRuns(reader: PdfReader, pageNumber: number) {
  const page = await reader.getPage(pageNumber),
    viewport = page.getViewport({ scale: 1 });
  const runs = [];

  const content = await page.getTextContent();
  for (const item of content.items) {
    if (!('str' in item) || !item.str.trim()) continue;
    const [a, b, , , x, y] = item.transform as number[];
    const angle = Math.atan2(b, a),
      ux = Math.cos(angle),
      uy = Math.sin(angle);
    const height = item.height || Math.hypot(a, b);
    const style = content.styles[item.fontName];
    const ascent = style?.ascent ?? 0.85,
      descent = style?.descent ?? -0.2;
    const corners = [
      [x - uy * height * ascent, y + ux * height * ascent],
      [x + ux * item.width - uy * height * ascent, y + uy * item.width + ux * height * ascent],
      [x - uy * height * descent, y + ux * height * descent],
      [x + ux * item.width - uy * height * descent, y + uy * item.width + ux * height * descent],
    ].map(([px, py]) => viewport.convertToViewportPoint(px, py));
    const left = Math.min(...corners.map((point) => point[0]));
    const right = Math.max(...corners.map((point) => point[0]));
    const top = Math.min(...corners.map((point) => point[1]));
    const bottom = Math.max(...corners.map((point) => point[1]));

    runs.push({ text: item.str, left, right, top, bottom });
  }
  return { runs, viewport };
}

export async function locateRun(reader: PdfReader, pageNumber: number, quote: string) {
  const { runs, viewport: v } = await textRuns(reader, pageNumber);
  const matches = runs.filter((r) => r.text.trim() === quote.trim());
  if (matches.length !== 1) return;
  const { left, right, top, bottom } = matches[0];
  const x = Math.max(0, left - 2) / v.width,
    y = Math.max(0, top - 2) / v.height;
  return RegionSchema.parse({
    x,
    y,
    width: Math.min(1, (right + 2) / v.width) - x,
    height: Math.min(1, (bottom + 2) / v.height) - y,
  });
}

export async function extractRegionText(
  reader: PdfReader,
  pageNumber: number,
  region: Region,
): Promise<string> {
  RegionSchema.parse(region);
  const { runs, viewport } = await textRuns(reader, pageNumber);
  const target = normalizedToPage(region, viewport.width, viewport.height);
  const selected: string[] = [];
  for (const { left, right, top, bottom, text } of runs) {
    if (
      right > target.x &&
      left < target.x + target.width &&
      bottom > target.y &&
      top < target.y + target.height
    ) {
      selected.push(text);
    }
  }
  return selected.join(' ').replace(/\s+/g, ' ').trim();
}

export async function createHighlightCrop(
  reader: PdfReader,
  pageNumber: number,
  region: Region,
  canvasFactory: CanvasFactory = browserCanvas,
): Promise<{ bytes: Uint8Array; extractedText: string; width: number; height: number }> {
  RegionSchema.parse(region);
  const page = await reader.getPage(pageNumber),
    viewport = page.getViewport({ scale: HIGHLIGHT_RENDER_SCALE });
  if (viewport.width * viewport.height > 32_000_000)
    throw new Error('This PDF page is too large to capture a highlight.');
  const sourceCanvas = canvasFactory(),
    cropCanvas = canvasFactory();
  await reader.render(pageNumber, sourceCanvas, HIGHLIGHT_RENDER_SCALE);
  const bounds = normalizedToPage(region, viewport.width, viewport.height);
  cropCanvas.width = Math.max(1, Math.ceil(bounds.width));
  cropCanvas.height = Math.max(1, Math.ceil(bounds.height));
  const context = cropCanvas.getContext('2d');
  if (!context) throw new Error('A canvas context is required to preserve the original crop.');
  context.drawImage(
    sourceCanvas,
    bounds.x,
    bounds.y,
    bounds.width,
    bounds.height,
    0,
    0,
    cropCanvas.width,
    cropCanvas.height,
  );
  const blob = await new Promise<Blob>((resolve, reject) =>
    cropCanvas.toBlob(
      (result) =>
        result?.size
          ? resolve(result)
          : reject(new Error('Unable to encode the original highlight crop.')),
      'image/png',
    ),
  );
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let extractedText = '';
  try {
    extractedText = await extractRegionText(reader, pageNumber, region);
  } catch {
    /* Optional text extraction must never invalidate a successfully preserved crop. */
  }
  return { bytes, extractedText, width: cropCanvas.width, height: cropCanvas.height };
}
