import { useRef, useState, useSyncExternalStore } from 'react';
import { extraction, type ExtractionConfig } from '../extraction/service';
import { userError } from './errors';

export function ExtractionSettings() {
  const active = useSyncExternalStore(extraction.subscribe, extraction.getSnapshot);
  const [role, setRole] = useState(active.role);
  const [baseUrl, setBaseUrl] = useState(active.baseUrl ?? 'http://127.0.0.1:1234/v1');
  const [model, setModel] = useState(active.model ?? '');
  const [verified, setVerified] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const key = useRef<HTMLInputElement>(null);
  const probe = useRef<AbortController>(undefined);
  function reset() {
    setMessage('');
    setError('');
    setVerified(false);
  }
  async function apply(test: boolean) {
    setError('');
    setMessage('');
    setBusy(true);
    try {
      let config: ExtractionConfig | undefined;
      if (role !== 'primary') {
        if (!model.trim() || !baseUrl.trim())
          throw new Error('Enter the extraction base URL and model.');
        const apiKey = key.current?.value.trim();
        config = {
          role,
          model: model.trim(),
          baseUrl: baseUrl.trim(),
          ...(apiKey ? { apiKey } : {}),
        };
      }
      if (test && config) {
        setVerified(false);
        probe.current = new AbortController();
        const result = await extraction.test(config, probe.current.signal);
        setVerified(result.verified);
        setMessage(
          result.verified
            ? role === 'ocr'
              ? 'Sample text transcribed.'
              : 'Sample shape and color identified.'
            : 'Connected, but the sample was not read correctly. Image support is unverified.',
        );
      } else {
        await extraction.configure(config, verified);
        if (key.current) key.current.value = '';
        setVerified(false);
        setMessage('Extraction settings applied.');
      }
    } catch (e) {
      setError(probe.current?.signal.aborted ? 'Extraction test cancelled.' : userError(e));
    } finally {
      probe.current = undefined;
      setBusy(false);
    }
  }
  return (
    <details className="connection extraction">
      <summary>Document extraction</summary>
      <p className="fine">
        Active ·{' '}
        {active.role === 'primary'
          ? 'Primary tutor'
          : (active.role === 'ocr' ? 'OCR' : 'Vision') +
            ' · ' +
            active.model +
            (active.verified ? ' · Sample verified' : ' · Unverified')}
      </p>
      <fieldset disabled={busy} onChange={reset}>
        <label className="stack">
          Extraction route
          <select
            value={role}
            onChange={(e) => {
              setRole(e.target.value as typeof role);
              if (key.current) key.current.value = '';
            }}
          >
            <option value="primary">Primary tutor</option>
            <option value="ocr">Separate OCR</option>
            <option value="vision">Separate vision</option>
          </select>
        </label>
        <p className="fine">
          Use embedded text first.{' '}
          {role === 'primary'
            ? 'When needed, send images to the selected tutor if it supports them.'
            : 'Only requested page or crop images go to this endpoint. Derived text goes to your tutor, which may be remote.'}
        </p>
        {role !== 'primary' && (
          <>
            {role === 'ocr' && (
              <p className="fine">OCR transcribes text. It cannot interpret diagrams.</p>
            )}
            <label className="stack">
              Extraction base URL
              <input
                type="url"
                value={baseUrl}
                onChange={(e) => {
                  setBaseUrl(e.target.value);
                  if (key.current) key.current.value = '';
                }}
              />
            </label>
            <label className="stack">
              Extraction model
              <input maxLength={200} value={model} onChange={(e) => setModel(e.target.value)} />
            </label>
            <label className="stack">
              Extraction key (optional)
              <input
                type="password"
                ref={key}
                autoComplete="off"
                spellCheck={false}
                maxLength={4096}
              />
            </label>
            <p className="fine">
              Use a compatible Chat Completions API root including /v1. HTTP on a private network is
              unencrypted. Re-enter any key when applying changes. Testing sends a sample image only
              and may incur charges.
            </p>
            <button onClick={() => void apply(true)}>Test extraction</button>
          </>
        )}
        <div className="button-row">
          <button className="primary" onClick={() => void apply(false)}>
            Apply extraction
          </button>
          <button
            className="quiet"
            onClick={() => {
              extraction.clearCache();
              setError('');
              setMessage('Extraction cache cleared.');
            }}
          >
            Clear extraction cache
          </button>
        </div>
      </fieldset>
      {busy && (
        <button onClick={() => probe.current?.abort()} disabled={!probe.current}>
          Cancel test
        </button>
      )}
      {(message || busy) && (
        <p className="fine" role="status">
          {busy ? 'Connecting…' : message}
        </p>
      )}
      {error && (
        <p className="inline-error" role="alert">
          {error}
        </p>
      )}
    </details>
  );
}
