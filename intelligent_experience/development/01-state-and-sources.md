# Phase 1 · Independent learning state and sources

**Entry** — WI-M04 mapping, legacy inputs, recovery strategy and fixture inventories. Consult architecture/02-state-and-sources.md, architecture/04-memory-and-context.md, R01–R07 and R10. Preserve a readable old format and keep experimental conversion disabled for real data until the phase passes.

## WI-M05 · Remove book ownership assumptions

Start with a failing case in which a saved conversation, word or problem cannot be reached until its book is open. Trace book-keyed stores, selectors and route guards. Identify which uses of book identity genuinely refer to a source occurrence. Introduce a library scope above those uses. Adapt existing identities rather than minting duplicates on every load.

Build fixture mappings for old single-book, cross-source and language histories. Preserve source and edition, locations, exercise relationships, attempts, schedule reasons, notes, crops, saved examples and existing profile exclusions. Preserve the old chat under a stable thread reference usable in phase 2. Keep a no-subject path. Reuse current indexes if they can filter by library and permission.

Prove one reusable concept can connect two occurrences and one source can serve two subjects without changing counts. Open an unclassified conversation and inspect saved practice without a connected original. Compare event IDs, not only displayed totals. Demonstrate one real read and one reversible write through the new boundary.

## WI-M06 · Source-free save path

Build a positive manifest of portable fields and required dependencies. Implement snapshot serialization and preflight inspection for all export entry points, including automated save operations that create a portable file. Keep internal working data distinct. Remove source bundling controls, old defaults and any hidden include-sources behavior. Preserve legacy readers.

Exercise R02 markers in nested transcript parts, attachment caches and source maps. Add explicit classification or recovery preview where an old full-text message combines source and notes. Prevent silently reconstituting a document through alternate fields. Keep approved excerpts and learner-created artifacts. If a required dependency cannot be represented, explain and cancel without replacing the last good file.

Show actual export size and inventory from the candidate serializer. Compare to a separate decoder and independently prepared expectations. Test concurrent edits, storage refusal and the old format’s remaining read path before making this the normal save action.

## WI-M07 · Server root and reconnect

Locate the service that can safely read server-side files. If no such route exists, add the narrowest local-only capability consistent with the installation model, keeping browser-only operation independent. Expose authorized folder configuration in Sources. Identify whether the path belongs to the server machine. Do not let an arbitrary connected browser configure a filesystem root.

Resolve relative hints within the current root. Browse nested directories, revalidate access at open, detect changed copies, prefer verified content and offer a choice for ambiguous matches. Make large scans bounded and cancelable. On a moved original return to the previously requested locator. Test R04 including root replacement during an open request. Keep catalog records when resolution fails.

## WI-M08 · Browser session access

Use the same logical resolver from a normal file chooser, multi-select and supported directory chooser. Show connection progress and individual errors. Preserve successful matches on partial failure. Never require folder selection. Offer to reconnect on Open original, full-page analysis or another action that genuinely depends on missing material. In contrast, demonstrate OFFLINE review with no chooser.

Verify that selecting a file alone does not contact a model. Inspect local and network behavior. Explain the exact point a selected operation transmits material. If a browser cannot run a local-service feature, disable only that feature with a remedy. Confirm session expiry, cancellation, duplicate names and reloading the saved library.

## WI-M09 · Rehearse and enable migration

Run two independent migrations, one from an earlier local store and another from a portable bundle. Use the exact supported version inventory. Stage, validate, preview, recover embedded originals separately, commit and restart. Repeat with an occupied target. Check identity collisions, overlapping subjects, lost acknowledgment, interrupted activation and a corrupt dependency. Test rollback to the preserved input.

Save a new state, move the recovered book, restore into CLEAN, use the saved artifacts before connecting, reconnect the verified book and check the original location. Export again. Compare the two portable inventories after accounting for declared version metadata. Ensure import does not silently merge independent learning histories or restore stale grants.

## Exit and containment

Write reports/migration.md with producer version, fixture inventory, transition map, exclusions, actual byte checks, recovery commands, failure injection results and user-facing steps. Document unsupported versions and their safe refusal. Remove obsolete write paths from production. If required migration integrity fails, retain the readable old input and hold activation. Continue only work whose dependencies are verified. Hand off stable library, source, occurrence and legacy thread identity contracts to WI-M10.
