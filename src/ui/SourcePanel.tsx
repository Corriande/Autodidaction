import { useRef, useState } from 'react';
import type { BundleState, TOCNode } from '../domain';
import { environment } from '../app/Environment';
import { attachPreparedSourceMap, getSectionForPage, lookupIndexTerm } from '../source/sourceMap';
export function SourcePanel({ state }: { state: BundleState }) {
  const input = useRef<HTMLInputElement>(null),
    [query, setQuery] = useState('');
  const go = (page: number) =>
    void environment
      .update((s) => {
        s.reader.pageNumber = page;
      })
      .then(() => {
        if (window.matchMedia('(max-width:720px)').matches)
          document
            .querySelector('.reader-toolbar')
            ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      })
      .catch(environment.error);
  const section = getSectionForPage(state.sourceMap, state.reader.pageNumber);
  const tree = (nodes: TOCNode[]) =>
    nodes.map((n) => (
      <li key={n.id}>
        <button
          className={section?.id === n.id ? 'toc-link active' : 'toc-link'}
          onClick={() => go(n.pageStart)}
        >
          <span>{n.title}</span>
          <span>{n.pageStart}</span>
        </button>
        {n.children.length > 0 && <ul>{tree(n.children)}</ul>}
      </li>
    ));
  async function load(file?: File) {
    if (!file) return;
    try {
      const map = attachPreparedSourceMap(JSON.parse(await file.text()), state.book);
      await environment.update((s) => {
        s.sourceMap = map;
      });
    } catch (e) {
      environment.error(e);
    }
  }
  return (
    <section className="source-panel">
      <div className="section-label">
        <h3>Contents & index</h3>
        <button className="quiet" onClick={() => input.current?.click()}>
          Load Source Map
        </button>
      </div>
      <input
        hidden
        ref={input}
        data-testid="source-map-input"
        type="file"
        accept=".json,application/json"
        onChange={(e) => {
          void load(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      {state.sourceMap.toc.length ? (
        <ul className="toc">{tree(state.sourceMap.toc)}</ul>
      ) : (
        <p className="fine">
          No embedded outline. Load a prepared Source Map to navigate sections and index terms.
        </p>
      )}
      <label className="stack">
        Find an index term
        <input
          aria-label="Find an index term"
          value={query}
          placeholder="e.g. linear independence"
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      {query && (
        <div className="index-results">
          {lookupIndexTerm(state.sourceMap, query).map((e) => (
            <div key={e.id}>
              <strong>{e.term}</strong>
              <span>
                {e.pages.map((p) => (
                  <button key={p} onClick={() => go(p)} aria-label={`${e.term}, page ${p}`}>
                    {p}
                  </button>
                ))}
              </span>
            </div>
          ))}
          {lookupIndexTerm(state.sourceMap, query).length === 0 && (
            <p className="fine">No matching index entries.</p>
          )}
        </div>
      )}
      <p className="fine" data-testid="current-section">
        {section
          ? `${section.title} · pp. ${section.pageStart}–${section.pageEnd}`
          : 'No section for this page'}
      </p>
    </section>
  );
}
