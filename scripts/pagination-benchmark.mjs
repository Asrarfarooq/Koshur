import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';

import {
  graphemeBoundaries,
  PAGE_GEOMETRIES,
  paginateBlocks,
} from '../src/editor/pagination.ts';

const fixtureBlocks = [
  { id: 'title', height: 82, marginAfter: 28, keepWithNext: true },
  { id: 'intro', height: 1_008, lineCount: 28, lineHeight: 36, marginAfter: 18 },
  { id: 'manual-break', height: 54, breakBefore: true },
  { id: 'long-paragraph', height: 2_520, lineCount: 70, lineHeight: 36, marginAfter: 18 },
  { id: 'oversized-image', height: 1_400, marginAfter: 18 },
];

const a4 = paginateBlocks(fixtureBlocks, PAGE_GEOMETRIES.a4);
assert.equal(a4.pageCount, 6, 'A4 fixture page count changed');
assert.deepEqual(a4.overflowBlockIds, ['oversized-image']);

const longParagraph = a4.placements.filter((item) => item.blockId === 'long-paragraph');
assert.ok(longParagraph.length > 1, 'long paragraphs must split across pages');
for (const fragment of longParagraph) {
  const lineCount = fragment.endLine - fragment.startLine;
  assert.ok(lineCount >= 2, 'paragraph fragments must retain at least two lines');
}

const boundaryFixture = 'میٛون کأشُر ؠ';
const boundaries = new Set(graphemeBoundaries(boundaryFixture));
assert.equal(boundaries.has(2), false, 'page planning must not split ی from its combining mark');
assert.equal(boundaries.has(3), true, 'the combined Kashmiri grapheme boundary must be retained');

const stressBlocks = Array.from({ length: 10_000 }, (_, index) => ({
  id: `paragraph-${index}`,
  height: 144 + (index % 5) * 36,
  lineCount: 4 + (index % 5),
  lineHeight: 36,
  marginAfter: 12,
  keepWithNext: index % 23 === 0,
}));

const startedAt = performance.now();
const stress = paginateBlocks(stressBlocks, PAGE_GEOMETRIES.a4);
const durationMs = performance.now() - startedAt;
assert.equal(stress.overflowBlockIds.length, 0);
assert.equal(stress.placements.at(-1)?.blockId, 'paragraph-9999');
assert.ok(durationMs < 250, `pagination benchmark exceeded 250 ms: ${durationMs.toFixed(1)} ms`);

console.log(
  `Pagination prototype passed: ${stressBlocks.length.toLocaleString()} blocks, ${stress.pageCount.toLocaleString()} pages, ${durationMs.toFixed(1)} ms`,
);
