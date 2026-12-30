import { useEffect, useState, useRef, useSyncExternalStore } from 'react';
import { newId } from '../domain';
import { MathText } from '../interactive/MathText';
import { current, type Subject } from '../subjects/model';
import { listSubjects, subscribeSubjectChanges } from '../subjects/store';
import { providerLabels } from '../tutor/providers';
import { tutorRuntime } from '../tutor/runtime';
import {
  type ChatBook,
  type Thread,
  type Memory,
  visibleMessages,
  findThread,
  bulkText,
  branchAt,
  correctTurn,
  appendMessage,
  previewRemoval,
  removeThread,
} from './chatModel';
import { chatSnapshot, startThread, takeLaunch, useChats, updateChats } from './chatStore';
import { projectChat, materials } from './chatContext';
import { summaryReceipt } from './continuity';
import { summarize, tutorTurn, modules } from './chatTutor';
import { promptRevision } from './prompts';
import { useFacts, getProfile, readFacts } from './library';
import { traceEvent } from './meter';
import { ProblemDraft } from './ProblemDraft';
import './chat.css';

type Props = {
  subjects: Subject[];
  active?: string;
  open: (id: string) => void;
  goSubject: (id: string, tab: string) => void;
  goAttempt?: (id: string) => void;
};
function errorText(e: unknown) {
  if (e instanceof DOMException && e.name === 'QuotaExceededError')
    return 'Storage is full. Save a backup, free space, then try again.';
  if (e instanceof Error && e.name === 'Error' && e.message.length < 190) return e.message;
  return 'Could not complete this request. Your draft is unchanged. Check your tutor or local storage and retry.';
}
export function Chat(props: Props) {
  const book = useChats();
  const thread = book.threads.find((t) => t.id === props.active);
  const [query, search] = useState('');
  const [filter, select] = useState('recent');
  const [error, report] = useState('');
  const create = () => {
    try {
      props.open(startThread());
    } catch (e) {
      report(errorText(e));
    }
  };
  if (thread)
    return <Conversation key={thread.id} {...props} book={book} thread={thread} create={create} />;
  const terms = query.trim().toLocaleLowerCase();
  const hits = new Set(
    terms
      ? book.messages
          .filter((m) => !m.omitted && (m.correction ?? m.text).toLocaleLowerCase().includes(terms))
          .map((m) => m.id)
      : [],
  );
  const list = book.threads
    .filter(
      (t) =>
        (filter === 'all' ||
          (filter === 'archived'
            ? t.archived
            : !t.archived &&
              (filter === 'recent' ||
                (filter === 'pinned'
                  ? t.pinned
                  : filter === 'unclassified'
                    ? !t.subject
                    : t.subject === filter)))) &&
        (!terms || t.title.toLocaleLowerCase().includes(terms) || t.turns.some((k) => hits.has(k))),
    )
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updated.localeCompare(a.updated));
  return (
    <section className="wi-chat wi-mail">
      <header>
        <h1>Chats</h1>
        <button onClick={create}>New chat</button>
      </header>
      {error && <p role="alert">{error}</p>}
      {props.active && (
        <p role="status">That conversation is no longer available. Choose another chat.</p>
      )}
      <div className="wi-chat-row">
        <label>
          Search chats
          <input
            type="search"
            value={query}
            onChange={(e) => search(e.target.value)}
            placeholder="Title or message"
          />
        </label>
        <label>
          Show conversations
          <select value={filter} onChange={(e) => select(e.target.value)}>
            <option value="recent">Recent</option>
            <option value="pinned">Pinned</option>
            <option value="unclassified">Unclassified</option>
            <option value="archived">Archived</option>
            <option value="all">All chats</option>
            {props.subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!list.length && (
        <p>
          {book.threads.length
            ? 'No matching chats. Try All chats.'
            : 'Start with any question. You can add a subject later.'}
        </p>
      )}
      {list.map((t) => (
        <button key={t.id} onClick={() => props.open(t.id)}>
          <strong>{t.title}</strong>
          <small>
            {t.pinned ? 'Pinned · ' : ''}
            {t.archived ? 'Archived · ' : ''}
            {props.subjects.find((s) => s.id === t.subject)?.name ||
              (t.subject ? 'Missing subject' : 'Unclassified')}{' '}
            · {t.turns.length} messages · {t.updated.slice(0, 10)}
            {t.draft ? ' · Draft' : ''}
          </small>
        </button>
      ))}
    </section>
  );
}
function Conversation(p: Props & { thread: Thread; book: ChatBook; create: () => void }) {
  const { thread: t, book } = p;
  const subject = p.subjects.find((s) => s.id === t.subject);
  const messages = visibleMessages(book, t);
  const [busy, setBusy] = useState(false),
    [status, notice] = useState(''),
    [manage, toggle] = useState(false);
  const [rename, setTitle] = useState(t.title);
  const [fix, edit] = useState<{ id: string; text: string }>();
  const [proposal, preview] = useState<ChatBook>();
  const [unsaved, local] = useState<{ draft: string; pasted: boolean }>();
  const draft = unsaved?.draft ?? t.draft,
    pasted = unsaved?.pasted ?? t.pasted;
  const [summary, select] = useState<{
    stamp: string;
    rows: Awaited<ReturnType<typeof summarize>>;
  }>();
  const [showPolicy, explain] = useState(false);
  const facts = useFacts();
  const session = useSyncExternalStore(tutorRuntime.subscribe, tutorRuntime.getSession);
  const route = session?.id ?? 'mock';
  const pending = useRef<AbortController | undefined>(undefined);
  const composer = useRef<HTMLTextAreaElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const timeline = useRef<HTMLDivElement>(null);
  const stamp = JSON.stringify([
    t.revision,
    facts.rev,
    subject?.rev,
    tutorRuntime.selectionVersion,
    book.threads.map((a) => [a.id, a.revision]),
  ]);
  const extracts = summary?.stamp === stamp ? summary.rows : undefined;
  const controlInput = {
    question: draft.trim(),
    subject,
    profile: t.memory === 'shared' ? getProfile() : [],
    summary: extracts?.map((m) => m.id),
  };
  const excerptOptions = subject ? materials(subject) : [];
  const unavailable =
    (t.subject && !subject) || (t.material && !excerptOptions.some((e) => e.id === t.material));
  const removal = proposal ? previewRemoval(proposal, t.id) : undefined;
  function inspectContext() {
    try {
      const chosen = projectChat(book, t, controlInput);
      return (
        <details>
          <summary>
            Inspect selection · {chosen.context.length} records and {chosen.preferences.length}{' '}
            preferences
          </summary>
          {chosen.passage && <p>Chosen sentence · {chosen.passage.text}</p>}
          {chosen.preferences.map((v, i) => (
            <p key={i}>{v}</p>
          ))}
          {chosen.context.map((c) => (
            <p key={c.id}>
              {c.kind} · {c.text}
            </p>
          ))}
          <small>
            {chosen.omitted} additional matching records omitted for length. Rechecked when you
            send.
          </small>
        </details>
      );
    } catch (e) {
      return <p>{errorText(e)}</p>;
    }
  }
  function stop() {
    pending.current?.abort();
    pending.current = undefined;
    setBusy(false);
  }
  function act(change: (b: ChatBook, t: Thread) => void, reset = true) {
    if (reset) {
      stop();
      select(undefined);
      notice('');
    }
    try {
      updateChats((d) => {
        const old = findThread(d, t.id);
        change(d, old);
        if (reset) old.revision++;
      }, book);
      return true;
    } catch (e) {
      notice(errorText(e));
      return false;
    }
  }
  function revise(fn: (row: Thread) => void) {
    act((_, row) => fn(row));
  }
  function checkSource() {
    if (unavailable)
      throw Error('A selected reference is missing. Change your subject or material, then retry.');
  }
  async function run(mode: 'turn' | 'summary' | 'combined') {
    if (pending.current || (mode === 'turn' && !controlInput.question)) return;
    if (
      mode === 'turn' &&
      subject &&
      /^(?:please )?prepare (?:this|the) article[.!]?$/i.test(controlInput.question)
    ) {
      p.goSubject(subject.id, 'Prepare');
      return;
    }
    const request = new AbortController(),
      activity = newId();
    pending.current = request;
    setBusy(true);
    notice('');
    const verify = async () => {
      if (subject && (await listSubjects()).find((s) => s.id === subject.id)?.rev !== subject.rev)
        throw Error('This subject changed. Reopen it to check your context.');
      request.signal.throwIfAborted();
      if (
        chatSnapshot() !== book ||
        readFacts().rev !== facts.rev ||
        tutorRuntime.getSession() !== session
      )
        throw Error('Context changed. Review the new scope and retry.');
    };
    try {
      checkSource();
      await verify();
      if (mode !== 'turn') {
        const rows = await summarize(book, t, mode === 'combined', request.signal, activity);
        await verify();
        select({ stamp, rows });
        return;
      }
      const input = projectChat(book, t, controlInput);
      const ids = modules(t, input);
      const version = promptRevision(ids, t.subject);
      const answer = await tutorTurn(t, input, request.signal, activity);
      await verify();
      if (version !== promptRevision(ids, t.subject))
        throw Error('The teaching settings changed. Retry the question.');
      const messageIds = new Set(messages.map((m) => m.id));
      updateChats((d) => {
        const row = findThread(d, t.id);
        const meta = {
          route,
          scope: t.revision,
          version,
          operation: activity,
          material: t.material,
        } as const;
        const user = appendMessage(d, row, 'user', input.question, { ...meta, private: pasted });
        const uses = [
          user.id,
          ...input.context
            .filter((m) => messageIds.has(m.id) || d.messages.some((other) => other.id === m.id))
            .map((m) => m.id),
        ];
        appendMessage(d, row, 'assistant', answer, { ...meta, uses, hint: ids.includes('P04') });
        row.draft = '';
        row.pasted = false;
      }, book);
      local(undefined);
      select(undefined);
      traceEvent({ activity, action: 'write', surface: 'chat', ids });
      requestAnimationFrame(() => composer.current?.focus());
    } catch (e) {
      if (!request.signal.aborted) notice(errorText(e));
    } finally {
      if (pending.current === request) {
        pending.current = undefined;
        setBusy(false);
      }
    }
  }
  useEffect(() => {
    const onChange = () => {
      if (pending.current) {
        stop();
        notice('Context changed. Review the draft before retrying.');
      }
      select(undefined);
      edit(undefined);
    };
    const off = subscribeSubjectChanges((id) => {
      if (t.subject === id) onChange();
    });
    const provider = tutorRuntime.subscribe(onChange);
    window.addEventListener('storage', onChange);
    window.addEventListener('wi:library', onChange);
    return () => {
      pending.current?.abort();
      off();
      provider();
      window.removeEventListener('storage', onChange);
      window.removeEventListener('wi:library', onChange);
    };
  }, [t.subject]);
  useEffect(() => {
    const timer = setTimeout(() => {
      if (takeLaunch(t.id, t.draft)) void run('turn');
    }, 0);
    return () => clearTimeout(timer);
  }, [t.id]);
  useEffect(() => {
    const el = timeline.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [t.turns.length]);
  useEffect(() => {
    if (proposal) dialog.current?.showModal();
  }, [proposal]);
  function switchSubject(id: string) {
    if (
      id &&
      t.memory === 'shared' &&
      !confirm(
        'Use eligible learning from the selected subject on future turns? Earlier messages and attempts keep their original subject.',
      )
    )
      return;
    revise((a) => {
      a.subject = id || undefined;
      a.material = undefined;
      a.includeArchived = false;
    });
  }
  function remove(erase: boolean) {
    if (book !== proposal) {
      preview(undefined);
      notice('Chat changed. Review the deletion again.');
      return;
    }
    if (act((d) => removeThread(d, t.id, erase))) p.open('');
    else preview(undefined);
  }
  return (
    <section className="wi-chat wi-conversation">
      <header>
        <button onClick={() => p.open('')}>All chats</button>
        <h1>{t.title}</h1>
        <button aria-expanded={manage} onClick={() => toggle(!manage)}>
          Manage chat
        </button>
        <button onClick={p.create}>New chat</button>
      </header>
      {manage && (
        <section className="wi-chat-manage">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              revise((r) => {
                r.title = rename.trim();
              });
            }}
            className="wi-chat-row"
          >
            <label>
              Chat title
              <input value={rename} maxLength={200} onChange={(e) => setTitle(e.target.value)} />
            </label>
            <button disabled={!rename.trim()}>Rename</button>
            <button type="button" onClick={() => revise((a) => (a.pinned = !a.pinned))}>
              {t.pinned ? 'Unpin chat' : 'Pin chat'}
            </button>
            <button type="button" onClick={() => revise((a) => (a.archived = !a.archived))}>
              {t.archived ? 'Restore' : 'Archive'}
            </button>
            <button type="button" onClick={() => preview(book)}>
              Delete chat
            </button>
          </form>
          <label>
            <input
              type="checkbox"
              checked={t.eligible}
              onChange={(e) => revise((a) => (a.eligible = e.target.checked))}
            />{' '}
            Eligible for retrieval from other chats and summaries
          </label>
          <small>
            Archiving hides this chat from Recent. Turn off retrieval to keep it out of other chats
            even when archives are included.
          </small>
        </section>
      )}
      {t.lineage && (
        <small>
          {t.lineage.removed ? (
            'Earlier chat removed. Shared messages are retained where permitted.'
          ) : (
            <button onClick={() => p.open(t.lineage!.parent)}>Parent chat</button>
          )}{' '}
          Branch through message {t.turns.indexOf(t.lineage.cutoff) + 1}. Shared memory may add
          later observations when enabled.
        </small>
      )}
      {t.attempt && p.goAttempt && (
        <button className="wi-back" onClick={() => p.goAttempt?.(t.attempt!)}>
          Return to attempt
        </button>
      )}
      <div ref={timeline} className="wi-talk" tabIndex={0} aria-label="Transcript" role="region">
        {!messages.length && (
          <p>
            Ask your first question. A new conversation can use shared learning only if you choose
            it below.
          </p>
        )}
        {messages.map((m, i) => (
          <article key={m.id}>
            <small>
              {m.role === 'user' ? 'You' : m.role === 'assistant' ? 'Tutor' : 'Problem'}
              {m.route ? ' · ' + providerLabels[m.route] : ''}
              {m.hint ? ' · Hint' : ''}
              {m.page ? ' · Page ' + m.page : ''}
              {m.subject && m.subject !== t.subject ? ' · Earlier subject' : ''}
              {m.correction ? ' · Corrected for every branch' : ''}
            </small>
            <MathText text={m.correction ?? m.text} />
            {!m.omitted && (
              <>
                <div className="wi-chat-row">
                  <button
                    aria-label="Branch here"
                    title={'New branch through message ' + (i + 1)}
                    onClick={() => {
                      let id = '';
                      if (
                        act((d) => {
                          id = branchAt(d, t.id, m.id).id;
                        })
                      ) {
                        traceEvent({ surface: 'chat', action: 'local' });
                        p.open(id);
                      }
                    }}
                  >
                    Branch here
                  </button>
                  {m.role === 'user' && !m.legacy && (
                    <button onClick={() => edit({ id: m.id, text: m.correction ?? m.text })}>
                      Correct
                    </button>
                  )}
                  {m.correction && (
                    <details>
                      <summary>Original statement</summary>
                      <p>{m.text}</p>
                    </details>
                  )}
                </div>
                {fix?.id === m.id && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (act((d) => correctTurn(d, m.id, fix.text))) edit(undefined);
                    }}
                  >
                    <label>
                      Correction for all branches
                      <textarea
                        value={fix.text}
                        maxLength={4000}
                        onChange={(e) => edit({ ...fix, text: e.target.value })}
                      />
                    </label>
                    <small>
                      Earlier replies using this message will be withdrawn. The original statement
                      remains in history.
                    </small>
                    <button disabled={!fix.text.trim()}>Apply correction</button>
                    <button type="button" onClick={() => edit(undefined)}>
                      Cancel
                    </button>
                  </form>
                )}
                {subject &&
                  m.subject === subject.id &&
                  t.memory === 'shared' &&
                  m.role === 'user' &&
                  !m.private &&
                  !m.attempt &&
                  !m.legacy && <ProblemDraft subject={subject} text={m.correction ?? m.text} />}
              </>
            )}
          </article>
        ))}
      </div>
      <section className="wi-compose">
        <div className="wi-chat-row">
          <label>
            Subject
            <select
              aria-label="Chat subject"
              value={t.subject ?? ''}
              onChange={(e) => switchSubject(e.target.value)}
            >
              <option value="">Unclassified</option>
              {t.subject && !subject && <option value={t.subject}>Unavailable subject</option>}
              {p.subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Material
            <select
              aria-label="Material"
              value={t.material ?? ''}
              onChange={(e) => revise((a) => (a.material = e.target.value || undefined))}
            >
              <option value="">No excerpt</option>
              {t.material && !excerptOptions.some((n) => n.id === t.material) && (
                <option value={t.material}>Unavailable excerpt</option>
              )}
              {excerptOptions.map((n) => (
                <option key={n.id} value={n.id}>
                  {current(n).slice(0, 90)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Prior learning
            <select
              aria-label="Prior learning"
              value={t.memory}
              onChange={(e) =>
                revise((a) => {
                  a.memory = e.target.value as Memory;
                  a.includeArchived = false;
                })
              }
            >
              <option value="fresh">None · fresh question</option>
              <option value="thread">This chat</option>
              <option value="shared">Shared learning</option>
              <option value="independent">Independent attempt</option>
            </select>
          </label>
          <button onClick={() => explain(!showPolicy)} aria-expanded={showPolicy}>
            Context details
          </button>
          {subject && (
            <button onClick={() => p.goSubject(subject.id, 'Prepare')}>Prepare reading</button>
          )}
        </div>
        {showPolicy && (
          <section className="wi-chat-policy">
            <small>
              {t.memory === 'fresh'
                ? 'No earlier turns, summaries, preferences or observations.'
                : t.memory === 'shared'
                  ? 'Your statements, active preferences and relevant observations from this subject. Other chats require an explicit selection below.'
                  : t.memory === 'thread'
                    ? 'Your earlier questions and corrections in this subject only. No saved preferences or other chats.'
                    : 'Only the problem and your earlier steps in this chat. No tutor hints, other chats or observations.'}{' '}
              The current question and any chosen saved sentence go to {providerLabels[route]}.
              Images, solutions, tools and remote history are excluded. Saved sentences can be
              selected after choosing a subject.
            </small>
            {inspectContext()}
            {t.memory === 'shared' && (
              <label>
                <input
                  type="checkbox"
                  checked={t.includeArchived}
                  onChange={(e) => revise((a) => (a.includeArchived = e.target.checked))}
                />{' '}
                Include eligible archived chats
              </label>
            )}
            {t.memory !== 'independent' && t.memory !== 'fresh' && (
              <button disabled={busy || !t.eligible} onClick={() => void run('summary')}>
                Summarize this chat
              </button>
            )}
            {t.memory === 'shared' && subject && (
              <button disabled={busy || !t.eligible} onClick={() => void run('combined')}>
                Combine related chats
              </button>
            )}
          </section>
        )}
        {!extracts &&
          !unavailable &&
          [false, true].map((cross) => {
            const rows = summaryReceipt(book, t, cross);
            return rows ? (
              <button key={String(cross)} onClick={() => select({ stamp, rows })}>
                Review refreshed {cross ? 'linked' : 'chat'} context
              </button>
            ) : null;
          })}
        {extracts && (
          <div className="wi-chat-policy">
            <strong>Selected context</strong>
            <small>
              Extracts from up to six eligible records. Repeated attempts count once. Selected to
              inform the next reply.
            </small>
            {extracts.map((x) => (
              <p key={x.id}>
                {x.kind} · {x.text}
              </p>
            ))}
            {!extracts.length && <small>No extracts selected.</small>}
            <button onClick={() => select(undefined)}>Discard context</button>
          </div>
        )}
        {t.memory === 'independent' && messages.some((m) => m.hint) && (
          <small>
            A hint is visible above. Branch before it or start a new chat for a clean view.
          </small>
        )}
        {unavailable && (
          <p role="alert">
            A selected reference is unavailable. Change your subject or material to continue.
          </p>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run('turn');
          }}
          className="wi-chat-row"
        >
          <textarea
            ref={composer}
            aria-label="Message"
            placeholder="Ask a question…"
            rows={2}
            disabled={busy}
            maxLength={4000}
            value={draft}
            onPaste={() => local({ draft, pasted: true })}
            onChange={(e) => {
              const value = e.target.value,
                privateText = !!value && (pasted || bulkText(value));
              if (
                act((_, a) => {
                  a.draft = value;
                  a.pasted = privateText;
                }, false)
              )
                local(undefined);
              else local({ draft: value, pasted: privateText });
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                if (!unavailable) void run('turn');
              }
            }}
          />
          {busy ? (
            <button
              type="button"
              onClick={() => {
                stop();
                notice('Stopped. Your draft has been kept.');
              }}
            >
              Stop reply
            </button>
          ) : (
            <button disabled={!draft.trim() || !!unavailable}>Send</button>
          )}
        </form>
        {pasted && (
          <small>
            Private material will be sent with this question. The message and its reply stay out of
            exports and later context.
          </small>
        )}
        <div role="status">{busy ? 'Waiting for tutor…' : status}</div>
      </section>
      {removal && (
        <dialog ref={dialog} aria-labelledby="wi-remove" onCancel={() => preview(undefined)}>
          <h2 id="wi-remove">Delete this conversation?</h2>
          <p>
            {removal.unique} unique messages and its draft will be removed. {removal.shared} shared
            messages are still used in {removal.affected} other chats. Search and context selections
            will update.
          </p>
          <p>
            Erasing shared content also removes the shared messages and {removal.dependent}{' '}
            dependent replies from surviving chats. Previously exported copies, approved notes and
            practice records remain.
          </p>
          <button onClick={() => preview(undefined)}>Cancel</button>
          <button onClick={() => remove(false)}>Remove this chat</button>
          {removal.shared > 0 && (
            <button onClick={() => remove(true)}>Erase shared content too</button>
          )}
        </dialog>
      )}
    </section>
  );
}
