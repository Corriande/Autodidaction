import { useEffect, useMemo, useState, useRef, useSyncExternalStore } from 'react';
import { z } from 'zod';
import { tutorRuntime } from '../tutor/runtime';
import { downloadFile } from '../bundle/download';
import { exportBank } from './store';
import { type SubjectProps, current, readable } from './model';
import { analyze, analysisEndpoint, analysisRoute, subscribeAnalysis } from './analysis';
import {
  approveBatch,
  batch,
  findings,
  groupPreview,
  rankingInput,
  type Choice,
  type Finding,
} from './preparation';
import { runPrompt } from '../workspace/prompts';

export function BankTransfer({ subject: s, notify }: SubjectProps) {
  const [examples, set] = useState<string[]>([]);
  return (
    <details>
      <summary>Export vocabulary</summary>
      <p className="fine">
        Includes entries, forms, grammar, corrected word occurrences, independent review plans and
        checked examples. Excludes articles, books, attempts and other notes. Import as a separate
        subject using Import subject.
      </p>
      {s.notes
        .filter((n) => n.kind === 'sentence' && readable(s, n))
        .map((n) => (
          <label key={n.id}>
            <input
              type="checkbox"
              checked={examples.includes(n.id)}
              onChange={(e) =>
                set(e.target.checked ? [...examples, n.id] : examples.filter((k) => k !== n.id))
              }
            />
            {current(n)}
          </label>
        ))}
      <button
        onClick={() =>
          void exportBank(s, examples)
            .then((bytes) => downloadFile(bytes, 'vocabulary.subject'))
            .catch(() => notify('Bank changed or export unavailable. Review your selection.'))
        }
      >
        Download bank
      </button>
    </details>
  );
}
const choices = {
  study: 'Study form and meaning',
  familiar: 'Familiar lemma only',
  form: 'Familiar form',
  grammar: 'Register grammar only',
  sentence: 'Save sentence only',
  correction: 'Correct this occurrence only',
};
const tokenId = (h: Finding) => [h.item.start, h.item.end, h.original.lemma].join('/');
type Props = SubjectProps & {
  request?: { filter: string };
  text: string;
  page: number;
  annotate: (a: Record<number, string>) => void;
};
export function Prepare(p: Props) {
  const { subject: s, source: t, text, page, annotate, jump, ask, notify } = p;
  const [lang, language] = useState(() => (/[ぁ-ヿ一-龯]/u.test(text) ? 'ja' : 'es'));
  const [filter, show] = useState('All'),
    [limit, expand] = useState(8);
  const [result, setResult] = useState<Awaited<ReturnType<typeof analyze>>>();
  const [progress, report] = useState(''),
    [error, warn] = useState('');
  const [selected, set] = useState<Record<string, Choice>>({}),
    [dismiss, skip] = useState<string[]>([]);
  const [pending, preview] = useState<ReturnType<typeof batch>>();
  const [order, rank] = useState<string[]>([]);
  const running = useRef<AbortController | null>(null);
  const endpoint = useSyncExternalStore(subscribeAnalysis, analysisEndpoint);
  const route = useSyncExternalStore(subscribeAnalysis, analysisRoute);
  const provider = useSyncExternalStore(
    tutorRuntime.subscribe,
    () => tutorRuntime.selectionVersion,
  );
  const reset = () => {
    running.current?.abort();
    running.current = null;
    report('');
    warn('');
    preview(undefined);
    rank([]);
  };
  useEffect(() => {
    reset();
    setResult(undefined);
    set({});
    skip([]);
  }, [lang, text, route, provider, endpoint]);
  useEffect(() => {
    reset();
    return () => {
      running.current?.abort();
    };
  }, [s.rev]);
  useEffect(() => {
    if (p.request) {
      show(p.request.filter);
      expand(8);
      rank([]);
    }
  }, [p.request]);
  const all = useMemo(
    () => (result && t ? findings(s, t, text, page, lang, result.items) : []),
    [s, t, text, page, lang, result],
  );
  useEffect(() => {
    const a: Record<number, string> = {};
    for (const h of all)
      if (h.sentence.start !== undefined && !dismiss.includes(tokenId(h)))
        a[h.sentence.start] ??= h.item.surface + ' · ' + h.reasons.join(' · ');
    annotate(a);
    return () => annotate({});
  }, [all, annotate, dismiss]);
  if (!t || !text.trim())
    return (
      <p>
        Open an article or a PDF page with selectable text to prepare it. You can read without
        analysis.
      </p>
    );
  const groups = groupPreview(
    all.filter(
      (h) =>
        !dismiss.includes(tokenId(h)) &&
        (filter === 'Conjugations'
          ? h.conjugation
          : filter === 'Expressions'
            ? h.item.expression
            : filter === 'Grammar'
              ? h.item.grammar.length
              : filter === 'Review'
                ? h.due
                : filter === 'Selected sentence'
                  ? p.anchor?.quote === h.sentence.quote && p.anchor?.start === h.sentence.start
                  : true),
    ),
  );
  const pos = (g: string) => (order.includes(g) ? order.indexOf(g) : Infinity);
  groups.sort((a, b) => pos(a.id) - pos(b.id));
  async function run(ranking = false) {
    const control = new AbortController();
    running.current = control;
    report('Preparing…');
    warn('');
    try {
      if (!ranking) {
        const result = await analyze(
          text,
          lang,
          [s.id, t!.id, t!.version, page].join('/'),
          control.signal,
          (i, n) => {
            if (!control.signal.aborted) report(i + ' of ' + n + ' segments');
          },
        );
        if (!control.signal.aborted) setResult(result);
      } else {
        const order = await rankReading(groups, s.id, control.signal);
        if (!control.signal.aborted) rank(order.map((i) => groups[i].id));
      }
    } catch (e) {
      if (!control.signal.aborted)
        warn(
          e instanceof Error && e.name !== 'ZodError' ? e.message : 'Invalid response. Try again.',
        );
    } finally {
      if (running.current === control) {
        running.current = null;
        report('');
      }
    }
  }
  const chosen = Object.values(selected);
  const update = (id: string, c?: Choice) => {
    const next = { ...selected };
    if (c) next[id] = c;
    else delete next[id];
    set(next);
    preview(undefined);
  };
  const review = () => {
    const next = { ...selected };
    let stale = false;
    for (const [id, choice] of Object.entries(next)) {
      const latest = all.find((h) => tokenId(h) === id);
      if (
        !latest ||
        JSON.stringify(latest.match) !== JSON.stringify(choice.hit.match) ||
        choice.links.some((k) => !s.concepts.some((c) => c.id === k && !c.mergedInto))
      ) {
        delete next[id];
        stale = true;
      }
    }
    if (stale) {
      set(next);
      preview(undefined);
      warn('A selected target changed. Choose it again. Other selections have been kept.');
      return;
    }
    warn('');
    preview(batch(s, lang, chosen));
  };
  return (
    <div className="gg-stack">
      <h3>Prepare to read</h3>
      <label>
        Language code
        <input maxLength={32} value={lang} onChange={(e) => language(e.target.value)} />
      </label>
      <small>{route} · Sends passage segments for analysis. Your bank stays on this device.</small>
      {progress ? (
        <button onClick={reset}>Cancel · {progress}</button>
      ) : (
        <button className="primary" disabled={!lang.trim()} onClick={() => void run()}>
          {result?.failed.length ? 'Retry failed ranges' : 'Analyze passage'}
        </button>
      )}
      {error && <p role="alert">{error}</p>}
      {result && (
        <>
          <small role="status">{result.summary}</small>
          {result.failed.length > 0 && (
            <details open>
              <summary>Incomplete coverage</summary>
              {result.failed.map((f, i) => (
                <p key={i}>{f}</p>
              ))}
            </details>
          )}
          <label>
            Show
            <select
              value={filter}
              onChange={(e) => {
                reset();
                show(e.target.value);
                expand(8);
                rank([]);
              }}
            >
              {['All', 'Conjugations', 'Expressions', 'Grammar', 'Review', 'Selected sentence'].map(
                (f) => (
                  <option key={f} value={f}>
                    {f === 'Conjugations' ? 'Only unfamiliar conjugations' : f}
                  </option>
                ),
              )}
            </select>
          </label>
          {groups.length === 0 ? (
            <p>
              {result.failed.length
                ? 'No matches in the covered ranges.'
                : 'No matches in this selection.'}
            </p>
          ) : (
            <small>
              {groups.length} suggestions ·{' '}
              {order.length
                ? tutorRuntime.getSession()
                  ? 'Tutor order'
                  : 'Local priorities'
                : 'Local order'}
            </small>
          )}
          {!!groups.length && (
            <button disabled={!!progress} onClick={() => void run(true)}>
              {tutorRuntime.getSession()
                ? 'Ask tutor to rank up to 10 excerpts and reasons'
                : 'Show local priorities'}
            </button>
          )}
          {chosen.length > 0 && (
            <article className="gg-approval">
              <button onClick={review}>Review changes ({chosen.length})</button>
              {pending && (
                <>
                  {pending.choices.map(({ mode, edited, hit, comment, links }, i) => (
                    <small key={i}>
                      {choices[mode]} ·{' '}
                      {mode === 'sentence'
                        ? [
                            hit.sentence.quote,
                            comment,
                            ...links.map((id) => s.concepts.find((c) => c.id === id)?.label),
                          ].join(' ')
                        : [
                            edited.lemma,
                            edited.surface,
                            edited.sense,
                            edited.reading,
                            ...edited.grammar,
                          ].join(' ')}
                      {['form', 'study'].includes(mode) &&
                        ' · Includes parent entry and listed grammar'}
                    </small>
                  ))}
                  <button
                    className="primary"
                    onClick={() =>
                      void p
                        .commit((d) => approveBatch(d, pending))
                        .then(() => {
                          set({});
                          preview(undefined);
                          notify('Saved your selected changes.');
                        })
                        .catch(() => preview(undefined))
                    }
                  >
                    Approve selection
                  </button>
                </>
              )}
            </article>
          )}
          {groups.slice(0, limit).map((g) => {
            const first = g.hits[0];
            return (
              <article key={g.id} data-word={first.item.surface}>
                {order.includes(g.id) && <small>Reading priority {order.indexOf(g.id) + 1}</small>}
                <strong>
                  {first.item.surface} · {first.item.lemma}
                </strong>
                <small>
                  {[
                    first.item.sense,
                    first.item.reading,
                    first.item.surfaceReading,
                    ...first.item.grammar,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </small>
                <p className="fine">{first.reasons.join(' · ')}</p>
                {g.hits.map((h, j) => {
                  const id = tokenId(h),
                    c = selected[id];
                  return (
                    <details key={id}>
                      <summary>
                        {g.hits.length > 1 ? j + 1 + '. ' : ''}
                        {h.sentence.quote}
                      </summary>
                      <div className="gg-stack">
                        <div className="gg-row">
                          <button onClick={() => jump(h.sentence)}>Read here</button>
                          <button
                            onClick={() => {
                              jump(h.sentence);
                              ask('Explain “' + h.item.surface + '” in this sentence.', h.links[0]);
                            }}
                          >
                            Explain
                          </button>
                          <button
                            onClick={() => {
                              update(id);
                              reset();
                              skip([...dismiss, id]);
                            }}
                          >
                            Decline
                          </button>
                        </div>
                        <label>
                          Keep
                          <select
                            value={c?.mode ?? ''}
                            onChange={(e) => {
                              const mode = e.target.value as Choice['mode'];
                              update(
                                id,
                                mode
                                  ? { hit: h, mode, edited: h.item, links: [], comment: '' }
                                  : undefined,
                              );
                            }}
                          >
                            <option value="">Skip</option>
                            {Object.entries(choices)
                              .filter(([v]) => v !== 'grammar' || h.item.grammar.length)
                              .map(([v, title]) => (
                                <option key={v} value={v}>
                                  {title}
                                </option>
                              ))}
                          </select>
                        </label>
                        {c &&
                          (c.mode === 'sentence' ? (
                            <>
                              <label>
                                Translation or explanation
                                <textarea
                                  value={c.comment}
                                  maxLength={3000}
                                  onChange={(e) => update(id, { ...c, comment: e.target.value })}
                                />
                              </label>
                              <label>
                                Link concepts
                                <select
                                  multiple
                                  value={c.links}
                                  onChange={(e) =>
                                    update(id, {
                                      ...c,
                                      links: Array.from(e.target.selectedOptions, (o) => o.value),
                                    })
                                  }
                                >
                                  {s.concepts
                                    .filter((k) => !k.mergedInto)
                                    .map((k) => (
                                      <option key={k.id} value={k.id}>
                                        {k.label}
                                      </option>
                                    ))}
                                </select>
                              </label>
                            </>
                          ) : (
                            <>
                              {(['lemma', 'sense', 'reading'] as const).map((k) => (
                                <label key={k}>
                                  Edit {k}
                                  <input
                                    maxLength={300}
                                    value={c.edited[k] ?? ''}
                                    onChange={(e) =>
                                      update(id, {
                                        ...c,
                                        edited: { ...c.edited, [k]: e.target.value || undefined },
                                      })
                                    }
                                  />
                                </label>
                              ))}
                              <label>
                                Grammar
                                <input
                                  key={c.mode}
                                  defaultValue={c.edited.grammar.join(',')}
                                  onChange={(e) =>
                                    update(id, {
                                      ...c,
                                      edited: {
                                        ...c.edited,
                                        grammar: e.target.value
                                          .split(',')
                                          .map((v) => v.trim())
                                          .filter(Boolean),
                                        alternatives: [],
                                      },
                                    })
                                  }
                                />
                              </label>
                              <small>
                                Edits also correct this occurrence. Decline hides it for this
                                preview only.
                              </small>
                            </>
                          ))}
                      </div>
                    </details>
                  );
                })}
              </article>
            );
          })}
          {groups.length > limit && (
            <button onClick={() => expand(limit + 12)}>More suggestions</button>
          )}
          {dismiss.length > 0 && (
            <button onClick={() => skip([])}>Show declined suggestions</button>
          )}
        </>
      )}
    </div>
  );
}

export async function rankReading(
  groups: ReturnType<typeof groupPreview>,
  subject: string,
  signal: AbortSignal,
) {
  const input = rankingInput(groups);
  if (!input.length) throw Error('Narrow the selection to a shorter example.');
  return runPrompt({
    ids: ['P14'],
    subject,
    signal,
    task: 'Choose up to six reading priorities. Return {"order":[0,1]} with unique supplied indices. Applications display only verified reasons from the input.',
    data: input,
    offline: () => ({
      order: input
        .map((_, i) => i)
        .sort((a, b) => groups[b].hits[0].rank - groups[a].hits[0].rank)
        .slice(0, 6),
    }),
    validate: (raw) =>
      z
        .strictObject({
          order: z
            .array(z.int().min(0).lt(input.length))
            .min(1)
            .max(6)
            .refine((list) => new Set(list).size === list.length),
        })
        .parse(raw).order,
  });
}
