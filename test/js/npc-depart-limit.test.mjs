// needsDepartLimit (NPC_NEEDS_SYSTEM 3.5, systems/npc-needs-depart-limit.js): once `count` needs NPCs
// have left their posts within `windowS`, the next one who would leave for an urgent need of their
// own waits 3 s and tries again, at most 15 s in all, then goes. Off without the setting; never holds
// anyone the story, a lure, a visit, a borrow or a mapping's set sends; a new system counts afresh.
// Run with: node test/js/npc-depart-limit.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { NPCNeedsSystem, NEEDS_TICK_MS } from '../../public/break_escape/js/systems/npc-needs.js';
import { departLimitOf, departWaits, DEPART_MAX_WAIT_MS } from '../../public/break_escape/js/systems/npc-needs-depart-limit.js';
import { makeWorld } from './fixtures/needs-stub-world.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const T = 32;
const S = 1000 / NEEDS_TICK_MS;
const IDS = ['amara', 'ben', 'chloe', 'dev'];
const coffee = () => ({ caffeine: { decayPerMin: 1, urgentAt: 50, initial: 90 } });
const machine = { id: 'kitchen_coffee', x: 900, y: 100, affordance: { satisfies: 'caffeine', restores: 70, useSeconds: 10, capacity: 10 } };

/** Four people at their own spots; moves never arrive, so a leaver stays away. limit: the setting, or undefined. */
function office(limit, { objects = [machine] } = {}) {
    globalThis.window = { gameScenario: limit === undefined ? {} : { needsDepartLimit: limit } };
    const cfg = { npcs: {}, objects: objects.map(o => ({ ...o })) };
    IDS.forEach((id, i) => {
        const pos = { x: 100 + i * 64, y: 500 };
        cfg.npcs[id] = { pos, rec: { id, needs: coffee(), needsHome: { room: 'office', x: pos.x / T, y: pos.y / T } } };
    });
    const w = makeWorld({ ...cfg, arrive: false });
    const sys = new NPCNeedsSystem(w.world, { seed: 5, manualClock: true });
    w.attach(sys);
    sys.registerAll();
    const ticks = n => { for (let i = 0; i < n; i++) sys.tick(); };
    const evs = ev => sys.getLog().filter(e => e.ev === ev);
    /** Needs gone urgent by decay (own routine), not by a mapping's set. */
    const urge = (...ids) => { for (const id of ids) sys.states.get(id).levels.caffeine = 5; };
    const job = id => sys.getState(id).job;
    return { w, sys, ticks, evs, urge, job };
}

test('departLimitOf: a good shape, and anything else is off', () => {
    assert.deepEqual(departLimitOf({ needsDepartLimit: { count: 2, windowS: 20 } }), { count: 2, windowMs: 20000 });
    for (const v of [undefined, null, true, [], {}, { count: 0, windowS: 20 }, { count: 2.5, windowS: 20 }, { count: 2, windowS: 0 },
        { count: 2, windowS: 601 }, { count: 51, windowS: 5 }, { count: '2', windowS: 5 }]) {
        assert.equal(departLimitOf({ needsDepartLimit: v }), null, JSON.stringify(v));
    }
    assert.equal(departLimitOf(undefined), null);
});

test('off by default: no setting (or a bad one) and all four set off together', () => {
    for (const limit of [undefined, { count: 0, windowS: 20 }]) {
        const o = office(limit);
        o.urge(...IDS);
        o.ticks(2);
        for (const id of IDS) assert.equal(o.job(id)?.targetId, 'kitchen_coffee', `${id} with ${JSON.stringify(limit)}`);
        assert.equal(o.evs('depart_wait').length, 0);
    }
});

test('the next one waits once count have set off in the window', () => {
    const o = office({ count: 2, windowS: 600 });
    o.urge(...IDS);
    o.ticks(2);
    const gone = IDS.filter(id => o.job(id));
    assert.equal(gone.length, 2);
    for (const id of IDS.filter(id => !gone.includes(id))) {
        assert.equal(o.job(id), null, `${id} waits`);
        assert.equal(o.sys.states.get(id).atPost, true);
    }
    assert.ok(o.evs('depart_wait').length >= 2);
    // Retried every 3 s, still waiting at 12 s
    o.ticks(12 * S);
    assert.equal(IDS.filter(id => o.job(id)).length, 2);
    assert.ok(o.evs('depart_wait').length >= 8);
});

test('a waiter goes after the maximum wait, about 15 s, even with the window still full', () => {
    const o = office({ count: 2, windowS: 600 });
    o.urge(...IDS);
    o.ticks(2);
    o.ticks((DEPART_MAX_WAIT_MS / 1000 - 1) * S);
    assert.equal(IDS.filter(id => o.job(id)).length, 2, 'still two at 14 s');
    o.ticks(2 * S);
    assert.equal(IDS.filter(id => o.job(id)).length, 4, 'all four by 16 s');
    assert.equal(o.evs('depart_wait_over').length, 2);
});

test('a waiter goes as soon as the window frees a place', () => {
    const o = office({ count: 2, windowS: 5 });
    o.urge(...IDS);
    o.ticks(2);
    o.ticks(4 * S);
    assert.equal(IDS.filter(id => o.job(id)).length, 2, 'window still full at 4 s');
    o.ticks(3 * S);
    assert.equal(IDS.filter(id => o.job(id)).length, 4, 'both gone by 7 s, before the maximum');
    assert.equal(o.evs('depart_wait_over').length, 0);
});

/** count 1, a long window, Amara already gone: Ben's own pick would wait. */
function oneGone(opts) {
    const o = office({ count: 1, windowS: 600 }, opts);
    o.urge('amara');
    o.ticks(2);
    assert.equal(o.job('amara')?.targetId, 'kitchen_coffee');
    return o;
}

test('a own-routine pick waits behind one leaver (the baseline for the never-held cases)', () => {
    const o = oneGone();
    o.urge('ben');
    o.ticks(2);
    assert.equal(o.job('ben'), null);
});

test('never held: a mapping or test set, even while already waiting', () => {
    const o = oneGone();
    o.sys.control('ben', { set: { caffeine: 5 } });
    o.ticks(2);
    assert.equal(o.job('ben')?.targetId, 'kitchen_coffee');

    const w = oneGone();
    w.urge('ben');
    w.ticks(2);
    assert.equal(w.job('ben'), null, 'waiting');
    w.sys.control('ben', { set: { caffeine: 4 } });
    w.ticks(2);
    assert.equal(w.job('ben')?.targetId, 'kitchen_coffee', 'the send gets them up at once');
});

test('never held: a sent visit', () => {
    const o = oneGone();
    o.sys.control('ben', { visit: { objectId: 'kitchen_coffee' } });
    o.ticks(2);
    assert.equal(o.job('ben')?.kind, 'visit');
});

test('never held: a lure (dropped food)', () => {
    const food = { id: 'biscuits', x: 200, y: 500, affordance: { satisfies: 'caffeine', restores: 30, useSeconds: 5, magnet: { servings: 3 } } };
    const o = oneGone();
    o.w.objs.push({ roomId: 'office', pickable: true, ...food });
    assert.equal(o.sys.onItemDropped('biscuits'), true);
    o.urge('ben');
    o.ticks(2 * S);
    assert.equal(o.job('ben')?.targetId, 'biscuits');
});

test('never held: tempted, borrowed, phone, self, own post object, no need, a borrow, homeSkip, away from post', () => {
    const o = oneGone();
    const scn = { needsDepartLimit: { count: 1, windowS: 600 } };
    const s = o.sys.states.get('ben');
    const base = { kind: 'use', need: 'caffeine', targetId: 'kitchen_coffee' };
    assert.equal(departWaits(o.sys, s, base, scn), true, 'the plain pick waits');
    s.selectRetryAt = 0;
    for (const extra of [{ tempted: true }, { borrowed: true }, { phoneCall: {} }, { kind: 'self' }, { need: null }, { visit: {} }, { magnet: true }]) {
        assert.equal(departWaits(o.sys, s, { ...base, ...extra }, scn), false, JSON.stringify(extra));
    }
    s.home = { ...s.home, objectId: 'kitchen_coffee' };
    assert.equal(departWaits(o.sys, s, base, scn), false, 'own post object');
    s.home = { ...s.home, objectId: null };
    s.borrow = { need: 'caffeine' };
    assert.equal(departWaits(o.sys, s, base, scn), false, 'a borrow');
    s.borrow = null;
    s.homeSkip = new Set(['caffeine']);
    assert.equal(departWaits(o.sys, s, base, scn), false, 'homeSkip');
    s.homeSkip = null;
    s.atPost = false;
    assert.equal(departWaits(o.sys, s, base, scn), false, 'not at the post');
    s.atPost = true;
    assert.equal(departWaits(o.sys, s, base, {}), false, 'setting off');
});

test('the first count takes the people already away in time order, so a stale leave never counts (2F)', () => {
    // Map order puts the recent leave first and the stale one second: unsorted, the prune would keep both
    const away = (leftAtMs) => ({ atPost: false, leaveCount: 1, leftAtMs, mode: 'walking' });
    const s = { npcId: 'dev', mode: 'idle', atPost: true, needs: coffee(), levels: { caffeine: 5 } };
    const sys = { states: new Map([['amara', away(9000)], ['ben', away(1000)], ['dev', s]]), clockMs: 10000, tickCount: 40,
        _leavePost() {} };
    const pick = { need: 'caffeine', kind: 'object', targetId: 'kitchen_coffee' };
    assert.equal(departWaits(sys, s, pick, { needsDepartLimit: { count: 2, windowS: 5 } }), false,
        'one leave inside the 5 s window, the stale one dropped: no wait');
});

test('a reload (a new system) starts the count again', () => {
    const o = oneGone();
    o.urge('ben');
    o.ticks(2);
    assert.equal(o.job('ben'), null);
    const fresh = office({ count: 1, windowS: 600 });
    fresh.urge('ben');
    fresh.ticks(2);
    assert.equal(fresh.job('ben')?.targetId, 'kitchen_coffee');
});

test('validator: a bad needsDepartLimit is an error, a good one is clean', () => {
    const rb = `
      require './scripts/validate_npc_needs'
      require 'json'
      npcs = [['office', { 'id' => 'a', 'needs' => { 'caffeine' => {} } }]]
      out = JSON.parse(ARGV[0]).map do |v|
        i = []
        ValidateNpcNeeds.check_depart_limit({ 'needsDepartLimit' => v }, npcs, i)
        i
      end
      wired = ValidateNpcNeeds.check({ 'rooms' => {}, 'needsDepartLimit' => [] })
      puts JSON.generate({ out: out, wired: wired })`;
    const cases = [{ count: 2, windowS: 20 }, { count: 0, windowS: 20 }, [], { count: 2, windowS: 0 }, { count: 2, windowS: 20, extra: 1 }, { count: 2.5, windowS: 20 }];
    const res = JSON.parse(execFileSync('ruby', ['-e', rb, JSON.stringify(cases)], { cwd: ROOT, encoding: 'utf8' }));
    assert.deepEqual(res.out[0], []);
    for (let i = 1; i < cases.length; i++) {
        assert.ok(res.out[i].length && res.out[i].every(m => m.startsWith('❌ ERROR')), JSON.stringify(cases[i]));
    }
    assert.ok(res.wired.some(m => m.startsWith('❌ ERROR') && m.includes('needsDepartLimit')), 'check() runs it');
});
