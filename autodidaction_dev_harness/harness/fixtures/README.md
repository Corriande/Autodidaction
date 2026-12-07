# AutoDidaction Fixtures

## Purpose
Deterministic fixtures let Codex verify reader, Source Map, highlight, bundle, learning-memory, review, and end-to-end behavior without network access or the full real-world textbook.

## Recommended structure

```text
harness/fixtures/
└── basic-book/
    ├── fixture.pdf
    ├── expected-source-map.json
    ├── highlight-regions.json
    ├── expected-page-text.json
    ├── expected-metadata.json
    ├── mock-tutor-responses.json
    └── README.md
```

The primary fixture should be a small synthetic clean digital PDF with multiple sections, selectable text, equation, diagram, TOC/index structure, and deterministic highlight regions.

Automated tests must not require network, external model access, private user files, or redistribution of the real-world textbook.

Use a purpose-built synthetic PDF where possible. Store stable text fragments rather than brittle full-page extraction strings. Store Source Map expectations separately from any parser. Measure highlight coordinates against the final PDF and record SHA-256.

Review tests use a fixed clock. Invalid bundle variants should preferably be generated programmatically from a valid bundle.

Real-world manual testing may use Mike X Cohen’s *Linear Algebra: Theory, Intuition, and Code* only after confirming current licensing/usage terms.

If `fixture.pdf` changes, recompute hash, page count, measured regions, text expectations, Source Map as needed, and rerun the complete suite.
