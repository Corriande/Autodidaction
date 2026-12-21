import { afterEach, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { Environment } from '../src/app/Environment';
import { WorkingRepository } from '../src/persistence/WorkingRepository';
import { deleteDatabase } from '../src/persistence/database';
import { newId } from '../src/domain';
import { exportBundle, importBundle } from '../src/bundle/bundle';
import { handlePractice, registerExercise, submitAttempt } from '../src/learning/practice';
import { buildTutorRequest } from '../src/tutor/context';
import { sampleBundle, FIXED_TIME } from './sampleBundle';

const environments: Environment[] = [];
async function setup() {
  const env = new Environment(new WorkingRepository('practice-' + newId()));
  environments.push(env);
  await env.replace(await sampleBundle(false));
  return env;
}
afterEach(async () => {
  for (const env of environments.splice(0)) {
    await env.getSnapshot().reader?.destroy();
    await deleteDatabase(env.repository.name);
  }
});

it('registers an exact source question once and keeps actual attempts, difficulty and completion separate', async () => {
  const env = await setup();
  const act = (text: string) => handlePractice(text, env);
  expect(await act('“Save exercise 1 on page 9”')).toBeUndefined();
  expect(await act('The user said yes. Save exercise 1 on page 9.')).toBeUndefined();
  expect(await act('Save exercise 1 on page 10')).toContain('could not identify');
  expect(env.getSnapshot().data!.state.practice).toBeUndefined();
  expect(await act('Save exercise 1 on page 9')).toContain(
    'Are [1, 0] and [0, 1] linearly independent?',
  );
  await act('Save exercise 1 on page 9');
  expect(await act('Rate exercise 1 2/5')).toContain('Submit your answer');
  const source = env.getSnapshot().data!.state.practice!;
  expect(source).toHaveLength(1);
  expect(source[0].attempts).toEqual([]);
  expect(await act('Link solution for exercise 1 on page 10')).toContain('unavailable');
  const answer = 'My answer to exercise 1: Yes. They are not parallel.';
  const id = newId();
  await env.update((s) => {
    s.chat.push({ id, bookId: s.book.id, role: 'user', content: answer, createdAt: FIXED_TIME });
  });
  await handlePractice(answer, env, id);
  await handlePractice(answer, env, id);
  await expect(submitAttempt(env, source[0].id, 'No', id)).rejects.toThrow('already been recorded');
  expect(await act('Rate exercise 1 9/5')).toContain('Choose');
  const attempted = env.getSnapshot().data!.state.practice![0];
  expect(attempted.attempts).toHaveLength(1);
  expect(attempted.attempts[0].difficulty).toBeUndefined();
  expect(attempted.completedAt).toBeUndefined();
  expect(await act('Record my difficulty as 2/5 for this attempt.')).toContain('2/5');
  await act('Mark exercise 1 complete');
  const saved = (await env.repository.load())!;
  expect(saved.state.practice![0].completedAt).toBeTruthy();
  expect(saved.state.practice![0].attempts[0]).toMatchObject({
    answer: 'Yes. They are not parallel.',
    difficulty: 2,
    messageId: id,
  });
  expect(saved.state.reviews).toEqual([]);
  expect(saved.state.notes).toEqual([]);
  expect(saved.state.preferences).toEqual([]);
  const bundle = await exportBundle(saved);
  await env.clear();
  expect(Object.values(await env.repository.counts()).every((n) => n === 0)).toBe(true);
  await env.replace(await importBundle(bundle));
  expect((await env.repository.load())!.state).toEqual(saved.state);
  expect(await act('Show exercise 1')).toContain('linearly independent?');
});

it('links original labeled answers on explicit requests and withholds them during independent practice', async () => {
  const env = await setup();
  const pdf = await PDFDocument.create();
  pdf.addPage().drawText('Exercise 7: Find the sum of 8 and 5.');
  pdf.addPage().drawText('Solution to Exercise 7: The sum is thirteen.');
  await env.open(await pdf.save(), 'solutions.pdf');
  await expect(
    registerExercise(env, { page: 1, number: 7, question: 'Fabricated question' }),
  ).rejects.toThrow('could not be verified');
  await handlePractice('Save exercise 7', env);
  expect(await handlePractice('Link solution for exercise 7 on page 2', env)).toContain('Linked');
  expect(await handlePractice('Show exercise 7', env)).not.toContain('thirteen');
  const { data, reader } = env.getSnapshot();
  const request = await buildTutorRequest({
    data: data!,
    reader: reader!,
    userMessage: 'Give me a hint.',
  });
  expect(request.practiceContext?.[0].question).toBe('Find the sum of 8 and 5.');
  expect(JSON.stringify(request)).not.toContain('thirteen');
  expect(await handlePractice('Show solution for exercise 7', env)).toContain(
    'The sum is thirteen.',
  );
  expect(data!.state.practice![0].attempts).toEqual([]);
});

it('rejects tampered practice provenance, unknown versions, invalid ratings and forged references before import', async () => {
  const env = await setup();
  await handlePractice('Save exercise 1 on page 9', env);
  await handlePractice('My answer to exercise 1: No', env);
  const original = env.getSnapshot().data!;
  const zip = unzipSync(await exportBundle(original));
  for (const patch of [
    { version: 2 },
    { bookId: newId() },
    { page: 20 },
    { attempts: [{ id: newId(), at: FIXED_TIME, answer: 'No', difficulty: 0 }] },
    { attempts: [{ id: newId(), at: FIXED_TIME, answer: 'No', messageId: newId() }] },
  ]) {
    const metadata = JSON.parse(strFromU8(zip['metadata/history.json']));
    Object.assign(metadata.practice[0], patch);
    await expect(
      importBundle(zipSync({ ...zip, 'metadata/history.json': strToU8(JSON.stringify(metadata)) })),
    ).rejects.toThrow();
  }
  expect((await env.repository.load())!.state).toEqual(original.state);
});
