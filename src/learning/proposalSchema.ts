import { z } from 'zod';
import type { BundleState } from '../domain';

const id = z.string().uuid();
const timestamp = z.string().datetime();
const text = (max: number) => z.string().trim().min(1).max(max);
const page = z.number().int().positive();
const pages = z.array(page).max(10);
const target = { action: z.enum(['update', 'delete']).optional(), targetId: id.optional() };
const coordinate = z.number().min(0).max(1);
const span = coordinate.min(0.002);
const region = z
  .strictObject({ x: coordinate, y: coordinate, width: span, height: span })
  .refine(
    (r) => r.x + r.width <= 1.000001 && r.y + r.height <= 1.000001,
    'Highlight must lie within the page',
  );

// A model may describe an operation. It may never supply a receipt, user event or lifecycle status.
export const DraftSchema = z
  .discriminatedUnion('type', [
    z.strictObject({
      type: z.literal('learning-note'),
      title: z.string().max(500).optional(),
      body: text(20_000),
      suggestedSourcePages: pages.optional(),
      suggestedChatMessageIds: z.array(id).max(30).optional(),
      suggestedHighlightIds: z.array(id).max(5).optional(),
      ...target,
    }),
    z.strictObject({ type: z.literal('preference'), text: text(2_000), ...target }),
    z.strictObject({
      type: z.literal('review'),
      topic: text(500),
      reason: text(5_000),
      priority: z.number().min(0).max(1),
      sourcePages: pages.min(1).optional(),
      relatedHighlightIds: z.array(id).max(5).optional(),
      relatedNoteIds: z.array(id).max(20).optional(),
      relatedChatMessageIds: z.array(id).max(30).optional(),
    }),
    z.strictObject({
      type: z.literal('highlight'),
      pageNumber: page,
      region,
      note: z.string().max(20_000).optional(),
    }),
  ])
  .refine(
    (d) => !('action' in d || 'targetId' in d) || Boolean(d.action) === Boolean(d.targetId),
    'An edit or deletion must identify one record.',
  )
  .refine(
    (d) =>
      d.type !== 'learning-note' ||
      !d.action ||
      !(d.suggestedSourcePages || d.suggestedChatMessageIds || d.suggestedHighlightIds),
    'Editing a note preserves the original evidence links.',
  );
export type Draft = z.infer<typeof DraftSchema>;

export const ProposalSchema = z
  .strictObject({
    version: z.literal(1),
    id,
    revision: z.number().int().min(1).max(1000),
    bookId: id,
    userMessageId: id,
    pageNumber: page,
    draft: DraftSchema,
    reason: text(1000),
    createdAt: timestamp,
    status: z.enum(['suggested', 'deferred', 'dismissed', 'saved']),
    targetVersion: z
      .strictObject({
        updatedAt: timestamp,
        text: text(20_000),
        title: z.string().max(500).optional(),
      })
      .optional(),
    authorizationId: id.optional(),
    recordId: id.optional(),
    savedAt: timestamp.optional(),
    removed: z.literal(true).optional(),
  })
  .superRefine((p, ctx) => {
    const edit = 'targetId' in p.draft && !!p.draft.targetId;
    if (edit !== !!p.targetVersion)
      ctx.addIssue({ code: 'custom', message: 'Missing or unexpected target identity.' });
    const d = p.draft;
    if (d.type === 'highlight' && d.pageNumber !== p.pageNumber)
      ctx.addIssue({ code: 'custom', message: 'Highlight preview and source page disagree.' });
    if ('action' in d && d.action === 'delete' && p.targetVersion) {
      const exact =
        d.type === 'preference'
          ? d.text === p.targetVersion.text
          : d.body === p.targetVersion.text && d.title === p.targetVersion.title;
      if (!exact || (p.status === 'saved' && !p.removed))
        ctx.addIssue({ code: 'custom', message: 'Invalid deletion preview or receipt.' });
    }
    if (p.status === 'saved') {
      if (
        !p.authorizationId ||
        !p.recordId ||
        !p.savedAt ||
        ('targetId' in p.draft && p.draft.targetId && p.draft.targetId !== p.recordId)
      )
        ctx.addIssue({ code: 'custom', message: 'Invalid proposal receipt.' });
    } else if (p.authorizationId || p.recordId || p.savedAt || p.removed)
      ctx.addIssue({ code: 'custom', message: 'An unresolved draft cannot contain a receipt.' });
  });
export type Proposal = z.infer<typeof ProposalSchema>;

/** Historic receipts survive a deliberate record deletion, without a live link. */
export function unlinkReceipt(state: BundleState, id: string) {
  for (const message of state.chat)
    for (const item of message.proposals ?? [])
      if (item.status === 'saved' && item.recordId === id) item.removed = true;
}

export function validateProposals(state: BundleState, issue: (message: string) => void) {
  const ids = new Set<string>();
  const history = new Set<string>();
  const records = {
    preference: new Set(state.preferences.map((x) => x.id)),
    'learning-note': new Set(state.notes.map((x) => x.id)),
    review: new Set(state.reviews.map((x) => x.id)),
    highlight: new Set(state.highlights.map((x) => x.id)),
  };
  for (const message of state.chat) {
    for (const p of message.proposals ?? []) {
      if (
        message.role !== 'assistant' ||
        p.userMessageId !== message.replyToMessageId ||
        !history.has(p.userMessageId) ||
        p.bookId !== state.book.id
      )
        issue('Invalid proposal origin.');
      for (const identity of [p.id, p.authorizationId]) {
        if (!identity) continue;
        if (ids.has(identity)) issue('Duplicate proposal or receipt identifier.');
        ids.add(identity);
      }
      const d = p.draft;
      const references =
        d.type === 'learning-note'
          ? d.suggestedChatMessageIds
          : d.type === 'review'
            ? d.relatedChatMessageIds
            : [];
      if (references?.some((ref) => !history.has(ref)))
        issue('Proposal has invalid conversation evidence.');
      const source =
        d.type === 'highlight'
          ? [d.pageNumber]
          : d.type === 'learning-note'
            ? d.suggestedSourcePages
            : d.type === 'review'
              ? d.sourcePages
              : [];
      if (p.pageNumber > state.book.pageCount || source?.some((n) => n > state.book.pageCount))
        issue('Proposal source outside the textbook.');
      if (p.recordId && records[d.type].has(p.recordId) === !!p.removed)
        issue('Proposal receipt has an invalid saved record link.');
    }
    history.add(message.id);
  }
}

/** Synchronous precondition and receipt inside a repository's existing transaction. */
export type CommitReceipt = (state: BundleState, recordId: string) => void;
