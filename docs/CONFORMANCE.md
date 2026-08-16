# Kashmiri editor conformance

The canonical fixture is `tests/fixtures/kashmiri-conformance.json`. It records exact Unicode code points for the approved `کأشُر` display form, U+0620 Kashmiri Yeh, an existing combining-mark word and sentence, and explicit join-control preservation.

Automated checks

- `npm run test:conformance` checks code-point identity, Tiptap JSON round trips, on-screen keyboard coverage, paste cleanup, join-control preservation, and safe link protocols.
- `npm run test:soak` runs 1,800 deterministic edit cycles, a snapshot each simulated minute, bounded revision retention, grapheme-aware deletion, and exact JSON recovery.
- Automated checks never normalize the stored document. Search may normalize a temporary comparison string only.

Manual matrix

| Runtime | Text entry | combining marks | U+0620 | join controls | paste cleanup | reload recovery | 30-minute native-speaker session |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Chrome  | pass | pass | pass | pass | pass | pass | pending native-speaker session |
| Safari  | pass | pass | pass | not exercised | covered by shared sanitizer; manual paste pending | pass | pending native-speaker session |
| iOS WebView (Expo Go, iOS 26.5) | partial: app and keyboard exercised | partial | partial | not exercised | not exercised | SQLite persistence pass | pending native-speaker session |
| Android WebView | bundle pass; runtime unavailable | pending | pending | pending | pending | pending | pending native-speaker session |

Results recorded 2026-08-15:

- Chrome preserved the exact fixture sequence `کأشُر ؠ میٛون ک‌أ‍ش`, including U+200C/U+200D, through undo, redo, immediate exit, hard reload, HTML paste cleanup, and local persistence.
- Safari preserved `کأشُر ؠ میٛون` through on-screen entry, undo, redo, and reload. This run found and fixed missing keyboard coverage for U+0623, U+0655, and U+0656.
- The iOS 26.5 Expo Go build loaded the real Expo DOM editor, rendered the bundled fonts and keyboard, and persisted a native SQLite test document. Simulator UI automation did not reliably target the complete fixture, so the row remains partial.
- The Android and iOS Hermes bundles plus the DOM bundle export successfully. No Android device, emulator, SDK manager, or AVD was installed on the test machine, so Android WebView runtime conformance remains unclaimed.

For each runtime, paste and type every fixture, place the cursor before and after each combining mark, insert from the on-screen keyboard, undo/redo, force-close before the debounce interval, restore the recovery draft, and compare the final code-point sequence with the fixture. A native speaker must also review shaping, wording, cursor behavior, and character choice before release, as required by `agent.md`.
