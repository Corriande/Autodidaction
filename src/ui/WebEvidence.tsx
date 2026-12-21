import type { WebEvidence as Evidence, SearchResult } from '../search/contracts';
import { MathText } from '../interactive/MathText';
import { Fragment, type ReactNode } from 'react';
type Source = SearchResult['sources'][number];

function Link({ source, children }: { source: Source; children: ReactNode }) {
  return (
    <a
      href={source.url}
      target="_blank"
      referrerPolicy="no-referrer"
      rel="noreferrer noopener"
      title={'Open ' + new URL(source.url).hostname + ' in a new tab'}
    >
      {children}
    </a>
  );
}
function Synthesis({ result: r }: { result: SearchResult }) {
  if (!r.synthesis) return null;
  const text = r.synthesis;
  let cursor = 0;
  const blocks: ReactNode[] = [];
  for (const [index, span] of [...(r.spans ?? [])].sort((a, b) => a.start - b.start).entries()) {
    const source = r.sources.find((s) => s.id === span.sourceId)!;
    const next = Math.max(cursor, span.end);
    blocks.push(
      <Fragment key={index}>
        {text.slice(cursor, Math.max(cursor, span.start))}
        <Link source={source}>
          {text.slice(Math.max(cursor, span.start), next) || '[' + source.id + ']'}
        </Link>
      </Fragment>,
    );
    cursor = next;
  }
  return (
    <details>
      <summary>Native search summary</summary>
      <p>
        {blocks}
        {text.slice(cursor)}
      </p>
    </details>
  );
}
export function WebEvidence({ web, message }: { web: Evidence; message: string }) {
  const r = web.result;
  return (
    <>
      <div className="web-explanation">
        {message.split(/(\[S[1-5]\])/g).map((s, i) => {
          const source = /^\[S[1-5]\]$/.test(s) && r.sources.find((x) => '[' + x.id + ']' === s);
          return source ? (
            <Link key={i} source={source}>
              {s}
            </Link>
          ) : (
            <MathText key={i} text={s} inline />
          );
        })}
      </div>
      <section className="web-evidence" aria-label="External sources">
        <strong>
          External web evidence ·{' '}
          {r.route === 'brave'
            ? 'Brave Search'
            : r.route === 'openai'
              ? 'OpenAI'
              : r.route === 'claude'
                ? 'Claude'
                : 'Gemini'}
        </strong>
        <small>
          Retrieved <time dateTime={r.at}>{new Date(r.at).toLocaleString()}</time> · saved with this
          reply
        </small>
        {r.limitation && <p>{r.limitation}</p>}
        <Synthesis result={r} />
        {r.sources.map((s) => (
          <div className="web-source" key={s.id}>
            <Link source={s}>
              [{s.id}] {s.title || new URL(s.url).hostname}
            </Link>
            <small>
              {new URL(s.url).hostname} ·{' '}
              {web.citedIds.includes(s.id) ? 'Cited in reply' : 'Retrieved source'}
              {s.date ? ' · ' + s.date : ''}
            </small>
            {s.snippet ? (
              <details>
                <summary>Search snippet</summary>
                <p>{s.snippet}</p>
              </details>
            ) : (
              <small>No excerpt provided.</small>
            )}
          </div>
        ))}
      </section>
    </>
  );
}
