import { useState, useSyncExternalStore } from 'react';
import {
  analysisEndpoint,
  analysisRoute,
  clearAnalysisCache,
  setAnalysisEndpoint,
  subscribeAnalysis,
} from './analysis';

export function NlpSettings() {
  const route = useSyncExternalStore(subscribeAnalysis, analysisRoute);
  const [value, setValue] = useState(analysisEndpoint);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const activate = (input: string) => {
    setError('');
    setNotice('');
    try {
      setAnalysisEndpoint(input);
      setValue(analysisEndpoint());
      setNotice(input ? 'NLP endpoint enabled for this tab.' : 'Analysis uses the selected tutor.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Check the endpoint.');
    }
  };
  return (
    <article>
      <h4>Language analysis</h4>
      <small>Active · {route}</small>
      <small>
        By default, preparation uses your selected tutor. The offline mock includes a few Spanish
        and Japanese examples. Review its guesses before saving.
      </small>
      <details>
        <summary>Optional NLP endpoint</summary>
        <form
          className="gg-stack"
          onSubmit={(e) => {
            e.preventDefault();
            activate(value);
          }}
        >
          <label>
            Analysis URL
            <input
              type="url"
              maxLength={2048}
              placeholder="http://127.0.0.1:9000/analyze"
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
          </label>
          <small>
            Enable only a service you trust. It will receive the language code and source excerpts
            when you prepare reading material. No vocabulary or learning history is sent. Use HTTPS
            or local HTTP. Credentials are unsupported.
          </small>
          <button disabled={!value.trim()}>Use NLP endpoint for this tab</button>
        </form>
      </details>
      {analysisEndpoint() && <button onClick={() => activate('')}>Use selected tutor</button>}
      <button
        onClick={() => {
          clearAnalysisCache();
          setError('');
          setNotice('Temporary analysis cleared.');
        }}
      >
        Clear cached analysis
      </button>
      {error && <small role="alert">{error}</small>}
      {notice && <small role="status">{notice}</small>}
    </article>
  );
}
