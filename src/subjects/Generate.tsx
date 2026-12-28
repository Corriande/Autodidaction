import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { tutorRuntime } from '../tutor/runtime';
import { readable, current, type Card } from './model';
import {
  approveCards,
  checkpoint,
  createPreview,
  duplicates,
  jobSummary,
  openJob,
  processJob,
  routeName,
  sections,
  startJob,
  type Generator,
  type Input,
  type Preview,
} from './generation';
import type { Job } from './generationSchema';

const labels = {
  manual: 'Manual',
  passage: 'Current passage',
  conversation: 'Tutor conversation',
  note: 'Saved note or sentence',
  target: 'Topic or vocabulary',
  highlight: 'PDF highlight',
  bookNote: 'Textbook note',
  pdf: 'PDF pages',
};
const values = (text: string, split: string) => [
  ...new Set(
    text
      .split(split)
      .map((v) => v.trim())
      .filter(Boolean),
  ),
];

export function Generate(p: Generator) {
  const route = useSyncExternalStore(tutorRuntime.subscribe, () => tutorRuntime.selectionVersion);
  const { subject: s, conversation, source, anchor } = p;
  const key = JSON.stringify([s.id, source?.id, anchor, route, conversation]);
  return <Workspace key={key} {...p} />;
}

function Workspace(p: Generator) {
  const { subject: s, source, book, conversation, commit, notify } = p;
  const pdf = source?.kind === 'pdf' && book;
  const [kind, choose] = useState<keyof typeof labels>(
    conversation ? 'conversation' : p.anchor ? 'passage' : 'manual',
  );
  const [id, pick] = useState(''),
    [form, setForm] = useState(''),
    [example, setExample] = useState('');
  const [front, setFront] = useState(''),
    [back, setBack] = useState('');
  const [first, setFirst] = useState(1),
    [last, setLast] = useState(source?.pages ?? 1);
  const [jobId, selectJob] = useState('');
  const [pending, show] = useState<Preview>();
  const [message, report] = useState(''),
    [error, warn] = useState('');
  const ref = useRef<AbortController | null>(null);
  const jobs = s.jobs.filter((j) => j.source === source?.id && j.version === source.version);
  const job = jobs.find((j) => j.id === jobId) ?? jobs.at(-1);
  const entry = s.lexicon.find((e) => e.concept === id);
  const notes = s.notes.filter((n) => readable(s, n));
  const toc = sections(book?.state.sourceMap?.toc ?? []);
  useLayoutEffect(() => {
    show(undefined);
    report('');
    warn('');
    return () => {
      ref.current?.abort();
      ref.current = null;
    };
  }, [s.rev]);
  function input(): Input {
    switch (kind) {
      case 'pdf':
        throw Error('Choose a range of pages.');
      case 'manual':
        return { kind, front, back };
      case 'target':
        return { kind, concept: id, form: form || undefined, example: example || undefined };
      case 'note':
      case 'highlight':
      case 'bookNote':
        return { kind, id };
      case 'passage':
      case 'conversation':
        return { kind };
    }
  }
  async function run(work: (signal: AbortSignal) => Promise<Preview | void>) {
    if (ref.current) return;
    const control = new AbortController();
    ref.current = control;
    report('Preparing…');
    warn('');
    show(undefined);
    try {
      const result = await work(control.signal);
      if (!control.signal.aborted && result) show(result);
    } catch (e) {
      if (!control.signal.aborted)
        warn(
          e instanceof Error && e.name !== 'ZodError'
            ? e.message
            : 'Unable to prepare these cards.',
        );
    } finally {
      if (ref.current === control) {
        ref.current = null;
        report('');
      }
    }
  }
  const generate = (previous?: Job, retry = false) =>
    void run(async (signal) => {
      const start = previous ?? (await startJob(p, first, last));
      const progress = await processJob(p, start, signal, report, retry);
      // On a learner stop, retain finished ranges only. An unmount or subject
      // change invalidates the ref, so it cannot even save progress elsewhere.
      if (ref.current?.signal !== signal || !progress.job.sections.length) return;
      selectJob(start.id);
      await commit((d) => checkpoint(d, progress));
    });
  if (pending) return <Review p={p} preview={pending} close={() => show(undefined)} />;
  return (
    <div className="gg-stack">
      <h3>Draft cards</h3>
      <label>
        Draft from
        <select
          value={kind}
          disabled={!!message}
          onChange={(e) => {
            choose(e.target.value as keyof typeof labels);
            pick('');
            setForm('');
            setExample('');
            warn('');
          }}
        >
          {Object.entries(labels).map(([key, title]) => (
            <option
              key={key}
              value={key}
              disabled={
                key === 'conversation'
                  ? !conversation
                  : key === 'passage'
                    ? !p.anchor
                    : ['highlight', 'bookNote', 'pdf'].includes(key) && !pdf
              }
            >
              {title}
            </option>
          ))}
        </select>
      </label>
      {kind === 'manual' && (
        <>
          <label>
            Draft front
            <textarea value={front} maxLength={8000} onChange={(e) => setFront(e.target.value)} />
          </label>
          <label>
            Draft back
            <textarea value={back} maxLength={8000} onChange={(e) => setBack(e.target.value)} />
          </label>
        </>
      )}
      {kind === 'conversation' && <small>{conversation?.slice(0, 240)}</small>}
      {kind === 'passage' && (
        <small>
          {source?.title} · {p.anchor?.page ? 'PDF page ' + p.anchor.page : 'Selected sentence'}
        </small>
      )}
      {kind === 'note' && (
        <label>
          Observation or sentence
          <select value={id} onChange={(e) => pick(e.target.value)}>
            <option value="">Choose…</option>
            {notes.map((n) => (
              <option key={n.id} value={n.id}>
                {n.kind} · {current(n).slice(0, 100)}
              </option>
            ))}
          </select>
        </label>
      )}
      {kind === 'target' && (
        <>
          <label>
            Card target
            <select
              value={id}
              onChange={(e) => {
                pick(e.target.value);
                setForm('');
                setExample('');
              }}
            >
              <option value="">Choose…</option>
              {s.concepts
                .filter((c) => !c.mergedInto)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label} · {c.id.slice(-6)}
                  </option>
                ))}
            </select>
          </label>
          {!!entry?.forms.length && (
            <label>
              Specific form
              <select value={form} onChange={(e) => setForm(e.target.value)}>
                <option value="">Lemma only</option>
                {entry.forms.map((f) => (
                  <option key={f.id} value={f.id}>
                    {[f.item.surface, f.item.sense, f.item.reading, ...f.item.grammar]
                      .filter(Boolean)
                      .join(' · ')}
                  </option>
                ))}
              </select>
            </label>
          )}
          {id && (
            <label>
              Optional linked sentence
              <select value={example} onChange={(e) => setExample(e.target.value)}>
                <option value="">No example</option>
                {notes
                  .filter(
                    (n) => n.kind === 'sentence' && [n.concept, ...(n.links ?? [])].includes(id),
                  )
                  .map((n) => (
                    <option key={n.id} value={n.id}>
                      {current(n).slice(0, 120)}
                    </option>
                  ))}
              </select>
            </label>
          )}
        </>
      )}
      {kind === 'highlight' && (
        <label>
          Highlight with text
          <select value={id} onChange={(e) => pick(e.target.value)}>
            <option value="">Choose…</option>
            {book?.state.highlights
              .filter((h) => h.extractedText)
              .map((h) => (
                <option key={h.id} value={h.id}>
                  Page {h.pageNumber} · {h.id.slice(-6)}
                </option>
              ))}
          </select>
        </label>
      )}
      {kind === 'bookNote' && (
        <label>
          Textbook note
          <select value={id} onChange={(e) => pick(e.target.value)}>
            <option value="">Choose…</option>
            {book?.state.notes
              .filter((n) => n.sourcePages?.length)
              .map((n) => (
                <option key={n.id} value={n.id}>
                  {n.title ?? 'Note'} · {n.id.slice(-6)}
                </option>
              ))}
          </select>
        </label>
      )}
      {kind !== 'manual' && (
        <small>{routeName()} · Uses selected material only. Generated wording needs review.</small>
      )}
      {error && <p role="alert">{error}</p>}
      {message ? (
        <button onClick={() => ref.current?.abort()}>Stop · {message}</button>
      ) : kind !== 'pdf' ? (
        <button
          className="primary"
          disabled={
            kind === 'manual'
              ? !(front.trim() && back.trim())
              : ['target', 'note', 'bookNote', 'highlight'].includes(kind) && !id
          }
          onClick={() => void run((signal) => createPreview(p, input(), signal))}
        >
          Create draft
        </button>
      ) : (
        <>
          <label>
            PDF scope
            <select
              value=""
              onChange={(e) => {
                const section = toc[Number(e.target.value)];
                setFirst(section?.pageStart ?? 1);
                setLast(section?.pageEnd ?? source!.pages);
              }}
            >
              <option value="" disabled>
                Choose section or pages…
              </option>
              <option value="-1">Whole PDF</option>
              {toc.map((n, i) => (
                <option key={n.id} value={i}>
                  {n.title} · {n.pageStart}–{n.pageEnd}
                </option>
              ))}
            </select>
          </label>
          <div className="gg-row">
            <label>
              First page{' '}
              <input
                type="number"
                min={1}
                max={source?.pages}
                value={first}
                onChange={(e) => setFirst(+e.target.value)}
              />
            </label>
            <label>
              Last page{' '}
              <input
                type="number"
                min={1}
                max={source?.pages}
                value={last}
                onChange={(e) => setLast(+e.target.value)}
              />
            </label>
          </div>
          <small>
            Start or resume up to four sections at a time. Previews and progress are saved with this
            subject. Blank and protected pages are skipped. Only approval adds cards.
          </small>
          <button className="primary" disabled={!p.reader} onClick={() => generate()}>
            Create PDF preview
          </button>
          {job && (
            <>
              <label>
                Saved previews
                <select value={job.id} onChange={(e) => selectJob(e.target.value)}>
                  {jobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      Pages {j.first}–{j.last} · {j.id.slice(-6)}
                    </option>
                  ))}
                </select>
              </label>
              <JobStatus
                job={job}
                run={(retry) => generate(job, retry)}
                key={job.id}
                review={(from) => void run((signal) => openJob(p, job, signal, from))}
              />
              <button
                onClick={() => {
                  if (confirm('Delete this preview and progress? Approved cards will remain.'))
                    void commit((d) => {
                      d.jobs = d.jobs.filter((j) => j.id !== job.id);
                    })
                      .then(() => notify('PDF preview removed.'))
                      .catch(() => {});
                }}
              >
                Delete PDF preview
              </button>
            </>
          )}
        </>
      )}
    </div>
  );
}

function JobStatus({
  job,
  run,
  review,
}: {
  job: Job;
  run: (retry: boolean) => void;
  review: (offset: number) => void;
}) {
  const status = jobSummary(job),
    count = job.sections.reduce((n, t) => n + t.rows.length, 0);
  const [offset, choose] = useState(0);
  const start = offset < count ? offset : 0;
  return (
    <article>
      <strong>
        {count} pending · {status.accepted} approved
      </strong>
      <small>
        {job.route.split(' · ').slice(0, -1).join(' · ')} · {status.remaining} pages remaining,
        including retries
      </small>
      <details>
        <summary>Section progress</summary>
        <p>Completed · {status.completed.join(', ') || 'None'}</p>
        <p>Skipped · {status.skipped.join(', ') || 'None'}</p>
        <p>Failed · {status.failed.join(', ') || 'None'}</p>
        <p>Remaining pages · {status.outstanding.join(', ') || 'None'}</p>
      </details>
      {count > 40 && (
        <label>
          Draft range
          <select value={start} onChange={(e) => choose(Number(e.target.value))}>
            {Array.from({ length: Math.ceil(count / 40) }, (_, i) => (
              <option key={i} value={i * 40}>
                {i * 40 + 1}–{Math.min(i * 40 + 40, count)}
              </option>
            ))}
          </select>
        </label>
      )}
      {!!count && <button onClick={() => review(start)}>Review pending cards</button>}
      {status.pending > 0 && <button onClick={() => run(false)}>Resume PDF preview</button>}
      {!!status.failed.length && <button onClick={() => run(true)}>Retry failed sections</button>}
    </article>
  );
}

function Review({ p, preview, close }: { p: Generator; preview: Preview; close: () => void }) {
  const [rows, edit] = useState(preview.rows),
    [excluded, exclude] = useState<string[]>([]);
  const [deck, setDeck] = useState('');
  const [swaps, swap] = useState<Record<string, number>>({});
  const [busy, wait] = useState(false);
  const duplicate = duplicates(p.subject, rows);
  const chosen = rows.filter((c) => !excluded.includes(c.id));
  return (
    <div className="gg-stack">
      <h3>Review drafts</h3>
      <small>
        {preview.job ? 'Up to 40 pending cards shown. ' : ''}Check each pair and its source.
        Alternatives apply when that side is the answer.
      </small>
      <label>
        Destination decks
        <input
          value={deck}
          placeholder="Optional, comma separated"
          onChange={(e) => setDeck(e.target.value)}
        />
      </label>
      {rows.map((c, index) => {
        const update = (next: Card) =>
          edit((items) => items.map((v) => (v.id === c.id ? next : v)));
        const a = c.anchor;
        return (
          <article key={c.id}>
            <label>
              <input
                type="checkbox"
                checked={!excluded.includes(c.id)}
                onChange={(e) =>
                  exclude(
                    e.target.checked ? excluded.filter((k) => k !== c.id) : [...excluded, c.id],
                  )
                }
              />{' '}
              Include card {index + 1}
            </label>
            {duplicate.has(c.id) && <strong>Possible duplicate, including reversed pairs</strong>}
            <small>{c.origin}</small>
            {a?.quote && <p>“{a.quote}”</p>}
            {a && (
              <button onClick={() => p.jump(a)}>
                View source{a.page ? ' · page ' + a.page : ''}
              </button>
            )}
            {(['front', 'back'] as const).map((k) => (
              <div key={k}>
                <label>
                  {k === 'front' ? 'Front' : 'Back'}
                  <textarea
                    value={c[k].text}
                    maxLength={8000}
                    onChange={(e) => update({ ...c, [k]: { ...c[k], text: e.target.value } })}
                  />
                </label>
                <details>
                  <summary>Alternatives for {k}</summary>
                  <label>
                    Accepted alternatives, one per line
                    <textarea
                      key={swaps[c.id] ?? 0}
                      defaultValue={c[k].alternatives.join('\n')}
                      onChange={(e) =>
                        update({
                          ...c,
                          [k]: { ...c[k], alternatives: values(e.target.value, '\n') },
                        })
                      }
                    />
                  </label>
                </details>
              </div>
            ))}
            <button
              onClick={() => {
                swap({ ...swaps, [c.id]: (swaps[c.id] ?? 0) + 1 });
                update({ ...c, front: c.back, back: c.front });
              }}
            >
              Swap sides
            </button>
          </article>
        );
      })}
      <button
        className="primary"
        disabled={
          busy || !chosen.length || chosen.some((c) => !c.front.text.trim() || !c.back.text.trim())
        }
        onClick={() => {
          wait(true);
          void p
            .commit((s) =>
              approveCards(
                s,
                preview,
                chosen.map((c) => ({ ...c, decks: values(deck, ',') })),
              ),
            )
            .then(() => {
              close();
              p.notify(chosen.length + ' cards added.');
            })
            .catch(() => wait(false));
        }}
      >
        Approve selected cards
      </button>
      <button disabled={busy} onClick={close}>
        Cancel preview
      </button>
    </div>
  );
}
