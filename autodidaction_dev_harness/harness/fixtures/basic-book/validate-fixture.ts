import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { PDFDocument } from "pdf-lib";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

const ROOT = resolve(process.cwd(), "harness/fixtures/basic-book");
const json = async (name: string) => JSON.parse(await readFile(resolve(ROOT, name), "utf8"));
const errors: string[] = [];
const fail = (message: string) => errors.push(message);
const inRange = (n: number) => Number.isInteger(n) && n >= 1 && n <= 10;
interface Node { id: string; title: string; pageStart: number; pageEnd: number; children: Node[] }
interface Entry { id: string; term: string; pages: number[]; subentries: Entry[] }

async function main() {
  const bytes = await readFile(resolve(ROOT, "fixture.pdf"));
  const [metadata, textExpectations, sourceMap, highlights, mock] = await Promise.all([
    json("expected-metadata.json"), json("expected-page-text.json"), json("expected-source-map.json"),
    json("highlight-regions.json"), json("mock-tutor-responses.json"),
  ]);
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
  if (pdf.getPageCount() !== 10) fail(`PDF page count ${pdf.getPageCount()} != 10`);
  if (metadata.pageCount !== 10 || sourceMap.pageCount !== 10) fail("Metadata/Source Map page count drift");
  if (metadata.sha256 !== sha256) fail("SHA-256 missing or mismatched");
  if (metadata.byteSize !== bytes.length) fail("byteSize missing or mismatched");
  for (const page of pdf.getPages()) if (page.getWidth() !== 612 || page.getHeight() !== 792) fail("Page dimensions drift");

  const nodes: Node[] = [];
  const walk = (items: Node[]) => items.forEach(node => { nodes.push(node); walk(node.children || []); });
  walk(sourceMap.toc);
  const ids = new Set<string>();
  for (const node of nodes) {
    if (ids.has(node.id)) fail(`Duplicate TOC id ${node.id}`);
    ids.add(node.id);
    if (!inRange(node.pageStart) || !inRange(node.pageEnd) || node.pageStart > node.pageEnd) fail(`Invalid TOC range ${node.id}`);
    for (const child of node.children || []) if (child.pageStart < node.pageStart || child.pageEnd > node.pageEnd) fail(`Child outside parent ${child.id}`);
  }
  const independence = nodes.find(node => node.title === "Linear Independence");
  if (!independence || independence.pageStart !== 6 || independence.pageEnd !== 7) fail("Canonical Linear Independence section drift");
  const entries: Entry[] = [];
  const walkIndex = (items: Entry[]) => items.forEach(entry => { entries.push(entry); walkIndex(entry.subentries || []); });
  walkIndex(sourceMap.index);
  const indexIds = new Set<string>();
  for (const entry of entries) {
    if (indexIds.has(entry.id)) fail(`Duplicate index id ${entry.id}`);
    indexIds.add(entry.id);
    if (!entry.pages.length || entry.pages.some(page => !inRange(page))) fail(`Invalid index pages ${entry.id}`);
  }
  for (const [term, pages] of Object.entries({ "linear independence": [6, 7, 9], span: [5] })) {
    const entry = entries.find(item => item.term === term);
    if (!entry || JSON.stringify(entry.pages) !== JSON.stringify(pages)) fail(`Index drift: ${term}`);
  }
  if (highlights.coordinateSystem.origin !== "top-left" || highlights.coordinateSystem.units !== "normalized-page-coordinates") fail("Highlight coordinate convention drift");
  if (!highlights.measurementStatus.fixturePdfGenerated || !highlights.measurementStatus.coordinatesMeasured) fail("Fixture measurements must be finalized before acceptance");
  if (highlights.measurementStatus.measuredAgainstPdfSha256 !== sha256) fail("Measured highlight SHA mismatch");

  // Exercise the actual reader dependency rather than checking fixture JSON alone.
  const task = getDocument({ data: new Uint8Array(bytes), useSystemFonts: true });
  try {
    const document = await task.promise;
    for (let pageNumber = 1; pageNumber <= 10; pageNumber++) {
      const fragments = textExpectations[String(pageNumber)];
      if (!Array.isArray(fragments) || !fragments.length) { fail(`Missing page-text fragments for ${pageNumber}`); continue; }
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent();
      const text = content.items.filter(item => "str" in item).map(item => item.str).join(" ").replace(/\s+/g, " ");
      for (const fragment of fragments) if (!text.includes(fragment)) fail(`Page ${pageNumber} missing text: ${fragment}`);
    }
    for (const name of ["textHighlight", "visualHighlight", "optionalGeometricHighlight"]) {
      const highlight = highlights[name];
      if (!highlight || !inRange(highlight.pageNumber)) { fail(`Invalid ${name} page`); continue; }
      const { x, y, width, height } = highlight.region;
      const values = [x, y, width, height];
      if (!values.every(value => typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1) || width <= 0 || height <= 0 || x + width > 1 || y + height > 1) { fail(`Invalid measured region ${name}`); continue; }
      const page = await document.getPage(highlight.pageNumber);
      const content = await page.getTextContent();
      for (const scale of [1, 2]) {
        const viewport = page.getViewport({ scale });
        const extracted = content.items.filter(item => "str" in item).filter(item => {
          const [sx, sy] = viewport.convertToViewportPoint(item.transform[4], item.transform[5]);
          return sx >= x * viewport.width && sx <= (x + width) * viewport.width && sy >= y * viewport.height && sy <= (y + height) * viewport.height;
        }).map(item => item.str).join(" ").replace(/\s+/g, " ");
        for (const fragment of highlight.expectedTextFragments ?? highlight.expectedVisualContent ?? []) {
          if (!extracted.includes(fragment)) fail(`${name} misses ${fragment} at scale ${scale}`);
        }
      }
    }
  } finally { await task.destroy(); }
  for (const key of ["pageExplanation", "followUpQuestion", "preferenceAwareExplanation", "highlightQuestion", "learningNoteProposal", "reviewProposal", "reviewSession", "reviewReassessment", "continuationAfterImport", "providerFailure"]) {
    if (!(key in mock.scenarios)) fail(`Missing mock scenario ${key}`);
  }
  console.log(JSON.stringify({ fixture: "basic-book", pdf: { pageCount: pdf.getPageCount(), byteSize: bytes.length, sha256 }, verifiedTextPages: 10, verifiedCropScales: [1, 2], warnings: [], errors }, null, 2));
  if (errors.length) { console.error(`Fixture validation FAILED with ${errors.length} error(s).`); process.exitCode = 1; }
  else console.log("Fixture validation PASS.");
}
main().catch(error => { console.error(error); process.exitCode = 1; });
