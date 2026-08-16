import assert from 'node:assert/strict';

import {
  DEFAULT_DOCUMENT_LAYOUT,
  DOCUMENT_SCHEMA_VERSION,
  migrateDocumentLayout,
} from '../src/types/document.ts';

assert.equal(DOCUMENT_SCHEMA_VERSION, 3);
assert.deepEqual(migrateDocumentLayout(), DEFAULT_DOCUMENT_LAYOUT);
assert.deepEqual(migrateDocumentLayout(null), DEFAULT_DOCUMENT_LAYOUT);
assert.deepEqual(migrateDocumentLayout({
  typeface: 'narqalam',
  pageSize: 'letter',
  margins: 'wide',
  zoom: 0.9,
}), {
  typeface: 'narqalam',
  pageSize: 'letter',
  margins: 'wide',
  zoom: 0.9,
});
assert.equal(migrateDocumentLayout({ zoom: 0.1 }).zoom, 0.75);
assert.equal(migrateDocumentLayout({ zoom: 4 }).zoom, 1.25);
assert.deepEqual(
  migrateDocumentLayout(JSON.parse('{"typeface":"unknown","pageSize":"legal","margins":"huge","zoom":"100"}')),
  DEFAULT_DOCUMENT_LAYOUT,
);

console.log('Document schema v3 layout migration passed');
