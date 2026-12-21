# M1 — Reader

## Purpose
Implement the PDF.js reading surface and page-context primitives used by all later source-grounded features.

## Required outcome
- open a local clean digital PDF;
- render pages;
- expose page count/current page/visible pages;
- previous/next/direct navigation;
- zoom;
- extract page text;
- render a page to image/canvas/blob;
- capture selected text;
- stable `ReaderState` separate from PDF.js runtime objects;
- normalized page coordinate conversions;
- lazy `PageContext`.

## Page numbering
Application page numbers are 1-based. Convert to PDF.js indices only at the reader boundary.

## Coordinates
Normalize page-local regions as top-left-origin x/y/width/height in 0..1. Implement tested conversions among screen, page-local, and normalized coordinates.

## PageContext
Conceptually includes page number plus optional extracted text, image, and selected text. Create it lazily; do not process the entire book at startup.

## Book identity
Capture filename, size, page count, and SHA-256 when straightforward. Do not depend on local file paths.

## UI
PDF stays visually primary. Desktop and ~390px mobile layouts must remain usable.

## Error handling
Invalid files and document switching should not crash the application. Tear down old PDF.js resources correctly.

## Fixture validation
Use deterministic fixture PDF to test navigation, known page text, image rendering, and coordinate round trips.

## Acceptance
Tests must prove page bounds, state transitions, coordinate round trip, text extraction, document switching, open/nav/zoom/select, mobile layout, image rendering, and lazy performance. Run test/typecheck/lint/build and record evidence.
