import { SubjectSpace } from '../subjects/SubjectSpace';
import { SearchSettings } from './SearchSettings';
import { Practice } from './Practice';
import { ExtractionSettings } from './ExtractionSettings';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { BookOpen, ArrowUpRight, ChevronLeft, ChevronRight, Minus, Plus } from 'lucide-react';
import { environment } from '../app/Environment';
import { PdfView } from './PdfView';
import { SourcePanel } from './SourcePanel';
import { TutorPanel } from './TutorPanel';
import { Workspace, type Panel } from './Workspace';
import { ConfirmHighlight } from './ConfirmHighlight';
import { ProviderSettings } from './ProviderSettings';
import { tutorRuntime } from '../tutor/runtime';
import { HighlightsPanel } from './HighlightsPanel';
import type { Region } from '../domain';
import { ReviewPanel } from './ReviewPanel';
import { NotesPanel } from './NotesPanel';
import { PreferencesPanel } from './PreferencesPanel';
import {attachPreparedSourceMap} from '../source/sourceMap'
import {withOmission} from '../workspace/sourcesPolicy'
import {ingestBook} from '../workspace/chatStore'
import {connectFile,resolveBook} from '../workspace/sourcesSession'
import { exportBook, importBundle } from '../bundle/bundle';
import { downloadFile } from '../bundle/download';
export function App() {
  const snapshot = useSyncExternalStore(environment.subscribe, environment.getSnapshot);
  const { reader, error, loading: busy } = snapshot;
  const state = snapshot.data?.state;
  const [selectedText, setSelectedText] = useState('');
  const [region, setRegion] = useState<Region>();
  function inspect(type: string, id: string) {
    if (type === 'highlight') selectHighlight(id);
    else setPanel(type === 'review' ? 'Review' : 'Notes');
    requestAnimationFrame(() => {
      const key = type === 'learning-note' ? 'note' : type;
      const card = document.querySelector<HTMLElement>(
        '.library [data-' + key + '-id="' + id + '"]',
      );
      if (card) {
        card.tabIndex = -1;
        card.focus();
        card.scrollIntoView({ block: 'nearest' });
      }
    });
  }
  const [drawing, setDrawing] = useState(false),
    [selectedHighlight, setSelectedHighlight] = useState<string>(),
    [tutorOpenSignal, setTutorOpenSignal] = useState(0);
  const input = useRef<HTMLInputElement>(null),
    bundleInput = useRef<HTMLInputElement>(null);
  const [subjects, setSubjects] = useState(
    () => sessionStorage.getItem('autodidaction.subject.open') === 'yes',
  );
  function showSubjects(open: boolean) {
    sessionStorage.setItem('autodidaction.subject.open', open ? 'yes' : 'no');
    setSubjects(open);
  }
  const [keepOriginal,keep]=useState(false)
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
  const [pending, setPending] = useState<{
    page: number;
    region: Region;
    reader: NonNullable<typeof reader>;
  }>();
  const [panel, setPanel] = useState<Panel>('Contents');
  const session = useSyncExternalStore(tutorRuntime.subscribe, tutorRuntime.getSession);
  useEffect(() => {
    setPending(undefined);
    setPanel('Contents');
  }, [reader]);
  function selectHighlight(id: string) {
    const h = state?.highlights.find((h) => h.id === id);
    if (h) {
      setPanel('Highlights');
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
      const bytes = await withOmission(omit=>exportBook(data,omit));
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
      await environment.replace(candidate, async (previous) => {
        const backup = await withOmission(omit=>exportBook(previous,omit));
        const incoming = await withOmission(omit=>exportBook(candidate,omit));
        if(!candidate.pdf.length&&previous.pdf.length) {
          candidate.pdf=previous.pdf
          candidate.detached=previous.detached
        }
        if (backup.length === incoming.length && backup.every((b, i) => incoming[i] === b))
          return false;
        if (
          !confirm(
            'Another study history for this PDF is already saved. Download a learning-only backup and replace it with the imported history? This backup excludes the PDF, page maps and prepared pages. Keep your original separately. Cancel to keep the current book. You can also add the file separately under Subjects.',
          )
        )
          return false;
        downloadFile(backup, 'previous-history.autodidaction');
        return true;
      });
      if(environment.getSnapshot().data===candidate)ingestBook(candidate)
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
  if (subjects)
    return <SubjectSpace standalone={snapshot.data} close={() => showSubjects(false)} />;
  const reading = (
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
            onHighlight={(region) => {
              setDrawing(false);
              setPending({ page: state.reader.pageNumber, region, reader });
            }}
            onSelectHighlight={selectHighlight}
            reader={reader}
            state={state.reader}
            onSelectedText={(text, area) => {
              setSelectedText(text);
              setRegion(area);
            }}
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
  );
  return (
    <div className={state ? 'app studying' : 'app'}>
      <header>
        <a className="brand" href="/">
          <BookOpen size={23} />
          <span>
            AutoDidaction<span className="brand-dot">.</span>
          </span>
        </a>
        <div className="header-actions">
          <button disabled={busy || fileBusy} onClick={() => showSubjects(true)}>
            Subjects
          </button>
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

      {snapshot.data&&state&&!reader&&snapshot.data.detached&&<section className="wi-offline">
      <h2>{state.book.title} · page {state.reader.pageNumber}</h2>
      <p>Disconnected. Your learning history is available. Choose the matching PDF to resume reading in this tab. No upload or model request.</p>
      <label><input type="checkbox" checked={keepOriginal} onChange={e=>keep(e.target.checked)}/>Keep a private PDF copy for offline reading</label>
      <label>Reconnect PDF (optional JSON Source Map alongside it)<input type="file" multiple accept=".pdf,.json" aria-label="Reconnect PDF" onChange={e=>{
      const selected=Array.from(e.target.files??[]),file=selected.find(f=>/\.pdf$/i.test(f.name)),map=selected.find(f=>/\.json$/i.test(f.name)),d=snapshot.data
      e.target.value=''
      if(!file)return environment.error(Error('Select the matching PDF.'))
      if(d)void connectFile(file,[d.state.book.sha256],true).then(async()=>{
       const next=resolveBook(d)
       if(map) next.state={...d.state,sourceMap:attachPreparedSourceMap(JSON.parse(await map.text()),d.state.book)}
       if(keepOriginal)delete next.detached
       if(environment.getSnapshot().data!==d)throw Error('Book changed. Reopen its history.')
       keep(false);return environment.replace(next)
      }).catch(environment.error)
      }}/></label>
      <details><summary>Saved study material · {state.chat.length} messages</summary>
      {state.notes.map(n=><p key={n.id}>{n.body}</p>)}
      {state.reviews.map(r=><p key={r.id}>{r.topic} · {r.reason}</p>)}
      {state.practice?.map(a=><p key={a.id}>{a.question} · {a.attempts.length} attempts</p>)}
      {state.chat.map(m=><p key={m.id}>{m.role} · {m.content}</p>)}</details>
      </section>}
      {snapshot.data && reader && state ? (
        <Workspace
          panel={panel}
          setPanel={setPanel}
          clear={
            <button
              className="quiet"
              onClick={() => {
                if (
                  confirm(
                    'Clear standalone textbooks and their learning state? Subject snapshots are kept. Export a learning-state file first if you want to keep it.',
                  )
                )
                  void environment.clear().catch(environment.error);
              }}
            >
              Clear working state
            </button>
          }
          panels={{
            Models: (
              <>
                <h3>Models</h3>
                <ProviderSettings active={session} sending={false} />
                <ExtractionSettings />
                <SearchSettings />
              </>
            ),
            Contents: <SourcePanel state={state} />,
            Highlights: (
              <HighlightsPanel
                data={snapshot.data}
                selectedId={selectedHighlight}
                onSelect={selectHighlight}
                onShowTutor={() => showTutor()}
              />
            ),
            Notes: (
              <>
                <NotesPanel
                  key={'notes:' + state.book.id}
                  data={snapshot.data}
                  highlightId={selectedHighlight}
                  onHighlight={selectHighlight}
                  onShowTutor={showTutor}
                />
                <PreferencesPanel key={state.book.id} state={state} />
              </>
            ),
            Review: (
              <>
                <Practice data={snapshot.data} />
                <ReviewPanel
                  key={state.book.id}
                  data={snapshot.data}
                  highlightId={selectedHighlight}
                  onShowTutor={showTutor}
                />
              </>
            ),
          }}
        >
          {reading}
          <TutorPanel
            onInspect={inspect}
            selectedRegion={selectedText ? region : undefined}
            data={snapshot.data}
            selectedText={selectedText}
            onClearText={() => setSelectedText('')}
            highlightId={selectedHighlight}
            onClearHighlight={() => setSelectedHighlight(undefined)}
            openSignal={tutorOpenSignal}
            focusMessageId={focusedMessage}
          />
        </Workspace>
      ) : (
        <main className="workspace">
          {reading}
          <aside className="side-panel">
            <h2>Learning companion</h2>
            <p>
              The textbook teaches.
              <br />
              The AI facilitates.
            </p>
            <div className="tip">
              Open a textbook to begin. Your conversations, highlights, and insights stay together.
            </div>
          </aside>
        </main>
      )}
      {pending && pending.reader === reader && reader && state && (
        <ConfirmHighlight
          reader={reader}
          region={pending.region}
          page={pending.page}
          onCancel={() => setPending(undefined)}
          onSaved={(id) => {
            setPending(undefined);
            if (pending.page !== state.reader.pageNumber) navigate(pending.page);
            setSelectedHighlight(id);
            setPanel('Highlights');
          }}
        />
      )}
      {!state && <footer>Your learning state is a file, not an account.</footer>}
    </div>
  );
}
