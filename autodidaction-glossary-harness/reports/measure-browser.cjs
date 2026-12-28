const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const posts = [];
    p.on('request', (request) => {
      if (request.method() === 'POST') posts.push(request.method());
    });
    await p.goto('http://127.0.0.1:5173/');
    await p.getByRole('button', { name: 'Subjects', exact: true }).click();
    await p.getByLabel('New subject name').waitFor();
    const result = await p.evaluate(async () => {
      const { newSubject } = await import('/src/subjects/model.ts');
      const { captureText } = await import('/src/subjects/article.ts');
      const { nameConcept, approveNote, previewNote } = await import('/src/subjects/concepts.ts');
      const { saveSubject, exportSubject, importSubject, eraseSubject } =
        await import('/src/subjects/store.ts');
      const { register } = await import('/src/subjects/lexicon.ts');
      const { analyze } = await import('/src/subjects/analysis.ts');
      const { findings, approveBatch, batch } = await import('/src/subjects/preparation.ts');
      const s = newSubject('Scale check');
      for (let i = 0; i < 2000; i++) {
        const term = 'synthetic_' + i;
        const id = nameConcept(s, term, []).id;
        s.lexicon.push({
          concept: id,
          language: 'es',
          lemma: term,
          kind: 'lemma',
          forms: [],
          familiar: true,
        });
        approveNote(
          s,
          previewNote(s, { kind: 'learner', concept: id, text: 'Private unrelated fixture ' + i }),
        );
      }
      const t = await captureText(
        'New reading',
        'De pequeños, hablábamos todos los días. Hablamos por teléfono. Ayer hablamos por teléfono. Me di cuenta de que faltaba algo. Antes jugaba aquí cada tarde. El desenlace sorprendió al público. Se sentó en un banco del parque.',
      );
      s.sources.push(t);
      register(
        s,
        'es',
        { surface: 'hablar', lemma: 'hablar', start: 0, end: 6, grammar: [], alternatives: [] },
        undefined,
        'familiar',
      );
      const initial = await saveSubject(s, 0);
      const { items, failed } = await analyze(
        t.text,
        'es',
        t.version,
        new AbortController().signal,
        () => {},
      );
      const record = {};
      let time = performance.now();
      const rows = findings(initial, t, t.text, 1, 'es', items);
      const hit = rows.find((r) => r.item.surface === 'hablábamos');
      if (!hit?.match.familiar || !hit?.conjugation)
        throw Error('missing required personal context');
      const mark = (name) => {
        record[name] = Math.round((performance.now() - time) * 10) / 10;
        time = performance.now();
      };
      mark('lookup');
      approveBatch(
        initial,
        batch(initial, 'es', [{ hit, mode: 'study', edited: hit.item, links: [], comment: '' }]),
      );
      const next = await saveSubject(initial, initial.rev);
      mark('batch');
      const bytes = await exportSubject(next);
      mark('export');
      await eraseSubject(next);
      time = performance.now();
      const restored = await importSubject(bytes);
      mark('restore');
      return {
        ms: record,
        errors: failed.length,
        notes: restored.notes.length,
        entries: restored.lexicon.length,
        occurrences: restored.occurrences.length,
        bytes: bytes.byteLength,
      };
    });
    assert.equal(result.errors, 0);
    assert.equal(result.notes, 2000);
    assert.equal(result.entries, 2002);
    assert.equal(result.occurrences, 1);
    assert.equal(posts.length, 0);
    console.log('Chrome ' + browser.version(), JSON.stringify(result));
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
