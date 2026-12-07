# M9 — Learning Notes

## Purpose
Implement durable, user-triggered learning notes: curated condensation of what is worth remembering, not automatic session summaries.

## Model

```ts
interface LearningNote {
  id: string;
  title?: string;
  body: string;
  sourcePages?: number[];
  chatMessageIds?: string[];
  highlightIds?: string[];
  createdAt: string;
  updatedAt: string;
}
```

Good notes capture a breakthrough, resolved misconception, useful distinction/framing, connection, or question worth returning to.

## Creation
Support manual note creation and explicit AI-assisted drafting, e.g. “Save what we just figured out.” Flow:

```text
user trigger
→ assemble relevant recent/source context
→ provider returns LearningNoteProposal
→ validate
→ show editable draft
→ user accepts/edits
→ persist
```

The model never directly persists a note. Manual creation must work with no provider.

## Provenance
Notes may reference source pages, chat message IDs, and highlight IDs. Validate references. Provide simple navigation back to source evidence. Stable note IDs allow M10 reviews to reference notes.

## Behavior
User edits become canonical. Do not auto-generate notes after every message/page/session/review. An optional suggestion that something is worth saving may be shown, but persistence remains user-controlled.

## Persistence/bundle
Use `LearningNotesRepository`; store in `learning/notes.json`; preserve IDs, text, references, and timestamps through refresh/export/import.

## Tutor context
Include notes only when explicitly selected or relevant via page/review/reference. No embedding search and no “all notes every request.”

## Tests
Manual note, mock AI proposal, validation, edit/delete, stable ID/timestamps, invalid references, refresh, bundle round trip, provenance navigation, explicit tutor-context inclusion, no-auto-generation, provider-failure fallback, desktop/mobile.

## Acceptance
M9 requires deliberate create/edit/persist/restore/provenance behavior—not merely AI summarization. Run tests/typecheck/lint/build and log evidence.
