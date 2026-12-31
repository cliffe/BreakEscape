// eh_lodge, tide slice 5: the run-out and come-back when the Deep One is in (the tide_maps lambda in the scenario).
// - The five suspects' tide mappings are identical except for their id, home room and room slot (exit room, delay,
//   shout), and the slot is fixed by the room: it does not change between renders (the deal is per game).
// - At most one person per room gets the shout bark; nobody walks to or from lodge_vestry.
// - No task tied to the fixed tide event is scored.
// - No lodge mapping, trigger or timer sets a person's KO global (globalVarOnKO, <id>_down) to false.
// - The enter timer trails the handler text (settleMs); Siobhan is held at her desk (suspend_at_post, driven on the
//   needs fixture) while it is in and released on the clear; <id>_ran.
// Failure messages name ids only.
// Run with: node test/js/eh-lodge-tide-runners.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { session as holdSession, awayAtMachine, secs as holdSecs } from './fixtures/needs-hold-session.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const erb = readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');
function render(seed) {
    const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', `srand(${seed}); puts ERB.new(STDIN.read).result(binding)`],
        { input: erb, encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 1 << 27 });
    assert.equal(r.status, 0, 'the lodge renders');
    return JSON.parse(r.stdout);
}
const SEEDS = [1, 2, 3];
const renders = SEEDS.map(render);
const sc = renders[0];

const SUSPECTS = ['ded_l_menon', 'ded_l_oduya', 'ded_l_wrona', 'ded_l_quayle', 'ded_l_hargreaves'];
const SHOUT = "It's inside! Run!";
const SLOT_KEYS = ['delayMs', 'fireDuringMinigame', 'bark', 'barkInRoomOnly'];

function people(s) {
    const out = [];
    for (const [room, r] of Object.entries(s.rooms)) for (const n of r.npcs || []) out.push({ room, npc: n });
    return out;
}
// The run-out set reads tide_deep_in / tide_deep_clear or the person's own _fled flag (the caught-bag guards read only
// tide_deep_up and are not part of it).
const isTide = (id) => (m) => { const j = JSON.stringify(m); return /tide_deep_(in|clear)\b/.test(j) || j.includes(`${id}_fled`); };

function tideSet(s, id) {
    const p = people(s).find((x) => x.npc.id === id);
    assert.ok(p, `${id} is in the lodge`);
    const maps = (p.npc.eventMappings || []).filter(isTide(id));
    const exit = maps.find((m) => m.walkOut)?.walkOut.to;
    const slot = maps.map((m) => Object.fromEntries(SLOT_KEYS.filter((k) => k in m).map((k) => [k, m[k]])));
    const shape = maps.map((m) => {
        const rest = Object.fromEntries(Object.entries(m).filter(([k]) => !SLOT_KEYS.includes(k)));
        return JSON.stringify(rest).split(id).join('<ID>').split(p.room).join('<HOME>').split(exit).join('<EXIT>');
    });
    return { home: p.room, exit, slot: JSON.stringify(slot), shape: JSON.stringify(shape), n: maps.length, ko: p.npc.globalVarOnKO };
}

test('the five suspects have the same tide mappings but for id, home and room slot', () => {
    const sets = SUSPECTS.map((id) => [id, tideSet(sc, id)]);
    const [refId, ref] = sets[0];
    assert.ok(ref.n > 0, `${refId} has tide mappings`);
    for (const [id, s] of sets) {
        assert.ok(s.exit && s.exit !== s.home, `${id} walks out of its home room`);
        assert.equal(s.ko, `${id}_down`, `${id} globalVarOnKO`);
        assert.equal(s.n, 13, `${id}: the run-out set is 13 mappings`);
        assert.ok(s.shape === ref.shape, `${id}'s tide mappings differ from ${refId}'s beyond id, home and slot`);
    }
});

test('the slot is fixed by the room: same exit for everyone in a room, and no render changes any of it', () => {
    const byRoom = {};
    for (const id of SUSPECTS) {
        const s = tideSet(sc, id);
        byRoom[s.home] ??= s.exit;
        assert.equal(s.exit, byRoom[s.home], `${id}: one exit per room`);
    }
    for (const [i, other] of renders.entries()) {
        for (const id of [...SUSPECTS, 'ded_l_steward', 'ded_l_barman']) {
            const a = tideSet(sc, id), b = tideSet(other, id);
            assert.ok(a.shape === b.shape && a.slot === b.slot && a.exit === b.exit && a.home === b.home,
                `${id}: the tide mappings change between renders (seed ${SEEDS[i]})`);
        }
    }
});

test('at most one shout per room, given by the first one out', () => {
    for (const s of renders) {
        const shouters = {};
        for (const { room, npc } of people(s)) {
            const shouts = (npc.eventMappings || []).filter((m) => m.bark === SHOUT);
            if (!shouts.length) continue;
            for (const m of shouts) assert.ok(!('delayMs' in m), `${npc.id}: the shout goes at once`);
            (shouters[room] ??= []).push(npc.id);
        }
        for (const [room, ids] of Object.entries(shouters)) assert.ok(ids.length <= 1, `${room}: more than one shout (${ids.join(', ')})`);
        assert.ok(Object.keys(shouters).length > 0, 'somebody shouts');
    }
});

test('nobody walks to or from lodge_vestry', () => {
    for (const s of renders) {
        for (const { npc } of people(s)) {
            for (const m of npc.eventMappings || []) {
                assert.notEqual(m.walkOut?.to, 'lodge_vestry', `${npc.id} walks out to the vestry`);
                assert.notEqual(m.walkIn?.from, 'lodge_vestry', `${npc.id} walks in from the vestry`);
            }
        }
    }
});

test('no task tied to the fixed tide event is scored', () => {
    const fixed = sc.tideEvents?.fixed || {};
    assert.ok(Object.keys(fixed).length > 0, 'the lodge has a fixed tide event');
    const globals = new Set(Object.values(fixed).flatMap((f) => [f.due, f.closedBy]).filter(Boolean));
    for (const g of Object.keys(sc.globalVariables)) if (/^tide_/.test(g)) globals.add(g);
    const reads = (x) => { const j = JSON.stringify(x); return [...globals].some((g) => j.includes(g)); };
    const tasks = sc.objectives.flatMap((a) => a.tasks || []);
    const tied = new Set(tasks.filter(reads).map((t) => t.taskId));
    const taskIdsIn = (x) => [x.completeTask, x.skipTask, ...(x.actions || []).map((a) => a.taskId)].filter(Boolean);
    for (const { npc } of people(sc)) for (const m of npc.eventMappings || []) if (reads(m)) taskIdsIn(m).forEach((t) => tied.add(t));
    for (const t of [...(sc.triggers || []), ...(sc.timers || [])]) if (reads(t)) taskIdsIn(t).forEach((x) => tied.add(x));
    for (const id of tied) {
        const task = tasks.find((t) => t.taskId === id);
        assert.ok(task, `${id} is a task`);
        assert.equal(task.scored, false, `${id} is tied to the tide and scored`);
    }
});

test('no lodge mapping, trigger or timer sets a KO global back to false', () => {
    for (const s of renders) {
        const ko = new Set(people(s).map(({ npc }) => npc.globalVarOnKO).filter(Boolean));
        assert.ok(SUSPECTS.every((id) => ko.has(`${id}_down`)), 'every suspect has a KO global');
        const check = (owner, x) => {
            for (const [k, v] of Object.entries(x.setGlobal || {})) assert.ok(!(ko.has(k) && v === false), `${owner} sets ${k} false`);
            for (const a of x.actions || []) {
                if (a.type === 'set_global') assert.ok(!(ko.has(a.key) && a.value === false), `${owner} sets ${a.key} false`);
            }
        };
        for (const { npc } of people(s)) for (const m of npc.eventMappings || []) check(npc.id, m);
        for (const t of [...(s.triggers || []), ...(s.timers || [])]) check(t.id, t);
    }
});

test('the creature comes in only after the handler text has settled (R1 M1)', () => {
    const t = (sc.timers || []).find((x) => x.id === 'tide_deep_enter_t');
    assert.ok(t, 'tide_deep_enter_t exists');
    assert.ok(t.waitUntilIdle === true && t.waitForScreens === true, 'settleMs only applies with waitUntilIdle and waitForScreens');
    // timed-text-hold.js TIMED_TEXT_SETTLE_MS is 1500: the timer must trail it
    assert.ok(t.settleMs > 1500 && t.settleMs <= 10000, `settleMs ${t.settleMs} trails the text's 1500 ms settle`);
    const hold = readFileSync(join(root, 'public/break_escape/js/systems/timed-text-hold.js'), 'utf8');
    const m = hold.match(/TIMED_TEXT_SETTLE_MS\s*=\s*(\d+)/);
    assert.ok(m && Number(m[1]) < t.settleMs, 'the text settle is shorter than the timer settle');
});

test('Siobhan is held at her desk while the Deep One is in (suspend_at_post), and released on the clear (S5F)', () => {
    const p = people(sc).find((x) => x.npc.id === 'ded_l_secretary');
    // Office life's late-evening rows (the bell, below, the close, and the hold after a clear) come after the tide block.
    const late = (m) => /^global_variable_changed:(pq_last_bell|lodge_gone_below|deduction_closed)$/.test(m.eventPattern)
        || (m.needs === 'suspend' && /pq_last_bell|lodge_gone_below|deduction_closed/.test(m.condition || ''));
    const all = (p.npc.eventMappings || []).filter((m) => !late(m));
    // Her last eight entries, indices kept from S5E: [0] [3] [5] the hold, [1] [2] [4] [6] spare (condition "false"),
    // [7] the clear. Nothing else in her list reads the tide.
    const maps = all.slice(-8);
    assert.ok(all.slice(0, -8).every((m) => !/tide_deep_(in|clear)\b/.test(JSON.stringify(m))), 'the tide mappings are appended last');
    assert.ok(maps.every((m) => !m.walkOut && !m.walkIn && !m.bark && !m.patrolOverride), 'state halves only: no walk, no shout');
    const held = 'globalVars.tide_deep_in && !globalVars.tide_deep_clear';
    const at = (i, ev, cond, needs) => assert.ok(maps[i].eventPattern === ev && maps[i].condition === cond && maps[i].needs === needs,
        `[${i}] ${ev} ${needs}`);
    at(0, 'global_variable_changed:tide_deep_in', held, 'suspend_at_post');
    at(3, 'game_loaded', held, 'suspend_at_post');
    assert.equal(maps[3].fireOnlyWhenLoaded, true, 'the reload hold fires on a load only');
    at(5, 'room_entered:lodge_office', held, 'suspend_at_post');
    for (const i of [1, 2, 4, 6]) assert.equal(maps[i].condition, 'false', `[${i}] spare, never fires`);
    at(7, 'global_variable_changed:tide_deep_clear', 'globalVars.tide_deep_clear', 'resume');
    assert.ok(!all.some((m) => m.condition !== 'false' && m.needs === 'suspend' && /tide_deep/.test(m.condition || '')),
        'no plain suspend on the tide is left live');

    // Her real mappings, on the needs fixture (ana in open_plan stands for her in lodge_office)
    const wiring = JSON.parse(JSON.stringify(maps).split('ded_l_secretary').join('ana').split('lodge_office').join('open_plan'));
    // at her post
    const a = holdSession({ wiring, hunger: { ana: 90 } });
    a.step(2);
    assert.equal(a.st('ana').atPost, true);
    a.say('tide_deep_in');
    assert.equal(a.held('ana'), true, 'held at once at her desk');
    assert.equal(a.saved('ana'), true);
    a.say('tide_deep_clear');
    assert.equal(a.held('ana'), false, 'released on the clear');
    assert.equal(a.saved('ana'), false);
    // away when it comes: walks home, nothing new on the way, held on arrival
    const b = holdSession({ wiring });
    awayAtMachine(b);
    b.say('lodge_away_ana', true);
    b.say('tide_deep_in');
    assert.equal(b.held('ana'), false, 'not held away from her desk');
    assert.equal(b.st('ana').holdPending, true);
    b.st('ana').levels.hunger = 5;
    const from = b.logLen();
    b.step(holdSecs(10));
    assert.ok(!b.evs('ana', from).includes('job_start'), 'nothing starts on the way home');
    // a reload mid-walk: held where she spawns (her desk), and stays held after game_loaded
    const c = holdSession({ wiring, saved: b.save() });
    assert.equal(c.held('ana'), true);
    assert.equal(c.st('ana').atPost, true);
    c.event('game_loaded');
    c.step(holdSecs(5));
    assert.equal(c.held('ana'), true, 'held after a reload');
    assert.equal(c.st('ana').job, null);
    c.say('tide_deep_clear');
    assert.equal(c.held('ana'), false, 'released on the clear after a reload');
    // the walk before the reload arrives: held at her desk
    b.activate(); b.finish('ana'); b.step(1);
    assert.equal(b.held('ana'), true);
    assert.equal(b.st('ana').atPost, true);
    // a stale away flag after a reload (S5E fault 2) does not free her
    const d = holdSession({ wiring, saved: { triggers: {}, globals: { tide_deep_in: true, lodge_away_ana: true } }, hunger: { ana: 90 } });
    d.event('game_loaded');
    assert.equal(d.held('ana'), true, 'held after a reload with a stale away flag');
    d.say('tide_deep_clear');
    assert.equal(d.held('ana'), false);
});

test('the walkers who do not run out are held at their post on the tide, never mid-walk (2F)', () => {
    // Every needs walker without a walkOut on tide_deep_in: its tide hold must be suspend_at_post, so a hold that
    // lands mid-walk finishes the walk home first (nobody stops in a doorway or stays on a shared seat).
    const walkers = people(sc).filter(({ npc }) => npc.needs && !(npc.eventMappings || []).some((m) => m.walkOut
        && m.eventPattern === 'global_variable_changed:tide_deep_in'));
    assert.ok(walkers.length >= 2, 'some walkers stay put on the tide');
    for (const { npc } of walkers) {
        const ins = (npc.eventMappings || []).filter((m) => m.eventPattern === 'global_variable_changed:tide_deep_in' && m.needs
            && m.condition !== 'false');
        assert.ok(ins.length > 0, `${npc.id} is held on the tide`);
        for (const m of ins) assert.equal(m.needs, 'suspend_at_post', `${npc.id}: the tide hold waits for the walk home`);
    }
    // Drive each one's real tide rows on the needs fixture: away, the walk finishes, held at post; a reload mid-walk
    // holds at post; the clear releases (after a reload too).
    for (const { npc } of walkers) {
        if (npc.id === 'ded_l_secretary') continue;   // her own test above
        const rows = (npc.eventMappings || []).filter((m) => /^global_variable_changed:tide_deep_(in|clear)$/.test(m.eventPattern)
            && m.needs && m.condition !== 'false');
        const wiring = JSON.parse(JSON.stringify(rows).split(npc.id).join('ana'));
        const b = holdSession({ wiring });
        awayAtMachine(b);
        b.say('tide_deep_in');
        assert.equal(b.held('ana'), false, `${npc.id}: not stopped away from post`);
        assert.equal(b.st('ana').holdPending, true, `${npc.id}: walking home`);
        assert.equal(b.saved('ana'), true, `${npc.id}: the hold is saved at once`);
        const c = holdSession({ wiring, saved: b.save() });
        assert.equal(c.held('ana'), true, `${npc.id}: held after a reload mid-walk`);
        assert.equal(c.st('ana').atPost, true);
        c.say('tide_deep_clear');
        assert.equal(c.held('ana'), false, `${npc.id}: released on the clear after a reload`);
        b.activate(); b.finish('ana'); b.step(1);
        assert.equal(b.held('ana'), true, `${npc.id}: held on arrival`);
        assert.equal(b.st('ana').atPost, true);
        b.say('tide_deep_clear');
        assert.equal(b.held('ana'), false, `${npc.id}: released on the clear`);
    }
});

test('every runner sets the same <id>_ran when it leaves, declared false, never reset (R1 m3)', () => {
    for (const id of [...SUSPECTS, 'ded_l_steward', 'ded_l_barman']) {
        assert.equal(sc.globalVariables[`${id}_ran`], false, `${id}_ran is declared`);
        const p = people(sc).find((x) => x.npc.id === id);
        const sets = (p.npc.eventMappings || []).filter((m) => m.setGlobal && `${id}_ran` in m.setGlobal);
        assert.ok(sets.length > 0, `${id} sets ${id}_ran`);
        for (const m of sets) {
            assert.equal(m.setGlobal[`${id}_ran`], true, `${id}_ran is only ever set true`);
            assert.equal(m.setGlobal[`${id}_fled`], true, `${id}_ran is set with ${id}_fled, in the leave state half`);
        }
    }
});
