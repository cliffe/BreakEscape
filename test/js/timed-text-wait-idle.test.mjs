// sendTimedMessage.waitUntilIdle: a flagged text waits while any minigame (or chat, VM, modal) is open.
// npc-manager.js _checkTimedMessages: with scenario.holdTimedTextsWhileTalking set, a due text waits
// (undelivered, no pacing slot, still in the timed-message export) while a person-chat, phone-chat or
// notes minigame is open, then is released in trigger order at the phoneTextGapMs pace.
// Run with: bin/test-js test/js/timed-text-hold.test.mjs
import './helpers/phaser-alive-fs.mjs';
import { readFileSync, writeFileSync, mkdtempSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const sys = join(js, 'systems');
const dir = mkdtempSync(join(tmpdir(), 'wait-idle-'));
writeFileSync(join(dir, 'npc-los.mjs'), readFileSync(join(sys, 'npc-los.js'), 'utf8'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'), readFileSync(join(js, 'minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
let busyFix = (s) => s;
if (existsSync(join(sys, 'talk-busy.js'))) {
  writeFileSync(join(dir, 'talk-busy.mjs'), readFileSync(join(sys, 'talk-busy.js'), 'utf8'));
  busyFix = (s) => s.replace("'./talk-busy.js'", "'./talk-busy.mjs'");
}
writeFileSync(join(dir, 'npc-manager.mjs'),
  busyFix(readFileSync(join(sys, 'npc-manager.js'), 'utf8').replace("'./npc-los.js'", "'./npc-los.mjs'")
    .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'")));

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
globalThis.window = { gameState: { globalVariables: {} } };
globalThis.document = { querySelector: () => null };
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);
const dispatcher = () => ({ on() {}, off() {}, emit() {} });

const realNow = Date.now;
test.after(() => { Date.now = realNow; delete window.MinigameFramework; });

// A stand-in MinigameFramework: `open` is the current minigame (or null).

function setMinigame(sceneType, extra = {}) {
  const cur = !sceneType ? null : { sceneType, _sceneType: sceneType, params: {}, ...extra };
  window.MinigameFramework = cur
    ? { currentMinigame: cur, isOpen: (s) => s === sceneType }
    : { currentMinigame: null, isOpen: () => false };
  return cur;
}

function world({ talkHold = false } = {}) {
  const clock = { t: 1_000_000 };
  Date.now = () => clock.t;
  setMinigame(null);
  window.gameScenario = talkHold ? { holdTimedTextsWhileTalking: true } : {};
  window.gameState.globalVariables = {};
  delete window.isVmContextActive; delete window.openModalCount; delete window.gameConfirmOpen;
  const start = clock.t;
  const shown = [];
  const barkSystem = { showBark: (p) => { shown.push({ text: p.message, at: clock.t - start }); }, answersInView: () => false };
  const mgr = new NPCManager(dispatcher(), barkSystem);
  mgr.gameStartTime = start;
  mgr.registerNPC('hax', { displayName: 'Agent HaX', npcType: 'phone', phoneId: 'hax_phone' });
  const run = (seconds) => { for (let i = 0; i < seconds; i++) { clock.t += 1000; mgr._checkTimedMessages(); } };
  return { mgr, shown, run, clock, start };
}
// Queue through the real mapping path, so the flags are read from sendTimedMessage
const fire = (mgr, key, stm) => mgr._handleEventMapping('hax', key, { handlerIndex: 0, sendTimedMessage: stm }, {});
const texts = (shown) => shown.map((s) => s.text);

test('a flagged text is held while a non-chat minigame is open, delivered after it closes', () => {
  const { mgr, shown, run } = world();
  setMinigame('cyberchef');
  fire(mgr, 'e1', { message: 'Idle text', delay: 2000, waitUntilIdle: true });
  run(20);
  assert.deepEqual(texts(shown), []);
  assert.equal(mgr.timedMessages[0].delivered, false);
  setMinigame(null);
  run(2);
  assert.deepEqual(texts(shown), ['Idle text']);
  run(10);
  assert.equal(shown.length, 1, 'delivered once only');
});

test('a flagged text is held while a person-chat is open, delivered after it closes', () => {
  const { mgr, shown, run } = world();
  setMinigame('person-chat');
  fire(mgr, 'e1', { message: 'Idle text', delay: 1000, waitUntilIdle: true });
  run(15);
  assert.equal(shown.length, 0);
  setMinigame(null);
  run(2);
  assert.deepEqual(texts(shown), ['Idle text']);
});

test('a flagged text is held by the VM context and by a modal, not otherwise', () => {
  const { mgr, shown, run } = world();
  window.isVmContextActive = () => true;
  fire(mgr, 'e1', { message: 'Idle text', delay: 1000, waitUntilIdle: true });
  run(10);
  assert.equal(shown.length, 0);
  window.isVmContextActive = () => false;
  window.openModalCount = () => 1;
  run(10);
  assert.equal(shown.length, 0);
  window.openModalCount = () => 0;
  run(2);
  assert.equal(shown.length, 1);
});

test('a minigame that is mid-close does not hold a flagged text', () => {
  const { mgr, shown, run } = world();
  setMinigame('cyberchef', { _ending: true });
  fire(mgr, 'e1', { message: 'Idle text', delay: 1000, waitUntilIdle: true });
  run(3);
  assert.equal(shown.length, 1);
});

test('the cap releases a flagged text maxWaitMs after its due time even if still busy', () => {
  const { mgr, shown, run } = world();
  setMinigame('cyberchef');
  fire(mgr, 'e1', { message: 'Capped text', delay: 5000, waitUntilIdle: true, maxWaitMs: 10000 });
  run(14);            // due at 5 s, cap at 15 s
  assert.equal(shown.length, 0);
  run(2);
  assert.deepEqual(texts(shown), ['Capped text']);
  assert.ok(shown[0].at >= 15000 && shown[0].at <= 16000, `released at ${shown[0].at}`);
});

test('the default cap is 120 s past the due time', () => {
  const { mgr, shown, run } = world();
  setMinigame('cyberchef');
  fire(mgr, 'e1', { message: 'Default cap', delay: 1000, waitUntilIdle: true });
  run(120);           // 121 s is the cap
  assert.equal(shown.length, 0);
  run(2);
  assert.equal(shown.length, 1);
});

test('the cap does not override holdTimedTextsWhileTalking: a chat still holds it', () => {
  const { mgr, shown, run } = world({ talkHold: true });
  setMinigame('person-chat');
  fire(mgr, 'e1', { message: 'Idle text', delay: 1000, waitUntilIdle: true, maxWaitMs: 5000 });
  run(30);
  assert.equal(shown.length, 0);
  setMinigame(null);
  run(2);
  assert.equal(shown.length, 1);
});

test('an unflagged text is delivered on time while a non-chat minigame is open (today)', () => {
  const { mgr, shown, run } = world();
  setMinigame('cyberchef');
  fire(mgr, 'e1', { message: 'Plain text', delay: 3000 });
  run(4);
  assert.deepEqual(texts(shown), ['Plain text']);
  assert.equal(mgr.timedMessages[0].waitUntilIdle, false);
});

test('flagged text with nothing open is delivered on time', () => {
  const { mgr, shown, run } = world();
  fire(mgr, 'e1', { message: 'Idle text', delay: 3000, waitUntilIdle: true });
  run(2);
  assert.equal(shown.length, 0);
  run(2);
  assert.equal(shown.length, 1);
});

test('export and restore keep waitUntilIdle and maxWaitMs, and export adds no keys for unflagged texts', () => {
  const a = world();
  setMinigame('cyberchef');
  fire(a.mgr, 'e1', { message: 'Idle text', delay: 30000, waitUntilIdle: true, maxWaitMs: 7000 });
  fire(a.mgr, 'e2', { message: 'Plain text', delay: 30000 });
  const out = a.mgr.exportTimedMessages();
  assert.equal(out.pending.length, 2);
  const flagged = out.pending.find((p) => p.text === 'Idle text');
  const plain = out.pending.find((p) => p.text === 'Plain text');
  assert.equal(flagged.waitUntilIdle, true);
  assert.equal(flagged.maxWaitMs, 7000);
  assert.deepEqual(Object.keys(plain).sort(), ['id', 'npcId', 'phoneId', 'remainingMs', 'skipIfGlobal', 'targetKnot', 'text']);
  const b = world();
  setMinigame('cyberchef');
  b.mgr.restoreTimedMessages(JSON.parse(JSON.stringify(out)));
  const back = b.mgr.timedMessages.find((m) => m.text === 'Idle text');
  assert.equal(back.waitUntilIdle, true);
  assert.equal(back.maxWaitMs, 7000);
  b.run(31);
  assert.deepEqual(texts(b.shown), ['Plain text']);
  b.run(10);   // due at 30 s, cap 7 s: released at 37 s though still busy
  assert.deepEqual(texts(b.shown), ['Plain text', 'Idle text']);
});
