import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { articleAddress, captureText, fetchArticle, sentences, type ArticleDraft } from './article';
import { validAnchor, type Anchor, type Source } from './model';
import './article.css';

const empty: ArticleDraft = { title: '', author: '', text: '' };
export function ArticleInput({ add }: { add: (source: Source) => Promise<void> }) {
  const [url, setURL] = useState('');
  const [draft, edit] = useState(empty);
  const [busy, setBusy] = useState<'save' | 'fetch'>();
  const [error, warn] = useState('');
  const [preview, setPreview] = useState(false);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);

  function checkURL() {
    try {
      articleAddress(url);
      return true;
    } catch {
      warn(
        'Use a public HTTPS address without login, port, query or fragment. You can also clear the URL and paste text.',
      );
      return false;
    }
  }
  async function extract() {
    if (busy || !checkURL()) return;
    warn('');
    setBusy('fetch');
    const controller = new AbortController();
    pending.current = controller;
    const timer = window.setTimeout(() => controller.abort(), 12_000);
    try {
      const result = await fetchArticle(url, controller.signal);
      if (!controller.signal.aborted) {
        edit(result);
        setPreview(true);
      }
    } catch {
      warn('Could not extract this page. Paste a passage you have permission to use.');
    } finally {
      clearTimeout(timer);
      pending.current = null;
      setBusy(undefined);
    }
  }
  async function save() {
    if (busy || (url.trim() && !checkURL())) return;
    warn('');
    setBusy('save');
    try {
      await add(await captureText(draft.title, draft.text, url, draft.author));
      edit(empty);
      setURL('');
      setPreview(false);
    } catch {
      warn('The article could not be saved. Check the passage and try again.');
    } finally {
      setBusy(undefined);
    }
  }

  return (
    <details className="gg-article-input">
      <summary>Add article</summary>
      <div className="gg-stack">
        <small>
          Paste text below or extract a public page. Extraction contacts the site without your
          login. Saving keeps a local copy.
        </small>
        <label>
          Article URL
          <input
            type="url"
            value={url}
            placeholder="https://…"
            maxLength={2048}
            disabled={!!busy}
            onChange={(e) => {
              setURL(e.target.value);
              warn('');
            }}
          />
        </label>
        <button disabled={!!busy || !url.trim() || !!draft.text.trim()} onClick={extract}>
          {busy === 'fetch' ? 'Extracting…' : 'Extract article'}
        </button>
        {draft.text.trim() && url.trim() && <small>Clear the text to extract another page.</small>}
        {error && <small role="alert">{error}</small>}
        <label>
          Article title
          <input
            value={draft.title}
            disabled={!!busy}
            maxLength={300}
            placeholder="Pasted passage"
            onChange={(e) => edit({ ...draft, title: e.target.value })}
          />
        </label>
        <label>
          Article author
          <input
            value={draft.author}
            disabled={!!busy}
            maxLength={300}
            placeholder="Optional"
            onChange={(e) => edit({ ...draft, author: e.target.value })}
          />
        </label>
        <label>
          Article text
          <textarea
            value={draft.text}
            disabled={!!busy}
            rows={7}
            maxLength={1_000_000}
            placeholder="Paste a passage here"
            onChange={(e) => edit({ ...draft, text: e.target.value })}
          />
        </label>
        {preview && (
          <small role="status">
            Check the title, author and passage. Correct any missing or unwanted text before saving.
          </small>
        )}
        <button disabled={!!busy || !draft.text.trim()} onClick={save}>
          {busy === 'save' ? 'Saving…' : 'Save article'}
        </button>
      </div>
    </details>
  );
}

const PAGE_SIZE = 100;
export function ArticleReader({
  source,
  anchor,
  jump,
  annotations,
}: {
  source: Source;
  anchor?: Anchor;
  jump: (a: Anchor) => void;
  annotations?: Record<number, string>;
}) {
  const text = source.text ?? '';
  const spans = useMemo(() => sentences(text), [text]);
  const [showNotes, setNotes] = useState(true);
  const here = useRef<HTMLButtonElement>(null);
  const start = anchor && validAnchor(source, anchor) ? anchor.start : undefined;
  const index = start === undefined ? -1 : spans.findIndex((s) => s.end > start);
  const first = Math.max(0, Math.floor(index / PAGE_SIZE) * PAGE_SIZE);
  const visible = spans.slice(first, first + PAGE_SIZE);
  function select(i: number) {
    jump({ source: source.id, version: source.version, ...spans[i] });
  }
  useEffect(() => {
    here.current?.scrollIntoView({ block: 'center', inline: 'nearest' });
  }, [source.id, source.version, start]);

  if (!source.enabled || source.removed || !text)
    return <p role="alert">This passage is unavailable.</p>;
  return (
    <div className="gg-article">
      <div className="gg-stack gg-attribution">
        {source.author && <span>{source.author}</span>}
        {source.url && <small>{source.url}</small>}
        <small>Select a sentence to study it with the tutor.</small>
        {annotations && Object.keys(annotations).length > 0 && (
          <label>
            <input
              type="checkbox"
              checked={showNotes}
              onChange={(e) => setNotes(e.target.checked)}
            />{' '}
            Show annotations
          </label>
        )}
        {anchor && index < 0 && (
          <small role="alert">This passage has changed. The saved sentence is unavailable.</small>
        )}
      </div>
      {spans.length > PAGE_SIZE && (
        <div className="gg-row gg-article-nav">
          <button disabled={!first} onClick={() => select(first - PAGE_SIZE)}>
            Previous
          </button>
          <small>
            {first + 1}–{first + visible.length} of {spans.length}
          </small>
          <button
            disabled={first + PAGE_SIZE >= spans.length}
            onClick={() => select(first + PAGE_SIZE)}
          >
            Next
          </button>
        </div>
      )}
      <div className="gg-prose">
        {visible.map((span, i) => {
          const position = i + first;
          const chosen = index === position;
          const note = showNotes && annotations?.[span.start];
          // Vocabulary links can point inside an unspaced Japanese sentence.
          const excerpt =
            chosen &&
            start !== undefined &&
            anchor?.end !== undefined &&
            start >= span.start &&
            anchor.end <= span.end &&
            (start !== span.start || anchor.end !== span.end);
          return (
            <Fragment key={span.start}>
              {i > 0 && text.slice(spans[position - 1].end, span.start)}
              <button
                data-start={span.start}
                aria-label={excerpt ? span.quote : undefined}
                aria-pressed={chosen}
                ref={chosen ? here : null}
                onClick={() => select(position)}
              >
                {excerpt ? (
                  <>
                    {text.slice(span.start, start)}
                    <mark>{anchor.quote}</mark>
                    {text.slice(anchor.end, span.end)}
                  </>
                ) : (
                  span.quote
                )}
              </button>
              {note && <span className="gg-article-note">{note}</span>}
            </Fragment>
          );
        })}
      </div>
      {spans.length > PAGE_SIZE && first + PAGE_SIZE < spans.length && (
        <button onClick={() => select(first + PAGE_SIZE)}>Read next section</button>
      )}
    </div>
  );
}
