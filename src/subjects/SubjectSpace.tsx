import { libraryKey } from '../workspace/sourcesKey';
import { useState, useEffect, useRef, useSyncExternalStore } from 'react';
import { ArrowLeft, LibraryBig, BookOpen, MessageSquareText } from 'lucide-react';
import { createEmptyState, newId, type BundleData } from '../domain';
import { connectFile, connected, resolveBook } from '../workspace/sourcesSession';
import { withOmission } from '../workspace/sourcesPolicy';
import { exportBook, exportBundle, importBundle } from '../bundle/bundle';
import { downloadFile } from '../bundle/download';
import { ArticleInput, ArticleReader } from './ArticlePanel';
import { PdfReader } from '../reader/PdfReader';
import { fromEmbeddedOutline } from '../source/sourceMap';
import { PdfView } from '../ui/PdfView';
import { ProviderSettings } from '../ui/ProviderSettings';
import { tutorRuntime } from '../tutor/runtime';
import {
  subscribeSubjectChanges,
  forkSubject,
  listSubjects,
  saveSubject,
  eraseSubject,
  eraseLibrary,
  exportSubject,
  importSubject,
  readBook,
} from './store';
import {
  allowed,
  newSubject,
  type Source,
  type Subject,
  type Anchor,
  type SubjectProps,
} from './model';
import { Cards, type PlaySetup } from './CardLibrary';
import { Generate } from './Generate';
import { Evidence } from './EvidencePanel';
import { Play } from './Play';
import { recordResult } from './evidence';
import { visibleCard } from './cards';
import { eraseHistory } from './erasure';
import { Knowledge } from './Knowledge';
import { hideSolutions } from './subjectRequest';
import { Tutor } from './Tutor';
import { Bank } from './Bank';
import { Prepare, BankTransfer } from './Prepare';
import { NlpSettings } from './NlpSettings';
import { clearAnalysisCache } from './analysis';
import './subjects.css';

const tabs = [
  'Sources',
  'Prepare',
  'Bank',
  'Concepts',
  'Notes',
  'Goals',
  'Review',
  'Cards',
  'Generate',
  'Evidence',
  'Models',
] as const;
type Tab = (typeof tabs)[number];
type Location = {
  id: string;
  source?: string;
  page?: number;
  version?: string;
  start?: number;
  end?: number;
};
const positionKey = libraryKey('autodidaction:subject:position');
function lastLocation(): Location {
  try {
    return JSON.parse(localStorage.getItem(positionKey) || 'null') || { id: '' };
  } catch {
    return { id: '' };
  }
}
function message(e: unknown) {
  return e instanceof Error && e.name !== 'ZodError'
    ? e.message.slice(0, 350)
    : 'Invalid data. Check the fields and try again.';
}
async function bookFile(file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!file.name.toLowerCase().endsWith('.pdf')) return importBundle(bytes);
  const reader = await PdfReader.open(bytes, file.name);
  try {
    const state = createEmptyState(reader.book);
    const map = await fromEmbeddedOutline(reader);
    if (map) state.sourceMap = map;
    return { state, pdf: bytes, assets: {} };
  } finally {
    await reader.destroy();
  }
}
export function SubjectSpace({
  standalone,
  close,
  target,
  onActivity,
}: {
  onActivity?: (label: string) => void;
  target?: { id: string; tab: string; source?: string; page?: number };
  standalone?: BundleData;
  close: () => void;
}) {
  const [library, setLibrary] = useState<Subject[]>([]),
    [loc, setLoc] = useState<Location>(() =>
      target
        ? {
            ...(lastLocation().id === target.id && !target.source ? lastLocation() : {}),
            id: target.id,
            ...(target.source ? { source: target.source, page: target.page } : {}),
          }
        : lastLocation(),
    ),
    [ready, setReady] = useState(false);
  const [notice, notify] = useState(''),
    [error, warn] = useState(''),
    [busy, setBusy] = useState(false);
  const [play, start] = useState<PlaySetup & { id: string }>(),
    [reading, returnToSource] = useState(false);
  const [previous, remember] = useState<Anchor>();
  const [request, prepare] = useState<{ filter: string }>();
  const [conversation, draft] = useState<{ scope: string; text: string; notes: string[] }>();
  const [remoteRevision, refreshEditors] = useState(0);
  const [expanded, expand] = useState(false);
  const [tab, setTab] = useState<Tab>(() => tabs.find((t) => t === target?.tab) ?? 'Sources'),
    [pane, setPane] = useState('Library');
  const [annotations, annotate] = useState<Record<number, string>>({});
  const [newName, setNewName] = useState(''),
    [prompt, setPrompt] = useState<{ text: string; serial: number; concept?: string }>();
  const [selection, select] = useState<Anchor>(),
    [loaded, setLoaded] = useState<{ key: string; book: BundleData; reader: PdfReader }>();
  const [pdfText, setPdfText] = useState<{ key: string; text: string }>();
  const session = useSyncExternalStore(tutorRuntime.subscribe, tutorRuntime.getSession);
  const subject = library.find((s) => s.id === loc.id);
  const [access, changeAccess] = useState(0);
  const raw = subject?.sources.find((t) => t.id === loc.source && t.enabled && !t.removed);
  const attached = raw?.detached ? connected(raw.version) : undefined;
  const source = raw && attached?.text ? { ...raw, text: attached.text } : raw;
  const disconnected = source?.detached && !attached;
  const page = source && loc.page && loc.page <= source.pages ? loc.page : 1;
  const sourceKey = loc.id + '/' + (source?.id ?? '') + '/' + access,
    viewKey = sourceKey + '/' + page;
  const reader = loaded?.key === sourceKey ? loaded.reader : undefined;
  const book = loaded?.key === sourceKey ? loaded.book : undefined;
  const scope = useRef('');
  scope.current = viewKey + ':' + JSON.stringify(selection) + ':' + subject?.rev;
  const token = scope.current;
  const active =
    subject &&
    play?.id === subject.id &&
    play.cards.every((c) =>
      subject.cards.some(
        (x) => x.id === c.id && x.revision === c.revision && visibleCard(subject, x),
      ),
    )
      ? play
      : undefined;
  const activityLabel = subject
    ? [
        subject.name,
        active ? 'Card practice · ' + active.mode : tab,
        source && !active ? source.title + (source.kind === 'pdf' ? ' · p. ' + page : '') : '',
      ]
        .filter(Boolean)
        .join(' · ')
    : '';
  useEffect(() => {
    onActivity?.(activityLabel);
  }, [activityLabel, onActivity]);
  useEffect(() => {
    if (play && !active) {
      start(undefined);
      notify('The set of available cards changed. Open practice again.');
    }
  }, [active, play]);
  const locked = useRef(false);
  useEffect(() => {
    const update = (e: Event) => {
      if ((e as CustomEvent).detail === loc.id) {
        scope.current = '';
        clearAnalysisCache();
        refreshEditors((v) => v + 1);
        setPrompt(undefined);
      }
      void listSubjects()
        .then(setLibrary)
        .catch((e) => warn(message(e)));
    };
    window.addEventListener('wi:subject-edit', update);
    return () => window.removeEventListener('wi:subject-edit', update);
  }, [loc.id]);
  useEffect(() => {
    let mounted = true;
    void listSubjects()
      .then((v) => {
        if (mounted) {
          setLibrary(v);
          setReady(true);
        }
      })
      .catch((e) => warn(message(e)));
    return () => {
      mounted = false;
      scope.current = '';
    };
  }, []);
  useEffect(
    () =>
      subscribeSubjectChanges((id) => {
        if (id === loc.id) {
          scope.current = '';
          clearAnalysisCache();
          refreshEditors((v) => v + 1);
          setPrompt(undefined);
          warn('This subject changed in another window. Review any pending choices again.');
        }
        void listSubjects()
          .then(setLibrary)
          .catch((e) => warn(message(e)));
      }),
    [loc.id],
  );
  useEffect(() => {
    if (!ready) return;
    const valid =
      source?.version === loc.version &&
      source?.text !== undefined &&
      loc.start !== undefined &&
      loc.end !== undefined &&
      loc.start >= 0 &&
      loc.end > loc.start &&
      loc.end <= source.text.length;
    if (loc.source && (!source || (loc.start !== undefined && !valid)))
      warn('The saved passage is missing or changed. Choose an available source.');
    localStorage.setItem(
      positionKey,
      JSON.stringify({
        id: subject?.id ?? '',
        source: source?.id,
        page,
        version: source?.version,
        start: valid ? loc.start : undefined,
        end: valid ? loc.end : undefined,
      }),
    );
  }, [
    ready,
    subject?.id,
    source?.id,
    source?.version,
    page,
    loc.source,
    loc.version,
    loc.start,
    loc.end,
  ]);
  useEffect(() => {
    let gone = false,
      opened: PdfReader | undefined;
    setLoaded(undefined);
    if (subject && source?.kind === 'pdf' && !disconnected) {
      void readBook(subject, source.id)
        .then(async (loaded) => {
          const data = resolveBook(loaded);
          if (gone) return;
          opened = await PdfReader.open(data.pdf, data.state.book.fileName);
          if (gone) await opened.destroy();
          else setLoaded({ key: sourceKey, book: data, reader: opened });
        })
        .catch((e) => {
          if (!gone) warn(message(e));
        });
    }
    return () => {
      gone = true;
      void opened?.destroy();
    };
    // Capture bytes are immutable. Ordinary metadata changes must not reopen the reader.
  }, [sourceKey, disconnected]);
  useEffect(() => {
    let gone = false;
    if (reader)
      void reader
        .getText(page)
        .then((text) => {
          if (!gone) setPdfText({ key: viewKey, text });
        })
        .catch((e) => {
          if (!gone) warn(message(e));
        });
    return () => {
      gone = true;
    };
  }, [reader, page, viewKey]);
  const goto = (next: Location, a?: Anchor) => {
    remember(undefined);
    prepare(undefined);
    if (next.id !== loc.id) start(undefined);
    if (next.source) returnToSource(true);
    draft(undefined);
    setLoc({ ...next, version: a?.version, start: a?.start, end: a?.end });
    select(a);
    setPrompt(undefined);
    notify('');
    warn('');
    if (next.id !== loc.id) setTab('Sources');
    if (next.source) setPane('Reader');
  };
  function jump(a: Anchor) {
    if (!subject || !allowed(subject, a)) {
      warn('This source is unavailable or its location has changed.');
      return;
    }
    goto({ id: subject.id, source: a.source, page: a.page }, a);
    if (anchor && (anchor.source !== a.source || anchor.page !== a.page)) remember(anchor);
  }
  function publish(s: Subject) {
    setLibrary((prev) => [s, ...prev.filter((x) => x.id !== s.id)]);
    window.dispatchEvent(new Event('wi:subjects'));
  }
  async function guarded<T>(fn: () => Promise<T>) {
    try {
      if (locked.current || scope.current !== token)
        throw Error('The workspace changed. Reopen the item and try again.');
      locked.current = true;
      setBusy(true);
      warn('');
      notify('');
      try {
        return await fn();
      } finally {
        setBusy(false);
        locked.current = false;
      }
    } catch (e) {
      warn(message(e));
      throw e;
    }
  }
  const run = (action: () => Promise<unknown>) => void guarded(action).catch(() => {});
  const save = async (edit: (draft: Subject) => void, assets?: Record<string, Uint8Array>) => {
    if (!subject || token !== scope.current) throw Error('Select the original subject again.');
    const draft = structuredClone(subject);
    edit(draft);
    const saved = await saveSubject(draft, subject.rev, assets);
    publish(saved);
  };
  const commit: SubjectProps['commit'] = (edit) => guarded(() => save(edit));
  function openSubject(s: Subject) {
    publish(s);
    goto({ id: s.id });
    setPane('Library');
    setTab('Sources');
  }
  async function attach(data: BundleData) {
    const bytes = data.detached
        ? await withOmission((omit) => exportBook(data, omit))
        : await exportBundle(data),
      b = data.state.book;
    const item: Source = {
      id: newId(),
      title: b.title.slice(0, 300),
      kind: 'pdf',
      version: b.sha256,
      detached: data.detached ? true : undefined,
      enabled: true,
      pages: b.pageCount,
    };
    await save(
      (d) => {
        d.sources.push(item);
      },
      { [item.id]: bytes },
    );
    goto({ id: loc.id, source: item.id, page: data.state.reader.pageNumber });
  }
  function remove(t: Source) {
    if (
      !confirm(
        'Remove this snapshot, its original content and any unfinished PDF previews or mixed session for it? Saved quotations, cards, notes and learning history remain with an unavailable origin. The standalone original is unaffected.',
      )
    )
      return;
    run(async () => {
      await save((d) => {
        const item = d.sources.find((x) => x.id === t.id)!;
        clearAnalysisCache();
        d.jobs = d.jobs.filter((j) => j.source !== item.id);
        if (d.mixed?.anchor.source === item.id) delete d.mixed;
        item.removed = true;
        item.enabled = false;
        item.title = 'Unavailable source';
        delete item.author;
        delete item.url;
        delete item.text;
      });
      if (t.id === loc.source) goto({ id: loc.id });
    });
  }
  const restored =
    source?.text &&
    source.version === loc.version &&
    loc.start !== undefined &&
    loc.end !== undefined
      ? {
          source: source.id,
          version: loc.version,
          start: loc.start,
          end: loc.end,
          quote: source.text.slice(loc.start, loc.end),
        }
      : undefined;
  const chosen = selection?.locatorOnly && restored ? restored : (selection ?? restored);
  const anchor: Anchor | undefined =
    (subject && chosen && chosen.source === source?.id && allowed(subject, chosen)
      ? chosen
      : undefined) ??
    (source?.kind === 'pdf' ? { source: source.id, version: source.version, page } : undefined);
  const passage = anchor?.quote ?? source?.text ?? (pdfText?.key === viewKey ? pdfText.text : '');
  const ask = (text: string, concept?: string) => {
    setPrompt({ text, serial: Date.now(), concept });
    setPane('Tutor');
  };
  const common = subject
    ? { subject, reader, source, book, commit, jump, anchor, passage, notify, ask }
    : undefined;
  const menu = (
    <div className="gg-stack">
      <label>
        Study subject
        <select
          value={subject?.id ?? ''}
          onChange={(e) => goto({ id: e.target.value })}
          disabled={busy}
        >
          <option value="">Choose or create…</option>
          {library.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <form
        className="gg-row"
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            openSubject(await saveSubject(newSubject(newName), 0));
            setNewName('');
          });
        }}
      >
        <input
          required
          placeholder="New subject name"
          aria-label="New subject name"
          disabled={!ready || busy}
          maxLength={300}
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
        />
        <button disabled={busy || !ready || !newName.trim()}>Create subject</button>
      </form>
      {ready && (
        <label className="gg-file">
          Import subject
          <input
            aria-label="Import subject"
            disabled={busy || !ready}
            type="file"
            accept=".subject"
            onChange={(e) => {
              const f = e.currentTarget.files?.[0];
              e.currentTarget.value = '';
              if (f)
                run(async () => {
                  const bytes = new Uint8Array(await f.arrayBuffer());
                  try {
                    openSubject(await importSubject(bytes));
                  } catch (e) {
                    if (!message(e).includes('different history')) throw e;
                    if (
                      confirm(
                        'Different subject history. Keep both by importing an independent copy?',
                      )
                    )
                      openSubject(await forkSubject(bytes));
                  }
                });
            }}
          />
        </label>
      )}
      {subject && (
        <>
          <nav aria-label="Study tools" className="gg-row">
            {tabs.map((t) => (
              <button
                key={t}
                aria-pressed={tab === t}
                onClick={() => {
                  setTab(t);
                  draft(undefined);
                }}
              >
                {t}
              </button>
            ))}
          </nav>
        </>
      )}
    </div>
  );
  const sourceList = subject && (
    <div className="gg-stack">
      <h3>Study sources</h3>
      <p className="fine">
        Adding a book captures a separate copy including its saved history. Only approved subject
        observations inform other sources.
      </p>
      {standalone && (
        <button onClick={() => run(() => attach(standalone))}>Add open textbook</button>
      )}
      <label className="gg-file">
        Add PDF or learning file
        <input
          aria-label="Add PDF or learning file"
          type="file"
          disabled={busy}
          accept=".pdf,.autodidaction"
          onChange={(e) => {
            const f = e.currentTarget.files?.[0];
            e.currentTarget.value = '';
            if (f) run(async () => attach(await bookFile(f)));
          }}
        />
      </label>
      <button
        onClick={() => {
          goto({ id: subject.id });
          setPane('Tutor');
        }}
      >
        Study without a source
      </button>
      <ArticleInput
        add={async (s) => {
          await commit((d) => d.sources.push(s));
          goto({ id: subject.id, source: s.id });
        }}
      />
      {subject.sources.map((t) => (
        <article key={t.id}>
          <strong>{t.title}</strong>
          <small>
            {t.kind === 'pdf' ? t.pages + ' pages' : 'Text'} · {t.id.slice(-6)} ·{' '}
            {t.removed ? 'Removed' : t.enabled ? 'Allowed' : 'Withheld'}
          </small>
          {!t.removed && (
            <div className="gg-row">
              {t.enabled && (
                <button onClick={() => goto({ id: loc.id, source: t.id })}>Read</button>
              )}
              {t.enabled && t.kind === 'pdf' && (
                <button
                  title="Textbook history only. The original PDF and subject records are excluded."
                  onClick={() =>
                    run(async () => {
                      const captured = await readBook(subject, t.id);
                      downloadFile(
                        await withOmission((omit) => exportBook(captured, omit)),
                        'textbook.autodidaction',
                      );
                      notify(
                        'Exported the textbook history without original material or subject records.',
                      );
                    })
                  }
                >
                  Export textbook
                </button>
              )}
              <button
                onClick={() =>
                  run(async () => {
                    clearAnalysisCache();
                    await save((d) => {
                      d.sources.find((x) => x.id === t.id)!.enabled = !t.enabled;
                    });
                    if (t.id === loc.source) goto({ id: loc.id });
                  })
                }
              >
                {t.enabled ? 'Withhold' : 'Allow'}
              </button>
              <button onClick={() => remove(t)}>Remove</button>
            </div>
          )}
        </article>
      ))}
      <h4>Manage subject</h4>
      <div className="gg-row">
        <button
          onClick={() => {
            const n = promptName(subject.name);
            if (n?.trim())
              run(() =>
                save((d) => {
                  d.name = n;
                }),
              );
          }}
        >
          Rename
        </button>
        <button
          onClick={() =>
            run(async () =>
              downloadFile(
                await withOmission((omit) => exportSubject(subject, omit)),
                'study.subject',
              ),
            )
          }
        >
          Export subject
        </button>
        <button
          onClick={() => {
            if (
              confirm(
                'Permanently erase this subject, all its snapshots, vocabulary, cards and history on this device? Separate books and exported copies remain.',
              )
            )
              run(async () => {
                await eraseSubject(subject);
                clearAnalysisCache();
                setLibrary((l) => l.filter((x) => x.id !== subject.id));
                goto({ id: '' });
              });
          }}
        >
          Erase subject
        </button>
      </div>
      <details>
        <summary>Clear local data</summary>
        <div className="gg-stack">
          <small>Separate textbooks and previously exported files are unaffected.</small>
          <button
            disabled={!subject.attempts.length && !subject.mixed}
            onClick={() => {
              const copy = structuredClone(subject);
              eraseHistory(copy);
              if (
                confirm(
                  'Erase all ' +
                    subject.attempts.length +
                    ' practice attempts and any unfinished mixed session in ' +
                    subject.name +
                    '? Also removes ' +
                    (subject.notes.length - copy.notes.length) +
                    ' dependent notes, ' +
                    (subject.cards.length - copy.cards.length) +
                    ' dependent cards and ' +
                    (subject.reviews.length - copy.reviews.length) +
                    ' linked reviews. Independent entries, goals, sources and archived textbook histories remain.',
                )
              )
                run(async () => {
                  await save(eraseHistory);
                  clearAnalysisCache();
                  start(undefined);
                  goto({ id: subject.id });
                  notify('Practice history erased.');
                });
            }}
          >
            Erase practice history
          </button>
          <button
            onClick={() => {
              if (
                confirm(
                  'Permanently erase all ' +
                    library.length +
                    ' local subjects, including all captured books, articles, notes, cards and practice? Separate textbooks and exported copies remain.',
                )
              )
                run(async () => {
                  await eraseLibrary(library);
                  clearAnalysisCache();
                  setLibrary([]);
                  goto({ id: '' });
                  notify('All local subjects erased.');
                });
            }}
          >
            Erase all subjects
          </button>
        </div>
      </details>
    </div>
  );
  const read = (
    <div className="gg-reader">
      {source ? (
        <>
          <div className="gg-head">
            <strong>{source.title}</strong>
            {source.kind === 'pdf' && (
              <div className="gg-row">
                <button disabled={page === 1} onClick={() => goto({ ...loc, page: page - 1 })}>
                  Previous
                </button>
                <label>
                  Page{' '}
                  <input
                    type="number"
                    min="1"
                    max={source.pages}
                    value={page}
                    onChange={(e) => {
                      const n = +e.target.value;
                      if (Number.isInteger(n) && n > 0 && n <= source.pages)
                        goto({ ...loc, page: n });
                    }}
                  />
                </label>{' '}
                of {source.pages}
                <button
                  disabled={page >= source.pages}
                  onClick={() => goto({ ...loc, page: page + 1 })}
                >
                  Next
                </button>
              </div>
            )}
          </div>
          {source.kind === 'pdf' && anchor?.quote && (
            <div className="gg-quote">
              {anchor.quote.slice(0, 200)}{' '}
              <button onClick={() => select(undefined)}>Clear selection</button>
            </div>
          )}
          {disconnected && (
            <div className="gg-stack">
              <p>
                Original disconnected. Your notes, vocabulary and practice remain available. Choose
                the matching file for this tab. No model receives it when connected.
              </p>
              <label>
                Reconnect original
                <input
                  aria-label="Reconnect original"
                  type="file"
                  accept={source.kind === 'pdf' ? '.pdf' : '.txt'}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f)
                      run(async () => {
                        await connectFile(
                          f,
                          [source.version],
                          true,
                          undefined,
                          subject ? [subject] : [],
                        );
                        if (scope.current === token) changeAccess((v) => v + 1);
                      });
                  }}
                />
              </label>
            </div>
          )}
          {!disconnected && source.kind === 'text' && (
            <ArticleReader
              key={sourceKey}
              source={source}
              anchor={anchor}
              jump={jump}
              annotations={annotations}
            />
          )}
          {source.kind === 'pdf' && reader && book && (
            <PdfView
              reader={reader}
              state={{ ...book.state.reader, pageNumber: page }}
              drawing={false}
              onHighlight={() => {}}
              highlights={book.state.highlights}
              onSelectHighlight={(id) => {
                const h = book.state.highlights.find((v) => v.id === id);
                if (h)
                  select({
                    source: source.id,
                    version: source.version,
                    page,
                    region: h.region,
                    quote: h.extractedText?.slice(0, 12000) || undefined,
                  });
              }}
              onSelectedText={(text, region) =>
                select(
                  text
                    ? {
                        source: source.id,
                        version: source.version,
                        page,
                        quote: text.slice(0, 12000),
                        region,
                      }
                    : undefined,
                )
              }
            />
          )}
        </>
      ) : (
        <div className="gg-intro">
          <BookOpen size={34} />
          <h1>{subject?.name || 'Learn across sources'}</h1>
          <p>
            {subject
              ? 'Study a goal, record an insight or continue a review here. Open a source to connect a passage to your learning.'
              : 'Create a subject to connect ideas across books and articles. Your standalone textbooks stay separate.'}
          </p>
          {subject && (
            <div className="gg-row">
              {['Goals', 'Review', 'Notes'].map((t) => (
                <button
                  key={t}
                  onClick={() => {
                    setTab(t as Tab);
                    setPane('Library');
                  }}
                >
                  {t}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
  return (
    <div className={'gg' + (active && !reading && expanded ? ' wi-expanded' : '')} data-pane={pane}>
      <div className="gg-top">
        <button onClick={close} disabled={busy}>
          <ArrowLeft size={16} /> Textbooks
        </button>
        {previous && subject && allowed(subject, previous) && (
          <button
            onClick={() => {
              jump(previous);
              remember(undefined);
            }}
          >
            Back to passage
          </button>
        )}
        {active && reading && (
          <button
            onClick={() => {
              returnToSource(false);
              setPane('Reader');
            }}
          >
            Return to practice
          </button>
        )}
        {active && !reading && (
          <button aria-pressed={expanded} onClick={() => expand(!expanded)}>
            {expanded ? 'Show study panels' : 'Focus on practice'}
          </button>
        )}
        <b>{subject?.name || 'Subjects'}</b>
        <small>
          {busy
            ? 'Saving…'
            : subject
              ? 'Only this subject · ' + (source?.title || 'No source')
              : 'Local library'}
        </small>
      </div>
      <nav className="gg-switch">
        {['Library', 'Reader', 'Tutor'].map((p, j) => (
          <button aria-pressed={p === pane} key={p} onClick={() => setPane(p)}>
            {j === 0 ? (
              <LibraryBig size={16} />
            ) : j === 1 ? (
              <BookOpen size={16} />
            ) : (
              <MessageSquareText size={16} />
            )}
            {p}
          </button>
        ))}
      </nav>
      {(notice || error) && (
        <div className="gg-alert" role={error ? 'alert' : 'status'}>
          {error || notice}
          <button
            onClick={() => {
              notify('');
              warn('');
            }}
          >
            Dismiss
          </button>
        </div>
      )}
      <main className="gg-layout">
        <aside className="gg-library">
          {menu}
          <div hidden={tab !== 'Prepare'}>
            {common && (
              <section className="gg-tools">
                <Prepare
                  key={viewKey}
                  {...common}
                  page={page}
                  text={
                    source?.text ??
                    (pdfText?.key === viewKey ? hideSolutions(pdfText.text, book) : '')
                  }
                  request={request}
                  annotate={annotate}
                />
              </section>
            )}
          </div>
          <section key={sourceKey + tab + remoteRevision} className="gg-tools">
            {common &&
              (tab === 'Sources' ? (
                sourceList
              ) : tab === 'Models' ? (
                <>
                  <NlpSettings />
                  <ProviderSettings active={session} sending={false} />
                </>
              ) : tab === 'Prepare' ? null : tab === 'Bank' ? (
                <>
                  <BankTransfer {...common} />
                  <Bank {...common} />
                </>
              ) : tab === 'Cards' ? (
                active ? (
                  <div className="gg-stack">
                    <h3>Practice in progress</h3>
                    <p>
                      Use the practice controls to continue or stop. Submitted results are available
                      under Evidence.
                    </p>
                    <button
                      onClick={() => {
                        returnToSource(false);
                        setPane('Reader');
                      }}
                    >
                      View practice
                    </button>
                  </div>
                ) : (
                  <Cards
                    {...common}
                    play={(setup) => {
                      start({ ...setup, id: common.subject.id });
                      returnToSource(false);
                      setPane('Reader');
                    }}
                    generate={() => {
                      draft(undefined);
                      setTab('Generate');
                    }}
                  />
                )
              ) : tab === 'Generate' ? (
                <Generate
                  {...common}
                  conversation={conversation?.scope === token ? conversation.text : undefined}
                  conversationNotes={conversation?.scope === token ? conversation.notes : undefined}
                />
              ) : tab === 'Evidence' ? (
                <Evidence {...common} />
              ) : (
                <Knowledge {...common} tab={tab} />
              ))}
          </section>
        </aside>
        {(!active || reading) &&
          (tab === 'Evidence' && subject?.mixed ? (
            <div className="gg-intro">
              <h1>Mixed practice</h1>
              <p>The original page is hidden while you work on the question.</p>
            </div>
          ) : (
            read
          ))}
        {active && common && (
          <section className="gg-stage" hidden={reading}>
            <Play
              key={active.id + active.mode + active.side + active.cards.map((c) => c.id).join()}
              cards={active.cards}
              mode={active.mode}
              side={active.side}
              jump={jump}
              ask={ask}
              stop={() => {
                start(undefined);
                setTab('Cards');
                setPane('Library');
              }}
              submit={(r) => commit((d) => recordResult(d, r))}
            />
          </section>
        )}
        <aside className="gg-chat">
          <div className="gg-head">
            <b>Subject tutor</b>
            <small>{session?.id ?? 'Offline mock'}</small>
          </div>
          {common ? (
            <Tutor
              key={viewKey + ':' + subject?.rev + ':' + JSON.stringify(anchor)}
              {...common}
              passage={active && !reading ? '' : passage}
              anchor={active && !reading ? undefined : anchor}
              book={active && !reading ? undefined : book}
              prompt={prompt}
              prepare={(filter) => {
                prepare({ filter });
                setTab('Prepare');
                setPane('Library');
              }}
              draftCards={(text, notes) => {
                draft({ scope: token, text, notes });
                setTab('Generate');
                setPane('Library');
              }}
            />
          ) : (
            <p>Choose a subject to start a conversation. No textbook is required.</p>
          )}
        </aside>
      </main>
    </div>
  );
}
const promptName = (name: string) => window.prompt('Subject name', name);
