import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { BookOpen, ArrowUpRight, ChevronLeft, ChevronRight, Minus, Plus } from 'lucide-react';
import { environment } from '../app/Environment';
import { PdfView } from './PdfView';
import { SourcePanel } from './SourcePanel';
import { TutorPanel } from './TutorPanel';
import { HighlightsPanel, highlightRepository } from './HighlightsPanel';
import type { Region } from '../domain';
import { ReviewPanel } from './ReviewPanel';
import { NotesPanel } from './NotesPanel';
import { PreferencesPanel } from './PreferencesPanel';
import { exportBundle, importBundle } from '../bundle/bundle';
import { downloadFile } from '../bundle/download';
export function App() {
  const snapshot = useSyncExternalStore(environment.subscribe, environment.getSnapshot);
  const { reader, error, loading: busy } = snapshot;
  const state = snapshot.data?.state;
  const [selectedText, setSelectedText] = useState('');
  const [drawing, setDrawing] = useState(false),
    [selectedHighlight, setSelectedHighlight] = useState<string>(),
    [tutorOpenSignal, setTutorOpenSignal] = useState(0);
  const input = useRef<HTMLInputElement>(null),
    bundleInput = useRef<HTMLInputElement>(null);
  const [fileBusy, setFileBusy] = useState(false);
  const [focusedMessage, setFocusedMessage] = useState<string>();
  function showTutor(messageId?: string) {
    setFocusedMessage(messageId);
    setTutorOpenSignal((n) => n + 1);
  }
  useEffect(() => {
    void environment.hydrate();
  }, []);
  useEffect(() => {
    setSelectedText('');
    setSelectedHighlight((id) =>
      state?.highlights.find((h) => h.id === id)?.pageNumber === state?.reader.pageNumber
        ? id
        : undefined,
    );
  }, [state?.reader.pageNumber, state?.book.id]);
  useEffect(() => {
    setSelectedHighlight(undefined);
    setDrawing(false);
  }, [state?.book.id]);
  useEffect(() => {
    if (selectedHighlight && !state?.highlights.some((h) => h.id === selectedHighlight))
      setSelectedHighlight(undefined);
  }, [selectedHighlight, state?.highlights]);
  async function createHighlight(region: Region) {
    if (!reader || !state) return;
    setDrawing(false);
    try {
      const h = await highlightRepository.create(state.reader.pageNumber, region, reader);
      setSelectedHighlight(h.id);
    } catch (e) {
      environment.error(e);
    }
  }
  function selectHighlight(id: string) {
    const h = state?.highlights.find((h) => h.id === id);
    if (h) {
      navigate(h.pageNumber);
      setSelectedHighlight(id);
    }
  }
  async function open(file?: File) {
    if (!file) return;
    try {
      await environment.open(new Uint8Array(await file.arrayBuffer()), file.name);
      setSelectedText('');
    } catch (e) {
      environment.error(e);
    }
  }
  async function saveBundle() {
    if (!snapshot.data) return;
    setFileBusy(true);
    try {
      const data = await environment.snapshotForExport();
      const bytes = await exportBundle(data);
      downloadFile(bytes, `${data.state.book.fileName.replace(/\.pdf$/i, '')}.autodidaction`);
    } catch (e) {
      environment.error(e);
    } finally {
      setFileBusy(false);
    }
  }
  async function openBundle(file?: File) {
    if (!file) return;
    setFileBusy(true);
    try {
      const candidate = await importBundle(new Uint8Array(await file.arrayBuffer()));
      await environment.replace(candidate);
      setSelectedText('');
    } catch (e) {
      environment.error(e);
    } finally {
      setFileBusy(false);
    }
  }
  function navigate(page: number) {
    setDrawing(false);
    setSelectedHighlight(undefined);
    setSelectedText('');
    if (state)
      void environment
        .update((s) => {
          s.reader.pageNumber = Math.max(1, Math.min(s.book.pageCount, page));
        })
        .catch(environment.error);
  }
  function zoom(delta: number) {
    if (state)
      void environment
        .update((s) => {
          s.reader.zoom = Math.max(0.25, Math.min(4, s.reader.zoom + delta));
        })
        .catch(environment.error);
  }
  return (
    <div className="app">
      <header>
        <a className="brand" href="/">
          <BookOpen size={23} />
          <span>
            AutoDidaction<span className="brand-dot">.</span>
          </span>
        </a>
        <div className="header-actions">
          <span className="local-badge">{busy ? 'Loading…' : 'Saved on this device'}</span>
          {state && (
            <button onClick={() => input.current?.click()} disabled={busy || fileBusy}>
              Open PDF
            </button>
          )}
          <button onClick={() => bundleInput.current?.click()} disabled={busy || fileBusy}>
            Open Learning State
          </button>
          {state && (
            <button
              className="primary"
              onClick={() => void saveBundle()}
              disabled={busy || fileBusy}
            >
              Save Learning State
            </button>
          )}
        </div>
        <input
          data-testid="pdf-input"
          ref={input}
          type="file"
          accept="application/pdf,.pdf"
          hidden
          onChange={(e) => {
            void open(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <input
          data-testid="bundle-input"
          ref={bundleInput}
          type="file"
          accept=".autodidaction,application/zip"
          hidden
          onChange={(e) => {
            void openBundle(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </header>
      {error && (
        <div role="alert" className="error-banner">
          {error}
          <button onClick={() => environment.clearError()}>Dismiss</button>
        </div>
      )}
      <main className="workspace">
        <section className="reading-pane">
          {reader && state ? (
            <>
              <div className="reader-heading">
                <div>
                  <span className="eyebrow">YOUR TEXTBOOK</span>
                  <h2 title={state.book.title}>{state.book.title}</h2>
                </div>
                <span className="fine">{state.book.pageCount} pages</span>
              </div>
              <div className="reader-toolbar">
                <button
                  aria-label="Previous page"
                  onClick={() => navigate(state.reader.pageNumber - 1)}
                  disabled={state.reader.pageNumber === 1}
                >
                  <ChevronLeft size={17} />
                </button>
                <label>
                  Page{' '}
                  <input
                    aria-label="Page number"
                    type="number"
                    value={state.reader.pageNumber}
                    min="1"
                    max={state.book.pageCount}
                    onChange={(e) => navigate(Number(e.target.value) || 1)}
                  />
                  <span> / {state.book.pageCount}</span>
                </label>
                <button
                  aria-label="Next page"
                  onClick={() => navigate(state.reader.pageNumber + 1)}
                  disabled={state.reader.pageNumber === state.book.pageCount}
                >
                  <ChevronRight size={17} />
                </button>
                <span className="toolbar-divider" />
                <button
                  aria-label="Zoom out"
                  onClick={() => zoom(-0.25)}
                  disabled={state.reader.zoom <= 0.25}
                >
                  <Minus size={16} />
                </button>
                <output aria-label="Zoom">{Math.round(state.reader.zoom * 100)}%</output>
                <button
                  aria-label="Zoom in"
                  onClick={() => zoom(0.25)}
                  disabled={state.reader.zoom >= 4}
                >
                  <Plus size={16} />
                </button>
              </div>
              <div className="highlight-toolbar">
                <button aria-pressed={drawing} onClick={() => setDrawing((v) => !v)}>
                  {drawing ? 'Cancel highlight' : 'Draw highlight'}
                </button>
                <span className="fine">
                  {drawing
                    ? 'Drag a rectangle on the page. Touch and pen work too.'
                    : 'Select text normally, or mark a visual region.'}
                </span>
              </div>
              <PdfView
                highlights={state.highlights}
                drawing={drawing}
                onHighlight={(region) => void createHighlight(region)}
                onSelectHighlight={selectHighlight}
                reader={reader}
                state={state.reader}
                onSelectedText={setSelectedText}
              />
            </>
          ) : (
            <div className="empty">
              <span className="eyebrow">A READER THAT REMEMBERS</span>
              <h1>
                Your textbook.
                <br />
                Your train of thought.
              </h1>
              <p>
                Read deeply. Ask questions. Keep what clicks.
                <br />A learning environment that belongs to you.
              </p>
              <button className="primary" disabled={busy} onClick={() => input.current?.click()}>
                Open a textbook <ArrowUpRight size={18} />
              </button>
              <p className="fine">Clean digital PDFs · Stored on this device</p>
            </div>
          )}
        </section>
        <aside className="side-panel">
          <h2>Learning companion</h2>
          {state && (
            <button
              className="quiet"
              onClick={() => {
                if (
                  confirm(
                    'Clear all local textbooks and learning state? Export a learning-state file first if you want to keep it.',
                  )
                )
                  void environment.clear().catch(environment.error);
              }}
            >
              Clear working state
            </button>
          )}
          <p>
            The textbook teaches.
            <br />
            The AI facilitates.
          </p>
          <div className={state ? 'tip hidden' : 'tip'}>
            {state
              ? 'Take your time. Questions and insights will live alongside the source.'
              : 'Open a textbook to begin. Your conversations, highlights, and insights stay together.'}
          </div>
          {reader && snapshot.data && (
            <TutorPanel
              data={snapshot.data}
              selectedText={selectedText}
              highlightId={selectedHighlight}
              onClearHighlight={() => setSelectedHighlight(undefined)}
              openSignal={tutorOpenSignal}
              focusMessageId={focusedMessage}
            />
          )}{' '}
          {snapshot.data && (
            <HighlightsPanel
              data={snapshot.data}
              selectedId={selectedHighlight}
              onSelect={selectHighlight}
              onShowTutor={() => showTutor()}
            />
          )}
          {snapshot.data && (
            <NotesPanel
              key={`notes:${state?.book.id}`}
              data={snapshot.data}
              highlightId={selectedHighlight}
              onHighlight={selectHighlight}
              onShowTutor={showTutor}
            />
          )}
          {snapshot.data && (
            <ReviewPanel
              key={`reviews:${state?.book.id}`}
              data={snapshot.data}
              highlightId={selectedHighlight}
              onShowTutor={showTutor}
            />
          )}
          {state && <SourcePanel state={state} />}
          {state && <PreferencesPanel key={`preferences:${state.book.id}`} state={state} />}{' '}
          {selectedText && <blockquote data-testid="selected-text">{selectedText}</blockquote>}
        </aside>
      </main>
      <footer>Your learning state is a file, not an account.</footer>
    </div>
  );
}
