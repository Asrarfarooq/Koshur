# Koshur milestones

Updated: 2026-08-15

## M0 — Foundation and technical proof

Status: complete

- [x] Expo SDK 57 project builds for web, iOS, and Android.
- [x] Expo DOM + Tiptap editor bundle works across targets.
- [x] Noto Nastaliq Urdu is bundled and the editor declares Kashmiri language and RTL direction.
- [x] Kashmiri keyboard inserts characters directly into the active selection.
- [x] U+0620 Kashmiri Yeh is present.
- [x] Native SQLite and web persistence adapters are separated.
- [x] Architecture decision record is checked in.

## M1 — Product identity and editor alpha

Status: in progress

- [x] Establish the Koshur visual system and approved `کأشُر` spelling.
- [x] Replace generic system type with Instrument Sans, Newsreader, and Noto Nastaliq.
- [x] Replace mixed iconography with Lucide.
- [x] Redesign document library and editor chrome around a restrained editorial direction.
- [x] Deep-dive the Clarity reference and rebuild the frontend around its token discipline, section rhythm, creation surfaces, recent-document list, and reachable mobile navigation.
- [x] Stop editor overflow from being clipped and make long documents expand safely in a continuous draft.
- [x] Add durable manual page-break nodes with Command/Control + Enter and print break semantics.
- [x] Add paragraph styles, bulleted and numbered lists, block quotes, and a responsive formatting toolbar.
- [x] Add Nastaliq and Narqalam typeface choices, with Narqalam provenance and distribution constraints recorded beside the asset.
- [x] Make every on-screen keyboard control functional, add the number/symbol layer, and verify editor shortcuts for undo, redo, formatting, and page breaks.
- [x] Harden the iOS custom keyboard against viewport jumps, long-press callouts, unwanted input-accessory UI, uneven glyph placement, and unsafe-area gutters.
- [x] Keep autosave status calm during normal local writes while retaining per-transaction crash-recovery staging and delayed-save error feedback.
- [x] Replace the Expo placeholder artwork with one reusable `ک` brand system across app icon, adaptive icon, splash icon, and favicon.
- [x] Add document rename, duplicate, favourite, and recoverable delete flows.
- [x] Add search and document sorting.
- [x] Add links and robust paste cleanup.
- [x] Add revision snapshots and crash-recovery UI.
- [ ] Complete Kashmiri text conformance fixtures on Safari, Chrome, iOS WebView, and Android WebView.
  - [x] Chrome automated interaction and persistence pass.
  - [x] Safari on-screen entry, shaping, undo/redo, and persistence pass.
  - [x] iOS Expo Go layout, safe-area, bundled font, and custom-keyboard rendering pass.
  - [x] iOS Expo DOM WebView automated conformance pass: 17 exact-text, code-point, cursor, keyboard, history, grapheme, font, and paste checks.
  - [ ] Complete the full fixture in iOS WebView with native-speaker cursor review.
  - [ ] Run the full fixture in Android WebView; ADB is installed, but no Android device, emulator, SDK manager, or AVD is available on the current machine.
  - [ ] Complete the 30-minute offline native-speaker session on physical iOS and Android hardware.
    - Protocol: `tests/manual/m1-native-speaker-session.md`

Exit criteria: a native speaker can write and format a multi-page Kashmiri document offline for 30 minutes without data loss, cursor corruption, or incorrect character substitution.

## M1.5 — Pagination and typography hardening

Status: in progress — explicitly started while the remaining M1 human/device checks stay open

- [x] Choose between licensing Tiptap Pages (private Team package) and owning an in-house pagination engine after a focused prototype benchmark.
  - Decision: own a failure-safe in-house planner; see `docs/adr/001-pagination-engine.md`.
  - Baseline: 10,000 measured blocks planned across 2,522 A4 pages in 1.4 ms on the development machine.
- [ ] Add true A4/Letter automatic reflow with page geometry, zoom, print parity, and stable cursor behavior across page boundaries.
  - [x] Add persisted A4/Letter page geometry and screen zoom without mutating editor content.
  - [x] Add a pure pagination planner with manual breaks, keep-with-next, and explicit oversized-block failure reporting.
  - [ ] Connect live DOM block/line measurement to ProseMirror page decorations.
  - [ ] Verify stable selection mapping and screen/print page-count parity.
- [ ] Add widow/orphan control and Kashmiri-specific fixtures for combining marks at line and page boundaries.
  - [x] Prototype two-line widow/orphan planning and a grapheme-safe Kashmiri boundary fixture.
  - [ ] Validate the policy against real browser line boxes and native-speaker documents.
- [x] Persist the preferred typeface, page size, margins, and zoom per document instead of treating them as editor-session controls.
- [ ] Add font previews and validate Narqalam shaping on Safari, Chrome, iOS WebView, and Android WebView.
- [ ] Resolve Narqalam redistribution rights before any commercial or paid public release.
- [ ] Add toolbar overflow menus, keyboard navigation, accessible labels, and compact landscape layouts.
- [ ] Add find/replace, word and character counts, focus mode, and document outline navigation.

Exit criteria: a long Kashmiri document reflows predictably across screen, print, and export without hidden content or cursor jumps.

## M2 — Speech technical beta

Status: planned

- [ ] Add Expo microphone permission and `expo-audio` PCM capture.
- [ ] Define authenticated WebSocket protocol for audio, partials, finals, errors, and reconnects.
- [ ] Benchmark AI4Bharat Kashmiri IndicConformer against at least one alternative provider.
- [ ] Build a consented evaluation corpus across speakers, regions, devices, and noise conditions.
- [ ] Insert partial transcripts as temporary composition and commit final transcripts as editor transactions.
- [ ] Handle calls, backgrounding, route changes, and dropped connections safely.

Exit criteria: dictation has measured accuracy, never duplicates a finalized segment, and cannot overwrite existing document content.

## M3 — Documents and sharing

Status: planned

- [ ] PDF export with embedded Kashmiri font and verified pagination.
- [ ] DOCX export for documents authored in Koshur.
- [ ] Share sheet, file picker, and print flow.
- [ ] Import capability matrix and explicit warnings for unsupported DOCX features.
- [ ] Plain-text and HTML copy/paste round-trip tests.

Exit criteria: the conformance document renders correctly in exported PDF and DOCX on Apple, Android, Microsoft, and LibreOffice viewers.

## M4 — Accounts and sync

Status: planned

- [ ] Optional account creation; offline use remains first-class.
- [ ] Encrypted transport and revision-level document sync.
- [ ] Deterministic conflict handling and user-visible recovery.
- [ ] Remote deletion grace period and export-before-delete support.
- [ ] Accessibility, performance, privacy, and security review.

Exit criteria: a document can move between two devices without silent content loss or requiring network access to continue writing.

## Deferred until evidence supports it

- Real-time collaborative editing/CRDT.
- Perfect arbitrary DOCX round-tripping.
- Complex tables, tracked changes, comments, and floating page objects.
- Translation as permanent editor chrome.
