import type { Environment } from '../app/Environment';
import type { BundleState } from '../domain';
import { extraction } from '../extraction/service';
import { tutorRuntime } from '../tutor/runtime';
import { resolveBoundary, type Boundary } from './boundary';
import { prepareEvidence, mappingStale } from './prepare';
import { WINDOW, type Reading } from './schema';

export const BATCH = 3;
const windowPause =
  'Current reading page protected. Move to a later reading page, then use Read forward.';
type Target = { range?: [number, number]; title?: string; here?: boolean; advance?: boolean };
type Active = Reading['active'];
export const through = (a: Active) => a.retiredThrough + a.pages.length;
export function orient(a: Active) {
  const { title, start, end, provisional } = a.boundary,
    p = a.pages.find((p) => p.page === a.cursor);
  const first = p?.map.items.find(
    (i) => i.kind === 'definition' || i.kind === 'concept' || i.kind === 'heading',
  );
  return (
    (provisional ? 'Provisional range · ' : '') +
    title +
    ' · PDF ' +
    start +
    '–' +
    end +
    '. Reading page ' +
    a.cursor +
    '. ' +
    (first
      ? 'Start with “' + first.text.slice(0, 200) + '”. '
      : 'Read the original page alongside our discussion. ') +
    (a.pause ??
      (through(a) < end
        ? 'Read forward resumes preparation. '
        : 'Use “Next reading page” or ask about this passage.'))
  );
}

export class ReadingService {
  private controller?: AbortController;
  private listeners = new Set<() => void>();
  private status = '';
  getSnapshot = () => this.status;
  subscribe = (f: () => void) => {
    this.listeners.add(f);
    return () => {
      this.listeners.delete(f);
    };
  };
  private publish(s: string) {
    this.status = s;
    for (const f of this.listeners) f();
  }
  constructor(private env: Environment) {}
  async pause() {
    this.controller?.abort();
    const { data, reader } = this.env.getSnapshot();
    const a = data?.state.reading?.active;
    if (a?.progress === 'reading')
      await this.env.update((s) => {
        if (
          this.env.getSnapshot().reader === reader &&
          s.reading?.active.boundary.id === a.boundary.id
        )
          s.reading.active.pause = 'Paused. Read forward to resume.';
      });
    return 'Reading paused. Earlier checkpoints are available.';
  }
  private async transition(change: (a: Active, r: Reading, s: BundleState) => string) {
    const { data, reader } = this.env.getSnapshot(),
      id = data?.state.reading?.active.boundary.id;
    if (!id) return 'Start with Read forward to choose a section.';
    let message = '';
    await this.env.update((s) => {
      const r = s.reading;
      if (!r || r.active.boundary.id !== id || this.env.getSnapshot().reader !== reader)
        throw Error('This section changed. Check your reading position.');
      message = change(r.active, r, s);
    });
    return message;
  }
  async move(n?: number) {
    return this.transition((a, _r, s) => {
      const next = n ?? a.cursor + 1;
      if (a.progress !== 'reading' || next < a.boundary.start || next > a.boundary.end)
        return 'Outside this reading range. Finish the section or choose another range.';
      s.reader.pageNumber = a.cursor = next;
      if (a.pause === windowPause && next > a.retiredThrough + 1) delete a.pause;
      return orient(a);
    });
  }
  async close(finished: boolean) {
    this.controller?.abort();
    return this.transition((a, r) => {
      if (a.progress !== 'reading')
        return 'This section was already ' + a.progress + '. Use Read forward.';
      a.progress = finished ? 'finished' : 'skipped';
      if (finished) r.lastFinished = a.boundary;
      else r.lastLeft = a.boundary;
      delete a.pause;
      return (
        (finished ? 'Marked finished by you.' : 'Skipped without marking it finished.') +
        ' Use Read forward for the next section.'
      );
    });
  }
  async forward(target: Target = {}) {
    if (this.controller) return this.status || 'Section preparation is already running.';
    const { data, reader } = this.env.getSnapshot();
    if (!data || !reader) throw Error('Open a textbook to read.');
    const s = data.state,
      old = s.reading?.active;
    const controller = (this.controller = new AbortController()),
      signal = controller.signal;
    const stop = () => controller.abort();
    const unsub = [
      tutorRuntime.subscribe(stop),
      extraction.subscribe(stop),
      this.env.subscribe(() => {
        if (this.env.getSnapshot().reader !== reader) stop();
      }),
    ];
    let boundary: Boundary | undefined;
    const read = async (page: number) => {
      signal.throwIfAborted();
      const visual = /\b(?:diagram|figure|equation|graph|illustration|table \d+)\b/i.test(
        await reader.getText(page),
      );
      signal.throwIfAborted();
      return extraction.prepare({
        reader,
        page,
        visual,
        semantic: false,
        primaryVision: tutorRuntime.getCapabilities().vision,
        signal,
      });
    };
    const guard = () => {
      signal.throwIfAborted();
      if (this.env.getSnapshot().reader !== reader || this.controller !== controller)
        throw Error('The reading request changed.');
    };
    const process = async () => {
      this.publish('Resolving section…');
      const named = target.here || target.title || target.range;
      const resume = !named && !target.advance && old?.progress === 'reading';
      const next = !named && !resume ? old?.boundary : undefined;
      const anchor = target.range?.[0] ?? next?.end ?? s.reader.pageNumber;
      boundary = resume
        ? old.boundary
        : await resolveBoundary(
            s,
            reader,
            { anchor, next, range: target.range, title: target.title },
            read,
          );
      guard();
      if (!boundary)
        return 'End of book. Select an earlier reading range or review a saved exercise.';
      const b = boundary;
      const keep =
        !!old && old.boundary.id === b.id && old.progress === 'reading' && !target.advance;
      const current = await this.env.update((state) => {
        guard();
        if (state.reading?.active.boundary.id !== old?.boundary.id)
          throw Error('The reading section changed.');
        if (!keep) {
          const prior = state.reading;
          state.reading = {
            version: 1,
            lastFinished: prior?.lastFinished,
            lastLeft: old?.progress === 'reading' ? old.boundary : prior?.lastLeft,
            active: {
              boundary: b,
              progress: 'reading',
              pages: [],
              cursor:
                !next && !target.title && anchor >= b.start && anchor <= b.end ? anchor : b.start,
              retiredThrough: b.start - 1,
            },
          };
        }
        const a = state.reading!.active;
        if (target.here && anchor >= b.start && anchor <= b.end) a.cursor = anchor;
        delete a.pause;
        state.reader.pageNumber = a.cursor;
      });
      let active = current.state.reading!.active;
      const todo = active.pages
        .filter((p) => p.retryable || mappingStale(p))
        .map((p) => p.page)
        .slice(0, BATCH);
      for (let n = through(active) + 1; n <= b.end && todo.length < BATCH; n++) todo.push(n);
      for (const n of todo) {
        guard();
        // Stop before a paid read, and recheck on commit in case the cursor moved meanwhile.
        if (
          n > through(active) &&
          active.pages.length === WINDOW &&
          active.cursor <= active.retiredThrough + 1
        )
          throw Error(windowPause);
        this.publish('Preparing PDF page ' + n + ' · ' + b.start + '–' + b.end);
        const source = await read(n);
        guard();
        const evidence = await prepareEvidence(
          source,
          s,
          read,
          active.pages.find((p) => p.page === n - 1)?.map,
          signal,
        );
        guard();
        const result = await this.env.update((state) => {
          guard();
          const a = state.reading?.active;
          if (!a || a.boundary.id !== b.id || a.progress !== 'reading')
            throw Error('This section is no longer active.');
          const i = a.pages.findIndex((p) => p.page === n);
          if (i !== -1) a.pages[i] = evidence;
          else {
            if (through(a) + 1 !== n) throw Error('Cannot skip an unprocessed page.');
            if (a.pages.length === WINDOW) {
              if (a.cursor <= a.retiredThrough + 1) throw Error(windowPause);
              a.pages.shift();
              a.retiredThrough++;
            }
            a.pages.push(evidence);
          }
          if (evidence.retryable) a.pause = 'Partial map. Read forward to retry.';
        });
        active = result.state.reading!.active;
        if (evidence.retryable) break;
      }
      return (
        (old?.progress === 'reading' && !keep ? 'Previous section left unfinished. ' : '') +
        orient(active)
      );
    };
    const work = process()
      .catch(async (err) => {
        const message = signal.aborted
          ? 'Preparation paused. Check settings and resume when ready.'
          : (err instanceof Error ? err.message : 'Could not prepare that range.').slice(0, 450);
        const a = this.env.getSnapshot().data?.state.reading?.active;
        if (
          boundary &&
          a?.boundary.id === boundary.id &&
          a.progress === 'reading' &&
          this.env.getSnapshot().reader === reader
        )
          await this.env
            .update((state) => {
              const active = state.reading?.active;
              if (
                this.env.getSnapshot().reader === reader &&
                active?.boundary.id === boundary?.id &&
                active?.progress === 'reading'
              )
                active.pause = message;
            })
            .catch(() => {
              /* A storage failure leaves the prior checkpoint intact. */
            });
        return message;
      })
      .finally(() => {
        for (const off of unsub) off();
        if (this.controller === controller) {
          this.controller = undefined;
          this.publish('');
        }
      });
    // Slow provider work is cancellable; never hold the composer for a long batch.
    return Promise.race([
      work,
      new Promise<string>((resolve) =>
        setTimeout(() => resolve(this.status + ' You can study prepared pages or pause.'), 1200),
      ),
    ]);
  }
}
const services = new WeakMap<Environment, ReadingService>();
export function readingService(env: Environment) {
  let value = services.get(env);
  if (!value) {
    value = new ReadingService(env);
    services.set(env, value);
  }
  return value;
}
