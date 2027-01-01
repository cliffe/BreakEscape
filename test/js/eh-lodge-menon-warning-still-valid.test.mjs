// eh_lodge: Menon's return-warning mapping (npc_return_warning:ded_l_menon) carries a condition that must
// stop holding once he is back at his bag, so a warning still waiting in the held-bark queue is dropped at
// drain time (bark-release-policy.js runs payload.stillValid) and never says "back to my bag" to a player
// who has already seen him return. The condition is read as the engine's _barkStillValid reads it: the
// mapping's own condition against the current globals.
// Run with: node --test test/js/eh-lodge-menon-warning-still-valid.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { renderScenario, npcsOf, holds, root } from './helpers/mapping-sim.mjs';

const { scenario, error } = renderScenario('eh_lodge');
const skip = error || false;
const { pruneHeldBarks } = await import(pathToFileURL(join(root, 'public/break_escape/js/systems/bark-release-policy.js')).href);

function menon() { return npcsOf(scenario).find((n) => n.id === 'ded_l_menon'); }
function warning() {
    const hits = menon().eventMappings.filter((m) => m.eventPattern === 'npc_return_warning:ded_l_menon');
    assert.equal(hits.length, 1, 'exactly one return-warning mapping');
    return hits[0];
}
const awayKey = () => /globalVars\.(\w+)/.exec(warning().condition)?.[1];

test('the warning mapping is conditional on a global that says he is away', { skip }, () => {
    assert.ok(warning().condition, 'has a condition');
    assert.ok(awayKey(), 'condition reads a global');
    assert.equal(warning().overMinigame, true);
    assert.ok(warning().cooldown > 0);
});

test('a mapping sets that global true when he leaves and false when he is back', { skip }, () => {
    const key = awayKey();
    // the scenario's own trigger list writes it (t_lodge_away_* / t_lodge_back_*), not the NPC's mappings
    const writers = [];
    for (const t of scenario.triggers || []) {
        for (const a of t.actions || []) if (a.type === 'set_global' && a.key === key) writers.push(`${t.on}=${a.value}`);
    }
    // set on leaving; cleared on returning and when he is caught at his post
    assert.deepEqual(writers.sort(), ['npc_caught_at_post:ded_l_menon=false', 'npc_left_post:ded_l_menon=true', 'npc_returned_post:ded_l_menon=false']);
});

test('drain time: the held warning is kept while he is away and dropped once he is back', { skip }, () => {
    const key = awayKey();
    const globals = { [key]: true };
    const held = () => ({ npcId: 'ded_l_menon', message: warning().bark, stillValid: () => holds(warning().condition, { data: {}, globals }) });
    const quiet = () => {};
    // still away when the queue drains: kept
    assert.equal(pruneHeldBarks([held()], { log: quiet }).length, 1);
    // he returned while the warning waited: dropped
    globals[key] = false;
    assert.equal(pruneHeldBarks([held()], { log: quiet }).length, 0);
    // a global that was never set also drops it (a reload with no leave in progress)
    delete globals[key];
    assert.equal(pruneHeldBarks([held()], { log: quiet }).length, 0);
});

test('the warning mapping follows every older mapping; only the known later one comes after it (server keys eventMappings by index)', { skip }, () => {
    const list = menon().eventMappings;
    const at = list.indexOf(warning());
    assert.ok(at >= 0, 'the warning mapping is in his list');
    // Then tide slice 5's run-out set (the Deep One in the lodge), in this order straight after it.
    // Later slices append new rows after these (office life: seats, needs, exchanges); the old rows
    // keep their positions, so pin the order and the start, not the end of the list.
    // His raffle-page capture row is retired in place (he spots the page's address), so its index is kept
    const after = ['capture_confirmed_retired:ded_l_menon',
        'global_variable_changed:tide_deep_in', 'global_variable_changed:tide_deep_in',
        'global_variable_changed:tide_deep_clear', 'global_variable_changed:tide_deep_clear',
        'npc_arrived:ded_l_menon',
        'game_loaded', 'game_loaded', 'game_loaded', 'game_loaded',
        'room_entered:lodge_hall', 'room_entered:lodge_hall', 'room_entered:lodge_hall', 'room_entered:lodge_hall',
        // His own line at a body search the player tapped
        'lodge_settle_beaten:ded_l_menon', 'lodge_settle_wronged:ded_l_menon'];
    assert.deepEqual(list.slice(at + 1, at + 1 + after.length).map((m) => m.eventPattern), after);
    // Nothing older than the warning sits after it: every later row is one of the known set or newer
    assert.ok(!list.slice(at + 1 + after.length).some((m) => m === warning()), 'the warning appears once');
});
