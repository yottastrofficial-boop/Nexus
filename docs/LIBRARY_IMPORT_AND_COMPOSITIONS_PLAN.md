# NEXUS Library Import, References and Compositions — Implementation Plan

Status: implementation plan approved by project owner; implementation in progress.
Target platform: Foundry VTT 14 (verified baseline 14.360).
Language policy: Portuguese in UI; English in code and identifiers.

## Confirmed product decisions

1. **Copy** creates an independent, reusable 1:1 copy of a Foundry document. The source document must remain unchanged.
2. **Reference** creates a link to the original document (UUID-backed); it must not create a second document.
3. **Hybrid intelligent organization** classifies by document type and preserves meaningful source-folder hierarchy below the canonical NEXUS destination.
4. Sheet-to-Library saving should become an explicit **Salvar na Biblioteca** command with a destination preview, not a drag-only interaction.
5. Existing Library-to-sheet and Library-to-sidebar flows should be preserved unless a regression is demonstrated.
6. Canvas **Group** and Library **Composition** are different domain concepts. Existing saved Canvas groups must remain readable and migratable.

## Architectural decisions

### Canonical storage

Do not place full Foundry document snapshots in user flags or the JSON libraryStore. The store intentionally accepts bounded JSON and is optimized for lightweight definitions and metadata; large Scenes and complex Actors can exceed those limits and contain nested documents/assets.

For **Copy**, use Foundry-native Compendium packs as durable document storage, partitioned by documentName (one pack per document class). The Library catalog stores a stable UUID reference to the NEXUS-managed copy. This keeps full Foundry document data under Foundry's own document model and avoids duplicating large snapshots in user flags.

The first implementation must:
- Require GM/pack-management permission for creating or writing managed packs.
- Use Foundry V14 public document APIs only.
- Resolve source documents through the document bridge and re-check permissions at commit time.
- Preserve source documents and never overwrite them.
- Create unique destination IDs; do not preserve source _id.
- Preserve embedded data through Foundry document import APIs.
- Report partial failures honestly and never claim transactionality unless rollback is proven.

For **Reference**, store a UUID-backed Library reference/shortcut with provider metadata. Resolve it lazily and honor native Foundry visibility/ownership. Missing or inaccessible documents must be shown as unavailable, not silently converted into copies.

### Transfer pipeline

Use the existing library-transfer-registry.js contract:
source -> normalize/validate -> destination compatibility -> preview -> explicit commit.

Adapters must remain independent from UI. Imported payloads are data only; do not execute HTML, CSS, JavaScript, macros, or imported logic.

### Hybrid organization

Map document classes to canonical taxonomy paths:
- Actor -> Campanha / Atores; split player characters and NPCs when subtype metadata is reliable.
- Scene -> Campanha / Cenas.
- Item -> Campanha / Itens; refine by known safe subtype only when the subtype is reliable.
- JournalEntry -> Campanha / Registros / Diários.
- Macro, Playlist, RollTable, Cards -> their existing appropriate campaign branches.
- Unknown/unsupported types -> Campanha / Outros.

Preserve source folder names as child folders below the canonical destination. Normalize names, reuse existing folders case-insensitively, detect cycles and avoid duplicate paths. If source hierarchy is absent, use only the canonical path. Show the complete mapping in preview and allow destination override.

### Compositions

Add a distinct Library Composition model for curated content bundles. A composition contains typed resource references, optional nested compositions, folder hints and metadata. It does not replace Canvas Group.

Compatibility:
- Existing groups collection and group share format remain readable.
- Existing group catalog entries are reclassified as Canvas Groups.
- New compositions use a separate collection and schema.
- Import/export must remap internal IDs, preserve resource relationships and report unresolved external references.
- Composition import must not silently clone referenced world documents; each included document explicitly declares copy or reference semantics.

### Sheet -> Library

Replace the draggable handle as the primary affordance with an explicit context-menu/toolbar action:
- Save selected component.
- Save selected Canvas group (including nested group hierarchy).
- Save multiple selected components as a composition when appropriate.
- Preview destination, name, type and what will be saved.
- Save a reusable definition without mutating existing instances.
- Keep drag support only as a secondary convenience if it proves reliable.

### Performance

- Read metadata/indexes first; resolve full documents only for selected items and final commit.
- Use paginated/indexed enumeration for compendiums.
- Batch folder creation and metadata writes.
- Avoid per-item full catalog rerenders; perform one refresh after successful batch.
- Bound concurrency for document resolution/import.
- Cache folder-path mappings within one import operation only; invalidate on folder changes.
- Keep preview plans short-lived and single-use.

## Delivery phases

### Phase A — Foundation and audit
- Confirm public Foundry V14 APIs and current adapters.
- Define copy/reference semantics and managed-pack lifecycle.
- Add unit tests for classification, hierarchy mapping, conflict detection and transfer safety.

### Phase B — Foundry source adapters
- World-folder enumeration including descendants.
- Compendium enumeration from selected packs, using index metadata.
- Permission checks and bounded document resolution.
- A complete preview model before any write.

### Phase C — Copy/reference destinations
- Managed compendium packs per document class.
- UUID-backed references for copied entries and source references.
- Duplicate detection by source UUID and explicit skip/duplicate/replace policy.
- Clear error/partial-success report.

### Phase D — Hybrid organization and compositions
- Canonical type mapping plus preserved source subfolders.
- Separate Composition schema/collection from Canvas Groups.
- Composition export/import with relationship remapping.

### Phase E — Sheet-to-Library UX
- Explicit save command for components and groups.
- Destination picker and preview.
- Remove dependence on the current drag handle.
- Keep current Library-to-sheet and Library-to-sidebar behavior stable.

### Phase F — Verification and release
- Unit/regression tests through node tests/run-all.mjs.
- Validate manifest/system metadata and release ZIP.
- CI must pass.
- Manual Foundry V14.360 validation: import world folders and packs, both modes, nested folders, duplicate handling, permissions, Scenes/Actors/Items/Journal entries, save component/group, and existing Library-to-sheet/sidebar regressions.
- Merge to main, update manifest.json and system.json, publish a release and verify the manifest/download URLs only after all applicable gates pass.

## Acceptance criteria

- Copy results in a new independent Foundry document stored in a NEXUS-managed pack; source is unchanged.
- Reference resolves to the original UUID and never creates a document.
- Import preview lists every selected item, type, source and target folder before any write.
- Hybrid mapping is deterministic, idempotent and preserves meaningful source subfolders.
- A failed item is reported; the UI never reports a complete success when partial failure occurred.
- Composition is not confused with Canvas Group; legacy group data remains compatible.
- Sheet-to-Library saving works without HTML drag-and-drop.
- Existing transfer flows and user Library data remain compatible.
- No release is considered fully validated without the manual Foundry test matrix.

## Known constraints / decisions to verify during implementation

- Creating/writing managed world compendium packs is permission-sensitive and should be GM-only unless a tested, Foundry-supported alternative exists.
- Scene assets may contain file paths and embedded token data. Foundry-native document import should preserve document data, but external file binaries remain at their existing storage paths; this is a reference to the same media file, not a physical duplicate.
- Cross-document UUID references inside imported data may intentionally remain linked to source documents. The preview/report must identify dependencies that are not duplicated.
- World compendium creation and pack metadata shape must be verified against Foundry V14.360 before relying on it.
