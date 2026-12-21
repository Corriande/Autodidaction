import { webSearch } from '../search/client';
import { WebEvidence } from './WebEvidence';
import { MessageContent, type Submit } from '../interactive/Lesson';
import { ReadingBar } from './ReadingBar';
import { ProposalCard } from './ProposalCard';
import { DueReminder } from './Practice';
import type { Region } from '../domain';
import { extraction } from '../extraction/service';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { BundleData } from '../domain';
import { chatService } from '../learning/chat';
import { findChatAnswer } from '../learning/ChatRepository';
import { tutorRuntime } from '../tutor/runtime';

import { providerLabels } from '../tutor/providers';
export function TutorPanel({
  data,
  selectedText,
  selectedRegion,
  onInspect,
  onClearText,
  highlightId,
  onClearHighlight,
  openSignal = 0,
  focusMessageId,
}: {
  data: BundleData;
  selectedText: string;
  selectedRegion?: Region;
  onInspect: (type: string, id: string) => void;
  onClearText: () => void;
  highlightId?: string;
  onClearHighlight?: () => void;
  openSignal?: number;
  focusMessageId?: string;
}) {
  const [question, setQuestion] = useState(''),
    [visual, setVisual] = useState(false),
    [busy, setBusy] = useState(false),
    [failure, setFailure] = useState('');
  const [preview, setPreview] = useState<string>(),
    [searching, setSearching] = useState(false);
  const search = useSyncExternalStore(webSearch.subscribe, webSearch.getSnapshot);
  const session = useSyncExternalStore(tutorRuntime.subscribe, tutorRuntime.getSession);
  const vision = session?.capabilities.vision ?? true;
  const route = useSyncExternalStore(extraction.subscribe, extraction.getSnapshot);
  const canExtract = vision || route.role !== 'primary';
  const [mobile, setMobile] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const transcript = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (mobile) dialog.current?.showModal();
    else dialog.current?.close();
  }, [mobile]);
  useEffect(() => {
    setFailure('');
    setQuestion('');
  }, [data.state.book.id]);
  useEffect(() => {
    const node = transcript.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [data.state.chat.length, mobile]);
  useEffect(() => {
    if (!openSignal) return;
    if (matchMedia('(max-width:720px)').matches) setMobile(true);
    else document.querySelector('.desktop-tutor')?.scrollIntoView({ behavior: 'smooth' });
  }, [openSignal]);
  useEffect(() => {
    setFailure('');
    setVisual(false);
  }, [session]);
  useEffect(() => {
    if (!focusMessageId) return;
    const id = requestAnimationFrame(() => {
      transcript.current
        ?.querySelector(`[data-message-id="${focusMessageId}"]`)
        ?.scrollIntoView({ block: 'center' });
    });
    return () => cancelAnimationFrame(id);
  }, [focusMessageId, openSignal, mobile]);
  useEffect(() => {
    setPreview(undefined);
  }, [search.version, session, data.state.book.id]);
  const submitting = useRef(false);
  function reviewSearch(query: string) {
    const issue = webSearch.unavailable();
    if (issue) {
      setFailure(issue);
      return;
    }
    setFailure('');
    setPreview(query);
  }
  async function confirmSearch() {
    if (busy || submitting.current || preview === undefined) return;
    submitting.current = true;
    setBusy(true);
    setSearching(true);
    setFailure('');
    try {
      await chatService.search(preview);
      setQuestion('');
      setPreview(undefined);
    } catch (e) {
      setFailure(e instanceof Error ? e.message : 'Unable to start the search.');
    } finally {
      setBusy(false);
      setSearching(false);
      submitting.current = false;
    }
  }
  const submit = useCallback<Submit>((id, attempt, choice) => {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setFailure('');
    void chatService
      .submit(id, attempt, choice)
      .catch((e) => setFailure(e instanceof Error ? e.message : 'Could not submit the activity.'))
      .finally(() => {
        submitting.current = false;
        setBusy(false);
      });
  }, []);
  async function send(command?: string) {
    if (!(command ?? question).trim() || busy) return;
    if (!command) {
      const lookup =
        /^(?:please )?(?:search (?:the )?web(?: for)?|web search|look up|search online(?: for)?)\s*[:：]?\s+([\s\S]*)$/i.exec(
          question.trim(),
        );
      if (lookup) {
        reviewSearch(lookup[1]);
        return;
      }
    }
    setBusy(true);
    setFailure('');
    try {
      await chatService.send(
        command ?? question.trim(),
        command
          ? {}
          : {
              selectedText,
              selectedRegion,
              highlightId,
              visual: visual || undefined,
            },
      );

      if (!command) setQuestion((current) => (current === question ? '' : current));
    } catch (e) {
      setFailure(e instanceof Error ? e.message : String(e));
      if (!command) setQuestion((current) => (current === question ? '' : current));
    } finally {
      setBusy(false);
    }
  }
  async function retry(id: string) {
    if (busy) return;
    setBusy(true);
    setFailure('');
    try {
      await chatService.retry(id);
    } catch (e) {
      setFailure(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }
  const content = (
    <>
      <div className="section-label">
        <div>
          <span className="eyebrow">THINK IT THROUGH</span>
          <h3>Tutor</h3>
        </div>
        <span className="pill">{providerLabels[session?.id ?? 'mock']}</span>
      </div>
      <p className="fine">
        {session?.model && <strong>{session.model} · </strong>}Grounded in page{' '}
        {data.state.reader.pageNumber}. Only relevant source and learning context is sent.
      </p>
      {route.role !== 'primary' && (
        <p className="fine">
          Document reading · {route.role === 'ocr' ? 'OCR transcription only' : 'Vision analysis'}{' '}
          via {route.model}
        </p>
      )}
      {!vision && (
        <p className="fine">
          Text only. This model uses extracted textbook text and cannot inspect page or highlight
          images.
        </p>
      )}
      <ReadingBar state={data.state} busy={busy} send={(s) => void send(s)} />
      <DueReminder
        data={data}
        onReview={() => {
          setMobile(false);
          onInspect('review', '');
        }}
      />
      <div
        ref={transcript}
        className="chat-transcript"
        aria-label="Conversation"
        aria-live="polite"
      >
        {!data.state.chat.length && (
          <div className="start-chat">
            <h2>What caught your attention?</h2>
            <p>
              Ask about this page, select a passage, or bring a highlight into the conversation.
            </p>
          </div>
        )}
        {data.state.chat.map((message) => (
          <article
            key={message.id}
            className={`chat-message ${message.role === 'assistant' ? 'tutor-response' : 'user-message'}`}
            data-message-id={message.id}
            data-role={message.role}
            data-focused={message.id === focusMessageId}
          >
            <span className="eyebrow">
              {message.interaction ? 'YOUR RESPONSE' : message.role === 'user' ? 'YOU' : 'TUTOR'} ·
              PAGE {message.pageNumber ?? '—'}
            </span>
            {message.web ? (
              <WebEvidence web={message.web} message={message.content} />
            ) : (
              <MessageContent
                message={message}
                chat={data.state.chat}
                busy={busy}
                submit={submit}
              />
            )}
            {message.proposals?.map((proposal) => (
              <ProposalCard
                key={proposal.id}
                messageId={message.id}
                proposal={proposal}
                onInspect={(type, id) => {
                  setMobile(false);
                  onInspect(type, id);
                }}
              />
            ))}
            {message.role === 'user' && !findChatAnswer(data.state.chat, message.id) && (
              <button className="quiet" disabled={busy} onClick={() => void retry(message.id)}>
                Retry answer
              </button>
            )}
          </article>
        ))}
      </div>
      {failure && (
        <p className="inline-error" role="alert">
          {failure}
        </p>
      )}
      {selectedText && (
        <blockquote data-testid="selected-text">
          {selectedText}
          <button className="quiet" onClick={onClearText}>
            Clear selected text
          </button>
        </blockquote>
      )}
      {highlightId && (
        <div className="tip">
          Selected highlight will accompany your question.{' '}
          <button className="quiet" onClick={onClearHighlight}>
            Clear selected highlight
          </button>
        </div>
      )}
      {preview !== undefined ? (
        <form
          className="web-confirm"
          onSubmit={(e) => {
            e.preventDefault();
            void confirmSearch();
          }}
        >
          <label className="stack">
            Public search query
            <input
              autoFocus
              value={preview}
              disabled={searching}
              onChange={(e) => {
                setPreview(e.target.value);
                setFailure('');
              }}
            />
          </label>
          <p className="fine">
            Only this topic goes to {search.mode === 'brave' ? 'Brave Search' : 'native web search'}
            . Remove names and private details. Service charges may apply.
          </p>
          {searching ? (
            <p role="status">Searching for external sources…</p>
          ) : (
            <button type="submit" disabled={busy || !preview.trim()}>
              Confirm search
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (searching) chatService.cancel();
              else {
                setPreview(undefined);
                setFailure('');
              }
            }}
          >
            Cancel search
          </button>
        </form>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <label className="stack">
            Ask about the textbook
            <textarea
              aria-label="Ask about the textbook"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="What is the key idea on this page?"
              maxLength={20000}
            />
          </label>
          <label className="checkbox">
            <input
              type="checkbox"
              disabled={!canExtract}
              checked={visual && canExtract}
              onChange={(e) => setVisual(e.target.checked)}
            />
            {canExtract
              ? 'Include page image (also used for visual questions)'
              : 'Page images unavailable'}
          </label>
          <button className="primary" type="submit" disabled={busy || !question.trim()}>
            {busy ? 'Thinking…' : 'Send question'}
          </button>
          {busy && (
            <button type="button" onClick={() => chatService.cancel()}>
              Stop response
            </button>
          )}
          {search.mode !== 'off' && !busy && (
            <button type="button" className="quiet" onClick={() => reviewSearch(question.trim())}>
              Search web
            </button>
          )}
        </form>
      )}
    </>
  );
  return (
    <>
      <button className="mobile-only primary" onClick={() => setMobile(true)}>
        Open tutor
      </button>
      <div className="desktop-tutor">{!mobile && content}</div>
      <dialog ref={dialog} className="tutor-dialog" onCancel={() => setMobile(false)}>
        <button className="dialog-close" onClick={() => setMobile(false)}>
          Close tutor
        </button>
        {mobile && content}
      </dialog>
    </>
  );
}
