// P139: delayed barks (eventMappings delayMs) whose delay runs out while a minigame is open wait in
// npc-manager.js _scheduleDelayedMapping, polling every DELAYED_MAPPING_RETRY_MS. This records what
// the player sees and hears when two or three of them come due under one minigame and it closes:
// when each line shows, how long it stays, and whether its voice is cut off or talked over.
// Real NPC manager and real bark system on jsdom, a fake clock, and a fake voice per NPC.
// Run with: node test/js/delayed-bark-pacing.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const sys = join(js, 'systems');
const dir = mkdtempSync(join(tmpdir(), 'delayed-bark-pacing-'));
for (const [from, to] of [['systems/npc-los.js', 'npc-los.mjs'], ['systems/talk-busy.js', 'talk-busy.mjs'],
  ['systems/timed-text-hold.js', 'timed-text-hold.mjs'],
  ['minigames/phone-chat/phone-chat-speaker.js', 'phone-chat-speaker.mjs']]) {
  if (existsSync(join(js, from))) writeFileSync(join(dir, to), readFileSync(join(js, from), 'utf8'));
}
writeFileSync(join(dir, 'npc-manager.mjs'), readFileSync(join(sys, 'npc-manager.js'), 'utf8')
  .replace("'./npc-los.js'", "'./npc-los.mjs'")
  .replace("'./talk-busy.js'", "'./talk-busy.mjs'")
  .replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
  .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'")
  .replace("'../utils/parse-literal.js'", JSON.stringify(pathToFileURL(join(js, 'utils/parse-literal.js')).href)));

const savedConsole = {};
for (const k of ['log', 'info', 'debug', 'warn']) { savedConsole[k] = console[k]; console[k] = () => {}; }
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const inert = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : inert()), apply: () => inert(), set: () => true });
globalThis.AudioContext = window.AudioContext = function AudioContext() { return inert(); };

// ---- fake clock: every timer the two modules set runs on it ----
const real = { setTimeout, clearTimeout, setInterval, clearInterval, now: Date.now };
const clock = { t: 1_000_000, timers: [], seq: 0 };
function fakeSet(cb, ms = 0, ...args) {
  const t = { id: ++clock.seq, at: clock.t + Math.max(0, Number(ms) || 0), cb, args, live: true, every: null };
  clock.timers.push(t);
  return t;
}
const fakeClear = (t) => { if (t && typeof t === 'object') t.live = false; };
function fakeInterval(cb, ms = 0, ...args) { const t = fakeSet(cb, ms, ...args); t.every = Math.max(1, Number(ms) || 1); return t; }
globalThis.setTimeout = window.setTimeout = fakeSet;
globalThis.clearTimeout = window.clearTimeout = fakeClear;
globalThis.setInterval = window.setInterval = fakeInterval;
globalThis.clearInterval = window.clearInterval = fakeClear;
globalThis.requestAnimationFrame = window.requestAnimationFrame = (f) => fakeSet(() => f(clock.t), 16);
globalThis.cancelAnimationFrame = window.cancelAnimationFrame = fakeClear;
Date.now = () => clock.t;
const flush = async () => { for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r)); };
async function advance(ms) {
  const end = clock.t + ms;
  for (;;) {
    await flush();
    const due = clock.timers.filter((t) => t.live && t.at <= end).sort((a, b) => a.at - b.at || a.id - b.id)[0];
    if (!due) break;
    clock.t = Math.max(clock.t, due.at);
    if (due.every) due.at = clock.t + due.every; else due.live = false;
    try { due.cb(...due.args); } catch (e) { /* a timer that throws is the module's business */ }
  }
  clock.t = end;
  clock.timers = clock.timers.filter((t) => t.live);
  await flush();
}

const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);
const { default: NPCBarkSystem } = await import(pathToFileURL(join(sys, 'npc-barks.js')).href);
after(() => {
  Object.assign(globalThis, { setTimeout: real.setTimeout, clearTimeout: real.clearTimeout, setInterval: real.setInterval, clearInterval: real.clearInterval });
  Date.now = real.now;
  for (const [k, f] of Object.entries(savedConsole)) console[k] = f;
});

// A voice per NPC: plays `voiceMs` of audio, records when it started and whether it was cut off
const VOICE_MS = 3000;
function fakeVoice(log) {
  const listeners = new Map();
  const audio = {
    paused: true, ended: false, src: '', currentTime: 0,
    addEventListener: (e, f) => { if (!listeners.has(e)) listeners.set(e, new Set()); listeners.get(e).add(f); },
    removeEventListener: (e, f) => listeners.get(e)?.delete(f),
    removeAttribute() {}, pause() { audio.paused = true; },
    fire: (e) => { for (const f of [...(listeners.get(e) || [])]) f(); },
  };
  const mgr = {
    audio, playSeq: 0, playing: false, currentText: null, enabled: true,
    async play(npcId, text) {
      ++mgr.playSeq;
      mgr.stop();
      const row = { npcId, text, start: clock.t, end: null, cut: false };
      log.push(row);
      mgr._row = row;
      mgr.currentText = text; mgr.playing = true; audio.paused = false; audio.ended = false;
      mgr._endTimer = setTimeout(() => {
        row.end = clock.t; mgr.playing = false; audio.paused = true; audio.ended = true; mgr._row = null; audio.fire('ended');
      }, VOICE_MS);
      return VOICE_MS;
    },
    stop() {
      mgr.currentText = null;
      if (mgr.playing && mgr._row) {
        clearTimeout(mgr._endTimer);
        mgr._row.end = clock.t; mgr._row.cut = true; mgr._row = null;
        mgr.playing = false; audio.paused = true; audio.fire('pause');
      }
    },
    setDistanceGain() {}, setEnabled() {},
  };
  return mgr;
}

function setMinigame(sceneType) {
  const current = sceneType ? { sceneType, _sceneType: sceneType, params: {} } : null;
  window.MinigameFramework = { currentMinigame: current, holdsBarks: () => !!current && sceneType !== 'phone-chat', isOpen: (s) => s === sceneType };
}

function makeDispatcher() {
  const listeners = new Map();
  return {
    on(name, cb) { listeners.set(name, [...(listeners.get(name) || []), cb]); },
    off(name, cb) { listeners.set(name, (listeners.get(name) || []).filter((f) => f !== cb)); },
    emit(name, data) { (listeners.get(name) || []).slice().forEach((cb) => cb(data)); },
  };
}

// barks: [{ npc, text, delayMs }]; one mapping each on its own event
function world(barksSpec) {
  clock.timers = [];
  document.body.innerHTML = '';
  setMinigame(null);
  window.currentConversationMinigameType = null;
  window.phoneRinger = null;
  window.npcWorldBubbles = null;
  window.gameScenario = {};
  window.gameState = { globalVariables: {} };
  const barks = new NPCBarkSystem(null);
  barks.init();
  barks.playBarkSound = () => {};
  const voices = [];
  const dispatcher = makeDispatcher();
  window.eventDispatcher = dispatcher;   // setGlobal announces global_variable_changed here
  const mgr = new NPCManager(dispatcher, barks);
  barks.npcManager = window.npcManager = mgr;
  mgr.gameStartTime = clock.t;
  const byNpc = new Map();
  barksSpec.forEach((b, i) => {
    if (!byNpc.has(b.npc)) byNpc.set(b.npc, []);
    byNpc.get(b.npc).push({ eventPattern: b.pattern || `item_picked_up:thing_${i}`, ...(b.text ? { bark: b.text } : {}), ...(b.delayMs ? { delayMs: b.delayMs } : {}), onceOnly: true, ...(b.extra || {}) });
  });
  for (const [npc, eventMappings] of byNpc) {
    mgr.registerNPC(npc, { displayName: npc, npcType: 'person', voice: { name: 'x' }, eventMappings });
    barks.ttsManagers.set(npc, fakeVoice(voices));
  }
  // what the player sees: each toast's text, when it was added and when it left the DOM
  const seen = [];
  const watch = new window.MutationObserver((recs) => {
    for (const r of recs) {
      for (const n of r.addedNodes) if (n.classList?.contains('npc-bark')) seen.push({ el: n, text: n.textContent, shown: clock.t, gone: null });
      for (const n of r.removedNodes) { const row = seen.find((s) => s.el === n && s.gone === null); if (row) row.gone = clock.t; }
    }
  });
  watch.observe(document.body, { childList: true, subtree: true });
  const emit = (i) => dispatcher.emit(`item_picked_up:thing_${i}`, {});
  return { mgr, barks, voices, seen, emit, watch };
}

function report(label, w, closedAt) {
  const rel = (t) => (t === null ? null : t - closedAt);
  const rows = w.seen.map((s) => ({ text: s.text.replace(/\s+/g, ' ').trim().slice(0, 40), shownAfterClose: rel(s.shown), stayedMs: s.gone === null ? 'still up' : s.gone - s.shown }));
  const voices = w.voices.map((v) => ({ text: v.text, startAfterClose: rel(v.start), playedMs: v.end === null ? 'playing' : v.end - v.start, cut: v.cut }));
  savedConsole.log(`\n${label}\n toasts: ${JSON.stringify(rows)}\n voices: ${JSON.stringify(voices)}`);
}

// Voices overlapping in time (two NPCs talking at once) are as bad as a cut-off: neither is heard
function overlaps(voices) {
  const out = [];
  for (let i = 0; i < voices.length; i++) for (let j = i + 1; j < voices.length; j++) {
    const a = voices[i], b = voices[j];
    const aEnd = a.end ?? Infinity, bEnd = b.end ?? Infinity;
    if (a.start < bEnd && b.start < aEnd) out.push([a.text, b.text]);
  }
  return out;
}

async function scenario(spec, label, { beforeClose = () => {}, afterClose = async () => {}, quiet = false, parked = spec.length } = {}) {
  const w = world(spec);
  setMinigame('lockpicking');
  // events 170 ms apart, so each mapping polls on its own phase as it would in a game
  for (let i = 0; i < parked; i++) { w.emit(i); await advance(170); }
  await advance(10_000);   // every delay ran out under the minigame
  assert.equal(w.seen.length, 0, 'nothing shows over the minigame');
  assert.equal(w.voices.length, 0, 'nothing is voiced over the minigame');
  beforeClose(w);
  setMinigame(null);
  w.barks.drainDeferredBarks();   // minigame-manager.js does this on close
  const closedAt = clock.t;
  w.closedAt = closedAt;
  await afterClose(w);
  await advance(40_000);
  if (!quiet) report(label, w, closedAt);
  w.watch.disconnect();
  return w;
}

const LINES = ['Alpha line one here.', 'Bravo line two here.', 'Charlie line three here.'];

for (const [label, spec] of [
  ['two NPCs, two delayed barks', [{ npc: 'ana', text: LINES[0], delayMs: 2000 }, { npc: 'ben', text: LINES[1], delayMs: 3000 }]],
  ['three NPCs, three delayed barks', [{ npc: 'ana', text: LINES[0], delayMs: 2000 }, { npc: 'ben', text: LINES[1], delayMs: 3000 }, { npc: 'cat', text: LINES[2], delayMs: 4000 }]],
  ['one NPC, two delayed barks', [{ npc: 'ana', text: LINES[0], delayMs: 2000 }, { npc: 'ana', text: LINES[1], delayMs: 3000 }]],
]) {
  test(`${label}: each shows, in the order it came due, and each voice is heard whole and alone`, async () => {
    const w = await scenario(spec, label);
    assert.equal(w.seen.length, spec.length, 'every line is shown');
    assert.deepEqual(w.seen.map((s) => spec.findIndex((b) => s.text.includes(b.text))), spec.map((_, i) => i), 'in the order they came due');
    assert.equal(w.voices.length, spec.length, 'every line is voiced');
    assert.deepEqual(w.voices.filter((v) => v.cut).map((v) => v.text), [], 'no voice is cut off');
    assert.deepEqual(overlaps(w.voices), [], 'no two voices play at once');
  });
}

test('guard: a single delayed bark under a minigame shows once it closes (within one poll)', async () => {
  const w = await scenario([{ npc: 'ana', text: LINES[0], delayMs: 2000 }], 'single delayed bark');
  assert.equal(w.seen.length, 1);
  assert.equal(w.voices.length, 1);
  assert.equal(w.voices[0].cut, false);
});

test('guard: a single delayed bark with no minigame shows on time', async () => {
  const w = world([{ npc: 'ana', text: LINES[0], delayMs: 2000 }]);
  const start = clock.t;
  w.emit(0);
  await advance(1990);
  assert.equal(w.seen.length, 0);
  await advance(20);
  assert.equal(w.seen.length, 1);
  assert.ok(w.seen[0].shown - start >= 2000 && w.seen[0].shown - start <= 2010);
  w.watch.disconnect();
});

const TWO = [{ npc: 'ana', text: LINES[0], delayMs: 2000 }, { npc: 'ben', text: LINES[1], delayMs: 3000 }];

test('guard: a delayed mapping with no bark (setGlobal only) runs at the close as before, not paced', async () => {
  let setAt = null;
  const spec = [...TWO, { npc: 'cat', text: null, delayMs: 2500, extra: { setGlobal: { cat_done: true } } }];
  const w = await scenario(spec, 'setGlobal beside two barks', { quiet: true, afterClose: async () => {
    for (let i = 0; i < 60 && setAt === null; i++) { await advance(10); if (window.gameState.globalVariables.cat_done === true) setAt = clock.t; }
  } });
  assert.ok(setAt !== null && setAt - w.closedAt <= 500, `set within one poll of the close (${setAt - w.closedAt} ms)`);
  assert.equal(w.seen.length, 2);
});

test('guard: once-only marks are spent by the paced release; the events again show nothing', async () => {
  const w = await scenario(TWO, 'once-only', { quiet: true });
  assert.equal(w.seen.length, 2);
  w.watch.observe(document.body, { childList: true, subtree: true });
  w.emit(0); w.emit(1);
  await advance(20_000);
  assert.equal(w.seen.length, 2, 'no repeat');
  w.watch.disconnect();
});

test('guard: a condition is re-read when the mapping fires: false at the close, that bark is dropped and the next goes at once', async () => {
  window.gameState = { globalVariables: {} };
  const spec = [{ ...TWO[0], extra: { condition: 'globalVars.still_true === true' } }, TWO[1]];
  const w = await scenario(spec, 'condition re-read', { quiet: true, beforeClose: () => {
    window.gameState.globalVariables.still_true = false;
  } });
  assert.deepEqual(w.seen.map((s) => s.text.includes(LINES[1])), [true]);
  assert.ok(w.seen[0].shown - w.closedAt <= 500);
});

test('guard: a parked bark whose NPC is cancelled (moved, re-registered) never shows; the other does', async () => {
  const w = await scenario(TWO, 'cancelled while parked', { quiet: true, beforeClose: (w) => w.mgr._cancelDelayedMappings('ana') });
  assert.deepEqual(w.seen.map((s) => s.text.includes(LINES[1])), [true]);
  assert.equal(w.mgr._parkedDelayed.size, 0, 'nothing left parked');
});

test('guard: the freeze: once the barks are silenced (debrief), nothing shows or speaks at the close', async () => {
  const w = await scenario(TWO, 'silenced', { quiet: true, beforeClose: (w) => { w.barks.silenced = true; } });
  assert.equal(w.seen.length, 0);
  assert.equal(w.voices.length, 0);
});

test('a minigame opened between two paced barks holds the second until it closes', async () => {
  const w = await scenario(TWO, 'minigame reopened', { quiet: true, afterClose: async (w) => {
    await advance(1000);
    setMinigame('pin');
    await advance(10_000);
    assert.equal(w.seen.length, 1, 'only the first so far');
    setMinigame(null);
    w.barks.drainDeferredBarks();
  } });
  assert.equal(w.seen.length, 2);
  assert.deepEqual(w.voices.filter((v) => v.cut), []);
  assert.deepEqual(overlaps(w.voices), []);
});

// ---- P139 R1: a line that is not one of the parked delayed barks shows exactly when it did before the
// pacing (f700d4a5d2). The times below were measured on that commit with this same harness. ----
const THREE = [{ npc: 'ana', text: LINES[0], delayMs: 2000 }, { npc: 'ben', text: LINES[1], delayMs: 3000 }, { npc: 'cat', text: LINES[2], delayMs: 4000 }];
const shownAt = (w, text) => { const r = w.seen.find((s) => s.text.includes(text)); return r ? r.shown - w.closedAt : null; };
const voiceOf = (w, text) => w.voices.find((v) => v.text.includes(text));
const FRESH = 'Guard fresh line now.';
const FRESH2 = 'Boss second fresh line.';

test('a no-delay bark 0.7 s after the close, three parked: shown and voiced at +700 ms, as before', async () => {
  const spec = [...THREE, { npc: 'guard', text: FRESH }];
  const w = await scenario(spec, 'fresh bark beside three parked', { parked: 3, afterClose: async (w) => { await advance(700); w.emit(3); } });
  assert.equal(shownAt(w, FRESH), 700, 'shown at once');
  assert.equal(voiceOf(w, FRESH).start - w.closedAt, 700, 'voiced at once');
  assert.equal(voiceOf(w, FRESH).cut, false, 'its voice is heard whole');
  assert.equal(w.seen.length, 4, 'the parked lines still all show');
  assert.deepEqual(['ana', 'ben', 'cat'].map((n) => w.voices.findIndex((v) => v.npcId === n)).every((x, i, a) => i === 0 || x > a[i - 1]), true, 'parked lines keep their due order');
});

test('two fresh barks in a row after the close, three parked: each at its own time, as before', async () => {
  const spec = [...THREE, { npc: 'guard', text: FRESH }, { npc: 'boss', text: FRESH2 }];
  const w = await scenario(spec, 'two fresh barks beside three parked', { parked: 3, afterClose: async (w) => {
    await advance(700); w.emit(3); await advance(200); w.emit(4);
  } });
  assert.equal(shownAt(w, FRESH), 700);
  assert.equal(shownAt(w, FRESH2), 900);
  assert.equal(voiceOf(w, FRESH).start - w.closedAt, 700);
  assert.equal(voiceOf(w, FRESH2).start - w.closedAt, 900);
  assert.equal(w.seen.length, 5);
});

test('a hit closes lockpicking, then fight lines and a timed text: each at the same time as before', async () => {
  const FIGHT1 = 'Get away from that lock!';
  const FIGHT2 = 'You will pay for that.';
  const TIMED = 'HaX here: run, now.';
  const spec = [...THREE, { npc: 'guard', text: FIGHT1, pattern: 'player_hit' }, { npc: 'guard', text: FIGHT2, pattern: 'player_hit_again' }, { npc: 'hax', text: null, pattern: 'never_fires' }];
  let timedDue = null;
  const w = await scenario(spec, 'hit, fight lines, timed text', { parked: 3, beforeClose: (w) => {
    w.mgr.startTimedMessages();
    // due 2 s after the close (the clock checks every second)
    timedDue = 2000;
    w.mgr.scheduleTimedMessage({ npcId: 'hax', text: TIMED, triggerTime: timedDue });
  }, afterClose: async (w) => {
    w.mgr.eventDispatcher.emit('player_hit', {});
    await advance(1500);
    w.mgr.eventDispatcher.emit('player_hit_again', {});
  } });
  w.mgr.stopTimedMessages();
  assert.equal(shownAt(w, FIGHT1), 0, 'first fight line at the hit');
  assert.equal(shownAt(w, FIGHT2), 1500, 'second fight line when it is said');
  assert.equal(shownAt(w, TIMED), 2000, 'timed text when it is due');
});

// ---- P139 R1 item 2: the afterMinigame flag reaches only the parked mapping's own bark ----
function spyPayloads(w) {
  const got = [];
  const orig = w.barks.showBark.bind(w.barks);
  w.barks.showBark = (payload) => { got.push({ npcId: payload.npcId, text: payload.text || payload.message, afterMinigame: payload.afterMinigame === true, at: clock.t }); return orig(payload); };
  return got;
}

for (const [label, danExtra] of [['at once', {}], ['after a barkDelay', { barkDelay: 2000 }]]) {
  test(`another NPC's bark set off by a parked mapping's setGlobal (${label}) is not paced`, async () => {
    const DAN = 'Dan heard about it.';
    const spec = [{ ...THREE[0], extra: { setGlobal: { ana_said: true } } }, THREE[1], { npc: 'dan', text: DAN, pattern: 'global_variable_changed:ana_said', extra: danExtra }];
    let got = null;
    const w = await scenario(spec, `setGlobal sets off another NPC (${label})`, { parked: 2, quiet: true, beforeClose: (w) => { got = spyPayloads(w); } });
    const dan = got.filter((g) => g.npcId === 'dan');
    assert.equal(dan.length, 1, 'dan spoke once');
    assert.equal(dan[0].afterMinigame, false, 'not marked as a parked bark');
    assert.deepEqual(got.filter((g) => g.npcId !== 'dan').map((g) => [g.npcId, g.afterMinigame]), [['ana', true], ['ben', true]], 'the parked barks are');
  });
}

// ---- P139 R2: a fresh line held by a reopened minigame or a chat goes ahead of the paced lines when that
// hold ends, as it did before the pacing. Times measured on f700d4a5d2 with this harness. ----
const OLD_HELD = { 'a minigame reopened': [2000, 6500], 'a chat opened': [2000, 6500] };
for (const [label, open, close] of [
  ['a minigame reopened', () => setMinigame('pin'), () => setMinigame(null)],
  ['a chat opened', () => { setMinigame('person-chat'); window.currentConversationMinigameType = 'person-chat'; },
    () => { setMinigame(null); window.currentConversationMinigameType = null; }],
]) {
  test(`fresh lines held by ${label} after the close show when it ends, ahead of the paced lines`, async () => {
    const spec = [...THREE, { npc: 'guard', text: FRESH }, { npc: 'boss', text: FRESH2 }];
    const w = await scenario(spec, `fresh lines held by ${label}`, { parked: 3, afterClose: async (w) => {
      await advance(1000); open();
      await advance(200); w.emit(3);
      await advance(300); w.emit(4);
      await advance(500); close(); w.barks.drainDeferredBarks();
    } });
    assert.equal(shownAt(w, FRESH), OLD_HELD[label][0], 'guard line');
    assert.equal(shownAt(w, FRESH2), OLD_HELD[label][1], 'boss line');
    assert.equal(w.seen.length, 5, 'every line shows');
    const order = ['ana', 'ben', 'cat'].map((n) => w.voices.findIndex((v) => v.npcId === n));
    assert.ok(order.every((x, i) => x >= 0 && (i === 0 || x > order[i - 1])), 'paced lines keep their due order');
    assert.deepEqual(w.voices.filter((v) => v.cut).map((v) => v.text), [], 'no voice is cut off');
  });
}

test('dismissBarksFrom reaches a paced bark waiting for a fresh voice to end', async () => {
  let n = null;
  const spec = [...THREE, { npc: 'guard', text: FRESH }];
  // ben's turn comes at +4660, while the guard's fresh voice (+4000 to +7000) still plays
  const w = await scenario(spec, 'dismiss a waiting paced bark', { parked: 3, quiet: true, afterClose: async (w) => {
    await advance(4000); w.emit(3); await advance(1000); n = w.barks.dismissBarksFrom('ben');
  } });
  assert.equal(n, 1, 'counted as dismissed');
  assert.equal(shownAt(w, LINES[1]), null, 'ben never shows');
  assert.equal(w.seen.length, 3, 'ana, the guard and cat do');
});

// ---- P139 R3: a paced line is read again at its turn. Its speaker knocked out, hidden or removed while it
// waited: dropped, its once-only given back as on the other drop paths. A hostile speaker still says it. ----
const withHostile = async (sys, fn) => {
  const saved = window.npcHostileSystem;
  window.npcHostileSystem = sys;
  try { return await fn(); } finally { window.npcHostileSystem = saved; }
};
for (const [label, act, gone] of [
  ['knocked out', () => {}, { isNPCKO: (id) => id === 'ben', isNPCHostile: () => false }],
  ['turned hostile (still speaks)', () => {}, { isNPCKO: () => false, isNPCHostile: (id) => id === 'ben' }],
  ['unregistered', (w) => w.mgr.unregisterNPC('ben'), null],
  ['hidden', (w) => { w.mgr.getNPC('ben').isVisible = false; }, null],
]) {
  test(`a paced line whose speaker is ${label} while it waits`, async () => {
    const speaks = label.includes('still speaks');
    const w = await withHostile(undefined, () => scenario(THREE, `paced speaker ${label}`, { parked: 3, quiet: true, afterClose: async (w) => {
      await advance(1000);
      if (gone) window.npcHostileSystem = gone;
      act(w);
    } }));
    assert.equal(shownAt(w, LINES[1]) !== null, speaks, speaks ? 'ben still speaks' : 'ben never shows');
    assert.equal(!!voiceOf(w, LINES[1]), speaks, speaks ? 'and is voiced' : 'nor is voiced');
    assert.ok(shownAt(w, LINES[0]) !== null && shownAt(w, LINES[2]) !== null, 'ana and cat show');
    if (!speaks) assert.ok(shownAt(w, LINES[2]) <= 4660 + 250, `cat takes ben's turn (+${shownAt(w, LINES[2])})`);
    assert.deepEqual(overlaps(w.voices), [], 'no two voices play at once');
  });
}

test('a paced line from a knocked-out speaker gives its once-only back, as the other drop paths do', async () => {
  const ko = { down: true };
  const w = await withHostile({ isNPCKO: (id) => id === 'ben' && ko.down, isNPCHostile: () => false }, () =>
    scenario(THREE, 'ko once-only', { parked: 3, quiet: true }));
  assert.equal(shownAt(w, LINES[1]), null);
  ko.down = false;
  w.watch.observe(document.body, { childList: true, subtree: true });
  w.emit(1);
  await advance(10_000);
  w.watch.disconnect();
  assert.ok(shownAt(w, LINES[1]) !== null, 'the event again shows it once ben is up');
});

test('a phone line (no speaker in the world) is not dropped as a gone speaker', async () => {
  const w = world([{ npc: 'ana', text: LINES[0] }]);
  w.mgr.getNPC('ana').npcType = 'phone';
  w.mgr.getNPC('ana').isVisible = false;
  const p = { npcId: 'ana', text: LINES[0], afterMinigame: true };
  assert.equal(w.barks._speakerGoneCard(p, { paced: true }), false, 'phone contact kept');
  assert.equal(w.barks._speakerGoneCard({ text: 'System note.', afterMinigame: true }, { paced: true }), false, 'no npcId kept');
  w.watch.disconnect();
});

test('a paced line whose condition turns false between the close and its turn is dropped; the next takes its turn', async () => {
  const spec = [THREE[0], { ...THREE[1], extra: { condition: 'globalVars.ben_ok === true' } }, THREE[2]];
  const w = await scenario(spec, 'condition flipped while waiting', { parked: 3, quiet: true,
    beforeClose: () => { window.gameState.globalVariables.ben_ok = true; },
    afterClose: async () => { await advance(1000); window.gameState.globalVariables.ben_ok = false; } });
  assert.equal(shownAt(w, LINES[1]), null, 'ben dropped');
  assert.ok(shownAt(w, LINES[2]) !== null, 'cat shows');
  assert.deepEqual(overlaps(w.voices), []);
});

test('a throw while showing one paced line does not make the next wait out the voice cap', async () => {
  const w = await scenario(THREE, 'throw in one paced line', { parked: 3, quiet: true, beforeClose: (w) => {
    const b = w.barks;
    const next = b._nextRender.bind(b);
    b._nextRender = (p) => { if (p?.npcId === 'ana' && p.afterMinigame) throw new Error('render broke'); return next(p); };
    const proc = b._processBarkQueue.bind(b);
    b._processBarkQueue = () => proc().catch(() => {});   // the throw is the point; keep it off the runner
  } });
  assert.equal(shownAt(w, LINES[0]), null, 'ana never got shown');
  assert.ok(shownAt(w, LINES[1]) !== null && shownAt(w, LINES[1]) < 6000, `ben on his turn (+${shownAt(w, LINES[1])}), not after the 30 s cap`);
  assert.ok(shownAt(w, LINES[2]) !== null && shownAt(w, LINES[2]) < 11_000, `cat next (+${shownAt(w, LINES[2])})`);
});

test('a paced line that comes while a dialog holds lines and others wait joins the paced line: due order, no overlap', async () => {
  // ana shown at the close, ben waits his turn; a dialog opens before cat is handed over, closes at +2000
  const w = await scenario(THREE, 'paced line under a dialog while others wait', { parked: 3, beforeClose: (w) => {
    const orig = w.barks.showBark.bind(w.barks);
    w.barks.showBark = (p) => {
      const r = orig(p);
      // a confirm dialog the bark system holds for (the manager's minigame gate does not see it), as a
      // parked mapping's setGlobal opening a panel would
      if (p?.npcId === 'ben' && p.afterMinigame) { const d = document.createElement('div'); d.className = 'game-confirm-overlay'; document.body.appendChild(d); }
      return r;
    };
  }, afterClose: async (w) => {
    await advance(2000);
    document.querySelector('.game-confirm-overlay')?.remove();
  } });
  assert.equal(w.seen.length, 3, 'every line shows');
  const order = ['ana', 'ben', 'cat'].map((n) => w.voices.findIndex((v) => v.npcId === n));
  assert.ok(order.every((x, i) => x >= 0 && (i === 0 || x > order[i - 1])), `due order (${order})`);
  assert.deepEqual(overlaps(w.voices), [], 'no two voices play at once');
});

// ---- P139 live check C6: an applyOnShow line's setGlobal lands when it shows, so it never waits in the paced line.
// It shows at the close, as before pacing, and the lines that carry only words wait for its voice. ----
const APPLY = (extra = {}, sibling = {}) => [THREE[0], { ...THREE[1], extra: sibling }, { ...THREE[2], extra: { applyOnShow: true, setGlobal: { cat_said: true }, ...extra } }];
const catSaid = () => window.gameState.globalVariables.cat_said;
const countWrites = () => { const n = { writes: 0 }; window.eventDispatcher.on('global_variable_changed:cat_said', () => { n.writes++; }); return n; };

test('an applyOnShow line shows at the close with its global; the others follow, no voices overlapping', async () => {
  let n;
  const w = await scenario(APPLY(), 'applyOnShow leads', { parked: 3, quiet: true, beforeClose: () => { n = countWrites(); assert.notEqual(catSaid(), true); } });
  assert.ok(shownAt(w, LINES[2]) <= 600, `cat at the close (+${shownAt(w, LINES[2])})`);
  assert.equal(n.writes, 1, 'set once');
  assert.ok(shownAt(w, LINES[0]) < shownAt(w, LINES[1]), 'ana then ben');
  assert.equal(w.voices.length, 3);
  assert.deepEqual(w.voices.filter((v) => v.cut), []);
  assert.deepEqual(overlaps(w.voices), []);
});

test('the mission ending while lines wait: the applyOnShow global is already set, and no waiting line shows', async () => {
  let n;
  const w = await scenario(APPLY(), 'applyOnShow, ending', { parked: 3, quiet: true, beforeClose: () => { n = countWrites(); },
    afterClose: async (w) => { await advance(600); w.barks.silence(); } });
  assert.equal(catSaid(), true);
  assert.equal(n.writes, 1);
  assert.equal(shownAt(w, LINES[0]), null);
  assert.equal(shownAt(w, LINES[1]), null);
});

test('a line answering the applyOnShow global never comes before the line it answers', async () => {
  const spec = [...APPLY(), { npc: 'dan', text: 'Delta answers cat.', pattern: 'global_variable_changed:cat_said' }];
  const w = await scenario(spec, 'reply to applyOnShow', { parked: 3, quiet: true });
  assert.ok(shownAt(w, 'Delta answers cat.') >= shownAt(w, LINES[2]), 'dan after cat');
});

test('an applyOnShow line whose own global makes its condition false still shows and sets it once', async () => {
  let n;
  const w = await scenario(APPLY({ condition: 'globalVars.cat_said !== true' }), 'applyOnShow, own condition', { parked: 3, quiet: true, beforeClose: () => { n = countWrites(); } });
  assert.ok(shownAt(w, LINES[2]) !== null);
  assert.equal(n.writes, 1);
});

test('two applyOnShow lines both show at the close with their globals', async () => {
  const w = await scenario(APPLY({}, { applyOnShow: true, setGlobal: { ben_said: true } }), 'two applyOnShow', { parked: 3, quiet: true,
    afterClose: async () => { await advance(600); assert.equal(catSaid(), true); assert.equal(window.gameState.globalVariables.ben_said, true); } });
  assert.ok(shownAt(w, LINES[0]) !== null && shownAt(w, LINES[1]) !== null && shownAt(w, LINES[2]) !== null);
});

test('a line with words only is paced even when another mapping of its NPC on the same event is applyOnShow', async () => {
  const same = 'item_picked_up:thing_1';
  const spec = [THREE[0], THREE[1], { npc: 'ben', text: LINES[2], pattern: same, delayMs: 4000, extra: { applyOnShow: true, setGlobal: { cat_said: true } } }];
  const w = await scenario(spec, 'sibling', { parked: 2, quiet: true });
  assert.ok(shownAt(w, LINES[2]) <= 600, `the applyOnShow one leads (+${shownAt(w, LINES[2])})`);
  assert.ok(shownAt(w, LINES[1]) >= 3000, `ben's words-only line waits (+${shownAt(w, LINES[1])})`);
});

test('a dialog open at the close holds every line; the applyOnShow global comes with its line afterwards', async () => {
  const w = await scenario(APPLY(), 'dialog hold at the close', { parked: 3, quiet: true,
    beforeClose: () => { const d = document.createElement('div'); d.className = 'game-confirm-overlay'; document.body.appendChild(d); },
    afterClose: async (w) => {
      await advance(3000);
      assert.equal(w.seen.length, 0, 'nothing under the dialog');
      assert.notEqual(catSaid(), true, 'nor its global');
      document.querySelector('.game-confirm-overlay')?.remove();
    } });
  assert.equal(w.seen.length, 3);
  assert.equal(catSaid(), true);
  assert.deepEqual(overlaps(w.voices), []);
});

test('a line dismissed just as the paced lines start never shows; the others do', async () => {
  const w = await scenario(THREE, 'dismissed at the start', { parked: 3, quiet: true, beforeClose: (w) => {
    const run = w.barks._runPaced.bind(w.barks); let done = false;
    w.barks._runPaced = () => { const r = run(); if (!done) { done = true; w.barks.dismissBarksFrom('ana'); } return r; };
  } });
  assert.equal(shownAt(w, LINES[0]), null);
  assert.ok(shownAt(w, LINES[1]) !== null && shownAt(w, LINES[2]) !== null);
});
