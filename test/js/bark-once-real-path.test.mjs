// Once-only barks through the REAL hold -> release -> stillValid-drop path: npc-manager.js builds the
// mapping, npc-barks.js holds it behind an open person-chat (showBark -> deferredBarkQueue ->
// drainDeferredBarks -> releaseHeldBarks -> _renderBark). Only the DOM (jsdom) and the Phaser/ink
// edges are faked. Fix R1: M1, m1, m2, m3, m4, n1.
// Run with: node --test test/js/bark-once-real-path.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.requestAnimationFrame = (f) => setTimeout(f, 0);
window.requestAnimationFrame = globalThis.requestAnimationFrame;
window.__hudLanesDisabled = true;
const inert = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : inert()), apply: () => inert(), set: () => true });
globalThis.AudioContext = window.AudioContext = function AudioContext() { return inert(); };
const imp = (rel) => import(pathToFileURL(join(js, rel)).href);
const NPCBarkSystem = (await imp('systems/npc-barks.js')).default;
const NPCManager = (await imp('systems/npc-manager.js')).default;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function makeDispatcher() {
    const listeners = new Map();
    return {
        on(name, cb) { listeners.set(name, [...(listeners.get(name) || []), cb]); },
        off(name, cb) { listeners.set(name, (listeners.get(name) || []).filter(f => f !== cb)); },
        emit(name, data) { (listeners.get(name) || []).slice().forEach(cb => cb(data)); }
    };
}

const LINE = 'Stand clear.';
const gv = () => window.gameState.globalVariables;
const heard = (sys) => document.body.textContent.split(LINE).length - 1;
const hold = (on) => { window.currentConversationMinigameType = on ? 'person-chat' : null; };

function setup(mapping, { npc = {}, globals = { armed: true } } = {}) {
    document.body.innerHTML = '';
    window.gameState = { globalVariables: { ...globals } };
    window.MinigameFramework = { currentMinigame: null };
    window.currentConversationMinigameType = null;
    window.npcWorldBubbles = null;
    window.phoneRinger = null;
    const disp = makeDispatcher();
    const sys = new NPCBarkSystem(null);
    const m = new NPCManager(disp, sys);
    sys.npcManager = m;
    window.npcManager = m;
    sys.init();
    sys.playBarkSound = () => {};
    m.npcs.set('guard', { id: 'guard', npcType: 'person', displayName: 'Guard', roomId: 'hall', storyPath: 'guard.json', ...npc });
    m._setupEventMappings('guard', [mapping]);
    return { m, sys, disp, key: 'guard:ping:0', fire: () => disp.emit('ping', {}) };
}
const once = { eventPattern: 'ping', onceOnly: true, bark: LINE, cooldown: 0, condition: 'globalVars.armed' };

test('real path: held behind a chat, then released and shown: saved only once heard', async () => {
    const t = setup(once);
    hold(true);
    t.fire();
    assert.equal(t.sys.deferredBarkQueue.length, 1);
    assert.deepEqual(t.m.exportTriggeredEvents(), {}, 'not saved while held');
    hold(false);
    await t.sys.drainDeferredBarks();
    assert.equal(heard(t.sys), 1);
    assert.deepEqual(t.m.exportTriggeredEvents(), { [t.key]: 1 });
    t.fire();
    assert.equal(heard(t.sys), 1, 'once only');
});

test('real path: held, then dropped by stillValid at release: given back, heard on the next event', async () => {
    const t = setup(once);
    hold(true);
    t.fire();
    gv().armed = false;
    hold(false);
    await t.sys.drainDeferredBarks();
    assert.equal(heard(t.sys), 0);
    assert.equal(t.m.triggeredEvents.get(t.key).count, 0);
    assert.deepEqual(t.m.exportTriggeredEvents(), {});
    gv().armed = true;
    t.fire();
    await sleep(5);
    assert.equal(heard(t.sys), 1);
    assert.deepEqual(t.m.exportTriggeredEvents(), { [t.key]: 1 });
});

test('M1: a mixed mapping is saved at fire, even while its bark is held', async () => {
    const t = setup({ ...once, setGlobal: { sawGuard: true } });
    hold(true);
    t.fire();
    assert.equal(t.sys.deferredBarkQueue.length, 1);
    assert.deepEqual(t.m.exportTriggeredEvents(), { [t.key]: 1 }, 'saved at fire: a reload cannot re-run setGlobal');
    gv().armed = false;
    hold(false);
    await t.sys.drainDeferredBarks();
    assert.equal(heard(t.sys), 0);
    assert.deepEqual(t.m.exportTriggeredEvents(), { [t.key]: 1 }, 'still saved after the bark is dropped');
});

test('m1: maxTriggers 2, a held second line is not exported; a dropped one is never saved', async () => {
    const t = setup({ ...once, onceOnly: false, maxTriggers: 2 });
    t.fire();
    await sleep(5);
    assert.equal(heard(t.sys), 1);
    assert.deepEqual(t.m.exportTriggeredEvents(), { [t.key]: 1 });
    hold(true);
    t.fire();
    assert.equal(t.m.triggeredEvents.get(t.key).count, 2);
    assert.deepEqual(t.m.exportTriggeredEvents(), { [t.key]: 1 }, 'the held line is not counted');
    gv().armed = false;
    hold(false);
    await t.sys.drainDeferredBarks();
    assert.equal(t.m.triggeredEvents.get(t.key).count, 1);
    assert.deepEqual(t.m.exportTriggeredEvents(), { [t.key]: 1 }, 'server never held 2');
    // and a second line that is heard is saved as 2
    gv().armed = true;
    hold(true);
    t.fire();
    hold(false);
    await t.sys.drainDeferredBarks();
    assert.equal(heard(t.sys), 2);
    assert.deepEqual(t.m.exportTriggeredEvents(), { [t.key]: 2 });
});

test('m2: a render-time "already in the open thread" drop counts as shown', async () => {
    const t = setup(once);
    hold(true);
    t.fire();
    t.sys._shownInOpenThread = () => true;   // the phone thread edge: the text is on screen in the thread
    hold(false);
    await t.sys.drainDeferredBarks();
    assert.equal(t.m.triggeredEvents.get(t.key).count, 1, 'not released');
    assert.deepEqual(t.m.exportTriggeredEvents(), { [t.key]: 1 });
    t.fire();
    assert.equal(t.sys.deferredBarkQueue.length + t.sys.barkQueue.length, 0, 'no second copy');
});

test('m3: a stale drop of a phone bark already in its thread counts as shown', async () => {
    const t = setup(once, { npc: { npcType: 'phone', phoneId: 'p' } });
    hold(true);
    t.fire();
    assert.ok(t.m.getConversationHistory('guard').some(x => x.text === LINE), 'fireBark put it in the thread');
    gv().armed = false;
    hold(false);
    await t.sys.drainDeferredBarks();
    assert.equal(t.m.triggeredEvents.get(t.key).count, 1, 'kept: the thread already holds the line');
    assert.deepEqual(t.m.exportTriggeredEvents(), { [t.key]: 1 });
});

test('m4: a barkDelay cancelled by a room discard or re-register gives the flag back; destroy() does not', async () => {
    const t = setup({ ...once, barkDelay: 40 });
    t.fire();
    assert.equal(t.m.triggeredEvents.get(t.key).count, 1);
    t.m._cancelDelayedMappings('guard');
    assert.equal(t.m.triggeredEvents.get(t.key).count, 0, 'released');
    await sleep(80);
    assert.equal(heard(t.sys), 0, 'the cancelled timer said nothing');
    t.fire();
    await sleep(80);
    assert.equal(heard(t.sys), 1, 'the line comes back on the next event');

    const d = setup({ ...once, barkDelay: 40 });
    d.fire();
    d.m._cancelDelayedMappings('guard', { destroying: true });
    assert.equal(d.m.triggeredEvents.get(d.key).count, 1, 'destroy releases nothing');
});

function knotNpc(t, calls, text) {
    globalThis.fetch = async () => ({ ok: true, json: async () => ({}) });
    t.m.inkEngineCache.set('guard', {
        story: {}, goToKnot() { calls.n++; },
        continue() { if (text === 'throw') throw new Error('boom'); return { text, tags: [] }; }
    });
}

test('knot with no text: count rolled back, cooldown kept (n1)', async () => {
    const t = setup({ eventPattern: 'ping', onceOnly: true, knot: 'warn', cooldown: 60000 });
    const calls = { n: 0 };
    knotNpc(t, calls, '');
    t.fire();
    await sleep(20);
    assert.equal(calls.n, 1);
    const rec = t.m.triggeredEvents.get(t.key);
    assert.equal(rec.count, 0, 'given back');
    assert.ok(rec.lastTime > 0, 'cooldown timestamp kept');
    t.fire();
    await sleep(20);
    assert.equal(calls.n, 1, 'the cooldown stops the knot re-running on every event');
});

test('knot that errors: count rolled back, cooldown kept (n1)', async () => {
    const t = setup({ eventPattern: 'ping', onceOnly: true, knot: 'warn', cooldown: 60000 });
    const calls = { n: 0 };
    knotNpc(t, calls, 'throw');
    t.fire();
    await sleep(20);
    const rec = t.m.triggeredEvents.get(t.key);
    assert.equal(rec.count, 0);
    assert.ok(rec.lastTime > 0);
    assert.deepEqual(t.m.exportTriggeredEvents(), {});
});
