// Tide events slice 2: the mapping key barkInRoomOnly. The bark shows only while the NPC is in the player's room;
// elsewhere it is dropped (never an off-room toast) and the rest of the mapping still runs. Real NPCManager and
// NPCBarkSystem (harness after bark-apply-on-show.test.mjs); only the DOM and Phaser edges are faked.
// Also the validator's non-boolean error.
// Run with: node test/js/tide-bark-in-room.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';
import { rubySync } from './helpers/ruby-preload.mjs';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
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

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const LINE = 'Get upstairs!';
const shown = () => document.body.textContent.split(LINE).length - 1;

// The speaker is in the hall; the player is in playerRoom.
async function fire(extra, playerRoom) {
    document.body.innerHTML = '';
    window.gameState = { globalVariables: {} };
    window.MinigameFramework = { currentMinigame: null };
    window.currentConversationMinigameType = null;
    window.npcWorldBubbles = null;
    window.phoneRinger = null;
    const listeners = new Map();
    const disp = {
        on(n, cb) { listeners.set(n, [...(listeners.get(n) || []), cb]); },
        off() {},
        emit(n, d) { (listeners.get(n) || []).forEach((f) => f(d)); },
    };
    const sys = new NPCBarkSystem(null);
    const m = new NPCManager(disp, sys);
    sys.npcManager = m;
    window.npcManager = m;
    sys.init();
    sys.playBarkSound = () => {};
    const mapping = { eventPattern: 'ping', bark: LINE, cooldown: 0, onceOnly: false, setGlobal: { ran: true }, ...extra };
    m.npcs.set('ann', { id: 'ann', npcType: 'person', displayName: 'Ann', roomId: 'hall', storyPath: 'ann.json', eventMappings: [mapping] });
    window.currentPlayerRoom = playerRoom;
    window.lastPlayerRoom = playerRoom;
    window.roomDormancy = null;
    window.gameScenario = { rooms: {} };
    window.rooms = {};
    window.player = { x: 0, y: 0 };
    window.npcBehaviorManager = { getBehavior: () => ({ roomId: 'hall', sprite: { x: 0, y: 0 } }) };
    m._setupEventMappings('ann', [mapping]);
    disp.emit('ping', {});
    await sleep(10);
    return { sys, ran: window.gameState.globalVariables.ran };
}

test('player in the NPC\'s room: the bark shows and the mapping runs', async () => {
    const t = await fire({ barkInRoomOnly: true }, 'hall');
    assert.equal(shown(), 1);
    assert.equal(t.ran, true);
});

test('player elsewhere: the bark is dropped, no toast, nothing held, and the rest of the mapping runs', async () => {
    const t = await fire({ barkInRoomOnly: true }, 'stairs');
    assert.equal(shown(), 0, document.body.textContent);
    assert.equal(t.sys.deferredBarkQueue.length, 0);
    assert.equal(t.ran, true);
});

test('control: without the key, or with false, the off-room bark still reaches the player', async () => {
    await fire({}, 'stairs');
    assert.equal(shown(), 1);
    await fire({ barkInRoomOnly: false }, 'stairs');
    assert.equal(shown(), 1);
});

const skip = rubySync(['--version']).status !== 0 && 'ruby not found';

function validatorIssues(value, extra = {}) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      puts JSON.generate(check_unknown_fields(JSON.parse(STDIN.read)))`;
    const sc = { startRoom: 'hall', rooms: { hall: { type: 'room_office', connections: {},
        npcs: [{ id: 'ann', npcType: 'person', eventMappings: [{ eventPattern: 'ping', bark: LINE, barkInRoomOnly: value, ...extra }] }] } } };
    const r = rubySync(['-e', script], { input: JSON.stringify(sc), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop()).filter((s) => s.includes('barkInRoomOnly'));
}

test('validator: true and false pass; any other barkInRoomOnly value is an error', { skip }, () => {
    assert.deepEqual(validatorIssues(true), []);
    assert.deepEqual(validatorIssues(false), []);
    for (const bad of ['true', 1, null]) {
        const out = validatorIssues(bad);
        assert.ok(out.some((s) => s.startsWith('❌') && s.includes('barkInRoomOnly\' must be true or false')), `${JSON.stringify(bad)} -> ${JSON.stringify(out)}`);
    }
});

test('validator: barkInRoomOnly with applyOnShow is an error (a dropped bark would never set its global)', { skip }, () => {
    const both = (v, a) => validatorIssues(v, { applyOnShow: a, setGlobal: { ran: true } });
    const out = both(true, true);
    assert.ok(out.some((s) => s.startsWith('❌') && s.includes('both barkInRoomOnly and applyOnShow')), JSON.stringify(out));
    assert.deepEqual(both(false, true), []);
    assert.deepEqual(both(true, false), []);
});
