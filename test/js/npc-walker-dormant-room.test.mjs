// Room preload: a walk-in walker that spawns in a dormant far room is the actor, not a dormant occupant
// (plan section 6: "the NPC's own walk is not held"). Its behaviour tick must run so it can reach the door and
// open it, which is what wakes the room. Before the fix NPCBehaviorManager.update skipped it (setRoom had
// made the dormant far room its room), so m05's torres_seen stood frozen in open_office_area until the player
// opened that door, and no door_opened_by_npc was emitted (proof-103 run 10, preload game 25368).
// Real NPCBehaviorManager and real room-dormancy. Run with: node --test test/js/npc-walker-dormant-room.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
['log', 'info', 'warn', 'debug'].forEach((k) => { console[k] = () => {}; });

const imp = (rel) => import(pathToFileURL(join(js, rel)));
const { NPCBehaviorManager } = await imp('systems/npc-behavior.js');
const { createRoomDormancy } = await imp('systems/room-dormancy.js');

function setup() {
    window.player = { x: 0, y: 0, body: { center: { x: 0, y: 0 } } };
    window.rooms = { hall: { position: { x: 0, y: 0 } }, office: { position: { x: 0, y: -300 } } };
    window.roomPreload = { clearDormant() {}, bumpReach() {} };
    window.gameScenario = {};
    const npcs = new Map([
        ['walker', { id: 'walker', npcType: 'person', roomId: 'office' }],
        ['sitter', { id: 'sitter', npcType: 'person', roomId: 'office' }],
        ['awake', { id: 'awake', npcType: 'person', roomId: 'hall' }]
    ]);
    window.npcManager = { getNPC: (id) => npcs.get(id) || null, npcs };
    const d = createRoomDormancy({ win: window });
    window.roomDormancy = d;
    d.beginBuild('office');
    d.endBuild('office');
    assert.equal(d.isDormant('office'), true, 'the office is a dormant preview');
    const ticks = [];
    const mk = (id, extra = {}) => ({ npcId: id, update() { ticks.push(id); }, ...extra });
    const bm = Object.create(NPCBehaviorManager.prototype);
    bm.behaviors = new Map([
        ['walker', mk('walker', { _walk: { dir: 'in', id: 'walker', done: false } })],
        ['sitter', mk('sitter')],
        ['awake', mk('awake')]
    ]);
    bm.lastUpdate = 0;
    bm.updateInterval = 0;
    bm._tickStartWhen = () => {};
    bm._walkTick = () => {};
    return { bm, d, ticks, npcs };
}
function teardown() {
    for (const k of ['player', 'rooms', 'roomPreload', 'gameScenario', 'npcManager', 'roomDormancy']) delete window[k];
}

test('a walk-in walker standing in a dormant far room still ticks; a plain dormant occupant does not', () => {
    const { bm, ticks } = setup();
    bm.update(1000, 16);
    assert.deepEqual([...ticks].sort(), ['awake', 'walker'], 'the walker and the awake NPC tick, the dormant sitter is held');
    teardown();
});

test('the walker is held again once its walk ends (it is then an ordinary occupant of the dormant room)', () => {
    const { bm, ticks } = setup();
    bm.behaviors.get('walker')._walk = null;
    bm.update(1000, 16);
    assert.deepEqual([...ticks].sort(), ['awake'], 'nothing in the dormant room ticks');
    teardown();
});

test('a finished walk object left on the behaviour does not exempt it', () => {
    const { bm, ticks } = setup();
    bm.behaviors.get('walker')._walk.done = true;
    bm.update(1000, 16);
    assert.deepEqual([...ticks].sort(), ['awake']);
    teardown();
});

test('an out-walk object on a dormant NPC does not exempt it (R5 m1): only walk-ins tick', () => {
    const { bm, ticks } = setup();
    bm.behaviors.get('walker')._walk = { dir: 'out', id: 'walker', done: false };
    bm.update(1000, 16);
    assert.deepEqual([...ticks].sort(), ['awake'], 'the dormant out-walker is held');
    teardown();
});
