import type { Environment } from '../app/Environment';
import { newId, type BundleState, type ChatMessage } from '../domain';
import type { CanvasFactory } from '../reader/crop';
import { appClock } from './clock';
import { LearningNotesRepository } from './LearningNotesRepository';
import { PreferenceRepository } from './PreferenceRepository';
import { HighlightRepository } from './HighlightRepository';
import { ReviewRepository } from './ReviewRepository';
import {
  DraftSchema,
  ProposalSchema,
  type CommitReceipt,
  type Draft,
  type Proposal,
} from './proposalSchema';

function targetVersion(state: BundleState, draft: Draft): Proposal['targetVersion'] {
  if (!('targetId' in draft) || !draft.targetId) return;
  const record = (draft.type === 'preference' ? state.preferences : state.notes).find(
    (r) => r.id === draft.targetId,
  );
  if (!record) throw new Error('The proposed record no longer exists.');
  return {
    updatedAt: record.updatedAt,
    text: 'text' in record ? record.text : record.body,
    ...('title' in record && record.title !== undefined ? { title: record.title } : {}),
  };
}

function validateEvidence(state: BundleState, draft: Draft) {
  const pages =
    draft.type === 'highlight'
      ? [draft.pageNumber]
      : draft.type === 'learning-note'
        ? draft.suggestedSourcePages
        : draft.type === 'review'
          ? draft.sourcePages
          : [];
  if (pages?.some((n) => n > state.book.pageCount))
    throw new Error('Source page outside the textbook.');
  const highlights =
    draft.type === 'learning-note'
      ? draft.suggestedHighlightIds
      : draft.type === 'review'
        ? draft.relatedHighlightIds
        : [];
  const messages =
    draft.type === 'learning-note'
      ? draft.suggestedChatMessageIds
      : draft.type === 'review'
        ? draft.relatedChatMessageIds
        : [];
  if (
    highlights?.some((id) => !state.highlights.some((h) => h.id === id)) ||
    messages?.some((id) => !state.chat.some((m) => m.id === id)) ||
    (draft.type === 'review' &&
      draft.relatedNoteIds?.some((id) => !state.notes.some((n) => n.id === id)))
  )
    throw new Error('The proposed source or conversation evidence is no longer available.');
}

export function createProposal(
  state: BundleState,
  user: ChatMessage,
  input: Draft,
  reason: string,
): Proposal {
  if (
    user.bookId !== state.book.id ||
    user.role !== 'user' ||
    !state.chat.some((m) => m.id === user.id && m.role === 'user')
  )
    throw new Error('Only a question in the active textbook can anchor a proposal.');
  const draft = DraftSchema.parse(input);
  validateEvidence(state, draft);
  const version = targetVersion(state, draft);
  // A deletion preview shows the actual record, never a model's paraphrase.
  if (version && 'action' in draft && draft.action === 'delete') {
    if (draft.type === 'preference') draft.text = version.text;
    else {
      draft.body = version.text;
      draft.title = version.title;
    }
  }
  return ProposalSchema.parse({
    version: 1,
    id: newId(),
    bookId: state.book.id,
    userMessageId: user.id,
    revision: 1,
    draft,
    reason,
    pageNumber:
      draft.type === 'highlight' ? draft.pageNumber : (user.pageNumber ?? state.reader.pageNumber),
    status: 'suggested',
    createdAt: appClock.now(),
    targetVersion: version,
  });
}

function pending(state: BundleState, messageId: string, id: string, revision: number) {
  const message = state.chat.find((m) => m.id === messageId);
  const p = message?.proposals?.find((p) => p.id === id);
  if (
    !p ||
    p.bookId !== state.book.id ||
    message?.role !== 'assistant' ||
    message.replyToMessageId !== p.userMessageId ||
    p.revision !== revision ||
    !['suggested', 'deferred'].includes(p.status)
  )
    throw new Error('This proposal was closed or changed. Check the latest revision.');
  return p;
}
function verify(state: BundleState, p: Proposal) {
  validateEvidence(state, p.draft);
  if (JSON.stringify(targetVersion(state, p.draft)) !== JSON.stringify(p.targetVersion))
    throw new Error('That record changed. Ask for a new preview.');
}

/** Only a fresh user event can invoke these methods. Loading or retrying a turn never calls accept. */
export class ConsentService {
  constructor(
    private readonly env: Environment,
    private readonly clock: () => string = appClock.now,
    private readonly canvasFactory?: CanvasFactory,
  ) {}

  private async change(
    messageId: string,
    id: string,
    revision: number,
    edit: (state: BundleState, p: Proposal) => void,
  ) {
    const reader = this.env.getSnapshot().reader;
    const data = await this.env.update((state) => {
      if (!reader || this.env.getSnapshot().reader !== reader)
        throw new Error('The active textbook changed.');
      const p = pending(state, messageId, id, revision);
      edit(state, p);
    });
    return structuredClone(
      data.state.chat.find((m) => m.id === messageId)!.proposals!.find((p) => p.id === id)!,
    );
  }

  dismiss(messageId: string, id: string, revision: number) {
    return this.change(messageId, id, revision, (_, p) => {
      p.status = 'dismissed';
    });
  }
  defer(messageId: string, id: string, revision: number) {
    return this.change(messageId, id, revision, (_, p) => {
      p.status = 'deferred';
    });
  }
  async revise(messageId: string, id: string, revision: number, input: Draft) {
    const draft = DraftSchema.parse(input);
    return this.change(messageId, id, revision, (state, p) => {
      verify(state, p);
      const previous = p.draft;
      const target = (value: Draft) => ('targetId' in value ? value.targetId : undefined);
      const action = (value: Draft) => ('action' in value ? value.action : undefined);
      if (
        previous.type !== draft.type ||
        target(previous) !== target(draft) ||
        action(previous) !== action(draft) ||
        action(previous) === 'delete'
      )
        throw new Error('Request a new proposal to change the operation or target.');
      validateEvidence(state, draft);
      p.draft = draft;
      if (draft.type === 'highlight') p.pageNumber = draft.pageNumber;
      p.revision++;
      p.status = 'suggested';
    });
  }
  async accept(messageId: string, id: string, revision: number): Promise<Proposal> {
    const { reader, data } = this.env.getSnapshot();
    if (!data || !reader) throw new Error('Open the original textbook first.');
    const preview = ProposalSchema.parse(pending(data.state, messageId, id, revision));
    verify(data.state, preview);
    const d = preview.draft;
    let saved: Proposal | undefined;
    // The repository invokes this on a private snapshot after any asynchronous crop work,
    // before its write. Receipt, record, canonical bytes and link updates commit together.
    const receipt: CommitReceipt = (state, recordId) => {
      const p = pending(state, messageId, id, revision);
      if (
        this.env.getSnapshot().reader !== reader ||
        JSON.stringify(ProposalSchema.parse(p)) !== JSON.stringify(preview)
      )
        throw new Error('This preview changed. Check the latest revision.');
      verify(state, p);
      p.status = 'saved';
      p.authorizationId = newId();
      p.savedAt = this.clock();
      p.recordId = recordId;
      saved = p;
    };
    switch (d.type) {
      case 'preference': {
        const repository = new PreferenceRepository(this.env, this.clock);
        if (d.action === 'delete') await repository.delete(d.targetId!, receipt);
        else if (d.action === 'update') await repository.update(d.targetId!, d.text, receipt);
        else await repository.create(d.text, receipt);
        break;
      }
      case 'learning-note': {
        const repository = new LearningNotesRepository(this.env, this.clock);
        if (d.action === 'delete') await repository.delete(d.targetId!, receipt);
        else if (d.action === 'update')
          await repository.update(
            d.targetId!,
            { body: d.body, ...(d.title !== undefined ? { title: d.title } : {}) },
            receipt,
          );
        else
          await repository.create(
            {
              body: d.body,
              title: d.title,
              sourcePages: d.suggestedSourcePages?.length
                ? d.suggestedSourcePages
                : [preview.pageNumber],
              chatMessageIds: d.suggestedChatMessageIds?.length
                ? d.suggestedChatMessageIds
                : [preview.userMessageId],
              highlightIds: d.suggestedHighlightIds,
            },
            receipt,
          );
        break;
      }
      case 'review':
        await new ReviewRepository(this.env, this.clock).create(
          {
            ...d,
            sourcePages: d.sourcePages ?? [preview.pageNumber],
            relatedChatMessageIds: d.relatedChatMessageIds?.length
              ? d.relatedChatMessageIds
              : [preview.userMessageId],
          },
          receipt,
        );
        break;
      case 'highlight': {
        const selection = await new HighlightRepository(
          this.env,
          this.clock,
          this.canvasFactory,
        ).prepare(d.pageNumber, d.region, reader);
        await selection.save(d.note, receipt);
        break;
      }
    }
    if (!saved) throw new Error('No record was saved.');
    return structuredClone(saved);
  }
}
