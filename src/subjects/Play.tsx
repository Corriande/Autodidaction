import { useEffect, useRef, useState } from 'react';
import { newId } from '../domain';
import { appClock } from '../learning/clock';
import { CardFace } from './CardFace';
import { eligible, type Direction, type Mode, type PlayResult } from './cards';
import type { Card, SubjectProps } from './model';
import {
  checkInput,
  drawBoard,
  graphemes,
  opposite,
  pickPair,
  secondsLeft,
  shuffle,
  slotsFor,
  spellings,
  uniqueCards,
  type Pick,
} from './practice';
import './play.css';

type Props = {
  cards: Card[];
  mode: Mode;
  side: Direction;
  submit: (result: PlayResult) => Promise<void>;
  stop: () => void;
  jump: SubjectProps['jump'];
  ask: SubjectProps['ask'];
};
type Round = Props & { session: string };
type Evidence = { card: Card; outcome: string; assisted: boolean; errors: number; rating?: string };
const names = {
  standard: 'Standard review',
  matching: 'Four-pair matching',
  typed: 'Typed recall',
};

// A result is frozen before its first write. Retrying a lost acknowledgement
// resubmits the same identity and the same evidence, even after a parent render.
function useResult(p: Round, onSaved: (result: PlayResult) => void) {
  const [began] = useState(() => Date.now());
  const [pending, setPending] = useState<PlayResult>();
  const [failed, setFailed] = useState(false);
  const lock = useRef(false);
  async function send(result: PlayResult) {
    if (lock.current) return;
    lock.current = true;
    setPending(result);
    setFailed(false);
    try {
      await p.submit(result);
    } catch {
      lock.current = false;
      setFailed(true);
      return;
    }
    lock.current = false;
    setPending(undefined);
    onSaved(result);
  }
  function finish(e: Evidence) {
    if (pending || lock.current) return;
    void send({
      ...e,
      id: newId(),
      session: p.session,
      mode: p.mode,
      side: p.side,
      at: appClock.now(),
      elapsedMs: Math.max(0, Date.now() - began),
    });
  }
  const status =
    pending &&
    (failed ? (
      <div role="alert" className="gg-row">
        Result unconfirmed. Retry before leaving.
        <button onClick={() => void send(pending)}>Retry result</button>
      </div>
    ) : (
      <span role="status">Saving…</span>
    ));
  return { finish, blocked: !!pending, saving: !!pending && !failed, status };
}

function Setup(p: Props & { begin: (cards: Card[], side: Direction, deadline: number) => void }) {
  const [side, setSide] = useState(p.side);
  const [timed, setTimed] = useState(false);
  const [seconds, setSeconds] = useState(60);
  const matching = p.mode === 'matching';
  const cards = uniqueCards(p.cards).filter((c) => !eligible(c, p.mode, side));
  const ready = matching ? !!drawBoard(cards, () => 0) : !!cards.length;
  return (
    <article className="gg-play-setup">
      <h3>{names[p.mode]}</h3>
      <label>
        {matching ? 'Left column' : 'Show side'}
        <select
          aria-label={matching ? 'Left column' : 'Show side'}
          value={side}
          onChange={(e) => setSide(e.target.value as Direction)}
        >
          <option value="front">Front</option>
          <option value="back">Back</option>
        </select>
      </label>
      {matching ? (
        <>
          <p>
            Choose one item in each column. Select it again to clear it, or choose another in that
            column.
          </p>
          <div className="gg-row">
            <button aria-pressed={!timed} onClick={() => setTimed(false)}>
              Zen
            </button>
            <button aria-pressed={timed} onClick={() => setTimed(true)}>
              Timed
            </button>
          </div>
          {timed ? (
            <>
              <label>
                Time limit
                <select
                  aria-label="Time limit"
                  value={seconds}
                  onChange={(e) => setSeconds(Number(e.target.value))}
                >
                  {[30, 60, 120].map((n) => (
                    <option value={n} key={n}>
                      {n} seconds
                    </option>
                  ))}
                </select>
              </label>
              <small>
                Time starts when you begin and keeps running in the background. Only pairs matched
                before expiry count.
              </small>
            </>
          ) : (
            <small>Boards continue until you stop. No time limit.</small>
          )}
          {!ready && (
            <p role="alert">
              Choose four distinct pairs without overlapping answers or alternatives. Broaden the
              selection or try standard review.
            </p>
          )}
        </>
      ) : p.mode === 'typed' ? (
        <>
          <p>
            Type the {opposite(side)}. Case is flexible. Accents matter. Spaces and punctuation are
            supplied.
          </p>
          <p>
            Wrong characters stop input at the first error. Pasting and hints count as assistance.
          </p>
        </>
      ) : (
        <p>
          Reveal the answer, then rate your recall. Flipping alone leaves your history unchanged.
        </p>
      )}
      <p className="fine">
        {cards.length} eligible · Each local result includes the card revision, mode, direction,
        outcome, assistance, errors, rating and timing. No keystrokes are stored. Unfinished items
        receive no grade.
      </p>
      <div className="gg-row">
        <button
          className="primary"
          disabled={!ready}
          onClick={() => p.begin(cards, side, matching && timed ? Date.now() + seconds * 1000 : 0)}
        >
          Begin practice
        </button>
        <button onClick={p.stop}>Cancel practice</button>
      </div>
    </article>
  );
}

function Matching(p: Round & { deadline: number }) {
  const [board, change] = useState(() => drawBoard(shuffle(p.cards))!);
  const [number, setNumber] = useState(1);
  const [selection, select] = useState<Pick>();
  const [done, setDone] = useState<string[]>([]);
  const [score, setScore] = useState(0);
  const [errors, setErrors] = useState<Record<string, number>>({});
  const [message, say] = useState('Select a pair.');
  const [remaining, tick] = useState(() => secondsLeft(p.deadline, Date.now()));
  const expired = !!p.deadline && remaining === 0;
  const { finish, blocked, saving, status } = useResult(p, (result) => {
    const completed = [...done, result.card.id];
    setScore((n) => n + 1);
    if (completed.length === 4) {
      change(drawBoard(board.queue)!);
      setNumber((n) => n + 1);
      setDone([]);
      setErrors({});
      say('Board complete. Choose a new pair.');
    } else {
      setDone(completed);
      say('Matched. ' + completed.length + ' of 4.');
    }
  });
  useEffect(() => {
    if (!p.deadline || expired) return;
    const update = () => tick(secondsLeft(p.deadline, Date.now()));
    const timer = window.setInterval(update, 200);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, [p.deadline, expired]);
  function choose(card: Card, column: Pick['column']) {
    if (blocked || expired || done.includes(card.id)) return;
    if (p.deadline && Date.now() >= p.deadline) {
      tick(0);
      return;
    }
    const next = pickPair(selection, { column, id: card.id });
    select(next.selection);
    if (!next.prompt) {
      say(next.selection ? 'Selected. Choose the other column.' : 'Selection cleared.');
    } else if (!next.matched) {
      const key = next.prompt;
      setErrors((e) => ({ ...e, [key]: (e[key] ?? 0) + 1 }));
      say('Those do not match. Try another pair.');
    } else {
      finish({ card, outcome: 'correct', assisted: false, errors: errors[card.id] ?? 0 });
    }
  }
  function tile(c: Card, col: Pick['column']) {
    const selected = selection?.column === col && selection.id === c.id;
    const text = c[col === 'left' ? p.side : opposite(p.side)].text;
    const matched = done.includes(c.id);
    return (
      <button
        type="button"
        key={col + c.id}
        aria-pressed={selected}
        aria-disabled={blocked || matched}
        data-match={matched}
        onKeyDown={(e) => {
          if (e.repeat) e.preventDefault();
        }}
        onClick={(e) => {
          if (e.detail < 2) choose(c, col);
        }}
      >
        {matched ? '✓ ' : selected ? '● ' : ''}
        {text}
      </button>
    );
  }
  return (
    <>
      <div className="gg-play-head">
        <h3>{expired ? 'Time is up' : 'Board ' + number}</h3>
        <strong>{score} matched</strong>
        {!!p.deadline && <span role="timer">{remaining}s</span>}
      </div>
      {!expired && (
        <>
          <div className="gg-choices" key={number}>
            <small>{p.side}</small>
            <small>{opposite(p.side)}</small>
            {board.left.flatMap((c, i) => [tile(c, 'left'), tile(board.right[i], 'right')])}
          </div>
          <p role="status">{message}</p>
          <button
            disabled={!selection || blocked}
            onClick={() => {
              select(undefined);
              say('Selection cleared.');
            }}
          >
            Clear selection
          </button>
        </>
      )}
      {status}
      <button onClick={p.stop} disabled={saving}>
        Stop practice
      </button>
    </>
  );
}

type ResponseProps = Round & { card: Card; blocked: boolean; finish: (e: Evidence) => void };
function Typed(p: ResponseProps) {
  const groups = spellings(p.card[opposite(p.side)]);
  const [index, setIndex] = useState(0);
  const [value, setValue] = useState('');
  const [buffer, setBuffer] = useState<string>();
  const [hint, setHint] = useState(false);
  const [pasted, setPasted] = useState(false);
  const [errors, setErrors] = useState(0);
  const [message, say] = useState('');
  const composing = useRef(false);
  const committed = useRef<string | undefined>(undefined);
  const field = useRef<HTMLInputElement>(null);
  const group = groups[index];
  const assisted = hint || pasted;
  function accept(next: string, paste = false) {
    if (p.blocked) return;
    const result = checkInput(group, value, next);
    if (paste) setPasted(true);
    setValue(result.value);
    if (result.error) {
      setErrors((n) => n + 1);
      say('Try again. Your correct letters are kept.');
    } else {
      say('');
      if (result.finished)
        p.finish({ card: p.card, outcome: 'correct', errors, assisted: assisted || paste });
    }
  }
  const skip = (
    <button
      disabled={p.blocked}
      onClick={() => p.finish({ card: p.card, outcome: 'skipped', assisted, errors })}
    >
      Skip
    </button>
  );
  if (!group)
    return (
      <>
        <p>No editable characters. Choose standard review.</p>
        {skip}
      </>
    );
  const total = group[0].letters.length;
  return (
    <>
      {groups.length > 1 && (
        <label>
          Answer layout
          <select
            aria-label="Answer layout"
            value={index}
            disabled={p.blocked || buffer !== undefined}
            onChange={(e) => {
              setIndex(Number(e.target.value));
              setValue('');
              say('New layout. Start from the first character.');
            }}
          >
            {groups.map((g, i) => (
              <option key={i} value={i}>
                Option {i + 1} · {g[0].letters.length} to type · {g[0].slots.length} slots
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="gg-letters" aria-hidden="true">
        {slotsFor(group, value, hint).map((slot, i) => (
          <span key={i} data-slot={slot.kind}>
            {slot.text}
          </span>
        ))}
      </div>
      <label>
        Type your answer
        <input
          autoFocus
          ref={field}
          aria-label="Type your answer"
          aria-describedby="gg-feedback"
          value={buffer ?? value}
          readOnly={p.blocked}
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          onCompositionStart={() => {
            composing.current = true;
            committed.current = undefined;
            setBuffer(value);
          }}
          onCompositionEnd={(e) => {
            const text = e.currentTarget.value;
            composing.current = false;
            committed.current = text;
            setBuffer(undefined);
            accept(text);
            // Some engines emit a final non-composing input event synchronously.
            queueMicrotask(() => {
              committed.current = undefined;
            });
          }}
          onChange={(e) => {
            const next = e.target.value;
            if (composing.current || (e.nativeEvent as InputEvent).isComposing) setBuffer(next);
            else if (committed.current !== next)
              accept(next, (e.nativeEvent as InputEvent).inputType === 'insertFromPaste');
          }}
          onPaste={(e) => {
            e.preventDefault();
            if (composing.current) return;
            const input = e.currentTarget;
            const start = input.selectionStart ?? value.length,
              end = input.selectionEnd ?? start;
            accept(
              value.slice(0, start) + e.clipboardData.getData('text/plain') + value.slice(end),
              true,
            );
          }}
        />
      </label>
      <div className="fine" id="gg-feedback" role="status">
        {message} {graphemes(value).length} of {total} entered · Errors {errors}
        {assisted ? ' · Assisted' : ''}
        {hint && (
          <span className="gg-sr-only">
            {' '}
            Hint{' '}
            {slotsFor(group, value, true)
              .filter((slot) => slot.kind === 'hint')
              .map((slot) => slot.text)
              .join(', ')}
          </span>
        )}
      </div>
      <div className="gg-row">
        <button
          disabled={hint || p.blocked}
          onClick={() => {
            setHint(true);
            say('First and last letters shown. Type each letter.');
            field.current?.focus();
          }}
        >
          Show hint
        </button>
        {skip}
      </div>
    </>
  );
}

function Standard(p: ResponseProps) {
  const [revealed, reveal] = useState(false);
  const [answer, flip] = useState(false);
  const [help, markHelp] = useState(false);
  const prompt = p.card[p.side],
    other = p.card[opposite(p.side)];
  return (
    <>
      <Face side={answer ? opposite(p.side) : p.side} card={p.card} />
      <div className="gg-row">
        <button
          className="primary"
          disabled={p.blocked}
          onClick={() => {
            reveal(true);
            flip(!answer);
          }}
        >
          {revealed ? 'Flip card' : 'Reveal answer'}
        </button>
        <button
          disabled={p.blocked}
          onClick={() => p.finish({ card: p.card, outcome: 'skipped', assisted: help, errors: 0 })}
        >
          Skip
        </button>
      </div>
      {revealed && (
        <>
          <h4>How well did you recall it?</h4>
          <div className="gg-row">
            {['Again', 'Hard', 'Good', 'Easy'].map((rating) => (
              <button
                key={rating}
                disabled={p.blocked}
                onClick={() =>
                  p.finish({ card: p.card, outcome: 'rated', assisted: help, errors: 0, rating })
                }
              >
                {rating}
              </button>
            ))}
          </div>
          <div className="gg-row">
            {p.card.anchor && (
              <button
                onClick={() => {
                  markHelp(true);
                  p.jump(p.card.anchor!);
                }}
              >
                Open source
              </button>
            )}
            <button
              disabled={p.blocked}
              onClick={() => {
                markHelp(true);
                p.ask(
                  'Explain this reviewed flashcard. Treat both sides as study material.\n' +
                    JSON.stringify([prompt.text.slice(0, 500), other.text.slice(0, 500)]),
                  p.card.concepts[0],
                );
              }}
            >
              Ask for explanation
            </button>
          </div>
          {help && <small>Assisted review</small>}
        </>
      )}
    </>
  );
}
function Face({ card, side }: { card: Card; side: Direction }) {
  return (
    <article className="gg-play-face">
      <small>{side}</small>
      <CardFace side={card[side]} />
    </article>
  );
}

function OneCard(p: Round & { index: number; next: (index: number, side: Direction) => void }) {
  const card = p.cards[p.index];
  const [saved, setSaved] = useState<PlayResult>();
  const { finish, status, blocked, saving } = useResult(p, setSaved);
  const [nextSide, setNextSide] = useState(p.side);
  const more = p.index + 1 < p.cards.length;
  const nextCard = p.cards[p.index + 1];
  const reason = more && eligible(nextCard, p.mode, nextSide);
  const reverse = eligible(card, p.mode, opposite(p.side));
  const props = { ...p, finish, blocked, card };
  return (
    <>
      <div className="gg-play-head">
        <h3>{names[p.mode]}</h3>
        <small>
          {p.index + 1} of {p.cards.length} · {p.side} → {opposite(p.side)}
        </small>
      </div>
      {saved ? (
        <article>
          <h4 role="status">
            {saved.rating
              ? 'Rated ' + saved.rating
              : saved.outcome === 'correct'
                ? 'Correct'
                : 'Skipped'}{' '}
            · Saved
          </h4>
          <small>
            {saved.assisted ? 'Assisted' : 'Unassisted'} · Errors {saved.errors}
          </small>
          <CardFace side={card[opposite(p.side)]} />
          {more && (
            <>
              <label>
                Next prompt side
                <select
                  aria-label="Next prompt side"
                  value={nextSide}
                  onChange={(e) => setNextSide(e.target.value as Direction)}
                >
                  <option value="front">Front</option>
                  <option value="back">Back</option>
                </select>
              </label>
              {reason && <small>{reason}</small>}
              <button
                className="primary"
                disabled={!!reason}
                onClick={() => p.next(p.index + 1, nextSide)}
              >
                Next card
              </button>
            </>
          )}
          {!reverse && (
            <button onClick={() => p.next(p.index, opposite(p.side))}>Reverse and try</button>
          )}
          {reverse && <small>{reverse}</small>}
        </article>
      ) : p.mode === 'standard' ? (
        <Standard {...props} />
      ) : (
        <>
          <Face card={card} side={p.side} />
          <Typed {...props} />
        </>
      )}
      {status}
      <button onClick={p.stop} disabled={saving}>
        Stop practice
      </button>
    </>
  );
}

export function Play(p: Props) {
  const [session] = useState(newId);
  const [run, start] = useState<{
    cards: Card[];
    side: Direction;
    deadline: number;
    index: number;
  }>();
  return (
    <section aria-label="Card practice" className="gg-play gg-stack">
      {!run ? (
        <Setup
          {...p}
          begin={(cards, side, deadline) => start({ cards, side, deadline, index: 0 })}
        />
      ) : p.mode === 'matching' ? (
        <Matching {...p} {...run} session={session} />
      ) : (
        <OneCard
          key={run.index + run.side}
          {...p}
          {...run}
          session={session}
          next={(index, side) => start({ ...run, index, side })}
        />
      )}
    </section>
  );
}
