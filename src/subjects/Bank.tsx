import { useState } from 'react';
import { appClock } from '../learning/clock';
import { agenda, conceptById } from './concepts';
import { locationKey, type Entry } from './lexicalSchema';
import { correctOccurrence, key, register, registerGrammar, type Mode } from './lexicon';
import type { Analysis } from './linguistic';
import { allowed, canonical, current, readable, type Subject, type SubjectProps } from './model';

const list = (text: string) =>
  text
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
type Occurrence = Subject['occurrences'][number];

function ManualEntry(p: SubjectProps) {
  const [mode, setMode] = useState<Mode>('familiar');
  const [language, setLanguage] = useState('es');
  const grammar = mode === 'grammar';
  const detail = ['study', 'form'].includes(mode);
  return (
    <details>
      <summary>Add an entry</summary>
      <form
        className="gg-stack"
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const data = new FormData(form);
          const field = (name: string) => String(data.get(name) ?? '').trim();
          const lemma = field('lemma'),
            surface = field('surface') || lemma;
          p.commit((s) => {
            if (grammar)
              registerGrammar(s, language, lemma, field('description'), list(field('aliases')));
            else
              register(
                s,
                language,
                {
                  surface,
                  lemma,
                  start: 0,
                  end: surface.length,
                  expression: data.has('expression'),
                  grammar: list(field('grammar')),
                  alternatives: list(field('alternatives')),
                  pos: field('pos') || undefined,
                  reading: field('reading') || undefined,
                  surfaceReading: field('surfaceReading') || undefined,
                  sense: field('sense') || undefined,
                },
                undefined,
                mode,
              );
          })
            .then(() => {
              form.reset();
              p.notify('Saved in this vocabulary bank.');
            })
            .catch(() => {});
        }}
      >
        <label>
          Entry language
          <input
            required
            value={language}
            maxLength={80}
            onChange={(e) => setLanguage(e.target.value)}
          />
        </label>
        <label>
          Registration
          <select
            aria-label="Registration"
            value={mode}
            onChange={(e) => setMode(e.target.value as Mode)}
          >
            <option value="familiar">Familiar lemma</option>
            <option value="study">Form or meaning for study</option>
            <option value="form">Familiar form</option>
            <option value="grammar">Grammar feature</option>
          </select>
        </label>
        <label>
          {grammar ? 'Feature label' : 'Lemma'}
          <input name="lemma" key={String(grammar)} required maxLength={300} />
        </label>
        {grammar ? (
          <>
            <label>
              Description
              <textarea name="description" maxLength={1000} />
            </label>
            <label>
              Equivalent labels, comma-separated
              <input name="aliases" />
            </label>
            <small>
              Matching labels and aliases reuse an existing grammar concept. Give different meanings
              distinct names.
            </small>
          </>
        ) : (
          <>
            <label>
              <input type="checkbox" name="expression" /> Multiword expression
            </label>
            <label>
              Part of speech
              <input name="pos" maxLength={300} />
            </label>
            {detail ? (
              <>
                <label>
                  Written form
                  <input name="surface" maxLength={300} placeholder="Defaults to lemma" />
                </label>
                <label>
                  Meaning
                  <input name="sense" maxLength={300} />
                </label>
                <label>
                  Dictionary reading
                  <input name="reading" maxLength={300} />
                </label>
                <label>
                  Form reading
                  <input name="surfaceReading" maxLength={300} />
                </label>
                <label>
                  Grammar labels
                  <input name="grammar" placeholder="Separate with commas" />
                </label>
                <label>
                  Unresolved alternatives
                  <input name="alternatives" placeholder="Separate with commas" />
                </label>
                <small>
                  Includes the parent entry and listed grammar concepts. No recall score or review
                  is added.
                </small>
              </>
            ) : (
              <small>
                Familiarity applies only to the lemma or expression. Individual uses remain
                unassessed.
              </small>
            )}
          </>
        )}
        <button className="primary">Save entry</button>
      </form>
    </details>
  );
}

function Reading({ item: t }: { item: Analysis }) {
  return (
    <div>
      <strong>{t.surface}</strong> · {t.lemma} {t.pos}
      {t.sense && <p>{t.sense}</p>}
      {t.reading && <p>Dictionary reading · {t.reading}</p>}
      {t.surfaceReading && <p>Form reading · {t.surfaceReading}</p>}
      <p>{t.grammar.join(' · ') || 'Grammar unspecified'}</p>
      {t.attributes &&
        Object.entries(t.attributes).map(([k, v]) => (
          <small key={k}>
            {k} · {v}{' '}
          </small>
        ))}
      {!!t.alternatives.length && <p>Unresolved · {t.alternatives.join(' / ')}</p>}
    </div>
  );
}
function LocalEdit({ o, p }: { o: Occurrence; p: SubjectProps }) {
  const src = p.subject.sources.find((t) => t.id === o.anchor.source);
  const item = o.corrections.at(-1) ?? o.proposals[0];
  const open = allowed(p.subject, o.anchor);
  if (!open && !src?.omitted) return <small>Source unavailable</small>;
  return (
    <details>
      <summary>
        {item.surface} · {src?.title} {o.corrections.length ? '· corrected' : ''}
      </summary>
      <div className="gg-stack">
        {open && <button onClick={() => p.jump(o.anchor)}>Open occurrence</button>}
        {o.proposals.map((t, i) => (
          <div key={i}>
            <small>Original interpretation</small>
            <Reading item={t} />
          </div>
        ))}
        {o.corrections.map((t, i) => (
          <div key={i}>
            <small>
              {i === o.corrections.length - 1 ? 'Current correction' : 'Earlier correction'}
            </small>
            <Reading item={t} />
          </div>
        ))}
        {open && (
          <form
            className="gg-stack"
            key={o.corrections.length}
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              const field = (k: string) => String(data.get(k) ?? '').trim();
              const next = {
                ...item,
                lemma: field('lemma'),
                grammar: list(field('grammar')),
                sense: field('sense') || undefined,
                reading: field('reading') || undefined,
                surfaceReading: field('surfaceReading') || undefined,
                alternatives: list(field('alternatives')),
              };
              p.commit((s) =>
                correctOccurrence(s, o.language, o.proposals[0], o.anchor, next),
              ).catch(() => {});
            }}
          >
            <label>
              Local lemma
              <input name="lemma" required defaultValue={item.lemma} />
            </label>
            <label>
              Local grammar, comma-separated
              <input name="grammar" defaultValue={item.grammar.join(', ')} />
            </label>
            <label>
              Local meaning
              <input name="sense" defaultValue={item.sense} />
            </label>
            <label>
              Dictionary reading here
              <input name="reading" defaultValue={item.reading} />
            </label>
            <label>
              Surface reading here
              <input name="surfaceReading" defaultValue={item.surfaceReading} />
            </label>
            <label>
              Remaining alternatives, comma-separated
              <input name="alternatives" defaultValue={item.alternatives.join(', ')} />
            </label>
            <small>
              Changes future analysis of this token only. Shared forms, saved links and goals stay
              intact.
            </small>
            <button>Correct this occurrence</button>
          </form>
        )}
      </div>
    </details>
  );
}

function EntryCard({ e, p, due }: { e: Entry; p: SubjectProps; due: boolean }) {
  const s = p.subject;
  const c = conceptById(s, e.concept);
  const seen = s.occurrences.filter((o) => o.concepts.includes(c.id));
  const examples = s.notes.filter(
    (n) =>
      n.kind === 'sentence' && (n.concept === c.id || n.links?.includes(c.id)) && readable(s, n),
  );
  function edit(fn: (e: Entry) => void) {
    p.commit((s) => {
      const row = s.lexicon.find((r) => r.concept === e.concept);
      if (!row) throw Error('This entry changed. Reopen it.');
      fn(row);
    }).catch(() => {});
  }
  return (
    <article>
      <small>
        {e.language} · {e.kind} {e.pos}
        {due ? ' · Due' : ''}
      </small>
      <h4>
        {c.label}
        {e.lemma !== c.label ? ' · ' + e.lemma : ''}
      </h4>
      {c.mergedInto && <small>Linked to {conceptById(s, canonical(s, c.id)).label}</small>}
      {c.aliases.length > 0 && <small>Aliases · {c.aliases.join(', ')}</small>}
      {e.kind === 'grammar' ? (
        <>
          <p>{e.description || 'Description unspecified'}</p>
          <details>
            <summary>Edit feature</summary>
            <form
              className="gg-stack"
              onSubmit={(event) => {
                event.preventDefault();
                const description = String(
                  new FormData(event.currentTarget).get('description'),
                ).trim();
                edit((r) => {
                  r.description = description || undefined;
                });
              }}
            >
              <label>
                Shared description
                <textarea name="description" maxLength={1000} defaultValue={e.description} />
              </label>
              <small>
                This description applies across sources. Edit aliases and merges in Concepts.
              </small>
              <button>Save description</button>
            </form>
          </details>
        </>
      ) : (
        <>
          <label>
            <input
              type="checkbox"
              checked={e.familiar}
              onChange={() =>
                edit((r) => {
                  r.familiar = !r.familiar;
                })
              }
            />{' '}
            Familiar {e.kind}
          </label>
          <details>
            <summary>Forms and meanings · {e.forms.length}</summary>
            {!e.forms.length && <p>No forms assessed.</p>}
            {e.forms.map((f) => (
              <div className="gg-quote" key={f.id}>
                <Reading item={f.item} />
                <label>
                  <input
                    type="checkbox"
                    checked={f.familiar}
                    onChange={() =>
                      edit((r) => {
                        const form = r.forms.find((t) => t.id === f.id);
                        if (!form) throw Error('Form unavailable.');
                        form.familiar = !form.familiar;
                      })
                    }
                  />{' '}
                  Familiar use
                </label>
              </div>
            ))}
          </details>
        </>
      )}
      {seen.length > 0 && (
        <details>
          <summary>Occurrences · {seen.length}</summary>
          {seen.map((o) => (
            <LocalEdit key={locationKey(o)} o={o} p={p} />
          ))}
        </details>
      )}
      {examples.map((n) => (
        <div key={n.id}>
          <p>{current(n)}</p>
          {n.anchor && <button onClick={() => p.jump(n.anchor!)}>Open example</button>}
        </div>
      ))}
      <button onClick={() => p.ask('Discuss ' + c.label + ' in ' + e.language + '.', c.id)}>
        Ask tutor
      </button>
    </article>
  );
}

export function Bank(p: SubjectProps) {
  const s = p.subject;
  const [lang, setLang] = useState(''),
    [search, setSearch] = useState(''),
    [source, setSource] = useState(''),
    [grammar, setGrammar] = useState(''),
    [onlyDue, setDue] = useState(false);
  const [limit, setLimit] = useState(30);
  const active = agenda(s, appClock.now());
  const due = new Set(active.filter((t) => t.due).map((t) => canonical(s, t.r.concept)));
  const q = key(search);
  const byId = new Map(s.concepts.map((c) => [c.id, c]));
  const fromSource = new Set(
    s.occurrences.filter((o) => o.anchor.source === source).flatMap((o) => o.concepts),
  );
  const entries = s.lexicon.filter((e) => {
    if (lang && lang !== e.language) return false;
    if (onlyDue && !due.has(canonical(s, e.concept))) return false;
    if (grammar && e.concept !== grammar && !e.forms.some((f) => f.grammar.includes(grammar)))
      return false;
    const c = byId.get(e.concept)!;
    if (source && !fromSource.has(e.concept) && !c.anchors.some((a) => a.source === source))
      return false;
    return (
      !q ||
      [
        c.label,
        ...c.aliases,
        e.lemma,
        e.description,
        ...e.forms.flatMap(({ item: t }) => [
          t.surface,
          t.sense,
          t.reading,
          t.surfaceReading,
          ...t.grammar,
          ...t.alternatives,
        ]),
      ].some((v) => key(v).includes(q))
    );
  });
  const unattached = s.occurrences.filter(
    (o) =>
      !o.concepts.length &&
      (!lang || o.language === lang) &&
      (!source || source === o.anchor.source),
  );
  return (
    <div className="gg-stack">
      <h3>Vocabulary bank</h3>
      <ManualEntry {...p} />
      <label>
        Find an entry
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Lemma, form, reading or meaning"
        />
      </label>
      <details>
        <summary>Filters</summary>
        <div className="gg-stack">
          <label>
            Language
            <select value={lang} onChange={(e) => setLang(e.target.value)}>
              <option value="">Any language</option>
              {[...new Set(s.lexicon.map((e) => e.language))].map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>
          <label>
            Source
            <select value={source} onChange={(e) => setSource(e.target.value)}>
              <option value="">All sources</option>
              {s.sources
                .filter((t) => t.enabled)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Grammar
            <select value={grammar} onChange={(e) => setGrammar(e.target.value)}>
              <option value="">Any grammar</option>
              {s.lexicon
                .filter((e) => e.kind === 'grammar')
                .map((e) => (
                  <option key={e.concept} value={e.concept}>
                    {e.lemma} · {e.language}
                  </option>
                ))}
            </select>
          </label>
          <label>
            <input type="checkbox" checked={onlyDue} onChange={(e) => setDue(e.target.checked)} />{' '}
            Review due
          </label>
        </div>
      </details>
      <small>
        {entries.length} of {s.lexicon.length} entries
      </small>
      {entries.slice(0, limit).map((e) => (
        <EntryCard key={e.concept} e={e} p={p} due={due.has(canonical(s, e.concept))} />
      ))}
      {entries.length > limit && <button onClick={() => setLimit((n) => n + 30)}>Show more</button>}
      {unattached.length > 0 && (
        <details>
          <summary>Other local interpretations</summary>
          {unattached.map((o) => (
            <LocalEdit key={locationKey(o)} o={o} p={p} />
          ))}
        </details>
      )}
    </div>
  );
}
