# Koshur

A beautiful, local-first Kashmiri writing studio for Expo, iOS, Android, and web.

## Run the preview

```bash
npm install
npm run web
```

For native previews:

```bash
npm run ios
npm run android
```

## What is implemented

- responsive document library for phone and desktop
- Tiptap/ProseMirror RTL editor in an Expo DOM component
- bundled Noto Nastaliq Urdu font with `lang="ks"`
- Unicode-aware Kashmiri keyboard including U+0620 Kashmiri Yeh
- phone-safe custom keyboard with diacritics, numbers, symbols, undo, and redo
- bold, italic, underline, links, paragraph styles, lists, quotes, alignment, and page breaks
- Nastaliq and Narqalam document typefaces
- per-document A4/Letter geometry, margin presets, typeface, and screen zoom
- failure-safe pagination planning benchmark with widow/orphan and Kashmiri grapheme fixtures
- rename, duplicate, favourite, search, sorting, and recoverable trash flows
- revision checkpoints, crash recovery, and calm local autosave feedback
- keyboard and dictation interaction states
- SQLite persistence on native and local storage on web
- seeded documents and a polished first-run experience

## Verify before a push

```bash
npm run lint
npm run typecheck
npm run test:conformance
npm run test:migrations
npm run test:pagination
npm run test:soak
npx expo export --platform all --output-dir dist-all
```

The dictation button currently demonstrates the intended listening state. A real streaming speech provider and export service are deliberately separate next milestones; see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

The current upstream Expo/Metro audit findings and upgrade constraint are recorded in [docs/DEPENDENCY-AUDIT.md](docs/DEPENDENCY-AUDIT.md).
