// A spent one-shot NPC (restartOnRetalk: false) used to answer a re-talk with silence (the
// chat closed at once) or the "Tap Close or press Space." end screen. A scenario may now give
// the NPC a `spentBark`: on such a re-talk the chat closes and the NPC says that line as a
// bark (voiced from the scenario file like any event bark). No spentBark: as before.
// Backlog line from #409 (BE0, 21 Dec).
// Run with: node test/js/person-chat-spent-bark.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const { spentBarkFor } = await import(join(js, 'minigames/person-chat/person-chat-reopen.js'));
const src = readFileSync(join(js, 'minigames/person-chat/person-chat-minigame.js'), 'utf8');

test('spentBarkFor: only a one-shot NPC with a non-blank string spentBark', () => {
  assert.equal(spentBarkFor({ restartOnRetalk: false, spentBark: ' Not now. ' }), 'Not now.');
  assert.equal(spentBarkFor({ restartOnRetalk: false }), '', 'no field');
  assert.equal(spentBarkFor({ restartOnRetalk: false, spentBark: '   ' }), '', 'blank');
  assert.equal(spentBarkFor({ restartOnRetalk: false, spentBark: 42 }), '', 'not a string');
  assert.equal(spentBarkFor({ spentBark: 'Not now.' }), '', 'restarting NPC never spends its story');
  assert.equal(spentBarkFor({ restartOnRetalk: true, spentBark: 'Not now.' }), '');
  assert.equal(spentBarkFor(null), '');
  assert.equal(spentBarkFor(undefined), '');
});

test('both spent paths bark and close instead of going silent or showing the end screen', () => {
  assert.match(src, /import \{[^}]*\bspentBarkFor\b[^}]*\} from '\.\/person-chat-reopen\.js'/);
  // The spent reopen whose tags carried an exit: bark, then close.
  assert.match(src, /result\.tags\.some\(isExitTag\)\) \{[\s\S]{0,300}?this\._sayBarkAfterClose\(\);[\s\S]{0,80}?this\._closeAfterTags\(\);/);
  // The unexpected END on a re-talk: a spent bark closes instead of the end screen.
  assert.match(src, /if \(this\._sayBarkAfterClose\(\)\) \{\s*this\._closeAfterTags\(\);\s*return;\s*\}\s*this\.showConversationOverMessage\(END_PROMPT\);\s*console\.log\('🏁 Story has reached an end point'\);/);
  // The bark goes through the bark system like an event bark, voiced for a voiced person.
  assert.match(src, /_sayBarkAfterClose\(\) \{[\s\S]{0,900}?showBark\(\{[\s\S]{0,400}?useTTS: this\.npc\?\.npcType === 'person' && !!this\.npc\?\.voice/);
});
