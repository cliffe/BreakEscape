// m08 PX lift, live run 2:
//   a KO in the middle of a walk leaves the body where it fell (it used to stall, fade away and
//   report npc_left), and a walk-out with endInView ends on its tile on camera, how 'handover'.
// Real installNpcWalk on the stub world. Run with: node test/js/npc-walk-ko-handover.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { world, flush } from './helpers/npc-walk-world.mjs';
import { WALK_STALL_MS, WALK_DEFAULT_TIMEOUT_MS } from '../../public/break_escape/js/systems/npc-walk.js';

['log', 'info', 'warn', 'debug'].forEach((k) => { console[k] = () => {}; });
const named = (w, n) => w.emits.filter(e => e.name === n);
const tick = (w) => w.manager._walkTick(0, {});
const ko = (w) => w.setHostile({ isNPCHostile: () => true, isNPCKO: () => true });

test('KO mid walk-out: the body stays, no npc_left, and it is recorded visible for a reload', async () => {
    const w = world();
    const b = w.addNpc('derek', { visible: true });
    const p = w.manager.walkNPCOut('derek', { to: 'dock' });
    await flush();
    assert.equal(w.visibility.get('derek'), false, 'recorded hidden at the trigger');
    b.sprite.body.reset(220, 144);
    const cancels = b.cancels;
    ko(w); tick(w);
    assert.equal(await p, 'ko');
    for (let i = 0; i < 4; i++) { w.advance(WALK_STALL_MS + 100); tick(w); await flush(); }
    w.advance(WALK_DEFAULT_TIMEOUT_MS); tick(w); await flush();
    assert.equal(b.sprite.visible, true);
    assert.equal(b.sprite.alpha, 1);
    assert.deepEqual(b.sprite.body.center, { x: 220, y: 160 }, 'where it fell');
    assert.equal(w.visibility.get('derek'), true);
    assert.equal(named(w, 'npc_left:derek').length, 0);
    assert.equal(b.cancels, cancels, 'no cancelMove: its idle animation would replace the fall');
});

test('KO during the exit fade: the fade is stopped and the body is solid again', async () => {
    const w = world();
    w.holdFades = true;
    const b = w.addNpc('derek', { visible: true });
    w.setHostile({ isNPCHostile: () => true, isNPCKO: () => false });
    const p = w.manager.walkNPCOut('derek', { to: 'dock' });   // a hostile fades in place
    ko(w); tick(w);
    assert.equal(await p, 'ko');
    w.releaseFades(); await flush();
    assert.equal(b.sprite.visible, true);
    assert.equal(b.sprite.alpha, 1);
    assert.equal(named(w, 'npc_left:derek').length, 0);
});

test('KO mid walk-in: no arrival, not placed at the target', async () => {
    const w = world();
    const b = w.addNpc('derek');
    const p = w.manager.walkNPCIn('derek', { from: 'dock' });
    await flush();
    const at = { ...b.sprite.body.center };
    ko(w); tick(w);
    assert.equal(await p, 'ko');
    w.advance(WALK_DEFAULT_TIMEOUT_MS + 1000); tick(w); await flush();
    assert.deepEqual(b.sprite.body.center, at);
    assert.equal(named(w, 'npc_arrived:derek').length, 0);
});

test('a hide asked for by a mapping still wins over the KO', async () => {
    const w = world();
    w.holdFades = true;
    const b = w.addNpc('derek', { visible: true });
    const p = w.manager.walkNPCOut('derek', { to: 'dock' });
    await flush();
    assert.equal(w.manager.cancelWalk('derek'), 'fading');
    ko(w); tick(w);
    w.releaseFades();
    assert.equal(await p, 'faded');
    assert.equal(b.sprite.visible, false);
});

test('a walk-out authored on an NPC already knocked out still clears the body', async () => {
    const w = world();
    const b = w.addNpc('derek', { visible: true });
    ko(w);
    const p = w.manager.walkNPCOut('derek', { to: 'dock' });
    await flush(); tick(w);
    const mv = b.moves.at(-1);
    b.arrive({ x: mv.x, y: mv.y });
    assert.equal(await p, 'walked');
    assert.equal(b.sprite.visible, false);
});

const DESK = { room: 'dock', x: 3, y: 5 };   // world (416, 160)
const WIDE = { x: 0, y: 0, width: 640, height: 320 };
async function toDesk(endInView, holds) {
    const w = world({ view: WIDE });
    w.npcManager.callConditionHolds = holds;
    const b = w.addNpc('derek', { visible: true });
    const p = w.manager.walkNPCOut('derek', { to: DESK, ...(endInView ? { endInView } : {}) });
    await flush();
    b.arrive({ x: 416, y: 160 });
    await flush();
    return { w, b, p };
}

test("endInView: hidden on its tile on camera, npc_left how 'handover'", async () => {
    const { w, b, p } = await toDesk(true, () => true);
    assert.equal(await p, 'handover');
    assert.equal(b.sprite.visible, false);
    assert.deepEqual(w.fades, [], 'no fade: the other record stands there in the same frame');
    assert.equal(named(w, 'npc_left:derek')[0].data.how, 'handover');
});

test('endInView whose condition no longer holds, or none at all: never a handover', async () => {
    for (const args of [['globalVars.x === true', () => false], [null, () => true]]) {
        const { w, p } = await toDesk(...args);
        assert.notEqual(await p, 'handover');
        assert.equal(named(w, 'npc_left:derek').length, 1);
    }
});
