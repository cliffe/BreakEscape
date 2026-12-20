// applyOnShow mapping whose condition reads its own latch (the README pattern: !globalVars.x_said with
// setGlobal { x_said: true }). Once the line is shown the latch is its own write, so the bark must stay
// valid while it is still on screen: a chat or minigame closing (_dropStaleVisibleBarks) or a world
// bubble's 250 ms re-check must not close it as stale. A real change by anything else still closes it.
// Run with: node test/js/bark-apply-on-show-own-latch.test.mjs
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
const { openDoorHearing, CHATTER_FAR } = await imp('systems/room-hearing.js');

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

function setup(mapping, { npc = {}, globals = { armed: true }, mappings = null } = {}) {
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
    const guard = { id: 'guard', npcType: 'person', displayName: 'Guard', roomId: 'hall', storyPath: 'guard.json', eventMappings: mappings || [mapping], ...npc };
    m.npcs.set('guard', guard);
    window.currentPlayerRoom = 'hall';
    window.lastPlayerRoom = 'hall';
    window.roomDormancy = null;
    window.gameScenario = { rooms: {} };
    window.rooms = {};
    window.player = { x: 0, y: 0 };
    window.npcBehaviorManager = { getBehavior: () => ({ roomId: 'hall', sprite: { x: 0, y: 0 } }) };
    m._setupEventMappings('guard', mappings || [mapping]);
    const pat = (mappings ? mappings[0] : mapping).eventPattern;
    return { m, sys, disp, key: `guard:${pat}:0`, fire: (d = {}) => disp.emit(pat, d) };
}

const applied = { eventPattern: 'ping', onceOnly: true, bark: LINE, cooldown: 0, condition: 'globalVars.armed', applyOnShow: true, setGlobal: { heard: true } };

const ownLatch = { eventPattern: 'ping', onceOnly: true, cooldown: 0, applyOnShow: true, bark: LINE,
    condition: 'globalVars.armed && !globalVars.said', setGlobal: { said: true } };
const onScreen = () => [...document.querySelectorAll('*')].some((el) => el.children.length === 0 && el.textContent.includes(LINE) && !el.closest('[class]')?._removing);
const valid = (sys) => [...document.querySelectorAll('*')].filter((el) => typeof el._stillValid === 'function').map((el) => el._stillValid());

test('1 own latch, held then shown: still valid on screen after its own write', async () => {
    const t = setup(ownLatch);
    hold(true);
    t.fire();
    hold(false);
    await t.sys.drainDeferredBarks();
    assert.equal(heard(t.sys), 1);
    assert.equal(gv().said, true, 'latch applied on show');
    assert.deepEqual(valid(t.sys), [true], 'its own write does not make it stale');
    t.sys._dropStaleVisibleBarks();
    assert.deepEqual(valid(t.sys), [true]);
    assert.equal(heard(t.sys), 1, 'a chat closing does not close it');
});

test('2 own latch, shown at once: still valid on screen after its own write', async () => {
    const t = setup(ownLatch);
    t.fire();
    await sleep(5);
    assert.equal(heard(t.sys), 1);
    assert.equal(gv().said, true);
    assert.deepEqual(valid(t.sys), [true]);
});

test('3 a real change by something else still makes it stale', async () => {
    const t = setup(ownLatch);
    t.fire();
    await sleep(5);
    gv().armed = false;
    assert.deepEqual(valid(t.sys), [false], 'another global changing still counts');
});
