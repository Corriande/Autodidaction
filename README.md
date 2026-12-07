# AutoDidaction

A stateful AI textbook reader. The textbook teaches; the AI facilitates. Learning state lives on your device and can travel in a `.autodidaction` file.

## Local development

Use Node.js 22 LTS or 24 LTS and npm. Application code lives at this repository root; `autodidaction_dev_harness/` is the authoritative specification and verification record.

```sh
npm ci
npm run dev
```

Open the localhost URL printed by Vite. Automated tests use a synthetic ten-page textbook and a deterministic mock tutor; they do not need an OpenAI account or network inference.

## Verification

Run the complete fixture, unit/integration, static, build, and browser checks with:

```sh
npm run check
```

The individual commands are:

```sh
npm run fixture:validate
npm test
npm run typecheck
npm run lint
npm run build
npm run test:e2e
npm run test:e2e:production
```

Browser tests use installed Google Chrome. Configure Playwright's `channel` if your environment uses another Chromium installation. The fixture PDF is canonical: generation is intentional, not a step before ordinary tests. Run `fixture:generate`, inspect every page, run `fixture:measure`, update measured expectations, and rerun validation when changing it.

Implementation and browser evidence are recorded in `autodidaction_dev_harness/harness/build-log.md`; test screenshots live under `artifacts/`.

The production smoke test uses the current `dist/` output, so run `npm run build` first when invoking it separately. `npm run check` handles this order automatically. To use the built application locally, run `npm run build` followed by `npm run preview`.

## Storage

IndexedDB database `autodidaction`, schema version 1, is the automatic working store. The source PDF is stored as a Blob, so a refresh restores it without local-file permissions. Reader position and learning records are plain validated data, separate from PDF.js objects. Books are identified by their SHA-256-derived UUID rather than a file path; reopening the same PDF resumes that book. A failed file open preserves the current book. Browser storage is subject to the browser's quota and clearing policies, so save portable bundles for durable backups.

## Portable learning files

**Save Learning State** downloads a ZIP document with the `.autodidaction` extension. **Open Learning State** validates a candidate before replacing the active book's working state. The file contains the original PDF, Source Map, full chat JSONL, preferences, learning notes, reviews, original highlight image assets, and reader/history metadata. An import is a replacement, not a merge. Credentials are never part of a learning file.

The canonical structure is defined in `autodidaction_dev_harness/harness/build/03-bundle.md`. Opening the file after clearing browser working state requires no account and no original local PDF.

## Source Maps

AutoDidaction uses a PDF's embedded outline when available. **Load Source Map** attaches validated prepared JSON containing metadata, page count, nested sections, and lexical index entries. The deterministic example is `autodidaction_dev_harness/harness/fixtures/basic-book/expected-source-map.json`. Index lookup is exact/substring text matching; it does not create embeddings or a generated curriculum. Application page numbers are PDF pages starting at 1.

## Tutor providers

The default **Deterministic offline mock** is a real provider implementation used for acceptance testing. It does not perform live inference. Use **Choose tutor connection** to sign in with ChatGPT on the local runtime, then explicitly choose a connected OpenAI model. The reader works without authentication. Provider failures preserve learning state.

For the optional API billing path, set `OPENAI_API_KEY` in the local server's process environment, restart `npm run dev` or `npm run preview`, and explicitly choose **Use local API key**. Never prefix secrets with `VITE_`; client bundles must not contain them. There is no automatic fallback between ChatGPT-plan and API billing.

The local provider service is available in Vite development and preview mode. A static-only deployment supports the mock but needs a compatible local runtime for live inference. Private OAuth registrations and credentials are excluded from source control, denied by the local file server, and never saved in IndexedDB or `.autodidaction` files. Sign-in and real inference require an eligible account and consent; automated acceptance uses injected transport tests rather than representing those as a live smoke test.

## Conversation and memory

The full chat transcript is durable evidence. Tutor requests use a bounded recent subset plus relevant source and memory; reducing prompt context never deletes the archive. A failed call retains its user message and offers **Retry answer**. Assistant replies identify the user message they answer so retries remain idempotent after refresh. Ordinary chat does not create preferences, notes, reviews, or highlights.

Preferences are explicit, editable tutoring instructions. Create them in **Preferences**; they persist and enter subsequent tutor requests. Empty or exact duplicate preferences are rejected. Editing or deleting one changes subsequent context, and ordinary chat never infers a preference.

## Visual highlights

Choose **Draw highlight**, then drag a rectangle with a mouse, touch, or pen. Coordinates use top-left page-relative values in 0–1. The canonical crop is a PNG rendered directly from the PDF at 2× scale, independent of screen zoom and pixel density. Extracted text and optional AI descriptions supplement that image. Edits to a highlight note or description cannot replace its geometry or original crop. Deleting a highlight also removes its binary asset and detaches provenance references atomically.

Portable imports verify source/crop fingerprints and decode highlight images before replacing state; matching a file header alone is insufficient. Personal bundles are capped at 256 MiB compressed / 512 MiB expanded, with 32 MiB per JSON/JSONL section.

Learning notes are deliberate durable insights. **Manual note** works without a provider. **Draft learning note** asks for a validated proposal, shows an unsaved editable draft, and writes a note only when you choose **Save learning note**. Notes retain source-page, conversation-message, and highlight provenance; their links return to the original evidence. Ordinary conversation never creates notes automatically.

## Reviews

Review priority means **worth reviewing soon**, not mastery. You can add a manual item or accept an editable tutor proposal. The application schedules from a UTC reference time:

| Priority   | Interval    |
| ---------- | ----------- |
| 0.80–1.00  | 1 day       |
| 0.60–0.79  | 3 days      |
| 0.40–0.59  | 7 days      |
| 0.20–0.39  | 14 days     |
| below 0.20 | Unscheduled |

Due reviews retrieve their textbook pages and referenced original crops, notes, and specific archived messages. Answer the practice prompt, inspect/edit the proposed reassessment, and accept it to increment review history and compute the next date. Proposals never set dates. Tests inject a fixed clock; the production interface has no artificial-time control.
