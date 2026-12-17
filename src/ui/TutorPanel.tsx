import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { BundleData, TutorResponse } from '../domain';
import { chatService } from '../learning/chat';
import { findChatAnswer } from '../learning/ChatRepository';
import { tutorRuntime } from '../tutor/runtime';
import { ProviderSettings } from './ProviderSettings';
import { providerLabels } from '../tutor/providers';
export function TutorPanel({
  data,
  selectedText,
  highlightId,
  onClearHighlight,
  openSignal = 0,
  focusMessageId,
}: {
  data: BundleData;
  selectedText: string;
  highlightId?: string;
  onClearHighlight?: () => void;
  openSignal?: number;
  focusMessageId?: string;
}) {
  const [question, setQuestion] = useState(''),
    [visual, setVisual] = useState(false),
    [busy, setBusy] = useState(false),
    [response, setResponse] = useState<TutorResponse>(),
    [failure, setFailure] = useState('');
  const session = useSyncExternalStore(tutorRuntime.subscribe, tutorRuntime.getSession);
  const vision = session?.capabilities.vision ?? true;
  const [mobile, setMobile] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const transcript = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (mobile) dialog.current?.showModal();
    else dialog.current?.close();
  }, [mobile]);
  useEffect(() => {
    setResponse(undefined);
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
  async function send() {
    if (!question.trim() || busy) return;
    setBusy(true);
    setFailure('');
    try {
      const result = await chatService.send(question.trim(), {
        selectedText,
        highlightId,
        visual: visual || undefined,
      });
      setResponse(result);
      setQuestion('');
    } catch (e) {
      setFailure(e instanceof Error ? e.message : String(e));
      setQuestion('');
    } finally {
      setBusy(false);
    }
  }
  async function retry(id: string) {
    if (busy) return;
    setBusy(true);
    setFailure('');
    try {
      setResponse(await chatService.retry(id));
      setQuestion('');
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
        Grounded in page {data.state.reader.pageNumber}. Only relevant source and learning context
        is sent.
      </p>
      {highlightId && (
        <div className="tip">
          Selected highlight will accompany your question.{' '}
          <button className="quiet" onClick={onClearHighlight}>
            Clear selected highlight
          </button>
        </div>
      )}
      <ProviderSettings active={session} sending={busy} />
      {!vision && (
        <p className="fine">
          Text only. This model uses extracted textbook text and cannot inspect page or highlight
          images.
        </p>
      )}
      <div
        ref={transcript}
        className="chat-transcript"
        aria-label="Conversation"
        aria-live="polite"
      >
        {data.state.chat.map((message) => (
          <article
            key={message.id}
            className={`chat-message ${message.role === 'assistant' ? 'tutor-response' : 'user-message'}`}
            data-message-id={message.id}
            data-role={message.role}
            data-focused={message.id === focusMessageId}
          >
            <span className="eyebrow">
              {message.role === 'user' ? 'YOU' : 'TUTOR'} · PAGE {message.pageNumber ?? '—'}
            </span>
            <p>{message.content}</p>
            {message.role === 'user' && !findChatAnswer(data.state.chat, message.id) && (
              <button className="quiet" disabled={busy} onClick={() => void retry(message.id)}>
                Retry answer
              </button>
            )}
          </article>
        ))}
      </div>
      {!!response?.proposals?.length && (
        <p className="fine">
          {response.proposals.length} proposal(s) returned. Durable memory has not changed.
        </p>
      )}
      {failure && (
        <p className="inline-error" role="alert">
          {failure}
        </p>
      )}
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
            disabled={!vision}
            checked={visual && vision}
            onChange={(e) => setVisual(e.target.checked)}
          />
          {vision
            ? 'Include page image (also used for visual questions)'
            : 'Page images unavailable'}
        </label>
        <button className="primary" type="submit" disabled={busy || !question.trim()}>
          {busy ? 'Thinking…' : 'Send question'}
        </button>
      </form>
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
