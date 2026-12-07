import { useState } from 'react';
import type { BundleData, LearningNote } from '../domain';
import { environment } from '../app/Environment';
import { LearningNotesRepository, type NoteInput } from '../learning/LearningNotesRepository';
import { chatService } from '../learning/chat';
import { userError } from './errors';
const notes = new LearningNotesRepository(environment);
export function NotesPanel({
  data,
  highlightId,
  onHighlight,
  onShowTutor,
}: {
  data: BundleData;
  highlightId?: string;
  onHighlight: (id: string) => void;
  onShowTutor: (messageId?: string) => void;
}) {
  const [draft, setDraft] = useState<NoteInput>(),
    [editing, setEditing] = useState<string>(),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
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
  async function propose() {
    const response = await chatService.send('Save what we just figured out.', {
      purpose: 'note',
      highlightId,
    });
    const proposal = response.proposals?.find((p) => p.type === 'learning-note');
    if (!proposal)
      throw new Error('The tutor did not return a valid note draft. You can write a manual note.');
    setDraft(notes.draftFromProposal(proposal));
    setEditing(undefined);
  }
  function edit(note: LearningNote) {
    setEditing(note.id);
    setDraft({
      title: note.title,
      body: note.body,
      sourcePages: note.sourcePages,
      chatMessageIds: note.chatMessageIds,
      highlightIds: note.highlightIds,
    });
  }
  async function go(page: number) {
    await environment.update((s) => {
      s.reader.pageNumber = page;
    });
    document
      .querySelector('.reader-toolbar')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  return (
    <section className="memory-section">
      <span className="eyebrow">KEEP WHAT CLICKS</span>
      <h3>
        Learning notes <span className="count">{data.state.notes.length}</span>
      </h3>
      <p className="fine">
        Deliberate insights, in your words. AI drafts are saved only after you accept them.
      </p>
      <div className="button-row">
        <button
          disabled={busy}
          onClick={() => {
            setError('');
            setEditing(undefined);
            setDraft({
              title: '',
              body: '',
              sourcePages: [data.state.reader.pageNumber],
              highlightIds: highlightId ? [highlightId] : [],
            });
          }}
        >
          Manual note
        </button>
        <button disabled={busy} onClick={() => void action(propose)}>
          Draft learning note
        </button>
      </div>
      {draft && (
        <form
          className="note-draft"
          onSubmit={(e) => {
            e.preventDefault();
            void action(async () => {
              if (editing) await notes.update(editing, draft);
              else await notes.create(draft);
              setDraft(undefined);
              setEditing(undefined);
            });
          }}
        >
          <span className="eyebrow">{editing ? 'EDIT NOTE' : 'EDITABLE DRAFT · NOT SAVED'}</span>
          <label className="stack">
            Note title
            <input
              aria-label="Note title"
              value={draft.title ?? ''}
              maxLength={500}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            />
          </label>
          <label className="stack">
            Learning note
            <textarea
              aria-label="Learning note"
              value={draft.body}
              maxLength={20000}
              onChange={(e) => setDraft({ ...draft, body: e.target.value })}
            />
          </label>
          <p className="fine">
            Sources: {(draft.sourcePages ?? []).map((p) => `p. ${p}`).join(', ') || 'None'} ·{' '}
            {draft.chatMessageIds?.length ?? 0} chat references · {draft.highlightIds?.length ?? 0}{' '}
            highlights
          </p>
          <div className="button-row">
            <button type="submit" className="primary" disabled={busy || !draft.body.trim()}>
              Save learning note
            </button>
            <button
              type="button"
              onClick={() => {
                setDraft(undefined);
                setEditing(undefined);
              }}
            >
              Cancel draft
            </button>
          </div>
        </form>
      )}
      {error && (
        <p className="inline-error" role="alert">
          {error}
        </p>
      )}
      {data.state.notes.map((note) => (
        <article key={note.id} className="learning-note-card" data-note-id={note.id}>
          <h4>{note.title?.trim() || 'Learning note'}</h4>
          <p className="note-body">{note.body}</p>
          <div className="provenance">
            {note.sourcePages?.map((p) => (
              <button
                key={p}
                aria-label={`Note source page ${p}`}
                onClick={() => void action(() => go(p))}
              >
                Page {p}
              </button>
            ))}
            {note.highlightIds?.map((id) => (
              <button key={id} onClick={() => onHighlight(id)}>
                View note highlight
              </button>
            ))}
            {!!note.chatMessageIds?.length && (
              <button onClick={() => onShowTutor(note.chatMessageIds?.[0])}>
                View note conversation
              </button>
            )}
          </div>
          <div className="button-row">
            <button className="quiet" onClick={() => edit(note)}>
              Edit note
            </button>
            <button
              className="quiet"
              disabled={busy}
              onClick={() => void action(() => notes.delete(note.id))}
            >
              Delete note
            </button>
            <button
              className="quiet"
              disabled={busy}
              onClick={() =>
                void action(async () => {
                  await chatService.send(
                    `Help me revisit my note: ${note.title?.trim() || 'Learning note'}`,
                    { noteIds: [note.id] },
                  );
                  onShowTutor();
                })
              }
            >
              Discuss note
            </button>
          </div>
        </article>
      ))}
    </section>
  );
}
