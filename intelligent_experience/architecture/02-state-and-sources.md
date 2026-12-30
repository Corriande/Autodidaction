# 02 · Learning state, portability and source resolution

Design for one active library holding many subjects and sources. Preserve the actual store, schema and loader where they can meet this contract. Capture field-by-field mapping at WI-M04 before changing persisted data. Tests R01–R06 and R10 govern conversion.

## Ownership and serialization

| Boundary | Keep | Exclude from this boundary |
| --- | --- | --- |
| Portable learning state | Stable library identity, subject memberships, goals, accepted preferences about learning, conversations and prefix links, approved observations, knowledge, occurrences, attempts, reviews, history, curated excerpts, cards, notes and locators | Originals, credentials, absolute paths, connection handles, pending operations, caches, raw analysis and full-source reconstructions |
| Source library | Original documents, articles and material separately provided or explicitly recovered | Subject ownership, learner mastery and provider credentials |
| Tutor presets | Versioned editable teaching fragments, settings and optional named overrides with explicit mapping on import | Learner history, subject records, secret values, runtime grants and protected definitions |
| Installation and transient data | Authorized root, credentials, route configuration, session files, working drafts, job checkpoints, usage ledgers and derived caches as appropriate | Automatic transfer in a state or preset |

A learner saying “I prefer a diagram” can approve that preference as learning history. A user-authored teaching instruction belongs to a preset. Explicit settings override historical suggestions. Keep application-approved privacy exclusions and evidence corrections with the relevant history. Never export a permission that grants access on the next installation. Rebuild derived indexes with current restrictions after import.

## Identity, availability and history

Connect subjects, sources and knowledge through membership and occurrence references. A source record includes an opaque ID, descriptive metadata, version or identity evidence and available locator scheme. Store machine resolution hints separately. A source version can carry printed labels and logical page IDs, article text anchors or offsets measured in a declared unit. Keep exact source versions on evidence. A title, file path or URL is insufficient proof of identity. Equal content need not imply equal learner histories.

Report available, disconnected, changed, ambiguous, unsupported or access denied. On request first decide whether saved artifacts satisfy the task. A saved sentence or complete practice question can be used independently. Opening an original or requesting unsaved context requires resolution. Verify content and locator after connection. On mismatch allow another file, attach a distinct edition or review a proposed remapping. Never silently move old evidence. Preserve the requesting route until success or cancel. Closing a reader, disconnecting a file, excluding an origin from future inference and erasing saved evidence are different actions.

## Local service and website-style access

In Sources, configure an explicitly authorized server-side directory through the actual trusted installation control. Distinguish server location from browser location. Limit configuration to an authorized operator. A public or untrusted client cannot select arbitrary server paths. Browse nested folders without translating them into subjects. Resolve canonical paths within the root at access time, handle links and changes safely and reject escapes. Do not expose full local paths to models or exports. Changing roots revokes previous resolutions without deleting references. Offer bounded rescan and per-file errors.

In browser-style operation accept one file on demand or multiple files at session start, with optional folder selection when supported and ordinary multi-select fallback. Prefer local reads. Distinguish choosing local files from sending content to a service. Describe required remote processing before dispatch. Do not assume persistent browser grants. Revalidate on reload, re-request only the material needed and explain local-service limitations.

## Export contract

1. Read one consistent snapshot. Choose the whole learning state or an existing supported narrower scope. Traverse required references, account for shared assets once and apply the portable field allowlist recursively. Never offer an include-originals control.
2. Inspect message parts, pasted articles, page caches, attachments, source maps, OCR, tool history, previews and generated assets. Record provenance at capture. Represent original material by reference. Preserve intentionally selected excerpts and user contributions with provenance. Do not convert a full article into many automatic excerpts to evade the boundary.
3. Where legacy material mixes user writing and bulk content, preserve the input and offer an omission or excerpt preview, separate source recovery and cancellation. Block ambiguous loss or complete-source inclusion until resolved. Explain disconnected references. Do not promise perfect detection of arbitrary copied text in personal writing.
4. Validate format version, entity uniqueness, referential integrity, media types and required assets before returning bytes. Compare observed output against the inventory. Preserve a retry path on failure. Report actual exported size or a clearly labeled estimate.

## Import and recovery

Parse into an isolated staging area with checked paths, supported versions, bounded entries and decoded sizes. Reject unsupported future formats or missing required dependencies without touching the active state. An explicitly absent source is allowed. Distinguish legacy startup upgrade from portable import. Map old book-local IDs consistently, including nested chat links, attempts, due reasons and image references. Create a stable thread for old single histories. Preserve unclassified work.

For a legacy embedded original, offer separate extraction or verified reconnection before releasing temporary copies. Preserve the original archive. For local-store upgrades retain a recoverable backup until recovery is confirmed. Never write to a location chosen only by archive metadata. Present counts, collisions, alternatives and loss warnings. Use a separate library by default when overlapping histories cannot be reconciled safely. For supported merging, preserve conflicting revisions for explicit resolution. Recheck target versions at commit. Use the store’s transaction or an equivalent staged generation and atomic activation with a recovery journal. Retry must recognize a completed operation.

After activation verify inventory and links, rebuild only authorized projections and test a clean restart. On failure revert to the previous usable state and leave readable recovery instructions. A new round trip must be source-free even after a successful legacy import.

## Inspector accounting

Show imported file size, measured or estimated portable bytes, working records, attachments, caches and currently connected file bytes with units, scope and time. Do not sum overlapping metrics. Report chat logical sizes separately from unique bytes for shared prefixes. Show source references and connection state, notes and highlights by topic, knowledge counts, last study and practice dates, review schedule, approved memory and correction history. A count of registered words cannot establish proficiency. Keep counts available without inference.
