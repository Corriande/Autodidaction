import { newId } from '../domain';
import { appClock } from '../learning/clock';
import { sourceExercises } from '../learning/practice';
import { scheduleReview } from '../learning/scheduler';
import { cardSkill, eligible, visibleCard, type PlayResult } from './cards';
import { nameConcept, planReview } from './concepts';
import { problemSkill, problemOutcomes, validOutcome } from './mixedSchema';
import {
  allowed,
  canonical,
  CardSchema,
  type Attempt,
  type Subject,
  type SubjectProps,
} from './model';
import { hideSolutions } from './subjectRequest';

export function recordResult(s: Subject, r: PlayResult): void {
  const { id, mode, side, session, errors, rating, elapsedMs, at, outcome, assisted } = r;
  const card = CardSchema.parse(r.card);
  const cardResult = { session, card, mode, side, errors, rating, elapsedMs };
  const prior = s.attempts.find((a) => a.id === id);
  // Resolve a lost acknowledgement against the original snapshot even if the
  // learner has since edited the live card. A different body is not a retry.
  if (prior) {
    if (
      prior.outcome !== outcome ||
      prior.assisted !== assisted ||
      prior.at !== at ||
      JSON.stringify(prior.cardResult) !== JSON.stringify(cardResult)
    )
      throw Error('This submission ID already has a different result.');
    return;
  }
  const current = s.cards.find((c) => c.id === card.id);
  if (
    !current ||
    JSON.stringify(CardSchema.parse(current)) !== JSON.stringify(card) ||
    !visibleCard(s, current)
  )
    throw Error('This card is unavailable or has changed. Restart the activity.');
  const reason = eligible(card, mode, side);
  if (reason) throw Error(reason);
  if (!validOutcome(cardResult, outcome)) throw Error('Invalid result for this activity.');
  const answer =
    outcome === 'skipped'
      ? 'Skipped'
      : mode === 'standard'
        ? 'Self-rating · ' + rating
        : mode === 'matching'
          ? 'Matched among visible choices'
          : 'Typed with immediate feedback';
  s.attempts.push({
    id,
    at,
    answer,
    assisted,
    outcome,
    concept: card.concepts[0],
    skill: cardSkill(card, mode, side),
    anchor: allowed(s, card.anchor) ? card.anchor : undefined,
    cardResult,
  });
}

export function canInspect(s: Subject, a: Attempt) {
  return allowed(s, a.anchor) && (!a.cardResult || visibleCard(s, a.cardResult.card));
}

function reason(a: Attempt) {
  const result = a.cardResult;
  if (!result) {
    const repeat = a.outcome === problemOutcomes[0] || a.assisted;
    return {
      priority: repeat ? 0.9 : 0.5,
      why:
        'Textbook application · ' +
        a.outcome +
        (a.assisted ? ' with help' : '') +
        '. Revisit the reasoning separately from matching a definition.',
    };
  }
  const { mode, rating, errors, side } = result;
  const direction = side === 'front' ? 'Front → back' : 'Back → front';
  const feedback =
    (a.assisted ? 'assisted' : 'unassisted') +
    ' · ' +
    errors +
    (errors === 1 ? ' error' : ' errors');
  if (mode === 'standard') {
    const priority =
      rating === 'Again' ? 0.9 : rating === 'Hard' ? 0.7 : rating === 'Good' ? 0.5 : 0.3;
    return {
      priority: a.assisted ? Math.max(priority, 0.7) : priority,
      why:
        'Self-assessment · ' +
        direction +
        ' · ' +
        rating +
        ' · ' +
        feedback +
        '. This is your rating.',
    };
  }
  if (mode === 'matching')
    return {
      priority: errors || a.assisted ? 0.7 : 0.3,
      why:
        'Recognition · ' +
        direction +
        ' · ' +
        feedback +
        '. You matched visible choices. Production and proof remain separate.',
    };
  return {
    priority: a.assisted || errors ? 0.9 : 0.5,
    why:
      'Typed production · ' +
      direction +
      ' · ' +
      feedback +
      '. ' +
      (a.assisted || errors
        ? 'Try again without help or corrections.'
        : 'Repeat with immediate feedback.'),
  };
}

// Card skills include card and direction. Without a linked concept, textbook
// problems need their source location and number to identify the review.
function reviewKey(a: Attempt) {
  if (a.concept || !a.problemResult) return a.skill + '|' + (a.concept ?? '');
  return [
    a.skill,
    a.anchor?.source,
    a.anchor?.version,
    a.anchor?.page,
    a.problemResult.number,
  ].join('|');
}

export function recommendations(s: Subject, at = appClock.now()) {
  const seen = new Set<string>();
  const plans = new Map(s.reviews.map((r) => [r.skill + '|' + r.concept, r]));
  const scheduled = new Map(s.reviews.filter((r) => r.attempt).map((r) => [r.attempt, r]));
  for (const a of s.attempts) {
    if (a.concept) continue;
    const plan = scheduled.get(a.id);
    if (plan?.skill === a.skill) plans.set(reviewKey(a), plan);
  }
  const cards = new Map(s.cards.map((c) => [c.id, c.revision]));
  const choices = [];
  for (let i = s.attempts.length - 1; i >= 0; i--) {
    const a = s.attempts[i],
      c = a.cardResult?.card;
    if ((!c && !a.problemResult) || a.outcome === 'skipped' || !canInspect(s, a)) continue;
    if (c && cards.get(c.id) !== c.revision) continue;
    const key = reviewKey(a);
    if (seen.has(key)) continue;
    seen.add(key);
    const existing = plans.get(key);
    if (existing?.attempt === a.id) continue;
    const { priority, why } = reason(a);
    const label = a.concept ? s.concepts.find((t) => t.id === a.concept)?.label : undefined;
    const fallback = existing?.concept && s.concepts.find((t) => t.id === existing.concept)?.label;
    const target =
      label ??
      fallback ??
      (c
        ? 'Card ' + c.id.slice(-8)
        : 'Textbook application · p. ' + a.anchor?.page + ' · #' + a.problemResult?.number);
    choices.push({ a, existing, target, why, priority, at, due: scheduleReview(priority, at)! });
  }
  return choices.sort((a, b) => b.priority - a.priority);
}
export function practiceAdvice(s: Subject, selected?: string): string[] {
  return recommendations(s)
    .filter(({ a }) => !selected || (a.concept && canonical(s, a.concept) === selected))
    .slice(0, 3)
    .map(
      (p) =>
        p.target +
        ' · ' +
        p.why +
        ' Proposed for ' +
        p.due.slice(0, 10) +
        '. Approve in Evidence to schedule.',
    );
}
export function acceptReview(s: Subject, id: string, at: string) {
  const row = recommendations(s, at).find((p) => p.a.id === id);
  if (!row) {
    if (s.reviews.some((r) => r.attempt === id)) return;
    throw Error('Review this evidence again before scheduling.');
  }
  const { a, existing, why, priority, target } = row;
  const concept = a.concept ?? existing?.concept ?? nameConcept(s, target, []).id;
  planReview(s, { concept, skill: a.skill, reason: why, priority, at }, existing?.id);
  const review = existing ?? s.reviews.at(-1)!;
  review.attempt = id;
}

type Mixed = NonNullable<Subject['mixed']>;
type Context = Pick<SubjectProps, 'subject' | 'book' | 'passage' | 'anchor' | 'source'>;
// Pending verified textbook problems come first. For a new problem use the
// reader's numbered-question parser, never arbitrary clipboard text.
export function exercises(p: Context) {
  const { source, anchor, passage, book, subject } = p;
  if (
    !source ||
    source.kind !== 'pdf' ||
    !book ||
    source.version !== book.state.book.sha256 ||
    !anchor?.page ||
    source.id !== anchor.source ||
    !allowed(subject, anchor)
  )
    return [];
  const pending = (book.state.practice ?? []).filter((v) => !v.completedAt);
  const current =
    anchor.quote || anchor.region ? [] : sourceExercises(hideSolutions(passage, book), anchor.page);
  const entries = [
    ...pending,
    ...current.filter((r) => !pending.some((v) => v.page === r.page && v.number === r.number)),
  ];
  return entries
    .flatMap((r) => {
      const question = hideSolutions(r.question, book).trim();
      if (!question || question.includes('[answer withheld]')) return [];
      const number = String(r.number);
      const exercise = 'id' in r && typeof r.id === 'string' ? r.id : undefined;
      const place = { source: source.id, version: source.version, page: r.page };
      return [{ key: r.page + '/' + number, anchor: place, number, question, exercise }];
    })
    .filter((r, _, all) => all.filter((t) => t.key === r.key).length === 1);
}

export function startMixed(s: Subject, p: Context, key: string, cardId: string, concept?: string) {
  if (s.mixed) throw Error('Finish the current session first.');
  const exercise = exercises({ ...p, subject: s }).find((q) => q.key === key);
  const card = s.cards.find((c) => c.id === cardId);
  if (
    !exercise ||
    !card ||
    !visibleCard(s, card) ||
    (concept && !s.concepts.some((c) => c.id === concept))
  )
    throw Error('Reopen the problem and choose a current card.');
  const { anchor, number } = exercise;
  s.mixed = {
    session: newId(),
    anchor,
    number,
    exercise: exercise.exercise,
    card: card.id,
    revision: card.revision,
    concept,
    phase: 'prompt',
    draft: '',
    assisted: false,
  };
}
function resume(s: Subject, session: string) {
  const m = s.mixed;
  if (!m || m.session !== session || !allowed(s, m.anchor))
    throw Error('This session is unavailable.');
  return m;
}
export function mixedCard(s: Subject, m: Mixed) {
  return s.cards.find((c) => c.id === m.card && c.revision === m.revision && visibleCard(s, c));
}
export function advanceCard(s: Subject, session: string, rating?: string) {
  const m = resume(s, session);
  const card = mixedCard(s, m);
  if (!card) throw Error('The card has changed. Restart the session.');
  if (m.phase === 'prompt' && !rating) {
    m.phase = 'revealed';
    return;
  }
  if (m.phase !== 'revealed' || !rating) throw Error('Review the card before rating it.');
  recordResult(s, {
    session,
    id: newId(),
    card,
    mode: 'standard',
    side: 'front',
    assisted: false,
    errors: 0,
    outcome: 'rated',
    rating,
    at: appClock.now(),
  });
  m.phase = 'exercise';
}
export function saveDraft(s: Subject, session: string, text: string, hint: boolean) {
  const m = resume(s, session);
  if (m.phase !== 'exercise') throw Error('Complete card review first.');
  m.draft = text;
  m.assisted ||= hint;
}
export function submitProblem(
  s: Subject,
  session: string,
  text: string,
  outcome: string,
  help: boolean,
) {
  if (s.attempts.some((a) => a.problemResult?.session === session)) return;
  const m = resume(s, session);
  if (m.phase !== 'exercise' || !text.trim() || !problemOutcomes.some((v) => v === outcome))
    throw Error('Write an answer and choose your assessment.');
  const { anchor, number, exercise, concept } = m;
  s.attempts.push({
    id: newId(),
    at: appClock.now(),
    anchor,
    concept,
    skill: problemSkill,
    answer: text.trim(),
    outcome,
    assisted: m.assisted || help,
    problemResult: { session, number, exercise },
  });
  delete s.mixed;
}
