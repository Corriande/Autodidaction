import { unlinkReceipt, type CommitReceipt } from './proposalSchema';
import {
  LearningNoteProposalSchema,
  LearningNoteSchema,
  newId,
  nowISO,
  type BundleState,
  type LearningNote,
} from '../domain';
import type { Environment } from '../app/Environment';
import type { z } from 'zod';

export const NoteInputSchema = LearningNoteSchema.omit({
  id: true,
  bookId: true,
  createdAt: true,
  updatedAt: true,
});
export type NoteInput = z.infer<typeof NoteInputSchema>;

function validateInput(value: NoteInput, state: BundleState): NoteInput {
  const input = NoteInputSchema.parse(value);
  if (input.sourcePages?.some((page) => page > state.book.pageCount))
    throw new Error('A learning note source page is outside this textbook.');
  if (input.chatMessageIds?.some((id) => !state.chat.some((message) => message.id === id)))
    throw new Error('A learning note chat reference no longer exists.');
  if (input.highlightIds?.some((id) => !state.highlights.some((highlight) => highlight.id === id)))
    throw new Error('A learning note highlight reference no longer exists.');
  return {
    ...input,
    ...(input.sourcePages ? { sourcePages: [...new Set(input.sourcePages)] } : {}),
    ...(input.chatMessageIds ? { chatMessageIds: [...new Set(input.chatMessageIds)] } : {}),
    ...(input.highlightIds ? { highlightIds: [...new Set(input.highlightIds)] } : {}),
  };
}

/** Deliberate durable insights. Draft validation has no write path. */
export class LearningNotesRepository {
  constructor(
    private readonly environment: Environment,
    private readonly clock: () => string = nowISO,
  ) {}

  list(): LearningNote[] {
    return structuredClone(this.environment.getSnapshot().data?.state.notes ?? []);
  }
  get(id: string): LearningNote | undefined {
    return this.list().find((note) => note.id === id);
  }

  private activeState(): BundleState {
    const state = this.environment.getSnapshot().data?.state;
    if (!state) throw new Error('Open a textbook before creating a learning note.');
    return state;
  }

  draftFromProposal(value: unknown): NoteInput {
    const proposal = LearningNoteProposalSchema.parse(value);
    return validateInput(
      {
        title: proposal.title,
        body: proposal.body,
        sourcePages: proposal.suggestedSourcePages ?? [],
        chatMessageIds: proposal.suggestedChatMessageIds ?? [],
        highlightIds: proposal.suggestedHighlightIds ?? [],
      },
      this.activeState(),
    );
  }

  async create(value: NoteInput, receipt?: CommitReceipt): Promise<LearningNote> {
    const bookId = this.activeState().book.id;
    const id = newId(),
      at = this.clock();
    const result = await this.environment.update((state) => {
      if (state.book.id !== bookId) throw new Error('The active textbook changed.');
      const input = validateInput(value, state);
      receipt?.(state, id);
      state.notes.push(
        LearningNoteSchema.parse({ ...input, id, bookId, createdAt: at, updatedAt: at }),
      );
    });
    return structuredClone(result.state.notes.find((note) => note.id === id)!);
  }

  async update(id: string, value: NoteInput, receipt?: CommitReceipt): Promise<LearningNote> {
    const bookId = this.activeState().book.id;
    const result = await this.environment.update((state) => {
      if (state.book.id !== bookId) throw new Error('The active textbook changed.');
      const index = state.notes.findIndex((note) => note.id === id);
      if (index < 0) throw new Error('This learning note no longer exists.');
      const input = validateInput({ ...state.notes[index], ...value }, state);
      receipt?.(state, id);
      state.notes[index] = LearningNoteSchema.parse({
        ...state.notes[index],
        ...input,
        updatedAt: this.clock(),
      });
    });
    return structuredClone(result.state.notes.find((note) => note.id === id)!);
  }

  async delete(id: string, receipt?: CommitReceipt): Promise<void> {
    const bookId = this.activeState().book.id;
    await this.environment.update((state) => {
      if (state.book.id !== bookId) throw new Error('The active textbook changed.');
      if (!state.notes.some((note) => note.id === id))
        throw new Error('This learning note no longer exists.');
      receipt?.(state, id);
      unlinkReceipt(state, id);
      state.notes = state.notes.filter((note) => note.id !== id);
      for (const review of state.reviews)
        if (review.relatedNoteIds?.includes(id)) {
          review.relatedNoteIds = review.relatedNoteIds.filter((reference) => reference !== id);
          review.updatedAt = this.clock();
        }
    });
  }
}
