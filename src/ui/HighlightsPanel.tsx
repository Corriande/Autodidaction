import { useEffect, useState } from 'react';
import type { BundleData } from '../domain';
import { environment } from '../app/Environment';
import { HighlightRepository } from '../learning/HighlightRepository';
import { prepareTurn } from '../tutor/prepareTurn';
import { bytesToImageDataUrl } from '../tutor/context';
import { tutorRuntime } from '../tutor/runtime';
import { chatService } from '../learning/chat';
import { userError } from './errors';
export const highlightRepository = new HighlightRepository(environment);
export function HighlightsPanel({
  data,
  selectedId,
  onSelect,
  onShowTutor,
}: {
  data: BundleData;
  selectedId?: string;
  onSelect: (id: string) => void;
  onShowTutor: () => void;
}) {
  const chosen = data.state.highlights.find((h) => h.id === selectedId) ?? data.state.highlights[0];
  const [note, setNote] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    setNote(chosen?.userNote ?? '');
    setError('');
  }, [chosen?.id, chosen?.userNote]);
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
  async function describe() {
    const reader = environment.getSnapshot().reader;
    if (!reader || !chosen) return;
    const selection = tutorRuntime.selectionVersion;
    const { request } = await prepareTurn(
      {
        data,
        reader,
        userMessage: 'Describe this source highlight.',
        highlightId: chosen.id,
        purpose: 'highlight-description',
      },
      tutorRuntime.getCapabilities().vision,
    );
    if (selection !== tutorRuntime.selectionVersion)
      throw new Error('The tutor changed. Request the description again.');
    const response = await tutorRuntime.respond(request);
    if (environment.getSnapshot().reader !== reader) throw new Error('The textbook changed.');
    await highlightRepository.update(chosen.id, {
      aiDescription: response.message,
    });
  }
  return (
    <section className="memory-section">
      <span className="eyebrow">THE ORIGINAL SOURCE</span>
      <h3>
        Highlights <span className="count">{data.state.highlights.length}</span>
      </h3>
      {!chosen ? (
        <p className="fine">
          Choose Draw highlight above the page, then drag a rectangle around a passage, equation, or
          diagram.
        </p>
      ) : (
        <>
          <div className="button-row">
            {data.state.highlights.map((h, i) => (
              <button key={h.id} aria-pressed={h.id === chosen.id} onClick={() => onSelect(h.id)}>
                Highlight {i + 1} · p. {h.pageNumber}
              </button>
            ))}
          </div>
          <article className="highlight-card" data-highlight-id={chosen.id}>
            <img
              className="highlight-crop"
              alt="Original highlight crop"
              src={bytesToImageDataUrl(data.assets[chosen.assetId])}
            />
            <p className="fine">Original PDF crop · Page {chosen.pageNumber}</p>
            {chosen.extractedText && (
              <details>
                <summary>Extracted text</summary>
                <p className="extracted-text">{chosen.extractedText}</p>
              </details>
            )}
            {chosen.aiDescription && (
              <div className="derived-description">
                <span className="eyebrow">AI-DERIVED DESCRIPTION</span>
                <p>{chosen.aiDescription}</p>
              </div>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void action(() => highlightRepository.update(chosen.id, { userNote: note }));
              }}
            >
              <label className="stack">
                Highlight note
                <textarea
                  aria-label="Highlight note"
                  value={note}
                  maxLength={20000}
                  onChange={(e) => setNote(e.target.value)}
                />
              </label>
              <button type="submit" disabled={busy}>
                Save highlight note
              </button>
            </form>
            <div className="button-row">
              <button
                disabled={busy}
                onClick={() =>
                  void action(async () => {
                    await chatService.send('Why is this step necessary?', {
                      highlightId: chosen.id,
                    });
                    onShowTutor();
                  })
                }
              >
                Ask tutor about highlight
              </button>
              <button disabled={busy} onClick={() => void action(describe)}>
                Describe highlight
              </button>
              <button
                disabled={busy}
                className="quiet"
                onClick={() => void action(() => highlightRepository.delete(chosen.id))}
              >
                Delete highlight
              </button>
            </div>
          </article>
        </>
      )}
      {error && (
        <p className="inline-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
