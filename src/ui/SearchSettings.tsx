import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { selectionIssue, webSearch, type SearchMode } from '../search/client';
import { tutorRuntime } from '../tutor/runtime';
import { providerLabels } from '../tutor/providers';
import { userError } from './errors';

const names = { off: 'Off', native: 'Provider-native', brave: 'Brave Search' };
export function SearchSettings() {
  const active = useSyncExternalStore(webSearch.subscribe, webSearch.getSnapshot);
  const tutor = useSyncExternalStore(tutorRuntime.subscribe, tutorRuntime.getSession);
  const [mode, setMode] = useState(active.mode);
  const [verified, setVerified] = useState(false);
  const [busy, setBusy] = useState<'test' | 'apply'>();
  const [message, setMessage] = useState(''),
    [error, setError] = useState('');
  const key = useRef<HTMLInputElement>(null),
    probe = useRef<AbortController>(undefined);
  const issue = selectionIssue(mode);
  const activeIssue = active.mode === 'off' ? undefined : webSearch.unavailable();
  function reset() {
    setVerified(false);
    setMessage('');
    setError('');
  }
  useEffect(() => {
    reset();
    return () => probe.current?.abort();
  }, [tutor]);
  async function configure(action: 'test' | 'apply') {
    if (busy) return;
    setBusy(action);
    setError('');
    setMessage('');
    try {
      if (action === 'test') {
        setVerified(false);
        const controller = (probe.current = new AbortController());
        await webSearch.test(mode, key.current?.value ?? '', controller.signal);
        setVerified(true);
        setMessage('Sample search verified. Apply search to use this connection.');
      } else {
        await webSearch.apply(mode, key.current?.value ?? '', verified);
        if (key.current) key.current.value = '';
        setVerified(false);
        setMessage(mode === 'off' ? 'Web search disabled.' : 'Search settings applied.');
      }
    } catch (e) {
      setError(probe.current?.signal.aborted ? 'Search test cancelled.' : userError(e));
    } finally {
      probe.current = undefined;
      setBusy(undefined);
    }
  }
  return (
    <details className="connection search-settings">
      <summary>Web search</summary>
      <p className="fine">
        Active · {names[active.mode]}
        {active.mode !== 'off' && (active.verified ? ' · Verified' : ' · Unverified')}
      </p>
      {activeIssue && <p className="fine">{activeIssue}</p>}
      <fieldset disabled={!!busy}>
        <label className="stack">
          Search mode
          <select
            value={mode}
            onChange={(event) => {
              reset();
              if (key.current) key.current.value = '';
              setMode(event.target.value as SearchMode);
            }}
          >
            <option value="off">Off</option>
            <option value="native">Provider-native</option>
            <option value="brave">Independent · Brave Search (storage rights required)</option>
          </select>
        </label>
        {mode === 'native' && (
          <p className="fine">
            {providerLabels[tutor?.id ?? 'mock']}
            {tutor ? ' · ' + tutor.model : ''}
            {!issue && ' · Documented support. Test to check availability on your account.'}
          </p>
        )}
        {mode === 'brave' && (
          <>
            <p className="fine">
              <strong>Only use a Brave plan with storage rights.</strong> Applying this key confirms
              your plan allows citations and snippets in saved chats and exported bundles.
            </p>
            <label className="stack">
              Brave API key
              <input
                type="password"
                maxLength={4096}
                autoComplete="off"
                spellCheck={false}
                ref={key}
                onChange={reset}
              />
            </label>
            <p className="fine">
              The key stays in local memory for this session. Enter it again to test or change the
              connection.
            </p>
          </>
        )}
        {issue && activeIssue !== issue && <p className="fine">{issue}</p>}
        {mode !== 'off' && (
          <p className="fine">
            Confirmed queries go to{' '}
            {mode === 'native' ? 'the selected tutor provider' : 'Brave Search'}. Testing sends a
            sample query. Both may use paid service credits.
          </p>
        )}
        <div className="button-row">
          {mode !== 'off' && (
            <button disabled={!!issue} onClick={() => void configure('test')}>
              Test search
            </button>
          )}
          <button className="primary" disabled={!!issue} onClick={() => void configure('apply')}>
            Apply search
          </button>
        </div>
      </fieldset>
      {busy === 'test' && <button onClick={() => probe.current?.abort()}>Cancel test</button>}
      {(busy || message) && (
        <p className="fine" role="status">
          {busy === 'test' ? 'Testing search…' : busy ? 'Applying settings…' : message}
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
