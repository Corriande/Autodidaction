import { useEffect, useRef, useState } from 'react';
import type { BundleData, TutorResponse } from '../domain';
import { chatService } from '../learning/chat';
import { findChatAnswer } from '../learning/ChatRepository';
import { tutorRuntime } from '../tutor/runtime';
import {
  connectProvider,
  disconnectProvider,
  getProviderModels,
  getProviderStatus,
  type ProviderStatus,
  type ProviderModel,
} from '../tutor/OpenAITutorProvider';
import { environment } from '../app/Environment';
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
  const [status, setStatus] = useState<ProviderStatus>(),
    [models, setModels] = useState<ProviderModel[]>([]),
    [model, setModel] = useState(''),
    [mode, setMode] = useState<'mock' | 'live'>('mock'),
    [account, setAccount] = useState<string | undefined>();
  const [mobile, setMobile] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const transcript = useRef<HTMLDivElement>(null);
  useEffect(() => {
    void getProviderStatus()
      .then(setStatus)
      .catch(() => {});
  }, []);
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
    if (mode === 'live' && model) tutorRuntime.useLive(model);
    else tutorRuntime.useMock();
  }, [mode, model]);
  useEffect(() => {
    if (!focusMessageId) return;
    const id = requestAnimationFrame(() => {
      transcript.current
        ?.querySelector(`[data-message-id="${focusMessageId}"]`)
        ?.scrollIntoView({ block: 'center' });
    });
    return () => cancelAnimationFrame(id);
  }, [focusMessageId, openSignal, mobile]);
  async function connect(kind: 'chatgpt' | 'api-key') {
    setFailure('');
    try {
      setStatus((s) => (s ? { ...s, state: 'connecting' } : s));
      const result = await connectProvider(
        kind,
        kind === 'chatgpt' ? (account ?? status?.activeClientId) || undefined : undefined,
      );
      if (result.authorizationUrl) {
        location.assign(result.authorizationUrl);
        return;
      }
      await refreshConnection();
    } catch (e) {
      setFailure(e instanceof Error ? e.message : String(e));
      setStatus((s) => (s ? { ...s, state: 'error' } : s));
    }
  }
  async function refreshConnection() {
    const current = await getProviderStatus();
    setStatus(current);
    if (current.state === 'connected') {
      const available = await getProviderModels();
      setModels(available);
      setModel(available[0]?.id ?? '');
    }
  }
  useEffect(() => {
    if (status?.state === 'connected' && !models.length)
      void refreshConnection().catch((e) => setFailure(String(e)));
  }, [status?.state, models.length]);
  async function send() {
    if (!question.trim() || busy) return;
    setBusy(true);
    setFailure('');
    try {
      if (mode === 'live') tutorRuntime.useLive(model);
      else tutorRuntime.useMock();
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
      if (mode === 'live') tutorRuntime.useLive(model);
      else tutorRuntime.useMock();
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
        <span className="pill">{mode === 'mock' ? 'Offline mock' : 'OpenAI'}</span>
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
      <details className="connection">
        <summary>Choose tutor connection</summary>
        <label className="stack">
          Tutor provider
          <select
            aria-label="Tutor provider"
            value={mode}
            onChange={(e) => {
              const next = e.target.value as 'mock' | 'live';
              setMode(next);
              if (next === 'mock') tutorRuntime.useMock();
            }}
          >
            <option value="mock">Deterministic offline mock</option>
            <option value="live" disabled={status?.state !== 'connected'}>
              Connected OpenAI
            </option>
          </select>
        </label>
        <p className="fine" role="status">
          {status?.state ?? 'not-connected'}
        </p>
        {status?.error && <p className="inline-error">{status.error}</p>}
        <label className="stack">
          ChatGPT registration
          <select
            aria-label="ChatGPT registration"
            value={account ?? status?.activeClientId ?? ''}
            onChange={(e) => setAccount(e.target.value)}
          >
            <option value="">New account registration</option>
            {status?.accounts.map((a) => (
              <option key={a.clientId} value={a.clientId}>
                {a.label}
              </option>
            ))}
          </select>
        </label>
        <div className="button-row">
          <button onClick={() => void connect('chatgpt')}>Sign in with ChatGPT</button>
          {status?.apiKeyAvailable && (
            <button onClick={() => void connect('api-key')}>Use local API key</button>
          )}
          {status?.state === 'connected' && (
            <button
              onClick={() =>
                void disconnectProvider()
                  .then(() => {
                    setMode('mock');
                    tutorRuntime.useMock();
                    setModels([]);
                    return getProviderStatus();
                  })
                  .then(setStatus)
                  .catch(environment.error)
              }
            >
              Disconnect
            </button>
          )}
        </div>
        {mode === 'live' && (
          <label className="stack">
            Model
            <select aria-label="Model" value={model} onChange={(e) => setModel(e.target.value)}>
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>
        )}
        <p className="fine">
          The mock works offline. Sign-in credentials stay in the local runtime and never enter your
          learning file.
        </p>
      </details>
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
          <input type="checkbox" checked={visual} onChange={(e) => setVisual(e.target.checked)} />
          Include page image (also used for visual questions)
        </label>
        <button
          className="primary"
          type="submit"
          disabled={busy || !question.trim() || (mode === 'live' && !model)}
        >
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
