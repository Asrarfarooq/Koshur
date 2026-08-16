# Koshur architecture

Koshur is a local-first Kashmiri writing app for iOS, Android, and web. Its product goal is a focused writing experience—not a smaller clone of Microsoft Word—with Kashmiri typography, Unicode-safe input, dictation, and dependable export built into the foundation.

## Decision summary

| Area | Choice | Why |
| --- | --- | --- |
| App shell | Expo SDK 57 + React Native | One product codebase and native app capabilities on iOS/Android, with a responsive web surface. |
| Editor | Tiptap 3 / ProseMirror in an Expo DOM component | Mature selection, history, rich-text schema, bidirectional text, and one editor engine across platforms. |
| Canonical format | Versioned Tiptap JSON | Structured and migratable; DOCX, PDF, and HTML remain interchange formats. |
| Kashmiri input | Keyboard rendered inside the editor DOM runtime | Key insertion stays synchronous with selection and avoids a per-keystroke native/DOM bridge round-trip. |
| Type | Bundled Noto Nastaliq Urdu, with `lang="ks"` and `dir="rtl"` | The font includes Kashmiri support and does not depend on device fallback. |
| Storage | SQLite + WAL on native, local storage adapter on web | Offline-first writing, immediate recovery drafts, bounded revision checkpoints, and a clean interface for later sync. |
| Speech | Provider interface + streaming backend | The UI is not coupled to a single model; AI4Bharat and other providers can be evaluated with the same Kashmiri corpus. |
| Office files | Export/import boundary | Avoid inheriting a huge office-suite UI or making arbitrary DOCX round-tripping a V1 promise. |
| Pagination | In-house measurement + pure page planner + ProseMirror decorations | Keeps one canonical editable tree, fails safely on oversized content, and preserves an offline path to shared screen/print geometry. |

## Runtime boundaries

```text
Expo / React Native shell
├── document library
├── search, settings, sharing, files
├── SQLite repository
└── editor screen
    └── Expo DOM component
        ├── Tiptap / ProseMirror
        ├── formatting commands
        ├── Kashmiri keyboard
        └── dictation transcript insertion

Speech service
├── WebSocket session
├── partial transcript events
├── final transcript events
└── Kashmiri normalization
```

Expo DOM component props cross an asynchronous JSON boundary, so the implementation keeps the keyboard beside ProseMirror, stages a lightweight write-ahead recovery draft on every editor transaction, and debounces full document saves. Page hide and component cleanup also flush pending saves. This keeps the cursor path synchronous while closing the ordinary navigation and sub-second crash windows.

## Document model

The prototype stores a compact record:

```ts
type KoshurDocument = {
  id: string;
  schemaVersion: number;
  title: string;
  content: string; // serialized Tiptap JSON
  preview: string;
  wordCount: number;
  favourite: boolean;
  deletedAt: number | null;
  layout: {
    typeface: 'nastaliq' | 'narqalam';
    pageSize: 'a4' | 'letter';
    margins: 'narrow' | 'normal' | 'wide';
    zoom: number;
  };
  createdAt: number;
  updatedAt: number;
};
```

Each native save uses a recovery row followed by a SQLite transaction. Web uses the same repository contract with local storage. Recovery rows are cleared only when they still match the document being committed, so a slower older save cannot erase a newer draft. Revisions are retained as bounded per-document snapshots, and delete is a reversible timestamped state rather than a destructive operation.

Schema version 3 persists page and typography preferences per document. Legacy records receive safe A4, normal-margin, 100% Nastaliq defaults. Sync metadata remains a later model revision. Migrations remain explicit and fixture-tested.

## Pagination architecture

The accepted M1.5 direction is an in-house layout layer; see `docs/adr/001-pagination-engine.md`. `src/editor/pagination.ts` is a pure, deterministic planner over measured block and line metrics. It implements manual breaks, heading keep-with-next behavior, two-line widow/orphan guards, and explicit oversized-block reporting.

The live editor integration must keep ProseMirror as one editable tree. DOM measurement feeds the planner, while page boundaries render as decorations. Page layout must not rewrite canonical JSON, create separate editors per page, or enter undo history. If measurement cannot stabilize, the UI falls back to the continuous draft instead of trapping the editor in a reflow loop.

## Kashmiri text correctness

Kashmiri input must store semantic Unicode, never presentation-form glyphs. In particular, the keyboard includes U+0620 ARABIC LETTER KASHMIRI YEH (`ؠ`) instead of substituting U+06CD because the latter happens to look similar in some fonts.

Noto Nastaliq Urdu 3.002+ supports the Kashmiri characters covered by the W3C analysis and applies Kashmiri-specific shaping when content is marked with `lang="ks"`. The editor therefore bundles the font and sets both language and RTL direction explicitly.

Before public release, add a conformance suite covering:

- Kashmiri Yeh in isolated, initial, medial, and final contexts
- vowel signs, stacked marks, Kashmiri sukun, punctuation, and numbers
- mixed Kashmiri/English paragraphs and cursor movement
- deletion around combining marks and grapheme boundaries
- paste from Word, WhatsApp, Google Docs, and plain text
- PDF and DOCX output on Apple, Android, and Windows viewers

## Speech architecture

The app-facing contract should remain provider-neutral:

```ts
type TranscriptEvent =
  | { type: 'partial'; text: string; sequence: number }
  | { type: 'final'; text: string; sequence: number };

interface SpeechProvider {
  start(documentId: string): Promise<void>;
  pushAudio(chunk: ArrayBuffer): Promise<void>;
  stop(): Promise<void>;
  subscribe(listener: (event: TranscriptEvent) => void): () => void;
}
```

Recommended first benchmark:

1. Capture 16 kHz mono audio in the Expo shell.
2. Stream chunks over an authenticated WebSocket.
3. Run AI4Bharat's Kashmiri IndicConformer server-side.
4. Show partial text as a non-persistent composition.
5. Replace it with a final normalized Tiptap insertion.
6. Evaluate word error rate and human preference on a consented corpus spanning regions, genders, ages, code-switching, and noisy rooms.

The UI currently demonstrates recording state only; it does not pretend that a backend transcript exists.

## Export strategy

V1 should guarantee:

- accurate plain-text copy/paste;
- print/PDF output that embeds the chosen Kashmiri font;
- DOCX export for documents created in Koshur;
- clear warnings when an imported DOCX uses unsupported layout features.

Arbitrary DOCX round-trip fidelity—floating objects, sections, tracked changes, comments, fields, and complex tables—is a distinct product scope. If research shows it is central, evaluate a dedicated DOCX engine such as SuperDoc for that workflow rather than replacing the focused editor by default.

## Delivery sequence

1. **Technical proof:** text conformance fixtures on Safari, Chrome, iOS WebView, and Android WebView.
2. **Editor alpha:** document CRUD, snapshots, formatting, keyboard layers, paste handling, accessibility.
3. **Speech beta:** streaming service, evaluation corpus, partial/final handling, interruption recovery.
4. **Interchange:** PDF, DOCX, sharing, file import, print verification.
5. **Sync:** revision-level account sync first; collaboration/CRDT only after demonstrated demand.

## Primary references

- [Expo SDK 57 reference](https://docs.expo.dev/versions/v57.0.0/)
- [Expo DOM components](https://docs.expo.dev/guides/dom-components/)
- [Tiptap RTL and text direction](https://tiptap.dev/docs/examples/basics/text-direction)
- [W3C Arabic Script Gap Analysis](https://www.w3.org/TR/alreq-gap/)
- [W3C Kashmiri layout requirements](https://www.w3.org/TR/arab-ks-lreq/)
- [Unicode: Fixing the Kashmiri Yeh](https://www.unicode.org/L2/L2024/24152-kashmiri-yeh.pdf)
- [AI4Bharat IndicConformer collection](https://huggingface.co/collections/ai4bharat/indicconformer)
