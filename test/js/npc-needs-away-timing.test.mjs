// awayTiming (systems/npc-needs.js): an NPC's opt-in catch window. minSeconds stretches a real
// leave, warnLeadSeconds emits npc_return_warning:<id> once per leave before the NPC turns for home.
// An NPC with no awayTiming must behave exactly as before. Stub world, manual clock, instant travel.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NPCNeedsSystem, NEEDS_TICK_MS, normaliseAwayTiming } from '../../public/break_escape/js/systems/npc-needs.js';
import { makeWorld } from './fixtures/needs-stub-world.mjs';

function office(awayTiming) {
    const rec = {
        id: 'clerk', needsHome: 'clerk_pc',
        needs: { caffeine: { decayPerMin: 8, urgentAt: 30, initial: 50, jitterPct: 0 } }
    };
    if (awayTiming !== undefined) rec.awayTiming = awayTiming;
    return {
        npcs: { clerk: { pos: { x: 100, y: 100 }, rec } },
        objects: [
            { id: 'clerk_pc', x: 100, y: 68, affordance: { accepts: ['found_item'], useSeconds: 10 } },
            { id: 'coffee_machine', x: 300, y: 300, affordance: { satisfies: 'caffeine', restores: 70, useSeconds: 14 } }
        ]
    };
}

// Step tick by tick; return the needs-clock time of the first emit of each name seen.
function timeline(awayTiming, minutes = 6) {
    const w = makeWorld(office(awayTiming));
    const sys = new NPCNeedsSystem(w.world, { seed: 1, manualClock: true });
    w.attach(sys);
    sys.registerAll();
    const first = {}, all = [];
    let seen = 0;
    for (let t = 0; t < minutes * 60000; t += NEEDS_TICK_MS) {
        sys.step(NEEDS_TICK_MS);
        for (; seen < w.calls.emits.length; seen++) {
            const e = w.calls.emits[seen];
            all.push({ name: e.name, at: sys.clockMs, data: e.data });
            if (!(e.name in first)) first[e.name] = sys.clockMs;
        }
    }
    return { first, all, sys, w };
}

test('normaliseAwayTiming: absent, empty or bad values give null; numbers are bounded', () => {
    assert.equal(normaliseAwayTiming(undefined), null);
    assert.equal(normaliseAwayTiming({}), null);
    assert.equal(normaliseAwayTiming({ minSeconds: 0, warnLeadSeconds: -3 }), null);
    assert.equal(normaliseAwayTiming('20'), null);
    assert.deepEqual(normaliseAwayTiming({ minSeconds: 20, warnLeadSeconds: 5 }), { minMs: 20000, warnLeadMs: 5000 });
    assert.deepEqual(normaliseAwayTiming({ minSeconds: 9999, warnLeadSeconds: 9999 }), { minMs: 120000, warnLeadMs: 60000 });
    assert.deepEqual(normaliseAwayTiming({ warnLeadSeconds: 5 }), { minMs: 0, warnLeadMs: 5000 });
});

test('default: no awayTiming means no warning and the plain dwell (14 s)', () => {
    const { first, all } = timeline(undefined);
    assert.ok(first['npc_left_post:clerk'] !== undefined, 'the clerk leaves');
    assert.equal(all.filter(e => e.name.startsWith('npc_return_warning')).length, 0);
    const away = first['npc_returned_post:clerk'] - first['npc_left_post:clerk'];
    assert.ok(away >= 14000 && away <= 14000 + 3 * NEEDS_TICK_MS, `away ${away} ms`);
});

test('an empty or invalid awayTiming behaves exactly like none (same log)', () => {
    const base = JSON.stringify(timeline(undefined).sys.getLog());
    assert.equal(JSON.stringify(timeline({}).sys.getLog()), base);
    assert.equal(JSON.stringify(timeline({ minSeconds: 'x' }).sys.getLog()), base);
});

test('minSeconds 20 stretches a 14 s dwell so the leave lasts about 20 s before the turn home', () => {
    const { first } = timeline({ minSeconds: 20 });
    const away = first['npc_returned_post:clerk'] - first['npc_left_post:clerk'];
    assert.ok(away >= 20000 && away <= 20000 + 3 * NEEDS_TICK_MS, `away ${away} ms`);
});

test('minSeconds never shortens a dwell that is already longer', () => {
    const { first } = timeline({ minSeconds: 5 });
    const away = first['npc_returned_post:clerk'] - first['npc_left_post:clerk'];
    assert.ok(away >= 14000, `away ${away} ms`);
});

test('warnLeadSeconds 5: one npc_return_warning about 5 s before the NPC turns home, once per leave', () => {
    const { first, all } = timeline({ minSeconds: 20, warnLeadSeconds: 5 }, 12);
    const warns = all.filter(e => e.name === 'npc_return_warning:clerk');
    const lefts = all.filter(e => e.name === 'npc_left_post:clerk');
    const backs = all.filter(e => e.name === 'npc_returned_post:clerk');
    assert.ok(lefts.length >= 2, `leaves: ${lefts.length}`);
    assert.equal(warns.length, lefts.length, 'one warning per leave');
    const lead = backs[0].at - warns[0].at;
    assert.ok(lead >= 5000 - NEEDS_TICK_MS && lead <= 5000 + NEEDS_TICK_MS, `warning ${lead} ms before the return`);
    assert.ok(warns[0].at > first['npc_left_post:clerk'] && warns[0].at < backs[0].at);
    assert.equal(warns[0].data.npcId, 'clerk');
    assert.ok(warns[0].data.leadMs <= 5000 && warns[0].data.leadMs >= 5000 - NEEDS_TICK_MS);
    assert.ok(warns[0].data.awayMs >= 14000, `awayMs ${warns[0].data.awayMs}`);
});

test('the leave lasts about 20 s and the warning comes 5 s before it ends (the eh_lodge values)', () => {
    const { first } = timeline({ minSeconds: 20, warnLeadSeconds: 5 });
    const left = first['npc_left_post:clerk'];
    const warn = first['npc_return_warning:clerk'] - left;
    const back = first['npc_returned_post:clerk'] - left;
    assert.ok(back >= 20000 && back <= 20000 + 3 * NEEDS_TICK_MS, `away ${back}`);
    assert.ok(back - warn >= 4000 && back - warn <= 6000, `warning ${back - warn} ms before the return`);
});

test('warning only: a 14 s dwell warns at 9 s and the timing is otherwise unchanged', () => {
    const plain = timeline(undefined).first;
    const { first } = timeline({ warnLeadSeconds: 5 });
    assert.equal(first['npc_returned_post:clerk'] - first['npc_left_post:clerk'],
        plain['npc_returned_post:clerk'] - plain['npc_left_post:clerk']);
    const w = first['npc_return_warning:clerk'] - first['npc_left_post:clerk'];
    assert.ok(w > 0 && w < 14000, `warned ${w} ms after leaving`);
});
