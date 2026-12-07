# M8 — Highlights

## Purpose
Implement learner-created rectangular source highlights whose original visual crop remains canonical and portable.

## Required outcome
The learner can select a rectangular PDF region, store normalized page coordinates, preserve a binary crop, add optional text/AI description/user note, restore overlays across zoom/refresh/bundle import, and explicitly send a selected highlight to the tutor.

## Highlight model

```ts
interface Highlight {
  id: string;
  bookId: string;
  pageNumber: number;
  region: { x: number; y: number; width: number; height: number };
  assetId: string;
  extractedText?: string;
  aiDescription?: string;
  userNote?: string;
  createdAt: string;
  updatedAt: string;
}
```

Coordinates use top-left-origin normalized 0..1 page space and must be independent of viewport, DPR, and zoom. One highlight belongs to exactly one page. Reject zero/negligible regions and clip/cancel out-of-page drags.

Use explicit highlight mode so ordinary text selection remains available. Support pointer and touch interaction.

## Canonical crop
Generate the crop from a PDF.js page render at sufficient resolution, not a screenshot of surrounding UI. Prefer WebP when reliable; PNG is acceptable. Preserve legibility of equations. Store binary Blob separately from JSON metadata and create metadata+asset transactionally.

The hierarchy is:

```text
original PDF
→ original crop
→ extracted text / AI description
```

Never replace source with an AI reconstruction.

## Optional representations
Extract text from intersecting PDF text items when practical; do not require OCR. Empty extraction is valid for diagrams/equations.

AI description must be explicit/optional, marked as derived, and may fail without invalidating the highlight. It never changes page/geometry/crop.

## Overlay and management
Render overlay from normalized coordinates so it survives zoom/resize. Provide inspection UI for crop/page/text/description/note, edit user note, and delete metadata+asset without orphans.

## Bundle
Store metadata in `highlights/highlights.json` and assets under `highlights/assets/`. Import validates page ranges, normalized geometry, unique IDs, and required asset existence. Binary asset must survive export→clear IndexedDB→import.

## Tutor
Provide `getHighlightsForPage`, direct highlight retrieval, and an explicit “Ask tutor about highlight” path including page/crop/text/description/note as applicable. Never send all highlights automatically.

## Tests
Validate coordinate conversion/clipping/minimum area, crop creation, transactional persistence, exact/equivalent binary round trip, note edit, delete cleanup, optional text extraction, optional AI description, tutor selected-highlight context, zoom alignment, refresh restoration, bundle restoration, desktop/mobile selection.

## Acceptance
Do not mark M8 complete if only coordinates restore. The original visual crop must survive persistence and bundle restoration. Run tests/typecheck/lint/build and record evidence.
