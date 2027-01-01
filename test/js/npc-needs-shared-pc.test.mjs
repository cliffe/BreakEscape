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
        o.ticks(useSeconds * 4 + 2 + 10 * 4);   // free 10 s after a refusal, before anyone new
        o.want('ann');
        o.ticks(1);
        assert.equal(o.target('ann'), held ? null : 'shared_pc', `useSeconds ${useSeconds}`);
        if (held) {
            o.ticks(61 * 4);
            assert.equal(o.target('ann'), 'shared_pc', 'back after the cooldown');
        }
    }
});

// ── M1: a sitter with nothing running does not keep the player out for ever ──
const HOME = { x: 300, y: 100 + T };
function sitter({ need = false, extra = [] } = {}) {
    const rec = { id: 'ann', needsHome: 'shared_pc', needs: structuredClone(NEED), phone: false };
    rec.needs.social_media.initial = 100;
    if (need) rec.needs.coffee = { decayPerMin: 1, urgentAt: 20, initial: 60 };
    const w = makeWorld({ npcs: { ann: { pos: { ...HOME }, rec } }, objects: [pcObj({ shared: true, busyBlocksFitting: true }), ...extra] });
    w.world.npcSeated = id => w.pos[id].x === HOME.x && w.pos[id].y === HOME.y;
    w.world.besideCell = cell => ({ x: cell.x, y: cell.y });
    const sys = new NPCNeedsSystem(w.world, { seed: 5, manualClock: true });
    w.attach(sys);
    sys.registerAll();
    const ticks = n => { for (let i = 0; i < n; i++) sys.tick(); };
    ticks(4);
    const away = () => !w.world.npcSeated('ann');
    return { w, sys, ticks, away };
}

/** Ticks after a first refusal until she leaves (at most 60 s), then how many ticks she stays away. */
function leaveAndReturn(o) {
    assert.ok(o.sys.refuseFitting('shared_pc'), 'refused while she sits there');
    let t = 0;
    while (!o.away() && t <= 240) { o.ticks(1); t++; }
    assert.ok(o.away(), 'she left the seat within 60 s');
    assert.equal(o.sys.refuseFitting('shared_pc'), null, 'the player gets a turn');
    let gone = 0;
    while (o.away() && gone < 600) { o.ticks(1); gone++; }
    assert.ok(gone >= 80, `away at least 20 s (${gone / 4} s)`);
    assert.ok(!o.away(), 'and comes back');
}

test('refused by a sitter: she goes for a need she has', () => {
    const coffee = { id: 'urn', x: 600, y: 300, affordance: { satisfies: ['coffee'], restores: 30, useSeconds: 5 } };
    const o = sitter({ need: true, extra: [coffee] });
    leaveAndReturn(o);
    assert.ok(o.w.calls.emits.some(e => e.name === 'npc_used:urn'), 'she used the urn');
});

test('refused by a sitter with nothing to do: a short trip, to a known place or a free cell', () => {
    for (const extra of [[{ id: 'board', x: 600, y: 300, affordance: { satisfies: ['news'], useSeconds: 5 } }], []]) {
        leaveAndReturn(sitter({ extra }));
    }
});

test('refused by a story-held sitter: not moved, the hint stays', () => {
    const o = sitter();
    o.sys.control('ann', 'suspend_at_post');
    assert.ok(o.sys.refuseFitting('shared_pc'));
    o.ticks(400);
    assert.ok(!o.away());
    assert.ok(o.sys.refuseFitting('shared_pc'));
});

// ── m5: after a refusal nobody new starts until it has been free 10 s, or 60 s have passed ──
test('turns: after a refusal the next one waits for the PC to be free 10 s', () => {
    const o = office([pcObj({ shared: true, busyBlocksFitting: true })]);
    o.want('ann');
    o.ticks(1);
    o.arrive('ann');
    o.want('bob');
    assert.ok(o.sys.refuseFitting('shared_pc'));
    o.ticks(10 * 4 + 1);
    assert.equal(o.phase('ann'), null, 'ann is done');
    o.ticks(9 * 4);
    assert.equal(o.target('bob'), null, 'not yet');
    o.ticks(2 * 4);
    assert.equal(o.target('bob'), 'shared_pc');
});

test('turns: the block ends 60 s after the refusal even if never free', () => {
    const o = office([pcObj({ shared: true, busyBlocksFitting: true, useSeconds: 300, capacity: 2 })]);
    o.want('ann');
    o.ticks(1);
    o.arrive('ann');
    o.want('bob');
    assert.ok(o.sys.refuseFitting('shared_pc'));
    o.ticks(59 * 4);
    assert.equal(o.target('bob'), null);
    o.ticks(2 * 4);
    assert.equal(o.target('bob'), 'shared_pc');
});

test('shared and blocked, but the own station: still the attempt that fails', () => {
    const rec = { id: 'ann', needsHome: 'shared_pc', needs: structuredClone(NEED), phone: false };
    const w = makeWorld({ npcs: { ann: { pos: { ...HOME }, rec } }, objects: [pcObj({ shared: true }, { socialBlocked: true })], arrive: false });
    const sys = new NPCNeedsSystem(w.world, { seed: 5, manualClock: true });
    w.attach(sys);
    sys.registerAll();
    sys.control('ann', { set: { social_media: 10 } });
    sys.tick();
    assert.equal(sys.states.get('ann').job?.targetId, 'shared_pc');
});

// ── the PC itself: a shared one in use does not open for the player ──
test('shared: the PC in use refuses the player, with the keyboard\'s hint and the same turn rule', () => {
    const o = office([pcObj({ shared: true, useSeconds: 300, restores: 1 }), keyboard({ of: 'shared_pc', hint: 'Taken.' })]);
    assert.equal(o.sys.refuseOpening('shared_pc'), null, 'nobody there');
    o.want('ann');
    o.ticks(1);
    assert.equal(o.sys.refuseOpening('shared_pc'), null, 'still walking over');
    o.arrive('ann');
    assert.equal(o.sys.refuseOpening('shared_pc'), 'Taken.');
    assert.equal(o.sys.states.get('ann').job.fitRefusedAt, o.sys.clockMs);
    assert.ok(o.sys._fitBlocks.has('shared_pc'));
});

test('shared: default hint without busyBlocksFitting; a PC that is not shared still opens', () => {
    const o = office([pcObj({ shared: true })]);
    o.want('ann');
    o.ticks(1);
    o.arrive('ann');
    assert.equal(o.sys.refuseOpening('shared_pc'), DEFAULT_BUSY_FITTING_HINT);
    const rec = { id: 'ann', needsHome: 'shared_pc', needs: structuredClone(NEED), phone: false };
    const w = makeWorld({ npcs: { ann: { pos: { ...HOME }, rec } }, objects: [pcObj({ busyBlocksFitting: true })], arrive: false });
    const sys = new NPCNeedsSystem(w.world, { seed: 5, manualClock: true });
    w.attach(sys);
    sys.registerAll();
    sys.control('ann', { set: { social_media: 10 } });
    sys.tick();
    const d = sys.states.get('ann').job.dest;
    Object.assign(w.pos.ann, { x: d.x, y: d.y });
    sys.onArrived('ann', 'needs');
    sys.tick();
    assert.equal(sys.states.get('ann').job.phase, 'using');
    assert.equal(sys.refuseOpening('shared_pc'), null);
});

// ── anyone on a shared PC's chair is using it, whatever their home ──
const CHAIR = { x: 300, y: 100 + T };
function onChair({ shared = true, others = 1, keys = false } = {}) {
    const npcs = { jodie: { pos: { ...CHAIR }, rec: { id: 'jodie', needsHome: { x: CHAIR.x, y: CHAIR.y }, needs: structuredClone(NEED), phone: false } } };
    npcs.jodie.rec.needs.social_media.initial = 100;
    for (const id of ['keith', 'lee'].slice(0, others)) {
        const pos = { x: 100, y: id === 'keith' ? 300 : 340 };
        npcs[id] = { pos: { ...pos }, rec: { id, needsHome: { ...pos }, needs: structuredClone(NEED), phone: false } };
        npcs[id].rec.needs.social_media.initial = 100;
    }
    const w = makeWorld({ npcs, objects: [pcObj({ shared, busyBlocksFitting: true })] });
    const seated = id => Math.hypot(w.pos[id].x - CHAIR.x, w.pos[id].y - CHAIR.y) < 8;
    w.world.npcSeated = seated;
    w.world.npcOnSeatOf = (id, obj) => obj.id === 'shared_pc' && seated(id);
    w.world.besideCell = cell => ({ x: cell.x, y: cell.y });
    const sys = new NPCNeedsSystem(w.world, { seed: 5, manualClock: true });
    w.attach(sys);
    sys.registerAll();
    const ticks = n => { for (let i = 0; i < n; i++) sys.tick(); };
    ticks(4);
    const want = id => sys.control(id, { set: { social_media: 10 } });
    const job = id => sys.states.get(id).job?.targetId ?? null;
    /** Ticks until Jodie is off the chair, at most 60 s. */
    const rise = () => { let t = 0; while (seated('jodie') && t++ <= 240) ticks(1); return !seated('jodie'); };
    return { w, sys, ticks, want, job, seated, rise };
}

test('idle sitter + another user: they do not start, the sitter gets up, then they use it', () => {
    const o = onChair();
    o.want('keith');
    o.ticks(8);
    assert.equal(o.job('keith'), null, 'does not set off for the desk');
    assert.ok(o.seated('jodie'), 'not at once');
    assert.ok(o.rise(), 'she gets up within 60 s');
    o.want('keith');
    o.ticks(4);
    assert.equal(o.job('keith'), 'shared_pc');
});

test('idle sitter + player opening: refused with the hint, and the sitter gets up', () => {
    const o = onChair({ others: 0 });
    assert.equal(o.sys.refuseOpening('shared_pc'), DEFAULT_BUSY_FITTING_HINT);
    assert.ok(o.rise());
    assert.equal(o.sys.refuseOpening('shared_pc'), null);
});

test('two people wanting an occupied shared PC: one of them gets it after the sitter rises', () => {
    const o = onChair({ others: 2 });
    o.want('keith');
    o.want('lee');
    o.ticks(8);
    assert.deepEqual([o.job('keith'), o.job('lee')], [null, null]);
    assert.ok(o.rise());
    o.want('keith');
    o.want('lee');
    o.ticks(4);
    assert.equal([o.job('keith'), o.job('lee')].filter(t => t === 'shared_pc').length, 1);
});

test('a knocked-out or removed sitter frees the shared PC', () => {
    for (const gone of [o => { o.w.world.npcStatus = id => (id === 'jodie' ? { ko: true } : {}); },
        o => { o.sys.states.delete('jodie'); }]) {
        const o = onChair();
        gone(o);
        assert.equal(o.sys.refuseOpening('shared_pc'), null);
        o.want('keith');
        o.ticks(4);
        assert.equal(o.job('keith'), 'shared_pc');
    }
});

test('a sitter held by a script at a shared PC still counts as using it, and is not moved', () => {
    const o = onChair({ others: 0 });
    o.sys.states.get('jodie').scriptSuspended = true;
    assert.equal(o.sys.refuseOpening('shared_pc'), DEFAULT_BUSY_FITTING_HINT);
    assert.ok(!o.rise());
});

test('without shared, a sitter whose home is elsewhere changes nothing', () => {
    const o = onChair({ shared: false });
    assert.equal(o.sys.refuseFitting('shared_pc'), null);
});
