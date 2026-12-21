import { useSyncExternalStore } from 'react';
import type { BundleState } from '../domain';
import { environment } from '../app/Environment';
import { readingService, through } from '../reading/service';
import { mappingStale } from '../reading/prepare';

const service = readingService(environment);
export function ReadingBar({
  state,
  send,
  busy,
}: {
  state: BundleState;
  send: (s: string) => void;
  busy: boolean;
}) {
  const job = useSyncExternalStore(service.subscribe, service.getSnapshot);
  const a = state.reading?.active,
    b = a?.boundary,
    p = a?.pages.find((p) => p.page === a.cursor);
  const button = (name: string, command = name) => (
    <button key={command} type="button" disabled={busy || !!job} onClick={() => send(command)}>
      {name}
    </button>
  );
  return (
    <div className="reading-bar" data-testid="reading-status">
      <div className="button-row">
        {button('Read forward')}
        {job ? (
          <button type="button" onClick={() => void service.pause().catch(environment.error)}>
            Pause reading
          </button>
        ) : a?.progress === 'reading' && state.reader.pageNumber !== a.cursor ? (
          button('Start here')
        ) : null}
      </div>
      {job && <span role="status">{job}</span>}
      {!a && !job && (
        <small>Up to 3 study pages plus targeted reference checks. Or type “Read pages 2–4”.</small>
      )}
      {a && b && (
        <>
          <div aria-live="polite">
            <strong>
              {b.provisional ? 'Provisional · ' : ''}
              {b.title}
            </strong>{' '}
            · PDF {b.start}
            {b.start !== b.end && '–' + b.end}
            {(b.startLabel || b.endLabel) && (
              <>
                {' '}
                · {b.start === b.end ? 'label' : 'labels'} {b.startLabel ?? b.start}
                {b.start !== b.end && '–' + (b.endLabel ?? b.end)}
              </>
            )}
            <br />
            {a.progress === 'reading' ? 'Reading page ' + a.cursor : a.progress} ·{' '}
            {through(a) - b.start + 1}/{b.end - b.start + 1} prepared
            {a.pages.some(mappingStale)
              ? ' · prior model evidence'
              : a.pages.some((x) => x.quality === 'partial')
                ? ' · partial map'
                : ''}
          </div>
          {a.pause && <p role="status">{a.pause}</p>}
          <details>
            <summary>Section details</summary>
            <div>{b.evidence}</div>
            <p>
              Temporary reading material. Starting elsewhere replaces this map and leaves unfinished
              work uncompleted. Saved records stay in your book.
            </p>
            {a.retiredThrough >= b.start && (
              <p>
                Earlier maps through PDF {a.retiredThrough} retired. Original pages remain
                available.
              </p>
            )}
            <div className="button-row">
              {button('Reading page ' + a.cursor)}
              {a.cursor < b.end && button('Next reading page')}
              {a.progress === 'reading' && (
                <>
                  {button('Finish section')}
                  {button('Skip section')}
                  {!job && button('Pause reading')}
                </>
              )}
            </div>
            {p && (
              <>
                <p>
                  PDF {p.page} · {p.method} {p.model ?? ''} · {p.quality}
                </p>
                {p.map.limitations.map((s, i) => (
                  <p key={i}>{s}</p>
                ))}
                {p.map.items
                  .filter((i) => i.kind !== 'highlight')
                  .map((x, i) => (
                    <p key={i}>
                      <b>{x.kind}</b> · {x.text}
                    </p>
                  ))}
                {p.map.items
                  .filter((i) => i.kind === 'highlight')
                  .map((_, i) => button('Suggest highlight ' + (i + 1)))}
                {p.map.exercises.map((e, i) => (
                  <div key={i}>
                    <p>{e.question}</p>
                    <p>
                      Solution {e.status} {e.solution ? '· PDF ' + e.solution.page : e.reason}
                    </p>
                    {button(
                      'Practice exercise ' + e.number,
                      'Practice exercise ' + e.number + ' on page ' + e.page,
                    )}
                  </div>
                ))}
              </>
            )}
          </details>
        </>
      )}
    </div>
  );
}
