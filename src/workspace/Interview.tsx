import { useState } from 'react';
import { newId, nowISO } from '../domain';
import { newSubject, type Subject } from '../subjects/model';
import { nameConcept, setGoal } from '../subjects/concepts';
import { startThread } from './chatStore';
import {
  scratch,
  amend,
  editFacts,
  useFacts,
  effectiveProfile,
  readFacts,
  type Problem,
} from './library';
import {
  labels,
  questions,
  type Label,
  interview,
  profile,
  setup,
  plan,
  submitWork,
} from './learning';
import { Task, go, study } from './Task';
import { traceEvent } from './meter';
import { appClock } from '../learning/clock';

export function Interview({ all, revisit }: { all: Subject[]; revisit: boolean }) {
  const w = useFacts(),
    approved = effectiveProfile(w);
  const [values, set] = useState<Record<string, string>>(() =>
    JSON.parse(scratch('interview') || '{}'),
  );
  const [label, choose] = useState<Label>(
    () => labels.find((x) => x === scratch('label')) ?? 'Goal',
  );
  const [q, ask] = useState(''),
    [info, say] = useState('');
  const [preview, show] = useState<{
    rev: number;
    items: { label: Label; value: string; support: string; checked: boolean }[];
  }>();
  const [proposal, propose] = useState<Awaited<ReturnType<typeof setup>>>(),
    [reuse, select] = useState('');
  function changeLabel(k: Label) {
    choose(k);
    scratch('label', k);
    ask('');
  }
  const goal = values.Goal || approved.find((x) => x.label === 'Goal')?.value || '';
  return (
    <div className="wi-page wi-short">
      <div className="wi-kicker">Optional · saved locally as you go</div>
      <h1>{revisit ? 'Learning interview' : 'Welcome to AutoDidaction'}</h1>
      <p>
        Choose one topic or skip ahead. Your working answers stay here until you review them. Only
        approved preferences can guide future chats.
      </p>
      <section className="wi-sheet">
        <div className="wi-row">
          {labels.map((k) => (
            <button key={k} aria-pressed={k === label} onClick={() => changeLabel(k)}>
              {k}
              {values[k] ? ' ✓' : ''}
            </button>
          ))}
        </div>
        <h2>{q || questions[label]}</h2>
        {approved
          .filter((x) => x.label === label)
          .map((v) => (
            <p key={v.id}>Current · {v.value}</p>
          ))}
        <textarea
          rows={4}
          aria-label="Interview response"
          maxLength={1000}
          value={values[label] || ''}
          onChange={(e) => {
            const next = { ...values, [label]: e.target.value };
            scratch('interview', JSON.stringify(next));
            set(next);
            show(undefined);
            propose(undefined);
          }}
        />
        <p className="wi-muted">
          Ask the selected tutor about this topic{revisit ? ' and your current goal' : ''}.
          Reviewing answers sends the fields you filled in.
        </p>
        <div className="wi-row">
          <Task
            key={label}
            run={async (signal) => ask(await interview(revisit, label, goal, signal))}
          >
            Ask a focused question
          </Task>
          <button onClick={() => changeLabel(labels[(labels.indexOf(label) + 1) % labels.length])}>
            Next topic
          </button>
          <Task
            primary
            disabled={!Object.values(values).some((x) => x.trim())}
            run={async (signal) => {
              const rows = await profile(values, signal);
              if (scratch('interview') !== JSON.stringify(values))
                throw Error('Your answers changed. Review again.');
              show({
                rev: w.rev,
                items: rows.map((r) => ({ ...r, support: r.value, checked: false })),
              });
            }}
          >
            Review answers
          </Task>
        </div>
        {preview && (
          <>
            <h2>Choose what to remember</h2>
            {preview.items.map((x, i) => {
              function update(fields: Partial<typeof x>) {
                show({
                  ...preview!,
                  items: preview!.items.map((r, j) => (j === i ? { ...r, ...fields } : r)),
                });
              }
              return (
                <div className="wi-item" key={x.label}>
                  <label>
                    <input
                      type="checkbox"
                      checked={x.checked}
                      onChange={(e) => update({ checked: e.target.checked })}
                    />{' '}
                    Remember {x.label}
                  </label>
                  <p>Your statement · {x.support}</p>
                  <input
                    aria-label={'Proposed ' + x.label}
                    value={x.value}
                    maxLength={1000}
                    onChange={(e) => update({ value: e.target.value })}
                  />
                </div>
              );
            })}
            <div className="wi-row">
              <button
                onClick={() => {
                  show(undefined);
                  say('No preferences changed.');
                }}
              >
                Decline all
              </button>
              <Task
                primary
                disabled={!preview.items.some((x) => x.checked)}
                run={async () => {
                  editFacts((d) => {
                    for (const { checked, label, value, support } of preview.items)
                      if (checked)
                        d.profile.push({
                          id: newId(),
                          label,
                          value,
                          support,
                          at: nowISO(),
                          enabled: true,
                        });
                  }, preview.rev);
                  show(undefined);
                  set({});
                  scratch('interview', '');
                  say('Selected preferences saved.');
                  traceEvent({ action: 'write', surface: 'settings' });
                }}
              >
                Save selected preferences
              </Task>
            </div>
          </>
        )}
        <p role="status">{info}</p>
      </section>
      <section className="wi-sheet">
        <h2>Turn a goal into a first activity</h2>
        <p>{goal || 'Enter a goal above or create a blank subject.'}</p>
        <div className="wi-row">
          <Task disabled={!goal.trim()} run={async (signal) => propose(await setup(goal, signal))}>
            Suggest a subject
          </Task>
          <button onClick={() => go('subjects')}>Set up manually</button>
        </div>
        {proposal && (
          <>
            <label>
              Use subject
              <select value={reuse} onChange={(e) => select(e.target.value)}>
                <option value="">New subject</option>
                {all.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            {!reuse && (
              <label>
                Subject name
                <input
                  value={proposal.name}
                  onChange={(e) => propose({ ...proposal, name: e.target.value })}
                />
              </label>
            )}
            <label>
              Objective
              <input
                value={proposal.goal}
                onChange={(e) => propose({ ...proposal, goal: e.target.value })}
              />
            </label>
            <Task
              primary
              run={async () => {
                const s = reuse ? all.find((x) => x.id === reuse) : newSubject(proposal.name);
                if (!s) throw Error('Select a current subject.');
                const target = await amend(s, (d) => setGoal(d, proposal.goal, []));
                go(
                  proposal.first === 'Discuss'
                    ? 'chats/' + startThread({ subject: target.id })
                    : proposal.first === 'Problem'
                      ? 'problem/' + target.id
                      : study(target.id, 'Sources'),
                );
              }}
            >
              Approve and open {proposal.first}
            </Task>
          </>
        )}
      </section>
      <div className="wi-row">
        <button onClick={() => go('home')}>Study now</button>
        <button
          onClick={() => {
            scratch('interview', '');
            set({});
            show(undefined);
            propose(undefined);
          }}
        >
          Discard working answers
        </button>
      </div>
    </div>
  );
}
export function Planner({ subject: s }: { subject: Subject }) {
  const [goal, set] = useState(s.goals.find((g) => !g.archived)?.title || '');
  const [steps, show] = useState<Awaited<ReturnType<typeof plan>>>([]);
  return (
    <div className="wi-page wi-short">
      <h1>Plan a study sequence</h1>
      <p>
        {s.name} · Share the objective and up to eight material titles with the selected tutor.
        Check that you have the resources before adopting these goals.
      </p>
      <label>
        Objective
        <input
          maxLength={300}
          value={goal}
          onChange={(e) => {
            set(e.target.value);
            show([]);
          }}
        />
      </label>
      <Task disabled={!goal.trim()} run={async (signal) => show(await plan(s, goal, signal))}>
        Draft steps
      </Task>
      {steps.map((x, i) => (
        <section className="wi-sheet" key={i}>
          <label>
            Step {i + 1}
            <input
              value={x.goal}
              onChange={(e) =>
                show(steps.map((v, j) => (i === j ? { ...v, goal: e.target.value } : v)))
              }
            />
          </label>
          {x.tool} · {s.sources.find((t) => t.id === x.source)?.title || 'No material required'}
        </section>
      ))}
      {!!steps.length && (
        <div className="wi-row">
          <Task
            primary
            run={async () => {
              await amend(s, (d) =>
                steps.forEach((v) =>
                  setGoal(
                    d,
                    v.goal +
                      ' · ' +
                      v.tool +
                      (v.source ? ' · ' + d.sources.find((t) => t.id === v.source)?.title : ''),
                    [],
                  ),
                ),
              );
              go(study(s.id, 'Goals'));
            }}
          >
            Adopt as goals
          </Task>
          <button onClick={() => show([])}>Ignore</button>
        </div>
      )}
    </div>
  );
}
export function Proof({
  subject: s,
  problem: p,
  open,
}: {
  subject: Subject;
  problem?: Problem;
  open: (id: string) => void;
}) {
  const [concept, pick] = useState(s.concepts[0]?.id || ''),
    [title, setTitle] = useState(''),
    [question, set] = useState('');
  const [text, write] = useState(() => (p ? scratch(p.id) : '')),
    [assisted, help] = useState(false),
    [reason, review] = useState('');
  const done = s.attempts.find((a) => a.id === p?.id);
  const begin = (subject: Subject, target: string, question: string, origin?: string) => {
    const id = newId();
    editFacts((w) =>
      w.problems.push({ subject: subject.id, id, concept: target, question, at: nowISO(), origin }),
    );
    open(id);
  };
  return (
    <div className="wi-page wi-short">
      <div className="wi-kicker">{s.name} · Written practice</div>
      {!p ? (
        <>
          <h1>Work a problem</h1>
          <p>
            Save a short, self-contained question in your own words. Keep solutions and full sources
            out of this field.
          </p>
          <label>
            Concept
            <select value={concept} onChange={(e) => pick(e.target.value)}>
              <option value="">New concept</option>
              {s.concepts
                .filter((c) => !c.mergedInto)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
            </select>
          </label>
          {!concept && (
            <label>
              New concept name
              <input maxLength={300} value={title} onChange={(e) => setTitle(e.target.value)} />
            </label>
          )}
          <label>
            Practice question
            <textarea
              value={question}
              rows={4}
              maxLength={1000}
              onChange={(e) => set(e.target.value)}
            />
          </label>
          <Task
            primary
            disabled={!question.trim() || !(concept || title.trim())}
            run={async () => {
              let key = concept;
              const saved = key
                ? s
                : await amend(s, (d) => {
                    key = nameConcept(d, title, []).id;
                  });
              begin(saved, key, question);
            }}
          >
            Start problem
          </Task>
        </>
      ) : (
        <>
          <h1>{p.question}</h1>
          {done ? (
            <>
              <p>
                Submitted · {new Date(done.at).toLocaleString()} ·{' '}
                {done.assisted ? 'with help' : 'without help'}
              </p>
              <p>{done.answer}</p>
              <button onClick={() => begin(s, p.concept, p.question, p.id)}>
                Try again as a new attempt
              </button>
            </>
          ) : (
            <>
              <label>
                Your reasoning
                <textarea
                  rows={8}
                  maxLength={4000}
                  value={text}
                  onChange={(e) => {
                    scratch(p.id, e.target.value);
                    write(e.target.value);
                  }}
                />
              </label>
              <p className="wi-muted">
                Draft saved on this device. Discussing creates a conversation with your question and
                draft. You can branch before asking for help.
              </p>
              <div className="wi-row">
                <button
                  onClick={() =>
                    go(
                      'chats/' +
                        startThread({
                          subject: s.id,
                          problem: p.question,
                          attempt: p.id,
                          work: text.trim() || undefined,
                          title: p.question.slice(0, 80),
                        }),
                    )
                  }
                >
                  Discuss this attempt
                </button>
                <button onClick={() => go('knowledge')}>Link a diagram</button>
              </div>
              <label>
                <input
                  type="checkbox"
                  checked={assisted}
                  onChange={(e) => help(e.target.checked)}
                />{' '}
                I used help on this answer
              </label>
              <label>
                Optional reason to schedule or update a review in three days
                <input value={reason} onChange={(e) => review(e.target.value)} />
              </label>
              <Task
                disabled={!text.trim()}
                primary
                run={async () => {
                  if (!readFacts().problems.some((x) => x.id === p.id))
                    throw Error('Question unavailable.');
                  await amend(s, (d) => submitWork(d, p, text, assisted, appClock.now(), reason));
                  scratch(p.id, '');
                }}
              >
                {reason.trim() ? 'Submit and schedule review' : 'Submit reasoning'}
              </Task>
            </>
          )}
          <button onClick={() => go(study(s.id, 'Review'))}>Inspect schedule</button>
        </>
      )}
    </div>
  );
}
