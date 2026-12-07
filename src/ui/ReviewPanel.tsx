import { useEffect, useState } from 'react';
import {
  ReviewReassessmentProposalSchema,
  type BundleData,
  type ReviewProposal,
  type ReviewReassessmentProposal,
  type ReviewItem,
  type TutorRequest,
} from '../domain';
import { environment } from '../app/Environment';
import { ReviewRepository } from '../learning/ReviewRepository';
import { appClock } from '../learning/clock';
import { chatService } from '../learning/chat';
import { buildReviewContext } from '../tutor/context';
import { userError } from './errors';
const reviews = new ReviewRepository(environment, appClock.now);
const date = (value: string) =>
  new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
export function ReviewPanel({
  data,
  highlightId,
  onShowTutor,
}: {
  data: BundleData;
  highlightId?: string;
  onShowTutor: (id?: string) => void;
}) {
  const [now, setNow] = useState(appClock.now),
    [draft, setDraft] = useState<ReviewProposal>(),
    [editing, setEditing] = useState<string>(),
    [active, setActive] = useState<string>(),
    [evidence, setEvidence] = useState<TutorRequest['reviewContext']>(),
    [practice, setPractice] = useState(''),
    [answer, setAnswer] = useState(''),
    [reassessment, setReassessment] = useState<ReviewReassessmentProposal>(),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    const refresh = () => setNow(appClock.now());
    const off = appClock.subscribe(refresh);
    const timer = setInterval(refresh, 30000);
    return () => {
      off();
      clearInterval(timer);
    };
  }, []);
  const due = reviews.due(now),
    dueIds = new Set(due.map((r) => r.id));
  const ordered = [
    ...due,
    ...data.state.reviews
      .filter((item) => !dueIds.has(item.id))
      .sort(
        (a, b) =>
          (a.nextReviewAt ?? '9999').localeCompare(b.nextReviewAt ?? '9999') ||
          b.priority - a.priority ||
          a.id.localeCompare(b.id),
      ),
  ];
  const activeItem = data.state.reviews.find((r) => r.id === active);
  async function action(run: () => Promise<unknown>) {
    setBusy(true);
    setError('');
    try {
      await run();
    } catch (e) {
      setError(userError(e));
    } finally {
      setBusy(false);
    }
  }
  function manual() {
    setEditing(undefined);
    setDraft(reviews.manualDraft(highlightId));
  }
  async function propose() {
    const response = await chatService.send('What should I review from this discussion?', {
      purpose: 'review-proposal',
      highlightId,
    });
    const proposal = response.proposals?.find((p) => p.type === 'review');
    if (!proposal)
      throw new Error(
        'The tutor did not return a valid review proposal. You can add one manually.',
      );
    setDraft(reviews.draftFromProposal(proposal));
    setEditing(undefined);
  }
  function edit(item: ReviewItem) {
    setEditing(item.id);
    setDraft({
      type: 'review',
      topic: item.topic,
      priority: item.priority,
      reason: item.reason,
      sourcePages: item.sourcePages,
      relatedHighlightIds: item.relatedHighlightIds,
      relatedNoteIds: item.relatedNoteIds,
      relatedChatMessageIds: item.relatedChatMessageIds,
    });
  }
  async function start(item: ReviewItem) {
    const reader = environment.getSnapshot().reader;
    if (!reader) return;
    setActive(item.id);
    setReassessment(undefined);
    setAnswer('');
    setPractice('');
    setEvidence(await buildReviewContext(data, reader, item.id));
    await environment.update((s) => {
      s.reader.pageNumber = item.sourcePages[0];
    });
    const response = await chatService.send(`Practice review: ${item.topic}`, {
      purpose: 'review-practice',
      reviewId: item.id,
    });
    setPractice(response.message);
  }
  async function assess() {
    if (!activeItem) return;
    const response = await chatService.send(`My review answer: ${answer.trim()}`, {
      purpose: 'review-reassessment',
      reviewId: activeItem.id,
    });
    const proposal = response.proposals?.find((p) => p.type === 'review-reassessment');
    if (!proposal)
      throw new Error('No valid reassessment was returned. The review schedule has not changed.');
    setReassessment(ReviewReassessmentProposalSchema.parse(proposal));
  }
  return (
    <section className="memory-section">
      <span className="eyebrow">RETURN TO THE SOURCE</span>
      <h3>
        Review{' '}
        <span className="count" data-testid="due-count">
          {due.length} due
        </span>
      </h3>
      <p className="fine">
        Priority means worth reviewing soon. It does not measure mastery. Dates follow a fixed
        priority-to-interval rule.
      </p>
      <div className="button-row">
        <button disabled={busy} onClick={manual}>
          Manual review
        </button>
        <button disabled={busy} onClick={() => void action(propose)}>
          Suggest review
        </button>
      </div>
      {draft && (
        <form
          className="note-draft review-draft"
          onSubmit={(e) => {
            e.preventDefault();
            void action(async () => {
              if (editing) await reviews.update(editing, draft);
              else await reviews.create(draft);
              setDraft(undefined);
              setEditing(undefined);
            });
          }}
        >
          <span className="eyebrow">REVIEW PROPOSAL · NOT SAVED</span>
          <label className="stack">
            Review topic
            <input
              aria-label="Review topic"
              value={draft.topic}
              onChange={(e) => setDraft({ ...draft, topic: e.target.value })}
              maxLength={500}
            />
          </label>
          <label className="stack">
            Review priority
            <input
              aria-label="Review priority"
              type="number"
              min="0"
              max="1"
              step=".01"
              value={draft.priority}
              onChange={(e) => setDraft({ ...draft, priority: Number(e.target.value) })}
            />
          </label>
          <label className="stack">
            Review reason
            <textarea
              aria-label="Review reason"
              value={draft.reason}
              onChange={(e) => setDraft({ ...draft, reason: e.target.value })}
              maxLength={5000}
            />
          </label>
          <p className="fine">
            Source pages: {draft.sourcePages.join(', ')}. The app assigns the next date when you
            save.
          </p>
          <div className="button-row">
            <button type="submit" className="primary" disabled={busy}>
              Save review
            </button>
            <button type="button" onClick={() => setDraft(undefined)}>
              Cancel review proposal
            </button>
          </div>
        </form>
      )}
      {error && (
        <p className="inline-error" role="alert">
          {error}
        </p>
      )}
      {ordered.map((item) => (
        <article className="review-card" data-review-id={item.id} key={item.id}>
          <div className="section-label">
            <h4>{item.topic}</h4>
            {dueIds.has(item.id) && <span className="pill due">Due now</span>}
          </div>
          <p className="fine">
            Priority <strong>{item.priority.toFixed(2)}</strong> · Reviewed {item.reviewCount}{' '}
            {item.reviewCount === 1 ? 'time' : 'times'}
          </p>
          <p className="review-reason">{item.reason}</p>
          {item.nextReviewAt ? (
            <p className="fine">
              Next:{' '}
              <time data-testid="next-review" dateTime={item.nextReviewAt}>
                {date(item.nextReviewAt)}
              </time>
            </p>
          ) : (
            <p className="fine">Unscheduled · kept for reference</p>
          )}
          <div className="button-row">
            <button disabled={busy} onClick={() => void action(() => start(item))}>
              {dueIds.has(item.id) ? 'Start review' : 'Practice early'}
            </button>
            <button className="quiet" onClick={() => edit(item)}>
              Edit review
            </button>
            <button
              className="quiet"
              disabled={busy}
              onClick={() =>
                void action(async () => {
                  await reviews.delete(item.id);
                  if (active === item.id) {
                    setActive(undefined);
                    setEvidence(undefined);
                  }
                })
              }
            >
              Delete review
            </button>
          </div>
          {!!item.history?.length && (
            <details>
              <summary>Review history ({item.history.length})</summary>
              {item.history.map((event, i) => (
                <p className="fine" key={i}>
                  <time dateTime={event.reviewedAt}>{date(event.reviewedAt)}</time> ·{' '}
                  {event.previousPriority.toFixed(2)} → {event.priority.toFixed(2)}
                  <br />
                  {event.reason}
                </p>
              ))}
            </details>
          )}
        </article>
      ))}
      {activeItem && (
        <div className="review-session">
          <h4>Reviewing: {activeItem.topic}</h4>
          {evidence && (
            <details className="review-evidence" open>
              <summary>Original source & related learning</summary>
              {evidence.pages.map((page) => (
                <div key={page.pageNumber}>
                  <button
                    className="quiet"
                    onClick={() =>
                      void environment
                        .update((s) => {
                          s.reader.pageNumber = page.pageNumber;
                        })
                        .catch(environment.error)
                    }
                  >
                    Review source page {page.pageNumber}
                  </button>
                  <p className="source-excerpt">{page.text}</p>
                </div>
              ))}
              {evidence.highlights.map((h) => (
                <figure key={h.highlight.id}>
                  <img
                    className="highlight-crop"
                    alt="Review original highlight crop"
                    src={h.image}
                  />
                  <figcaption>{h.highlight.userNote}</figcaption>
                </figure>
              ))}
              {evidence.notes.map((note) => (
                <p key={note.id} className="evidence-note">
                  <strong>{note.title || 'Learning note'}</strong>
                  <br />
                  {note.body}
                </p>
              ))}
              {evidence.chat.map((message) => (
                <button
                  key={message.id}
                  className="evidence-chat"
                  onClick={() => onShowTutor(message.id)}
                >
                  {message.role}: {message.content}
                </button>
              ))}
            </details>
          )}
          {practice && <p className="practice-prompt">{practice}</p>}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void action(assess);
            }}
          >
            <label className="stack">
              Review answer
              <textarea
                aria-label="Review answer"
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                maxLength={15000}
              />
            </label>
            <button type="submit" disabled={busy || !answer.trim() || !practice}>
              Assess answer
            </button>
          </form>
          {reassessment && (
            <div className="reassessment">
              <h4>Proposed next priority</h4>
              <label className="stack">
                Reassessment priority
                <input
                  aria-label="Reassessment priority"
                  type="number"
                  min="0"
                  max="1"
                  step=".01"
                  value={reassessment.priority}
                  onChange={(e) =>
                    setReassessment({
                      ...reassessment,
                      priority: Number(e.target.value),
                    })
                  }
                />
              </label>
              <label className="stack">
                Reassessment reason
                <textarea
                  aria-label="Reassessment reason"
                  value={reassessment.reason}
                  onChange={(e) => setReassessment({ ...reassessment, reason: e.target.value })}
                />
              </label>
              <button
                className="primary"
                disabled={busy}
                onClick={() =>
                  void action(async () => {
                    await reviews.reassess(activeItem.id, reassessment);
                    setActive(undefined);
                    setEvidence(undefined);
                    setReassessment(undefined);
                  })
                }
              >
                Accept reassessment
              </button>
              <p className="fine">Accepting records this review and computes its next date.</p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
