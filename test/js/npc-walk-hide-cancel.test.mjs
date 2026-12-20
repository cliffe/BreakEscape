// m01 R6: a setVisible(false) mapping during a walk, and walkNPCOut's instant branch.
//   B: a hide during a walk-in ends it 'cancelled' with no npc_arrived, even after the stall and
//      timeout clocks run out (it used to come back at its target and say its held line).
//   C: a walk-out never blinks out in place on camera: a hide fades it where it stands and npc_left
//      still fires; a dormant walker on camera fades instead of hiding at once.
// Real installNpcWalk on the stub world (helpers/npc-walk-world.mjs), plus a real NPCManager for the
// mapping path. Run with: node test/js/npc-walk-hide-cancel.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

import { world, flush } from './helpers/npc-walk-world.mjs';
import { WALK_STALL_MS, WALK_DEFAULT_TIMEOUT_MS } from '../../public/break_escape/js/systems/npc-walk.js';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
['log', 'info', 'warn', 'debug'].forEach((k) => { console[k] = () => {}; });
const imp = (rel) => import(pathToFileURL(join(js, rel)));
const NPCManager = (await imp('systems/npc-manager.js')).default;
const Dispatcher = (await imp('systems/npc-events.js')).default;

const named = (w, n) => w.emits.filter(e => e.name === n);
const tick = (w) => w.manager._walkTick(0, {});
const FAR_VIEW = { x: 2000, y: 2000, width: 300, height: 320 };

// ── B: walk-in ───────────────────────────────────────────────────────────────

test('cancelWalk on a walk-in: cancelled, no npc_arrived, walk gone', async () => {
    const w = world();
    const b = w.addNpc('derek');
    const p = w.manager.walkNPCIn('derek', { from: 'dock' });
    await flush();
    assert.equal(b.moves.length, 1, 'walking in');
    assert.equal(w.manager.cancelWalk('derek'), 'cancelled');
    assert.equal(await p, 'cancelled');
    assert.equal(w.manager.walks.has('derek'), false);
    assert.ok(b.cancels >= 1, 'the move was cancelled');
    w.advance(WALK_DEFAULT_TIMEOUT_MS + 1000); tick(w); await flush();
    assert.equal(named(w, 'npc_arrived:derek').length, 0);
});

test('cancelWalk with no walk returns null and changes nothing', () => {
    const w = world();
    w.addNpc('derek', { visible: true });
    assert.equal(w.manager.cancelWalk('derek'), null);
    assert.equal(w.emits.length, 0);
});

test('guard: a walk-in hidden by setNPCVisible alone (no cancelWalk) stalls out cancelled, never arrives', async () => {
    const w = world();
    const b = w.addNpc('derek');
    const p = w.manager.walkNPCIn('derek', { from: 'dock' });
    await flush();
    w.manager.setNPCVisible('derek', false);           // the old mapping path: body off, walk left running
    for (let i = 0; i < 4 && w.manager.walks.has('derek'); i++) {
        tick(w); w.advance(WALK_STALL_MS + 100); tick(w); await flush(); await flush();
    }
    assert.equal(await p, 'cancelled');
    assert.equal(named(w, 'npc_arrived:derek').length, 0);
    assert.equal(b.sprite.visible, false, 'never shown again');
});

test('guard: a hidden walk-in that reaches its timeout is cancelled, not placed at the target', async () => {
    const w = world();
    const b = w.addNpc('derek');
    const p = w.manager.walkNPCIn('derek', { from: 'dock' });
    await flush();
    const before = { ...b.sprite.body.center };
    w.manager.setNPCVisible('derek', false);
    w.advance(WALK_DEFAULT_TIMEOUT_MS + 100); tick(w); await flush();
    assert.equal(await p, 'cancelled');
    assert.deepEqual(b.sprite.body.center, before, 'not moved to the target');
    assert.equal(named(w, 'npc_arrived:derek').length, 0);
    assert.equal(b.sprite.visible, false);
});

test('guard is walk-in only: a walk-out (recorded hidden at its trigger) still stalls into a re-plan and leaves', async () => {
    const w = world();
    const b = w.addNpc('derek', { visible: true });
    const p = w.manager.walkNPCOut('derek', { to: 'dock' });
    await flush();
    assert.equal(w.npcManager.isHiddenByMapping('derek'), true, 'a walk-out is recorded hidden at once');
    const mv = b.moves.at(-1);
    b.arrive({ x: mv.x, y: mv.y });
    assert.equal(await p, 'walked');
    assert.equal(named(w, 'npc_left:derek').length, 1);
});

// ── B through the real mapping handler ───────────────────────────────────────

function withManager(w) {
    window.gameState = { globalVariables: { walk_seen: true, walk_done: false } };
    window.eventDispatcher = new Dispatcher();
    const m = new NPCManager(window.eventDispatcher, null);
    m.npcs.set('derek', { id: 'derek', npcType: 'person', currentKnot: 'start', displayName: 'derek', roomId: 'hall', isVisible: false });
    window.npcManager = m;
    // The walk module reads and writes visibility through this manager, as in the game
    w.npcManager.recordNpcVisibility = (id, v, o) => m.recordNpcVisibility(id, v, o);
    w.npcManager.isHiddenByMapping = (id) => m.isHiddenByMapping(id);
    window.npcBehaviorManager = w.manager;
    window.npcHostileSystem = { isNPCKO: () => false, isNPCHostile: () => false };
    return m;
}

test('B: a door_opened hide row mid walk-in ends the walk; the stall and timeout never bring him back', async () => {
    const w = world();
    const b = w.addNpc('derek');
    const m = withManager(w);
    m._setupEventMappings('derek', [
        { eventPattern: 'door_opened', condition: "data.connectedRoom === 'break' && globalVars.walk_done !== true", onceOnly: true, setGlobal: { walk_done: true }, setVisible: false }
    ]);
    const p = w.manager.walkNPCIn('derek', { from: 'dock' });
    await flush();
    window.eventDispatcher.emit('door_opened', { connectedRoom: 'break' });
    assert.equal(await p, 'cancelled');
    assert.equal(m.isHiddenByMapping('derek'), true);
    assert.equal(b.sprite.visible, false);
    for (let i = 0; i < 3; i++) { w.advance(WALK_DEFAULT_TIMEOUT_MS); tick(w); await flush(); }
    assert.equal(named(w, 'npc_arrived:derek').length, 0, 'no arrival anywhere');
    assert.equal(b.sprite.visible, false);
});

test('C: a hide row mid walk-out on camera fades him where he stands; npc_left fires once', async () => {
    const w = world();
    const b = w.addNpc('derek', { visible: true });
    const m = withManager(w);
    m._setupEventMappings('derek', [
        { eventPattern: 'room_entered:hall', cooldown: 0, setVisible: false }
    ]);
    const p = w.manager.walkNPCOut('derek', { to: 'dock' });
    await flush();
    const at = { ...b.sprite.body.center };
    window.eventDispatcher.emit('room_entered:hall', { roomId: 'hall' });
    assert.equal(await p, 'faded');
    assert.deepEqual(w.fades, [0], 'faded out, not blinked');
    assert.equal(b.sprite.visible, false);
    const left = named(w, 'npc_left:derek');
    assert.equal(left.length, 1);
    assert.equal(left[0].data.how, 'faded');
    assert.ok(at.x === 160, 'he was still in the hall when the hide came');
});

test('C: a hide row mid walk-out off camera hides him at once with npc_left (no fade)', async () => {
    const w = world();
    const b = w.addNpc('derek', { visible: true });
    const m = withManager(w);
    m._setupEventMappings('derek', [{ eventPattern: 'room_entered:hall', cooldown: 0, setVisible: false }]);
    const p = w.manager.walkNPCOut('derek', { to: 'dock' });
    await flush();
    w.view = FAR_VIEW;
    window.eventDispatcher.emit('room_entered:hall', { roomId: 'hall' });
    await p;
    assert.deepEqual(w.fades, []);
    assert.equal(b.sprite.visible, false);
    assert.equal(named(w, 'npc_left:derek').length, 1);
    assert.equal(w.manager.walks.has('derek'), false);
});

// ── C: walkNPCOut instant branch ─────────────────────────────────────────────

test('C: a dormant walker on camera fades where it stands: no door, no move, npc_left faded', async () => {
    const w = world({ closed: true });
    const b = w.addNpc('derek', { visible: true });
    w.dormant.add('derek');
    const how = await w.manager.walkNPCOut('derek', { to: 'dock' });
    assert.equal(how, 'faded');
    assert.deepEqual(w.fades, [0]);
    assert.equal(b.moves.length, 0);
    assert.deepEqual(w.opened, []);
    assert.equal(b.sprite.visible, false);
    assert.deepEqual(named(w, 'npc_left:derek')[0].data, { npcId: 'derek', to: 'dock', how: 'faded' });
});

test('C: the instant branch logs its reason', async () => {
    const w = world();
    w.addNpc('derek', { visible: true });
    w.dormant.add('derek');
    w.view = FAR_VIEW;
    const lines = [];
    const old = console.log;
    console.log = (...a) => lines.push(a.join(' '));
    try { assert.equal(await w.manager.walkNPCOut('derek', { to: 'dock' }), 'instant'); }
    finally { console.log = old; }
    assert.ok(lines.some(l => /hidden at once \(dormant room\)/.test(l)), lines.join('\n'));
});
