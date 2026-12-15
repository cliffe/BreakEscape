// m05 E3: a fate walk-out, the hide twin and a reload, on a real NPCManager and event dispatcher
// (the walk module is a stub that emits what the real one emits, see npc-walk-in-out.test.mjs).
//   1. final_choice: walkIn (into the vault), npc_arrived -> walkOut, npc_left -> setVisible false
//   2. arrest / called-in routes: no walk; a hide twin on room_entered hides him once a fate is
//      chosen, except on the two combat values
//   3. the fight route does not walk him out (the walk-out mapping excludes the combat values)
//   4. a reload (fresh manager, saved visibility restored, a room_entered hide twin) hides him
// Run with: node --test test/js/npc-walkout-hide.test.mjs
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
const NPCManager = (await imp('systems/npc-manager.js')).default;
const Dispatcher = (await imp('systems/npc-events.js')).default;
const { NPCBehaviorManager } = await imp('systems/npc-behavior.js');

const hidden = (c) => c.m.isHiddenByMapping('torres');

function setup(globals = {}, saved = null) {
    window.gameState = { globalVariables: { final_choice: '', torres_called_in: false, ...globals } };
    window.eventDispatcher = new Dispatcher();
    const m = new NPCManager(window.eventDispatcher, null);
    m.npcs.set('torres', { id: 'torres', npcType: 'person', currentKnot: 'start', displayName: 'torres', roomId: 'vault', isVisible: true });
    if (saved) m.restoreNpcVisibility(saved);
    window.npcManager = m;
    const log = [];
    const bm = Object.create(NPCBehaviorManager.prototype);
    bm.behaviors = new Map();
    bm.walkNPCIn = (id, opts) => {
        log.push(['walkIn', opts]);
        m.recordNpcVisibility(id, true);
        window.eventDispatcher.emit(`npc_arrived:${id}`, { npcId: id, owner: 'walk', walk: 'in', how: 'walked' });
        return Promise.resolve('walked');
    };
    bm.walkNPCOut = (id, opts) => {
        log.push(['walkOut', opts]);
        m.recordNpcVisibility(id, false);   // the real walk records hidden at the trigger
        window.eventDispatcher.emit(`npc_left:${id}`, { npcId: id, to: opts?.to, how: 'walked' });
        return Promise.resolve('walked');
    };
    bm.setNPCVisible = (id, v) => { log.push(['setVisible', v]); m.recordNpcVisibility(id, v); };
    window.npcBehaviorManager = bm;
    window.npcHostileSystem = { isNPCKO: () => false, isNPCHostile: () => false };
    return { m, log };
}

const NOT_COMBAT = "globalVars.torres_called_in !== true && globalVars.final_choice !== 'combat_nonlethal' && globalVars.final_choice !== 'combat_lethal'";
const FATE = "globalVars.final_choice !== ''";
const mappings = [
    // the fate steps into the vault, then walks out; the hide follows the walk
    { eventPattern: 'global_variable_changed:final_choice', condition: `${FATE} && ${NOT_COMBAT}`, cooldown: 0, walkIn: { from: 'server_room' } },
    { eventPattern: 'npc_arrived:torres', condition: `${FATE} && ${NOT_COMBAT}`, cooldown: 0, walkOut: { to: 'server_room' } },
    { eventPattern: 'npc_left:torres', cooldown: 0, setVisible: false },
    // hide twin: any room entered after a fate, except the two combat values
    { eventPattern: 'room_entered', condition: `${FATE} && globalVars.final_choice !== 'combat_nonlethal' && globalVars.final_choice !== 'combat_lethal'`, cooldown: 0, setVisible: false }
];

test('turn route: steps in, walks out to server_room, npc_left hides him', () => {
    const c = setup();
    c.m._setupEventMappings('torres', mappings);
    window.gameState.globalVariables.final_choice = 'turn';
    window.eventDispatcher.emit('global_variable_changed:final_choice', { value: 'turn', name: 'final_choice' });
    assert.deepEqual(c.log.map((l) => l[0]), ['walkIn', 'walkOut', 'setVisible']);
    assert.deepEqual(c.log[1][1], { to: 'server_room' });
    assert.equal(c.log[2][1], false);
    assert.equal(hidden(c), true);
});

test('called in: the walk mappings stay quiet (torres_called_in)', () => {
    const c = setup({ torres_called_in: true });
    c.m._setupEventMappings('torres', mappings);
    window.gameState.globalVariables.final_choice = 'arrest';
    window.eventDispatcher.emit('global_variable_changed:final_choice', { value: 'arrest', name: 'final_choice' });
    assert.equal(c.log.length, 0);
});

test('fight route: no walk-out for either combat value', () => {
    for (const fate of ['combat_nonlethal', 'combat_lethal']) {
        const c = setup();
        c.m._setupEventMappings('torres', mappings);
        window.gameState.globalVariables.final_choice = fate;
        window.eventDispatcher.emit('global_variable_changed:final_choice', { value: fate, name: 'final_choice' });
        window.eventDispatcher.emit('room_entered', { roomId: 'server_room' });
        assert.equal(c.log.length, 0, fate);
        assert.equal(hidden(c), false, `${fate}: left as he is`);
    }
});

test('arrest: he stays until the next room change, then the hide twin hides him', () => {
    const c = setup();
    // arrest has no walk mappings of its own: only the hide twin
    c.m._setupEventMappings('torres', [mappings[3]]);
    window.gameState.globalVariables.final_choice = 'arrest';
    window.eventDispatcher.emit('global_variable_changed:final_choice', { value: 'arrest', name: 'final_choice' });
    assert.equal(hidden(c), false, 'visible, seated, until the next room change');
    window.eventDispatcher.emit('room_entered', { roomId: 'server_room' });
    assert.equal(hidden(c), true);
});

test('before any fate, a room change does not hide him', () => {
    const c = setup();
    c.m._setupEventMappings('torres', [mappings[3]]);
    window.eventDispatcher.emit('room_entered', { roomId: 'server_room' });
    assert.equal(hidden(c), false);
});

test('reload after the fate: saved visibility is restored, the hide twin hides him on the next room entry', () => {
    const first = setup();
    first.m._setupEventMappings('torres', [mappings[3]]);
    window.gameState.globalVariables.final_choice = 'arrest';
    // saved while still visible (arrest keeps him on screen), then the page reloads
    const saved = JSON.parse(JSON.stringify(first.m.exportNpcVisibility()));
    const c = setup({ final_choice: 'arrest' }, saved);
    c.m._setupEventMappings('torres', [mappings[3]]);
    assert.equal(hidden(c), false);
    window.eventDispatcher.emit('room_entered', { roomId: 'data_center' });
    assert.equal(hidden(c), true);
});

test('reload after the walk-out: the hidden record survives and the NPC registers hidden', () => {
    const first = setup();
    first.m._setupEventMappings('torres', mappings);
    window.gameState.globalVariables.final_choice = 'turn';
    window.eventDispatcher.emit('global_variable_changed:final_choice', { value: 'turn', name: 'final_choice' });
    const saved = JSON.parse(JSON.stringify(first.m.exportNpcVisibility()));
    assert.deepEqual(saved, { torres: false });
    const c = setup({ final_choice: 'turn' }, saved);
    assert.equal(c.m.npcs.get('torres').isVisible, false);
    assert.equal(hidden(c), true);
});
