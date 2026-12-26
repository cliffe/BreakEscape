// npc-hostile.js reassertKOGlobals: a tide creature's KO global lost before the sync is set again, once. It acts on
// no other NPC. Run with: node test/js/tide-deep-ko.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { engineModuleUrl } from './helpers/engine-module-url.mjs';

['log', 'warn', 'info'].forEach((k) => { console[k] = () => {}; });
globalThis.window = globalThis;
const handlers = {};
const emitted = [];
window.eventDispatcher = {
    emit: (ev, d) => { emitted.push(ev); (handlers[ev] || []).forEach((f) => f(d)); },
    on: (ev, f) => { (handlers[ev] = handlers[ev] || []).push(f); }
};
window.gameState = { globalVariables: {} };
const phaserMath = { Distance: { Between: () => 0 }, Angle: { Between: () => 0 } };
const anyConst = () => new Proxy(function () {}, { get: () => anyConst() });
globalThis.Phaser = new Proxy({ Math: phaserMath }, { get: (t, k) => (k in t ? t[k] : anyConst()) });

const mod = await import(engineModuleUrl('systems/npc-hostile.js', { stubs: { 'systems/npc-sprites.js': 'export const getNPCDirection = () => "down";' } }));
const { reassertKOGlobals } = mod;

const deep = { id: 'dd_deep', tideCreature: true, globalVarOnKO: 'deep_down' };
const clerk = { id: 'clerk', globalVarOnKO: 'clerk_down' };
const calm = { id: 'calm', tideCreature: true, globalVarOnKO: 'calm_down' };
const run = (globals, ko) => {
    const events = [];
    const set = reassertKOGlobals({ globals, npcs: [deep, clerk, calm], isKO: (id) => ko.includes(id), emit: (n, d) => events.push([n, d.value]) });
    return { set, events };
};

test('a downed creature gets its lost KO global back once; a downed ordinary NPC and a standing creature do not', () => {
    const globals = { deep_down: false, clerk_down: false, calm_down: false };
    const first = run(globals, ['dd_deep', 'clerk']);
    assert.deepEqual(first.set, ['deep_down']);
    assert.deepEqual(first.events, [['global_variable_changed:deep_down', true]]);
    assert.deepEqual(globals, { deep_down: true, clerk_down: false, calm_down: false });
    const again = run(globals, ['dd_deep', 'clerk']);
    assert.deepEqual([again.set, again.events], [[], []]);
});

test('wired: game_loaded and room_entered repair a creature the hostile system has knocked out, and nobody else', () => {
    const sys = mod.initNPCHostileSystem();
    window.npcManager = { npcs: new Map([deep, clerk, calm].map((n) => [n.id, n])), getNPC: (id) => window.npcManager.npcs.get(id) };
    const played = {};
    let current;
    window.soundManager = { play: (n) => (played[current] ||= []).push(n) };
    for (const id of ['dd_deep', 'clerk']) {
        current = id;
        sys.setNPCHostile(id, true);
        sys.damageNPC(id, 100000);
        assert.equal(sys.isNPCKO(id), true, `${id} is down`);
    }
    const ko = (id) => played[id].filter((n) => n === 'wilhelm_scream' || n === 'body_fall');
    assert.deepEqual(ko('dd_deep'), ['body_fall'], 'a creature falls without a human scream');
    assert.deepEqual(ko('clerk'), ['wilhelm_scream', 'body_fall']);
    for (const event of ['game_loaded', 'room_entered']) {
        Object.assign(window.gameState.globalVariables, { deep_down: false, clerk_down: false, calm_down: false });
        emitted.length = 0;
        window.eventDispatcher.emit(event, {});
        assert.deepEqual(window.gameState.globalVariables, { deep_down: true, clerk_down: false, calm_down: false }, event);
        assert.equal(emitted.filter((e) => e === 'global_variable_changed:deep_down').length, 1, event);
    }
});
