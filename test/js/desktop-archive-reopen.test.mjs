// pc-return D2: an archive on a PC desktop that was opened once comes back from the server
// unlocked (locked:false, hasContents, no contents) and must still be an interactive icon:
// a click opens it at once, never the PIN pad again. Before the fix only type "folder" was.
// The server half is in test/controllers/break_escape/desktop_opened_archive_test.rb.
// Run with: bin/test-js test/js/desktop-archive-reopen.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, '../../public/break_escape/js/minigames/container/container-minigame.js'), 'utf8');
const start = src.indexOf('    isInteractiveItem(item) {');
assert.ok(start > 0, 'isInteractiveItem found');
const end = src.indexOf('\n    }\n', start);
const method = src.slice(start, end + 7);
const isInteractiveItem = new Function('HELPDESK_FORM_TYPE', `return { ${method} }.isInteractiveItem;`)('helpdesk_form');

test('an opened archive served unlocked with hasContents is an interactive icon', () => {
    assert.equal(isInteractiveItem({ type: 'zip_archive', name: 'Locked folder.zip', locked: false, hasContents: true }), true);
});

test('a still-locked archive stays interactive (it opens its pad)', () => {
    assert.equal(isInteractiveItem({ type: 'zip_archive', locked: true, hasContents: true }), true);
});

test('a takeable item with hasContents is not turned into an opener (it is taken)', () => {
    assert.equal(isInteractiveItem({ type: 'usb', locked: false, hasContents: true, takeable: true }), false);
});

test('a plain unlocked item with no contents is still not interactive', () => {
    assert.equal(isInteractiveItem({ type: 'key', locked: false }), false);
});

test('a desktop returning from an app keeps "Loading contents..." out of sight', () => {
    assert.ok(src.includes('quietLoad'), 'fromReturn desktop hides the loading words');
    assert.ok(/visibility: hidden/.test(src.slice(src.indexOf('const quietLoad'), src.indexOf('const quietLoad') + 600)));
});
