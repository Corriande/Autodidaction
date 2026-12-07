import { userError } from './errors';
import { useState } from 'react';
import type { BundleState } from '../domain';
import { environment } from '../app/Environment';
import { PreferenceRepository } from '../learning/PreferenceRepository';
const preferences = new PreferenceRepository(environment);
export function PreferencesPanel({ state }: { state: BundleState }) {
  const [text, setText] = useState(''),
    [editing, setEditing] = useState<string>(),
    [draft, setDraft] = useState(''),
    [error, setError] = useState('');
  async function action(run: () => Promise<unknown>) {
    setError('');
    try {
      await run();
    } catch (e) {
      setError(userError(e));
    }
  }
  return (
    <section className="memory-section">
      <span className="eyebrow">HOW YOU WANT TO BE TAUGHT</span>
      <h3>Preferences</h3>
      <p className="fine">
        Instructions you choose. Nothing is inferred about your ability or learning style.
      </p>
      {state.preferences.map((preference) => (
        <article className="preference-card" key={preference.id}>
          {editing === preference.id ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void action(async () => {
                  await preferences.update(preference.id, draft);
                  setEditing(undefined);
                });
              }}
            >
              <label className="stack">
                Edit preference
                <textarea
                  aria-label="Edit tutoring preference"
                  value={draft}
                  maxLength={2000}
                  onChange={(e) => setDraft(e.target.value)}
                />
              </label>
              <div className="button-row">
                <button type="submit">Save preference</button>
                <button type="button" onClick={() => setEditing(undefined)}>
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <>
              <p className="preference-text">{preference.text}</p>
              <div className="button-row">
                <button
                  className="quiet"
                  onClick={() => {
                    setEditing(preference.id);
                    setDraft(preference.text);
                  }}
                >
                  Edit preference
                </button>
                <button
                  className="quiet"
                  onClick={() => void action(() => preferences.delete(preference.id))}
                >
                  Delete preference
                </button>
              </div>
            </>
          )}
        </article>
      ))}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void action(async () => {
            await preferences.create(text);
            setText('');
          });
        }}
      >
        <label className="stack">
          Tutoring preference
          <textarea
            aria-label="Tutoring preference"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={2000}
            placeholder="Use geometric explanations before symbolic ones."
          />
        </label>
        <button type="submit" disabled={!text.trim()}>
          Add preference
        </button>
      </form>
      {error && (
        <p className="inline-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
