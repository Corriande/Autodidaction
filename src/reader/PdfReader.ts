import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { PDFDocumentLoadingTask, PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { BookMetadataSchema, type BookMetadata, type PageContext } from '../domain';
import { bookIdFromHash, sha256 } from './hash';

// Vite emits a same-origin worker asset. Node uses PDF.js's native worker fallback.
if (typeof window !== 'undefined') GlobalWorkerOptions.workerSrc = workerUrl;

export class PdfReader {
  private textCache = new Map<number, string>();
  private destroyed = false;

  private constructor(
    readonly book: BookMetadata,
    readonly doc: PDFDocumentProxy,
    readonly bytes: Uint8Array,
    private readonly task: PDFDocumentLoadingTask,
  ) {}

  static async open(bytes: Uint8Array, fileName: string): Promise<PdfReader> {
    if (!bytes.byteLength) throw new Error('The selected PDF is empty.');
    const original = new Uint8Array(bytes);
    const hash = await sha256(original);
    // PDF.js transfers this copy to its worker; retain exact source bytes separately.
    const task = getDocument({ data: new Uint8Array(original), useSystemFonts: true });
    try {
      const doc = await task.promise;
      const { info } = await doc.getMetadata();
      const metadata = info as { Title?: unknown; Author?: unknown };
      const at = new Date().toISOString();
      const book = BookMetadataSchema.parse({
        id: bookIdFromHash(hash),
        fileName,
        title:
          typeof metadata.Title === 'string' && metadata.Title.trim() ? metadata.Title : fileName,
        author: typeof metadata.Author === 'string' ? metadata.Author : undefined,
        byteSize: original.byteLength,
        sha256: hash,
        pageCount: doc.numPages,
        createdAt: at,
        updatedAt: at,
      });
      return new PdfReader(book, doc, original, task);
    } catch (error) {
      await task.destroy();
      throw new Error(
        `Unable to open this PDF: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  getPage(pageNumber: number): Promise<PDFPageProxy> {
    if (this.destroyed) throw new Error('This PDF has been closed.');
    if (!Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > this.book.pageCount) {
      throw new Error(`Page must be between 1 and ${this.book.pageCount}.`);
    }
    // PDF.js's public getPage API is 1-based, just like application pages.
    return this.doc.getPage(pageNumber);
  }

  async getText(pageNumber: number): Promise<string> {
    const cached = this.textCache.get(pageNumber);
    if (cached !== undefined && !this.destroyed) return cached;
    const page = await this.getPage(pageNumber);
    const content = await page.getTextContent();
    const text = content.items
      .map((item) => ('str' in item ? `${item.str}${item.hasEOL ? '\n' : ' '}` : ''))
      .join('')
      .replace(/[ \t]+/g, ' ')
      .trim();
    this.textCache.set(pageNumber, text);
    return text;
  }

  async render(pageNumber: number, canvas: HTMLCanvasElement, scale = 1) {
    if (!Number.isFinite(scale) || scale <= 0 || scale > 8)
      throw new Error('Invalid render scale.');
    const page = await this.getPage(pageNumber);
    const viewport = page.getViewport({ scale });
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    await page.render({ canvas, viewport }).promise;
    return viewport;
  }

  async image(pageNumber: number, scale = 1.5): Promise<string> {
    const canvas = document.createElement('canvas');
    await this.render(pageNumber, canvas, scale);
    return canvas.toDataURL('image/png');
  }

  async imageBlob(pageNumber: number, scale = 1.5): Promise<Blob> {
    const canvas = document.createElement('canvas');
    await this.render(pageNumber, canvas, scale);
    return new Promise((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('Unable to encode the page image.'))),
        'image/png',
      ),
    );
  }

  async pageContext(
    pageNumber: number,
    options: { image?: boolean; selectedText?: string } = {},
  ): Promise<PageContext> {
    return {
      pageNumber,
      text: await this.getText(pageNumber),
      ...(options.image ? { image: await this.image(pageNumber) } : {}),
      ...(options.selectedText ? { selectedText: options.selectedText } : {}),
    };
  }

  async destroy(): Promise<void> {
    if (this.destroyed) return;
    this.destroyed = true;
    this.textCache.clear();
    await this.task.destroy();
  }
}
