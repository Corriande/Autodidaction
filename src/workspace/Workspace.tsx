import {
  useEffect,
  useLayoutEffect,
  useState,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import {
  BookOpen,
  MessagesSquare,
  LibraryBig,
  House,
  Layers,
  CalendarDays,
  Compass,
  Settings,
  PanelLeft,
  ArrowLeft,
  Database,
  Sparkles,
  NotebookTabs,
  ArrowUp,
  FilePlus2,
  ChevronRight,
  GraduationCap,
  Plus,
  Pin,
  RefreshCw,
  Upload,
  PanelRightOpen,
} from 'lucide-react';
import { App } from '../ui/App';
import { environment } from '../app/Environment';
import { agenda } from '../subjects/concepts';
import { newSubject, type Subject } from '../subjects/model';
import { listSubjects, subscribeSubjectChanges } from '../subjects/store';
import { SubjectSpace } from '../subjects/SubjectSpace';
import { tutorRuntime } from '../tutor/runtime';
import { ProviderSettings } from '../ui/ProviderSettings';
import { ExtractionSettings } from '../ui/ExtractionSettings';
import { SearchSettings } from '../ui/SearchSettings';
import { NlpSettings } from '../subjects/NlpSettings';
import { Chat } from './Chat';
import { useChats, startThread } from './chatStore';
import { type Memory } from './chatModel';
import { Task, go, study } from './Task';
import { useFacts, amend, editFacts, scratch, listenLibrary } from './library';
import { stats, options, resolve, prioritize, usable } from './actions';
import { Interview, Proof, Planner } from './Interview';
import { confirmed, ledger } from './refresh';
import { PromptSettings, UsagePanel, TracePanel, UsageBadge } from './PromptSettings';
import { Sources } from './SourcesPanel';
import { Refresh, Insights, Inspector, Connections, Measure } from './Reflection';
import './workspace.css';

const links = [
  ['home', 'Home', House],
  ['chats', 'Chats', MessagesSquare],
  ['sources', 'Sources', LibraryBig],
  ['reader', 'Textbooks', BookOpen],
  ['subjects', 'Subjects', NotebookTabs],
  ['knowledge', 'Knowledge', Compass],
  ['practice', 'Practice', Layers],
  ['review', 'Review', CalendarDays],
  ['state', 'Learning state', Database],
  ['refresh', 'Refresh', Sparkles],
  ['settings', 'Settings', Settings],
] as const;
const hash = () => location.hash.slice(1) || 'home';
const subscribe = (cb: () => void) => {
  addEventListener('hashchange', cb);
  return () => removeEventListener('hashchange', cb);
};
const openChat = (id: string) => go(id ? 'chats/' + id : 'chats');
const when = (value?: string) => (value ? new Date(value).toLocaleDateString() : '—');
const remember = new Map<string, { scroll: number; focus?: WeakRef<HTMLElement>; index: number }>();
function useSubjects(route: string) {
  const [all, set] = useState<Subject[]>([]),
    [error, warn] = useState(''),
    [ready, loaded] = useState(false);
  useEffect(() => {
    let current = 0;
    function reload() {
      const stamp = ++current;
      listSubjects()
        .then((rows) => {
          if (stamp === current) {
            set(rows);
            loaded(true);
            warn('');
          }
        })
        .catch(() => warn('Unable to read local subjects. Check storage and reload.'));
    }
    reload();
    const stop = subscribeSubjectChanges(reload),
      off = listenLibrary(reload);
    window.addEventListener('wi:subjects', reload);
    window.addEventListener('wi:connections', reload);
    return () => {
      ++current;
      stop();
      off();
      window.removeEventListener('wi:subjects', reload);
      window.removeEventListener('wi:connections', reload);
    };
  }, [route]);
  return { all, ready, error };
}

async function launch(id: string, tab: string, source?: string) {
  const s = (await listSubjects()).find((x) => x.id === id);
  if (!s) throw Error('Subject no longer available. Return to Subjects.');
  const action = resolve(s, tab);
  if (!action.available) {
    go('sources/' + s.id);
    return;
  }
  if (tab === 'Problem' || tab === 'Plan') return go(tab.toLowerCase() + '/' + id);
  if (tab === 'Discuss') return openChat(startThread({ subject: id }));
  if (tab === 'Prepare') {
    const choices = s.sources.filter(usable);
    if (!source && choices.length === 1) source = choices[0].id;
    if (!choices.some((t) => t.id === source)) return go('sources/' + id);
  }
  go(study(id, tab, source));
}
function SubjectTile({ s }: { s: Subject }) {
  const w = useFacts(),
    pins = w.pins[s.id] || [],
    activity = stats(s);
  const rec = confirmed(s, 'Standard') ?? confirmed(s, 'Quick');
  const ranked = prioritize(s, pins, rec?.actions ?? [], w.dismissed);
  return (
    <article className="wi-sheet wi-tile">
      <div className="wi-between">
        <div className="wi-kicker">
          {s.sources.filter((t) => !t.removed).length} sources · {s.cards.length} cards
        </div>
        {!!activity.due.length && (
          <button className="wi-due" onClick={() => go(study(s.id, 'Review'))}>
            {activity.due.length} due
          </button>
        )}
      </div>
      <h2>
        <button className="wi-plain" onClick={() => go(study(s.id, 'Sources'))}>
          {s.name}
          <ChevronRight size={16} />
        </button>
      </h2>
      <p>
        {s.goals.find((g) => !g.archived)?.title || 'Choose a material or start a conversation.'}
      </p>
      <div className="wi-row">
        {ranked.slice(0, 3).map((a) => (
          <Task key={a.id} run={() => launch(s.id, a.tab)}>
            {pins.includes(a.tab) && <Pin size={13} />}
            {a.available ? a.label : 'Reconnect · ' + a.label}
          </Task>
        ))}
      </div>
      <details>
        <summary>All tools</summary>
        <p>
          Last note {when(activity.study)} · Practice {when(activity.practice)} · Review set{' '}
          {when(activity.review)}
        </p>
        {options(s).map((a) => (
          <div key={a.tab} className="wi-between wi-item">
            <Task run={() => launch(s.id, a.tab)}>{a.label}</Task>
            <span>{a.reason}</span>
            {rec?.actions.includes(a.tab) && !w.dismissed.includes(s.id + a.tab) && (
              <button onClick={() => editFacts((d) => d.dismissed.push(s.id + a.tab))}>
                Dismiss suggestion
              </button>
            )}
            <button
              aria-label={'Pin ' + a.label}
              aria-pressed={pins.includes(a.tab)}
              onClick={() =>
                editFacts((d) => {
                  d.pins[s.id] = pins.includes(a.tab)
                    ? pins.filter((x) => x !== a.tab)
                    : [a.tab, ...pins];
                })
              }
            >
              <Pin size={15} />
            </button>
          </div>
        ))}
      </details>
    </article>
  );
}
function Subjects({ all }: { all: Subject[] }) {
  const [name, set] = useState(''),
    [query, filter] = useState(() => scratch('subjectFilter')),
    [error, report] = useState('');
  return (
    <>
      <div className="wi-between">
        <h2>Subjects</h2>
        {!!all.length && (
          <input
            aria-label="Find subject"
            type="search"
            placeholder="Find subject"
            value={query}
            onChange={(e) => {
              filter(e.target.value);
              scratch('subjectFilter', e.target.value);
            }}
          />
        )}
      </div>
      <div className="wi-tiles">
        {all
          .filter((s) => s.name.toLowerCase().includes(query.toLowerCase()))
          .map((s) => (
            <SubjectTile key={s.id} s={s} />
          ))}
        <form
          className="wi-sheet wi-create"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              const s = await amend(newSubject(name), () => {});
              set('');
              go(study(s.id, 'Sources'));
            } catch {
              report('Could not create this subject. Check your name and storage.');
            }
          }}
        >
          <label>
            New subject
            <input
              placeholder="e.g. Linear algebra"
              value={name}
              required
              maxLength={300}
              onChange={(e) => set(e.target.value)}
            />
          </label>
          <button disabled={!name.trim()}>
            <Plus size={16} />
            Create subject
          </button>
          {error && <p role="alert">{error}</p>}
        </form>
      </div>
    </>
  );
}
type OpenTask = { path: string; label: string; sub: string };
function Continue({ all, reader }: { all: Subject[]; reader: OpenTask[] }) {
  const w = useFacts(),
    book = useChats();
  const todo = w.problems
    .filter((p) => all.some((s) => s.id === p.subject && !s.attempts.some((a) => a.id === p.id)))
    .reverse();
  const due = all.filter((s) => stats(s).due.length > 0);
  const rows = [
    ...todo.map((p) => ({ path: 'attempt/' + p.id, label: p.question, sub: 'Continue problem' })),
    ...all
      .filter((s) => s.mixed)
      .map((s) => ({ path: study(s.id, 'Evidence'), label: s.name, sub: 'Resume mixed practice' })),
    ...due.map((s) => ({
      path: study(s.id, 'Review'),
      label: s.name,
      sub: stats(s).due.length + ' due',
    })),
    ...book.threads
      .filter((t) => !t.archived)
      .sort((a, b) => b.updated.localeCompare(a.updated))
      .slice(0, 4)
      .map((t) => ({
        path: 'chats/' + t.id,
        label: t.title,
        sub: t.draft ? 'Continue draft' : 'Continue chat',
      })),
  ];
  rows.unshift(...reader);
  if (!rows.length) return null;
  return (
    <section>
      <h2>Continue studying</h2>
      <div className="wi-tiles">
        {rows
          .filter((r, i) => rows.findIndex((x) => x.path === r.path) === i)
          .map((r) => (
            <button className="wi-resume" key={r.path} onClick={() => go(r.path)}>
              <span>
                <small>{r.sub}</small>
                <span className="wi-resume-name" title={r.label}>
                  {r.label}
                </span>
              </span>
              <ChevronRight size={20} />
            </button>
          ))}
      </div>
    </section>
  );
}
function Home({
  all,
  reader,
  pdf,
  importFile,
}: {
  all: Subject[];
  reader: OpenTask[];
  pdf: () => void;
  importFile: () => void;
}) {
  const [text, write] = useState(() => scratch('invitation')),
    [subject, pick] = useState(() => scratch('invitationSubject')),
    [memory, scope] = useState<Memory>('thread');
  const pasted = useRef(false);
  const [error, warn] = useState('');
  const count = all.filter((s) => !confirmed(s, 'Quick')).length;
  const jobs = ledger(),
    last = jobs.success;
  return (
    <div className="wi-page wi-home">
      <div className="wi-between">
        <div className="wi-kicker">Your study space</div>
        <button className="wi-plain" onClick={() => go('welcome')}>
          <GraduationCap size={17} />
          Welcome
        </button>
      </div>
      <h1>What are you studying today?</h1>
      <form
        className="wi-sheet wi-composer"
        onSubmit={(event) => {
          event.preventDefault();
          try {
            if (subject && !all.some((s) => s.id === subject)) throw Error();
            if (subject && /^(?:please )?prepare (?:this|the) article[.!]?$/i.test(text.trim())) {
              void launch(subject, 'Prepare').catch(() =>
                warn('Check this subject and try again.'),
              );
              return;
            }
            const id = startThread({
              question: text.trim(),
              subject: subject || undefined,
              memory,
              pasted: pasted.current,
            });
            scratch('invitation', '');
            scratch('invitationSubject', '');
            openChat(id);
          } catch {
            warn('Could not save this conversation. Check the subject and available storage.');
          }
        }}
      >
        <textarea
          rows={2}
          aria-label="Study question"
          maxLength={4000}
          value={text}
          placeholder="Ask a question or describe what you want to learn…"
          onPaste={() => (pasted.current = true)}
          onChange={(e) => {
            write(e.target.value);
            scratch('invitation', e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && text.trim()) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
        />
        <div className="wi-row">
          <select
            aria-label="Subject for question"
            value={subject}
            onChange={(e) => {
              pick(e.target.value);
              scratch('invitationSubject', e.target.value);
            }}
          >
            <option value="">No subject</option>
            {all.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Prior learning"
            value={memory}
            onChange={(e) => scope(e.target.value as Memory)}
          >
            <option value="thread">This chat only</option>
            <option value="fresh">No prior learning</option>
            <option value="shared">Linked learning</option>
          </select>
          <button type="submit" className="primary" disabled={!text.trim()}>
            Ask
            <ArrowUp size={17} />
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
      </form>
      <div className="wi-row wi-quick">
        <button onClick={pdf}>
          <FilePlus2 size={17} />
          Open PDF
        </button>
        <button onClick={() => go('sources')}>Add material</button>
        <button onClick={() => openChat(startThread())}>New chat</button>
        <button onClick={importFile}>
          <Upload size={16} />
          Import learning state
        </button>
      </div>
      <Continue all={all} reader={reader} />
      <Subjects all={all} />
      <div className="wi-tiles wi-status">
        <section className="wi-sheet">
          <h3>Learning state</h3>
          <Measure />
          <button onClick={() => go('state')}>Inspect and save</button>
        </section>
        <section className="wi-sheet">
          <h3>Intelligence Refresh</h3>
          <p>
            {last ? last.mode + ' · ' + when(last.at) : 'No refresh yet'} · {count} pending Quick
            checks
          </p>
          {jobs.last && jobs.last.at !== last?.at && (
            <small>
              Last run · {jobs.last.mode} · {when(jobs.last.at)}
            </small>
          )}
          <button onClick={() => go('refresh')}>
            <RefreshCw size={15} />
            Preview changes
          </button>
        </section>
      </div>
      <Insights all={all} />
    </div>
  );
}
function Destination({ area, all }: { area: string; all: Subject[] }) {
  const work = useFacts();
  const tabs =
    area === 'practice'
      ? ['Cards', 'Evidence', 'Problem']
      : area === 'review'
        ? ['Review']
        : ['Concepts', 'Bank', 'Notes', 'Goals'];
  return (
    <div className="wi-page">
      <h1>{links.find((x) => x[0] === area)?.[1]}</h1>
      {area === 'knowledge' && <Connections all={all} />}
      {area === 'practice' && (
        <button onClick={() => go('reader')}>Textbook problems and lessons</button>
      )}
      {area === 'review' && (
        <p>
          Inspect deadlines and reasons before starting anything. For standalone reviews,{' '}
          <a href="#reader">open your textbook</a>.
        </p>
      )}
      <Continue all={all} reader={[]} />
      {!all.length && (
        <p>
          Create a subject to save cards, notes and reviews. <a href="#subjects">Create subject</a>
        </p>
      )}
      {all.map((s) => (
        <section key={s.id} className="wi-sheet">
          <h2>{s.name}</h2>
          {area === 'review' ? (
            s.reviews.length ? (
              agenda(s, new Date().toISOString()).map(({ r, due }) => (
                <p key={r.id}>
                  {due ? 'Due' : r.due ? 'Scheduled' : 'Unscheduled'} {when(r.due)} · {r.reason} ·
                  Last updated {when(r.at)}
                  {r.attempt &&
                    work.problems.some((p) => p.id === r.attempt && p.subject === s.id) && (
                      <a href={'#attempt/' + r.attempt}> · Inspect saved problem</a>
                    )}
                </p>
              ))
            ) : (
              <p>No scheduled work</p>
            )
          ) : (
            <p>
              {s.cards.length} cards · {s.concepts.length} concepts
            </p>
          )}
          <div className="wi-row">
            {tabs.map((t) => (
              <Task key={t} run={() => launch(s.id, t)}>
                {options(s).find((a) => a.tab === t)?.label}
              </Task>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
function SettingsPage({ all }: { all: Subject[] }) {
  const session = useSyncExternalStore(tutorRuntime.subscribe, tutorRuntime.getSession);
  const [id, pick] = useState('');
  return (
    <div className="wi-page wi-short">
      <h1>Settings</h1>
      <section className="wi-sheet">
        <h2>Models and usage</h2>
        <UsagePanel />
        <ProviderSettings active={session} sending={false} />
        <NlpSettings />
        <ExtractionSettings />
        <SearchSettings />
      </section>
      <section className="wi-sheet">
        <h2>Teaching defaults</h2>
        <label>
          Scope
          <select value={id} onChange={(e) => pick(e.target.value)}>
            <option value="">Global</option>
            {all.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <PromptSettings key={id} subject={id || undefined} />
      </section>
      <section className="wi-sheet">
        <h2>Personalization</h2>
        <div className="wi-row">
          <a href="#interview">Learning interview</a>
          <a href="#state">Memory</a>
          <a href="#sources">Source access</a>
          <a href="#refresh">Refresh</a>
        </div>
      </section>
      <TracePanel />
    </div>
  );
}

export function Workspace() {
  const route = useSyncExternalStore(subscribe, hash);
  const [area, id] = route.split('/');
  const { all, error, ready } = useSubjects(route);
  const w = useFacts();
  const [collapsed, toggle] = useState(() => innerWidth < 1050 || scratch('rail') === 'closed');
  const [file, upload] = useState<File>(),
    [failure, warn] = useState('');
  const [epoch, resetReader] = useState(0);
  const reader = useSyncExternalStore(environment.subscribe, environment.getSnapshot);
  const panel = useRef<HTMLDivElement>(null),
    pdf = useRef<HTMLInputElement>(null),
    picker = useRef<HTMLInputElement>(null);
  const focusIndex = useRef(-1);
  const focused = useRef<HTMLElement | null>(null),
    active = useRef(route);
  const [studyLabel, setStudyLabel] = useState('');
  const [studyPath, keepStudy] = useState(''),
    [mounted, keepBook] = useState(false);
  const [prior, back] = useState(false);
  useEffect(() => {
    const media = matchMedia('(max-width: 879px)');
    const resize = () => toggle(media.matches || scratch('rail') === 'closed');
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && media.matches && !document.querySelector('dialog[open]')) {
        toggle(true);
        document.querySelector<HTMLButtonElement>('.wi-bar button')?.focus();
      }
    };
    media.addEventListener('change', resize);
    window.addEventListener('keydown', escape);
    return () => {
      media.removeEventListener('change', resize);
      window.removeEventListener('keydown', escape);
    };
  }, []);
  const immersive = area === 'reader' || area === 'study';
  const current = all.find((s) => s.id === id);
  const p = w.problems.find((x) => x.id === id);
  const course = all.find((s) => s.id === p?.subject);
  const [, , targetTab, targetSource, targetPage] = (area === 'study' ? route : studyPath).split(
    '/',
  );
  const target = area === 'study' ? id : studyPath.split('/')[1];
  useEffect(() => {
    if (area === 'reader') keepBook(true);
    if (area === 'study') keepStudy(route);
    if (area !== 'sources') upload(undefined);
  }, [area, route]);
  useLayoutEffect(() => {
    const old = active.current;
    if (innerWidth < 880) toggle(true);
    if (old !== route) {
      back(true);
      warn('');
    }
    active.current = route;
    const point = remember.get(route);
    {
      const root = panel.current;
      if (!root) return;
      root.scrollTop = point?.scroll ?? 0;
      const fallback =
        point &&
        root.querySelectorAll<HTMLElement>(
          'main button,main a,main summary,main input,main textarea,main select',
        )[point.index];
      const owner = point?.focus?.deref();
      const control =
        owner?.isConnected && owner.offsetWidth ? owner : fallback?.offsetWidth ? fallback : root;
      control.focus({ preventScroll: true });
    }
    return () => {
      const focus = focused.current;
      if (remember.size >= 64) remember.delete(remember.keys().next().value!);
      remember.set(route, {
        focus: focus ? new WeakRef(focus) : undefined,
        index: focusIndex.current,
        scroll: panel.current?.scrollTop ?? 0,
      });
    };
  }, [route]);
  function read() {
    sessionStorage.removeItem('autodidaction.subject.open');
    resetReader((n) => n + 1);
    go('reader');
  }
  async function open(file?: File) {
    if (!file) return;
    try {
      await environment.hydrate();
      await environment.open(new Uint8Array(await file.arrayBuffer()), file.name);
      read();
    } catch {
      warn(
        'Could not open this PDF. Check the file and try again. Your earlier study is still available.',
      );
    }
  }
  function resume(id: string) {
    go('attempt/' + id);
  }
  function render(): ReactNode {
    if (area === 'home')
      return (
        <Home
          all={all}
          pdf={() => pdf.current?.click()}
          importFile={() => picker.current?.click()}
          reader={[
            ...(studyPath && studyLabel && all.some((x) => x.id === target)
              ? [{ path: studyPath, label: studyLabel, sub: 'Return to study' }]
              : []),
            ...(mounted && reader.data
              ? [
                  {
                    path: 'reader',
                    label:
                      reader.data.state.book.title + ' · p. ' + reader.data.state.reader.pageNumber,
                    sub: 'Return to textbook',
                  },
                ]
              : []),
          ]}
        />
      );
    if (area === 'chats')
      return (
        <Chat
          active={id}
          open={openChat}
          goSubject={(key, t) => void launch(key, t).catch((e) => warn(e.message))}
          subjects={all}
          goAttempt={resume}
        />
      );
    if (area === 'subjects')
      return (
        <div className="wi-page">
          <h1>Study by subject</h1>
          <Subjects all={all} />
        </div>
      );
    if (area === 'sources')
      return (
        <div className="wi-page">
          <Sources initialFile={file} onRead={read} requestedBook={id} />
          {current && <h2>Choose material for {current.name}</h2>}
          {all
            .filter((s) => !current || s.id === id)
            .map((s) => (
              <section className="wi-sheet" key={s.id}>
                <h2>{s.name}</h2>
                <button onClick={() => go(study(s.id, 'Sources'))}>Add an article or book</button>
                {s.sources
                  .filter((t) => !t.removed && t.enabled)
                  .map((t) => (
                    <div key={t.id} className="wi-between wi-item">
                      {t.title} · {t.version.slice(0, 8)}
                      {!usable(t) ? (
                        <a href={'#' + study(s.id, 'Sources', t.id)}>Reconnect material</a>
                      ) : (
                        <Task run={() => launch(s.id, 'Prepare', t.id)}>Prepare reading</Task>
                      )}
                    </div>
                  ))}
              </section>
            ))}
        </div>
      );
    if (area === 'settings') return <SettingsPage all={all} />;
    if (area === 'interview' || area === 'welcome')
      return <Interview revisit={area === 'interview'} all={all} />;
    if (area === 'state') return <Inspector all={all} />;
    if (area === 'refresh') return ready ? <Refresh all={all} /> : null;
    if (['knowledge', 'practice', 'review'].includes(area))
      return <Destination area={area} all={all} />;
    if (area === 'plan' && current) return <Planner key={id + current.rev} subject={current} />;
    if (area === 'problem' && current) return <Proof key={id} subject={current} open={resume} />;
    if (area === 'attempt' && course && p)
      return <Proof key={id} subject={course} problem={p} open={resume} />;
    return (
      <div className="wi-page">
        {ready
          ? 'This destination is unavailable. Return to Home or choose another subject.'
          : 'Loading…'}{' '}
        <a href="#home">Home</a>
      </div>
    );
  }
  return (
    <div
      className={'wi-shell' + (collapsed || immersive ? ' wi-collapsed' : '')}
      onFocusCapture={(e) => {
        if (panel.current?.contains(e.target)) {
          focused.current = e.target;
          focusIndex.current = Array.from(
            panel.current.querySelectorAll(
              'main button,main a,main summary,main input,main textarea,main select',
            ),
          ).indexOf(e.target);
        }
      }}
    >
      <div className="wi-bar">
        {!immersive && (
          <button
            className="wi-plain"
            aria-label="Toggle navigation"
            aria-expanded={!collapsed}
            onClick={() => {
              scratch('rail', collapsed ? 'open' : 'closed');
              toggle(!collapsed);
            }}
          >
            <PanelLeft size={20} />
          </button>
        )}
        <a className="wi-brand" href="#home" aria-label="Home">
          <BookOpen size={23} />
          <span>AutoDidaction</span>
        </a>
        {prior && (
          <button className="wi-plain" aria-label="Go back" onClick={() => history.back()}>
            <ArrowLeft size={17} />
          </button>
        )}
        {immersive && (
          <a className="wi-link" href="#home">
            Home
          </a>
        )}
        <a className="wi-model" href="#settings">
          <UsageBadge />
          <ChevronRight size={14} />
        </a>
      </div>
      <nav className="wi-nav" aria-label="Workspace" hidden={collapsed || immersive}>
        {links.map(([key, label, Icon]) => (
          <a
            key={key}
            href={'#' + key}
            aria-current={area === key ? 'page' : undefined}
            onClick={() => {
              if (innerWidth < 880) toggle(true);
            }}
          >
            <Icon size={18} />
            {label}
          </a>
        ))}
        <a href="/interactive_repo_graph/" target="_blank" rel="noreferrer">
          <PanelRightOpen size={18} />
          Explorer ↗
        </a>
      </nav>
      <div
        className="wi-main"
        tabIndex={-1}
        ref={panel}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && innerWidth < 880) toggle(true);
        }}
      >
        <input
          hidden
          type="file"
          ref={pdf}
          accept=".pdf"
          aria-label="Choose a PDF"
          onChange={(e) => {
            void open(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <input
          hidden
          type="file"
          ref={picker}
          accept=".library,.autodidaction,.subject"
          aria-label="Choose learning state"
          onChange={(e) => {
            if (e.target.files?.[0]) {
              upload(e.target.files[0]);
              go('sources');
            }
            e.target.value = '';
          }}
        />
        {(error || failure) && (
          <div className="wi-error" role="alert">
            {error || failure}
          </div>
        )}
        {(area === 'reader' || mounted) && (
          <div hidden={area !== 'reader'} className="wi-held">
            <App key={epoch} />
          </div>
        )}
        {target && all.some((x) => x.id === target) && (
          <div hidden={area !== 'study'} className="wi-held">
            <SubjectSpace
              key={area === 'study' ? route : studyPath}
              target={{
                id: target,
                tab: targetTab,
                source: targetSource,
                page: Number(targetPage) || 1,
              }}
              onActivity={setStudyLabel}
              standalone={reader.data}
              close={() => go('home')}
            />
          </div>
        )}
        {area === 'study' && ready && !current && (
          <div role="alert">
            This subject is unavailable. <a href="#subjects">Choose another</a>
          </div>
        )}
        {!immersive && <main key={route}>{render()}</main>}
      </div>
    </div>
  );
}
