import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import { cleanPastedText, safeLinkHref } from '../src/editor/paste-cleanup.ts';
import { kashmiriDiacritics, kashmiriLetterRows } from '../src/editor/kashmiri-keyboard.ts';

const fixtureUrl = new URL('../tests/fixtures/kashmiri-conformance.json', import.meta.url);
const suite = JSON.parse(await readFile(fixtureUrl, 'utf8'));

const codePoints = (value) => [...value].map((character) =>
  `U+${character.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`,
);

for (const fixture of suite.fixtures) {
  assert.deepEqual(codePoints(fixture.text), fixture.codePoints, `${fixture.id}: fixture code points changed`);

  const tiptapDocument = {
    type: 'doc',
    content: [{
      type: 'paragraph',
      attrs: { textAlign: 'right' },
      content: [{ type: 'text', text: fixture.text }],
    }],
  };
  const roundTrip = JSON.parse(JSON.stringify(tiptapDocument));
  assert.equal(roundTrip.content[0].content[0].text, fixture.text, `${fixture.id}: JSON round trip changed text`);
  assert.deepEqual(codePoints(roundTrip.content[0].content[0].text), fixture.codePoints, `${fixture.id}: round-trip code points changed`);
}

const keyboardCharacters = new Set([...kashmiriLetterRows.flat(), ...kashmiriDiacritics]);
for (const fixture of suite.fixtures.filter((item) => item.id !== 'join-controls')) {
  const missing = [...fixture.text].filter((character) =>
    !/\s/u.test(character) && !keyboardCharacters.has(character),
  );
  assert.deepEqual(missing, [], `${fixture.id}: on-screen keyboard cannot produce every fixture character`);
}

assert.equal(cleanPastedText('کأشُر\r\nمیٛون\u00A0ؠ'), 'کأشُر\nمیٛون ؠ');
assert.equal(cleanPastedText('ک\u200Cأ\u200Dش'), 'ک\u200Cأ\u200Dش', 'paste cleanup must retain joining controls');
assert.equal(safeLinkHref('example.com'), 'https://example.com');
assert.equal(safeLinkHref('https://example.com'), 'https://example.com');
assert.equal(safeLinkHref('javascript:alert(1)'), null);
assert.equal(safeLinkHref('data:text/html,bad'), null);

console.log(`Conformance fixtures passed: ${suite.fixtures.length}`);
