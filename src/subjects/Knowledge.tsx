import { useState, useEffect } from 'react';
import { newId } from '../domain';
import { appClock } from '../learning/clock';
import { scheduleReview } from '../learning/scheduler';
import {
  permittedAttempt,
  allowed,
  canonical,
  current,
  readable,
  type Anchor,
  type Concept,
  type Observation,
  type Subject,
  type SubjectProps,
  type Review,
  type Goal,
} from './model';
import {
  agenda,
  approveNote,
  attach,
  candidates,
  conceptById,
  merge,
  moveGoal,
  nameConcept,
  planReview,
  previewNote,
  samePassage,
  setGoal,
  submitReflection,
  updateNote,
} from './concepts';

type Props = SubjectProps;
const apply = (p: Props, edit: (s: Subject) => void) =>
  void p.commit(edit).catch(() => {
    /* Subject host displays failures. */
  });
function SourceLink({ p, a }: { p: Props; a: Anchor }) {
  if (!allowed(p.subject, a)) return <span className="fine">Source unavailable</span>;
  const source = p.subject.sources.find((t) => t.id === a.source)!;
  return (
    <button onClick={() => p.jump(a)}>
      {source.title} · {a.page ? 'p. ' + a.page : 'position ' + (a.start! + 1)}
    </button>
  );
}
function selectLabel(s: Subject, c: Concept) {
  const ambiguous = s.concepts.some(
    (t) => t.id !== c.id && t.label.toLowerCase() === c.label.toLowerCase(),
  );
  return c.label + (ambiguous ? ' · ' + c.id.slice(0, 6) : '');
}
function ConceptSelect({
  s,
  id,
  onSelect,
  prompt,
  skip,
  empty = 'Choose a concept',
}: {
  s: Subject;
  id: string;
  onSelect: (id: string) => void;
  prompt: string;
  skip?: string;
  empty?: string;
}) {
  return (
    <label>
      {prompt}
      <select aria-label={prompt} value={id} onChange={(e) => onSelect(e.target.value)}>
        <option value="">{empty}</option>
        {s.concepts
          .filter((c) => c.id !== skip && (!c.mergedInto || id === c.id))
          .map((c) => (
            <option key={c.id} value={c.id}>
              {selectLabel(s, c)}
            </option>
          ))}
      </select>
    </label>
  );
}
function Occurrences({ p, id }: { p: Props; id: string }) {
  const s = p.subject;
  const links = s.concepts
    .filter((c) => canonical(s, c.id) === canonical(s, id))
    .flatMap((c) => c.anchors.map((a) => ({ c, a })));
  if (!links.length) return <span className="fine">No passages linked yet.</span>;
  return (
    <>
      {links.map(({ c, a }, j) => (
        <div key={j} className="gg-stack">
          {id !== c.id && <span className="fine">Via {c.label}</span>}
          {a.quote && allowed(s, a) && (
            <q>
              {a.quote.slice(0, 180)}
              {a.quote.length > 180 ? '…' : ''}
            </q>
          )}
          <div className="gg-row">
            <SourceLink p={p} a={a} />
            <button
              onClick={() =>
                apply(p, (d) => {
                  const source = conceptById(d, c.id);
                  source.anchors = source.anchors.filter((t) => !samePassage(t, a));
                })
              }
            >
              Unlink passage
            </button>
          </div>
        </div>
      ))}
    </>
  );
}
function MergePreview({ p, from, to }: { p: Props; from: string; to: string }) {
  const s = p.subject;
  const related = (key?: string) => key && [from, to].includes(canonical(s, key));
  const anchors = s.concepts.filter((c) => related(c.id)).flatMap((c) => c.anchors);
  const notes = s.notes.filter(
    (n) => (related(n.concept) || n.links?.some(related)) && readable(s, n),
  );
  const schedules = s.reviews.filter((r) => related(r.concept));
  const attempts = s.attempts.filter((a) => related(a.concept) && permittedAttempt(s, a));
  const collisions = schedules.some((r, i) =>
    schedules.slice(0, i).some((t) => t.skill === r.skill),
  );
  return (
    <div className="gg-stack">
      <h4>Check both concepts</h4>
      <span>
        Sources {new Set(anchors.map((a) => a.source)).size} · Passages {anchors.length} · Available
        notes {notes.length} · Cards {s.cards.filter((c) => c.concepts.some(related)).length} ·
        Available attempts {attempts.length} · Reviews {schedules.length}
      </span>
      <span className="fine">
        Joint lookup uses both identities. Original links, permissions and schedules stay separate.
        You can undo this merge.
      </span>
      {collisions && <b>Both have a review for the same skill. Both dates will remain.</b>}
      {notes.map((n) => (
        <q key={n.id}>{current(n)}</q>
      ))}
      <button onClick={() => apply(p, (d) => merge(d, from, to))}>Confirm merge</button>
    </div>
  );
}
function ConceptEntry({ p, c }: { p: Props; c: Concept }) {
  const s = p.subject;
  const [title, setTitle] = useState(c.label),
    [aliases, setAliases] = useState(c.aliases.join(', ')),
    [into, setInto] = useState('');
  const linked = p.anchor && c.anchors.some((a) => samePassage(a, p.anchor!));
  const notes = s.notes.filter(
    (n) =>
      [n.concept, ...(n.links ?? [])].some((k) => k && canonical(s, k) === canonical(s, c.id)) &&
      readable(s, n),
  );
  return (
    <article className="gg-stack">
      <h4>{selectLabel(s, c)}</h4>
      {c.aliases.length > 0 && <span className="fine">{c.aliases.join(' · ')}</span>}
      {c.mergedInto ? (
        <>
          <span>Merged into {conceptById(s, c.mergedInto).label}</span>
          <button onClick={() => apply(p, (d) => merge(d, c.id))}>Undo merge</button>
        </>
      ) : (
        <>
          {p.anchor &&
            (linked ? (
              <span>Current passage linked</span>
            ) : (
              <button onClick={() => apply(p, (d) => attach(d, c.id, p.anchor!))}>
                Link current passage
              </button>
            ))}
          <Occurrences p={p} id={c.id} />
          {notes.length > 0 && (
            <details>
              <summary>{notes.length} connected observations</summary>
              {notes.map((n) => (
                <p key={n.id}>
                  {current(n)} {n.anchor && <SourceLink p={p} a={n.anchor} />}
                </p>
              ))}
            </details>
          )}
          <button
            onClick={() =>
              p.ask('Help me understand ' + c.label + '. What have I encountered before?', c.id)
            }
          >
            Ask about this concept
          </button>
          <details>
            <summary>Edit or merge</summary>
            <div className="gg-stack">
              <label>
                Rename concept
                <input value={title} maxLength={300} onChange={(e) => setTitle(e.target.value)} />
              </label>
              <label>
                Change aliases
                <input value={aliases} onChange={(e) => setAliases(e.target.value)} />
              </label>
              <button
                disabled={!title.trim()}
                onClick={() =>
                  apply(p, (d) => {
                    nameConcept(d, title, aliases.split(','), c.id);
                  })
                }
              >
                Save changes
              </button>
              <ConceptSelect s={s} id={into} onSelect={setInto} skip={c.id} prompt="Merge into" />
              {into && <MergePreview p={p} from={c.id} to={into} />}
            </div>
          </details>
        </>
      )}
    </article>
  );
}
function Concepts(p: Props) {
  const s = p.subject;
  const [query, setQuery] = useState(''),
    [title, setTitle] = useState(''),
    [aliases, setAliases] = useState(''),
    [link, setLink] = useState(false);
  const found = candidates(s, query),
    matches = title.trim() ? candidates(s, title) : [];
  return (
    <div className="gg-stack">
      <h3>Concepts</h3>
      <input
        aria-label="Find concept"
        type="search"
        value={query}
        placeholder="Search names and aliases"
        onChange={(e) => setQuery(e.target.value)}
      />
      <label>
        Concept name
        <input maxLength={300} value={title} onChange={(e) => setTitle(e.target.value)} />
      </label>
      <label>
        Aliases
        <input
          placeholder="Separate with commas"
          value={aliases}
          onChange={(e) => setAliases(e.target.value)}
        />
      </label>
      {!!matches.length && (
        <span className="fine">
          Possible matches include{' '}
          {matches
            .slice(0, 3)
            .map((c) => c.label)
            .join(', ')}
          . Create only if the meaning differs.
        </span>
      )}
      {p.anchor && (
        <label className="gg-row">
          <input type="checkbox" checked={link} onChange={(e) => setLink(e.target.checked)} />{' '}
          Include current passage
        </label>
      )}
      <button
        className="primary"
        disabled={!title.trim()}
        onClick={() =>
          apply(p, (d) => {
            const c = nameConcept(d, title, aliases.split(','));
            if (link && p.anchor) attach(d, c.id, p.anchor);
          })
        }
      >
        Create concept
      </button>
      {found.length === 0 && (
        <p className="fine">No matching concepts. You can keep notes without classifying them.</p>
      )}
      {found.map((c) => (
        <ConceptEntry key={c.id} p={p} c={c} />
      ))}
    </div>
  );
}

function NoteCard({ p, n }: { p: Props; n: Observation }) {
  const s = p.subject;
  const [correction, setCorrection] = useState('');
  const [key, setKey] = useState(n.concept ?? '');
  if (!n.enabled)
    return (
      <article>
        Withdrawn observation{' '}
        <button onClick={() => apply(p, (d) => updateNote(d, n.id, { enabled: true }))}>
          Restore observation
        </button>
      </article>
    );
  if (!readable(s, n))
    return (
      <article>
        Observation unavailable. The source or prior evidence is restricted or has changed.
      </article>
    );
  const attempt = s.attempts.find((a) => a.id === n.attempt);
  return (
    <article className="gg-stack">
      <span className="fine">
        {n.kind === 'learner'
          ? 'Learner statement'
          : n.kind === 'interpretation'
            ? 'Interpretation'
            : 'Sentence'}
        {n.createdAt && ' · ' + new Date(n.createdAt).toLocaleDateString()}
      </span>
      <strong>{current(n)}</strong>
      {n.anchor && <SourceLink p={p} a={n.anchor} />}
      {attempt && (
        <p>
          Evidence · {attempt.skill} · {attempt.answer} · {attempt.outcome}
          {attempt.assisted ? ' (assisted)' : ''}
        </p>
      )}
      {(n.origin || n.corrections.length > 0) && (
        <details>
          <summary>Origin and history</summary>
          {n.origin && <p>{n.origin}</p>}
          {n.corrections.length > 0 && (
            <>
              <p>Original · {n.text}</p>
              {n.corrections.slice(0, -1).map((t, i) => (
                <p key={i}>
                  Correction {i + 1} · {t}
                </p>
              ))}
            </>
          )}
        </details>
      )}
      <ConceptSelect
        s={s}
        id={key}
        onSelect={setKey}
        prompt="Linked concept"
        empty="Unclassified"
      />
      {key !== (n.concept ?? '') && (
        <button onClick={() => apply(p, (d) => updateNote(d, n.id, { concept: key || undefined }))}>
          Save link
        </button>
      )}
      <details>
        <summary>Correct or withdraw</summary>
        <div className="gg-stack">
          <label>
            Correction
            <textarea
              maxLength={8000}
              value={correction}
              onChange={(e) => setCorrection(e.target.value)}
            />
          </label>
          <span className="fine">
            The latest correction guides tutoring. Earlier wording stays in history.
          </span>
          <button
            disabled={!correction.trim() || correction.trim() === current(n)}
            onClick={() => apply(p, (d) => updateNote(d, n.id, { correction }))}
          >
            Save correction
          </button>
          <button onClick={() => apply(p, (d) => updateNote(d, n.id, { enabled: false }))}>
            Withdraw from tutoring
          </button>
        </div>
      </details>
    </article>
  );
}
function Notes(p: Props) {
  const s = p.subject;
  const [text, setText] = useState(''),
    [key, setKey] = useState(''),
    [here, setHere] = useState(!!p.anchor);
  const [preview, setPreview] = useState<ReturnType<typeof previewNote>>();
  const [query, setQuery] = useState('');
  const adopted =
    p.book?.state.notes.filter(
      (n) =>
        n.sourcePages?.length &&
        p.anchor &&
        allowed(s, p.anchor) &&
        !s.notes.some((t) => t.origin === n.id && t.anchor?.source === p.anchor?.source),
    ) ?? [];
  const filter = query.trim().toLowerCase();
  return (
    <div className="gg-stack">
      <h3>Subject notes</h3>
      {preview ? (
        <article className="gg-stack">
          <h4>Check this note</h4>
          <p>{preview.note.text}</p>
          <span>
            {preview.note.concept ? conceptById(s, preview.note.concept).label : 'Unclassified'} ·{' '}
            {preview.note.anchor ? locationName(s, preview.note.anchor) : 'Subject only'}
          </span>
          <span className="fine">
            Approval saves this observation for relevant tutoring in {s.name}.
          </span>
          <button className="primary" onClick={() => apply(p, (d) => approveNote(d, preview))}>
            Approve note
          </button>
          {!preview.note.origin && <button onClick={() => setPreview(undefined)}>Revise</button>}
          <button
            onClick={() => {
              setPreview(undefined);
              setText('');
              setKey('');
            }}
          >
            Discard draft
          </button>
        </article>
      ) : (
        <>
          <label>
            Observation
            <textarea
              maxLength={8000}
              value={text}
              placeholder="What do you want to remember?"
              onChange={(e) => setText(e.target.value)}
            />
          </label>
          <ConceptSelect
            s={s}
            id={key}
            onSelect={setKey}
            prompt="Related concept"
            empty="Unclassified"
          />
          {p.anchor && (
            <label className="gg-row">
              <input type="checkbox" checked={here} onChange={(e) => setHere(e.target.checked)} />{' '}
              Keep current location
            </label>
          )}
          <button
            className="primary"
            disabled={!text.trim()}
            onClick={() =>
              setPreview(
                previewNote(s, {
                  text,
                  kind: 'learner',
                  concept: key || undefined,
                  anchor: here ? p.anchor : undefined,
                }),
              )
            }
          >
            Preview note
          </button>
          {adopted.length > 0 && (
            <details>
              <summary>From this book · {adopted.length}</summary>
              <p className="fine">
                Choose a note to copy into this subject. The original stays with its book.
              </p>
              {adopted.map((n) => (
                <article key={n.id} className="gg-stack">
                  <p>{n.body}</p>
                  {n.body.length > 8000 ? (
                    <p>Choose a shorter excerpt for this subject.</p>
                  ) : (
                    <button
                      onClick={() =>
                        setPreview(
                          previewNote(s, {
                            text: n.body,
                            origin: n.id,
                            createdAt: n.createdAt,
                            kind: 'learner',
                            concept: key || undefined,
                            anchor: {
                              source: p.anchor!.source,
                              version: p.anchor!.version,
                              page: n.sourcePages![0],
                            },
                          }),
                        )
                      }
                    >
                      Preview book note
                    </button>
                  )}
                </article>
              ))}
            </details>
          )}
        </>
      )}
      <input
        aria-label="Find observation"
        type="search"
        placeholder="Find an observation"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {s.notes
        .filter((n) => !filter || (readable(s, n) && current(n).toLowerCase().includes(filter)))
        .map((n) => (
          <NoteCard key={n.id} p={p} n={n} />
        ))}
    </div>
  );
}
function locationName(s: Subject, a: Anchor) {
  const source = s.sources.find((t) => t.id === a.source);
  return source && allowed(s, a)
    ? source.title + (a.page ? ' · p. ' + a.page : ' · position ' + (a.start! + 1))
    : 'Source unavailable';
}

function GoalForm({ p, g }: { p: Props; g?: Goal }) {
  const s = p.subject;
  const [title, setTitle] = useState(g?.title ?? '');
  const [links, setLinks] = useState(g?.concepts ?? []);
  return (
    <div className="gg-stack">
      <label>
        {g ? 'Change goal' : 'Goal title'}
        <input
          maxLength={300}
          value={title}
          placeholder="What do you want to do?"
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>
      {s.concepts.length > 0 && (
        <details open={s.concepts.length <= 4}>
          <summary>Relevant concepts · {links.length}</summary>
          {s.concepts
            .filter((c) => !c.mergedInto || links.includes(c.id))
            .map((c) => (
              <label className="gg-row" key={c.id}>
                <input
                  type="checkbox"
                  checked={links.includes(c.id)}
                  onChange={(e) =>
                    setLinks(
                      e.target.checked ? [...links, c.id] : links.filter((id) => id !== c.id),
                    )
                  }
                />
                {selectLabel(s, c)}
              </label>
            ))}
        </details>
      )}
      <button
        className="primary"
        disabled={!title.trim()}
        onClick={() => apply(p, (d) => setGoal(d, title, links, g?.id))}
      >
        {g ? 'Update goal' : 'Add goal'}
      </button>
    </div>
  );
}

function Goals(p: Props) {
  const s = p.subject;
  return (
    <div className="gg-stack">
      <h3>Learning goals</h3>
      <GoalForm p={p} />
      {s.goals.map((g, index) => {
        const linked = new Set(g.concepts.map((k) => canonical(s, k)));
        const reviews = agenda(s, appClock.now()).filter((t) =>
          linked.has(canonical(s, t.r.concept)),
        );
        return (
          <article key={g.id} className="gg-stack">
            <h4>{g.title}</h4>
            {g.archived ? (
              <b>Archived</b>
            ) : (
              <>
                {Array.from(linked).map((id) => (
                  <details key={id}>
                    <summary>{selectLabel(s, conceptById(s, id))}</summary>
                    <Occurrences p={p} id={id} />
                  </details>
                ))}
                {reviews.map(({ r, due }) => (
                  <p key={r.id}>
                    {due ? 'Due' : r.due ? 'Scheduled' : 'Unscheduled'} · {r.skill} · {r.reason}
                  </p>
                ))}
                {linked.size > 0 && (
                  <span className="fine">
                    Open Review to start a skill check. Reading progress and recognition do not
                    establish mastery.
                  </span>
                )}
                <button
                  onClick={() =>
                    p.ask(
                      'How could I work toward this goal? ' + g.title,
                      linked.size === 1 ? [...linked][0] : undefined,
                    )
                  }
                >
                  Discuss goal
                </button>
              </>
            )}
            <details>
              <summary>Organize goal</summary>
              <GoalForm p={p} g={g} />
              <div className="gg-row">
                <button disabled={!index} onClick={() => apply(p, (d) => moveGoal(d, g.id, -1))}>
                  Move up
                </button>
                <button
                  disabled={index === s.goals.length - 1}
                  onClick={() => apply(p, (d) => moveGoal(d, g.id, 1))}
                >
                  Move down
                </button>
                <button
                  onClick={() =>
                    apply(p, (d) => {
                      d.goals.find((t) => t.id === g.id)!.archived = !g.archived;
                    })
                  }
                >
                  {g.archived ? 'Restore goal' : 'Archive goal'}
                </button>
              </div>
              <span className="fine">
                Archiving a goal preserves its evidence and concept reviews.
              </span>
            </details>
          </article>
        );
      })}
    </div>
  );
}
const displayDate = (at: string) => new Date(at).toLocaleString();
function Plan({ p, r, now }: { p: Props; r?: Review; now: string }) {
  const [concept, setConcept] = useState(r?.concept ?? '');
  const [skill, setSkill] = useState(r?.skill ?? 'Application');
  const [reason, setReason] = useState(r?.reason ?? '');
  const [priority, setPriority] = useState(r?.priority ?? 0.6);
  const due = scheduleReview(priority, now);
  return (
    <div className="gg-stack">
      {!r && (
        <>
          <ConceptSelect s={p.subject} id={concept} onSelect={setConcept} prompt="Review concept" />
          <label>
            Skill
            <input value={skill} maxLength={300} onChange={(e) => setSkill(e.target.value)} />
          </label>
        </>
      )}
      <label>
        {r ? 'Change reason' : 'Review reason'}
        <textarea
          maxLength={8000}
          value={reason}
          placeholder="What needs another try?"
          onChange={(e) => setReason(e.target.value)}
        />
      </label>
      <label>
        Priority · {priority.toFixed(2)}
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={priority}
          onChange={(e) => setPriority(+e.target.value)}
        />
      </label>
      <span className="fine">
        {due ? 'Next review · ' + displayDate(due) : 'Unscheduled'} · Below 0.20 removes the date.
      </span>
      <button
        className="primary"
        disabled={!concept || !skill.trim() || !reason.trim()}
        onClick={() =>
          apply(p, (d) =>
            planReview(d, { concept, skill, reason, priority, at: appClock.now() }, r?.id),
          )
        }
      >
        {r ? 'Update schedule' : 'Add review'}
      </button>
    </div>
  );
}
function Reflection({ p, r, stop }: { p: Props; r: Review; stop: () => void }) {
  const [id] = useState(newId),
    [answer, setAnswer] = useState(''),
    [outcome, setOutcome] = useState(''),
    [assisted, setAssisted] = useState(false);
  return (
    <div className="gg-stack">
      <p>
        Show how you would use {conceptById(p.subject, r.concept).label}. Focus on {r.skill}.
      </p>
      <label>
        Your response
        <textarea value={answer} maxLength={8000} onChange={(e) => setAnswer(e.target.value)} />
      </label>
      <label>
        Self-assessment
        <select value={outcome} onChange={(e) => setOutcome(e.target.value)}>
          <option value="">Choose an outcome</option>
          <option>Needs work</option>
          <option>Partly successful</option>
          <option>Successful</option>
        </select>
      </label>
      <label className="gg-row">
        <input type="checkbox" checked={assisted} onChange={(e) => setAssisted(e.target.checked)} />{' '}
        I used assistance
      </label>
      <span className="fine">
        Submitting records your response and self-assessment. The schedule changes only when you
        edit it.
      </span>
      <div className="gg-row">
        <button
          className="primary"
          disabled={!outcome || !answer.trim()}
          onClick={() =>
            apply(p, (d) =>
              submitReflection(d, r.id, { id, answer, outcome, assisted, at: appClock.now() }),
            )
          }
        >
          Submit attempt
        </button>
        <button onClick={stop}>Stop without saving</button>
      </div>
    </div>
  );
}
function Reviews(p: Props) {
  const s = p.subject;
  const [now, setNow] = useState(appClock.now);
  const [active, start] = useState('');
  useEffect(() => {
    const refresh = () => setNow(appClock.now());
    const off = appClock.subscribe(refresh);
    const timer = setInterval(refresh, 30000);
    return () => {
      off();
      clearInterval(timer);
    };
  }, []);
  const reviews = agenda(s, now);
  return (
    <div className="gg-stack">
      <h3>Subject review · {reviews.filter((t) => t.due).length} due</h3>
      <span className="fine">
        Practice a concept here without opening a source. Textbook exercises stay with the original
        book.
      </span>
      {s.concepts.length ? (
        <details open={!reviews.length}>
          <summary>Plan a review</summary>
          <Plan p={p} now={now} />
        </details>
      ) : (
        <p>Create a concept first to plan its review.</p>
      )}
      {reviews.map(({ r, due }) => {
        const c = conceptById(s, r.concept);
        const attempts = s.attempts.filter(
          (t) => t.concept === c.id && t.skill === r.skill && permittedAttempt(s, t),
        );
        const evidence = s.attempts.find((t) => t.id === r.attempt);
        return (
          <article key={r.id} className="gg-stack">
            <h4>
              {selectLabel(s, c)} · {r.skill}
            </h4>
            <strong>
              {r.due ? (due ? 'Due' : 'Scheduled') + ' · ' + displayDate(r.due) : 'Unscheduled'}
            </strong>
            <span>{r.reason}</span>
            <span className="fine">
              Priority {r.priority.toFixed(2)} · Set {displayDate(r.at)}
            </span>
            {evidence && (
              <span>
                Based on {evidence.outcome} · {evidence.assisted ? 'assisted' : 'unassisted'} ·{' '}
                {displayDate(evidence.at)}
              </span>
            )}
            {active === r.id ? (
              <Reflection p={p} r={r} stop={() => start('')} />
            ) : (
              <button disabled={!!active} onClick={() => start(r.id)}>
                Start review
              </button>
            )}
            <details>
              <summary>
                Evidence · {attempts.length} {attempts.length === 1 ? 'attempt' : 'attempts'}
              </summary>
              <Occurrences p={p} id={c.id} />
              {attempts
                .slice()
                .reverse()
                .map((t) => (
                  <p key={t.id}>
                    {displayDate(t.at)} · {t.outcome} · {t.assisted ? 'assisted' : 'unassisted'}
                    <br />
                    {t.answer}
                  </p>
                ))}
            </details>
            {!active && (
              <details>
                <summary>Edit schedule</summary>
                <Plan p={p} r={r} now={now} />
              </details>
            )}
          </article>
        );
      })}
      {reviews.length < s.reviews.length && (
        <span className="fine">
          Reviews with restricted evidence are unavailable. Select an accessible concept for
          independent practice.
        </span>
      )}
    </div>
  );
}
export function Knowledge(p: Props & { tab: 'Concepts' | 'Notes' | 'Goals' | 'Review' }) {
  const Panel = { Concepts, Notes, Goals, Review: Reviews }[p.tab];
  // Discard transient previews and in-progress forms if the selected subject, revision or source changes.
  return <Panel key={JSON.stringify([p.subject.id, p.subject.rev, p.anchor])} {...p} />;
}
