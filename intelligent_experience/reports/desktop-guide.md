# Using AutoDidaction Desktop

## Open the app

At the project root use the installed dependencies or run `npm ci` from the lockfile. Use `npm run dev` and open the loopback address printed by Vite, usually [Desktop](http://127.0.0.1:5173/). For a local production preview use `npm run build` and `npm run preview`. Each origin and browser profile has its own storage. Switching ports can make a populated library look empty. Return to the previous address before doing a restore.

### Three ways to start

- Select **Open PDF** on Home and choose a document. **Textbooks** brings back the existing reader, search, Contents, highlights, notes, lessons and problems. Try the [sample book](../../phase2_harness/harness/fixtures/basic-book/fixture.pdf). You can do this without setting up a subject.
- Enter **What is a basis?** and press Enter. Shift+Enter inserts a new line. Leave **No subject** selected to ask independently. The offline mock gives examples. For individual tutoring choose the model indicator at the top.
- Use a **Continue studying** entry to resume a conversation, problem or active session. A subject’s due count and **Review** let you inspect dates and reasons before beginning. The header returns to Home. On a narrow screen use **Toggle navigation** and Escape.

### Personalize at your own pace

Use **Welcome** to save a working answer. **Study now** lets you leave. Return to **Welcome** or **Settings → Learning interview**, review the answers and select only what should be remembered. A proposed subject can reuse an existing one after review. For manual setup type a name under **Subjects**. **All tools** includes pins, goals, planning and discussions. Pinned tools can lead to reconnection if a document is missing.

**Settings → Models and usage** changes provider. A service test may spend credits. A live request can transmit the selected question, learning context or material to that service. Only authorize those operations for content you have permission to send. Model, extraction, search and language analysis are separate settings. See [provider setup](../../README.md#tutor-providers) for supported routes. The header counts observed calls in this tab for this selection. Usage, context, cost and account limits have different scopes. Unsupported allowance and reset values stay unknown.

**Settings → Teaching defaults** lets you select Global or one subject. Choose a component, compare effective wording with its fixed rules and apply it. Reset a fragment to inherit its default or reopen an earlier revision and apply it. A preset transfers editable wording only. Review that wording for personal information before sharing. Teaching changes do not grant access to files, enable tools or authorize writes.

## Study and practice

1. Under **Subjects**, create Spanish and add an article. Try “Tengo tiempo para leer.” In **Prepare**, analyze the passage and inspect the form. Approve only the intended familiarity change. Add “Ayer tuve tiempo para leer. Hablamos por teléfono. Ayer hablamos por teléfono.” Inspect *tuve* in context. You can decline it, register a form or save the sentence. These are separate choices.
2. Use **Cards → Generate from study material**, select a saved sentence and review a draft before approving cards. You can also write your own cards. **Practice → Flashcards** opens the deck. Choose the prompt side and standard, typed or matching practice, then **Open practice → Begin practice**. Matching requires enough distinct pairs. Timed boards continue in the background. Zen removes the deadline. **Focus on practice** frees the reading area. Stop before replacing a session. Reload preserves saved events, and can drop an unfinished board.
3. For a proof choose **All tools → Work a problem**. Enter a self-contained question without a solution, start, write a draft and choose **Discuss this attempt**. In Chats, **Branch here** on the question before a hint. Select independent context, inspect the selection and send the new approach. **Return to attempt** restores your work. **Link a diagram** uses a concept and a verified source location. Mark help honestly, enter a review reason if desired, then submit. **Review → Inspect saved problem** shows the submission. A deliberate retry creates its own attempt.
4. **Knowledge** and the subject’s Concepts, Bank, Notes and Evidence views link skills, occurrences and corrections. If two saved sentences are eligible, **Compare two examples** lets you select both before a request. Opening the result starts an unsent draft.

## Choose what the tutor may use

**Chats** supports searching, branches, drafts and archived conversations. Archiving and allowing retrieval are separate. Inspect shared history and deletion consequences before removing a conversation. A shared prefix can still be visible from a branch. Use **No prior learning** to keep previous learning out of the question. Use **Linked learning** deliberately for eligible subject records. A selected passage is still an explicit input. Inspect the context first.

**Learning state** distinguishes imported bytes, current portable size, estimated browser storage and connected originals. A thread’s projected size counts its visible prefix. The unique total counts each stored message once. Open a note to review recorded evidence, correct the text or exclude it. An interpretation requires explicit approval. Correct evidence before requesting a new inference.

**Refresh** shows scope, model, possible transmissions and a request ceiling. Quick checks eligible events, goals and suggested tools. Standard may also inspect current statements and propose interpretations. Choose subjects and run only the intended pass. On interruption check each subject and resume changed work. The optional **Refresh a chat separately** uses the chosen thread’s permission settings and offers a context preview. You decide whether to use it. Pin, pause, dismiss and browse insights manually. Reduced motion stops rotation.

## Save, restore and recover

Keep original files and authored Source Maps separately. **Learning state → Save library** and **Sources → Export library** create a portable history. It can include sensitive writing, highlights, selected sentences, cards and conversations. Inspect bulk-text warnings before accepting omissions. A transfer can be blocked if excerpts would reconstruct the article. Keep the working copy and shorten deliberate excerpts before retrying.

- For an old file use **Sources → Import learning file**, inspect the preview and select **Recover original** for each embedded file you need. Retain the original archive. Choose **Open as separate library** when ready. Use **Return to previous library** to go back.
- After an interruption reopen the same address and profile. Inspect the active subjects and book counts first. Return to the previous library if needed. If the import never became active, resolve storage or format errors and reopen the unchanged input. A stale preview needs a fresh inspection.
- For a missing original, try saved cards or a saved problem. For the original passage choose **Connect files** or **Connect folder**. Session files must match the recorded edition. A renamed copy works. If content has changed, keep the new edition separate. The optional loopback root is granted by the person starting the service with `AUTODIDACTION_LIBRARY_ROOT="/absolute/folder" npm run dev`. Use **Sources → Server folder → Scan server folder**. Browser file selection works independently.
- Reopen the original source to rebuild any needed analysis. Older unfinished online PDF jobs may need a new preview after the prompt revision change. Approved cards remain available. See [migration and rollback](migration.md) for version details.

## Inspect the architecture

Choose **Explorer** in the navigation rail. Start with the Spanish or proof walkthrough and switch among Experience, Knowledge and Intelligence. Inspect code references and follow the same action across views. Walkthroughs use synthetic data. In Settings, detailed tracing is opt-in. Stop recording and inspect the redacted file before opening it in the viewer. Clear each surface separately. Delete downloaded copies yourself if you no longer need them. See [explorer checks](explorer.md).

