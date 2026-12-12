// ca00 attacker glimpse (Option B1): the OSINT glimpse has no intel board. osint_done is flipped by
// three per-fact eventMappings on Anjali, one per Niamh fact, each guarded on all three facts being
// noted and osint_done not yet set, appended after the osint_done -> see_attacker_glimpse mapping so
// tap order does not matter. osint_done gates the reveal blocks (showIf) and completes the task.
// This drives the REAL rendered mappings through the shared mapping simulator (which replays
// onceOnly and setGlobal re-fire exactly as npc-manager's delayMs-0 path does).
// Run with: node --test test/js/ca00-glimpse-reveal.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderScenario, npcsOf, makeSim } from './helpers/mapping-sim.mjs';

const FACTS = ['se_intel_ff_niamh_role', 'se_intel_ff_niamh_townhall', 'se_intel_ff_niamh_away'];
const ALL_THREE = FACTS.map((g) => `globalVars.${g} === true`).join(' && ');

const { scenario, error } = renderScenario('ca00_first_play');
assert.ok(!error, `ca00_first_play must render: ${error}`);
const anjali = npcsOf(scenario).find((n) => n.id === 'anjali_rao');
assert.ok(anjali, 'Anjali is in a room');
const maps = anjali.eventMappings || [];
const idxOf = (pat) => maps.findIndex((m) => m.eventPattern === pat);
const factMap = (g) => maps.find((m) => m.eventPattern === `global_variable_changed:${g}`);

// permutations of the three facts
function perms(a) {
    if (a.length <= 1) return [a];
    return a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((r) => [x, ...r]));
}

// collect every rendered block that carries a showIf, anywhere under social
function showIfBlocks(node, out = []) {
    if (Array.isArray(node)) node.forEach((n) => showIfBlocks(n, out));
    else if (node && typeof node === 'object') {
        if (typeof node.showIf === 'string') out.push(node);
        for (const k of Object.keys(node)) showIfBlocks(node[k], out);
    }
    return out;
}

test('B1: the intel board and its state are gone from the glimpse', () => {
    const soc = scenario.social || {};
    assert.equal(soc.intelBoard, undefined, 'no intelBoard');
    assert.equal(soc.phishTargets, undefined, 'no phishTargets');
    const g = scenario.globalVariables || {};
    assert.equal(g.se_board_state, undefined, 'no board-state global');
    assert.ok(!Object.keys(g).some((k) => k.startsWith('target_ready')), 'no target_ready_* globals');
    // the facts and the gate are what remains
    assert.equal(g.osint_done, false);
    for (const f of FACTS) assert.equal(g[f], false, `${f} starts false`);
});

test('B1: one guarded setGlobal mapping per fact, appended after the osint_done task mapping', () => {
    const taskIdx = idxOf('global_variable_changed:osint_done');
    assert.ok(taskIdx >= 0, 'the osint_done -> task mapping is present');
    assert.equal(maps[taskIdx].completeTask, 'see_attacker_glimpse');
    for (const g of FACTS) {
        const m = factMap(g);
        assert.ok(m, `mapping for ${g}`);
        assert.equal(m.onceOnly, true, `${g} mapping is onceOnly`);
        assert.deepEqual(m.setGlobal, { osint_done: true }, `${g} sets osint_done`);
        // guarded on all three facts AND osint_done not yet set, so order of taps is irrelevant
        assert.ok(m.condition.includes(ALL_THREE), `${g} condition requires all three facts`);
        assert.ok(m.condition.includes('!globalVars.osint_done'), `${g} condition excludes a repeat`);
        assert.ok(maps.indexOf(m) > taskIdx, `${g} mapping is appended after the task mapping`);
    }
});

test('B1: osint_done gates the reveal, including the heading', () => {
    const gated = showIfBlocks(scenario.social || {}).filter((b) => b.showIf === 'osint_done');
    assert.ok(gated.length >= 1, 'reveal blocks are gated on osint_done');
    const head = gated.find((b) => b.id === 'rv_head');
    assert.ok(head, 'the reveal heading rv_head is gated on osint_done');
    assert.match(head.text, /stranger could do/i);
});

test('B1: whatever order the three facts are noted, osint_done flips once and the task completes', async () => {
    for (const order of perms(FACTS)) {
        const sim = await makeSim(scenario);
        // note the first two: the gate stays shut
        await sim.set(order[0], true);
        await sim.set(order[1], true);
        assert.equal(sim.globals.osint_done, false, `shut after 2 (${order.join(',')})`);
        assert.notEqual(sim.status('see_attacker_glimpse'), 'completed');
        // the third opens it
        await sim.set(order[2], true);
        assert.equal(sim.globals.osint_done, true, `open after 3 (${order.join(',')})`);
        assert.equal(sim.status('see_attacker_glimpse'), 'completed');
        // exactly one fact mapping fired (the last tapped) and the task mapping once
        const fired = sim.fired.filter((id) => id.startsWith('anjali_rao#'));
        const setFires = fired.filter((id) => {
            const i = Number(id.split('#')[1]);
            return maps[i].setGlobal && maps[i].setGlobal.osint_done === true;
        });
        assert.equal(setFires.length, 1, `one setGlobal mapping fired (${order.join(',')})`);
    }
});

test('B1: re-noting a fact after the gate is open does nothing (onceOnly, no re-flip)', async () => {
    const sim = await makeSim(scenario);
    for (const f of FACTS) await sim.set(f, true);
    assert.equal(sim.globals.osint_done, true);
    const firedBefore = sim.fired.length;
    // the engine only emits global_variable_changed on an actual change; re-set to the same value is a no-op
    for (const f of FACTS) await sim.set(f, true);
    assert.equal(sim.fired.length, firedBefore, 'no mapping fires again');
    assert.equal(sim.globals.osint_done, true);
});

test('B1: two of three facts never open the gate', async () => {
    for (let skip = 0; skip < FACTS.length; skip++) {
        const sim = await makeSim(scenario);
        for (let i = 0; i < FACTS.length; i++) if (i !== skip) await sim.set(FACTS[i], true);
        assert.equal(sim.globals.osint_done, false, `missing ${FACTS[skip]} keeps it shut`);
        assert.notEqual(sim.status('see_attacker_glimpse'), 'completed');
    }
});

test('ending waits for Anjali: wrap_heard gates the conclusion and completes the last task', async () => {
    const aim = scenario.objectives[0];
    assert.deepEqual(aim.concludeRequires.globals,
        ['episode_core_00_first_play_done', 'osint_done', 'wrap_heard']);
    assert.equal((scenario.globalVariables || {}).wrap_heard, false);
    const tasks = aim.tasks.map((t) => t.taskId);
    assert.equal(tasks[tasks.length - 1], 'tell_anjali', 'tell_anjali is the last task');
    const m = maps.find((x) => x.eventPattern === 'global_variable_changed:wrap_heard');
    assert.ok(m, 'wrap_heard mapping present');
    assert.equal(m.completeTask, 'tell_anjali');
    assert.equal(m.onceOnly, true);
    assert.equal(maps.indexOf(m), maps.length - 1, 'appended last (server keys mappings by index)');
    const sim = await makeSim(scenario);
    for (const f of FACTS) await sim.set(f, true);
    assert.notEqual(sim.status('tell_anjali'), 'completed', 'the glimpse alone does not finish');
    await sim.set('wrap_heard', true);
    assert.equal(sim.status('tell_anjali'), 'completed');
});

test('the terminal sits on the meeting table, not in mid-air', () => {
    const t = (scenario.rooms.training_room.objects || []).find((o) => o.id === 'ff_lookup_desk');
    assert.deepEqual(t.position, { x: 4.2, y: 7.1, elevation: 26 });
});
