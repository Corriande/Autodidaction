import { useEffect, useState } from 'react';
import type { BundleData } from '../domain';
import { environment } from '../app/Environment';
import { appClock } from '../learning/clock';
import { getDueReviews } from '../learning/scheduler';
import { rateAttempt, completeExercise } from '../learning/practice';
import { userError } from './errors';

export function Practice({ data }: { data: BundleData }) {
  const [error, setError] = useState('');
  async function run(action: () => Promise<unknown>) {
    setError('');
    try {
      await action();
    } catch (e) {
      setError(userError(e));
    }
  }
  return (
    <section className="memory-section" aria-label="Saved exercises">
      <h3>Practice</h3>
      <p className="fine">
        Ask in chat to save a numbered exercise, for example “Save exercise 1 on page 9”.
      </p>
      {data.state.practice?.map((item) => (
        <article className="note-card practice-record" key={item.id}>
          <h4>
            Exercise {item.number} · {item.completedAt ? 'Complete' : 'Open'}
          </h4>
          <p>{item.question}</p>
          <button
            onClick={() =>
              void run(() =>
                environment.update((state) => {
                  if (state.book.id !== item.bookId) throw new Error('The textbook changed.');
                  state.reader.pageNumber = item.page;
                }),
              )
            }
          >
            View source page {item.page}
          </button>
          <p className="fine">
            {item.solution
              ? 'Textbook solution linked. Ask to show it when ready.'
              : 'Textbook solution unavailable.'}
          </p>
          {item.attempts.map((attempt, index) => (
            <details key={attempt.id}>
              <summary>
                Attempt {index + 1}
                {attempt.difficulty ? ' · Difficulty ' + attempt.difficulty + '/5' : ''}
              </summary>
              <p>{attempt.answer}</p>
              <label className="stack">
                Your difficulty for attempt {index + 1}
                <select
                  value={attempt.difficulty ?? ''}
                  onChange={(event) => {
                    const value = Number(event.target.value);
                    void run(() => rateAttempt(environment, item.id, attempt.id, value));
                  }}
                >
                  <option disabled value="">
                    Choose rating
                  </option>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n}/5
                    </option>
                  ))}
                </select>
              </label>
            </details>
          ))}
          {!item.completedAt && (
            <button onClick={() => void run(() => completeExercise(environment, item.id))}>
              Mark exercise {item.number} complete
            </button>
          )}
        </article>
      ))}
      {error && (
        <p role="alert" className="inline-error">
          {error}
        </p>
      )}
    </section>
  );
}

export function DueReminder({ data, onReview }: { data: BundleData; onReview: () => void }) {
  const [now, setNow] = useState(appClock.now);
  const [hidden, setHidden] = useState('');
  useEffect(() => {
    const refresh = () => setNow(appClock.now());
    const off = appClock.subscribe(refresh);
    const timer = setInterval(refresh, 30000);
    return () => {
      off();
      clearInterval(timer);
    };
  }, []);
  const first = getDueReviews(data.state.reviews, now)[0];
  if (!first) return null;
  const key = [data.state.book.id, first.id, first.nextReviewAt].join('/');
  if (hidden === key) return null;
  return (
    <div className="tip due-reminder" aria-label="Due review reminder">
      <span>Review due · {first.topic.slice(0, 80)}</span>
      <button
        className="quiet"
        onClick={() => {
          setHidden(key);
          onReview();
        }}
      >
        View due reviews
      </button>
      <button className="quiet" onClick={() => setHidden(key)}>
        Keep studying
      </button>
    </div>
  );
}
