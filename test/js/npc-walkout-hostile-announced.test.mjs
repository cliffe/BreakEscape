// m08 PX lift, live run 4a: an NPC punched while walking out fought, but the turn was never announced.
// The walk-out records him hidden at its start, so setNPCHostile held npc_hostile_state_changed back
// for a reveal that never came. Real npc-hostile.js and real npc-walk.js together.
// Run with: node test/js/npc-walkout-hostile-announced.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { world, flush } from './helpers/npc-walk-world.mjs';

['log', 'info', 'warn', 'debug'].forEach((k) => { console[k] = () => {}; });
const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const fileUrl = (rel) => dataUrl(readFileSync(join(js, rel), 'utf8'));
globalThis.window = globalThis.window || {};
const src = readFileSync(join(js, 'systems/npc-hostile.js'), 'utf8')
    .split("'../config/combat-config.js'").join(`'${fileUrl('config/combat-config.js')}'`)
    .split("'../events/combat-events.js'").join(`'${fileUrl('events/combat-events.js')}'`)
    .split("'../utils/global-condition.js'").join(`'${fileUrl('utils/global-condition.js')}'`)
    .split("'./hostile-config.js'").join(`'${fileUrl('systems/hostile-config.js')}'`)
    .split("'./glancing-hits.js'").join(`'${fileUrl('systems/glancing-hits.js')}'`)
    .split("'./hostile-phases.js'").join(`'${fileUrl('systems/hostile-phases.js')}'`)
    .split("'./npc-sprites.js'").join(`'${dataUrl('export const getNPCDirection = () => "down";')}'`)
    .split("'./interaction-walls.js'").join(`'${fileUrl('systems/interaction-walls.js')}'`);
const { initNPCHostileSystem } = await import(dataUrl(src));

// npc-hostile.js keeps its states per module, so each test uses its own NPC id
function setup(onEvent = () => {}) {
    const w = world();
    const heard = [];
    w.manager.getBehavior = (id) => w.manager.behaviors.get(id);
    Object.assign(window, {
        npcManager: w.npcManager, npcBehaviorManager: w.manager,
        eventDispatcher: { emit: (name, data) => { if (/^npc_hostile/.test(name)) { heard.push(name); onEvent(name, data, w); } }, on() {} },
        gameState: { globalVariables: {} }
    });
    const sys = initNPCHostileSystem();
    window.npcHostileSystem = sys;
    w.setHostile(sys);
    return { w, sys, heard };
}

test('punched mid walk-out: the turn is announced at once, once, and he is recorded shown', async () => {
    const { w, sys, heard } = setup();
    const b = w.addNpc('derek', { visible: true });
    const p = w.manager.walkNPCOut('derek', { to: 'dock' });
    await flush();
    assert.equal(w.visibility.get('derek'), false, 'recorded hidden at the trigger');
    sys.setNPCHostile('derek', true);
    assert.deepEqual(heard, ['npc_hostile_state_changed']);
    assert.equal(w.visibility.get('derek'), true);
    assert.ok(!b._startHostileOnReveal, 'nothing left waiting for a reveal');
    assert.equal(await p, 'hostile');
    w.manager._walkTick(0, {}); await flush();
    assert.equal(b.sprite.visible, true);
    assert.equal(w.emits.filter(e => e.name === 'npc_left:derek').length, 0);
    assert.equal(heard.length, 1);
});

test('a mapping on the punch that walks him out again (m05 Torres) still takes him away', async () => {
    const { w, sys, heard } = setup((name, data, w2) => {
        if (name === 'npc_hostile_state_changed') w2.manager.walkNPCOut('torres', { to: 'dock' });
    });
    const b = w.addNpc('torres', { visible: true });
    w.manager.walkNPCOut('torres', { to: 'dock' });
    await flush();
    sys.setNPCHostile('torres', true);
    await flush();
    assert.deepEqual(heard, ['npc_hostile_state_changed']);
    assert.equal(b.sprite.visible, false);
    assert.equal(w.visibility.get('torres'), false);
    assert.equal(w.emits.filter(e => e.name === 'npc_left:torres').length, 1);
});

test('an NPC really hidden still turns hostile quietly', () => {
    const { w, sys, heard } = setup();
    const b = w.addNpc('hidden_one', { visible: false });
    w.visibility.set('hidden_one', false);
    sys.setNPCHostile('hidden_one', true);
    assert.deepEqual(heard, ['npc_hostile_while_hidden']);
    assert.equal(b._startHostileOnReveal, true);
});

test('hidden by a mapping while walking out: the hide stands, and the turn stays quiet', async () => {
    const { w, sys, heard } = setup();
    w.holdFades = true;
    w.addNpc('leaver', { visible: true });
    w.manager.walkNPCOut('leaver', { to: 'dock' });
    await flush();
    w.manager.cancelWalk('leaver');
    sys.setNPCHostile('leaver', true);
    assert.deepEqual(heard, ['npc_hostile_while_hidden']);
    assert.equal(w.visibility.get('leaver'), false);
});
