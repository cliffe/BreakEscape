// The player leaves the IT room (or reloads) before Derek's walk is over: he still wipes the door
// log, the player is not counted as having heard him, and HaX sends one text. Real NPCManager, the
// scenario's own rows, registered in the game's order (HaX at boot, then Kevin, then the walk-on).
// Run with: node test/js/m01-derek-walk-left.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};
const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const ERB = readFileSync(join(root, 'scenarios/m01_first_contact/scenario.json.erb'), 'utf8');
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

// An NPC's whole eventMappings list, in file order (rows are plain JSON once comments are dropped).
function mappings(id) {
    const from = ERB.indexOf('"eventMappings": [', ERB.indexOf(`"id": "${id}"`));
    const open = ERB.indexOf('[', from);
    let depth = 0, inString = false, i = open;
    for (; i < ERB.length; i++) {
        const ch = ERB[i];
        if (inString) { if (ch === '\\') i++; else if (ch === '"') inString = false; }
        else if (ch === '"') inString = true;
        else if (ch === '[') depth++;
        else if (ch === ']' && --depth === 0) break;
    }
    const rows = JSON.parse(ERB.slice(open, i + 1));
    rows.forEach((r) => delete r._comment);
    return rows;
}

function makeDispatcher() {
    const listeners = new Map();
    return {
        on(name, cb) { listeners.set(name, [...(listeners.get(name) || []), cb]); },
        off(name, cb) { listeners.set(name, (listeners.get(name) || []).filter(f => f !== cb)); },
        emit(name, data) { (listeners.get(name) || []).slice().forEach(cb => cb(data)); }
    };
}

const gv = () => window.gameState.globalVariables;
const WIPE = "Derek's just wiped the server room door log.";

function world(globals) {
    window.gameState = { globalVariables: {
        m01_derek_walk_seen: true, m01_derek_walk_done: false, m01_derek_walk_heard: false,
        m01_door_log_wiped: false, m01_player_in_it_room: true, ...globals } };
    window.MinigameFramework = { currentMinigame: null };
    window.gameScenario = { rooms: {} };
    window.rooms = {};
    window.player = { x: 0, y: 0 };
    window.currentPlayerRoom = window.lastPlayerRoom = 'it_room';
    const hidden = [];
    window.npcBehaviorManager = {
        getBehavior: () => null, cancelWalk: () => null,
        setNPCVisible: (id, v) => { if (!v) hidden.push(id); }
    };
    const disp = makeDispatcher();
    window.eventDispatcher = disp;
    const sys = new NPCBarkSystem(null);
    const m = new NPCManager(disp, sys);
    sys.npcManager = m;
    window.npcManager = m;
    sys.init();
    sys.playBarkSound = () => {};
    const texts = [];
    m.scheduleTimedMessage = (o) => texts.push(o.text ?? o.message);
    const changes = [];
    const emit = disp.emit;
    disp.emit = (n, d) => {
        if (n.startsWith('global_variable_changed:')) changes.push([d.name, d.value, gv().m01_player_in_it_room]);
        emit(n, d);
    };
    for (const id of ['agent_0x99', 'kevin_park', 'derek_lawson_walkon']) {
        const npc = { id, npcType: id === 'agent_0x99' ? 'phone' : 'person', displayName: id, eventMappings: mappings(id) };
        m.npcs.set(id, npc);
        m._setupEventMappings(id, npc.eventMappings);
    }
    const leave = (room = 'main_office_area') => {
        window.currentPlayerRoom = window.lastPlayerRoom = room;
        disp.emit('room_entered', { roomId: room });
        disp.emit(`room_entered:${room}`, { roomId: room });
    };
    return { disp, texts, changes, hidden, leave };
}

for (const kevin_ko of [false, true]) {
    test(`leaving before he arrives (Kevin KO ${kevin_ko}): wiped, not heard, one text`, () => {
        const w = world({ kevin_ko });
        w.leave();
        assert.equal(gv().m01_door_log_wiped, true);
        assert.equal(gv().m01_derek_walk_done, true);
        assert.equal(gv().m01_derek_walk_heard, false);
        assert.ok(w.hidden.includes('derek_lawson_walkon'));
        const names = w.changes.map((c) => c[0]);
        assert.ok(names.indexOf('m01_door_log_wiped') < names.indexOf('m01_derek_walk_done'), names.join());
        assert.equal(w.changes.find((c) => c[0] === 'm01_derek_walk_done')[2], false, 'presence already cleared');
        assert.deepEqual(w.texts, [WIPE]);
        w.leave('break_room');
        assert.deepEqual(w.texts, [WIPE], 'once');
    });
}

test('leaving after he arrived: the same one text, and "heard" stays', () => {
    const w = world({ m01_door_log_wiped: true, m01_derek_walk_heard: true });
    w.leave();
    assert.equal(gv().m01_derek_walk_heard, true);
    assert.deepEqual(w.texts, [WIPE]);
});

test('reload before he arrives: wiped, not heard, one text', () => {
    const w = world({});
    w.disp.emit('game_loaded', { startRoom: 'reception_area' });
    assert.equal(gv().m01_door_log_wiped, true);
    assert.equal(gv().m01_derek_walk_done, true);
    assert.equal(gv().m01_derek_walk_heard, false);
    assert.equal(w.changes.find((c) => c[0] === 'm01_derek_walk_done')[2], false, 'presence already cleared');
    assert.deepEqual(w.texts, [WIPE]);
});

test('no walk started: leaving wipes nothing', () => {
    const w = world({ m01_derek_walk_seen: false });
    w.leave();
    assert.equal(gv().m01_door_log_wiped, false);
    assert.deepEqual(w.texts, []);
});
