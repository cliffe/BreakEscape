// m01 lift 2 slice E. E25: the floor-clear global (and so Graham's line, both walk-outs and the
// reload hide rows) follows Fatima's line, not the mapping firing. E24: a reload during Derek's walk
// keeps the line the player heard and lets HaX report the wipe. Real NPCManager, the scenario's own rows.
// Run with: node test/js/m01-say-once-e.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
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

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function makeDispatcher() {
    const listeners = new Map();
    return {
        on(name, cb) { listeners.set(name, [...(listeners.get(name) || []), cb]); },
        off(name, cb) { listeners.set(name, (listeners.get(name) || []).filter(f => f !== cb)); },
        emit(name, data) { (listeners.get(name) || []).slice().forEach(cb => cb(data)); }
    };
}

// The scenario row holding `marker`, parsed. Rows are plain JSON once the _comment is dropped.
function row(marker) {
    const at = ERB.indexOf(marker);
    assert.ok(at >= 0, `row not found: ${marker}`);
    const start = ERB.lastIndexOf('\n            {', at);
    const ends = [ERB.indexOf('\n            {', at), ERB.indexOf('\n          ]', at)].filter((i) => i > 0);
    const text = ERB.slice(start, Math.min(...ends)).trim().replace(/,$/, '').replace(/"_comment": "(?:[^"\\]|\\.)*",/, '');
    return asServed(JSON.parse(text));
}

// scenario_data is a Postgres jsonb column, which sorts an object's keys by length, then bytes.
function asServed(v) {
    if (Array.isArray(v)) return v.map(asServed);
    if (!v || typeof v !== 'object') return v;
    const keys = Object.keys(v).sort((a, b) => a.length - b.length || (a < b ? -1 : 1));
    return Object.fromEntries(keys.map((k) => [k, asServed(v[k])]));
}

function world(globals) {
    document.body.innerHTML = '';
    window.gameState = { globalVariables: { ...globals } };
    window.MinigameFramework = { currentMinigame: null };
    window.currentConversationMinigameType = null;
    window.npcWorldBubbles = null;
    window.phoneRinger = null;
    window.roomDormancy = null;
    window.gameScenario = { rooms: {} };
    window.rooms = {};
    window.player = { x: 0, y: 0 };
    window.askCue = null;
    const disp = makeDispatcher();
    window.eventDispatcher = disp;
    const sys = new NPCBarkSystem(null);
    const m = new NPCManager(disp, sys);
    sys.npcManager = m;
    window.npcManager = m;
    sys.init();
    sys.playBarkSound = () => {};
    return { m, sys, disp };
}

const LINE = "Derek's sending us home.";
const gv = () => window.gameState.globalVariables;
const heard = () => document.body.textContent.split(LINE).length - 1;

// Fatima in the main office with her floor-clear and reload rows, the delay cut to 1 ms.
function fatima() {
    const clear = { ...row('Says the auditors want the floor to themselves.'), delayMs: 1 };
    const hide = row('A5 (b) reload: keep her hidden once the floor was cleared.');
    const walk = row('Lift 2 E25: she walks out as her line shows');
    const w = world({ server_room_entered: true });
    const walked = [];
    const hidden = [];
    const sprite = { x: 0, y: 0 };
    window.npcBehaviorManager = {
        getBehavior: () => ({ roomId: 'main_office_area', sprite }),
        walkNPCOut: (id) => walked.push(id),
        setNPCVisible: (id, v) => { if (!v) hidden.push(id); }
    };
    const npc = { id: 'fatima_begum', npcType: 'person', displayName: 'Fatima', roomId: 'main_office_area', eventMappings: [clear, hide, walk] };
    w.m.npcs.set(npc.id, npc);
    window.currentPlayerRoom = window.lastPlayerRoom = 'main_office_area';
    w.m._setupEventMappings(npc.id, [clear, hide, walk]);
    window.npcWorldBubbles = { viewFacts: () => ({ hasSprite: true, onCamera: sprite.x === 0 }) };
    const enter = (room) => {
        window.currentPlayerRoom = window.lastPlayerRoom = room;
        w.disp.emit('room_entered', { roomId: room });
        w.disp.emit(`room_entered:${room}`, { roomId: room });
    };
    return { ...w, walked, hidden, enter, sprite };
}

test('E25: her line not yet shown (she is out of earshot): out and back hides nobody, and it still plays once', async () => {
    const f = fatima();
    f.sprite.x = 100000;   // in the room, too far to hear
    f.enter('main_office_area');
    await sleep(20);
    assert.equal(heard(), 0, 'held for earshot');
    assert.ok(!gv().m01_floor_cleared, 'the global waits for the line');
    assert.deepEqual(f.walked, [], 'she does not leave before she has said why');
    f.enter('break_room');
    f.enter('main_office_area');
    await sleep(20);
    assert.deepEqual(f.hidden, []);
    f.sprite.x = 0;
    await sleep(1200);
    assert.equal(heard(), 1);
    assert.equal(gv().m01_floor_cleared, true);
    assert.deepEqual(f.walked, ['fatima_begum']);
});

test('E25: normal case: line, global and walk-out together', async () => {
    const f = fatima();
    f.enter('main_office_area');
    await sleep(40);
    assert.equal(heard(), 1);
    assert.equal(gv().m01_floor_cleared, true);
    assert.deepEqual(f.walked, ['fatima_begum']);
});

// HaX (registered at game_loaded) with the reload reset and her two wipe texts.
function reload(globals) {
    const rows = [
        row("S4b: same, for a player who has left the IT room"),
        row('S4a: the door log is wiped and Kevin is KO'),
        row('Lift 2 E24: a reload during'),
        row('Lift 2 E24, second half')
    ];
    const w = world(globals);
    const texts = [];
    const npc = { id: 'agent_0x99', npcType: 'phone', displayName: 'HaX', eventMappings: rows };
    w.m.npcs.set(npc.id, npc);
    w.m.scheduleTimedMessage = (o) => texts.push(o.text ?? o.message);
    w.m._setupEventMappings(npc.id, rows);
    const order = [];
    const emit = w.disp.emit;
    w.disp.emit = (n, d) => { if (n.startsWith('global_variable_changed:')) order.push(d.name); emit(n, d); };
    w.disp.emit('game_loaded', { startRoom: 'reception_area' });
    return { texts, order };
}
const midWalk = { m01_derek_walk_seen: true, m01_player_in_it_room: true, kevin_ko: false };

test('E24: reload after he reached the screen: the line stays heard and HaX reports the wipe', () => {
    const r = reload({ ...midWalk, m01_derek_walk_heard: true, m01_door_log_wiped: true });
    assert.equal(gv().m01_derek_walk_heard, true);
    assert.equal(gv().m01_derek_walk_done, true);
    assert.equal(r.order.at(-1), 'm01_derek_walk_done', 'the wipe rows hear walk_done only once presence is cleared');
    assert.deepEqual(r.texts, ["Derek's just wiped the server room door log."]);
});

test('E24: reload before he arrived: the log is still wiped and reported, and he was not heard', () => {
    const r = reload({ ...midWalk, m01_derek_walk_heard: false, m01_door_log_wiped: false });
    assert.equal(gv().m01_derek_walk_done, true);
    assert.equal(gv().m01_door_log_wiped, true);
    assert.equal(gv().m01_derek_walk_heard, false);
    assert.deepEqual(r.texts, ["Derek's just wiped the server room door log."]);
});

test('reload after his line: neither game_loaded row touches "heard", so Derek does not greet a stranger', () => {
    assert.deepEqual(Object.keys(row('A5 (a) reload: a reload mid-walk').setGlobal), ['m01_player_in_it_room']);
    assert.ok(!('m01_derek_walk_heard' in row('Lift 2 E24: a reload during').setGlobal));
});

test('E24: a finished walk is left alone on reload, and a walk-out in play does not clear "heard"', () => {
    reload({ ...midWalk, m01_derek_walk_done: true, m01_derek_walk_heard: true, m01_door_log_wiped: true });
    assert.equal(gv().m01_derek_walk_heard, true);
    assert.deepEqual(row('R6 Proof 2 (Cvar) / S2').setGlobal, { m01_door_log_wiped: true });
    for (const marker of ["Second half of the 'player is out", 'S2 reload: same as the game_loaded row']) {
        assert.deepEqual(row(marker).setGlobal, { m01_derek_walk_done: true }, marker);
    }
});

for (const [route, marker, event, globals] of [
    ['surrender', 'R2-U7 surrender: he walks himself out', 'global_variable_changed:derek_surrendered', {}],
]) {
    test(`${route}: Derek walks out after the chat closes, saying nothing`, async () => {
        const mapping = { ...row(marker), delayMs: 1 };
        const w = world(globals);
        const walked = [];
        window.npcBehaviorManager = {
            getBehavior: () => ({ roomId: 'break_room', sprite: { x: 0, y: 0 } }),
            walkNPCOut: (id, o) => walked.push([id, o.to]),
            setNPCVisible: () => {}
        };
        const npc = { id: 'derek_lawson', npcType: 'person', displayName: 'Derek', roomId: 'break_room', eventMappings: [mapping] };
        w.m.npcs.set(npc.id, npc);
        window.currentPlayerRoom = window.lastPlayerRoom = 'break_room';
        const barks = [];
        w.sys.showBark = (o) => barks.push(o);
        w.m._setupEventMappings(npc.id, [mapping]);
        window.MinigameFramework = { currentMinigame: {} };   // the confrontation is still open
        w.disp.emit(event, { name: event.split(':')[1], value: true });
        await sleep(20);
        assert.deepEqual(walked, [], 'waits for the chat to close');
        window.MinigameFramework = { currentMinigame: null };
        await sleep(1200);
        assert.deepEqual(walked, [['derek_lawson', 'main_office_area']]);
        assert.deepEqual(barks, []);
        assert.ok(!document.body.textContent.includes('see myself out'));
    });
}

test('arrest: the walk-out row is retired, so Derek never walks himself out in cuffs', () => {
    assert.equal(row('A9 (c) arrest, retired').condition, 'false');
});
