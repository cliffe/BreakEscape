// E1: opt-in hold of timed phone texts while the player is talking.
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
const dir = mkdtempSync(join(tmpdir(), 'e1-hold-'));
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
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);
const dispatcher = () => ({ on() {}, off() {}, emit() {} });

const realNow = Date.now;
test.after(() => { Date.now = realNow; delete window.MinigameFramework; });

// A stand-in MinigameFramework: `open` is the current minigame (or null).
function setMinigame(sceneType, extra = {}) {
  window.MinigameFramework = sceneType
    ? { currentMinigame: { sceneType, params: {}, ...extra }, isOpen: (s) => s === sceneType }
    : { currentMinigame: null, isOpen: () => false };
}

function world({ optIn = true, gapMs } = {}) {
  const clock = { t: 1_000_000 };
  Date.now = () => clock.t;
  setMinigame(null);
  window.gameScenario = optIn ? { holdTimedTextsWhileTalking: true } : {};
  window.gameState.globalVariables = {};
  const start = clock.t;
  const shown = [];
  const barkSystem = { showBark: (p) => { shown.push({ text: p.message, at: clock.t - start }); }, answersInView: () => false };
  const mgr = new NPCManager(dispatcher(), barkSystem);
  mgr.gameStartTime = start;
  if (gapMs !== undefined) mgr.phoneTextGapMs = gapMs;
  mgr.registerNPC('hax', { displayName: 'Agent HaX', npcType: 'phone', phoneId: 'hax_phone' });
  mgr.registerNPC('ghost', { displayName: 'Ghost', npcType: 'phone', phoneId: 'ghost_phone' });
  const run = (seconds) => { for (let i = 0; i < seconds; i++) { clock.t += 1000; mgr._checkTimedMessages(); } };
  return { mgr, shown, run, clock, start };
}
const queue = (mgr, id, text, triggerTime, extra = {}) =>
  mgr.scheduleTimedMessage({ id, npcId: extra.npcId || 'hax', text, triggerTime, phoneId: 'hax_phone', ...extra });
const hist = (mgr, npc = 'hax') => (mgr.conversationHistory.get(npc) || []).map((m) => m.text);

test('1 phone-chat open: the due text is held, then delivered once after the chat closes, after the last row', () => {
  const { mgr, shown, run } = world();
  mgr.addMessage('hax', 'player', 'Player reply');
  setMinigame('phone-chat');
  queue(mgr, 'a', 'Held text', 1000);
  run(10);
  assert.equal(shown.length, 0);
  assert.deepEqual(hist(mgr), ['Player reply']);
  assert.equal(mgr.timedMessages[0].delivered, false);
  setMinigame(null);
  run(3);
  assert.equal(shown.length, 1);
  assert.deepEqual(hist(mgr), ['Player reply', 'Held text']);
  run(10);
  assert.equal(shown.length, 1, 'delivered once only');
});

test('2 person-chat open: a different contact\'s text is held, then delivered on close', () => {
  const { mgr, shown, run } = world();
  setMinigame('person-chat');
  queue(mgr, 'g', 'From Ghost', 500, { npcId: 'ghost' });
  run(8);
  assert.equal(shown.length, 0);
  assert.deepEqual(hist(mgr, 'ghost'), []);
  setMinigame(null);
  run(2);
  assert.deepEqual(shown.map((s) => s.text), ['From Ghost']);
});

test('3 two texts held: released in trigger order, second not before phoneTextGapMs', () => {
  const { mgr, shown, run } = world();
  setMinigame('phone-chat');
  queue(mgr, 'late', 'Second', 900);
  queue(mgr, 'early', 'First', 300);
  run(10);
  assert.equal(shown.length, 0);
  setMinigame(null);
  run(12);
  assert.deepEqual(shown.map((s) => s.text), ['First', 'Second']);
  assert.ok(shown[1].at - shown[0].at >= 4500, `gap was ${shown[1].at - shown[0].at}`);
});

test('4 skipIfGlobal that turns true during the hold: dropped on release', () => {
  const { mgr, shown, run } = world();
  setMinigame('phone-chat');
  queue(mgr, 'a', 'Stale', 500, { skipIfGlobal: 'done' });
  run(5);
  assert.equal(mgr.timedMessages[0].delivered, false);
  window.gameState.globalVariables.done = true;
  setMinigame(null);
  run(3);
  assert.equal(shown.length, 0);
  assert.deepEqual(hist(mgr), []);
  assert.equal(mgr.timedMessages[0].delivered, true);
});

test('5 opt-in off: delivered while a chat is open, as today', () => {
  const { mgr, shown, run } = world({ optIn: false });
  setMinigame('phone-chat');
  queue(mgr, 'a', 'Straight in', 500);
  run(3);
  assert.deepEqual(shown.map((s) => s.text), ['Straight in']);
  assert.deepEqual(hist(mgr), ['Straight in']);
});

test('6 deliverWhileTalking: true is delivered while a chat is open even with the opt-in', () => {
  const { mgr, shown, run } = world();
  setMinigame('person-chat');
  queue(mgr, 'a', 'Urgent', 500, { deliverWhileTalking: true });
  queue(mgr, 'b', 'Waits', 600);
  run(3);
  assert.deepEqual(shown.map((s) => s.text), ['Urgent']);
  setMinigame(null);
  run(8);
  assert.deepEqual(shown.map((s) => s.text), ['Urgent', 'Waits']);
});

test('6b a mapping sendTimedMessage carries deliverWhileTalking onto the queued text', () => {
  const { mgr } = world();
  mgr.scheduleTimedMessage({ npcId: 'hax', text: 'x', triggerTime: 0, deliverWhileTalking: true });
  mgr.scheduleTimedMessage({ npcId: 'hax', text: 'y', triggerTime: 0 });
  assert.equal(mgr.timedMessages[0].deliverWhileTalking, true);
  assert.equal(!!mgr.timedMessages[1].deliverWhileTalking, false);
});

test('7 export while held, restore on a fresh manager: undelivered, delivered once after load when idle', () => {
  const a = world();
  setMinigame('phone-chat');
  queue(a.mgr, 'map:ev:1', 'Survives reload', 500);
  a.run(5);
  const saved = JSON.parse(JSON.stringify(a.mgr.exportTimedMessages()));
  assert.equal(saved.pending.length, 1);
  assert.equal(a.shown.length, 0);
  const b = world();
  b.mgr.restoreTimedMessages(saved);
  setMinigame('phone-chat');
  b.run(3);
  assert.equal(b.shown.length, 0, 'still held after the load while a chat is open');
  setMinigame(null);
  b.run(3);
  assert.deepEqual(b.shown.map((s) => s.text), ['Survives reload']);
  b.run(10);
  assert.equal(b.shown.length, 1);
  assert.equal(b.mgr.exportTimedMessages().pending.length, 0, 'released entry leaves the export');
});

test('8 notes counts as busy; a recovery console does not; a child of a chat does', () => {
  let w = world();
  setMinigame('notes');
  queue(w.mgr, 'a', 'Notes hold', 100);
  w.run(4);
  assert.equal(w.shown.length, 0);

  w = world();
  setMinigame('backup-recovery');
  queue(w.mgr, 'a', 'Console ok', 100);
  w.run(4);
  assert.deepEqual(w.shown.map((s) => s.text), ['Console ok']);

  w = world();
  setMinigame('lookup', { params: { returnTo: { sceneType: 'phone-chat' } } });
  queue(w.mgr, 'a', 'Child hold', 100);
  w.run(4);
  assert.equal(w.shown.length, 0);

  w = world();
  setMinigame('phone-chat', { _ending: true });
  queue(w.mgr, 'a', 'Closing', 100);
  w.run(4);
  assert.deepEqual(w.shown.map((s) => s.text), ['Closing'], 'a chat mid-close no longer counts');
});

test('9 long hold: 6 texts due in one open chat all release in order, gaps kept, none lost or doubled', () => {
  const { mgr, shown, run } = world();
  setMinigame('phone-chat');
  for (let i = 1; i <= 6; i++) queue(mgr, `t${i}`, `Text ${i}`, 1000 * i);
  run(30);
  assert.equal(shown.length, 0);
  setMinigame(null);
  run(40);
  assert.deepEqual(shown.map((s) => s.text), [1, 2, 3, 4, 5, 6].map((i) => `Text ${i}`));
  for (let i = 1; i < 6; i++) assert.ok(shown[i].at - shown[i - 1].at >= 4500);
  assert.deepEqual(hist(mgr), [1, 2, 3, 4, 5, 6].map((i) => `Text ${i}`));
});

test('10 sync: the export does not grow across repeated reads while held, and shrinks as texts release', () => {
  const { mgr, run } = world();
  setMinigame('phone-chat');
  for (let i = 1; i <= 6; i++) queue(mgr, `t${i}`, `Text ${i}`, 100 * i);
  run(5);
  const first = mgr.exportTimedMessages();
  run(20);
  const second = mgr.exportTimedMessages();
  assert.equal(first.pending.length, 6);
  assert.deepEqual(second.pending.map((p) => p.id), first.pending.map((p) => p.id));
  assert.equal(JSON.stringify(second).length, JSON.stringify(first).length, 'payload size is stable while held');
  assert.equal(second.delivered.length, 0);
  setMinigame(null);
  run(60);
  assert.equal(mgr.exportTimedMessages().pending.length, 0, 'released entries are cleared');
});

test('11 a held text takes no pacing slot: a text after the hold is not delayed by an earlier one', () => {
  const { mgr, shown, run } = world();
  queue(mgr, 'a', 'Before', 100);
  run(2);
  assert.equal(shown.length, 1);
  setMinigame('phone-chat');
  queue(mgr, 'b', 'Held', 2500);
  run(10);
  assert.equal(shown.length, 1);
  setMinigame(null);
  run(1);
  assert.equal(shown.length, 2, 'released at once: gap since "Before" already passed');
});
