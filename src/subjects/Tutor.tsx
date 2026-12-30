import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { canInspect, practiceAdvice } from './evidence';
import { appClock } from '../learning/clock';
import { MathText } from '../interactive/MathText';
import { tutorRuntime } from '../tutor/runtime';
import { agenda, conceptById } from './concepts';
import { allowed, canonical, type SubjectProps } from './model';
import {
  approveInterpretation,
  buildSubjectRequest,
  subjectLimits,
  type Projection,
} from './subjectRequest';

type Props = SubjectProps & {
  prepare: (filter: string) => void;
  draftCards: (reply: string, notes: string[]) => void;
  prompt?: { text: string; serial: number; concept?: string };
};
type Reply = { question: string; text: string; projection?: Projection };

export function localStudyAnswer(
  { subject: s, anchor }: Pick<SubjectProps, 'subject' | 'anchor'>,
  question: string,
  selected?: string,
  memory = true,
) {
  if (
    /^(what page am i on|where is this (?:passage|page)|which page is this)[?.!]*$/i.test(question)
  ) {
    const source = s.sources.find((t) => t.id === anchor?.source);
    if (!source || !anchor || !allowed(s, anchor)) return 'Open a page or select a sentence first.';
    return (
      source.title +
      (anchor.page
        ? ' · PDF page ' + anchor.page
        : ' · text positions ' + anchor.start + '–' + anchor.end)
    );
  }
  if (
    !/^what (?:do i struggle with|did i struggle with|am i struggling with)(?: (?:most|last time))?[?.!]*$/i.test(
      question,
    )
  )
    return;
  if (!memory) return 'Linked learning is off. I cannot check your practice history.';
  const attempts = s.attempts.filter(
    (a) =>
      canInspect(s, a) &&
      (!selected || (a.concept && canonical(s, a.concept) === selected)) &&
      a.outcome !== 'skipped',
  );
  if (!attempts.length)
    return 'I have no available practice attempts here. Reading or saving a word alone cannot establish a difficulty.';
  const recent = attempts.slice(-3).map((a) => {
    const r = a.cardResult;
    const activity = r
      ? { typed: 'Typed recall', standard: 'Self-assessment', matching: 'Recognition' }[r.mode]
      : 'Practice';
    return [
      activity,
      r?.rating ?? a.outcome,
      a.assisted ? 'with help' : 'without help',
      r && r.errors + ' errors',
    ]
      .filter(Boolean)
      .join(' · ');
  });
  return (
    'Recent attempts (' +
    attempts.length +
    ' available). These results alone cannot establish a recurring difficulty.\n\n' +
    recent.join('\n\n')
  );
}

export function Tutor(props: Props) {
  const version = useSyncExternalStore(tutorRuntime.subscribe, () => tutorRuntime.selectionVersion);
  const { subject, anchor, prompt } = props;
  const [question, setQuestion] = useState('');
  const [memory, enable] = useState(
    () => sessionStorage.getItem('autodidaction:subject:linked') !== 'off',
  );
  useEffect(() => {
    if (prompt) setQuestion(prompt.text);
  }, [prompt]);
  // Changes of authority immediately discard both the result and any unapproved draft.
  return (
    <Discussion
      key={JSON.stringify([subject.id, subject.rev, anchor, version, prompt?.serial])}
      {...props}
      question={question}
      setQuestion={setQuestion}
      memory={memory}
      enable={enable}
    />
  );
}

function Basis({ projection: p, jump }: { projection: Projection; jump: SubjectProps['jump'] }) {
  const context = p.request.subjectContext!;
  const target = p.anchor;
  return (
    <details>
      <summary>Why this suggestion?</summary>
      <div className="gg-stack">
        <small>
          {context.concept ? 'Linked concept · ' + context.concept : 'No single concept selected'}
        </small>
        {context.usageCorrections?.map((v, i) => (
          <p key={i}>Your correction in this passage · {v}</p>
        ))}
        {context.goals.map((title, i) => (
          <p key={i}>Goal · {title}</p>
        ))}
        {!context.observations.length && <small>No earlier observations supplied.</small>}
        {context.observations.map((n, i) => {
          const a = p.basis[i].anchor;
          return (
            <div key={p.basis[i].id}>
              <small>
                {n.corrected ? 'Corrected · ' : ''}
                {n.kind === 'interpretation'
                  ? 'Approved interpretation'
                  : n.kind === 'sentence'
                    ? 'Sentence'
                    : 'Learner note'}{' '}
                · {n.location}
              </small>
              <p>{n.text}</p>
              {a && <button onClick={() => jump(a)}>Open evidence</button>}
            </div>
          );
        })}
        {target && <button onClick={() => jump(target)}>Return to passage</button>}
      </div>
    </details>
  );
}

function Discussion(
  props: Props & {
    question: string;
    setQuestion: (value: string) => void;
    memory: boolean;
    enable: (value: boolean) => void;
  },
) {
  const { subject, question, setQuestion, commit, notify, jump, memory, enable, prompt } = props;
  const [selected, select] = useState(() =>
    prompt?.concept && subject.concepts.some((c) => c.id === prompt.concept)
      ? canonical(subject, prompt.concept)
      : '',
  );
  const [reply, setReply] = useState<Reply>();
  const [draft, edit] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, warn] = useState('');
  const pending = useRef<AbortController | undefined>(undefined);
  useLayoutEffect(() => () => pending.current?.abort(), []);
  function reset() {
    setReply(undefined);
    edit(undefined);
    warn('');
  }
  async function send() {
    const q = question.trim();
    if (!q || pending.current) return;
    const control = new AbortController();
    pending.current = control;
    setBusy(true);
    reset();
    try {
      const why = /^why (?:did|do|would|are) you (?:suggest|recommend|choos|focus)/i.test(q);
      const planner =
        /\b(?:what(?:'s| is|’s)? (?:due|should i (?:practice|study|review))|practice next|review next)\b/i.test(
          q,
        );
      const reading =
        /\bprepare (?:me |us )?(?:to (?:read|study)|for (?:this|the)|this (?:article|passage|text))|\bshow (?:me )?(?:only )?(?:the )?(?:unfamiliar |new |useful )?(?:conjugations|expressions|vocabulary)\b/i.test(
          q,
        );
      const local = localStudyAnswer(props, q, selected, memory);
      if (local) setReply({ question: q, text: local });
      else if (reading && props.source && memory) {
        const filter = /conjugations/i.test(q)
          ? 'Conjugations'
          : /expressions/i.test(q)
            ? 'Expressions'
            : 'All';
        props.prepare(filter);
        setReply({
          question: q,
          text: 'The Prepare panel is ready. Choose Analyze passage to check coverage and compare with this subject. You can read immediately or review individual suggestions before saving.',
        });
      } else if (why && reply?.projection) {
        const context = reply.projection.request.subjectContext!;
        const note = context.observations[0];
        setReply({
          question: q,
          text: note
            ? 'The most relevant observation supplied for ' +
              (context.concept ?? 'this passage') +
              ' was “' +
              note.text +
              '” from ' +
              note.location +
              '. See the evidence below.'
            : 'The previous request had no linked observations. The suggestion was based on the question and any active excerpt.',
          projection: reply.projection,
        });
      } else if (planner && memory) {
        const reviews = agenda(subject, appClock.now()).filter(
          ({ r }) => !selected || canonical(subject, r.concept) === selected,
        );
        const rows = reviews
          .slice(0, 5)
          .map(({ r, due }) =>
            [
              conceptById(subject, r.concept).label,
              r.skill,
              due ? 'due now' : r.due ? 'due ' + r.due.slice(0, 10) : 'unscheduled',
              r.reason,
            ].join(' · '),
          );
        rows.push(...practiceAdvice(subject, selected || undefined));
        setReply({
          question: q,
          text: rows.length
            ? 'Your review plan and proposed next steps.\n\n' + rows.join('\n\n')
            : 'No available review targets here. Add a target in Review.',
        });
      } else {
        const projection = buildSubjectRequest(props, q, selected, memory);
        const result = await tutorRuntime.respond(projection.request, control.signal, subject.id);
        control.signal.throwIfAborted();
        if (result.mapping || result.proposals?.length || result.parts?.length)
          throw Error('The tutor returned an unexpected action. Nothing was saved. Please retry.');
        setReply({ question: q, text: result.message, projection });
      }
      setQuestion('');
    } catch (e) {
      if (!control.signal.aborted)
        warn(e instanceof Error ? e.message : 'The tutor could not respond. Try again.');
    } finally {
      if (pending.current === control) {
        pending.current = undefined;
        setBusy(false);
      }
    }
  }
  const p = reply?.projection;
  return (
    <div className="gg-stack">
      {reply && (
        <article>
          <small>You · {reply.question}</small>
          <MathText text={reply.text} />
          <button onClick={() => props.draftCards(reply.text, p?.basis.map((n) => n.id) ?? [])}>
            Draft cards
          </button>
          {p && (
            <>
              <Basis projection={p} jump={jump} />
              {draft === undefined ? (
                <button onClick={() => edit(reply.text.slice(0, 8000))}>Draft note</button>
              ) : (
                <>
                  <label>
                    Suggested interpretation
                    <textarea
                      value={draft}
                      maxLength={8000}
                      onChange={(e) => edit(e.target.value)}
                    />
                  </label>
                  <small>
                    Approval saves this interpretation with its question and linked evidence in this
                    subject.
                  </small>
                  <div className="gg-row">
                    <button
                      className="primary"
                      disabled={!draft.trim() || busy}
                      onClick={() => {
                        setBusy(true);
                        void commit((s) => approveInterpretation(s, p, draft))
                          .then(() => notify('Interpretation saved to Notes.'))
                          .catch(() => setBusy(false));
                      }}
                    >
                      Approve note
                    </button>
                    <button disabled={busy} onClick={() => edit(undefined)}>
                      Dismiss
                    </button>
                  </div>
                </>
              )}
            </>
          )}
        </article>
      )}
      <form
        className="gg-stack"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <label>
          <input
            type="checkbox"
            checked={memory}
            disabled={busy}
            onChange={(e) => {
              sessionStorage.setItem(
                'autodidaction:subject:linked',
                e.target.checked ? 'on' : 'off',
              );
              enable(e.target.checked);
              reset();
            }}
          />{' '}
          Use linked learning
        </label>
        {memory && (
          <label>
            Tutor concept
            <select
              value={selected}
              onChange={(e) => {
                select(e.target.value);
                reset();
              }}
              disabled={busy}
            >
              <option value="">Use an unambiguous passage link</option>
              {subject.concepts
                .filter((c) => !c.mergedInto)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label} · {c.id.slice(-6)}
                  </option>
                ))}
            </select>
          </label>
        )}
        <label>
          Subject question
          <textarea
            disabled={busy}
            rows={4}
            placeholder="Ask for a hint or a practice idea…"
            value={question}
            maxLength={subjectLimits.question}
            onChange={(e) => setQuestion(e.target.value)}
          />
        </label>
        <small>
          Each question replaces the last reply.{' '}
          {props.anchor ? 'The current passage' : 'Your question'}
          {memory ? ' and relevant approved learning' : ''} will go to the selected tutor. No
          automatic saves.
        </small>
        {error && <p role="alert">{error}</p>}
        {busy && pending.current ? (
          <button
            type="button"
            onClick={() => {
              pending.current?.abort();
              pending.current = undefined;
              setBusy(false);
            }}
          >
            Cancel request
          </button>
        ) : (
          <button className="primary" disabled={busy || !question.trim()}>
            Ask subject tutor
          </button>
        )}
      </form>
    </div>
  );
}
