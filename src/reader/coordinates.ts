import { ReaderStateSchema, RegionSchema, type ReaderState, type Region } from '../domain';

export interface Point {
  x: number;
  y: number;
}
export interface Bounds {
  left: number;
  top: number;
  width: number;
  height: number;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
function dimensions(width: number, height: number): void {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new Error('Page dimensions must be finite and positive');
  }
}

export function screenToNormalized(point: Point, bounds: Bounds): Point {
  dimensions(bounds.width, bounds.height);
  if (![point.x, point.y, bounds.left, bounds.top].every(Number.isFinite)) {
    throw new Error('Coordinates must be finite');
  }
  return {
    x: clamp((point.x - bounds.left) / bounds.width, 0, 1),
    y: clamp((point.y - bounds.top) / bounds.height, 0, 1),
  };
}

export function normalizedToPage(region: Region, width: number, height: number): Region {
  dimensions(width, height);
  RegionSchema.parse(region);
  return {
    x: region.x * width,
    y: region.y * height,
    width: region.width * width,
    height: region.height * height,
  };
}

export function pageToNormalized(region: Region, width: number, height: number): Region {
  dimensions(width, height);
  return RegionSchema.parse({
    x: region.x / width,
    y: region.y / height,
    width: region.width / width,
    height: region.height / height,
  });
}

export function rectangleFromDrag(start: Point, end: Point, bounds: Bounds): Region | null {
  // Reject a gesture starting outside this page; clip a valid gesture's endpoint.
  if (
    start.x < bounds.left ||
    start.x > bounds.left + bounds.width ||
    start.y < bounds.top ||
    start.y > bounds.top + bounds.height
  )
    return null;
  const a = screenToNormalized(start, bounds);
  const b = screenToNormalized(end, bounds);
  const candidate = {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    width: Math.abs(a.x - b.x),
    height: Math.abs(a.y - b.y),
  };
  const validated = RegionSchema.safeParse(candidate);
  return validated.success ? validated.data : null;
}

export function clampPage(page: number, pageCount: number): number {
  if (!Number.isInteger(pageCount) || pageCount < 1 || !Number.isFinite(page)) {
    throw new Error('Invalid page navigation');
  }
  return clamp(Math.trunc(page), 1, pageCount);
}

export function navigateReader(state: ReaderState, page: number, pageCount: number): ReaderState {
  return { ...state, pageNumber: clampPage(page, pageCount) };
}

export function setReaderZoom(state: ReaderState, zoom: number): ReaderState {
  if (!Number.isFinite(zoom)) throw new Error('Invalid zoom');
  return ReaderStateSchema.parse({ ...state, zoom: clamp(zoom, 0.25, 4) });
}
