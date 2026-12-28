// Shared PCs (NPC_NEEDS_SYSTEM 5.14): affordance.shared and affordance.busyBlocksFitting.
// Run with: bin/test-js test/js/npc-needs-shared-pc.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { NPCNeedsSystem, DEFAULT_BUSY_FITTING_HINT } from '../../public/break_escape/js/systems/npc-needs.js';
import { makeWorld } from './fixtures/needs-stub-world.mjs';

const T = 32;
const NEED = { social_media: { decayPerMin: 1, urgentAt: 50, initial: 90 } };
const pcObj = (aff = {}, extra = {}) => ({ id: 'shared_pc', desk: true, x: 300, y: 100,
    affordance: { satisfies: ['social_media'], restores: 70, useSeconds: 10, ...aff }, ...extra });
const keyboard = (busy) => ({ id: 'keys', x: 320, y: 100, affordance: { busyBlocksFitting: busy } });

function office(objects, ids = ['ann', 'bob']) {
    const cfg = { npcs: {}, objects };
    ids.forEach((id, i) => {
        const pos = { x: 100 + i * 20, y: 500 };
        cfg.npcs[id] = { pos, rec: { id, needsHome: { room: 'office', x: pos.x / T, y: pos.y / T }, needs: structuredClone(NEED), phone: false } };
    });
    const w = makeWorld({ ...cfg, arrive: false });
    const sys = new NPCNeedsSystem(w.world, { seed: 5, manualClock: true });
    w.attach(sys);
    sys.registerAll();
    const want = id => sys.control(id, { set: { social_media: 10 } });
    const ticks = n => { for (let i = 0; i < n; i++) sys.tick(); };
    const arrive = id => { const d = sys.states.get(id).job.dest; w.pos[id].x = d.x; w.pos[id].y = d.y; sys.onArrived(id, 'needs'); ticks(1); };
    const target = id => sys.states.get(id).job?.targetId ?? null;
    const phase = id => sys.states.get(id).job?.phase ?? null;
    return { w, sys, want, ticks, arrive, target, phase };
}

test('without shared, another\'s desk is no source for a judged need', () => {
    const o = office([pcObj()]);
    o.want('ann');
    o.ticks(1);
    assert.equal(o.target('ann'), null);
});

test('shared: anyone may use it, one at a time', () => {
    const o = office([pcObj({ shared: true })]);
    o.want('ann');
    o.ticks(1);
    assert.equal(o.target('ann'), 'shared_pc');
    o.want('bob');
    o.ticks(1);
    assert.equal(o.target('bob'), null, 'taken');
    o.arrive('ann');
    o.ticks(60);
    assert.equal(o.target('bob'), 'shared_pc', 'his turn once it is free');
});

test('shared: a PC whose policy blocks social media is still no source for it', () => {
    const o = office([pcObj({ shared: true }, { socialBlocked: true })]);
    o.want('ann');
    o.ticks(1);
    assert.equal(o.target('ann'), null);
});

test('busyBlocksFitting: refused only in the use phase, with the default or the given hint', () => {
    for (const [cfg, hint] of [[true, DEFAULT_BUSY_FITTING_HINT], [{ hint: 'Not yet.' }, 'Not yet.']]) {
        const o = office([pcObj({ shared: true, busyBlocksFitting: cfg })], ['ann']);
        assert.equal(o.sys.refuseFitting('shared_pc'), null, 'nobody there');
        o.want('ann');
        o.ticks(1);
        assert.equal(o.sys.refuseFitting('shared_pc'), null, 'still walking');
        o.arrive('ann');
        assert.equal(o.sys.refuseFitting('shared_pc'), hint);
        o.ticks(60);
        assert.equal(o.sys.refuseFitting('shared_pc'), null, 'gone');
    }
});

test('without the field nothing is refused', () => {
    const o = office([pcObj({ shared: true })], ['ann']);
    o.want('ann');
    o.ticks(1);
    o.arrive('ann');
    assert.equal(o.sys.refuseFitting('shared_pc'), null);
});

test('of: the fitting place beside the PC watches the PC', () => {
    const o = office([pcObj({ shared: true }), keyboard({ of: 'shared_pc' })], ['ann']);
    o.want('ann');
    o.ticks(1);
    o.arrive('ann');
    assert.equal(o.sys.refuseFitting('keys'), DEFAULT_BUSY_FITTING_HINT);
});

test('a use lasting over 60 s after a refused try is not followed at once by another', () => {
    for (const [useSeconds, held] of [[120, true], [30, false]]) {
        const o = office([pcObj({ shared: true, busyBlocksFitting: true, useSeconds, restores: 1 })], ['ann']);
        o.want('ann');
        o.ticks(1);
        o.arrive('ann');
        assert.ok(o.sys.refuseFitting('shared_pc'));
        o.ticks(useSeconds * 4 + 2);
        o.want('ann');
        o.ticks(1);
        assert.equal(o.target('ann'), held ? null : 'shared_pc', `useSeconds ${useSeconds}`);
        if (held) {
            o.ticks(61 * 4);
            assert.equal(o.target('ann'), 'shared_pc', 'back after the cooldown');
        }
    }
});
