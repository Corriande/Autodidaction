import { useEffect, useRef, useState } from 'react';
import type { Region } from '../domain';
import type { PdfReader } from '../reader/PdfReader';
import { bytesToImageDataUrl } from '../tutor/context';
import { highlightRepository } from './HighlightsPanel';
import { userError } from './errors';

type Prepared = Awaited<ReturnType<typeof highlightRepository.prepare>>;

export function ConfirmHighlight({
  reader,
  page,
  region,
  onCancel,
  onSaved,
}: {
  reader: PdfReader;
  page: number;
  region: Region;
  onCancel: () => void;
  onSaved: (id: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<{ image: string; save: Prepared['save'] }>();
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    let disposed = false;
    setDraft(undefined);
    setError('');
    setNote('');
    void highlightRepository
      .prepare(page, region, reader)
      .then(({ preview, save }) => {
        if (!disposed) setDraft({ image: bytesToImageDataUrl(preview), save });
      })
      .catch((e) => {
        if (!disposed) setError(userError(e));
      });
    return () => {
      disposed = true;
      element.close();
    };
  }, [reader, page, region]);

  async function save() {
    if (!draft || saving) return;
    setSaving(true);
    setError('');
    try {
      const highlight = await draft.save(note);
      onSaved(highlight.id);
    } catch (e) {
      setError(userError(e));
      setSaving(false);
    }
  }

  return (
    <dialog
      className="highlight-confirm"
      aria-labelledby="highlight-confirm-heading"
      ref={dialog}
      onCancel={(event) => {
        event.preventDefault();
        if (!saving) onCancel();
      }}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <h2 id="highlight-confirm-heading">Highlight on page {page}</h2>
        {draft ? (
          <img
            className="highlight-crop"
            src={draft.image}
            alt="Selected region of the original PDF"
          />
        ) : (
          !error && <p role="status">Preparing preview…</p>
        )}
        <label className="stack">
          Highlight note (optional)
          <textarea
            value={note}
            disabled={saving}
            maxLength={20000}
            onChange={(event) => setNote(event.target.value)}
          />
        </label>
        {error && (
          <p className="inline-error" role="alert">
            {error}
          </p>
        )}
        <div className="button-row">
          <button type="button" onClick={onCancel} disabled={saving}>
            Cancel
          </button>
          <button className="primary" type="submit" disabled={!draft || saving}>
            {saving ? 'Saving…' : 'Save highlight'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
