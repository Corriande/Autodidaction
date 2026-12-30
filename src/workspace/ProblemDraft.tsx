import { useState, useEffect, useRef } from 'react';
import { z } from 'zod';
import { type Subject } from '../subjects/model';
import { listSubjects, saveSubject } from '../subjects/store';
import { saveCard } from '../subjects/cards';
import { runPrompt } from './prompts';
import { traceEvent } from './meter';
const field = z.string().trim().min(1).max(2000);
const pair = z
  .strictObject({ question: field, answer: field })
  .refine(
    (q) =>
      q.answer !== q.question &&
      !(q.answer.length >= 4 && q.question.toLowerCase().includes(q.answer.toLowerCase())),
  );
type Pair = z.output<typeof pair>;
export async function draftProblem(
  text: string,
  subject: string,
  signal: AbortSignal,
  activity?: string,
) {
  return runPrompt({
    ids: ['P15'],
    subject,
    activity,
    signal,
    task: 'Draft one NEW exercise on the topic of this learner question. Never solve their problem. Return {"question":"one analogous question","answer":"separate model answer"}.',
    data: { topic: text.slice(0, 2000) },
    validate: (raw) => pair.parse(raw),
    offline: () => {
      if (/basis|independent|independence|proof/i.test(text))
        return {
          question: 'Do (1, 2) and (2, 4) form a basis of the plane? Justify your answer.',
          answer: 'No. The second vector is twice the first, so the pair is linearly dependent.',
        };
      if (/tuve|tener|tengo/i.test(text))
        return {
          question: 'Complete the sentence with tener. Ayer yo ___ tiempo.',
          answer: 'tuve',
        };
      return {
        question: 'Give an example and a counterexample for this question. ' + text.slice(0, 300),
        answer:
          'State the defining condition. Explain why one example satisfies it and why the other does not.',
      };
    },
  });
}
export async function acceptProblem(subject: Subject, id: string, draft: Pair) {
  const current = (await listSubjects()).find((s) => s.id === subject.id);
  if (current?.receipts.includes(id)) return;
  if (!current || current.rev !== subject.rev)
    throw Error('The subject changed. Reopen the draft.');
  const { question, answer } = pair.parse(draft);
  saveCard(current, {
    id,
    revision: 1,
    decks: ['Conversation practice'],
    concepts: [],
    forms: [],
    origin: 'Approved exercise from a learner question',
    front: { text: question, alternatives: [] },
    back: { text: answer, open: true, alternatives: [] },
  });
  current.receipts.push(id);
  await saveSubject(current, current.rev);
  traceEvent({ surface: 'chat', activity: id, action: 'write', ids: ['P15'] });
}
export function ProblemDraft({ subject, text }: { subject: Subject; text: string }) {
  return (
    <ProblemEditor
      key={subject.id + ':' + subject.rev + ':' + text}
      subject={subject}
      text={text}
    />
  );
}
function ProblemEditor({ subject, text }: { subject: Subject; text: string }) {
  const [draft, edit] = useState<Pair>(),
    [message, report] = useState(''),
    [revealed, reveal] = useState(false),
    [busy, setBusy] = useState(false),
    [saving, setSaving] = useState(false);
  const operation = useRef('');
  const control = useRef<AbortController | null>(null);
  useEffect(() => () => control.current?.abort(), []);
  async function open() {
    const active = (control.current = new AbortController());
    setBusy(true);
    report('');
    try {
      operation.current = crypto.randomUUID();
      reveal(false);
      edit(await draftProblem(text, subject.id, active.signal, operation.current));
      traceEvent({
        surface: 'chat',
        activity: operation.current,
        action: 'proposal',
        ids: ['P15'],
      });
    } catch {
      report(
        active.signal.aborted
          ? 'Draft cancelled.'
          : 'Could not draft this exercise. Try again or write a card manually.',
      );
    } finally {
      setBusy(false);
    }
  }
  async function approve() {
    if (!draft) return;
    setSaving(true);
    try {
      traceEvent({
        surface: 'chat',
        action: 'approval',
        activity: operation.current,
        ids: ['P15'],
      });
      await acceptProblem(subject, operation.current, draft);
      if (typeof window !== 'undefined') window.dispatchEvent(new Event('wi:library'));
      edit(undefined);
      report('Saved in Cards under Conversation practice.');
    } catch {
      report('Could not save this exercise. Check the subject and retry.');
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="gg-stack">
      {!draft &&
        (busy ? (
          <button onClick={() => control.current?.abort()}>Cancel draft</button>
        ) : (
          <button
            title="Send this question to the selected tutor to propose a new exercise"
            onClick={open}
          >
            Draft a practice problem
          </button>
        ))}
      {draft && (
        <fieldset disabled={saving}>
          <label>
            Practice question
            <textarea
              maxLength={2000}
              value={draft.question}
              onChange={(e) => edit({ ...draft, question: e.target.value })}
            />
          </label>
          <details onToggle={(e) => reveal(e.currentTarget.open)}>
            <summary>Review suggested answer</summary>
            {revealed && (
              <label>
                Answer
                <textarea
                  maxLength={2000}
                  value={draft.answer}
                  onChange={(e) => edit({ ...draft, answer: e.target.value })}
                />
              </label>
            )}
          </details>
          <button disabled={!pair.safeParse(draft).success} onClick={approve}>
            Save as practice card
          </button>
          <button onClick={() => edit(undefined)}>Discard draft</button>
        </fieldset>
      )}
      {message && <small role="status">{message}</small>}
    </div>
  );
}
