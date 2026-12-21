import type { Environment } from '../app/Environment';
import { newId, type BundleState } from '../domain';
import { appClock } from './clock';
import { ExerciseSourceSchema, type Exercise } from './practiceSchema';

type Candidate = Pick<Exercise, 'page' | 'endPage' | 'question' | 'solution'> & {
  number: number | string;
};
const normalize = (s: string) => s.trim().replace(/\s+/g, ' ');
const sameNumber = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** Intentionally narrow. A page heading, index entry or unnumbered example is not a question. */
export function sourceExercises(text: string, page: number): Candidate[] {
  const labels = [
    ...text.matchAll(
      /^[ \t]*(exercise|problem|question|solution|answer)\s+(?:(?:to|for)\s+(?:exercise|question|problem)\s+)?(\d{1,6}(?:\.\d{1,6}){0,3}[a-z]?)\b[.:)]?\s*/gim,
    ),
  ];
  return labels.flatMap((label, i) => {
    if (/solution|answer/i.test(label[1])) return [];
    const question = text
      .slice(label.index + label[0].length, labels[i + 1]?.index)
      .split(/(?:^|\s)(?:answer|solution|hint)\s*[:.]/i)[0]
      .trim();
    if (!question || question.length > 12000) return [];
    return [{ page, number: label[2], question }];
  });
}

function sourceSolution(text: string, number: string) {
  const labels = [
    ...text.matchAll(
      /^[ \t]*(?:solution|answer)(?: (?:to|for) (?:exercise|question|problem))?\s+(\d{1,6}(?:\.\d{1,6}){0,3}[a-z]?)\b[.:)]?\s*([^\n]+)/gim,
    ),
  ];
  const matching = labels.filter((label) => sameNumber(label[1], number));
  return matching.length === 1 ? matching[0][2].trim() : undefined;
}

async function change(
  env: Environment,
  id: string,
  mutate: (item: Exercise, state: BundleState) => void,
) {
  const reader = env.getSnapshot().reader;
  if (!reader) throw new Error('Open the original textbook first.');
  const result = await env.update((state) => {
    const target = state.practice?.find((item) => item.id === id);
    if (!target || target.bookId !== reader.book.id || env.getSnapshot().reader !== reader)
      throw new Error('The exercise or textbook changed. Select it again.');
    mutate(target, state);
  });
  return structuredClone(result.state.practice!.find((item) => item.id === id)!);
}

/** Called only after a learner requests the identified source problem. */
export async function registerExercise(env: Environment, candidate: Candidate): Promise<Exercise> {
  const reader = env.getSnapshot().reader;
  if (!reader) throw new Error('Open the original textbook first.');
  const source = ExerciseSourceSchema.parse({ ...candidate, number: String(candidate.number) });
  const last = source.endPage ?? source.page;
  if (last < source.page || last - source.page > 3) throw new Error('Invalid exercise page range.');
  const pages: string[] = [];
  for (let page = source.page; page <= last; page++) pages.push(await reader.getText(page));
  if (!normalize(pages.join(' ')).includes(normalize(source.question)))
    throw new Error('The question could not be verified on the cited textbook pages.');
  if (
    source.solution &&
    !normalize(await reader.getText(source.solution.page)).includes(normalize(source.solution.text))
  )
    throw new Error('The solution text could not be located on the cited page.');
  const result = await env.update((state) => {
    if (env.getSnapshot().reader !== reader || state.book.id !== reader.book.id)
      throw new Error('The textbook changed.');
    const records = (state.practice ??= []);
    const existing = records.find(
      (r) => r.page === source.page && sameNumber(r.number, source.number),
    );
    if (existing) {
      if (normalize(existing.question) !== normalize(source.question))
        throw new Error('This exercise number has conflicting source text.');
      return;
    }
    records.push({
      ...source,
      version: 1,
      id: newId(),
      bookId: state.book.id,
      createdAt: appClock.now(),
      attempts: [],
    });
  });
  return structuredClone(
    result.state.practice!.find(
      (r) => r.page === source.page && sameNumber(r.number, source.number),
    )!,
  );
}

export function submitAttempt(env: Environment, id: string, answer: string, messageId?: string) {
  return change(env, id, (item, state) => recordAttempt(state, item, answer, messageId));
}

// The interactive chat transaction commits its user message and practice event together.
export function recordAttempt(
  state: BundleState,
  item: Exercise,
  answer: string,
  messageId?: string,
) {
  const prior =
    messageId && state.practice?.flatMap((r) => r.attempts).find((a) => a.messageId === messageId);
  if (prior) {
    if (!item.attempts.includes(prior) || prior.answer !== answer.trim())
      throw new Error('This submission has already been recorded.');
    return;
  }
  item.attempts.push({
    id: newId(),
    answer: answer.trim(),
    at: appClock.now(),
    ...(messageId ? { messageId } : {}),
  });
}

export function rateAttempt(env: Environment, id: string, attemptId: string, difficulty: number) {
  return change(env, id, (item) => {
    const attempt = item.attempts.find((a) => a.id === attemptId);
    if (!attempt) throw new Error('The selected attempt no longer exists.');
    attempt.difficulty = difficulty;
  });
}

export function completeExercise(env: Environment, id: string) {
  return change(env, id, (item) => {
    item.completedAt ??= appClock.now();
  });
}

const prompt = (item: Exercise) =>
  'Exercise ' +
  item.number +
  ' · PDF page ' +
  item.page +
  '\n' +
  item.question +
  '\n\nTry it in your own words. Reply “My answer to exercise ' +
  item.number +
  ': …” or ask for a hint.';

/** Interprets only a fresh user turn submitted by the composer. Never feed model or source text here. */
export async function handlePractice(
  text: string,
  env: Environment,
  messageId?: string,
): Promise<string | undefined> {
  const { data, reader } = env.getSnapshot();
  if (!data || !reader) return;
  const input = text.trim();
  const save =
    /^(?:save|register) (?:the )?(?:exercise|problem) (\d+(?:\.\d+)*[a-z]?)(?: (?:on|from) (?:pdf )?page (\d+))?[.!]?$/i.exec(
      input,
    );
  if (save) {
    const page = Number(save[2] ?? data.state.reader.pageNumber);
    const candidates = sourceExercises(await reader.getText(page), page).filter((q) =>
      sameNumber(String(q.number), save[1]),
    );
    if (candidates.length !== 1)
      return (
        'I could not identify one matching exercise on PDF page ' +
        page +
        '. Check the number and page.'
      );
    if (env.getSnapshot().reader !== reader) throw new Error('The textbook changed.');
    const item = await registerExercise(env, candidates[0]);
    return 'Saved for practice. ' + prompt(item);
  }
  const attempt =
    /^(?:my answer to|submit answer for) exercise (\d+(?:\.\d+)*[a-z]?)\s*:\s*([\s\S]+)$/i.exec(
      input,
    );
  const show = /^(?:show|practice|retrieve) (?:saved )?exercise (\d+(?:\.\d+)*[a-z]?)[.!]?$/i.exec(
    input,
  );
  const rate = /^rate exercise (\d+(?:\.\d+)*[a-z]?) (?:as )?(\d+)\/5[.!]?$/i.exec(input);
  const rating = /^record my difficulty as (\d+)\/5 for this attempt[.!]?$/i.exec(input);
  const complete = /^mark exercise (\d+(?:\.\d+)*[a-z]?) complete[.!]?$/i.exec(input);
  const link =
    /^link (?:the )?solution for exercise (\d+(?:\.\d+)*[a-z]?) (?:on|from) (?:pdf )?page (\d+)[.!]?$/i.exec(
      input,
    );
  const reveal =
    /^show (?:the )?(?:solution|answer) for exercise (\d+(?:\.\d+)*[a-z]?)[.!]?$/i.exec(input);
  const command = attempt ?? show ?? rate ?? complete ?? link ?? reveal;
  if (!command && !rating) return;
  const exercises = (data.state.practice ?? []).filter((item) =>
    command ? sameNumber(item.number, command[1]) : item.attempts.length,
  );
  const local = exercises.filter((item) => item.page === data.state.reader.pageNumber);
  const matches = exercises.length > 1 && !rating ? local : exercises;
  if (matches.length !== 1)
    return 'Choose one saved exercise. Open its source page and include the exercise number.';
  const item = matches[0];
  if (show) return prompt(item);
  if (attempt) {
    await submitAttempt(env, item.id, attempt[2], messageId);
    return (
      'Attempt recorded for exercise ' +
      item.number +
      '. To report difficulty, say “Rate exercise ' +
      item.number +
      ' 2/5” with your rating.'
    );
  }
  if (rate || rating) {
    const last = item.attempts.at(-1);
    if (!last) return 'Submit your answer first so the rating can be linked to its attempt.';
    const value = Number(rate?.[2] ?? rating?.[1]);
    if (value < 1 || value > 5) return 'Choose a difficulty from 1/5 to 5/5.';
    await rateAttempt(env, item.id, last.id, value);
    return (
      'Recorded difficulty ' + value + '/5 for your latest attempt at exercise ' + item.number + '.'
    );
  }
  if (complete) {
    await completeExercise(env, item.id);
    return 'Marked exercise ' + item.number + ' complete.';
  }
  if (link) {
    const page = Number(link[2]);
    const answer = sourceSolution(await reader.getText(page), item.number);
    if (!answer || exercises.length !== 1)
      return 'Textbook solution unavailable. I could not verify a unique matching answer.';
    if (env.getSnapshot().reader !== reader) throw new Error('The textbook changed.');
    await change(env, item.id, (target) => {
      if (target.solution && target.solution.page !== page)
        throw new Error('A different solution is already linked.');
      target.solution = { page, text: answer };
    });
    return 'Linked the textbook solution on PDF page ' + page + '. Ask to show it when ready.';
  }
  return item.solution
    ? 'Textbook solution · PDF page ' + item.solution.page + '\n' + item.solution.text
    : 'Textbook solution unavailable. Ask the tutor for a generated explanation or link a matching solution page.';
}
