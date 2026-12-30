import { useState, useEffect, useSyncExternalStore } from 'react';
import { tutorRuntime } from '../tutor/runtime';
import { providerLabels } from '../tutor/providers';
import {
  blank,
  currentPreset,
  readPreset,
  savePreset,
  compose,
  historyFor,
} from './promptPreferences';
import { fixedRules, registry, moduleFor, defaultVersion, type Edits } from './promptRegistry';
import {
  getTrace,
  clearTrace,
  enableTrace,
  meterRevision,
  allowanceText,
  snapshotUsage,
  summarizeUsage,
  resetUsage,
  watchMeter,
  tracing,
  type PromptId,
} from './meter';
import './prompts.css';

function download(name: string, value: unknown) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
const quick: [PromptId, string, string, string][] = [
  [
    'P01',
    'Voice',
    'Use an encouraging, conversational tone and familiar language.',
    'Use direct, precise academic terminology.',
  ],
  [
    'P02',
    'Depth',
    'Give a brief answer first. Offer detail on request.',
    'Explain intermediate steps with one worked example.',
  ],
  [
    'P04',
    'Hints',
    'Ask one guiding question and wait for a response.',
    'Name the next concept the learner can try.',
  ],
  [
    'P05',
    'Feedback',
    'Start with one strength and one question.',
    'Prioritize the first unsupported step.',
  ],
  [
    'P15',
    'Exercise design',
    'Test one essential term in a short exercise.',
    'Use a new context to test transfer.',
  ],
  [
    'P17',
    'Reflection',
    'Focus on reasoning strategies and what helped.',
    'Focus on uncertainty and the next question to revisit.',
  ],
];
export function PromptSettings({ subject }: { subject?: string }) {
  const scope = subject;
  try {
    currentPreset();
    if (subject) currentPreset(subject);
  } catch {
    return (
      <p role="alert">
        Saved tutor settings are unavailable or belong to another version. Keep this browser’s data
        intact and reopen with the version that saved the preset.
      </p>
    );
  }
  return (
    <section className="wi-tutor" aria-label="Teaching settings">
      <h2>Tutor style</h2>
      <p>
        Choose how explanations sound. Your tutor connection, permissions, answer visibility and
        saved learning records stay separate.
      </p>
      <Editor key={scope || 'global'} subject={scope} />
    </section>
  );
}
function Editor({ subject }: { subject?: string }) {
  const [history, remember] = useState(() => historyFor(subject));
  const initial = history.at(-1)?.preset ?? blank(subject);
  const [draft, edit] = useState(initial),
    [id, select] = useState<PromptId>('P01'),
    [message, report] = useState('');
  const item = moduleFor(id);
  const changes = draft.edits;
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);
  const effective = compose([id], subject, changes);
  const inherited = subject ? (currentPreset().edits[id] ?? item.teaching) : item.teaching;
  function change(key: PromptId, value: string) {
    const edits: Edits = { ...changes };
    if (value.trim()) edits[key] = value;
    else delete edits[key];
    select(key);
    edit({ ...draft, edits });
    report('Unsaved preview. Apply to use this wording on your next request.');
  }
  function commit() {
    try {
      savePreset({ ...draft, defaults: defaultVersion }, JSON.stringify(history), subject);
      const next = historyFor(subject);
      remember(next);
      edit(next.at(-1)!.preset);
      report('Teaching settings saved on this device.');
    } catch {
      report('Could not save. Check storage or reopen this panel to review newer settings.');
    }
  }
  async function load(file: File) {
    try {
      if (file.size > 100000) throw Error();
      const incoming = readPreset(await file.text(), subject);
      edit(incoming);
      report('Imported as a preview. Check the changes and apply to replace this scope.');
    } catch {
      report(
        'Invalid preset. Check its type, scope, version and editable fields. Existing settings are unchanged.',
      );
    }
  }
  return (
    <>
      <p>
        {subject
          ? 'Overrides apply to this subject. Other fields inherit the library default.'
          : 'Library defaults apply unless a subject overrides a field.'}{' '}
        A request like “just a hint” takes precedence for one turn. Offline examples have limited
        style support.
      </p>
      <div className="wi-tutor-grid">
        {quick.map(([key, label, a, b]) => (
          <label key={key}>
            {label}
            <select value={changes[key] ?? ''} onChange={(e) => change(key, e.target.value)}>
              <option value="">{subject ? 'Inherit' : 'Default'}</option>
              <option value={a}>{a}</option>
              <option value={b}>{b}</option>
              {changes[key] && ![a, b].includes(changes[key]!) && (
                <option value={changes[key]}>Custom</option>
              )}
            </select>
          </label>
        ))}
      </div>
      <details>
        <summary>Advanced wording and local preview</summary>
        <label>
          Teaching fragment
          <select value={id} onChange={(e) => select(e.target.value as PromptId)}>
            {registry.map((m) => (
              <option key={m.id} value={m.id}>
                {m.id} · {m.name}
                {!m.editable ? ' · fixed' : ''}
              </option>
            ))}
          </select>
        </label>
        <small>
          {item.trigger} · {item.classification} · default v{item.defaultVersion}
        </small>
        {item.teaching && (
          <>
            <p>Built-in wording · {item.teaching}</p>
            {subject && <p>Library default · {inherited}</p>}
            <label>
              Custom wording
              <textarea
                key={id}
                rows={4}
                value={changes[id] ?? ''}
                maxLength={1200}
                placeholder="Leave blank to inherit"
                onChange={(e) => change(id, e.target.value)}
              />
            </label>
            <button disabled={!changes[id]} onClick={() => change(id, '')}>
              Reset fragment
            </button>
          </>
        )}
        <p>
          <strong>Effective wording</strong> ·{' '}
          {effective.teaching[id] ?? 'Application-controlled operation'}
        </p>
        {dirty && (
          <p>
            Previously applied ·{' '}
            {compose([id], subject).teaching[id] ?? 'Application-controlled operation'}
          </p>
        )}
        <details>
          <summary>Fixed rules</summary>
          <p>{fixedRules(effective)}</p>
        </details>
        <h4>Local preview · no model call</h4>
        <p>
          {item.trigger} · {sample(id)}
        </p>
        <p>
          {effective.teaching[id]} {item.result}
        </p>
      </details>
      {!!Object.keys(changes).length && (
        <details>
          <summary>Review all {Object.keys(changes).length} overrides</summary>
          {Object.entries(changes).map(([key, text]) => (
            <p key={key}>
              <strong>{moduleFor(key as PromptId).name}</strong> · {text}
            </p>
          ))}
        </details>
      )}
      {draft.defaults !== defaultVersion && (
        <p role="alert">
          Defaults changed. Your custom text is preserved. Review before adopting the new defaults.
        </p>
      )}
      <div className="wi-tutor-row">
        <button disabled={!dirty} onClick={commit}>
          Apply teaching settings
        </button>
        <button
          disabled={!dirty}
          onClick={() => {
            edit(initial);
            report('Preview discarded.');
          }}
        >
          Discard preview
        </button>
        <button
          onClick={() => {
            edit(blank(subject));
            report('Reset preview. Apply to remove this scope’s overrides.');
          }}
        >
          Reset preset
        </button>
      </div>
      <output aria-live="polite">{message}</output>
      <details>
        <summary>Versions and sharing</summary>
        <p>
          The last 16 revisions stay in this browser. Restore opens a preview. Include only wording
          you can share. A preset contains the overrides shown above and may include personal
          information you typed.
        </p>
        {history.map(({ at, preset }, i) => (
          <p key={i}>
            <button
              onClick={() => {
                edit(preset);
                report('Previous version ready for review.');
              }}
            >
              Preview version {i + 1}
            </button>{' '}
            · {new Date(at).toLocaleString()}
          </p>
        ))}
        <div className="wi-tutor-row">
          <button onClick={() => download('teaching-preset.json', draft)}>
            Export preview as preset
          </button>
          <label>
            Import preset
            <input
              type="file"
              accept=".json"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) void load(file);
              }}
            />
          </label>
        </div>
      </details>
    </>
  );
}
function sample(id: PromptId) {
  const n = Number(id.slice(1));
  if (n === 13 || n === 14) return 'Ayer tuve tiempo para leer.';
  if (n === 24) return 'What might rhythm and vector patterns share?';
  if (n >= 7 && n <= 10) return 'I have ten minutes each morning to study Spanish.';
  if (n > 15) return 'Two independent attempts followed an assisted example.';
  return 'Why do these two vectors span the plane?';
}
function useMeter() {
  useSyncExternalStore(watchMeter, meterRevision);
  return useSyncExternalStore(tutorRuntime.subscribe, tutorRuntime.getSession);
}
export function TracePanel() {
  useMeter();
  const events = getTrace();
  return (
    <section className="wi-tutor">
      <h3>Diagnostic trace</h3>
      <p>
        Opt in for up to 400 events in this tab. No messages, source text, credentials, paths or
        hidden answers are recorded. Clear events before sharing your screen.
      </p>
      <div className="wi-tutor-row">
        <button aria-pressed={tracing()} onClick={() => enableTrace(!tracing())}>
          {tracing() ? 'Stop recording' : 'Record events'}
        </button>
        <button onClick={clearTrace} disabled={!events.length}>
          Clear events
        </button>
        <button
          onClick={() => download('autodidaction-trace.json', events)}
          disabled={!events.length}
        >
          Save redacted trace
        </button>
      </div>
      <output>{events.length} events</output>
      <a
        href="/interactive_repo_graph/#path=LA&lens=intelligence&item=branch&trace=1"
        target="_blank"
        rel="noreferrer"
      >
        Open Explorer to inspect a saved trace ↗
      </a>
      {events.length > 0 && (
        <details>
          <summary>Inspect events</summary>
          <pre>{JSON.stringify(events, null, 2)}</pre>
        </details>
      )}
    </section>
  );
}
export function UsageBadge() {
  const current = useMeter();
  const total = summarizeUsage(
    snapshotUsage().filter((r) => r.selection === tutorRuntime.selectionVersion),
  );
  return (
    <span title="Confirmed provider passes in this tab on the current selection. See Settings for coverage.">
      {providerLabels[current?.id ?? 'mock']} {current?.model} ·{' '}
      {total.unconfirmed && !total.dispatches ? 'Call count unknown' : total.dispatches + ' calls'}
      {total.dispatches && total.unconfirmed ? ' + unknown' : ''}
    </span>
  );
}
export function UsagePanel() {
  const current = useMeter();
  const [, refresh] = useState(0);
  useEffect(() => {
    if (!current?.allowance) return;
    const id = setInterval(() => refresh((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, [current]);
  const rows = snapshotUsage();
  const session = summarizeUsage(rows);
  return (
    <section className="wi-tutor" aria-label="Model activity">
      <UsageBadge />
      <details>
        <summary>Usage and transmission</summary>
        <p>
          The badge counts confirmed tutor calls in this tab on your current connection. The list
          covers up to 200 recent operations across all connections. Changing your model starts a
          new badge count.
        </p>
        <p>
          {allowanceText(current)} Billing and context capacity unavailable. Only reported input and
          output tokens are counted. Cached input is included once. Cancelled requests may still
          consume usage.
        </p>
        <p>
          {session.dispatches} confirmed calls · {session.tools} local tools · token reports for{' '}
          {session.measured} of {session.dispatches} calls
          {session.unconfirmed
            ? ' · ' +
              session.unconfirmed +
              (session.unconfirmed === 1 ? ' operation' : ' operations') +
              ' with unknown provider counts'
            : ''}
          {session.measured > 0 && (
            <>
              <br />
              Reported totals · {session.input} input tokens ({session.cached} cached) and{' '}
              {session.output} output tokens
            </>
          )}
        </p>
        {rows.length > 0 && <button onClick={resetUsage}>Clear activity counts</button>}
        {rows.reverse().map((r, index) => (
          <div key={index}>
            <p>
              <strong>{r.feature}</strong> · {r.surface} · {r.route} {r.model} ·{' '}
              {r.location === 'device'
                ? 'loopback'
                : r.location === 'network'
                  ? 'network'
                  : 'destination unverified'}{' '}
              · {r.modality === 'image' ? 'text and image' : 'text'}
            </p>
            <small>
              {new Date(r.started).toLocaleString()} · {r.elapsed} ms to response · {r.status} ·{' '}
              {r.confirmed ? r.dispatches + ' calls' : 'unknown calls'} · {r.tools} tools (
              {r.refused} refused)
            </small>
            <p>
              {r.measured
                ? r.input +
                  ' input and ' +
                  r.output +
                  ' output tokens' +
                  (r.cached ? ' (' + r.cached + ' cached input)' : '') +
                  ' · coverage ' +
                  r.measured +
                  '/' +
                  r.dispatches
                : 'Token counts unavailable'}
            </p>
          </div>
        ))}
      </details>
    </section>
  );
}
