# Basic Book Fixture

## Purpose
Canonical deterministic synthetic textbook fixture for M1–M11.

## Identity
Title: `A Tiny Guide to Vectors and Linear Independence`

Author: `AutoDidaction Test Fixture`

Provenance: synthetic test document created for AutoDidaction.

Target length: 10 pages. Application/printed page numbers are 1-based and match.

## Page plan

1. Cover — title/subtitle/test-fixture notice.
2. Table of Contents — Vectors 3; Linear Combinations 4; Span 5; Linear Independence 6; Geometric Interpretation 8; Short Practice 9; Index 10.
3. Vectors — ordered collection, `[v1,v2]`, arrow diagram.
4. Linear Combinations — definition, `a v1 + b v2`, example `[1,0]`, `[0,1]`, `[2,3]`.
5. Span — all linear combinations, nonparallel vectors spanning a plane, diagram.
6. Linear Independence — canonical E2E page. Definition `a v1 + b v2 = 0` implies `a=0 and b=0`, redundancy/scalar-multiple explanation, dependent example.
7. A Dependent Pair — `[1,2]`, `[2,4]`, same direction, `2v1-v2=0`, collinear diagram.
8. Geometric Interpretation — independent nonparallel vs dependent collinear vectors.
9. Short Practice — three exercises, no solutions.
10. Index — deterministic entries.

## Canonical fixture facts

```text
E2E page = 6
E2E section = Linear Independence (pages 6–7)
index “linear independence” = [6,7,9]
index “span” = [5]
text highlight = page 4 linear-combination definition
visual highlight = page 6 boxed zero-coefficient condition
preference = Use geometric explanations before symbolic ones.
highlight note = This is the part I kept confusing with the definition above.
```

## Canonical learning note proposal
Title: `Why zero coefficients matter`

Draft body: `Linear independence means that the zero vector can be produced only by choosing zero for every coefficient. A nonzero solution would show that one vector is redundant with the others.`

E2E should edit the second sentence so user edits become canonical.

## Canonical review
Initial proposal: topic `Linear independence`, priority `0.82`, reason `The distinction between zero coefficients and vector redundancy required additional explanation.`, source pages `[6]`.

Fixed clock: `2026-01-15T12:00:00.000Z`; expected next review `2026-01-16T12:00:00.000Z`.

Reassessment on `2026-01-16T12:00:00.000Z`: priority `0.45`, reason `The geometric interpretation is now clear, but the formal definition should be revisited once more.`; expected next review `2026-01-23T12:00:00.000Z`.

## Generation/finalization
Generate with repository-local deterministic primitives, inspect visually, verify selectable text, compute SHA-256, measure normalized highlight regions, update JSON expectations, validate, then commit `fixture.pdf` as canonical. Do not invent hash/size before generation.

## Finalized fixture evidence (2026-12-05)

- Canonical PDF: 10 pages, 612 × 792 PDF points, 12,273 bytes.
- SHA-256: `6be03727424acc012dbdba65f977d7845dfa55123bf8b9bd51fd4967a7099cfa`.
- Repeating generation produces identical bytes. All 10 pages were rendered and visually inspected; all expected text fragments were verified with PDF.js.
- The initial candidate Page 4 rectangle missed the first definition line. Actual PDF.js baselines are 686 and 667; corrected PDF rectangle is `(58, 658, 500, 44)`.
- The initial candidate Page 6 rectangle was 15 points too low. The generated box is `(150, 535, 312, 124)`; canonical crop `(148, 533, 316, 128)` adds two points of padding to retain its border.
- The generated font uses plain `v1` and `v2`, not Unicode subscripts. Expected visual text now matches the actual PDF. This region is selectable text, so `textExtractionMaySucceed` is true; the required no-extracted-text highlight case remains independent and valid.
- Normalized crop coordinates were checked through PDF.js viewport conversion at scales 1 and 2. The crops were rendered by PDF.js at scale 2 and inspected for complete, legible content.
- Evidence artifacts: repository-root `artifacts/fixture/contact-sheet.png`, `textHighlight.png`, `visualHighlight.png`, `optionalGeometricHighlight.png`, `verification.json`, and `measurement.txt`.
- `validate-fixture.ts` now fails unresolved measurements/hashes and validates actual PDF.js text and crop coverage, positive in-bounds rectangles, TOC nesting, and index pages. No assertion was weakened.

The generator has not changed. Corrections reconcile candidate measurements with the actual generated source, as required by the fixture workflow; no architectural decision changed.
