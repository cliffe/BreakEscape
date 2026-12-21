// Release policy for barks held behind a minigame (bark-release-policy.js).
// Run with: node --test test/js/bark-release-policy.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
// BARK_POLICY_FILE / BARK_BARKS_FILE point the tests at other copies of the two modules (used to prove
// the newest-wins / age tests fail on the old code: git show HEAD:<path> > tmp/<name>.old.js).
const src = process.env.BARK_POLICY_FILE || join(here, '../../public/break_escape/js/systems/bark-release-policy.js');
const barksSrc = process.env.BARK_BARKS_FILE || join(here, '../../public/break_escape/js/systems/npc-barks.js');
const dir = mkdtempSync(join(tmpdir(), 'bark-release-'));
writeFileSync(join(dir, 'policy.mjs'), readFileSync(src, 'utf8'));
const { releaseHeldBarks, HELD_BARK_GAP_MS, HELD_BARK_CAP, HELD_BARK_VOICE_CAP_MS, HELD_BARK_VOICE_PAUSE_MS,
  HELD_BARK_MAX_AGE_MS, HELD_BARK_NPC_SPACING_MS } =
  await import(pathToFileURL(join(dir, 'policy.mjs')).href);

// npc-barks.js with its imports stubbed, except the real policy (gap and voice cap shortened
// through globals so the tests run on real timers in milliseconds).
writeFileSync(join(dir, 'npc-barks.mjs'), `
import { releaseHeldBarks as realRelease, HELD_BARK_VOICE_CAP_MS } from './policy.mjs';
// __afterRelease (test hook): runs once the policy has returned, before drainDeferredBarks goes on
const releaseHeldBarks = (q, o) => realRelease(q, { ...o, gapMs: globalThis.__gapMs, voiceCapMs: globalThis.__capMs, pauseMs: globalThis.__pauseMs })
  .then(r => { globalThis.__afterRelease?.(q); return r; });
const ASSETS_PATH = '', overlayDepth = () => 0, displayDashes = (s) => s;
const workstationPopupOpen = () => false, phoneThreadOpenFor = () => false, openPhoneThread = () => null, threadTextKey = () => '';
const dialogLayerOpen = () => !!globalThis.__dialogOpen;   // ui/hud-lanes.js (review R1 M1: dialogs hold barks)
const barkLifetimeMs = () => 0, barksToTrim = () => 0, BARK_RESUME_MIN_MS = 0, inventoryBlockedByForcedMinigame = () => false;
const phoneBarkText = (s) => s;
class TTSManager {}
` + readFileSync(barksSrc, 'utf8')
  .replace(/^import [\s\S]*?;\s*$/gm, '').replace('export default class', 'export class'));
globalThis.window = globalThis.window || {};
const { NPCBarkSystem } = await import(pathToFileURL(join(dir, 'npc-barks.mjs')).href);
const wait = (ms) => new Promise(r => setTimeout(r, ms));

// one NPC per bark unless a test says otherwise: barks from one NPC collapse to the newest at release
const bark = (text, extra = {}) => ({ npcId: `n-${text}`, text, ...extra });
function harness({ hold = () => false, persistent = () => false } = {}) {
  const shown = [], sleeps = [], logs = [];
  return {
    shown, sleeps, logs,
    opts: {
      shouldHold: hold,
      render: async (p) => { shown.push(p.text); },
      sleep: async (ms) => { sleeps.push(ms); },
      hasPersistentCopy: persistent,
      log: (...a) => logs.push(a.join(' '))
    }
  };
}

test('FIFO: barks show in the order they were held', async () => {
  const h = harness();
  await releaseHeldBarks([bark('a'), bark('b'), bark('c')], h.opts);
  assert.deepEqual(h.shown, ['a', 'b', 'c']);
});

test('a stale bark is dropped at release and logged; a still-valid one shows', async () => {
  let restored = false;
  const h = harness();
  const q = [bark('next is the restore', { stillValid: () => !restored }), bark('warning', { stillValid: () => true })];
  restored = true;
  await releaseHeldBarks(q, h.opts);
  assert.deepEqual(h.shown, ['warning']);
  assert.ok(h.logs.some(l => l.includes('stale') && l.includes('next is the restore')));
});

test('a bark that goes stale mid-release is dropped just before it would show', async () => {
  let flag = true;
  const h = harness();
  h.opts.render = async (p) => { h.shown.push(p.text); flag = false; };
  await releaseHeldBarks([bark('a'), bark('b', { stillValid: () => flag })], h.opts);
  assert.deepEqual(h.shown, ['a']);
  assert.ok(h.logs.some(l => l.includes('stale')));
});

test('an unconditioned bark is kept', async () => {
  const h = harness();
  await releaseHeldBarks([bark('plain')], h.opts);
  assert.deepEqual(h.shown, ['plain']);
  assert.equal(h.logs.length, 0);
});

test('spacing: one at a time, a gap between barks and none after the last', async () => {
  const h = harness();
  const order = [];
  h.opts.render = async (p) => { order.push(`show ${p.text}`); };
  h.opts.sleep = async (ms) => { order.push(`wait ${ms}`); };
  await releaseHeldBarks([bark('a'), bark('b'), bark('c')], h.opts);
  assert.deepEqual(order, ['show a', `wait ${HELD_BARK_GAP_MS}`, 'show b', `wait ${HELD_BARK_GAP_MS}`, 'show c']);
  assert.equal(HELD_BARK_GAP_MS, 4500);   // E6: same pace as timed phone texts
});

test('re-hold: a minigame opening mid-release leaves the rest queued; they release later', async () => {
  let open = false;
  const h = harness({ hold: () => open });
  h.opts.sleep = async () => { open = true; };      // opens during the first gap
  const q = [bark('a'), bark('b'), bark('c')];
  await releaseHeldBarks(q, h.opts);
  assert.deepEqual(h.shown, ['a']);
  assert.deepEqual(q.map(p => p.text), ['b', 'c']);
  open = false; h.opts.sleep = async () => {};
  await releaseHeldBarks(q, h.opts);
  assert.deepEqual(h.shown, ['a', 'b', 'c']);
});

test('nothing is released while a minigame is still open', async () => {
  const h = harness({ hold: () => true });
  const q = [bark('a')];
  assert.equal(await releaseHeldBarks(q, h.opts), 0);
  assert.equal(q.length, 1);
});

test('cap: over 3 waiting, only the oldest ones with a persistent copy are dropped', async () => {
  const keep = new Set(['no-copy-1', 'no-copy-2']);
  const h = harness({ persistent: p => !keep.has(p.text) });
  const q = ['no-copy-1', 'p2', 'no-copy-2', 'p4', 'p5', 'p6'].map(t => bark(t));
  await releaseHeldBarks(q, h.opts);
  // 6 waiting, cap 3: drop the 3 oldest-first persistent ones (p2, p4, p5); p6 is newest-but-fine
  assert.deepEqual(h.shown, ['no-copy-1', 'no-copy-2', 'p6']);
  assert.equal(h.logs.filter(l => l.includes('capped')).length, 3);
});

test('cap: barks with no persistent copy are never dropped, however many', async () => {
  const h = harness();
  const q = Array.from({ length: 8 }, (_, i) => bark(`b${i}`));
  await releaseHeldBarks(q, h.opts);
  assert.equal(h.shown.length, 8);
  assert.equal(HELD_BARK_CAP, 3);
});

test('stale barks do not count towards the cap', async () => {
  const h = harness({ persistent: () => true });
  const q = [bark('a'), bark('b'), bark('s1', { stillValid: () => false }), bark('s2', { stillValid: () => false }), bark('c')];
  await releaseHeldBarks(q, h.opts);
  assert.deepEqual(h.shown, ['a', 'b', 'c']);
});

test('wiring: npc-barks.js uses the policy and the manager passes stillValid', () => {
  const barks = readFileSync(join(here, '../../public/break_escape/js/systems/npc-barks.js'), 'utf8');
  const mgr = readFileSync(join(here, '../../public/break_escape/js/systems/npc-manager.js'), 'utf8');
  assert.match(barks, /releaseHeldBarks\(this\.deferredBarkQueue/);
  assert.equal((mgr.match(/stillValid/g) || []).length >= 3, true);
});

test('wiring: the persistent-copy check finds the NPC manager although main.js never links it', () => {
  // main.js does `new NPCBarkSystem()` with no manager; without a fallback the cap never fired
  const barks = readFileSync(join(here, '../../public/break_escape/js/systems/npc-barks.js'), 'utf8');
  const body = barks.slice(barks.indexOf('_hasPersistentCopy(payload) {'));
  assert.match(body.slice(0, 600), /this\.npcManager \|\| \(typeof window !== 'undefined' \? window\.npcManager : null\)/);
});

// ---- the last held bark's voice (train 31: Ravi's held bark ran 1.2 s into Helen's) ----

function deferred() { let resolve; const p = new Promise(r => { resolve = r; }); return { p, resolve }; }

test('a voiced last bark keeps the release going: a bark that joins during its voice waits for it', async () => {
  const order = [];
  const voice = deferred();
  const q = [bark('ravi')];
  const opts = {
    shouldHold: () => false,
    render: (p) => { order.push(`show ${p.text}`); return p.text === 'ravi' ? { voiceEnd: voice.p } : undefined; },
    sleep: (ms) => wait(ms === 1000 ? 1000 : ms), gapMs: 5, voiceCapMs: 1000, pauseMs: 5, log: () => {}
  };
  const run = releaseHeldBarks(q, opts);
  await wait(10);
  q.push(bark('helen'));                       // her barkDelay fires while his voice plays
  order.push('helen due');
  await wait(10);
  assert.deepEqual(order, ['show ravi', 'helen due'], 'not shown over his voice');
  order.push('ravi voice ends'); voice.resolve(true);
  assert.equal(await run, 2);
  assert.deepEqual(order, ['show ravi', 'helen due', 'ravi voice ends', 'show helen']);
});

test('the next bark waits for max(voice end + pause, shown + gap): the gap wins after a short voice', async () => {
  const t = {};
  const t0 = Date.now();
  await releaseHeldBarks([bark('a'), bark('b')], {
    shouldHold: () => false,
    render: (p) => { t[`show ${p.text}`] = Date.now() - t0; return { voiceEnd: wait(5).then(() => { t[`end ${p.text}`] = Date.now() - t0; return true; }) }; },
    sleep: (ms) => wait(ms), gapMs: 120, voiceCapMs: 1000, pauseMs: 20, log: () => {}
  });
  assert.ok(t['show b'] - t['show a'] >= 115, `gap kept: ${JSON.stringify(t)}`);
  assert.ok(t['show b'] > t['end a']);
});

test('after a long voice the next bark waits HELD_BARK_VOICE_PAUSE_MS (300 ms) past its end', async () => {
  assert.equal(HELD_BARK_VOICE_PAUSE_MS, 300);
  const t = {};
  const t0 = Date.now();
  await releaseHeldBarks([bark('a'), bark('b')], {
    shouldHold: () => false,
    // a voice longer than the gap; pauseMs left at its default
    render: (p) => { t[`show ${p.text}`] = Date.now() - t0; return p.text === 'a' ? { voiceEnd: wait(60).then(() => { t['end a'] = Date.now() - t0; return true; }) } : undefined; },
    sleep: (ms) => wait(ms), gapMs: 20, voiceCapMs: 5000, log: () => {}
  });
  const pause = t['show b'] - t['end a'];
  assert.ok(pause >= 295 && pause < 600, `pause after the voice: ${pause} ms`);
});

test('the pause also follows the last spoken bark before the release ends', async () => {
  let endAt = 0;
  const t0 = Date.now();
  await releaseHeldBarks([bark('a')], {
    shouldHold: () => false,
    render: () => ({ voiceEnd: wait(30).then(() => { endAt = Date.now() - t0; return true; }) }),
    sleep: (ms) => wait(ms), gapMs: 5, voiceCapMs: 5000, pauseMs: 80, log: () => {}
  });
  assert.ok(Date.now() - t0 - endAt >= 75, 'still busy for the pause');
});

test('no voice (TTS 503, no audio): the last bark ends the release at once, as before', async () => {
  const sleeps = [];
  const t0 = Date.now();
  const shown = await releaseHeldBarks([bark('a')], {
    shouldHold: () => false,
    render: () => ({ voiceEnd: Promise.resolve(false) }),
    sleep: (ms) => { sleeps.push(ms); return new Promise(() => {}); },   // a gap that never ends
    gapMs: 5000, voiceCapMs: 60000, log: () => {}
  });
  assert.equal(shown, 1);
  // Waiting on the never-ending sleep would hang, so resolving is the proof. The bound sits
  // under gapMs and is not a tight timing, so a loaded machine cannot trip it.
  assert.ok(Date.now() - t0 < 4000, 'did not wait the gap');
});

test('cap: a voice that never settles is waited for at most voiceCapMs, then the line goes on', async () => {
  const logs = [];
  const q = [bark('hung'), bark('next')];
  const shown = [];
  const t0 = Date.now();
  const n = await releaseHeldBarks(q, {
    shouldHold: () => false,
    render: (p) => { shown.push(p.text); return { voiceEnd: new Promise(() => {}) }; },
    sleep: (ms) => wait(ms), gapMs: 5, voiceCapMs: 40, log: (...a) => logs.push(a.join(' '))
  });
  assert.equal(n, 2);
  assert.deepEqual(shown, ['hung', 'next']);
  // far under the 30 s default cap, so a regression that ignores voiceCapMs still fails, load or not
  assert.ok(Date.now() - t0 < 10000);
  assert.ok(logs.some(l => l.includes('capped') && l.includes('hung')));
  assert.equal(HELD_BARK_VOICE_CAP_MS, 30000);
});

test('cap: no "capped" log when the voice ended first', async () => {
  const logs = [];
  await releaseHeldBarks([bark('a')], {
    shouldHold: () => false,
    render: () => ({ voiceEnd: Promise.resolve(true) }),
    sleep: (ms) => wait(ms), gapMs: 5, voiceCapMs: 30, log: (...a) => logs.push(a.join(' '))
  });
  await wait(50);
  assert.equal(logs.length, 0);
});

test('a minigame opening during the last voice holds the bark that joined; it shows on the next release', async () => {
  let open = false;
  const voice = deferred();
  const shown = [];
  const q = [bark('ravi')];
  const opts = {
    shouldHold: () => open,
    render: (p) => { shown.push(p.text); return p.text === 'ravi' ? { voiceEnd: voice.p } : undefined; },
    sleep: (ms) => wait(ms), gapMs: 5, voiceCapMs: 1000, log: () => {}
  };
  const run = releaseHeldBarks(q, opts);
  await wait(10);
  q.push(bark('helen'));
  open = true;
  voice.resolve(true);
  assert.equal(await run, 1);
  assert.deepEqual(q.map(p => p.text), ['helen'], 'still held');
  open = false;
  await releaseHeldBarks(q, opts);
  assert.deepEqual(shown, ['ravi', 'helen']);
});

test('stale and capped rules still apply to barks released after a voice', async () => {
  let valid = true;
  const voice = deferred();
  const shown = [];
  const q = [bark('a')];
  const run = releaseHeldBarks(q, {
    shouldHold: () => false,
    render: (p) => { shown.push(p.text); return p.text === 'a' ? { voiceEnd: voice.p } : undefined; },
    sleep: (ms) => wait(ms), gapMs: 5, voiceCapMs: 1000, log: () => {}
  });
  await wait(5);
  q.push(bark('gone', { stillValid: () => valid }), bark('kept'));
  valid = false;
  voice.resolve(true);
  await run;
  assert.deepEqual(shown, ['a', 'kept']);
});

// ---- the same through NPCBarkSystem.showBark / drainDeferredBarks ----

function barkSystem() {
  globalThis.__gapMs = 5; globalThis.__capMs = 2000; globalThis.__pauseMs = 10;
  const sys = new NPCBarkSystem(null);
  sys.container = { querySelectorAll: () => [] };
  sys.events = [];
  const t0 = Date.now();
  sys._renderBark = (p) => {
    sys.events.push({ at: Date.now() - t0, what: `start ${p.text}` });
    if (!p.voiceMs) return Promise.resolve(null);
    // A fake audio element: playing, ends after voiceMs
    const audio = new EventTarget();
    audio.paused = false; audio.ended = false;
    sys.ttsManagers.set(p.npcId, { audio });
    setTimeout(() => {
      audio.ended = true; audio.paused = true;
      sys.events.push({ at: Date.now() - t0, what: `end ${p.text}` });
      audio.dispatchEvent(new Event('ended'));
    }, p.voiceMs);
    return Promise.resolve(p.voiceMs);
  };
  return sys;
}
const whats = (sys) => sys.events.map(e => e.what);

test('NPCBarkSystem: a bark due while the last held voice plays is held behind it (train 31)', async () => {
  const sys = barkSystem();
  try {
    window.currentConversationMinigameType = 'person-chat';     // the network map panel
    sys.showBark({ npcId: 'ravi', text: 'ravi', voiceMs: 80 });
    assert.equal(sys.deferredBarkQueue.length, 1);
    window.currentConversationMinigameType = null;
    const drained = sys.drainDeferredBarks();
    await wait(20);
    assert.equal(sys.isDrainingDeferred, true, 'still busy while his voice plays');
    sys.showBark({ npcId: 'helen', text: 'helen', voiceMs: 30 });   // her barkDelay fires
    assert.deepEqual(whats(sys), ['start ravi'], 'held, not rendered over him');
    await drained;
    await wait(80);
    assert.deepEqual(whats(sys), ['start ravi', 'end ravi', 'start helen', 'end helen']);
    assert.equal(sys.isDrainingDeferred, false);
    assert.equal(sys.deferredBarkQueue.length, 0);
  } finally { window.currentConversationMinigameType = null; }
});

test('NPCBarkSystem: a bark that was never held renders at once, with no added delay', async () => {
  const sys = barkSystem();
  sys.showBark({ npcId: 'ravi', text: 'plain', voiceMs: 50 });
  assert.deepEqual(whats(sys), ['start plain'], 'rendered in the same tick');
  assert.equal(sys.deferredBarkQueue.length, 0);
  sys.showBark({ npcId: 'helen', text: 'second' });
  await wait(0);
  assert.deepEqual(whats(sys), ['start plain', 'start second'], 'not held behind the first voice');
  await wait(70);
});

test('NPCBarkSystem: no audio event (element gone) falls back to the clip length plus a second', async () => {
  const sys = barkSystem();
  // Spy on setTimeout and fire the long fallback at once: the delay asked for (clip + 1000 ms)
  // is what matters, and no real second is spent waiting for it.
  const realSetTimeout = globalThis.setTimeout;
  const armed = [];
  globalThis.setTimeout = (fn, ms, ...a) => { armed.push(ms); return realSetTimeout(fn, ms >= 1000 ? 0 : ms, ...a); };
  let ended;
  try { ended = await sys._voiceEnd('nobody', Promise.resolve(20)); } finally { globalThis.setTimeout = realSetTimeout; }
  assert.equal(ended, true);
  assert.ok(armed.includes(1020), `fallback timer is the clip length plus a second: ${armed}`);
  assert.equal(await sys._voiceEnd('nobody', Promise.resolve(null)), false, 'no voice');
  assert.equal(await sys._voiceEnd('nobody', Promise.reject(new Error('fetch failed'))), false);
});

test('NPCBarkSystem: a minigame opening during the last held voice keeps the next bark held', async () => {
  const sys = barkSystem();
  try {
    window.currentConversationMinigameType = 'person-chat';
    sys.showBark({ npcId: 'ravi', text: 'ravi', voiceMs: 50 });
    window.currentConversationMinigameType = null;
    const drained = sys.drainDeferredBarks();
    await wait(10);
    sys.showBark({ npcId: 'helen', text: 'helen' });
    window.currentConversationMinigameType = 'person-chat';     // the player opens a chat
    await drained;
    assert.deepEqual(whats(sys), ['start ravi', 'end ravi']);
    assert.equal(sys.deferredBarkQueue.length, 1);
    window.currentConversationMinigameType = null;
    await sys.drainDeferredBarks();
    assert.deepEqual(whats(sys), ['start ravi', 'end ravi', 'start helen']);
  } finally { window.currentConversationMinigameType = null; }
});

// ---- review round 1 minors (m1, m4, m5) ----

function fakeAudio() {
  const a = new EventTarget();
  a.paused = false; a.ended = false;
  return a;
}

test('NPCBarkSystem: _voiceEnd removes its listeners from a reused audio element once the wait ends', async () => {
  const sys = barkSystem();
  const audio = fakeAudio();
  const live = new Set();
  const add = audio.addEventListener.bind(audio), rem = audio.removeEventListener.bind(audio);
  audio.addEventListener = (ev, fn) => { live.add(`${ev}`); add(ev, fn); };
  audio.removeEventListener = (ev, fn) => { live.delete(`${ev}`); rem(ev, fn); };
  sys.ttsManagers.set('ravi', { audio });
  const p = sys._voiceEnd('ravi', Promise.resolve(5000));
  await wait(5);
  assert.deepEqual([...live].sort(), ['emptied', 'ended', 'error', 'pause'], 'listening while the voice plays');
  audio.ended = true; audio.dispatchEvent(new Event('ended'));
  assert.equal(await p, true);
  assert.equal(live.size, 0, 'every listener removed after the wait');
});

test('NPCBarkSystem: a pause (as from muting) ends the wait', async () => {
  const sys = barkSystem();
  const audio = fakeAudio();
  sys.ttsManagers.set('ravi', { audio });
  let settled = false;
  const p = sys._voiceEnd('ravi', Promise.resolve(5000)).then(v => { settled = true; return v; });
  await wait(10);
  assert.equal(settled, false, 'still waiting while it plays');
  audio.paused = true; audio.dispatchEvent(new Event('pause'));
  assert.equal(await p, true);
});

test('NPCBarkSystem: an unknown or infinite clip length does not end the wait at once (m1)', async () => {
  // R2 n3: a spy on setTimeout shows no timer is armed, with no real waiting
  const sys = barkSystem();
  const realSetTimeout = globalThis.setTimeout;
  for (const len of [Infinity, NaN, -5]) {
    const audio = fakeAudio();
    sys.ttsManagers.set('ravi', { audio });
    const armed = [];
    globalThis.setTimeout = (fn, ms, ...a) => { armed.push(ms); return realSetTimeout(fn, ms, ...a); };
    let settled = false, p;
    try {
      p = sys._voiceEnd('ravi', Promise.resolve(len)).then(v => { settled = true; return v; });
      await Promise.resolve(); await Promise.resolve();
    } finally { globalThis.setTimeout = realSetTimeout; }
    if (Number.isNaN(len)) {
      assert.equal(await p, false, 'NaN reaching _voiceEnd is no voice (_speakBark turns a playing NaN clip into Infinity)');
      continue;
    }
    assert.deepEqual(armed, [], `${len}: no fallback timer armed`);
    assert.equal(settled, false, `${len}: waits for the audio event`);
    audio.ended = true; audio.dispatchEvent(new Event('ended'));
    assert.equal(await p, true);
  }
});

test('NPCBarkSystem: a bark that joins the queue just before the drain ends is released, not stranded (m4)', async () => {
  // R2 n4: the late bark arrives through showBark in the microtasks after the policy returns,
  // while the drain is still flagged as running (so showBark's own drain call returns at once)
  const sys = barkSystem();
  let injected = false;
  globalThis.__afterRelease = () => {
    if (injected) return;
    injected = true;
    assert.equal(sys.isDrainingDeferred, true, 'the drain still counts as running');
    sys.showBark({ npcId: 'helen', text: 'late', voiceMs: 0 });
    assert.equal(sys.deferredBarkQueue.length, 1, 'queued, its drain call returned');
  };
  try {
    window.currentConversationMinigameType = 'person-chat';
    sys.showBark({ npcId: 'ravi', text: 'first', voiceMs: 10 });
    window.currentConversationMinigameType = null;
    await sys.drainDeferredBarks();
    assert.equal(injected, true);
    assert.deepEqual(whats(sys).filter(w => w.startsWith('start')), ['start first', 'start late']);
    assert.equal(sys.deferredBarkQueue.length, 0);
    assert.equal(sys.isDrainingDeferred, false);
  } finally { window.currentConversationMinigameType = null; globalThis.__afterRelease = null; }
});

test('the voice cap timer is cleared once the wait settles (m3)', async () => {
  const q = [{ npcId: 'a', text: 'a' }];
  const t0 = Date.now();
  await releaseHeldBarks(q, { shouldHold: () => false, render: () => ({ voiceEnd: Promise.resolve(true) }), gapMs: 1, voiceCapMs: 60000, pauseMs: 1, log: () => {} });
  assert.ok(Date.now() - t0 < 10000, 'did not sit out the 60 s cap');   // generous: load must not trip it
  // a 60 s timer left behind would keep node from exiting; the suite finishing is the proof
});

test('NPCBarkSystem: barks a minigame held go when a dialog open as it closed is closed (review R2 M1)', async () => {
  const sys = barkSystem();
  const poll = NPCBarkSystem.DIALOG_HOLD_POLL_MS;
  NPCBarkSystem.DIALOG_HOLD_POLL_MS = 10;
  try {
    window.currentConversationMinigameType = 'person-chat';
    sys.showBark({ npcId: 'ravi', text: 'one' });
    sys.showBark({ npcId: 'helen', text: 'two' });
    globalThis.__dialogOpen = true;                 // a confirm opens over the conversation
    window.currentConversationMinigameType = null;  // the conversation closes under it
    await sys.drainDeferredBarks();
    await wait(40);
    assert.deepEqual(whats(sys), [], 'held behind the confirm');
    assert.ok(sys._dialogHoldTimer, 'the drain started the dialog watch');
    globalThis.__dialogOpen = false;                // the confirm closes
    await wait(80);
    assert.deepEqual(whats(sys), ['start one', 'start two'], 'released in order');
    assert.equal(sys.deferredBarkQueue.length, 0);
    assert.ok(!sys._dialogHoldTimer);
  } finally {
    globalThis.__dialogOpen = false;
    window.currentConversationMinigameType = null;
    NPCBarkSystem.DIALOG_HOLD_POLL_MS = poll;
  }
});

// ---- fresh at release: newest per NPC wins, held longer than 8 s is dropped, needed barks stay ----

const T0 = 1_000_000;
const aged = (ms) => T0 - ms;   // heldAt for a bark held `ms` before the release
const freshOpts = (h, extra = {}) => ({ ...h.opts, now: () => T0, ...extra });

test('constants: 8 s age limit, 1.5 s spacing, and the release gap is above the spacing', () => {
  assert.equal(HELD_BARK_MAX_AGE_MS, 8000);
  assert.equal(HELD_BARK_NPC_SPACING_MS, 1500);
  assert.ok(HELD_BARK_GAP_MS >= HELD_BARK_NPC_SPACING_MS);
});

test('newest held bark per NPC wins: older ones from the same NPC are dropped and logged', async () => {
  const h = harness();
  const dropped = [];
  const q = [
    bark('ravi 1', { npcId: 'ravi', heldAt: aged(3000) }),
    bark('helen', { npcId: 'helen', heldAt: aged(2000) }),
    bark('ravi 2', { npcId: 'ravi', heldAt: aged(1000) }),
    bark('ravi 3', { npcId: 'ravi', heldAt: aged(500) })
  ];
  await releaseHeldBarks(q, freshOpts(h, { onDrop: (p, why) => dropped.push(`${p.text}:${why}`) }));
  assert.deepEqual(h.shown, ['helen', 'ravi 3']);
  assert.deepEqual(dropped, ['ravi 1:superseded', 'ravi 2:superseded']);
  assert.equal(h.logs.filter(l => l.includes('superseded')).length, 2);
});

test('a bark held longer than 8 s is dropped ("too old"); one at 8 s or less shows', async () => {
  const h = harness();
  const dropped = [];
  const q = [bark('old', { heldAt: aged(8001) }), bark('edge', { heldAt: aged(8000) }), bark('fresh', { heldAt: aged(100) })];
  await releaseHeldBarks(q, freshOpts(h, { onDrop: (p, why) => dropped.push(`${p.text}:${why}`) }));
  assert.deepEqual(h.shown, ['edge', 'fresh']);
  assert.deepEqual(dropped, ['old:too old']);
  assert.ok(h.logs.some(l => l.includes('too old') && l.includes('old')));
});

test('the newest bark is also dropped when it is too old (newest-wins first, then age)', async () => {
  const h = harness();
  const q = [bark('ravi 1', { npcId: 'ravi', heldAt: aged(20000) }), bark('ravi 2', { npcId: 'ravi', heldAt: aged(12000) })];
  await releaseHeldBarks(q, freshOpts(h));
  assert.deepEqual(h.shown, []);
});

test('a needed bark survives both rules: kept past 8 s and when an NPC has a newer one', async () => {
  const h = harness();
  const needed = new Set();
  const a = bark('ravi warning', { npcId: 'ravi', heldAt: aged(30000) }); needed.add(a);
  const b = bark('ravi chatter', { npcId: 'ravi', heldAt: aged(200) });
  const c = bark('helen reaction', { npcId: 'helen', heldAt: aged(9000) }); needed.add(c);
  const d = bark('helen newer', { npcId: 'helen', heldAt: aged(100) });
  await releaseHeldBarks([a, c, b, d], freshOpts(h, { isNeeded: (p) => needed.has(p) }));
  assert.deepEqual(h.shown, ['ravi warning', 'helen reaction', 'ravi chatter', 'helen newer']);
});

test('a continuation is never aged or superseded', async () => {
  const h = harness();
  const q = [bark('ravi', { npcId: 'ravi', heldAt: aged(100) }), bark('ravi rest', { npcId: 'ravi', continuation: true, heldAt: aged(20000) })];
  await releaseHeldBarks(q, freshOpts(h));
  assert.deepEqual(h.shown, ['ravi', 'ravi rest']);
});

test('a bark with no heldAt is not aged (cannot tell: kept)', async () => {
  const h = harness();
  await releaseHeldBarks([bark('plain')], freshOpts(h));
  assert.deepEqual(h.shown, ['plain']);
});

test('two NPCs\' barks are spaced at least 1.5 s apart by default (today: 4.5 s)', async () => {
  const h = harness();
  await releaseHeldBarks([bark('ravi', { npcId: 'ravi', heldAt: aged(100) }), bark('helen', { npcId: 'helen', heldAt: aged(100) })],
    freshOpts(h, { gapMs: undefined }));
  assert.deepEqual(h.shown, ['ravi', 'helen']);
  assert.equal(h.sleeps.length, 1);
  assert.ok(h.sleeps[0] >= HELD_BARK_NPC_SPACING_MS, `slept ${h.sleeps[0]} ms between them`);
});

test('one fresh bark releases as before: shown at once, no sleep', async () => {
  const h = harness();
  await releaseHeldBarks([bark('only', { heldAt: aged(50) })], freshOpts(h));
  assert.deepEqual(h.shown, ['only']);
  assert.deepEqual(h.sleeps, []);
});

test('NPCBarkSystem: barks held behind a dialog: older ones from one NPC and ones held over 8 s are not released', async () => {
  const sys = barkSystem();
  try {
    window.currentConversationMinigameType = 'person-chat';
    sys.showBark({ npcId: 'ravi', text: 'ravi 1' });
    sys.showBark({ npcId: 'helen', text: 'helen old' });
    sys.showBark({ npcId: 'ravi', text: 'ravi 2' });
    assert.equal(sys.deferredBarkQueue.length, 3);
    assert.ok(sys.deferredBarkQueue.every(p => typeof p.heldAt === 'number'), 'each held bark is stamped');
    sys.deferredBarkQueue.find(p => p.text === 'helen old').heldAt -= 9000;   // the dialog stayed open a long time
    window.currentConversationMinigameType = null;
    await sys.drainDeferredBarks();
    assert.deepEqual(whats(sys), ['start ravi 2']);
    assert.equal(sys.deferredBarkQueue.length, 0);
  } finally { window.currentConversationMinigameType = null; }
});

test('NPCBarkSystem: a held bark that carries a reaction, a hint or an applyOnShow mapping is kept', async () => {
  const sys = barkSystem();
  const settled = [];
  window.npcManager = {
    getNPC: (id) => (id === 'cass' ? { id, eventMappings: [{ eventPattern: 'room_entered', applyOnShow: true }] } : null),
    _normalizeEventMappings: (m) => m
  };
  try {
    window.currentConversationMinigameType = 'person-chat';
    sys.showBark({ npcId: 'a', text: 'reaction 1', dueReaction: { claim() {}, settle: (r) => settled.push(r) } });
    sys.showBark({ npcId: 'a', text: 'reaction 2' });
    sys.showBark({ npcId: 'b', text: 'hint old', followUp: 'Try the logs.' });
    sys.showBark({ npcId: 'b', text: 'hint new' });
    sys.showBark({ npcId: 'cass', text: 'cass mapped', eventPattern: 'room_entered' });
    sys.showBark({ npcId: 'cass', text: 'cass newer', eventPattern: 'other' });
    sys.deferredBarkQueue.forEach(p => { p.heldAt -= 20000; });
    window.currentConversationMinigameType = null;
    await sys.drainDeferredBarks();
    // the three older ones carry something needed and show; the three newest are older than 8 s and go
    assert.deepEqual(whats(sys), ['start reaction 1', 'start hint old', 'start cass mapped']);
    assert.ok(!settled.includes('too old'), 'the awaited reaction is not settled as dropped');
  } finally { window.currentConversationMinigameType = null; delete window.npcManager; }
});

test('NPCBarkSystem: a dropped held bark settles its reaction (reason) and gives its once-only line back', async () => {
  const sys = barkSystem();
  const log = [];
  try {
    window.currentConversationMinigameType = 'person-chat';
    sys.showBark({ npcId: 'ravi', text: 'ravi 1', onShown: () => log.push('shown'), onDropped: () => log.push('dropped') });
    sys.showBark({ npcId: 'ravi', text: 'ravi 2' });
    window.currentConversationMinigameType = null;
    await sys.drainDeferredBarks();
    assert.deepEqual(whats(sys), ['start ravi 2']);
    assert.deepEqual(log, ['dropped']);
  } finally { window.currentConversationMinigameType = null; }
});

test('NPCBarkSystem: a dialog reopening mid-release holds the rest, which still show when it closes', async () => {
  const sys = barkSystem();
  const poll = NPCBarkSystem.DIALOG_HOLD_POLL_MS;
  NPCBarkSystem.DIALOG_HOLD_POLL_MS = 10;
  const render = sys._renderBark;
  sys._renderBark = (p) => { const r = render(p); if (p.text === 'one') globalThis.__dialogOpen = true; return r; };
  try {
    window.currentConversationMinigameType = 'person-chat';
    sys.showBark({ npcId: 'ravi', text: 'one' });
    sys.showBark({ npcId: 'helen', text: 'two' });
    window.currentConversationMinigameType = null;
    await sys.drainDeferredBarks();
    assert.deepEqual(whats(sys), ['start one'], 'the dialog opened after the first');
    assert.equal(sys.deferredBarkQueue.length, 1);
    globalThis.__dialogOpen = false;
    await wait(80);
    assert.deepEqual(whats(sys), ['start one', 'start two']);
    assert.equal(sys.deferredBarkQueue.length, 0);
  } finally {
    globalThis.__dialogOpen = false;
    window.currentConversationMinigameType = null;
    NPCBarkSystem.DIALOG_HOLD_POLL_MS = poll;
  }
});

// ---- review R1: what counts as needed, and what a drop gives back ----

// A phone manager: every contact is a phone NPC on `knot`; `threads` maps npcId -> texts already in its thread.
function phoneManager({ knot = 'start', threads = {} } = {}) {
  return {
    getNPC: (id) => ({ id, displayName: id, npcType: 'phone', currentKnot: knot }),
    getConversationHistory: (id) => (threads[id] || []).map(text => ({ text }))
  };
}
// Hold payloads behind a person-chat, age them all, release, and return what rendered.
async function holdAgeRelease(sys, payloads, ageMs = 20000) {
  try {
    window.currentConversationMinigameType = 'person-chat';
    for (const p of payloads) sys.showBark(p);
    assert.equal(sys.deferredBarkQueue.length, payloads.length, 'all held');
    sys.deferredBarkQueue.forEach(p => { p.heldAt -= ageMs; });
    window.currentConversationMinigameType = null;
    await sys.drainDeferredBarks();
  } finally { window.currentConversationMinigameType = null; }
  return whats(sys);
}

test('NPCBarkSystem: a timed text whose targetKnot differs from the NPC\'s knot survives the 8 s drop and a newer text', async () => {
  const sys = barkSystem();
  sys.npcManager = phoneManager({ knot: 'start', threads: { pal: ['Call me back.', 'Also, lunch?'] } });   // both have a thread copy
  const shown = await holdAgeRelease(sys, [
    { npcId: 'pal', text: 'Call me back.', channel: 'phone', startKnot: 'urgent_callback' },
    { npcId: 'pal', text: 'Also, lunch?', channel: 'phone' }
  ]);
  assert.deepEqual(shown, ['start Call me back.'], 'the knot text is kept; the plain newer one is over 8 s old');
  const fresh = barkSystem();
  fresh.npcManager = phoneManager({ knot: 'start', threads: { pal: ['Call me back.', 'Also, lunch?'] } });
  try {
    window.currentConversationMinigameType = 'person-chat';
    fresh.showBark({ npcId: 'pal', text: 'Call me back.', channel: 'phone', startKnot: 'urgent_callback' });
    fresh.showBark({ npcId: 'pal', text: 'Also, lunch?', channel: 'phone' });
    window.currentConversationMinigameType = null;
    await fresh.drainDeferredBarks();
  } finally { window.currentConversationMinigameType = null; }
  assert.deepEqual(whats(fresh), ['start Call me back.', 'start Also, lunch?'], 'a newer text does not supersede it');
});

test('NPCBarkSystem: a timed text whose targetKnot is the NPC\'s current knot has no special standing', async () => {
  const sys = barkSystem();
  sys.npcManager = phoneManager({ knot: 'urgent_callback', threads: { pal: ['Call me back.'] } });
  const shown = await holdAgeRelease(sys, [{ npcId: 'pal', text: 'Call me back.', channel: 'phone', startKnot: 'urgent_callback' }]);
  assert.deepEqual(shown, [], 'in its thread and the knot is already current: dropped as too old');
});

test('NPCBarkSystem: a phone text with no copy in its thread is kept past 8 s and when a newer text comes', async () => {
  const sys = barkSystem();
  sys.npcManager = phoneManager({ threads: { pal: [] } });
  const shown = await holdAgeRelease(sys, [
    { npcId: 'pal', text: 'No copy anywhere.', channel: 'phone' },
    { npcId: 'pal', text: 'Newer, also uncopied.', channel: 'phone' }
  ]);
  assert.deepEqual(shown, ['start No copy anywhere.', 'start Newer, also uncopied.']);
});

test('NPCBarkSystem: an overMinigame bark is kept past 8 s and when an NPC has a newer bark', async () => {
  const sys = barkSystem();
  const shown = await holdAgeRelease(sys, [
    { npcId: 'owner', text: 'Owner is back!', overMinigame: true },
    { npcId: 'owner', text: 'Owner chatter' }
  ]);
  assert.deepEqual(shown, ['start Owner is back!']);   // the plain newer one is over 8 s old
});

test('NPCBarkSystem: _bubbleLeft stamps heldAt when it puts a speaking line back in the queue', () => {
  const sys = barkSystem();
  try {
    window.currentConversationMinigameType = 'person-chat';
    const p = { npcId: 'ravi', text: 'Half said line.' };
    assert.equal(p.heldAt, undefined);
    const before = Date.now();
    sys._bubbleLeft(p, 'said line.', { read: false, lineRest: 'said line.' }, { live: () => true, cancel() {} });
    assert.equal(sys.deferredBarkQueue[0], p);
    assert.ok(typeof p.heldAt === 'number' && p.heldAt >= before, 'stamped when held');
  } finally { window.currentConversationMinigameType = null; }
});

test('NPCBarkSystem: a "too old" drop gives a once-only line back (onDropped), and shows nothing', async () => {
  const sys2 = barkSystem();
  const log2 = [];
  const queued = [
    { npcId: 'ravi', text: 'Mapping line', onShown: () => log2.push('shown'), onDropped: () => log2.push('dropped') },
    { npcId: 'helen', text: 'Helen is fresh' }
  ];
  try {
    window.currentConversationMinigameType = 'person-chat';
    queued.forEach(p => sys2.showBark(p));
    sys2.deferredBarkQueue[0].heldAt -= 20000;   // only the first was held long
    window.currentConversationMinigameType = null;
    await sys2.drainDeferredBarks();
  } finally { window.currentConversationMinigameType = null; }
  assert.deepEqual(whats(sys2), ['start Helen is fresh']);
  assert.deepEqual(log2, ['dropped'], 'given back, not counted as shown');
});

test('NPCBarkSystem: a "too old" phone text that is in its thread counts as shown, not dropped', async () => {
  const sys = barkSystem();
  sys.npcManager = phoneManager({ threads: { pal: ['It is in the thread.'] } });
  const log = [];
  await holdAgeRelease(sys, [{ npcId: 'pal', text: 'It is in the thread.', channel: 'phone',
    onShown: () => log.push('shown'), onDropped: () => log.push('dropped') }]);
  assert.deepEqual(whats(sys), []);
  assert.deepEqual(log, ['shown']);
});

test('NPCBarkSystem: if the mapping lookup throws, the bark is kept as needed', async () => {
  const sys = barkSystem();
  window.npcManager = { getNPC: () => { throw new Error('manager gone'); } };
  try {
    assert.equal(sys._mappingAppliesOnShow({ npcId: 'cass', eventPattern: 'room_entered' }), true);
    const shown = await holdAgeRelease(sys, [
      { npcId: 'cass', text: 'Mapped, old', eventPattern: 'room_entered' },
      { npcId: 'cass', text: 'Mapped, newer', eventPattern: 'room_entered' }
    ]);
    assert.deepEqual(shown, ['start Mapped, old', 'start Mapped, newer']);
  } finally { delete window.npcManager; }
});
