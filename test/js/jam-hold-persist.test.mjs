// holdWhileGlobal across a reload, and a released ring with the player busy (npc-manager.js _holdForGlobal,
// _exportGlobalHeld, _restoreGlobalHeldEntry, _attachRestoredGlobalHeld, _releaseGlobalHolds; state-sync.js
// timedMessagesKeyOf). A held mapping is saved with the timed texts (exportTimedMessages `held`), rebuilt from the
// NPC's own eventMappings on restore, and released once when the global clears. A released ring goes to the ringer
// even with the player busy; a call with no ring still waits for them.
// Run with: node test/js/jam-hold-persist.test.mjs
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
const dir = mkdtempSync(join(tmpdir(), 'jam-hold-persist-'));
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
{
  const toMjs = (s) => s.replace(/'\.\/(api-client|config)\.js'/g, "'./$1.mjs'");
  writeFileSync(join(dir, 'config.mjs'), readFileSync(join(js, 'config.js'), 'utf8'));
  writeFileSync(join(dir, 'api-client.mjs'), toMjs(readFileSync(join(js, 'api-client.js'), 'utf8')));
  writeFileSync(join(dir, 'state-sync.mjs'), toMjs(readFileSync(join(js, 'state-sync.js'), 'utf8')));
}

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
globalThis.window = { gameState: { globalVariables: {} } };
globalThis.document = { querySelector: () => null };
const { StateSync } = await import(pathToFileURL(join(dir, 'state-sync.mjs')).href);
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);
const dispatcher = () => ({ on() {}, off() {}, emit() {} });

const realNow = Date.now;
test.after(() => { Date.now = realNow; delete window.MinigameFramework; delete window.phoneRinger; delete window.npcManager; });

// The NPC's own mappings: the restore rebuilds each held config from these by index
const MAPPINGS = [
  { eventPattern: 'trace_shared', holdWhileGlobal: 'hax_jammed', onceOnly: true, condition: '!globalVars.told',
    setGlobal: { told: true }, sendTimedMessage: { message: 'Trace gone', delay: 0 } },
  { eventPattern: 'gallery_open', holdWhileGlobal: 'hax_jammed', onceOnly: true, conversationMode: 'phone-chat',
    targetKnot: 'gallery_call', ring: {} },
  { eventPattern: 'plain', sendTimedMessage: { message: 'Plain', delay: 0 } },
  { eventPattern: 'scripted', holdWhileGlobal: 'hax_jammed', conversationMode: 'phone-chat', targetKnot: 'scripted_call' }
];

function world({ register = true } = {}) {
  const clock = { t: 1_000_000 };
  Date.now = () => clock.t;
  window.MinigameFramework = { currentMinigame: null, isOpen: () => false };
  window.gameScenario = {};
  window.gameState.globalVariables = { hax_jammed: true };
  const g = window.gameState.globalVariables;
  const start = clock.t;
  const shown = [];
  const offers = [];
  const ringer = {
    active: false, cur: null, queued: 0,
    offer(o) { offers.push({ knot: o.knot }); this.cur = { knot: o.knot, state: 'ringing' }; return 'ringing'; },
    end() { this.cur = null; this.active = false; },
    callActive() { return this.active; },
    current() { return this.cur; },
    queueLength() { return this.queued; }
  };
  window.phoneRinger = ringer;
  const barkSystem = { showBark: (p) => { shown.push(p.message); }, answersInView: () => false };
  const mgr = new NPCManager(dispatcher(), barkSystem);
  mgr.gameStartTime = start;
  mgr.phoneTextGapMs = 4500;
  const registerHax = () => mgr.registerNPC('hax', { displayName: 'Agent HaX', npcType: 'phone', phoneId: 'hax_phone', eventMappings: MAPPINGS });
  if (register) registerHax();
  const run = (ms, step = 1000) => { for (let i = 0; i < ms; i += step) { clock.t += step; mgr._checkTimedMessages(); } };
  return { mgr, shown, offers, ringer, g, run, clock, registerHax };
}
const fire = (mgr, idx, data = {}) => mgr._handleEventMapping('hax', MAPPINGS[idx].eventPattern, mgr._buildMappingConfig(MAPPINGS[idx], idx), data);
const savedRow = (idx, extra = {}) => ({ npcId: 'hax', eventPattern: MAPPINGS[idx].eventPattern, handlerIndex: idx, global: 'hax_jammed', heldAtElapsedMs: 1000, eventData: {}, ...extra });
const json = (v) => JSON.parse(JSON.stringify(v));

test('P1. export carries the held mapping, no config, and only flat scalar event data', () => {
  const { mgr, clock } = world();
  clock.t += 5000;
  const data = { roomId: 'gallery', count: 3, ok: true, long: 'x'.repeat(201), nested: { a: 1 }, list: [1], nan: NaN, fn: () => 1, nil: null };
  for (let i = 0; i < 30; i++) data[`k${i}`] = i;
  fire(mgr, 0, data);
  const out = mgr.exportTimedMessages();
  assert.equal(out.held?.length, 1);
  const h = out.held[0];
  assert.deepEqual(Object.keys(h).sort(), ['eventData', 'eventPattern', 'global', 'handlerIndex', 'heldAtElapsedMs', 'npcId']);
  assert.deepEqual([h.npcId, h.eventPattern, h.handlerIndex, h.global, h.heldAtElapsedMs], ['hax', 'trace_shared', 0, 'hax_jammed', 5000]);
  assert.equal(h.eventData.roomId, 'gallery');
  assert.equal(h.eventData.count, 3);
  assert.equal(h.eventData.ok, true);
  for (const k of ['long', 'nested', 'list', 'nan', 'fn', 'nil']) assert.equal(k in h.eventData, false, k);
  assert.equal(Object.keys(h.eventData).length, 20, 'at most 20 keys');
});

test('P2. two exports of the same held set at different times are deep-equal (no resend while held)', () => {
  const { mgr, run } = world();
  fire(mgr, 0, { roomId: 'gallery' });
  fire(mgr, 1);
  const a = json(mgr.exportTimedMessages());
  run(30000);
  const b = json(mgr.exportTimedMessages());
  assert.equal(a.held?.length, 2);
  assert.deepEqual(a, b);
});

test('P3. StateSync: a new hold is one change, then repeated ticks while held send nothing', () => {
  const { mgr, run } = world();
  window.breakEscapeConfig = { gameId: 1, apiBasePath: '/games/1', csrfToken: 't' };
  window.currentPlayerRoom = 'lobby';
  window.npcManager = mgr;
  const sync = new StateSync();
  const first = sync.buildChanges();
  if (first) sync.confirm(first);
  fire(mgr, 0);
  const held = sync.buildChanges();
  assert.ok(held, 'the hold is a change');
  assert.equal(held.body.timedMessages?.held?.length, 1);
  sync.confirm(held);
  const resent = [];
  for (let n = 0; n < 5; n++) { run(5000); const again = sync.buildChanges(); if (again) { resent.push(again); sync.confirm(again); } }
  assert.deepEqual(resent, [], 'no resend while the same mappings stay held');
  delete window.npcManager;
});

test('P4. restore rebuilds the config by handlerIndex with the registration builder and keeps the release order', () => {
  const { mgr, clock } = world();
  clock.t += 60000;
  mgr.restoreTimedMessages({ pending: [], delivered: [], held: [savedRow(1, { heldAtElapsedMs: 9000 }), savedRow(0, { heldAtElapsedMs: 4000, eventData: { roomId: 'x' } })] });
  assert.equal(mgr._globalHeld.length, 2);
  const byIdx = Object.fromEntries(mgr._globalHeld.map((h) => [h.handlerIndex, h]));
  assert.deepEqual(json(byIdx[0].config), json(mgr._buildMappingConfig(MAPPINGS[0], 0)));
  assert.deepEqual(json(byIdx[1].config), json(mgr._buildMappingConfig(MAPPINGS[1], 1)));
  assert.equal(byIdx[0].eventKey, 'hax:trace_shared:0');
  assert.deepEqual(byIdx[0].eventData, { roomId: 'x' });
  assert.ok(byIdx[0].heldAt < byIdx[1].heldAt, 'the earlier hold stays first');
  assert.ok(byIdx[1].heldAt <= Date.now());
});

test('P5. restore before registerNPC waits, attaches when the NPC registers, and is still exported meanwhile', () => {
  const { mgr, registerHax } = world({ register: false });
  mgr.restoreTimedMessages({ pending: [], delivered: [], held: [savedRow(0)] });
  assert.equal(mgr._globalHeld.length, 0);
  assert.equal(mgr.exportTimedMessages().held?.length, 1, 'a pending restore is not lost by a save before the NPC registers');
  registerHax();
  assert.equal(mgr._globalHeld.length, 1);
  assert.equal(mgr._globalHeld[0].eventKey, 'hax:trace_shared:0');
  assert.equal(mgr._restoredGlobalHeldPending.length, 0);
});

test('P6. a row whose mapping is missing, has another pattern or another holdWhileGlobal is dropped', () => {
  const { mgr } = world();
  mgr.restoreTimedMessages({ held: [
    savedRow(0, { handlerIndex: 9 }),
    savedRow(0, { eventPattern: 'other_event' }),
    savedRow(0, { global: 'other_global' }),
    savedRow(2, { eventPattern: 'plain' }),          // that mapping has no holdWhileGlobal
    savedRow(0, { handlerIndex: -1 }),
    { npcId: 'hax' }, null, 'junk',
    savedRow(1)                                        // the one good row
  ] });
  assert.deepEqual(mgr._globalHeld.map((h) => h.eventKey), ['hax:gallery_open:1']);
});

test('P7. no duplicate eventKey: a row listed twice, or already held live, is held once', () => {
  const { mgr } = world();
  fire(mgr, 0);
  mgr.restoreTimedMessages({ held: [savedRow(0), savedRow(0), savedRow(1), savedRow(1)] });
  assert.deepEqual(mgr._globalHeld.map((h) => h.eventKey).sort(), ['hax:gallery_open:1', 'hax:trace_shared:0']);
});

test('P8. a restored hold runs once at release, and the next event does not run it again', () => {
  const { mgr, g, run, shown } = world();
  mgr.restoreTimedMessages({ held: [savedRow(0)] });
  g.hax_jammed = false;
  run(10000);
  assert.deepEqual(shown, ['Trace gone']);
  assert.equal(g.told, true);
  fire(mgr, 0);
  run(10000);
  assert.deepEqual(shown, ['Trace gone']);
});

test('P9. a restored hold whose condition went false (a game_loaded twin ran) drops at release, unspent', () => {
  const { mgr, g, run, shown } = world();
  mgr.restoreTimedMessages({ held: [savedRow(0)] });
  assert.equal(mgr._globalHeld.length, 1, 'restored');
  g.told = true;
  g.hax_jammed = false;
  run(10000);
  assert.deepEqual(shown, []);
  assert.equal(mgr._globalHeld.length, 0);
  assert.equal(mgr.triggeredEvents.has('hax:trace_shared:0'), false);
});

test('P10. a released ring goes to the ringer with the player busy; a live or queued call still holds it', () => {
  const { mgr, g, run, offers, ringer } = world();
  window.MinigameFramework.currentMinigame = { _sceneType: 'lockpicking' };   // playerIsBusy(): a lock is open
  fire(mgr, 1);
  ringer.queued = 1;   // another offer waits in the ringer
  g.hax_jammed = false;
  run(30000);
  assert.deepEqual(offers, [], 'the call gate still holds it while the ringer has a queued offer');
  ringer.queued = 0;
  run(6000);   // one gap after the ringer frees
  assert.deepEqual(offers.map((o) => o.knot), ['gallery_call'], 'handed to the ringer, which presents it over the lock');
  window.MinigameFramework.currentMinigame = null;
});

test('P11. a released phone-chat with no ring still waits while the player is busy', () => {
  const { mgr, g, run } = world();
  let pumped = 0;
  mgr._queueScriptedPhoneCall = () => { pumped++; };
  window.MinigameFramework.currentMinigame = { _sceneType: 'lockpicking' };
  fire(mgr, 3);
  g.hax_jammed = false;
  run(200000);
  assert.equal(pumped, 0, 'the scripted pump would close the lock: it waits');
  window.MinigameFramework.currentMinigame = null;
  run(10000);
  assert.equal(pumped, 1);
});

test('P12. clearDormancyHolds and destroy forget restored rows still waiting for their NPC', () => {
  const { mgr } = world({ register: false });
  mgr.restoreTimedMessages({ held: [savedRow(0)] });
  mgr.clearDormancyHolds();
  assert.equal(mgr.exportTimedMessages().held, undefined);
  mgr.restoreTimedMessages({ held: [savedRow(0)] });
  mgr.destroy();
  assert.equal(mgr._restoredGlobalHeldPending.length, 0);
});
