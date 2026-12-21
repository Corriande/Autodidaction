import { readingTurn } from '../reading/commands';
import type { Environment } from '../app/Environment';
import type { ChatMessage, Region } from '../domain';
import { handlePractice } from './practice';
import type { Draft } from './proposalSchema';
import { locateRun } from '../reader/crop';

export interface LocalTurn {
  message: string;
  draft?: Draft;
  direct?: boolean;
}

// Match only an entire, freshly submitted instruction. No transcript, source or model text
// is ever passed here for authorization. Ambiguous requests stay in chat.
export async function localTurn(
  env: Environment,
  user: ChatMessage,
  selection?: Region,
): Promise<LocalTurn | undefined> {
  const { reader, data } = env.getSnapshot();
  if (!reader || !data || user.bookId !== data.state.book.id)
    throw new Error('The active textbook changed.');
  const { state } = data;
  const page = user.pageNumber ?? state.reader.pageNumber;
  const text = user.content.trim();
  const literal = text.match(
    /^(?:please )?(?:save|record|remember|add) (?:a |this |my )?(?:learning )?(note|preference)(?: \[([^\]\n]{1,500})\])?\s*:\s*([\s\S]+)$/i,
  );
  if (literal) {
    const body = literal[3].trim();
    const preference = literal[1].toLowerCase() === 'preference';
    if (!body || body.length > (preference ? 2000 : 20000))
      return { message: 'Please shorten the requested record or supply its exact wording.' };
    const draft: Draft = preference
      ? { type: 'preference', text: body }
      : {
          type: 'learning-note',
          body,
          ...(literal[2] ? { title: literal[2] } : {}),
          suggestedSourcePages: [page],
          suggestedHighlightIds: user.highlightIds ?? [],
          suggestedChatMessageIds: [user.id],
        };
    return {
      draft,
      message: 'Your requested ' + (preference ? 'preference' : 'note') + ' is below.',
      direct: true,
    };
  }
  const edit = text.match(
    /^(?:please )?(change|update|delete|remove) (?:my )?(note|preference) #?(\d+)(?:\s*(?:to|:)\s*([\s\S]+))?$/i,
  );
  if (edit) {
    const index = Number(edit[3]) - 1;
    const action = /delete|remove/i.test(edit[1]) ? 'delete' : 'update';
    const v = edit[4]?.trim();
    if ((action === 'update') !== !!v)
      return { message: 'Specify the exact edit or deletion separately.' };
    const n = state.notes[index],
      p = state.preferences[index];
    const draft: Draft | undefined =
      edit[2].toLowerCase() === 'note'
        ? n && { type: 'learning-note', action, targetId: n.id, body: v ?? n.body, title: n.title }
        : p && { type: 'preference', action, targetId: p.id, text: v ?? p.text };
    return draft
      ? { draft, message: 'Check this change to the selected record before applying it.' }
      : { message: 'I could not find that record in this book.' };
  }
  if (/^(?:show|list) (?:my )?(preferences|notes)[.!]?$/i.test(text)) {
    const items = /preferences/i.test(text)
      ? state.preferences.map((p) => p.text)
      : state.notes.map((n) => n.body);
    return {
      message:
        items
          .slice(0, 20)
          .map((s, i) => i + 1 + '. ' + s.slice(0, 2000))
          .join('\n') || 'No matching records yet.',
    };
  }
  const go = text.match(/^(?:go to|show|open) (?:PDF )?page (\d+)[.!]?$/i);
  if (go) {
    const n = Number(go[1]);
    if (n < 1 || n > state.book.pageCount)
      return { message: 'That PDF page is outside this textbook.' };
    await env.update((s) => {
      if (reader !== env.getSnapshot().reader) throw Error('The book changed.');
      s.reader.pageNumber = n;
    });
    return { message: 'Opened PDF page ' + n + '.' };
  }
  const mark = text.match(
    /^(?:please )?(?:save (?:this |the )?(?:selected )?highlight|highlight (?:this selection|selected text|["“]([^"”]+)["”]))(?: on (?:PDF )?page (\d+))?(?: (?:with|and add) (?:this |a )?note:\s*(.+))?[.!]?$/i,
  );
  if (mark) {
    const target = mark[2] ? Number(mark[2]) : page;
    if (target < 1 || target > state.book.pageCount)
      return { message: 'That page is unavailable.' };
    const region = mark[1]
      ? await locateRun(reader, target, mark[1])
      : target === page
        ? selection
        : undefined;
    if (!region)
      return {
        message:
          'Select a passage or quote a unique full line from this page so I can locate the exact region.',
      };
    return {
      message: 'Original PDF region on page ' + target + '.',
      direct: true,
      draft: { type: 'highlight', pageNumber: target, region, note: mark[3] },
    };
  }
  if (
    /^(?:save that|save this|yes|save (?:a |this |my )?(?:note|preference):?|highlight this)[.!]?$/i.test(
      text,
    )
  )
    return {
      message:
        'Which exact wording or region should I save? Use Accept on a particular draft, select text to highlight, or say “Save a note: …” or “Save a preference: …”.',
    };
  const reading = await readingTurn(env, text);
  if (reading) return reading;
  const practice = await handlePractice(text, env, user.id);
  if (practice) return { message: practice };
}
