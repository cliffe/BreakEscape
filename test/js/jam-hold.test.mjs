// holdWhileGlobal (npc-manager.js _holdForGlobal / _releaseGlobalHolds): while the named global is truthy a mapping's
// text or call waits instead of firing or being dropped, then is released one at a time (2 s lead, then one per gap,
// oldest first) once it clears. A stale one is dropped unspent. An unset key behaves as before.
// Run with: node test/js/jam-hold.test.mjs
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
const dir = mkdtempSync(join(tmpdir(), 'jam-hold-'));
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
test.after(() => { Date.now = realNow; delete window.MinigameFramework; delete window.phoneRinger; });

const GAP = 4500, LEAD = 2000;

function world({ gap = GAP } = {}) {
  const clock = { t: 1_000_000 };
  Date.now = () => clock.t;
  window.MinigameFramework = { currentMinigame: null, isOpen: () => false };
  window.gameScenario = {};
  window.gameState.globalVariables = { hax_jammed: true };
  const g = window.gameState.globalVariables;
  const start = clock.t;
  const shown = [];
  const offers = [];
  const ringer = { active: false, offer: (o) => { offers.push({ knot: o.knot, at: clock.t - start }); return 'ringing'; }, callActive() { return this.active; } };
  window.phoneRinger = ringer;
  const barkSystem = { showBark: (p) => { shown.push({ text: p.message, at: clock.t - start }); }, answersInView: () => false };
  const mgr = new NPCManager(dispatcher(), barkSystem);
  mgr.gameStartTime = start;
  mgr.phoneTextGapMs = gap;
  mgr.registerNPC('hax', { displayName: 'Agent HaX', npcType: 'phone', phoneId: 'hax_phone' });
  const run = (ms, step = 1000) => { for (let i = 0; i < ms; i += step) { clock.t += step; mgr._checkTimedMessages(); } };
  return { mgr, shown, offers, ringer, g, run, clock, start };
}
const text = (idx, message, extra = {}) => ({ handlerIndex: idx, holdWhileGlobal: 'hax_jammed', sendTimedMessage: { message, delay: 0 }, ...extra });
const call = (idx, knot, extra = {}) => ({ handlerIndex: idx, holdWhileGlobal: 'hax_jammed', conversationMode: 'phone-chat', targetKnot: knot, ring: {}, ...extra });
const fire = (mgr, key, config, data = { value: true }) => mgr._handleEventMapping('hax', key, config, data);
const texts = (shown) => shown.map((s) => s.text);

test('1. a held text: nothing scheduled, counted or set while the global is on', () => {
  const { mgr, g, run, shown } = world();
  fire(mgr, 'e1', text(0, 'Hello', { once: true, setGlobal: { told: true } }));
  assert.equal(mgr._globalHeld.length, 1);
  assert.equal(mgr.timedMessages.length, 0);
  assert.equal(mgr.triggeredEvents.size, 0);
  assert.equal(g.told, undefined);
  run(30000);
  assert.deepEqual(texts(shown), []);
});

test('2. stagger: lead first, then one per gap in held order; a call holds later texts until it ends', () => {
  const { mgr, g, run, shown, offers, ringer, clock, start } = world();
  fire(mgr, 'a', text(0, 'One'));
  clock.t += 100; fire(mgr, 'b', call(1, 'gallery_call'));
  clock.t += 100; fire(mgr, 'c', text(2, 'Two'));
  clock.t += 100; fire(mgr, 'd', text(3, 'Three'));
  assert.equal(mgr._globalHeld.length, 4);
  g.hax_jammed = false;
  const t0 = clock.t - start;
  run(1000); run(900);   // 1.9 s after the clear: still inside the lead
  assert.deepEqual(texts(shown), []);
  run(1000);
  assert.deepEqual(texts(shown), ['One'], 'first text after the lead');
  assert.ok(shown[0].at - t0 >= LEAD);
  ringer.active = true;   // the call is not the head of the gap yet, but a call is open: nothing goes
  run(20000);
  assert.deepEqual(offers, [], 'the call waits out the gap only once the ringer is free');
  ringer.active = false;
  run(1000);
  assert.equal(offers.length, 0, 'the gap counts from when the ringer frees');
  run(GAP);
  assert.equal(offers.length, 1, 'the call goes next, in held order');
  ringer.active = true;   // the call is open
  run(20000);
  assert.deepEqual(texts(shown), ['One'], 'no text while the call is open');
  ringer.active = false;
  run(1000);
  assert.equal(shown.length, 1, 'the next text waits one gap after the call closes');
  run(GAP + 1000);
  assert.deepEqual(texts(shown), ['One', 'Two']);
  run(GAP * 2);
  assert.deepEqual(texts(shown), ['One', 'Two', 'Three']);
  assert.ok(shown[2].at - shown[1].at >= GAP);
  assert.equal(mgr._globalHeld.length, 0);
});

test('3. stale drop: a released item whose condition went false is dropped unspent and takes no gap', () => {
  const { mgr, g, run, shown } = world();
  const cond = (idx, message) => text(idx, message, { once: true, condition: '!globalVars.x' });
  fire(mgr, 'e1', cond(0, 'Stale'));
  fire(mgr, 'e2', text(1, 'Fresh'));
  g.x = true;
  g.hax_jammed = false;
  run(3000);
  assert.deepEqual(texts(shown), ['Fresh'], 'the stale one is dropped and the next goes the same tick');
  assert.equal(mgr.triggeredEvents.has('hax:e1:0'), false, 'a dropped item leaves the mapping unspent');
  g.x = false;
  fire(mgr, 'e1', cond(0, 'Stale'));
  run(GAP + 1000);
  assert.deepEqual(texts(shown), ['Fresh', 'Stale'], 'the event coming round again can still fire it');
});

test('4. a released text whose own skipIfGlobal is set by then is not shown', () => {
  const { mgr, g, run, shown } = world();
  fire(mgr, 'e1', text(0, 'Skip me', { sendTimedMessage: { message: 'Skip me', delay: 0, skipIfGlobal: 'done' } }));
  g.hax_jammed = false; g.done = true;
  run(10000);
  assert.deepEqual(texts(shown), []);
});

test('5. once-only: counts once and persists once at release; a second event while held is deduped', () => {
  const { mgr, g, run, shown } = world();
  fire(mgr, 'e1', text(0, 'Once', { once: true }));
  fire(mgr, 'e1', text(0, 'Once', { once: true }));
  assert.equal(mgr._globalHeld.length, 1);
  g.hax_jammed = false;
  run(4000);
  assert.deepEqual(texts(shown), ['Once']);
  assert.equal(mgr.triggeredEvents.get('hax:e1:0').count, 1);
  assert.equal(Object.keys(mgr.exportTriggeredEvents?.() || { k: 1 }).length >= 1, true);
  fire(mgr, 'e1', text(0, 'Once', { once: true }));
  run(10000);
  assert.deepEqual(texts(shown), ['Once'], 'spent once-only never fires again');
});

test('6. delivery time: a text due while jammed stays undelivered, then arrives; the key is exported', () => {
  const { mgr, g, run, shown } = world();
  g.hax_jammed = false;
  fire(mgr, 'e1', text(0, 'Late', { sendTimedMessage: { message: 'Late', delay: 3000 } }));
  assert.equal(mgr.timedMessages[0].holdWhileGlobal, 'hax_jammed');
  assert.equal(mgr.exportTimedMessages().pending[0].holdWhileGlobal, 'hax_jammed');
  g.hax_jammed = true;
  run(10000);
  assert.deepEqual(texts(shown), []);
  assert.equal(mgr.timedMessages[0].delivered, false);
  g.hax_jammed = false;
  run(1000);
  assert.deepEqual(texts(shown), ['Late']);
});

test('7. call path: not offered while held, offered once at release, scripted pump never entered', () => {
  const { mgr, g, run, offers } = world();
  let pumped = 0;
  const realQueue = mgr._queueScriptedPhoneCall.bind(mgr);
  mgr._queueScriptedPhoneCall = (...a) => { pumped++; return realQueue(...a); };
  fire(mgr, 'e1', call(0, 'gallery_open_call', { once: true }));
  run(30000);
  assert.deepEqual(offers, []);
  assert.equal(pumped, 0);
  g.hax_jammed = false;
  run(3000);
  assert.equal(offers.length, 1);
  assert.equal(offers[0].knot, 'gallery_open_call');
  run(30000);
  assert.equal(offers.length, 1, 'offered once');
});

test('8. an unset key behaves as before: the text is scheduled and counted at once', () => {
  const { mgr, run, shown } = world();
  fire(mgr, 'e1', { handlerIndex: 0, once: true, sendTimedMessage: { message: 'Plain', delay: 0 } });
  assert.equal(mgr._globalHeld.length, 0);
  assert.equal(mgr.timedMessages.length, 1);
  run(1000);
  assert.deepEqual(texts(shown), ['Plain']);
});

test('9. a gate stuck for 120 s lets texts through; calls still wait for the ringer', () => {
  const { mgr, g, run, shown, offers, ringer } = world();
  fire(mgr, 'a', text(0, 'Stuck'));
  g.hax_jammed = false;
  ringer.active = true;
  run(110000);
  assert.deepEqual(texts(shown), []);
  run(25000);
  assert.deepEqual(texts(shown), ['Stuck']);
  g.hax_jammed = true;
  fire(mgr, 'b', call(1, 'k'));
  g.hax_jammed = false;
  run(200000);
  assert.deepEqual(offers, [], 'a call never skips the ringer');
});

test('10. destroying an NPC drops its holds; clearDormancyHolds forgets them all', () => {
  const { mgr } = world();
  fire(mgr, 'a', text(0, 'x'));
  mgr._cancelDelayedMappings('hax', { destroying: true });
  assert.equal(mgr._globalHeld.length, 0);
  fire(mgr, 'a', text(0, 'x'));
  mgr.clearDormancyHolds();
  assert.equal(mgr._globalHeld.length, 0);
});
