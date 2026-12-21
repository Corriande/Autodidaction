# Basic Book Fixture Package Scripts

## Purpose
Add stable repository commands for the canonical fixture workflow:

```text
generate
↓
measure
↓
manually finalize expected metadata/regions
↓
validate
```

## Dependencies
Use `pdf-lib` as a dev dependency. Use the project’s existing TypeScript runner; `tsx` is acceptable if none exists.

## Required scripts

```json
{
  "scripts": {
    "fixture:generate": "node --import tsx harness/fixtures/basic-book/generate-fixture.ts",
    "fixture:measure": "node --import tsx harness/fixtures/basic-book/measure-fixture.ts",
    "fixture:validate": "node --import tsx harness/fixtures/basic-book/validate-fixture.ts",
    "fixture:check": "npm run fixture:validate"
  }
}
```

Do not regenerate the PDF automatically before every test. The committed `fixture.pdf` is canonical; ordinary tests consume it.

Initial/future intentional update workflow:

1. `npm run fixture:generate`
2. visually inspect all pages
3. `npm run fixture:measure`
4. verify proposed crops through the actual PDF.js coordinate pipeline
5. update `expected-metadata.json` and `highlight-regions.json`
6. set measurement status/hash
7. `npm run fixture:validate`
8. rerun affected milestone tests

CI should run `fixture:validate` so a changed PDF without updated expectations fails once finalized. Record meaningful fixture changes in the build log.

Use `node --import tsx` rather than the `tsx` CLI when a sandbox disallows the CLI's IPC listener; the TypeScript execution result is identical. The root project scripts first change into `autodidaction_dev_harness` so the fixture stays in the harness.
