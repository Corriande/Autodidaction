import { useState } from 'react';
import { intervalDays } from '../learning/scheduler';
import { CardFace } from './CardFace';
import { visibleCard } from './cards';
import {
  acceptReview,
  advanceCard,
  canInspect,
  exercises,
  mixedCard,
  recommendations,
  saveDraft,
  startMixed,
  submitProblem,
} from './evidence';
import { problemOutcomes, ratings } from './mixedSchema';
import { allowed, type SubjectProps, type Subject } from './model';

type Mixed = NonNullable<Subject['mixed']>;
function change(p: SubjectProps, edit: (s: Subject) => void, notice: string) {
  void p
    .commit(edit)
    .then(() => p.notify(notice))
    .catch(() => {});
}

function Setup(p: SubjectProps) {
  const [choice, choose] = useState(''),
    [problem, pick] = useState(''),
    [concept, setConcept] = useState('');
  const cards = p.subject.cards.filter((c) => visibleCard(p.subject, c));
  const questions = exercises(p);
  const card = cards.find((c) => c.id === choice) ?? cards[0];
  const exercise = questions.find((v) => v.key === problem) ?? questions[0];
  return (
    <details>
      <summary>Mixed practice</summary>
      {card && exercise ? (
        <div className="gg-stack">
          <p>
            Try one card, then a textbook problem. Your place, submitted answers, ratings, help and
            explicitly saved drafts stay in this subject. The original book stays unchanged.
          </p>
          <label>
            Mixed card
            <select value={card.id} onChange={(e) => choose(e.target.value)}>
              {cards.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.front.text.slice(0, 80)} · {c.id.slice(-6)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Textbook problem
            <select value={exercise.key} onChange={(e) => pick(e.target.value)}>
              {questions.map((q) => (
                <option key={q.key} value={q.key}>
                  Page {q.anchor.page} · {q.number} · {q.question.slice(0, 75)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Problem concept
            <select value={concept} onChange={(e) => setConcept(e.target.value)}>
              <option value="">No concept</option>
              {p.subject.concepts
                .filter((c) => !c.mergedInto)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
            </select>
          </label>
          <button
            onClick={() =>
              change(
                p,
                (s) => startMixed(s, p, exercise.key, card.id, concept || undefined),
                'Session started.',
              )
            }
          >
            Start mixed session
          </button>
        </div>
      ) : (
        <p>
          {!card ? 'Add a card first. ' : ''}
          {!exercise
            ? 'Open a PDF page with a numbered exercise or a book with an unfinished problem. Clear any text selection.'
            : ''}
        </p>
      )}
    </details>
  );
}

function Answer({ p, m, question }: { p: SubjectProps; m: Mixed; question: string }) {
  const [text, setText] = useState(m.draft),
    [help, setHelp] = useState(m.assisted),
    [outcome, rate] = useState('');
  return (
    <>
      <h4>
        2 of 2 · Exercise {m.number} · Page {m.anchor.page}
      </h4>
      <p>{question}</p>
      <label>
        Your solution
        <textarea
          rows={6}
          maxLength={8000}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      <small>
        Save before leaving to resume here. Asking for help saves your draft and marks this problem
        assisted.
      </small>
      <div className="gg-row">
        <button
          onClick={() =>
            change(
              p,
              (s) => saveDraft(s, m.session, text, help),
              'Draft saved. No attempt submitted.',
            )
          }
        >
          Save draft
        </button>
        {!m.assisted && (
          <button
            onClick={() =>
              change(
                p,
                (s) => saveDraft(s, m.session, text, true),
                'Strategy shown. No attempt submitted.',
              )
            }
          >
            Show strategy
          </button>
        )}
        <button
          onClick={() =>
            void p
              .commit((s) => saveDraft(s, m.session, text, true))
              .then(() =>
                p.ask(
                  'Explain a starting strategy for exercise ' +
                    m.number +
                    ' on page ' +
                    m.anchor.page +
                    '. Give only a hint. Keep the answer hidden.',
                  m.concept,
                ),
              )
              .catch(() => {})
          }
        >
          Ask for a hint
        </button>
      </div>
      {m.assisted && (
        <p>
          Write down the assumptions and the statement to prove. Pick a definition that connects
          them. Check which step still needs justification.
        </p>
      )}
      <label>
        <input
          type="checkbox"
          checked={m.assisted || help}
          disabled={m.assisted}
          onChange={(e) => setHelp(e.target.checked)}
        />{' '}
        I used help
      </label>
      <label>
        My assessment
        <select value={outcome} onChange={(e) => rate(e.target.value)}>
          <option value="">Choose…</option>
          {problemOutcomes.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
      <button
        disabled={!text.trim() || !outcome}
        onClick={() =>
          change(
            p,
            (s) => submitProblem(s, m.session, text, outcome, help),
            'Problem submitted. Review dates are unchanged.',
          )
        }
      >
        Submit problem
      </button>
    </>
  );
}

function Session({ p, m }: { p: SubjectProps; m: Mixed }) {
  const valid = allowed(p.subject, m.anchor);
  const card = mixedCard(p.subject, m);
  const problem = exercises(p).find(
    (q) =>
      q.anchor.source === m.anchor.source &&
      q.anchor.page === m.anchor.page &&
      q.exercise === m.exercise &&
      q.number === m.number,
  );
  const revealed = m.phase === 'revealed';
  return (
    <article>
      <h3>Mixed practice</h3>
      {!valid ? (
        <p>This textbook is unavailable. Restore permission or end the session.</p>
      ) : m.phase === 'exercise' ? (
        problem ? (
          <Answer p={p} m={m} question={problem.question} />
        ) : (
          <>
            <p>Return to the original page to continue.</p>
            <button onClick={() => p.jump(m.anchor)}>Resume problem</button>
          </>
        )
      ) : card ? (
        <>
          <h4>1 of 2 · {revealed ? 'Back' : 'Front'}</h4>
          <CardFace side={revealed ? card.back : card.front} />
          {revealed ? (
            <>
              <p>Rate your recall</p>
              <div className="gg-row">
                {ratings.map((r) => (
                  <button
                    key={r}
                    onClick={() => change(p, (s) => advanceCard(s, m.session, r), 'Rating saved.')}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <button
              onClick={() => change(p, (s) => advanceCard(s, m.session), 'No result recorded yet.')}
            >
              Reveal card
            </button>
          )}
        </>
      ) : (
        <p>
          The selected card changed or is unavailable. End this session and choose a current card.
        </p>
      )}
      <button
        onClick={() => {
          if (
            confirm(
              'End this mixed session and discard any unfinished draft? Submitted results remain.',
            )
          )
            change(
              p,
              (s) => {
                if (s.mixed?.session === m.session) delete s.mixed;
              },
              'Session ended.',
            );
        }}
      >
        End mixed session
      </button>
    </article>
  );
}

function History(p: SubjectProps) {
  const { subject: s } = p;
  const [count, more] = useState(10);
  const attempts = s.attempts.filter((a) => canInspect(s, a)).reverse();
  return (
    <>
      <h3>Practice history</h3>
      <small>
        Attempts stay separate across activities. Ratings express your own judgment. Timing alone
        never changes a review.
      </small>
      {!attempts.length && <p>No available attempts yet.</p>}
      {attempts.slice(0, count).map((a) => {
        const r = a.cardResult;
        const current = r && s.cards.find((c) => c.id === r.card.id);
        const session = r?.session ?? a.problemResult?.session;
        return (
          <details key={a.id}>
            <summary>
              {r ? a.skill.split(' · ').slice(0, 2).join(' · ') : a.skill} ·{' '}
              {r?.rating ?? a.outcome} · {a.assisted ? 'assisted' : 'unassisted'}
              {r ? ' · ' + r.errors + ' errors' : ''}
            </summary>
            <div className="gg-stack">
              <small>
                {new Date(a.at).toLocaleString()} · Attempt {a.id.slice(-8)}
                {session ? ' · Session ' + session.slice(-8) : ''}
              </small>
              {a.problemResult && (
                <b>
                  Exercise {a.problemResult.number} · Page {a.anchor?.page} · Self-assessed
                </b>
              )}
              <p>{a.answer}</p>
              {r && (
                <>
                  <small>
                    Card {r.card.id.slice(-8)} · Revision {r.card.revision}
                    {current?.revision !== r.card.revision
                      ? ' · Current revision ' + current?.revision
                      : ''}
                    {r.elapsedMs !== undefined
                      ? ' · ' + (r.elapsedMs / 1000).toFixed(1) + ' s'
                      : ''}
                  </small>
                  <small>
                    {r.card.concepts
                      .map((k) => s.concepts.find((c) => c.id === k)?.label)
                      .join(' · ')}
                  </small>
                  <details>
                    <summary>Inspect original sides</summary>
                    <CardFace side={r.card[r.side]} />
                    <CardFace side={r.card[r.side === 'front' ? 'back' : 'front']} />
                  </details>
                </>
              )}
              {a.anchor && <button onClick={() => p.jump(a.anchor!)}>Open attempt source</button>}
            </div>
          </details>
        );
      })}
      {attempts.length > count && (
        <button onClick={() => more(count + 10)}>Show older attempts</button>
      )}
      {attempts.length < s.attempts.length && (
        <small>Some attempts are unavailable because their evidence is restricted.</small>
      )}
    </>
  );
}

export function Evidence(p: SubjectProps) {
  const { subject: s } = p;
  const rows = recommendations(s);
  const [limit, show] = useState(4);
  return (
    <div className="gg-stack">
      {s.mixed ? <Session key={s.mixed.session} p={p} m={s.mixed} /> : <Setup {...p} />}
      <h3>Suggested reviews</h3>
      <small>Only approval changes your schedule. See Review for committed dates.</small>
      {!rows.length && <p>No new suggestions.</p>}
      {rows.slice(0, limit).map(({ a, existing, target, why, priority, due, at }) => (
        <article key={a.id}>
          <h4>{target}</h4>
          <p>{why}</p>
          <small>
            Attempt {a.id.slice(-8)} · Priority {priority.toFixed(2)} · {intervalDays(priority)}{' '}
            days · Proposed {due.slice(0, 10)} UTC
          </small>
          {existing && (
            <small>
              Replaces {existing.due?.slice(0, 10) ?? 'unscheduled'} for this skill only.
            </small>
          )}
          {!existing && !a.concept && (
            <small>Approval creates a dedicated review concept named {target}.</small>
          )}
          <button
            onClick={() => change(p, (draft) => acceptReview(draft, a.id, at), 'Review scheduled.')}
          >
            Approve review
          </button>
        </article>
      ))}
      {rows.length > limit && <button onClick={() => show(limit + 8)}>Show more reviews</button>}
      <History {...p} />
    </div>
  );
}
