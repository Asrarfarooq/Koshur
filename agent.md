# Koshur project guidance

## Product

Koshur is a focused Kashmiri writing and speech-to-text application for iOS, Android, and web. It should feel like a native writing instrument: calm, trustworthy, typographically careful, and useful without an account or network connection.

The app is not a miniature office suite. Editing quality, Kashmiri correctness, and document safety take priority over feature count.

## Language rules

- The approved Kashmiri display form of the product/language name is exactly `کأشُر`.
- Do not substitute a visually similar spelling in brand or language labels.
- Store semantic Unicode, never presentation-form glyphs.
- The keyboard must include U+0620 ARABIC LETTER KASHMIRI YEH (`ؠ`).
- Kashmiri document surfaces use `lang="ks"`, `dir="rtl"`, and the bundled Noto Nastaliq Urdu font.
- Any change to alphabet data, diacritics, normalization, or sample Kashmiri copy requires a native-speaker review before release.

## Design direction

Koshur must not look template-generated, “vibe coded,” or decorated for decoration's sake.

### Visual system

- Interface: Instrument Sans.
- Interface headings: Instrument Sans Bold with a compact native-style type ramp. Newsreader is reserved for future editorial/export contexts, not app chrome.
- Kashmiri: Noto Nastaliq Urdu.
- Icons: Lucide only in product UI. Use one stroke weight per control group.
- Primary palette: white writing surfaces, forest ink, warm-neutral canvas, quiet gray-green, and one saffron accent.
- Compact controls use 8–12 px corners; compact cards use 28 px and hero cards use 36 px. Reserve pills for committing actions, statuses, or true segmented controls.
- Prefer borders, spacing, and typography over cards and shadows.
- Never stack several prominent bars above the document. The page owns the editor screen.
- The Clarity app is the interaction-quality reference: semantic tokens, 4-point spacing, section rhythm, reachable floating navigation, restrained motion, and one clear action per surface. Do not copy its logo, palette, artwork, metrics, or proprietary assets.
- See `docs/CLARITY-DESIGN-STUDY.md` before making material frontend changes.

### Composition rules

- Establish no more than three clear hierarchy levels on a screen.
- Align content to a small number of shared axes.
- Group with proximity before adding boxes.
- Use one obvious primary action per region.
- Avoid decorative gradients, floating blobs, tilted cards, indiscriminate glass, excessive badges, and oversized rounded buttons. A writing or dictation action may use a large continuous-corner surface when the whole surface has one clear job.
- Motion should communicate state or continuity, not perform for attention.
- Review phone and desktop screenshots after material UI changes.

## Engineering

- Read the Expo SDK 57 documentation at https://docs.expo.dev/versions/v57.0.0/ before changing Expo APIs.
- The native shell uses React Native. The rich-text editor alone uses an Expo DOM component.
- Keep the Kashmiri keyboard inside the editor DOM runtime so insertion and selection remain synchronous.
- Tiptap JSON is canonical document state. HTML, PDF, and DOCX are interchange formats.
- Native persistence uses SQLite. Web persistence uses its platform adapter.
- Writing and autosave must work offline.
- Speech, sync, and export are provider interfaces; do not bind editor state directly to a vendor.
- New files use kebab-case unless the existing framework convention requires a specific name.

## Definition of done

A feature is complete when it is typed, handles empty/error states, preserves offline editing, has been checked at phone and desktop widths, and exports successfully for web, iOS, Android, and the DOM bundle.
