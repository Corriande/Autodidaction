import { useEffect, useRef, useState } from 'react';
import { environment } from '../app/Environment';
import { downloadFile } from '../bundle/download';
import { activate, exportLibrary, rollback, stageImport } from './sources';
import { libraryIndex } from './sourcesIndex';
import { generation } from './sourcesKey';
import { omitWarning, withOmission } from './sourcesPolicy';
import { connected, connectFile, disconnect } from './sourcesSession';
import { readBook } from '../subjects/store';
import { ingestBook } from './chatStore';
import './sources.css';

type Props = { initialFile?: File; requestedBook?: string; onRead?: (id: string) => void };
async function local(route: string, args: object, signal: AbortSignal) {
  const res = await fetch('/api/provider/library/' + route, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
    signal,
  });
  if (!res.ok || res.headers.get('content-type')?.includes('text/html'))
    throw Error(
      'Local library unavailable. Start the loopback server with an authorized folder or use Connect files.',
    );
  return res;
}
function reload() {
  location.reload();
}
export function Sources({ initialFile, requestedBook, onRead }: Props) {
  const [index, setIndex] = useState<Awaited<ReturnType<typeof libraryIndex>>>();
  const [plan, preview] = useState<Awaited<ReturnType<typeof stageImport>>>();
  const [notice, status] = useState('');
  const [error, warn] = useState('');
  const [busy, wait] = useState(false);
  const [root, setRoot] = useState<{
    files: string[];
    generation: string;
    skipped: number;
    limited: boolean;
  }>();
  const [folder, support] = useState(false);
  const current = useRef<AbortController | undefined>(undefined);
  const stop = () => current.current?.abort();
  const run = async (fn: (signal: AbortSignal) => Promise<void>) => {
    stop();
    const control = new AbortController();
    current.current = control;
    wait(true);
    status('');
    warn('');
    try {
      await fn(control.signal);
    } catch (e) {
      if (!control.signal.aborted)
        warn(
          e instanceof Error && e.name !== 'ZodError'
            ? e.message
            : 'Invalid file. Keep the original and choose a supported export.',
        );
    } finally {
      if (control === current.current) wait(false);
    }
  };
  const read = async (file: File, signal: AbortSignal) => {
    preview(undefined);
    if (file.size > 268435456) throw Error('Choose a file under 256 MiB.');
    const pending = await stageImport(new Uint8Array(await file.arrayBuffer()));
    if (!signal.aborted) preview(pending);
  };
  useEffect(() => {
    support('webkitdirectory' in document.createElement('input'));
    void run(async (signal) => {
      const value = await libraryIndex();
      if (signal.aborted) return;
      setIndex(value);
      if (initialFile) await read(initialFile, signal);
    });
    return stop;
  }, [initialFile]);
  const connect = async (files: File[], signal: AbortSignal) => {
    if (!index) return;
    const lines: string[] = [];
    for (const [i, file] of files.entries()) {
      if (signal.aborted) return;
      status('Checking ' + (i + 1) + ' of ' + files.length);
      try {
        await connectFile(
          file,
          index.materials.map((m) => m.version),
          false,
          signal,
          index.subjects,
        );
        lines.push(file.name + ' · Connected');
      } catch (e) {
        lines.push(file.name + ' · ' + (e instanceof Error ? e.message : 'Unavailable'));
      }
    }
    if (!signal.aborted) status(lines.join('\n'));
  };
  const control = (directory = false) => (
    <label>
      {directory ? 'Connect folder' : 'Connect files'}
      <input
        type="file"
        multiple
        {...(directory ? { webkitdirectory: '' } : {})}
        accept=".pdf,.txt"
        disabled={busy}
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = '';
          void run((signal) => connect(files, signal));
        }}
      />
    </label>
  );
  return (
    <section className="wi-sources">
      <h1>Sources</h1>
      <p>
        Learning files keep your work and references. Store originals separately. Connecting a file
        reads it locally for this tab. Your chosen model may receive selected material when you
        request analysis or tutoring.
      </p>
      <div className="wi-import">
        <label>
          Import learning file
          <input
            type="file"
            accept=".library,.autodidaction,.subject"
            disabled={busy}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) void run((signal) => read(f, signal));
            }}
          />
        </label>
        <button
          disabled={busy}
          onClick={() =>
            void run(async (signal) => {
              const bytes = await withOmission(exportLibrary);
              if (!signal.aborted) {
                downloadFile(bytes, 'learning.library');
                status(
                  bytes.length.toLocaleString() +
                    ' bytes · Learning records only. Keep this file private.',
                );
              }
            })
          }
        >
          Export library
        </button>
        {generation.previous !== undefined && (
          <button
            disabled={busy}
            onClick={() => {
              try {
                rollback();
                reload();
              } catch {
                warn('Could not switch. Reopen this page.');
              }
            }}
          >
            Return to previous library
          </button>
        )}
      </div>
      {plan && (
        <div className="wi-candidate">
          <h2>Review import</h2>
          <p>
            {plan.bytes.toLocaleString()} bytes · {plan.books.length} books · {plan.subjects.length}{' '}
            subjects · {plan.books.reduce((n, b) => n + b.state.chat.length, 0)} messages in books
          </p>
          <p>
            Existing library stays separate. Restore excludes originals, prepared pages and
            unfinished generation jobs. Keep the input for recovery. Reconnect to open an original.
          </p>
          {plan.books.map((b) => (
            <p key={b.state.book.id}>
              {b.state.book.title} · page {b.state.reader.pageNumber} · {b.state.notes.length} notes
              · {b.state.reviews.length} reviews{' '}
              {index?.books.some((r) => r.book.id === b.state.book.id) && '· overlapping history'}
            </p>
          ))}
          {plan.subjects.map((s) => (
            <p key={s.subject.id}>
              {s.subject.name} · {s.subject.cards.length} cards · {s.subject.attempts.length}{' '}
              attempts{' '}
              {index?.subjects.some((x) => x.id === s.subject.id) && '· overlapping subject'}
            </p>
          ))}
          {plan.recovery.map((r) => (
            <p key={r.name}>
              {r.name} · {r.bytes.length.toLocaleString()} bytes{' '}
              <button onClick={() => downloadFile(r.bytes, r.name)}>Recover original</button>
            </p>
          ))}
          <button
            disabled={busy}
            onClick={() =>
              void run(async () => {
                let changed = false;
                try {
                  changed = await activate(plan);
                } catch (e) {
                  if (e instanceof Error && e.message === omitWarning && confirm(omitWarning))
                    changed = await activate(plan, true);
                  else throw e;
                }
                if (changed) reload();
                else status('This exact import is already active. No changes made.');
              })
            }
          >
            Open as separate library
          </button>
          <button disabled={busy} onClick={() => preview(undefined)}>
            Cancel import
          </button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      <p role="status">{notice}</p>
      <details>
        <summary>Server folder</summary>
        <p>
          Only the operator starting Desktop can grant a folder on the server machine. Use{' '}
          <code>AUTODIDACTION_LIBRARY_ROOT="/absolute/folder" npm run dev</code> on loopback.
          Restart after changes. Select an individual file after scanning, or use the local file
          chooser below.
        </p>
        <button
          disabled={busy}
          onClick={() =>
            void run(async (signal) => {
              setRoot(undefined);
              const value = await (await local('list', {}, signal)).json();
              if (!signal.aborted) setRoot(value);
            })
          }
        >
          Scan server folder
        </button>
        {root && (
          <>
            <p>
              {root.files.length} files · {root.skipped} skipped{' '}
              {root.limited && '· scan limit reached'}
            </p>
            {root.files.map((path) => (
              <button
                key={path}
                disabled={busy}
                onClick={() =>
                  void run(async (signal) => {
                    const file = await (
                      await local('read', { generation: root.generation, path }, signal)
                    ).blob();
                    await connect([new File([file], path.split('/').at(-1)!)], signal);
                  })
                }
              >
                {path}
              </button>
            ))}
          </>
        )}
      </details>
      <h2>Connect originals</h2>
      <div className="wi-import">
        {control()}
        {folder && control(true)}
        {busy && !plan && (
          <button
            onClick={() => {
              stop();
              status('Cancelled. Existing work is unchanged.');
            }}
          >
            Stop checking
          </button>
        )}
      </div>
      {index && !index.materials.length && (
        <p>No source references yet. Open a PDF or add an article in a subject to start.</p>
      )}
      {index?.materials.map((m) => {
        const b = index.records.find((r) => r.state.book.id === m.bookId);
        const local = !!b?.pdf.length;
        const paired = connected(m.version);
        const original = b?.pdf.length ? b.pdf : paired?.bytes;
        return (
          <article key={m.version}>
            <h3>{m.title}</h3>
            <p>
              {m.kind === 'pdf' ? 'PDF' : 'Article'} · {m.memberships.length} subject links ·{' '}
              {m.version.slice(0, 12)} ·{' '}
              {local
                ? 'Saved on this device'
                : paired
                  ? 'Connected for this tab'
                  : index.subjects.some((s) =>
                        s.sources.some((t) => t.enabled && t.version === m.version && !t.detached),
                      )
                    ? 'Saved in subject'
                    : 'Disconnected'}
            </p>
            {paired && (
              <button
                onClick={() => {
                  disconnect(m.version);
                  status('Disconnected. Close open readers to release their copies.');
                }}
              >
                Disconnect
              </button>
            )}
            {b && (
              <>
                <button
                  disabled={!original || busy}
                  onClick={() =>
                    void run(async () => {
                      await environment.replace({ ...b, pdf: original! });
                      onRead?.(b.state.book.id);
                    })
                  }
                >
                  Open original
                </button>
                {requestedBook === m.bookId && !original && (
                  <p>Connect the matching PDF to resume on page {b.state.reader.pageNumber}.</p>
                )}
                {b.state.chat.length > 0 && (
                  <button
                    onClick={() =>
                      void run(async () => {
                        ingestBook(b);
                        status('The original thread is available in Chats.');
                      })
                    }
                  >
                    Add previous conversation to Chats
                  </button>
                )}
                <details>
                  <summary>Saved study material</summary>
                  <p>
                    Page {b.state.reader.pageNumber} · {b.state.chat.length} messages
                  </p>
                  {b.state.notes.map((n) => (
                    <p key={n.id}>{n.body}</p>
                  ))}
                  {b.state.reviews.map((r) => (
                    <p key={r.id}>
                      {r.topic} · {r.reason}
                    </p>
                  ))}
                  {b.state.practice?.map((a) => (
                    <details key={a.id}>
                      <summary>Exercise {a.number}</summary>
                      <p>{a.question}</p>
                      <p>{a.attempts.length} attempts</p>
                    </details>
                  ))}
                </details>
              </>
            )}
            {m.memberships.map((ref) => {
              const s = index.subjects.find((v) => v.id === ref.subject)!;
              const t = s.sources.find((v) => v.id === ref.source)!;
              return (
                <p key={s.id + t.id}>
                  {s.name} · {t.title}{' '}
                  {!t.detached && (
                    <button
                      onClick={() =>
                        void run(async () => {
                          const bytes =
                            t.kind === 'pdf'
                              ? (await readBook(s, t.id)).pdf
                              : new TextEncoder().encode(t.text);
                          downloadFile(bytes, t.id + (t.kind === 'pdf' ? '.pdf' : '.txt'));
                        })
                      }
                    >
                      Save original separately
                    </button>
                  )}
                </p>
              );
            })}
          </article>
        );
      })}
    </section>
  );
}
