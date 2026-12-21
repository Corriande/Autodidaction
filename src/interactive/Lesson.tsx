import {
  Component as Boundary,
  Suspense,
  lazy,
  memo,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { ChatMessage } from '../domain';
import { environment } from '../app/Environment';
import { findChatAnswer } from '../learning/ChatRepository';
import { MathText } from './MathText';
import type { Component, Interaction } from './contracts';
import './lesson.css';

const Plane = lazy(() => import('./Plane'));
const Chart = lazy(() => import('./ChartView'));
class LessonBoundary extends Boundary<{ children: ReactNode; fallback: string }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <p role="status">Cannot render this activity. {this.props.fallback}</p>
    ) : (
      this.props.children
    );
  }
}
export type Submit = (
  id: string,
  attempt: number,
  choice: { answer?: string; values?: Record<string, number> },
) => void;
type Props = {
  component: Component;
  latest?: Interaction;
  pending: boolean;
  busy: boolean;
  submit: Submit;
};
function Question({ component: c, latest, pending, busy, submit }: Props) {
  const [selected, select] = useState(''),
    [again, retry] = useState(false);
  if (c.spec.kind !== 'quiz') return null;
  const submitted = !!latest && !again;
  return (
    <form
      className="activity-quiz"
      onSubmit={(ev) => {
        ev.preventDefault();
        if (!submitted && selected && !busy && !pending)
          submit(c.id, (latest?.attempt ?? 0) + 1, { answer: selected });
      }}
    >
      <fieldset disabled={submitted || busy || pending}>
        <legend>
          <MathText inline text={c.spec.data.question} />
        </legend>
        {c.spec.data.options.map((o) => (
          <label key={o.id}>
            <input
              type="radio"
              name={c.id}
              value={o.id}
              checked={(submitted ? latest?.answer : selected) === o.id}
              onChange={() => select(o.id)}
            />
            <span>
              <MathText inline text={o.label} />
            </span>
          </label>
        ))}
      </fieldset>
      {submitted ? (
        <>
          <p role="status">
            Answer submitted · attempt {latest.attempt}
            {pending ? ' · awaiting feedback' : ''}
          </p>
          {!pending && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                retry(true);
                select('');
              }}
            >
              Try again
            </button>
          )}
        </>
      ) : (
        <button type="submit" disabled={busy || pending || !selected}>
          Submit answer
        </button>
      )}
    </form>
  );
}

function Visual({ component: c, latest, pending, busy, submit }: Props) {
  const mount = useRef<HTMLDivElement>(null),
    [near, setNear] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), {
      rootMargin: '650px',
    });
    io.observe(mount.current!);
    return () => io.disconnect();
  }, []);
  const s = c.spec;
  if (s.kind === 'quiz') return null;
  const onDiscuss = (values: Record<string, number>) =>
    submit(c.id, (latest?.attempt ?? 0) + 1, { values });
  const props = { initial: latest?.values, disabled: busy || pending, onDiscuss };
  const description =
    s.kind === 'plot'
      ? s.data.functions.map((f) => f.expression).join(', ')
      : s.kind === 'geometry'
        ? (s.data.title ?? 'Geometry')
        : s.data.title + ' · ' + s.data.data.length + ' data points';
  return (
    <div ref={mount} className="visual-mount">
      {near ? (
        <LessonBoundary fallback={description}>
          <Suspense fallback={<p role="status">Loading {description}…</p>}>
            {s.kind === 'chart' ? (
              <Chart spec={s.data} {...props} />
            ) : (
              <Plane spec={s.data} {...props} />
            )}
          </Suspense>
        </LessonBoundary>
      ) : (
        <p>{description}</p>
      )}
      {latest && (
        <small>
          Shared with tutor ·{' '}
          {Object.entries(latest.values ?? {})
            .map(([k, v]) => k + ' = ' + v)
            .join(', ') || 'current view'}
          {pending ? ' · awaiting feedback' : ''}
        </small>
      )}
    </div>
  );
}

function Activity(props: Props) {
  const { component: c, latest } = props;
  return (
    <section className="learning-component" data-kind={c.spec.kind} data-component-id={c.id}>
      <div className="activity-meta">
        <span>
          {c.practiceId
            ? 'Textbook exercise'
            : c.spec.kind === 'chart'
              ? 'Data chart'
              : 'Illustrative activity'}
        </span>
        <button
          type="button"
          className="quiet"
          aria-label={'Open source page ' + c.page}
          onClick={() =>
            void environment
              .update((state) => {
                if (c.bookId !== state.book.id) throw Error('The source book changed.');
                state.reader.pageNumber = c.page;
              })
              .catch(environment.error)
          }
        >
          PDF p. {c.page}
        </button>
      </div>
      {c.spec.kind === 'quiz' ? (
        <Question key={latest?.id ?? 'new'} {...props} />
      ) : (
        <Visual {...props} />
      )}
    </section>
  );
}
// Snapshot writes clone the archive. Stable component identities keep live boards intact.
const StableActivity = memo(
  Activity,
  (p, q) =>
    p.busy === q.busy &&
    p.pending === q.pending &&
    p.submit === q.submit &&
    JSON.stringify(p.component) === JSON.stringify(q.component) &&
    p.latest?.id === q.latest?.id,
);
export function MessageContent({
  message,
  chat,
  busy,
  submit,
}: {
  message: ChatMessage;
  chat: ChatMessage[];
  busy: boolean;
  submit: Submit;
}) {
  if (!message.parts) return <MathText text={message.content} />;
  return (
    <>
      {message.parts.map((p, i) => {
        if (p.kind === 'text') return <MathText key={i} text={p.text} />;
        const last = [...chat].reverse().find((m) => m.interaction?.componentId === p.id);
        return (
          <StableActivity
            key={p.id}
            component={p}
            latest={last?.interaction}
            pending={!!last && !findChatAnswer(chat, last.id)}
            busy={busy}
            submit={submit}
          />
        );
      })}
    </>
  );
}
