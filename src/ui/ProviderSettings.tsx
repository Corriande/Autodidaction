import { useEffect, useRef, useState } from 'react';
import {
  connectProvider,
  disconnectProvider,
  getProviderModels,
  getProviderStatus,
  testProvider,
  openProviderSession,
  type ProviderModel,
  type ProviderStatus,
} from '../tutor/ProviderClient';
import {
  capabilityProfile,
  providerLabels,
  type ProviderConfig,
  type ProviderId,
  type ProviderSession,
} from '../tutor/providers';
import { tutorRuntime } from '../tutor/runtime';
import { userError } from './errors';

export function ProviderSettings({
  active,
  sending,
}: {
  active?: ProviderSession;
  sending: boolean;
}) {
  const [id, setId] = useState<ProviderId>(active?.id ?? 'mock');
  const [status, setStatus] = useState<ProviderStatus>();
  const [account, setAccount] = useState<string>();
  const [models, setModels] = useState<ProviderModel[]>([]);
  const [model, setModel] = useState(active?.model ?? '');
  const [vision, setVision] = useState(active?.capabilities.vision ?? false);
  const [tools, setTools] = useState(active?.capabilities.tools ?? false);
  const [tested, setTested] = useState(false);
  const [baseUrl, setBaseUrl] = useState(active?.baseUrl ?? 'http://127.0.0.1:1234/v1');
  const [useEnv, setUseEnv] = useState(false);
  const [editing, setEditing] = useState(!active);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const key = useRef<HTMLInputElement>(null);
  const connected = status?.mode === 'chatgpt' && status.state === 'connected';
  const current = active?.id === id && !editing;
  const local = id === 'compatible';
  const chatgpt = id === 'chatgpt';
  const registration = account ?? status?.activeClientId ?? '';

  useEffect(() => {
    let cancelled = false;
    void getProviderStatus()
      .then((value) => {
        if (!cancelled) setStatus(value);
      })
      .catch(() => {
        /* Offline mock remains usable. */
      });
    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(() => {
    if (!chatgpt || !connected || !editing) return;
    let cancelled = false;
    void getProviderModels()
      .then((list) => {
        if (cancelled) return;
        setModels(list);
        setModel(list[0]?.id ?? '');
        if (!list.length) setError('No models are available for this account.');
      })
      .catch((e) => {
        if (!cancelled) setError(userError(e));
      });
    return () => {
      cancelled = true;
    };
  }, [chatgpt, connected, editing, status?.activeClientId]);

  function resetFeedback() {
    setNotice('');
    setTested(false);
    setError('');
  }
  function choose(next: ProviderId) {
    resetFeedback();
    setId(next);
    setEditing(active?.id !== next);
    setUseEnv(false);
    setModels([]);
    setAccount(undefined);
    if (next === 'compatible' && active?.baseUrl) setBaseUrl(active.baseUrl);
    setModel(active?.id === next ? active.model : '');
    setVision(active?.id === next ? active.capabilities.vision : false);
    setTools(active?.id === next ? !!active.capabilities.tools : false);
  }
  function config(): ProviderConfig {
    if (id === 'mock') throw new Error('Select a live provider.');
    if (!model.trim()) throw new Error('Enter or select a model.');
    const common = { id, model: model.trim(), vision, tools };
    if (chatgpt) {
      if (!connected || !registration || registration !== status.activeClientId)
        throw new Error('Sign in with the selected ChatGPT account first.');
      return { ...common, clientId: registration };
    }
    if (id === 'openai' && useEnv) return { ...common, useEnvironmentKey: true };
    const apiKey = key.current?.value.trim();
    if (!apiKey && !local) throw new Error('Enter an API key.');
    return {
      ...common,
      ...(apiKey ? { apiKey } : {}),
      ...(local ? { baseUrl: baseUrl.trim() } : {}),
    };
  }
  async function act(name: string, run: () => Promise<void>) {
    resetFeedback();
    setBusy(name);
    try {
      await run();
    } catch (e) {
      setError(userError(e));
    } finally {
      setBusy('');
    }
  }
  async function test() {
    await testProvider(current ? { handle: active.handle } : config(),current?active:undefined);
    setTested(true);
    setNotice('Connection successful. The model answered a text request. Images were not tested.');
  }
  async function apply(verified: boolean) {
    const session = id === 'mock' ? undefined : await openProviderSession(config());
    if (key.current) key.current.value = '';
    tutorRuntime.select(session);
    setTested(verified);
    setEditing(!session);
    setNotice('Now using ' + providerLabels[id] + '.');
  }
  return (
    <details className="connection">
      <summary>Choose tutor connection</summary>
      {active && <p className="fine">Active model · {active.model}</p>}
      {active?.baseUrl && <p className="fine">Active endpoint · {active.baseUrl}</p>}
      <fieldset disabled={!!busy || sending} onChange={resetFeedback}>
        <label className="stack">
          AI provider
          <select
            aria-label="AI provider"
            value={id}
            onChange={(e) => choose(e.target.value as ProviderId)}
          >
            <option value="mock">Deterministic offline mock</option>
            <option value="chatgpt">Sign in with ChatGPT</option>
            <option value="openai">OpenAI API</option>
            <option value="claude">Claude API</option>
            <option value="gemini">Gemini API</option>
            <option value="compatible">Custom / Local OpenAI-compatible API</option>
          </select>
        </label>
        {chatgpt && (
          <>
            <p className="fine">
              {connected ? 'ChatGPT connected' : 'Sign in to use your ChatGPT plan.'}
            </p>
            {status?.error && <p className="inline-error">{status.error}</p>}
            <label className="stack">
              ChatGPT registration
              <select
                aria-label="ChatGPT registration"
                value={registration}
                onChange={(e) => {
                  setAccount(e.target.value);
                  setEditing(true);
                }}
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
              <button
                onClick={() =>
                  void act('Signing in…', async () => {
                    const result = await connectProvider('chatgpt', registration || undefined);
                    if (result.authorizationUrl) location.assign(result.authorizationUrl);
                  })
                }
              >
                Sign in with ChatGPT
              </button>
              {connected && (
                <button
                  onClick={() =>
                    void act('Disconnecting…', async () => {
                      const next = await disconnectProvider();
                      if (active?.id === 'chatgpt') tutorRuntime.select();
                      setStatus(next);
                      setEditing(true);
                      setModels([]);
                      setModel('');
                    })
                  }
                >
                  Disconnect
                </button>
              )}
            </div>
          </>
        )}
        {current && (
          <button className="quiet" onClick={() => setEditing(true)}>
            Change model or settings
          </button>
        )}
        {editing && id !== 'mock' && (
          <div key={id}>
            {local && (
              <label className="stack">
                Base URL
                <input
                  type="url"
                  value={baseUrl}
                  onChange={(e) => {
                    setBaseUrl(e.target.value);
                    if (key.current) key.current.value = '';
                  }}
                />
              </label>
            )}
            {id === 'openai' && status?.apiKeyAvailable && (
              <label className="checkbox">
                <input
                  type="checkbox"
                  checked={useEnv}
                  onChange={(e) => setUseEnv(e.target.checked)}
                />
                Use local API key from server environment
              </label>
            )}
            {!chatgpt && !useEnv && (
              <label className="stack">
                API key{local ? ' (optional)' : ''}
                <input
                  ref={key}
                  type="password"
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={4096}
                />
              </label>
            )}
            {chatgpt ? (
              connected && (
                <label className="stack">
                  Model
                  <select
                    aria-label="Model"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                  >
                    {models.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </label>
              )
            ) : (
              <label className="stack">
                Model
                <input
                  value={model}
                  maxLength={200}
                  placeholder="Model ID"
                  onChange={(e) => setModel(e.target.value)}
                />
              </label>
            )}
            {(!chatgpt || connected) && (
              <label className="checkbox">
                <input
                  type="checkbox"
                  checked={vision}
                  onChange={(e) => setVision(e.target.checked)}
                />
                Model supports page and highlight images
              </label>
            )}
            {(!chatgpt || connected) && (
              <label className="checkbox">
                <input
                  type="checkbox"
                  checked={tools}
                  onChange={(e) => setTools(e.target.checked)}
                />
                Model supports function calls and tool results
              </label>
            )}
            {local && (
              <p className="fine">
                Enter the API root including /v1 if required. Use HTTPS, localhost, or a trusted
                private LAN IP. HTTP sends data and keys without encryption. Selected textbook
                content goes to this endpoint when you study.
              </p>
            )}
            {!chatgpt && (
              <p className="fine">
                Keys entered here stay in local memory. Enter the key again after switching or
                reloading.
              </p>
            )}
          </div>
        )}
        <details className="features">
          <summary>Connection capabilities</summary>
          <p className="fine">
            Declared features use your settings. Adapter support does not confirm account access.
            Image limits apply to the encoded request (20 MB total).
          </p>
          {Object.entries(capabilityProfile(id, vision, tools, tested, model)).map(
            ([name, info]) => (
              <p className="fine" key={name}>
                <strong>{name}</strong> · {info.status} ({info.evidence})
              </p>
            ),
          )}
        </details>
        {id !== 'mock' && (
          <p className="fine">
            Testing sends a short text prompt without your book. Provider usage may apply.
          </p>
        )}
        <div className="button-row">
          {id !== 'mock' && (
            <button
              disabled={chatgpt && !connected}
              onClick={() => void act('Testing connection…', test)}
            >
              Test Connection
            </button>
          )}
          {!current && (
            <button
              className="primary"
              disabled={chatgpt && !connected}
              onClick={() => void act('Connecting…', () => apply(tested))}
            >
              Use Provider
            </button>
          )}
        </div>
      </fieldset>
      {(busy || notice) && (
        <p role="status" className="fine">
          {busy || notice}
        </p>
      )}
      {error && (
        <p role="alert" className="inline-error">
          {error}
        </p>
      )}
    </details>
  );
}
