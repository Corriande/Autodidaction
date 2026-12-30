import { useEffect, useState, useSyncExternalStore } from 'react';
import { type Subject, current, readable } from '../subjects/model';
import { attach, updateNote } from '../subjects/concepts';
import { inspectLibrary, exportLibrary } from './sources';
import { downloadFile } from '../bundle/download';
import { withOmission } from './sourcesPolicy';
import { useFacts, editFacts, amend, scratch, effectiveProfile } from './library';
import { useChats, startThread } from './chatStore';
import { go, study, Task } from './Task';
import { suggestLink, discovery, selectedExample } from './learning';
import { stats } from './actions';
import { tutorRuntime } from '../tutor/runtime';
import { providerLabels } from '../tutor/providers';
import { continuityCandidates } from './chatContext';
import { summaryReceipt, refreshConversation } from './continuity';
import {
  execute,
  confirmed,
  ledger,
  cancel,
  running,
  wording,
  type Mode,
  type Result,
} from './refresh';
import { newId, nowISO } from '../domain';
import { traceEvent } from './meter';
type All = { all: Subject[] };
export function Measure({ full = false }: { full?: boolean }) {
  const [state, set] = useState<Awaited<ReturnType<typeof inspectLibrary>>>(),
    [error, report] = useState('');
  const chats = useChats();
  useEffect(() => {
    let stop = false;
    inspectLibrary()
      .then((x) => {
        if (!stop) set(x);
      })
      .catch(() => report('Size unavailable. Review source access before exporting.'));
    return () => {
      stop = true;
    };
  }, []);
  if (!state) return <p>{error || 'Measuring local records…'}</p>;
  return (
    <>
      <p>
        Saved on this device · {state.bytes.toLocaleString()} bytes portable ·{' '}
        {chats.threads.length} chats
        <br />
        {state.books.length} books · {state.subjects.length} subjects
      </p>
      {full && (
        <p>
          Imported file {state.importedBytes ?? 'unknown'} bytes · Connected originals{' '}
          {state.connectedBytes} bytes · Book attachments {state.attachmentBytes} bytes. These
          measurements overlap. {state.availableVersions.length} distinct originals available at
          measurement.
        </p>
      )}
      {full &&
        state.books.map((b) => (
          <details key={b.book.id}>
            <summary>
              {b.book.title} ·{' '}
              {state.availableVersions.includes(b.book.sha256) ? 'Available' : 'Reconnect original'}
            </summary>
            <p>
              {b.notes.length} notes · {b.highlights.length} highlights · {b.reviews.length} reviews
            </p>
            <a href={'#sources/' + b.book.id}>Inspect source</a>
          </details>
        ))}
    </>
  );
}

function Suggestion({ s, r }: { s: Subject; r: Result }) {
  const w = useFacts(),
    id = 'reflection:' + s.id + ':' + r.origins.join('.');
  const [text, edit] = useState(wording[r.focus]);
  const history = s.notes.find((n) => n.origin === id);
  const inputs = r.origins.map((k) => s.attempts.find((a) => a.id === k)!);
  if (!inputs.length || history || w.dismissed.includes(id) || r.focus === 'none') return null;
  return (
    <div className="wi-item">
      <h3>Possible next step · awaiting review</h3>
      <p>
        This is a suggestion based on {inputs.length} recorded{' '}
        {inputs.length === 1 ? 'attempt' : 'attempts'}. It doesn’t establish mastery or change your
        schedule.
      </p>
      {inputs.map((x) => (
        <p key={x.id}>
          {x.skill} · {x.cardResult?.side} · {x.assisted ? 'Assisted' : 'No recorded help'} ·{' '}
          {new Date(x.at).toLocaleString()}
        </p>
      ))}
      <label>
        Proposed interpretation
        <textarea value={text} onChange={(e) => edit(e.target.value)} maxLength={1000} />
      </label>
      <div className="wi-row">
        <Task
          disabled={!text.trim()}
          run={async () => {
            const last = inputs[inputs.length - 1];
            await amend(s, (d) => {
              if (!confirmed(d, 'Standard') || d.notes.some((n) => n.origin === id))
                throw Error('This evidence changed. Preview again.');
              d.notes.push({
                id: newId(),
                kind: 'interpretation',
                text: text.trim(),
                origin: id,
                createdAt: nowISO(),
                enabled: true,
                concept: last.concept,
                attempt: last.id,
                evidenceIds: r.origins,
                anchor: last.anchor,
                corrections: [],
                basis: d.notes
                  .filter((n) => n.kind !== 'interpretation' && readable(d, n))
                  .slice(-6)
                  .map((n) => ({ note: n.id, revision: n.corrections.length })),
              });
            });
            traceEvent({ action: 'write', surface: 'refresh' });
          }}
        >
          Approve interpretation
        </Task>
        <button
          onClick={() => {
            editFacts((d) => d.dismissed.push(id));
            traceEvent({ action: 'refusal', surface: 'refresh', reason: 'consent' });
          }}
        >
          Reject
        </button>
        <a href={'#' + study(s.id, 'Evidence')}>Inspect attempts</a>
      </div>
    </div>
  );
}
function ConversationPreview({ all }: All) {
  const book = useChats(),
    [id, choose] = useState(''),
    [cross, combine] = useState(false),
    [, update] = useState(0);
  const options = book.threads.filter(
    (t) =>
      t.eligible &&
      (!t.archived || t.includeArchived) &&
      t.memory !== 'independent' &&
      t.memory !== 'fresh' &&
      (!t.subject || all.some((s) => s.id === t.subject)),
  );
  const t = options.find((x) => x.id === id);
  const rows = t ? continuityCandidates(book, t, cross) : [];
  const summary = t && summaryReceipt(book, t, cross);
  if (!options.length) return null;
  return (
    <details className="wi-sheet">
      <summary>Refresh a chat separately</summary>
      <p>
        Optional, one request for up to six eligible learner messages. Selected excerpts expire when
        the conversation changes. No automatic use in a reply.
      </p>
      <label>
        Conversation to refresh
        <select
          value={t?.id || ''}
          onChange={(e) => {
            choose(e.target.value);
            combine(false);
          }}
        >
          <option value="">Choose a chat</option>
          {options.map((x) => (
            <option key={x.id} value={x.id}>
              {x.title}
            </option>
          ))}
        </select>
      </label>
      {t && (
        <>
          {t.memory === 'shared' && t.subject && (
            <label>
              <input type="checkbox" checked={cross} onChange={(e) => combine(e.target.checked)} />{' '}
              Select from linked chats instead
            </label>
          )}
          <p>
            {t.includeArchived ? 'Eligible archives allowed' : 'Archives excluded'} · {rows.length}{' '}
            eligible · Up to {rows.length && !summary ? 1 : 0} requests
          </p>
          <details>
            <summary>Messages in scope</summary>
            {rows.map((x) => (
              <p key={x.id}>{x.text}</p>
            ))}
          </details>
          {summary ? (
            <>
              <p role="status">Up to date · {summary.length} selected in this tab</p>
              <a href={'#chats/' + id}>Review in conversation</a>
            </>
          ) : (
            <Task
              key={id + cross}
              disabled={!rows.length}
              run={async (signal) => {
                await refreshConversation(book, t, cross, signal);
                update((n) => n + 1);
              }}
            >
              Refresh selected chat
            </Task>
          )}
        </>
      )}
    </details>
  );
}
export function Refresh({ all }: All) {
  const session = useSyncExternalStore(tutorRuntime.subscribe, tutorRuntime.getSession);
  const [l, show] = useState(ledger);
  const [mode, setMode] = useState<Mode>(l.last?.mode ?? 'Quick'),
    [picked, select] = useState(l.last?.scope ?? all.slice(0, 1).map((s) => s.id));
  const scopes = all.filter((s) => picked.includes(s.id)),
    [busy, wait] = useState(running);
  useEffect(() => {
    function update() {
      show(ledger());
      wait(running());
    }
    window.addEventListener('wi:refresh', update);
    return () => window.removeEventListener('wi:refresh', update);
  }, []);
  const pending = scopes.filter((s) => !confirmed(s, mode, l));
  return (
    <div className="wi-page wi-short">
      <h1>Intelligence Refresh</h1>
      <p>
        Route · {providerLabels[session?.id ?? 'mock']} {session?.model}
      </p>
      <p>
        Preview changes locally. Quick checks counts and tools. Standard also looks for practice
        patterns and possible conflicts. Select up to eight subjects. No chats, archived
        conversations or original files are sent.
      </p>
      <section className="wi-sheet">
        <div className="wi-row">
          {(['Quick', 'Standard'] as const).map((m) => (
            <button key={m} disabled={busy} aria-pressed={mode === m} onClick={() => setMode(m)}>
              {m}
            </button>
          ))}
        </div>
        {!all.length && (
          <p>
            <a href="#subjects">Add a subject</a> to see changes.
          </p>
        )}
        {all.map((s) => (
          <label key={s.id}>
            <input
              type="checkbox"
              disabled={busy}
              checked={picked.includes(s.id)}
              onChange={(e) =>
                select(e.target.checked ? [...picked, s.id] : picked.filter((k) => k !== s.id))
              }
            />{' '}
            {s.name} · {s.attempts.length} total attempts ·{' '}
            {confirmed(s, mode, l) ? 'Up to date' : 'Pending'}
          </label>
        ))}
        <p>
          {pending.length} changed · Up to {pending.length} requests with a connected tutor. The
          offline mock works locally. Each selected scope can include totals, up to three current
          goal titles (160 characters each), tool names and the last 24 event IDs, dates, modes and
          assistance
          {mode === 'Standard'
            ? ' plus up to six current statements or examples (350 characters each)'
            : ''}
          .
        </p>
        <div className="wi-row">
          <Task
            primary
            disabled={busy || !pending.length || scopes.length > 8}
            run={() => execute(scopes, mode)}
          >
            {l.last?.mode === mode && pending.length ? 'Resume changed work' : 'Run ' + mode}
          </Task>
          {busy ? (
            <button onClick={cancel}>Cancel remaining work</button>
          ) : (
            <button onClick={() => go('home')}>Close preview</button>
          )}
        </div>
      </section>
      <ConversationPreview all={all} />
      <p role="status">
        {busy ? 'Running… ' : ''}
        {l.last
          ? 'Last attempt · ' + l.last.mode + ' · ' + new Date(l.last.at).toLocaleString()
          : ''}
      </p>
      {l.success && (
        <p>
          Last complete pass · {l.success.mode} · {l.success.scope.length} subjects ·{' '}
          {new Date(l.success.at).toLocaleString()}
        </p>
      )}
      {scopes.map((s) => {
        const r = confirmed(s, mode, l),
          t = l.tasks[mode + s.id];
        return (
          <section key={s.id + s.rev} className="wi-sheet">
            <h2>{s.name}</h2>
            {r ? (
              <>
                <p>
                  Checked · {r.count} recorded attempts. Suggested tools ·{' '}
                  {r.actions.join(', ') || 'none'}
                </p>
                {r.correction && (
                  <p>
                    Current correction takes precedence ·{' '}
                    {current(s.notes.find((n) => n.id === r.correction)!)}
                  </p>
                )}
                <Suggestion s={s} r={r} />
              </>
            ) : (
              <p>
                {!t
                  ? 'Ready to check'
                  : t.status === 'succeeded'
                    ? 'Previous result expired'
                    : !busy && ['running', 'pending'].includes(t.status)
                      ? 'Interrupted'
                      : t.status}{' '}
                ·{' '}
                {busy
                  ? 'Work in progress'
                  : 'Review your selections and run to check missing work.'}
              </p>
            )}
          </section>
        );
      })}
      <Insights all={all} />
    </div>
  );
}

function Discovery({ all }: All) {
  const [a, left] = useState(''),
    [b, right] = useState(''),
    [question, set] = useState('');
  const eligible = all.filter(selectedExample);
  const first = eligible.find((x) => x.id === a),
    second = eligible.find((x) => x.id === b);
  if (eligible.length < 2) return null;
  return (
    <section className="wi-sheet">
      <h2>Compare two examples</h2>
      <p>
        Choose the first eligible saved sentence in each subject. The selected tutor receives just
        these excerpts when you request a comparison.
      </p>
      {[first, second].map((s, i) => (
        <label key={i}>
          Example {i + 1}
          <select
            value={s?.id || ''}
            onChange={(e) => {
              set('');
              (i === 0 ? left : right)(e.target.value);
            }}
          >
            <option value="">Choose subject</option>
            {eligible.map((x) => (
              <option value={x.id} key={x.id}>
                {x.name}
              </option>
            ))}
          </select>
          {s && current(selectedExample(s)!).slice(0, 400)}
        </label>
      ))}
      {first && second && first !== second && (
        <Task
          key={a + b}
          run={async (signal) =>
            set((await discovery(first, second, signal)) || 'No supported comparison.')
          }
        >
          Request comparison
        </Task>
      )}
      {question && <p>{question}</p>}
      {question.includes('?') && (
        <button
          onClick={() =>
            go('chats/' + startThread({ draft: question, pasted: true, memory: 'fresh' }))
          }
        >
          Open unsent question
        </button>
      )}
    </section>
  );
}
export function Insights({ all }: All) {
  const w = useFacts();
  const [pick, select] = useState(() => scratch('pinnedInsight'));
  const [paused, pause] = useState(() => scratch('paused') === 'yes'),
    [focused, focus] = useState(false);
  const rows = all.flatMap((s) => {
    const result = confirmed(s, 'Standard') ?? confirmed(s, 'Quick');
    const key = 'count:' + s.id + ':' + s.rev;
    if (w.dismissed.includes(key)) return [];
    return [
      {
        s,
        key,
        label:
          s.name +
          ' · ' +
          (result ? result.count + ' recorded attempts' : s.lexicon.length + ' vocabulary entries'),
      },
    ];
  });
  const index = Math.max(
      0,
      rows.findIndex((x) => x.key === pick),
    ),
    row = rows[index];
  function shift(n: number) {
    if (rows.length) select(rows[(index + n + rows.length) % rows.length].key);
  }
  useEffect(() => {
    if (
      paused ||
      focused ||
      rows.length < 2 ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;
    const id = setTimeout(() => shift(1), 12000);
    return () => clearTimeout(id);
  });
  return (
    <>
      <section
        className="wi-sheet"
        onFocus={() => focus(true)}
        onBlur={(e) => focus(e.currentTarget.contains(e.relatedTarget))}
      >
        <h2>Study insights</h2>
        {row ? (
          <>
            <p>{row.label}</p>
            <div className="wi-row">
              <button onClick={() => shift(-1)}>Previous</button>
              <button onClick={() => shift(1)}>Next</button>
              <button
                onClick={() => {
                  scratch('paused', paused ? 'no' : 'yes');
                  pause(!paused);
                }}
              >
                {paused ? 'Resume rotation' : 'Pause'}
              </button>
              <button
                onClick={() => {
                  scratch('pinnedInsight', row.key);
                  scratch('paused', 'yes');
                  pause(true);
                }}
              >
                Pin insight
              </button>
              <button onClick={() => editFacts((d) => d.dismissed.push(row.key))}>Dismiss</button>
              <a
                href={
                  '#' +
                  study(
                    row.s.id,
                    confirmed(row.s, 'Standard') || confirmed(row.s, 'Quick') ? 'Evidence' : 'Bank',
                  )
                }
              >
                View evidence
              </a>
              <button
                onClick={() =>
                  go(
                    'chats/' +
                      startThread({
                        subject: row.s.id,
                        draft: 'What should I try next based on this inventory? ' + row.label,
                      }),
                  )
                }
              >
                Draft a question
              </button>
            </div>
          </>
        ) : (
          <p>
            Subject counts appear here when available. Registration alone does not measure
            understanding.
          </p>
        )}
        <details>
          <summary>All insights</summary>
          {rows.map((x) => (
            <button key={x.key} onClick={() => select(x.key)}>
              {x.label}
            </button>
          ))}{' '}
          <a href="#state">Memory and corrections</a>
        </details>
      </section>
      <Discovery all={all} key={all.map((x) => x.id + x.rev).join('/')} />
    </>
  );
}

const size = (x: unknown) => new TextEncoder().encode(JSON.stringify(x)).length;
export function Inspector({ all }: All) {
  const w = useFacts(),
    book = useChats();
  const [notice, status] = useState(''),
    [storage, usage] = useState<number>();
  const [edit, change] = useState<Record<string, string>>({});
  useEffect(() => {
    void navigator.storage
      ?.estimate()
      .then((x) => usage(x.usage))
      .catch(() => {});
  }, []);
  const byId = new Map(book.messages.map((m) => [m.id, m]));
  const logical = book.threads.map((t) => ({
    id: t.id,
    title: t.title,
    bytes: size(t.turns.map((k) => byId.get(k))),
  }));
  return (
    <div className="wi-page wi-short">
      <h1>Learning state</h1>
      <section className="wi-sheet">
        <Measure full />
        <p>
          Browser origin estimate · {storage?.toLocaleString() ?? 'unknown'} bytes including other
          working data and caches. Measured on open. Temporary analysis caches are excluded from
          transfer.
        </p>
        <p>
          The library carries learning history and approved excerpts. Reconnect source files
          separately. Keep backups private.
        </p>
        <div className="wi-row">
          <Task
            primary
            run={async () => {
              const data = await withOmission(exportLibrary);
              downloadFile(data, 'learning.library');
              status('Download started · ' + data.length.toLocaleString() + ' bytes');
            }}
          >
            Save library
          </Task>
          <a href="#sources">Import or reconnect</a>
        </div>
        <p role="status">{notice}</p>
      </section>
      <section className="wi-sheet">
        <h2>Conversations</h2>
        <p>
          {book.threads.length} threads · {book.messages.length} unique messages ·{' '}
          {size(book.messages)} unique message bytes · {logical.reduce((n, t) => n + t.bytes, 0)}{' '}
          projected message bytes including shared prefixes.
        </p>
        <details>
          <summary>Inspect threads</summary>
          {logical.map((x) => (
            <p key={x.id}>
              <a href={'#chats/' + x.id}>{x.title}</a> · {x.bytes} bytes
            </p>
          ))}
        </details>
      </section>
      <section className="wi-sheet">
        <h2>Personal preferences</h2>
        <a href="#interview">Revisit the learning interview</a>
        {w.profile
          .slice()
          .reverse()
          .map((item) => (
            <div className="wi-item" key={item.id}>
              <strong>{item.label}</strong> · {item.value}
              <p>
                {effectiveProfile(w).includes(item) ? 'Current' : 'Inactive'} ·{' '}
                {new Date(item.at).toLocaleString()}
              </p>
              {effectiveProfile(w).includes(item) && (
                <Task
                  run={async () =>
                    editFacts((d) => {
                      const value = d.profile.find((x) => x.id === item.id)!;
                      value.enabled = false;
                    }, w.rev)
                  }
                >
                  Stop using this preference
                </Task>
              )}
            </div>
          ))}
      </section>
      {all.map((s) => (
        <section className="wi-sheet" key={s.id}>
          <h2>{s.name}</h2>
          <p>
            {s.sources.length} references · {s.lexicon.length} entries · {s.notes.length} notes ·{' '}
            {s.attempts.length} attempts · {stats(s).due.length} due · {s.concepts.length} concepts
            · {s.cards.length} cards
            <br />
            Last note {stats(s).study?.slice(0, 10) || '—'} · Last practice{' '}
            {stats(s).practice?.slice(0, 10) || '—'} · Review updated{' '}
            {stats(s).review?.slice(0, 10) || '—'}
          </p>
          <div className="wi-row">
            <a href={'#' + study(s.id, 'Concepts')}>Inspect concepts</a>
            <a href={'#' + study(s.id, 'Evidence')}>Practice evidence</a>
            <a href={'#' + study(s.id, 'Review')}>Review</a>
          </div>
          {s.notes
            .filter((n) => readable(s, n))
            .map((n) => (
              <details key={n.id}>
                <summary>
                  {n.kind} · {current(n)}
                </summary>
                <p>Original · {n.text}</p>
                {n.corrections.map((c, i) => (
                  <p key={i}>
                    Revision {i + 1} · {c}
                  </p>
                ))}
                {n.attempt && (
                  <p>
                    Based on {s.attempts.find((a) => a.id === n.attempt)?.skill} · {n.attempt}
                  </p>
                )}
                <label>
                  Correction
                  <input
                    value={edit[n.id] ?? ''}
                    onChange={(e) => change({ ...edit, [n.id]: e.target.value })}
                  />
                </label>
                <Task
                  disabled={!edit[n.id]?.trim()}
                  run={async () => {
                    await amend(s, (d) => updateNote(d, n.id, { correction: edit[n.id] }));
                    change({});
                    traceEvent({ action: 'invalidation', surface: 'knowledge' });
                  }}
                >
                  Save correction
                </Task>
                <Task
                  run={async () => {
                    await amend(s, (d) => updateNote(d, n.id, { enabled: false }));
                  }}
                >
                  Exclude from memory
                </Task>
              </details>
            ))}
        </section>
      ))}
      <Insights all={all} />
    </div>
  );
}

export function Connections({ all }: All) {
  const [id, target] = useState(''),
    [source, pick] = useState(''),
    [concept, choose] = useState(''),
    [page, jump] = useState(1),
    [notice, say] = useState('');
  const s = all.find((x) => x.id === id),
    t = s?.sources.find((x) => x.id === source && x.enabled && !x.removed);
  return (
    <section className="wi-sheet">
      <h2>Connect a diagram to a concept</h2>
      <p>
        Link an occurrence across books without merging knowledge or recording a practice result.
      </p>
      <label>
        Subject for link
        <select
          value={id}
          onChange={(e) => {
            target(e.target.value);
            choose('');
            pick('');
            say('');
          }}
        >
          <option value="">Choose subject</option>
          {all.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </select>
      </label>
      {s && (
        <>
          <label>
            Diagram book
            <select
              value={source}
              onChange={(e) => {
                pick(e.target.value);
                jump(1);
                say('');
              }}
            >
              <option value="">Choose book</option>
              {s.sources
                .filter((x) => x.enabled && !x.removed && x.kind === 'pdf')
                .map((x) => (
                  <option value={x.id} key={x.id}>
                    {x.title}
                  </option>
                ))}
            </select>
          </label>
          {t && (
            <>
              <label>
                Diagram page
                <input
                  type="number"
                  min={1}
                  max={t.pages}
                  value={page}
                  onChange={(e) => jump(+e.target.value)}
                />
              </label>
              <Task
                key={s.rev + t.id}
                run={async (signal) => {
                  const key = await suggestLink(s, source, signal);
                  choose(key ?? '');
                  say(
                    key
                      ? 'Check this proposed concept before linking.'
                      : 'No clear match. Choose a concept yourself.',
                  );
                }}
              >
                Suggest from title and concept names
              </Task>
              <label>
                Link to concept
                <select value={concept} onChange={(e) => choose(e.target.value)}>
                  <option value="">Choose concept</option>
                  {s.concepts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>
              <div className="wi-row">
                <Task
                  disabled={!concept}
                  run={async () => {
                    await amend(s, (d) => attach(d, concept, { source, version: t.version, page }));
                    say('Linked page ' + page + '.');
                  }}
                >
                  Confirm link
                </Task>
                <button
                  onClick={() => {
                    choose('');
                    say('No link added.');
                  }}
                >
                  Decline
                </button>
                <a href={'#' + study(id, 'Concepts', source, page)}>View page</a>
              </div>
            </>
          )}
        </>
      )}
      <p role="status">{notice}</p>
    </section>
  );
}
