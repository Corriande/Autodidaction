import { resolveBook } from '../workspace/sourcesSession';
import { z } from 'zod';
import { createEmptyState, type BundleData, type BundleState } from '../domain';
import { fromEmbeddedOutline } from '../source/sourceMap';
import { PdfReader } from '../reader/PdfReader';
import { WorkingRepository } from '../persistence/WorkingRepository';
export interface EnvironmentSnapshot {
  data?: BundleData;
  reader?: PdfReader;
  loading: boolean;
  error: string;
}
export class Environment {
  private snapshot: EnvironmentSnapshot = { loading: true, error: '' };
  private listeners = new Set<() => void>();
  private queue: Promise<unknown> = Promise.resolve();
  private hydration?: Promise<void>;
  constructor(readonly repository = new WorkingRepository()) {}
  getSnapshot = () => this.snapshot;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  private publish(patch: Partial<EnvironmentSnapshot>) {
    this.snapshot = { ...this.snapshot, ...patch };
    for (const listener of this.listeners) listener();
  }
  error = (error: unknown) =>
    this.publish({
      error:
        error instanceof z.ZodError
          ? `Invalid learning data: ${error.issues[0]?.message ?? 'validation failed'}`
          : (error instanceof Error ? error.message : String(error)).slice(0, 600),
    });
  clearError = () => this.publish({ error: '' });
  private exclusive<T>(operation: () => Promise<T>): Promise<T> {
    const run = this.queue.then(operation);
    this.queue = run.catch(() => {});
    return run;
  }
  hydrate() {
    return (this.hydration ??= this.exclusive(async () => {
      try {
        const stored = await this.repository.load();
        const data = stored && resolveBook(stored);
        if (data && !data.pdf.length) this.publish({ data });
        else if (data) {
          const reader = await PdfReader.open(data.pdf, data.state.book.fileName);
          this.publish({ data, reader });
        }
      } catch (e) {
        this.error(e);
      } finally {
        this.publish({ loading: false });
      }
    }));
  }
  async open(bytes: Uint8Array, fileName: string) {
    return this.exclusive(async () => {
      this.publish({ loading: true, error: '' });
      let opened: PdfReader | undefined;
      try {
        const reader = await PdfReader.open(bytes, fileName);
        opened = reader;
        const existing = await this.repository.load(reader.book.id);
        const data = existing ?? {
          state: createEmptyState(reader.book),
          pdf: reader.bytes,
          assets: {},
        };
        if (existing?.detached) {
          if (
            existing.state.book.sha256 !== reader.book.sha256 ||
            existing.state.book.pageCount !== reader.book.pageCount ||
            existing.state.book.byteSize !== reader.book.byteSize
          )
            throw Error('The saved locator cannot be used with this original.');
          data.pdf = reader.bytes;
        }
        if (!existing) {
          const map = await fromEmbeddedOutline(reader);
          if (map) data.state.sourceMap = map;
        }
        data.state.reader.lastOpenedAt = new Date().toISOString();
        await this.repository.save(data);
        const previous = this.snapshot.reader;
        this.publish({ data, reader });
        await previous?.destroy();
        opened = undefined;
      } catch (e) {
        await opened?.destroy();
        throw e;
      } finally {
        this.publish({ loading: false });
      }
    });
  }
  async update(change: (state: BundleState, data: BundleData) => void) {
    return this.exclusive(async () => {
      if (!this.snapshot.data) throw new Error('Open a textbook first.');
      const data = structuredClone(this.snapshot.data);
      change(data.state, data);
      data.state.book.updatedAt = new Date().toISOString();
      await this.repository.save(data);
      this.publish({ data });
      return data;
    });
  }
  /** Export observes every submitted working-state write before taking an immutable snapshot. */
  snapshotForExport(): Promise<BundleData> {
    return this.exclusive(async () => {
      if (!this.snapshot.data) throw new Error('Open a textbook before saving learning state.');
      return structuredClone(this.snapshot.data);
    });
  }
  async clear() {
    return this.exclusive(async () => {
      await this.repository.clearAllWorkingState();
      const previous = this.snapshot.reader;
      this.publish({
        data: undefined,
        reader: undefined,
        error: '',
        loading: false,
      });
      await previous?.destroy();
    });
  }
  async replace(data: BundleData, acceptReplacement?: (existing: BundleData) => Promise<boolean>) {
    return this.exclusive(async () => {
      if (acceptReplacement) {
        const previous = await this.repository.load(data.state.book.id);
        if (previous && !(await acceptReplacement(previous))) return;
      }
      const reader = data.pdf.length
        ? await PdfReader.open(data.pdf, data.state.book.fileName)
        : undefined;
      try {
        await this.repository.save(data);
      } catch (e) {
        await reader?.destroy();
        throw e;
      }
      const previous = this.snapshot.reader;
      this.publish({ data, reader, error: '', loading: false });
      await previous?.destroy();
    });
  }
}
export const environment = new Environment();
