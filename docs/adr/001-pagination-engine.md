# ADR 001: Own the Koshur pagination engine

Date: 2026-08-15  
Status: accepted for M1.5

## Context

Koshur needs editable A4 and Letter documents with predictable Kashmiri line shaping, stable cursor behavior, offline operation, and eventual print/PDF parity. The editor already uses the open-source Tiptap 3 / ProseMirror schema inside an Expo DOM component.

Tiptap Pages is the most relevant commercial alternative. As of this decision, it is a beta Pro package on the Team plan, distributed through Tiptap's private npm registry. Its documented feature set includes automatic pagination, margins, zoom, headers, footers, and explicit page breaks. It also has three material boundaries for Koshur:

- adopting the recommended stack adds ConvertKit and PagesTableKit rather than retaining the current schema unchanged;
- an oversized non-splittable block can enter an infinite layout loop and make the editor unresponsive;
- it has no browser-print integration, so print-ready output uses Tiptap Conversion services instead.

The current Team price is $149 per month. Cost is not the primary decision factor, but it raises the proof threshold for a beta dependency that would sit on Koshur's most important offline writing path.

## Focused prototype benchmark

The in-house candidate is represented by `src/editor/pagination.ts` and `scripts/pagination-benchmark.mjs`. It accepts measured block/line metrics and returns a page plan without changing ProseMirror content or selection.

The benchmark verifies:

- A4 page geometry and deterministic page assignment;
- manual breaks and heading `keepWithNext` behavior;
- two-line widow and orphan minimums for splittable paragraphs;
- a Kashmiri combining-mark fixture that cannot be split inside its grapheme;
- one-time overflow reporting for an oversized non-splittable block instead of repeated reflow;
- 10,000 measured blocks planned in under 250 ms.

Observed baseline on the development machine: 10,000 blocks, 2,522 pages, 1.4 ms. This measures the pure planning layer, not browser layout or final cursor stability.

Tiptap Pages could not be run locally without private-registry Team credentials. Its side of the benchmark therefore uses the vendor's documented capabilities and limitations, not an invented runtime result.

## Decision

Koshur will own a small, failure-safe pagination engine and keep the current Tiptap JSON schema.

The integration will use this pipeline:

1. ProseMirror remains one canonical editable tree.
2. The DOM layer measures block boxes and rendered line boundaries after fonts settle.
3. The pure planner assigns fragments to page content boxes.
4. ProseMirror decorations render page gaps and page chrome without rewriting document JSON.
5. A pagination failure falls back to the continuous draft and identifies the offending block.

The editor must never split or clone the live ProseMirror DOM into independent editors. Pagination transactions must preserve the mapped selection, and layout-only changes must not enter undo history.

## Consequences

Koshur keeps an offline, vendor-independent editing path and can make print and on-screen geometry share the same model. Oversized content has an explicit recovery path.

The team now owns browser measurement, reflow scheduling, widow/orphan policy, tables, headers/footers, and cross-engine conformance. The pure planning benchmark is only the first layer; M1.5 is not complete until real DOM measurement, page decorations, cursor tests, and print comparison pass.

## Reconsideration triggers

Reopen this decision if any of the following becomes true:

- headers, footers, footnotes, and paginated tables become launch-critical before the in-house layer stabilizes;
- a Tiptap Team trial demonstrates Kashmiri-safe cursor behavior, graceful oversized-block handling, and a viable offline export path;
- maintaining the pagination layer delays the core writing experience more than the commercial license and schema migration would.

## Sources

- [Expo SDK 57 reference](https://docs.expo.dev/versions/v57.0.0/)
- [Tiptap Pages overview](https://tiptap.dev/docs/pages/getting-started/overview)
- [Tiptap pricing](https://tiptap.dev/pricing)
