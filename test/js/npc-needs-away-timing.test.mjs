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

// ── round 3: chained errands, hearing, cut-short dwells, scope, expectedAwayMs ──

function twoNeedOffice(awayTiming) {
    const o = office(awayTiming);
    o.npcs.clerk.rec.needs.water = { decayPerMin: 5, urgentAt: 30, initial: 32, jitterPct: 0 };
    o.objects.push({ id: 'cooler', x: 320, y: 120, affordance: { satisfies: 'water', restores: 70, useSeconds: 10 } });
    return o;
}

function drive(world, awayTiming, { minutes = 6, hook } = {}) {
    const w = makeWorld(world);
    const sys = new NPCNeedsSystem(w.world, { seed: 1, manualClock: true });
    w.attach(sys);
    sys.registerAll();
    hook?.(w, sys);
    const all = [];
    let seen = 0;
    for (let t = 0; t < minutes * 60000; t += NEEDS_TICK_MS) {
        sys.step(NEEDS_TICK_MS);
        for (; seen < w.calls.emits.length; seen++) all.push({ name: w.calls.emits[seen].name, at: sys.clockMs, data: w.calls.emits[seen].data });
    }
    return { w, sys, all };
}

test('M1: a chained second errand (no stop at the post between) gets its own warning', () => {
    // The stub world walks home in one tick, so make the chain by hand: first errand warned, then he
    // is "returning" (away, not at the post) when a second need turns urgent and selection starts it.
    const w = makeWorld(twoNeedOffice({ minSeconds: 20, warnLeadSeconds: 5 }));
    const sys = new NPCNeedsSystem(w.world, { seed: 1, manualClock: true });
    w.attach(sys); sys.registerAll();
    const s = sys.states.get('clerk');
    const warns = () => w.calls.emits.filter(e => e.name === 'npc_return_warning:clerk');
    let t = 0;
    for (; t < 240000 && warns().length === 0; t += NEEDS_TICK_MS) sys.step(NEEDS_TICK_MS);
    assert.equal(warns().length, 1, 'the first errand warned');
    assert.equal(s.warnedLeave, true);
    sys._abortJob(s, 'superseded', { cancel: false });   // the first errand ends ...
    s.mode = 'returning';                                 // ... and he is on the way home, away from the post
    assert.equal(s.atPost, false);
    s.levels.water = 5;                                   // a second need turns urgent on the way
    const leavesBefore = w.calls.emits.filter(e => e.name === 'npc_left_post:clerk').length;
    for (let i = 0; i < 100 && warns().length < 2; i++) sys.step(NEEDS_TICK_MS * 4);
    assert.equal(w.calls.emits.filter(e => e.name === 'npc_left_post:clerk').length, leavesBefore, 'no second npc_left_post: it never reached the post');
    assert.equal(warns().length, 2, 'the chained errand got its own warning');
    assert.equal(warns()[1].data.objectId, 'cooler');
});

test('M1: a new job started while still away resets the warned flag and the leave clock', () => {
    const { sys } = drive(office({ minSeconds: 20, warnLeadSeconds: 5 }), null, { minutes: 0.2 });
    const s = sys.states.get('clerk');
    s.atPost = false; s.warnedLeave = true; s.leftAtMs = 1;
    s.job = { kind: 'use', need: 'caffeine', targetId: 'coffee_machine', phase: 'goto_target' };
    sys._leavePost(s);
    assert.equal(s.warnedLeave, false);
    assert.equal(s.leftAtMs, sys.clockMs);
});

test('M2: out of earshot and away from the post, no warning is sent', () => {
    const { all } = drive(office({ minSeconds: 20, warnLeadSeconds: 5 }), null, {
        minutes: 3,
        hook: (w) => { w.world.playerHears = () => ({ overheard: false }); w.world.playerAtPost = () => ({ distance: 9999, inMinigame: false }); }
    });
    assert.ok(all.some(e => e.name === 'npc_left_post:clerk'), 'he leaves');
    assert.equal(all.filter(e => e.name === 'npc_return_warning:clerk').length, 0);
});

test('M2: heard, or at the post with a minigame open, the warning is sent with proximity and room data', () => {
    for (const hook of [
        (w) => { w.world.playerHears = () => ({ overheard: true }); w.world.playerAtPost = () => ({ distance: 9999 }); },
        (w) => { w.world.playerHears = () => ({ overheard: false }); w.world.playerAtPost = () => ({ distance: 9999, inMinigame: true }); }
    ]) {
        const { all } = drive(office({ minSeconds: 20, warnLeadSeconds: 5 }), null, { minutes: 4, hook });
        const warn = all.find(e => e.name === 'npc_return_warning:clerk');
        assert.ok(warn, 'warned');
        assert.ok('playerNearby' in warn.data && 'playerDistance' in warn.data && 'roomId' in warn.data);
    }
});

test('M2: a player who walks into earshot inside the lead still gets a (shorter) warning', () => {
    let near = false;
    const w = makeWorld(office({ minSeconds: 20, warnLeadSeconds: 5 }));
    w.world.playerHears = () => ({ overheard: near });
    const sys = new NPCNeedsSystem(w.world, { seed: 1, manualClock: true });
    w.attach(sys); sys.registerAll();
    let warn = null, left = null;
    for (let t = 0; t < 240000 && !warn; t += NEEDS_TICK_MS) {
        sys.step(NEEDS_TICK_MS);
        const s = sys.states.get('clerk');
        if (s.job?.phase === 'using' && s.job.useUntil - sys.clockMs <= 2500) near = true;   // arrives with 2.5 s to go
        warn = w.calls.emits.find(e => e.name === 'npc_return_warning:clerk') || null;
        left ??= w.calls.emits.find(e => e.name === 'npc_left_post:clerk');
    }
    assert.ok(warn, 'warned once in earshot');
    assert.ok(warn.data.leadMs <= 2500 && warn.data.leadMs >= 1000, `lead ${warn.data.leadMs}`);
});

test('m2: a cut-short dwell warns with the lead it has, or not at all when under a second is left', () => {
    for (const [leftMs, expectWarn] of [[2000, true], [300, false]]) {
        const w = makeWorld(office({ minSeconds: 20, warnLeadSeconds: 5 }));
        const sys = new NPCNeedsSystem(w.world, { seed: 1, manualClock: true });
        w.attach(sys); sys.registerAll();
        for (let t = 0; t < 240000; t += NEEDS_TICK_MS) {
            sys.step(NEEDS_TICK_MS);
            const s = sys.states.get('clerk');
            if (s.job?.phase === 'using') { s.job.useUntil = sys.clockMs + leftMs; break; }
        }
        for (let t = 0; t < 5000; t += NEEDS_TICK_MS) sys.step(NEEDS_TICK_MS);
        const warns = w.calls.emits.filter(e => e.name === 'npc_return_warning:clerk');
        assert.equal(warns.length, expectWarn ? 1 : 0, `left ${leftMs} ms`);
        if (expectWarn) assert.ok(warns[0].data.leadMs <= leftMs && warns[0].data.leadMs >= leftMs - NEEDS_TICK_MS);
    }
});

test('m1/m6: a leave aborted by unavailability (KO) sends no warning afterwards', () => {
    const w = makeWorld(office({ minSeconds: 20, warnLeadSeconds: 5 }));
    const sys = new NPCNeedsSystem(w.world, { seed: 1, manualClock: true });
    w.attach(sys); sys.registerAll();
    for (let t = 0; t < 240000; t += NEEDS_TICK_MS) {
        sys.step(NEEDS_TICK_MS);
        if (sys.states.get('clerk').job?.phase === 'using') { sys._abortJob(sys.states.get('clerk'), 'unavailable', { cancel: true }); break; }
    }
    for (let t = 0; t < 10000; t += NEEDS_TICK_MS) sys.step(NEEDS_TICK_MS);
    assert.equal(w.calls.emits.filter(e => e.name === 'npc_return_warning:clerk').length, 0);
});

test('m5: the stretch and the warning skip borrowed PCs, errand carries, queued uses and visits', () => {
    const { sys } = drive(office({ minSeconds: 20, warnLeadSeconds: 5 }), null, { minutes: 0.1 });
    const s = sys.states.get('clerk');
    s.atPost = false; s.leftAtMs = sys.clockMs;
    for (const job of [
        { kind: 'use', need: 'caffeine', borrowed: true }, { kind: 'carry', itemId: 'x', errand: true },
        { kind: 'use', need: 'caffeine', queue: true }, { kind: 'visit' }, { kind: 'use', need: null, phone: true }
    ]) {
        s.job = job;
        assert.equal(sys._isAwayLeave(job), false, JSON.stringify(job));
        assert.equal(sys._awayDwellMs(s, 14000), 14000, JSON.stringify(job));
    }
    s.job = { kind: 'use', need: 'caffeine' };
    assert.equal(sys._awayDwellMs(s, 14000), 20000);
    s.job = { kind: 'carry', itemId: 'adaptor' };
    assert.equal(sys._isAwayLeave(s.job), true);
});

test('m4: expectedAwayMs on npc_left_post counts the stretch', () => {
    const left = (at) => drive(office(at), null, { minutes: 3 }).all.find(e => e.name === 'npc_left_post:clerk').data.expectedAwayMs;
    const plain = left(undefined), stretched = left({ minSeconds: 20, warnLeadSeconds: 5 });
    assert.ok(stretched >= 20000, `stretched ${stretched}`);
    assert.ok(stretched > plain, `plain ${plain}`);
});
