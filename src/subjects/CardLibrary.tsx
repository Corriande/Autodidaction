import { useState } from 'react';
import { newId } from '../domain';
import { type SubjectProps, type Card, type Side, allowed } from './model';
import { CardFace } from './CardFace';
import {
  type Direction,
  type Mode,
  eligible,
  saveCard,
  selectCards,
  pictureReferences,
} from './cards';

export type PlaySetup = { cards: Card[]; mode: Mode; side: Direction };
const empty = (): Side => ({ text: '', alternatives: [] });
const split = (s: string) => [
  ...new Set(
    s
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean),
  ),
];
async function readFile(f: File) {
  if (f.size > 512000 || !['image/png', 'image/webp'].includes(f.type)) throw Error();
  const data = new Uint8Array(await f.arrayBuffer());
  const magic = Array.from(data.slice(0, 8)).join();
  if (
    f.type === 'image/png'
      ? magic !== '137,80,78,71,13,10,26,10'
      : String.fromCharCode(...data.slice(8, 12)) !== 'WEBP'
  )
    throw Error();
  const bmp = await createImageBitmap(f);
  bmp.close();
  return await new Promise<string>((ok, fail) => {
    const r = new FileReader();
    r.onload = () => ok(r.result as string);
    r.onerror = fail;
    r.readAsDataURL(f);
  });
}
function FaceEditor({ name, face, set }: { name: string; face: Side; set: (s: Side) => void }) {
  const [pending, wait] = useState(false),
    [message, warn] = useState('');
  return (
    <fieldset disabled={pending} className="gg-stack">
      <label>
        {name}
        <textarea
          required
          value={face.text}
          maxLength={8000}
          onChange={(e) => set({ ...face, text: e.target.value })}
        />
      </label>
      <details>
        <summary>{name} alternatives and picture</summary>
        <label>
          Accepted answers, one per line
          <textarea
            defaultValue={face.alternatives.join('\n')}
            onChange={(e) =>
              set({
                ...face,
                alternatives: [
                  ...new Set(
                    e.target.value
                      .split('\n')
                      .map((t) => t.trim())
                      .filter(Boolean),
                  ),
                ],
              })
            }
          />
        </label>
        <label>
          <input
            type="checkbox"
            checked={!!face.open}
            onChange={(e) => set({ ...face, open: e.target.checked })}
          />{' '}
          Open-ended answer
        </label>
        <label className="gg-file">
          Add PNG or WebP · 500 KB
          <input
            aria-label={name + ' picture'}
            type="file"
            accept="image/png,image/webp"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              wait(true);
              warn('');
              void readFile(file)
                .then((image) => set({ ...face, image }))
                .catch(() => warn('Choose a readable PNG or WebP up to 500 KB.'))
                .finally(() => wait(false));
            }}
          />
        </label>
        {message && <small role="alert">{message}</small>}
        {face.image && (
          <button type="button" onClick={() => set({ ...face, image: undefined })}>
            Remove picture
          </button>
        )}
      </details>
      {(face.text || face.image) && <CardFace side={face} />}
    </fieldset>
  );
}
function Editor({ p, card, close }: { p: SubjectProps; card?: Card; close: () => void }) {
  const [front, f] = useState(card?.front ?? empty()),
    [back, b] = useState(card?.back ?? empty());
  const [targets, pick] = useState(card?.concepts ?? []),
    [deck, setDeck] = useState(card?.decks.join(', ') ?? '');
  const [link, setLink] = useState(!!card?.anchor);
  const id = card?.id;
  const target = card?.anchor ?? p.anchor;
  return (
    <form
      className="gg-stack"
      onSubmit={(e) => {
        e.preventDefault();
        const input: Card = {
          id: id ?? newId(),
          revision: card?.revision ?? 1,
          front,
          back,
          concepts: targets,
          forms:
            card?.forms.filter((k) =>
              p.subject.lexicon.some(
                (e) => targets.includes(e.concept) && e.forms.some((x) => x.id === k),
              ),
            ) ?? [],
          decks: split(deck),
          anchor: link ? target : undefined,
          origin: card?.origin,
          notes: card?.notes,
        };
        void p
          .commit((s) => saveCard(s, input))
          .then(() => {
            close();
            p.notify(id ? 'Saved a new card revision.' : 'Card added.');
          })
          .catch(() => {});
      }}
    >
      <h4>{id ? 'Edit revision ' + card!.revision : 'Create a card'}</h4>
      <FaceEditor name="Front" face={front} set={f} />
      <FaceEditor name="Back" face={back} set={b} />
      {card &&
        [...new Set([card.front.image, card.back.image])].map((picture, i) => {
          if (!picture) return null;
          const impact = pictureReferences(p.subject, picture);
          const side = card.front.image === picture ? 'Front' : 'Back';
          const warning = `${side} picture appears on ${impact.cards} cards and ${impact.attempts} past attempts. Removing it above affects only this card on save.`;
          return (
            <div key={i}>
              <p>{warning}</p>
              <button
                type="button"
                onClick={() => {
                  if (
                    !confirm(
                      warning +
                        ' Permanently erase all these copies in this subject and discard unsaved edits? Other subjects, textbook highlights and earlier backups are separate.',
                    )
                  )
                    return;
                  void p
                    .commit((s) => pictureReferences(s, picture, true))
                    .then(() => {
                      close();
                      p.notify('Picture erased. The cards and attempt records remain.');
                    })
                    .catch(() => {});
                }}
              >
                Erase {side.toLowerCase()} picture across this subject
              </button>
            </div>
          );
        })}
      <label>
        Decks, comma-separated
        <input value={deck} onChange={(e) => setDeck(e.target.value)} placeholder="Optional" />
      </label>
      {!!p.subject.concepts.length && (
        <label>
          Topics
          <select
            multiple
            value={targets}
            onChange={(e) => pick(Array.from(e.target.selectedOptions, (o) => o.value))}
          >
            {p.subject.concepts
              .filter((c) => !c.mergedInto || targets.includes(c.id))
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
          </select>
        </label>
      )}
      {target && (
        <label>
          <input type="checkbox" checked={link} onChange={(e) => setLink(e.target.checked)} /> Link{' '}
          {id && card?.anchor ? 'original' : 'current'} passage
        </label>
      )}
      <button className="primary" disabled={!front.text.trim() || !back.text.trim()}>
        {id ? 'Save revision' : 'Save card'}
      </button>
      {id && (
        <button type="button" onClick={close}>
          Cancel edit
        </button>
      )}
    </form>
  );
}
export function Cards(
  p: SubjectProps & { play: (setup: PlaySetup) => void; generate: () => void },
) {
  const { subject: s } = p;
  const [card, edit] = useState<Card>(),
    [serial, reset] = useState(0);
  const [mode, setMode] = useState<Mode>('standard'),
    [side, direction] = useState<Direction>('front');
  const [deck, choose] = useState(''),
    [topic, topicFilter] = useState(''),
    [source, sourceFilter] = useState('');
  const [vocabulary, vocab] = useState(false),
    [due, onlyDue] = useState(false);
  const cards = selectCards(s, { deck, topic, source, vocabulary, due });
  const eligibleCards = cards.filter((c) => !eligible(c, mode, side));
  const [limit, more] = useState(20);
  return (
    <div className="gg-stack">
      <h3>Flashcards</h3>
      <button onClick={p.generate}>Generate from study material</button>
      <details open={!s.cards.length || !!card}>
        <summary>{card ? 'Edit card' : 'Write a card'}</summary>
        <Editor
          key={card?.id ?? serial}
          p={p}
          card={card}
          close={() => {
            edit(undefined);
            reset(serial + 1);
          }}
        />
      </details>
      {!!s.cards.length && (
        <>
          <label>
            Deck
            <select aria-label="Deck" value={deck} onChange={(e) => choose(e.target.value)}>
              <option value="">Every deck</option>
              {[...new Set(selectCards(s, {}).flatMap((c) => c.decks))].map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </label>
          <details>
            <summary>Filter cards</summary>
            <label>
              Topic
              <select value={topic} onChange={(e) => topicFilter(e.target.value)}>
                <option value="">Any topic</option>
                {s.concepts
                  .filter((c) => !c.mergedInto)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Source
              <select value={source} onChange={(e) => sourceFilter(e.target.value)}>
                <option value="">Any source</option>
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
              <input
                type="checkbox"
                checked={vocabulary}
                onChange={(e) => vocab(e.target.checked)}
              />{' '}
              Vocabulary only
            </label>
            <label>
              <input type="checkbox" checked={due} onChange={(e) => onlyDue(e.target.checked)} />{' '}
              Due only
            </label>
          </details>
          <label>
            Practice mode
            <select
              aria-label="Practice mode"
              value={mode}
              onChange={(e) => {
                setMode(e.target.value as Mode);
                direction(e.target.value === 'typed' ? 'back' : 'front');
              }}
            >
              <option value="standard">Standard review</option>
              <option value="matching">Four-pair matching</option>
              <option value="typed">Typed recall</option>
            </select>
          </label>
          <label>
            Prompt side
            <select
              aria-label="Prompt side"
              value={side}
              onChange={(e) => direction(e.target.value as Direction)}
            >
              <option value="front">{mode === 'matching' ? 'Front on left' : 'Show front'}</option>
              <option value="back">{mode === 'matching' ? 'Back on left' : 'Show back'}</option>
            </select>
          </label>
          <small>
            {eligibleCards.length} eligible of {cards.length} selected. Practice records submitted
            outcomes, direction, errors, ratings and help. Scheduling is optional.
          </small>
          {mode === 'matching' && eligibleCards.length < 4 && (
            <p>Use standard review or choose four distinct pairs.</p>
          )}
          <button
            className="primary"
            disabled={!eligibleCards.length || (mode === 'matching' && eligibleCards.length < 4)}
            onClick={() => p.play({ mode, side, cards: eligibleCards })}
          >
            Open practice
          </button>
          {cards.slice(0, limit).map((c) => (
            <article key={c.id}>
              <CardFace side={c.front} />
              <small>
                Revision {c.revision} · {c.decks.join(' · ') || 'No deck'}{' '}
                {eligible(c, mode, side) ?? ''}
              </small>
              <details>
                <summary>Back and references</summary>
                <CardFace side={c.back} />
                {c.origin && <p>{c.origin}</p>}
                {c.concepts.map((id) => (
                  <small key={id}>{s.concepts.find((k) => k.id === id)?.label} </small>
                ))}
                {c.anchor &&
                  (allowed(s, c.anchor) ? (
                    <>
                      <p>{c.anchor.quote}</p>
                      <button onClick={() => p.jump(c.anchor!)}>Open passage</button>
                    </>
                  ) : (
                    <p>Original source unavailable.</p>
                  ))}
              </details>
              <button
                onClick={(e) => {
                  edit(c);
                  e.currentTarget.closest('.gg-library')?.scrollTo(0, 0);
                }}
              >
                Edit card
              </button>
            </article>
          ))}
          {cards.length > limit && (
            <button onClick={() => more(limit + 20)}>Show more cards</button>
          )}
        </>
      )}
    </div>
  );
}
