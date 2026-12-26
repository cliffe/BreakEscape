// eh_lodge, tide slice 5: the run-out and come-back when the Deep One is in (the tide_maps lambda in the scenario).
// - The five suspects' tide mappings are identical except for their id, home room and room slot (exit room, delay,
//   shout), and the slot is fixed by the room: it does not change between renders (the deal is per game).
// - At most one person per room gets the shout bark; nobody walks to or from lodge_vestry.
// - No task tied to the fixed tide event is scored.
// - No lodge mapping, trigger or timer sets a person's KO global (globalVarOnKO, <id>_down) to false.
// Failure messages name ids only.
// Run with: node test/js/eh-lodge-tide-runners.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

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
