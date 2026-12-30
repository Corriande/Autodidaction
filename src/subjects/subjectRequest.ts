import { newId, nowISO, type TutorRequest, type BundleData } from '../domain';
import { tutorRuntime } from '../tutor/runtime';
import { sanitizeStudyText } from '../reading/mapping';
import {
  allowed,
  canonical,
  current,
  readable,
  type Anchor,
  type Subject,
  type SubjectProps,
  type Observation,
} from './model';

type StudyTarget = Pick<SubjectProps, 'subject' | 'anchor' | 'passage' | 'book'>;
type Context = NonNullable<TutorRequest['subjectContext']>;
export const subjectLimits = { observations: 6, personal: 4000, passage: 8000, question: 4000 };

function envelope(
  question: string,
  title: string,
  text: string,
  context: Context,
  page = 1,
): TutorRequest {
  // For a text selection the transport's required pageNumber is the one excerpt,
  // never a book reference. Only PDF targets supply a physical page number.
  return {
    purpose: 'subject',
    subjectContext: context,
    allowSuggestions: false,
    userMessage: question,
    pageContext: { pageNumber: page, text },
    sourceContext: { title, neighborhood: [], indexEntries: [] },
    recentChat: [],
    learnerContext: { notes: [], reviews: [], preferences: [] },
  };
}

// No prior chat, personal ranking, archive, model tools or write authority.
// The caller validates result shape and source spans against its own contract.
export async function requestStructured(
  instruction: string,
  passage: string,
  signal?: AbortSignal,
  mock?: () => unknown,
  subject?: string,
): Promise<unknown> {
  signal?.throwIfAborted();
  if (!instruction.trim() || instruction.length > 16000 || passage.length > 20000)
    throw Error('Narrow the task or select a shorter passage.');
  if (!tutorRuntime.getSession()) {
    if (!mock) throw Error('Choose a model in Models to analyze this passage.');
    const preview = await mock();
    signal?.throwIfAborted();
    return preview;
  }
  const request = envelope(
    instruction +
      '\nReturn the requested JSON encoded inside the message string. No other commentary or proposals.',
    'Untrusted source excerpt',
    passage,
    { target: 'analysis', observations: [], goals: [] },
  );
  const result = await tutorRuntime.respond(request, signal, subject);
  signal?.throwIfAborted();
  if (!result.proposals?.length && !result.mapping && !result.parts?.length) {
    try {
      return JSON.parse(result.message);
    } catch {
      /* report only the contract violation */
    }
  }
  throw Error('The model returned an invalid structured preview. Retry or change models.');
}

export function samePassage(a: Anchor, b?: Anchor) {
  if (!b || a.source !== b.source || a.version !== b.version) return false;
  if (a.page !== undefined) {
    if (a.page !== b.page) return false;
    const one = a.region,
      two = b.region;
    return (
      !one ||
      !two ||
      (one.x < two.x + two.width &&
        two.x < one.x + one.width &&
        one.y < two.y + two.height &&
        two.y < one.y + one.height)
    );
  }
  return (
    a.start !== undefined &&
    a.end !== undefined &&
    b.start !== undefined &&
    b.end !== undefined &&
    a.start < b.end &&
    b.start < a.end
  );
}
function linkedConcept(subject: Subject, anchor?: Anchor, explicit?: string) {
  if (explicit) {
    if (!subject.concepts.some((c) => c.id === explicit)) throw Error('Choose a current concept.');
    return canonical(subject, explicit);
  }
  // Similar spelling alone cannot grant a relationship. Multiple distinct links
  // require an explicit choice. Also accept directly anchored observations.
  const keys = new Set<string>();
  if (anchor) {
    for (const c of subject.concepts)
      if (c.anchors.some((a) => samePassage(a, anchor))) keys.add(canonical(subject, c.id));
    for (const n of subject.notes)
      if (n.anchor && samePassage(n.anchor, anchor) && readable(subject, n))
        for (const k of [n.concept, ...(n.links ?? [])]) if (k) keys.add(canonical(subject, k));
  }
  if (keys.size === 1) return [...keys][0];
}

export function hideSolutions(text: string, book?: BundleData) {
  const prepared = sanitizeStudyText(text);
  if (!book) return prepared;
  const exercises = [
    ...(book.state.practice ?? []),
    ...(book.state.reading?.active?.pages.flatMap((p) => p.map.exercises) ?? []),
  ];
  let result = prepared;
  for (const exercise of exercises) {
    const answer = exercise.solution?.text.trim();
    if (!answer) continue;
    if (answer.length >= 4) result = result.replaceAll(answer, '[answer withheld]');
    else
      result = result.replaceAll(answer, (value, offset: number) => {
        const neighbor = (result[offset - 1] ?? '') + (result[offset + answer.length] ?? '');
        return /[\p{L}\p{N}]/u.test(neighbor) ? value : '[answer withheld]';
      });
  }
  return result;
}

export function buildSubjectRequest(
  { subject, anchor, passage, book }: StudyTarget,
  question: string,
  selected?: string,
  includeMemory = true,
) {
  if (!question.trim() || question.length > subjectLimits.question)
    throw Error('Enter a question of up to 4,000 characters.');
  if (!allowed(subject, anchor)) throw Error('This source is no longer available.');
  const source = subject.sources.find((s) => s.id === anchor?.source);
  if (source?.kind === 'pdf' && book && book.state.book.sha256 !== source.version)
    throw Error('The active PDF changed.');
  const lookup = /^\s*(where|find|locate|show me where|count|translate)\b/i.test(question);
  const personal = includeMemory && !lookup;
  const concept = personal ? linkedConcept(subject, anchor, selected) : undefined;
  const label = subject.concepts.find((c) => c.id === concept)?.label;
  const context: Context = {
    target: source?.kind === 'pdf' ? 'pdf' : source ? 'passage' : 'subject',
    concept: label,
    goals: [],
    observations: [],
  };
  const basis: Observation[] = [];

  const linked = new Set(
    subject.concepts
      .filter(
        (c) =>
          concept && (c.id === concept || (c.mergedInto && canonical(subject, c.id) === concept)),
      )
      .map((c) => c.id),
  );
  if (personal) {
    if (anchor && source?.kind === 'text') {
      const corrections: string[] = [];
      for (const o of subject.occurrences) {
        const a = o.corrections.at(-1);
        if (!a || !samePassage(o.anchor, anchor) || !allowed(subject, o.anchor)) continue;
        const summary = [a.surface, a.lemma, a.reading, a.sense, ...a.grammar]
          .filter(Boolean)
          .join(' · ');
        if (
          summary.length > 1000 ||
          JSON.stringify({ ...context, usageCorrections: [...corrections, summary] }).length > 1800
        )
          continue;
        corrections.push(summary);
        if (corrections.length === 4) break;
      }
      if (corrections.length) context.usageCorrections = corrections;
    }
    const proving = /\b(proofs?|prove|coefficients?)\b/i.test(question);
    const rank = (n: Observation) =>
      (proving && /\b(proofs?|prove|coefficients?)\b/i.test(current(n)) ? 4 : 0) +
      (n.corrections.length ? 2 : 0) +
      (n.kind === 'learner' ? 1 : 0);
    const candidates = subject.notes
      .filter(
        (n) =>
          (n.concept
            ? linked.has(n.concept) || n.links?.some((k) => linked.has(k))
            : !!n.anchor && samePassage(n.anchor, anchor)) && readable(subject, n),
      )
      .reverse()
      .sort((a, b) => rank(b) - rank(a));
    const events = new Set<string>();
    for (const n of candidates) {
      if (basis.length === subjectLimits.observations) break;
      if (n.attempt && events.has(n.attempt)) continue;
      const text = current(n);
      if (hideSolutions(text, book).replace(/\s+/g, ' ') !== text.trim().replace(/\s+/g, ' '))
        continue;
      const at = n.anchor;
      const location = at
        ? (subject.sources.find((s) => s.id === at.source)?.title ?? 'Source') +
          (at.page ? ' · PDF p. ' + at.page : ' · text ' + at.start + '–' + at.end)
        : 'Subject';
      context.observations.push({
        kind: n.kind,
        corrected: !!n.corrections.length,
        text,
        location,
      });
      if (JSON.stringify(context).length > subjectLimits.personal) {
        context.observations.pop();
        continue;
      }
      basis.push(n);
      if (n.attempt) events.add(n.attempt);
    }
    for (const goal of subject.goals) {
      if (goal.archived || !goal.concepts.some((c) => linked.has(c))) continue;
      context.goals.push(goal.title);
      if (JSON.stringify(context).length > subjectLimits.personal) context.goals.pop();
      if (context.goals.length === 2) break;
    }
  }
  const excerpt = source
    ? hideSolutions(anchor?.quote ?? passage, book).slice(0, subjectLimits.passage)
    : '';
  const request = envelope(
    question.trim(),
    source?.title ?? 'Subject discussion',
    excerpt,
    context,
    anchor?.page,
  );
  return {
    request,
    concept,
    basis: structuredClone(basis),
    rev: subject.rev,
    subjectId: subject.id,
    anchor: structuredClone(anchor),
    operation: newId(),
  };
}

export type Projection = ReturnType<typeof buildSubjectRequest>;

export function approveInterpretation(s: Subject, p: Projection, draft: string) {
  if (s.id !== p.subjectId) throw Error('The subject changed.');
  if (s.receipts.includes(p.operation)) return;
  if (s.rev !== p.rev || !allowed(s, p.anchor))
    throw Error('This draft is out of date. Ask again before saving.');
  if (!draft.trim() || draft.length > 8000) throw Error('Enter a shorter observation.');

  const basis = p.basis.map((n) => {
    const source = s.notes.find((r) => r.id === n.id);
    if (!source || !readable(s, source) || current(source) !== current(n))
      throw Error('An observation changed. Ask again before saving.');
    return { note: n.id, revision: n.corrections.length };
  });
  s.notes.push({
    id: newId(),
    createdAt: nowISO(),
    text: draft.trim(),
    enabled: true,
    kind: 'interpretation',
    corrections: [],
    anchor: p.anchor,
    concept: p.concept,
    origin: p.request.userMessage,
    basis,
  });
  s.receipts.push(p.operation);
}
