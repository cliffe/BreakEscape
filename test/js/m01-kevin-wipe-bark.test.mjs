// m01 lift 2 (C1 + E12): Kevin's two wipe barks through the REAL npc-manager.js hold -> release
// path in npc-barks.js. m01_kevin_wipe_said is true only once the line has been on screen, and a
// held bark is dropped if Kevin has meanwhile told it in a chat (m01_kevin_wipe_greeted).
// Only the DOM (jsdom) and the Phaser edges are faked; the rows come from the rendered scenario.
// Run with: node test/js/m01-kevin-wipe-bark.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';
import { renderScenario, npcsOf, root } from './helpers/mapping-sim.mjs';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const js = join(root, 'public/break_escape/js');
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

const { scenario, error } = renderScenario('m01_first_contact');
const kevin = error ? null : npcsOf(scenario).find((n) => n.id === 'kevin_park');
const PATTERN = 'global_variable_changed:m01_derek_walk_done';
const UNREAD = "He's just wiped the server room door log. My paper log on the desk is the only copy left.";
const READ = "He's just wiped the server room door log. Hang on to my paper log. It's the only copy left.";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function makeDispatcher() {
    const listeners = new Map();
    return {
        on(name, cb) { listeners.set(name, [...(listeners.get(name) || []), cb]); },
        off(name, cb) { listeners.set(name, (listeners.get(name) || []).filter((f) => f !== cb)); },
        emit(name, data) { for (const f of listeners.get(name) || []) f(data); },
    };
}

const gv = () => window.gameState.globalVariables;
const shown = (line) => document.body.textContent.includes(line);
const hold = (on) => { window.currentConversationMinigameType = on ? 'person-chat' : null; };

// Kevin's whole mapping list, so the indices are the real ones.
function setup(globals) {
    document.body.innerHTML = '';
    window.gameState = { globalVariables: { ...scenario.globalVariables, ...globals } };
    window.MinigameFramework = { currentMinigame: null };
    window.currentConversationMinigameType = null;
    window.npcWorldBubbles = null;
    window.phoneRinger = null;
    window.eventDispatcher = null;
    const disp = makeDispatcher();
    const sys = new NPCBarkSystem(null);
    const m = new NPCManager(disp, sys);
    sys.npcManager = m;
    window.npcManager = m;
    sys.init();
    sys.playBarkSound = () => {};
    m.npcs.set(kevin.id, { ...kevin, roomId: 'it_room' });
    window.currentPlayerRoom = 'it_room';
    window.lastPlayerRoom = 'it_room';
    window.roomDormancy = null;
    window.gameScenario = { rooms: {} };
    window.rooms = {};
    window.player = { x: 0, y: 0 };
    window.npcBehaviorManager = { getBehavior: () => ({ roomId: 'it_room', sprite: { x: 0, y: 0 } }) };
    m._setupEventMappings(kevin.id, kevin.eventMappings);
    const walkDone = () => {
        gv().m01_derek_walk_done = true;
        disp.emit(PATTERN, { name: 'm01_derek_walk_done', value: true, oldValue: false });
    };
    return { sys, walkDone };
}
const wiped = { m01_door_log_wiped: true, m01_player_in_it_room: true };

test('the scenario renders', () => assert.ifError(error && new Error(`render failed: ${error}`)));

for (const [name, read, line, other] of [['not read', false, UNREAD, READ], ['read', true, READ, UNREAD]]) {
    test(`paper log ${name}: a held bark leaves m01_kevin_wipe_said false until it shows`, async () => {
        const t = setup({ ...wiped, doc_it_incident_log: read });
        hold(true);
        t.walkDone();
        await sleep(700);
        assert.equal(t.sys.deferredBarkQueue.length, 1, 'held behind the chat');
        assert.equal(shown(line), false);
        assert.equal(gv().m01_kevin_wipe_said, false, 'not said while held');
        hold(false);
        await t.sys.drainDeferredBarks();
        assert.equal(shown(line), true);
        assert.equal(shown(other), false, 'one variant only');
        assert.equal(gv().m01_kevin_wipe_said, true);
    });
}

test('greeted while the bark is held: nothing shows and m01_kevin_wipe_said stays false', async () => {
    const t = setup(wiped);
    hold(true);
    t.walkDone();
    await sleep(700);
    assert.equal(t.sys.deferredBarkQueue.length, 1);
    gv().m01_kevin_wipe_greeted = true;
    hold(false);
    await t.sys.drainDeferredBarks();
    await sleep(50);
    assert.equal(shown(UNREAD) || shown(READ), false, 'no Kevin bark');
    assert.equal(gv().m01_kevin_wipe_said, false);
});
