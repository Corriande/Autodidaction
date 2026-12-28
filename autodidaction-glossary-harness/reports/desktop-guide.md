# Study across books and articles

A textbook can still be your whole workspace. Choose **Subjects** when you want to connect sources, collect vocabulary or practice cards. **Textbooks** returns to the single-book reader.

## Start Desktop

Use a standalone Node 24 LTS installation with npm and a modern browser. The clean install and build were verified using Node 24.11.1. From the repository root on a new checkout, run the following commands.

```sh
npm ci
npm run dev -- --port 5173 --strictPort
```

Open [Desktop](http://127.0.0.1:5173/). Keep that origin for the same local library. Localhost, 127.0.0.1, different ports and separate browser profiles can have different IndexedDB stores. Vite serves the app and the local provider routes together. The repository's static Pages site is the architecture guide. For a local production check use `npm run build` followed by `npm run preview`.

To try an existing file, choose **Open Learning State** on the textbook screen. The [legacy example](../../phase2_harness/harness/fixtures/legacy.autodidaction) opens on page 6. A conflicting history for the same book prompts for confirmation. Cancelling keeps the current book. Accepting starts a backup download before replacement. Check the download before relying on it. Use separate subject captures to keep both histories.

## Connect two sources

1. Open a textbook. Choose **Subjects**, enter a new subject name and select **Create subject**. Use **Add open textbook** to capture a separate copy of that book and its study history. The original stays independent.
2. Open **Concepts**, name the concept and include the current passage. In **Notes**, write an observation such as “I recognize a picture of independence but get stuck setting up a proof.” Choose the concept and check the preview before approving. You can also adopt selected existing textbook notes.
3. In **Sources**, add a second PDF or learning file. Find the related page and link it to the same concept. Ask the subject tutor for a hint. Expand **Why this suggestion?** to inspect the relevant observations. **Open evidence** visits the original page and **Back to passage** returns to the problem.
4. Correct an observation in **Notes**. The next request uses its current wording. Disable **Use linked learning** to omit automatic personal retrieval in the subject tutor. This choice lasts for the tab. The chosen tutor can still receive the question, the source title and the selection or current PDF page excerpt. Turn linked learning back on before using the local planning and reading shortcuts below. While it is off, use the **Review** and **Prepare** panels directly. Analysis in Prepare still uses the chosen route. A new question replaces the previous reply. A reply becomes a subject observation only through a separate approval.
5. Use **Goals** to link a study objective to concepts. **Review** lets you plan a skill and inspect due dates, even with no source open. Asking “What should I practice next, and why?” inspects local evidence without starting an exercise.

## Prepare a reading

In **Sources → Add article**, paste text or preview a public HTTPS article. Cross-origin permission is required. Leave out logins, query strings and fragments. Review the extracted title, author and body before saving. For blocked or complex pages, paste the material you are authorized to use. New captures have separate identities.

Try these two passages in a Spanish subject.

> Quiero hablar con mi vecina. Cuando era niño, jugaba en el parque. Encontré una brújula en el cajón.

> De pequeños, hablábamos todos los días. Hablamos por teléfono. Ayer hablamos por teléfono. Me di cuenta de que faltaba algo. Antes jugaba aquí cada tarde. Se sentó en un banco del parque.

1. Ask “Prepare me to read this article” or choose **Prepare**. Check the language code (`es` for Spanish, `ja` for Japanese) and route. Choose **Analyze passage**. Coverage and retries are visible. You can read without analysis.
2. Expand an occurrence of *hablar* in the first article and choose **Familiar lemma only**. On a different occurrence, choose **Save sentence only** for an example. You can link concepts or add a translation. Each occurrence accepts one action at a time. Declining *brújula* hides that suggestion for the current preview. Review and approve the selected changes.
3. Prepare the second article. The familiar *hablar* entry can coexist with an unregistered *hablábamos*. Ask “Show only unfamiliar conjugations.” Expand more suggestions to see individual locations. An ambiguous *hablamos* may allow several readings. A correction can apply to just the selected occurrence.
4. Select a sentence to discuss it, toggle **Show annotations** to read without assistance, or inspect and edit saved entries in **Bank**. Model guesses, registration, recognition and producing a form from memory are different kinds of information.

## Cards, practice and evidence

**Cards → Write a card** works without a source. The two sides support text, formulas and a small PNG or WebP picture with a description. Add deck names separated by commas. To work from existing material, choose **Generate** or **Draft cards** below a reply. Check both sides, supporting excerpts and destination. Accepted alternatives belong to the side being tested. An edited card receives a new revision.

For a whole book, choose PDF pages, confirm the route and create the preview. Inspect page coverage, edit or decline proposals and approve selected rows. Resume or retry explicitly. Protected pages and pages lacking usable text can be skipped. Already approved cards persist. There is no background generation on import.

- **Standard** shows one side, lets you reveal the other and records a self-rating. Open a linked passage and return to practice. Asking for an explanation is separate from rating.
- **Matching** needs four unambiguous pairs. Swap the columns if desired. A timed countdown continues in the background. Zen continues with new boards until you stop. Only resolved pairs count.
- **Typed recall** initially shows the back. Accents matter and case does not. Punctuation and spaces are supplied. Hints expose the outer letters. A wrong letter keeps the prefix and adds an error. Paste and hints count as assistance. Switch accepted spellings explicitly if the lengths differ.

Submitted activities save evidence locally. **Evidence** separates results by skill and direction, shows earlier card revisions and offers review dates. Approve a proposal to change the schedule. A mixed session can combine a card with an available textbook question. Save a draft to resume. Opening a review, discussing an answer or flipping a card alone cannot establish mastery.

## Models, privacy and recovery

The default offline mock offers reproducible examples and basic word splitting. Its coverage is intentionally limited. For general analysis choose a model in **Models**. See [provider settings](../../README.md#tutor-providers) for ChatGPT, API keys and compatible local servers. A remote route can receive the excerpts and approved evidence selected for that request. Provider usage and charges depend on the connection. Local card moves need no model.

The optional NLP route under **Models → Language analysis** applies to extraction in this tab only. It receives language and text. Use a trusted endpoint supporting the [documented JSON and browser contract](analysis-contract.md). The app reports failure on that route. Choose **Use selected tutor** to switch back. Clearing temporary analysis or reloading can require fresh inference.

| Action | What is retained |
| --- | --- |
| Export textbook | The captured PDF, its original history and assets in a single `.autodidaction` file. Later subject changes stay separate. |
| Export subject | A `.subject` package including source snapshots, notes, vocabulary, cards, drafts and practice history. Withheld sources block full export. |
| Bank → Export vocabulary | A separate `.subject` file with vocabulary, grammar, corrected occurrences, independent review plans and checked examples. Original articles and books are omitted. |
| Import subject | Validates before saving. Repeated import is safe. Divergent histories offer a separate copy. |
| Withhold | Keeps the source locally while removing access to its passages and linked observations. Allow restores access. |
| Remove | Removes the captured source body, unfinished generation jobs and mixed session for it. Retained quotations, cards and notes can still contain excerpts. Missing references stay unavailable. |
| Clear local data | Erasing practice also deletes linked reviews and dependent records listed in the confirmation. Erasing all subjects leaves standalone books separate. Erase subject affects one workspace. |

Keep exports private. They are readable archives and can include sensitive material. The files omit credentials and raw endpoint settings. Saved PDF generation jobs can identify the provider and model and include a hash of the route. Deleting a local record cannot erase an older download. Keep a known-good export outside browser storage. For a storage error, preserve that copy and avoid clearing the profile. Free space or reduce large attachments and retry. On a conflict, inspect the latest revision before approving again. For a damaged transfer, reopen the previous local record and retry with an intact copy.
