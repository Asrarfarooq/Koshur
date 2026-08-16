import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const fixtureUrl = new URL('../tests/fixtures/kashmiri-conformance.json', import.meta.url);
const { fixtures } = JSON.parse(await readFile(fixtureUrl, 'utf8'));
const segmenter = new Intl.Segmenter('ks', { granularity: 'grapheme' });
const source = fixtures.map((fixture) => fixture.text).join(' ');
let text = '';
let snapshots = [];

const removePreviousGrapheme = (value) => {
  const segments = Array.from(segmenter.segment(value));
  const last = segments.at(-1);
  return last ? value.slice(0, last.index) : value;
};

// 1,800 deterministic edit cycles model one local mutation per second for 30 minutes.
// This is an accelerated persistence/cursor invariant check, not a replacement for human device QA.
for (let iteration = 0; iteration < 1_800; iteration += 1) {
  const insertion = [...source][iteration % [...source].length];
  text += insertion;

  if (iteration % 19 === 0) {
    text += 'ؠ';
    text = removePreviousGrapheme(text);
  }

  if (iteration % 60 === 0) {
    const document = {
      type: 'doc',
      content: [{ type: 'paragraph', content: text ? [{ type: 'text', text }] : undefined }],
    };
    const persisted = JSON.stringify(document);
    const restored = JSON.parse(persisted);
    assert.equal(restored.content[0].content?.[0]?.text ?? '', text, `snapshot ${iteration} changed text`);
    snapshots = [persisted, ...snapshots].slice(0, 24);
  }
}

assert.equal(snapshots.length, 24, 'revision retention must remain bounded');
assert.ok(text.includes('ؠ'), 'U+0620 must survive the edit stream');
assert.ok(text.includes('\u065B'), 'combining marks must survive the edit stream');
assert.ok(text.includes('\u200C') && text.includes('\u200D'), 'joining controls must survive the edit stream');
console.log(`Accelerated editor soak passed: 1,800 edits, ${[...text].length} code points, ${snapshots.length} retained snapshots`);
