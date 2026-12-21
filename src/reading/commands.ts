import type { Environment } from '../app/Environment';
import type { LocalTurn } from '../learning/conversation';
import { registerExercise } from '../learning/practice';
import { locateRun } from '../reader/crop';
import { readingService } from './service';

export async function readingTurn(env: Environment, text: string): Promise<LocalTurn | undefined> {
  const run = readingService(env),
    { data, reader } = env.getSnapshot();
  if (!data || !reader) return;
  const a = data.state.reading?.active;
  const input = text.replace(/[.!?]$/, '');
  const range =
    /^(?:read|prepare|study) (?:PDF )?pages? (\d+)(?:\s*(?:-|–|to|through)\s*(\d+))?$/i.exec(input);
  const title = /^(?:read|prepare|study) (?:the )?(?:section|chapter) (.+)$/i.exec(input);
  const reply = async (task: Promise<string>) => ({ message: await task });
  if (range) return reply(run.forward({ range: [Number(range[1]), Number(range[2] ?? range[1])] }));
  if (title) return reply(run.forward({ title: title[1] }));
  if (/^(?:read forward|continue reading|resume reading|continue|resume)$/i.test(input))
    return reply(run.forward());
  if (/^(?:start here|read from here|read from this page)$/i.test(input))
    return reply(run.forward({ here: true }));
  if (
    /^(?:let['’]s go through the |read the |go to the |advance to the )?next section$/i.test(input)
  )
    return reply(run.forward({ advance: true }));
  if (/^next$/i.test(input) && a)
    return { message: 'Do you mean the next reading page, next section, or another exercise?' };
  if (
    /^(?:i['’]m done with (?:this|the) section|(?:finish|complete|skip) (?:this |the )?section)$/i.test(
      input,
    )
  )
    return reply(run.close(!/^skip/i.test(input)));
  if (/^pause reading$/i.test(input)) return reply(run.pause());
  if (/^next reading page$/i.test(input)) return reply(run.move());
  const move = /^(?:reading page|read at page) (\d+)$/i.exec(input);
  if (move) return reply(run.move(Number(move[1])));
  if (!a) return;
  const page = a.pages.find((p) => p.page === a.cursor);
  const suggest = /^suggest highlight (\d+)$/i.exec(input);
  if (suggest) {
    const item = page?.map.items.filter((x) => x.kind === 'highlight')[Number(suggest[1]) - 1];
    const region = item && (await locateRun(reader, a.cursor, item.text));
    if (!region)
      return {
        message: 'Select the exact passage in the original reader to preview this highlight.',
      };
    const same = (r: typeof region) => JSON.stringify(r) === JSON.stringify(region);
    if (data.state.highlights.some((h) => h.pageNumber === a.cursor && same(h.region)))
      return { message: 'This original region is already highlighted.' };
    if (
      data.state.chat.some((m) =>
        m.proposals?.some(
          (p) =>
            p.draft.type === 'highlight' &&
            p.pageNumber === a.cursor &&
            same(p.draft.region) &&
            ['suggested', 'deferred'].includes(p.status),
        ),
      )
    )
      return { message: 'This region already has a pending preview in the conversation.' };
    return {
      message: 'Check this exact passage from PDF page ' + a.cursor + ' before saving.',
      draft: { type: 'highlight', pageNumber: a.cursor, region },
    };
  }
  const practice =
    /^(?:practice|save|register) (?:the )?exercise (\d+(?:\.\d+)*[a-z]?)(?: on (?:PDF )?page (\d+))?$/i.exec(
      input,
    );
  if (practice) {
    const n = Number(practice[2] ?? data.state.reader.pageNumber);
    const choices = a.pages
      .flatMap((p) => p.map.exercises)
      .filter((e) => e.page === n && e.number.toLowerCase() === practice[1].toLowerCase());
    if (choices.length > 1)
      return { message: 'More than one matching exercise was found. Select its exact source.' };
    if (choices.length) {
      const { page, number, question, endPage, solution } = choices[0];
      try {
        const record = await registerExercise(env, { page, number, question, endPage, solution });
        return {
          message:
            'Exercise ' +
            number +
            ' · PDF page ' +
            page +
            '\n' +
            record.question +
            '\n\nTry it independently. Reply “My answer to exercise ' +
            number +
            ': …” or ask for a hint. ' +
            (record.solution ? 'Textbook solution linked.' : 'Textbook solution unavailable.'),
        };
      } catch {
        return {
          message:
            'I could not verify the exact problem or solution in the original PDF. Check the source before saving.',
        };
      }
    }
  }
}
