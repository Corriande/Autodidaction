# AutoDidaction

Study an original PDF alongside a conversation, or open **Subjects** to connect books and articles, build a vocabulary bank and practice flashcards. Your working library lives on this device. Use a `.autodidaction` file for one textbook and a `.subject` file for a subject or vocabulary bank.

Start with the [Desktop guide](autodidaction-glossary-harness/reports/desktop-guide.md) for an offline Spanish example, cross-book tutoring, practice and backups. See the [release assessment](autodidaction-glossary-harness/reports/release-readiness.md) for tested environments and known limits.

## Architecture explorer

See the [interactive architecture guide](interactive_repo_graph/README.md) for the Desktop map, execution traces, source references and release checks. Run `node interactive_repo_graph/scripts/serve.mjs` and open [the local explorer](http://127.0.0.1:5174/). The raw repository index points GitHub Pages to the guide. Vite continues to serve Desktop at its root.

## Local development

Use Node.js 22 LTS or 24 LTS and npm. Application code lives at this repository root. The [GlossaryGarden harness](autodidaction-glossary-harness/GOALS.md) covers the current extension. `phase2_harness/` records the earlier chat-first redesign.

```sh
npm ci
npm run dev
```

Open the localhost URL printed by Vite. Automated tests use a synthetic ten-page textbook and a deterministic mock tutor; they do not need an OpenAI account or network inference.

## Try a study session

1. Open a textbook or use [the synthetic linear algebra PDF](phase2_harness/harness/fixtures/basic-book/fixture.pdf). The **Contents** panel accepts [its prepared Source Map](phase2_harness/harness/fixtures/basic-book/expected-source-map.json). Drag either divider or focus it and use the arrow keys. Narrow screens provide a separate tutor dialog.
2. Go to PDF page 6. Choose **Read forward** or send **Read section Linear Independence**. **Section details** shows the source, current reading position and any limitations. PDF navigation lets you look elsewhere without changing your reading cursor. **Start here** deliberately changes it.
3. Use **Continue** to prepare more of the current section. Try **Next reading page**, **Finish section**, **Skip section**, or **Read pages 6–9**. Each batch prepares at most three study pages plus bounded checks for boundaries, continuations and answers. The latest 24 maps are retained. Preparation pauses before retiring the current reading page. Completion and scheduling require separate actions.
4. Select a passage, then send **Save selected highlight**. Try **Save a note [Independence]: Check the coefficients of the zero vector** or **Save a preference: Start with a drawing**. Exact, explicit saves take effect immediately. Check suggestions before accepting, revising, deferring or dismissing them. **Stop suggesting memory** and **Resume suggestions** control the current session.
5. With the offline mock, try **Quiz me**, **Plot a parabola**, **Show vector addition**, **Show a bar chart**, or **Show math examples**. The mock uses fixed examples. Adjusting a slider stays local. Only submission or a request to discuss a result sends the interaction to the tutor.
6. Try **Save exercise 1 on page 9** and **My answer to exercise 1: …**. Inspect attempts in **Review**. Ask **Show solution for exercise 1** to see a linked answer if available. Automated matching is conservative and may miss scanned or ambiguous exercises. Use the original textbook to check sources.
7. **Save Learning State** and later **Open Learning State** to restore the PDF, unfinished reading, conversations, submitted activities, citations, practice, reviews and approved records. Unsaved control changes and connection settings stay out of the file. Keep exports private because they contain the book and your learning history.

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

See the [current verification record](autodidaction-glossary-harness/reports/validation-results.md) and [earlier build log](phase2_harness/harness/build-log.md). Local screenshots live under `artifacts/`.

The production smoke test uses the current `dist/` output, so run `npm run build` first when invoking it separately. `npm run check` handles this order automatically. To use the built application locally, run `npm run build` followed by `npm run preview`.

## Storage

Subjects use a separate IndexedDB database, `autodidaction-subjects`, version 1. Adding a textbook captures an independent copy. Clearing the textbook library leaves subject captures in place. [Export and recovery instructions](autodidaction-glossary-harness/reports/desktop-guide.md#models-privacy-and-recovery) describe deletion, missing sources and which records travel in each file.

Standalone textbooks use the IndexedDB database `autodidaction`, schema version 1. The source PDF is stored as a Blob, so a refresh restores it without local-file permissions. Reader position and learning records are plain validated data, separate from PDF.js objects. Books are identified by their SHA-256-derived UUID rather than a file path; reopening the same PDF resumes that book. A failed file open preserves the current book. Browser storage is subject to the browser's quota and clearing policies, so save portable bundles for durable backups.

## Portable learning files

**Save Learning State** downloads a ZIP document with the `.autodidaction` extension. **Open Learning State** validates a candidate before replacing the active book's working state. The file contains the original PDF, Source Map, full chat JSONL, preferences, learning notes, reviews, original highlight image assets, and reader/history metadata. An import is a replacement, not a merge. Credentials are never part of a learning file.

The original 0.1.0 structure is defined in `phase2_harness/harness/build/03-bundle.md`. Optional versioned practice and reading records live in `metadata/history.json`. Proposals, activity parts, submissions and search evidence travel with their messages in `learning/chat.jsonl`. This app reads legacy files without those fields. Older builds may reject extended files. Opening the file after clearing browser working state requires no account and no original local PDF.

## Source Maps

AutoDidaction uses a PDF's embedded outline when available. **Load Source Map** attaches validated prepared JSON containing metadata, page count, nested sections, and lexical index entries. The deterministic example is `phase2_harness/harness/fixtures/basic-book/expected-source-map.json`. Index lookup is exact/substring text matching; it does not create embeddings or a generated curriculum. Application page numbers are PDF pages starting at 1.

## Tutor providers

Open a textbook and expand **Models** → **Choose tutor connection**. The offline mock is selected on launch. Choose an AI provider, enter its model and connection details, then choose **Test Connection** or **Use Provider**. Testing makes one small text request with synthetic context and may consume provider usage. It does not send your book, change the active tutor, or add a chat message. It does not verify vision. Use Provider applies the settings without making an extra inference request.

| Provider | Setup and behavior |
| --- | --- |
| Sign in with ChatGPT | Open the app on 127.0.0.1, sign in or select a saved registration, and choose an available model. Uses the existing ChatGPT plan authorization and streaming Responses API. |
| OpenAI API | Enter an API key and model ID. You may instead explicitly select an existing server-side `OPENAI_API_KEY`. Uses streaming Responses with JSON output. |
| Claude API | Enter an Anthropic API key and model ID. Uses the Messages API with top-level instructions and base64 image blocks. |
| Gemini API | Enter a Gemini Developer API key from Google AI Studio and a model ID. Uses the official `@google/genai` SDK's Interactions API with JSON output and storage disabled. |
| Custom / Local OpenAI-compatible API | Enter a base URL such as `http://127.0.0.1:1234/v1` and the server's model ID. No Authorization header is sent when the key is blank. |

Custom servers receive a nonstreaming POST to `<base URL>/chat/completions` with system and user messages. Include the API prefix in the URL, e.g. `/v1`. This works with servers that implement the common Chat Completions format, including compatible configurations of LM Studio, llama.cpp, vLLM and Ollama. Use HTTP on loopback or HTTPS for remote connections. Embedded credentials, query strings, fragments and redirects are rejected. Requests go through the same-origin local runtime so the browser does not need CORS access to the model server. Use `npm run dev` or `npm run preview` locally. A static HTTPS deployment alone cannot provide this local service. Custom requests allow five minutes for slow inference and cold starts. Cloud inference has a two-minute timeout.

Set **Model supports page and highlight images** according to the model. It starts off for custom servers. Text-only models receive extracted text and relevant context without image bytes. Image inspection requires a vision model. Claude and compatible servers use prompted JSON and can return ordinary prose. Enable **Model supports function calls and tool results** only for a tool-capable route. This permits typed activities and section mapping. The text test alone cannot verify tools or images. Every provider uses the same validator for proposals. Accepted changes always require scoped learner authorization.

The selected provider receives relevant recent conversation (including earlier providers' replies), textbook context and selected learning records on subsequent requests. Switching preserves the same book and learning state. No provider receives another provider's keys. There is no automated billing fallback. A request already sent can finish on its original provider. A queued question interrupted by a switch requires an explicit retry.

### Optional document extraction

Under **Models** → **Document extraction**, use the primary tutor or enter a separate OpenAI-compatible Chat Completions root, model and optional key. Choose OCR for transcription or vision for visual interpretation. **Test extraction** uses a synthetic image and can consume credits. **Apply extraction** changes the route. Merely turning pages does not run OCR. For an extraction request the configured endpoint may receive original page or crop pixels. Relevant derived evidence can then go to the primary tutor. Check uncertain readings against the PDF. **Clear extraction cache** clears temporary results, leaving saved records intact.

### Optional web search

Search starts off. Under **Models** → **Web search**, choose a documented native OpenAI or Claude API model, or configure independent Brave Search with a plan permitting storage of evidence in portable files. Delegated ChatGPT, Gemini, compatible servers and the mock have no native search adapter here. Independent search requires a tutor configured for tools. **Test search** sends a sample query and can use service credits. **Apply search** selects a route without a lookup.

Send **Search web for vector addition geometry**. Review and edit the short public query, then choose **Confirm search**. Only the approved topic goes to retrieval. Keep personal details and book passages out of the query. Automatic checks cannot identify every private phrase. The tutor receives the resulting evidence with relevant study context. Each lookup can incur charges. Saved references are historical, with the retrieval date and attribution. Opening an external link contacts its site. No search is repeated on restore.

### Local credentials

New keys are entered through a masked field and sent in a same-origin POST to the loopback server for testing or selection. The field clears on activation or provider change. These keys are kept only in process memory and sent to the selected endpoint for authentication. The browser holds a temporary session handle. Switching releases the previous session. Abandoned sessions expire after 12 hours of inactivity or when the server stops. A page reload returns to offline mode and requires re-entering a manually supplied key. Keys can be seen by someone inspecting the local process or the settings request in browser developer tools. This is not an OS keychain. Do not put secrets in model names, URLs, chat, or variables prefixed with `VITE_`.

Existing ChatGPT sign-in credentials continue to use the local runtime's owner-only file in `.autodidaction-private/` (directory 0700, file 0600, unencrypted on disk, ignored by Git and denied by the server). Session handles, keys and sign-in credentials stay outside learning records and exports. Saved subject generation jobs retain the provider label, model and a hash of the route. Automated tests simulate cloud services and run a real loopback HTTP server for local inference. They require no paid API keys.

## Conversation and memory

The full chat transcript is durable evidence. Tutor requests use a bounded recent subset plus relevant source and memory; reducing prompt context never deletes the archive. A failed call retains its user message and offers **Retry answer**. Assistant replies identify the user message they answer so retries remain idempotent after refresh. Ordinary chat does not create preferences, notes, reviews, or highlights.

Preferences are explicit, editable tutoring instructions. Create them in chat and inspect, edit or delete them in **Notes**. They persist and enter subsequent tutor requests. Empty or exact duplicate preferences are rejected. Editing or deleting one changes subsequent context, and ordinary chat never infers a preference.

## Visual highlights

Choose **Draw highlight**, drag a rectangle with a mouse, touch, or pen, then check the preview, add an optional note and confirm. Coordinates use top-left page-relative values in 0–1. The canonical crop is a PNG rendered directly from the PDF at 2× scale, independent of screen zoom and pixel density. Extracted text and optional AI descriptions supplement that image. Edits to a highlight note or description cannot replace its geometry or original crop. Deleting a highlight also removes its binary asset and detaches provenance references atomically.

Portable imports verify source/crop fingerprints and decode highlight images before replacing state; matching a file header alone is insufficient. Personal bundles are capped at 256 MiB compressed / 512 MiB expanded, with 32 MiB per JSON/JSONL section.

Learning notes are deliberate durable insights. A direct **Save a note: …** message works offline. **Draft learning note** asks for a validated proposal, shows an unsaved editable draft, and writes a note only when you choose **Save learning note**. Notes retain source-page, conversation-message, and highlight provenance; their links return to the original evidence. Ordinary conversation never creates notes automatically.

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
