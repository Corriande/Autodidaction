# M4 — Source Map

## Purpose
Implement lightweight authored/source-derived book structure without replacing the textbook with a generated curriculum.

## SourceMap
Contains book ID/metadata/pageCount, TOC hierarchy, and index entries.

### TOCNode
Stable ID, title, pageStart, pageEnd, children.

### IndexEntry
Stable ID, term, page references, optional subentries.

Use 1-based application PDF page numbers and distinguish printed pagination if ever needed.

## Creation priority
1. embedded PDF outline;
2. prepared Source Map JSON;
3. book-specific parser;
4. manual fixture Source Map.

No universal index parser required.

## Services
Provide functions such as:
- `getSourceMap`
- `lookupIndexTerm`
- `getTOCNode`
- `getSectionForPage`
- `getTOCNeighborhood`
- `getPagesForIndexTerm`

## Lookup
Use simple deterministic normalization: trim/case-fold exact matching plus simple prefix/substring partial search. No embeddings or semantic search.

## Page→section
Return the most specific matching TOC section and useful neighboring structure.

## Provenance
Record how a Source Map was produced. Keep learner state completely separate.

## Persistence/bundle
Store in IndexedDB and `source/source-map.json` and verify round trip.

## Tests
Fixture exact/partial index lookup, page→section, nested TOC behavior, book identity, persistence, and bundle restoration.

## Acceptance
Source structure is available to reader/tutor without any AI dependency and all checks pass.
