import { measuredFetch, destination } from '../workspace/meter';
import { RegionSchema, type Region, type SelectedHighlight } from '../domain';
import type { PdfReader } from '../reader/PdfReader';

export interface ExtractionConfig {
  role: 'ocr' | 'vision';
  baseUrl: string;
  model: string;
  apiKey?: string;
}
interface Settings {
  version: number;
  role: 'primary' | ExtractionConfig['role'];
  model?: string;
  baseUrl?: string;
  verified?: boolean;
}
export interface ExtractionRequest {
  reader: PdfReader;
  page: number;
  highlight?: SelectedHighlight;
  visual: boolean;
  semantic: boolean;
  primaryVision: boolean;
  signal?: AbortSignal;
}
export interface ExtractionResult {
  bookId: string;
  page: number;
  region?: Region;
  assetId?: string;
  version: number;
  method: 'embedded' | 'primary' | 'vision' | 'ocr';
  fidelity: 'PDF text' | 'original crop' | 'PDF 1.5x';
  at: string;
  status: 'ready' | 'partial';
  model?: string;
  warning?: string;
  text: string;
  image?: string;
}

async function request<T>(
  action: string,
  data: unknown,
  signal?: AbortSignal,
  settings?: Settings | ExtractionConfig,
): Promise<T> {
  const timeout = AbortSignal.timeout(125_000);
  const response = await measuredFetch(
    settings && settings.role !== 'primary'
      ? {
          route: settings.role,
          location: destination(settings.baseUrl),
          surface: 'sources',
          feature: action === 'test' ? 'Extraction test' : settings.role,
          modality: 'image',
          model: settings.model,
        }
      : undefined,
    '/api/provider/extraction/' + action,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      redirect: 'error',
      body: JSON.stringify(data),
    },
  ).catch(() => {
    signal?.throwIfAborted();
    throw new Error(
      timeout.aborted
        ? 'Extraction timed out. Retry or select a smaller region.'
        : 'Cannot reach the local extraction service.',
    );
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result)
    throw new Error(result?.error || 'Invalid extraction service response.');
  return result;
}

function adequate(text: string) {
  const visible = text.replace(/\s/g, '');
  // A text layer consisting of a page number or replacement glyphs is not evidence.
  return (
    visible.length >= 8 &&
    /\p{L}/u.test(visible) &&
    !visible.includes('\uFFFD') &&
    !visible.includes('\0')
  );
}

interface Job {
  controller: AbortController;
  result: Promise<ExtractionResult>;
  subscribers: number;
}

/** Derived text lives only in RAM, outside the learner's archive. */
export class ExtractionService {
  private settings: Settings = { role: 'primary', version: 0 };
  private handle?: string;
  private listeners = new Set<() => void>();
  private cache = new Map<string, ExtractionResult>();
  private jobs = new Map<string, Job>();
  private generation = new AbortController();
  getSnapshot = () => this.settings;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  async test(config: ExtractionConfig, signal?: AbortSignal) {
    return request<{ verified: boolean }>('test', config, signal, config);
  }
  async configure(config?: ExtractionConfig, verified = false) {
    const next = config ? await request<{ handle: string }>('use', config) : undefined;
    const old = this.handle;
    this.handle = next?.handle;
    this.settings = config
      ? {
          version: this.settings.version,
          role: config.role,
          model: config.model,
          baseUrl: config.baseUrl,
          verified,
        }
      : { version: this.settings.version, role: 'primary' };
    this.clearCache();
    if (old)
      void request('release', { handle: old }).catch(() => {
        /* server also expires unused sessions */
      });
  }
  clearCache() {
    this.generation.abort(
      new DOMException('Extraction settings changed. Retry the request.', 'AbortError'),
    );
    this.generation = new AbortController();
    this.cache.clear();
    this.jobs.clear();
    this.settings = { ...this.settings, version: this.settings.version + 1 };
    this.listeners.forEach((listener) => listener());
  }

  async preparePages(options: Omit<ExtractionRequest, 'highlight' | 'page'>, pages: number[]) {
    if (!pages.length || pages.length > 8)
      throw new Error('Select between one and eight pages per batch.');
    const results: ExtractionResult[] = [];
    const version = this.settings.version;
    for (const page of pages) {
      if (version !== this.settings.version)
        throw new Error('Extraction settings changed. Retry the batch.');
      results.push(await this.prepare({ ...options, page }));
    }
    return results;
  }

  async prepare(input: ExtractionRequest): Promise<ExtractionResult> {
    const { reader, page, highlight, primaryVision, visual, semantic } = input;
    const { role, model, version } = this.settings;
    const signal = input.signal
      ? AbortSignal.any([this.generation.signal, input.signal])
      : this.generation.signal;
    signal.throwIfAborted();
    const bookId = reader.book.id;
    if (!Number.isInteger(page) || page < 1 || page > reader.book.pageCount)
      throw new Error('Page outside the textbook.');
    const crop = highlight?.highlight;
    if (crop && (crop.bookId !== bookId || crop.pageNumber !== page))
      throw new Error('The selected crop does not belong to this page.');
    const region = crop ? RegionSchema.parse(crop.region) : undefined;
    const source = { bookId, page, version, ...(crop ? { region, assetId: crop.assetId } : {}) };
    const embedded = (await reader.getText(page)).slice(0, 18000);
    signal.throwIfAborted();
    const enough = adequate(embedded);
    const base: ExtractionResult = {
      ...source,
      at: new Date().toISOString(),
      method: 'embedded',
      text: embedded,
      status: 'ready',
      fidelity: 'PDF text',
    };
    if (!visual && !semantic && !crop && enough) return base;
    if (role === 'primary' && !primaryVision) {
      if (!enough || semantic)
        throw new Error(
          'This text-only tutor cannot inspect the image. Choose OCR or vision in Models, or provide a transcription.',
        );
      return base;
    }
    const fidelity = crop ? 'original crop' : 'PDF 1.5x';
    const key = JSON.stringify([
      'source-v1',
      reader.book.sha256,
      source,
      fidelity,
      role,
      model,
      semantic,
    ]);
    const hit = this.cache.get(key);
    if (hit) {
      this.cache.delete(key);
      this.cache.set(key, hit);
      return structuredClone(hit);
    }
    let job = this.jobs.get(key);
    if (!job || job.controller.signal.aborted) {
      if (this.jobs.size >= 2)
        throw new Error('Two images are already being processed. Retry when one finishes.');
      const controller = new AbortController();
      const work = AbortSignal.any([controller.signal, this.generation.signal]);
      const handle = this.handle;
      const read = async (): Promise<ExtractionResult> => {
        if (!crop) {
          const dimensions = (await reader.getPage(page)).getViewport({ scale: 1.5 });
          if (
            dimensions.width * dimensions.height > 16_000_000 ||
            Math.max(dimensions.width, dimensions.height) > 8192
          )
            throw new Error('This page is too large for visual reading. Select a smaller crop.');
        }
        work.throwIfAborted();
        const image = highlight ? highlight.image : await reader.image(page);
        if (!image) throw new Error('The original crop is missing. Select the source again.');
        work.throwIfAborted();
        if (image.length > 12_000_000)
          throw new Error('The source image is too large. Select a smaller crop.');
        if (role === 'primary') return { ...base, method: 'primary', image, fidelity };
        const { text } = await request<{ text: string }>(
          'extract',
          { handle, image },
          work,
          this.settings,
        );
        work.throwIfAborted();
        if (typeof text !== 'string' || !text.trim() || text.length > 18000)
          throw new Error('Unusable extraction. Retry or select a smaller crop.');
        const warning =
          role === 'ocr'
            ? 'OCR transcribes text only and cannot interpret diagrams. Check notation against the PDF.'
            : 'AI visual analysis may be inaccurate. Check against the PDF.';
        const label = role === 'ocr' ? 'OCR transcription' : 'Vision interpretation';
        const derived =
          '[' +
          label +
          ' of ' +
          (crop ? 'original crop' : 'page') +
          ' ' +
          page +
          ' by ' +
          model +
          '. ' +
          warning +
          ']\n' +
          text;
        const result: ExtractionResult = {
          ...base,
          at: new Date().toISOString(),
          method: role,
          fidelity,
          model,
          warning,
          status: role === 'ocr' && semantic ? 'partial' : 'ready',
          text: (derived + (enough ? '\n[Embedded page text]\n' + embedded : '')).slice(0, 18000),
        };
        this.cache.set(key, result);
        if (this.cache.size > 32) this.cache.delete(this.cache.keys().next().value!);
        return result;
      };
      const result = read().finally(() => {
        if (this.jobs.get(key)?.controller === controller) this.jobs.delete(key);
      });
      job = { controller, result, subscribers: 0 };
      this.jobs.set(key, job);
    }
    // One cancelled consumer must not cancel another consumer's identical request.
    job.subscribers++;
    const active = job;
    return new Promise<ExtractionResult>((resolve, reject) => {
      const cancelled = () => reject(signal.reason);
      signal.addEventListener('abort', cancelled, { once: true });
      active.result
        .then((value) => resolve(structuredClone(value)), reject)
        .finally(() => signal.removeEventListener('abort', cancelled));
    }).finally(() => {
      if (--active.subscribers === 0) active.controller.abort();
    });
  }
}

export const extraction = new ExtractionService();
