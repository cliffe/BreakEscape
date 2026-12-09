// The pruned-thread line (round-2 pick 13): one line first in a pruned thread, none otherwise.
// The real PhoneChatUI._addPrunedNotice source is pulled out of phone-chat-ui.js and run against
// jsdom, so the test needs none of that module's imports.
// Run with: node --test test/js/phone-pruned-note.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, '../../public/break_escape/js/minigames/phone-chat/phone-chat-ui.js'), 'utf8');
const m = /^ {4}_addPrunedNotice\(npcId\) \{\n([\s\S]*?)\n {4}\}\n/m.exec(src);
assert.ok(m, '_addPrunedNotice found in phone-chat-ui.js');
const method = new Function('document', `return function (npcId) {\n${m[1]}\n};`);

function run({ pruned, id = 'hax', call = false, manager = true }) {
  const dom = new JSDOM('<div id="messages-container"></div>');
  const box = dom.window.document.getElementById('messages-container');
  const ui = {
    isCallMode: call,
    elements: { messagesContainer: box },
    npcManager: manager ? { isPhoneThreadPruned: x => pruned && x === 'hax' } : null
  };
  method(dom.window.document).call(ui, id);
  return box;
}

test('a pruned thread gets one line, first in the container, as plain text', () => {
  const box = run({ pruned: true });
  assert.equal(box.children.length, 1);
  assert.equal(box.firstElementChild.className, 'message-pruned-note');
  assert.equal(box.firstElementChild.textContent, 'Earlier messages not kept');
  assert.equal(box.firstElementChild.children.length, 0);
});

test('an unpruned thread, another contact, call mode and a missing manager add nothing', () => {
  assert.equal(run({ pruned: false }).children.length, 0);
  assert.equal(run({ pruned: true, id: 'other' }).children.length, 0);
  assert.equal(run({ pruned: true, call: true }).children.length, 0);
  assert.equal(run({ pruned: true, manager: false }).children.length, 0);
});
