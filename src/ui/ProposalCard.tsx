import { useEffect, useRef, useState } from 'react';
import { environment } from '../app/Environment';
import { ConsentService } from '../learning/consent';
import type { Draft, Proposal } from '../learning/proposalSchema';
import { createHighlightCrop } from '../reader/crop';
import { bytesToImageDataUrl } from '../tutor/context';
import { userError } from './errors';

const consent = new ConsentService(environment);
const labels = {
  'learning-note': 'note',
  preference: 'preference',
  highlight: 'highlight',
  review: 'review',
};
const statusLabels = {
  suggested: 'Suggested',
  deferred: 'Deferred',
  dismissed: 'Dismissed',
  saved: 'Saved',
};
interface Props {
  messageId: string;
  proposal: Proposal;
  onInspect: (type: string, id: string) => void;
}

// A revision gets its own editor and preview. Never carry edits or an image over to a different scope.
export function ProposalCard(props: Props) {
  const { bookId, id, revision } = props.proposal;
  return <Revision key={bookId + ':' + id + ':' + revision} {...props} />;
}

function Revision({ messageId, proposal, onInspect }: Props) {
  const { draft, id, status, revision, recordId } = proposal;
  const [edit, setEdit] = useState<Draft>();
  const [error, setError] = useState('');
  const [preview, setPreview] = useState('');
  const [busy, setBusy] = useState(false);
  const card = useRef<HTMLElement>(null);
  const active = status === 'suggested' || status === 'deferred';
  const action = 'action' in draft ? draft.action : undefined;
  const label = labels[draft.type];
  const reader = environment.getSnapshot().reader;
  const region = draft.type === 'highlight' ? draft.region : undefined;
  const page = draft.type === 'highlight' ? draft.pageNumber : proposal.pageNumber;
  const pages =
    draft.type === 'learning-note'
      ? draft.suggestedSourcePages
      : draft.type === 'review'
        ? draft.sourcePages
        : undefined;
  const evidence = pages?.length ? pages.join(', ') : String(page);

  // Limit source rendering on reload to visible, actionable previews. Nothing is saved here.
  const regionKey = JSON.stringify(region);
  useEffect(() => {
    if (!active || !regionKey || !reader || reader.book.id !== proposal.bookId) return;
    let disposed = false;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || disposed) return;
      observer.disconnect();
      void createHighlightCrop(reader, page, JSON.parse(regionKey)).then(
        (crop) => {
          if (!disposed) setPreview(bytesToImageDataUrl(crop.bytes));
        },
        () => {
          if (!disposed)
            setError(
              'Unable to preview this region. Draw the highlight on the original page instead.',
            );
        },
      );
    });
    observer.observe(card.current!);
    return () => {
      disposed = true;
      observer.disconnect();
    };
  }, [active, regionKey, page, reader, proposal.bookId]);

  async function perform(operation: 'accept' | 'revise' | 'defer' | 'dismiss') {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (operation === 'revise') {
        if (edit) await consent.revise(messageId, id, revision, edit);
      } else await consent[operation](messageId, id, revision);
      setEdit(undefined);
    } catch (e) {
      setError(userError(e));
    } finally {
      setBusy(false);
    }
  }

  const state = environment.getSnapshot().data?.state;
  const records =
    draft.type === 'highlight'
      ? state?.highlights
      : draft.type === 'learning-note'
        ? state?.notes
        : draft.type === 'review'
          ? state?.reviews
          : state?.preferences;
  const saved = status === 'saved' && recordId && records?.some((r) => r.id === recordId);
  const target = proposal.targetVersion;
  return (
    <section
      ref={card}
      className="proposal-card"
      data-status={status}
      data-proposal-id={id}
      aria-label={label + ' proposal'}
    >
      <strong role="status">
        {status === 'saved' && action === 'delete' ? 'Deleted' : statusLabels[status]} ·{' '}
        {active && action ? action + ' ' : ''}
        {label}
      </strong>
      <div className="fine">
        Page {evidence} · Revision {revision}
      </div>
      {active && target && (
        <p>
          Original {label} · {target.title && <b>{target.title} · </b>}
          {target.text}
        </p>
      )}
      {draft.type === 'highlight' &&
        active &&
        (preview ? (
          <img
            className="highlight-crop"
            alt={'Original PDF preview on page ' + page}
            src={preview}
          />
        ) : (
          !error && <p role="status">Preparing source preview…</p>
        ))}
      {edit ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void perform('revise');
          }}
        >
          {edit.type === 'learning-note' && (
            <>
              <label className="stack">
                Revised title
                <input
                  value={edit.title ?? ''}
                  maxLength={500}
                  onChange={(e) => setEdit({ ...edit, title: e.target.value })}
                />
              </label>
              <label className="stack">
                Revised note
                <textarea
                  required
                  autoFocus
                  value={edit.body}
                  maxLength={20000}
                  onChange={(e) => setEdit({ ...edit, body: e.target.value })}
                />
              </label>
            </>
          )}
          {edit.type === 'preference' && (
            <label className="stack">
              Revised preference
              <textarea
                autoFocus
                required
                maxLength={2000}
                value={edit.text}
                onChange={(e) => setEdit({ ...edit, text: e.target.value })}
              />
            </label>
          )}
          {edit.type === 'review' && (
            <>
              <label className="stack">
                Revised topic
                <input
                  required
                  autoFocus
                  maxLength={500}
                  value={edit.topic}
                  onChange={(e) => setEdit({ ...edit, topic: e.target.value })}
                />
              </label>
              <label className="stack">
                Revised reason
                <textarea
                  required
                  maxLength={5000}
                  value={edit.reason}
                  onChange={(e) => setEdit({ ...edit, reason: e.target.value })}
                />
              </label>
              <label className="stack">
                Revised priority
                <input
                  type="number"
                  min="0"
                  max="1"
                  step="any"
                  required
                  defaultValue={edit.priority}
                  onChange={(e) => setEdit({ ...edit, priority: Number(e.target.value) })}
                />
              </label>
            </>
          )}
          {edit.type === 'highlight' && (
            <>
              <label className="stack">
                Revised highlight note
                <textarea
                  autoFocus
                  maxLength={20000}
                  value={edit.note ?? ''}
                  onChange={(e) => setEdit({ ...edit, note: e.target.value })}
                />
              </label>
              <details>
                <summary>Adjust region as fractions of the page</summary>
                {(['x', 'y', 'width', 'height'] as const).map((k) => (
                  <label key={k} className="stack">
                    {k}
                    <input
                      required
                      type="number"
                      min={0}
                      max={1}
                      step="any"
                      defaultValue={edit.region[k]}
                      onChange={(e) =>
                        setEdit({
                          ...edit,
                          region: { ...edit.region, [k]: Number(e.target.value) },
                        })
                      }
                    />
                  </label>
                ))}
              </details>
            </>
          )}
          <div className="button-row">
            <button className="primary" disabled={busy}>
              Preview revision
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setEdit(undefined);
                setError('');
              }}
            >
              Cancel revision
            </button>
          </div>
        </form>
      ) : (
        <>
          {draft.type === 'learning-note' && draft.title && <b>{draft.title}</b>}
          {draft.type === 'review' && (
            <b>
              {draft.topic} · Priority {draft.priority}
            </b>
          )}
          <p>
            {draft.type === 'learning-note'
              ? draft.body
              : draft.type === 'review'
                ? draft.reason
                : draft.type === 'preference'
                  ? draft.text
                  : draft.note}
          </p>
          {active && <small>{proposal.reason}</small>}
          {active && (
            <div className="button-row">
              <button
                className="primary"
                disabled={busy || (!!region && !preview)}
                onClick={() => void perform('accept')}
              >
                Accept
              </button>
              {action !== 'delete' && (
                <button disabled={busy} onClick={() => setEdit(draft)}>
                  Revise
                </button>
              )}
              {status !== 'deferred' && (
                <button disabled={busy} onClick={() => void perform('defer')}>
                  Defer
                </button>
              )}
              <button disabled={busy} onClick={() => void perform('dismiss')}>
                Dismiss
              </button>
            </div>
          )}
          {status === 'saved' &&
            action !== 'delete' &&
            (saved && recordId ? (
              <button className="quiet" onClick={() => onInspect(draft.type, recordId)}>
                View saved {label}
              </button>
            ) : (
              <small>Record no longer available.</small>
            ))}
        </>
      )}
      {error && (
        <p role="alert" className="inline-error">
          {error}
        </p>
      )}
    </section>
  );
}
