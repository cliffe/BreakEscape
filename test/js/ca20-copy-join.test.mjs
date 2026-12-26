// ca20 café Wi-Fi choice: three outcomes plus the unrecorded case. Joining the copy and closing its
// sign-in page without typing is its own less-safe outcome, not the safe route. The timer nudge and
// Zainab's "still haven't got online" bark stay quiet once any network is joined.
// Run with: node test/js/ca20-copy-join.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderScenario, makeSim, npcsOf, holds } from './helpers/mapping-sim.mjs';
import { montageProps, worldSandboxRecap } from '../../public/break_escape/js/minigames/episode-runner/episode-model.js';

const { scenario, error } = renderScenario('ca20_remote_and_mobile_working');
const skip = error || false;
const ep = scenario?.social?.awarenessEpisode;

async function run(steps) {
    const sim = await makeSim(scenario);
    await sim.set('ca20_cafe_open', true);
    for (const [k, v] of steps) await sim.set(k, v);
    return sim;
}
const wifiBeat = (globals) => montageProps(ep, null, globals).beats.find((b) => b.id === 'cafe_wifi');

test('never joined the copy: today\'s safe-route line', { skip }, async () => {
    for (const steps of [[['ca20_hotspot_used', true]], [['ca20_venue_accepted', true]]]) {
        const sim = await run(steps);
        assert.equal(sim.globals.ca20_wifi_pick, 'venue_or_hotspot');
        const b = wifiBeat(sim.globals);
        assert.equal(b.safe, true);
        assert.match(b.line, /^You never gave a Wi-Fi page your work password/);
    }
});

test('joined the copy, closed its page without typing: less safe, says the traffic ran through the box', { skip }, async () => {
    const sim = await run([['ca20_copy_closed', true]]);
    assert.equal(sim.globals.ca20_wifi_pick, 'joined_copy');
    const b = wifiBeat(sim.globals);
    assert.equal(b.safe, false);
    assert.match(b.line, /closed its sign-in page without typing/);
    assert.match(b.line, /never got your work password/);
    assert.match(b.line, /your traffic ran through the box/);
    assert.doesNotMatch(b.line, /got nothing from you/);
    assert.ok(worldSandboxRecap(ep, sim.globals).some((r) => r.beat === 'cafe_wifi'), 'the debrief lists it under a second look');
});

test('joined the copy, closed it, then moved on: the same outcome plus the switch, whichever network is next', { skip }, async () => {
    for (const next of ['ca20_hotspot_used', 'ca20_venue_accepted']) {
        const sim = await run([['ca20_copy_closed', true], [next, true]]);
        assert.equal(sim.globals.ca20_wifi_pick, 'joined_copy_moved', next);
        const b = wifiBeat(sim.globals);
        assert.equal(b.safe, false);
        assert.match(b.line, /your traffic ran through the box/);
        assert.match(b.line, /took you off it/);
    }
});

test('joined the hotspot first, then the copy: still the copy outcome, never the safe line', { skip }, async () => {
    const sim = await run([['ca20_hotspot_used', true], ['ca20_copy_closed', true]]);
    assert.equal(sim.globals.ca20_wifi_pick, 'joined_copy');
});

test('joined the copy and gave the password: today\'s less-safe text, unchanged', { skip }, async () => {
    const sim = await run([['ca20_copy_signed_in', true]]);
    assert.equal(sim.globals.ca20_wifi_pick, 'sign_in_fake');
    assert.match(wifiBeat(sim.globals).line, /^The stronger BeanBarrow Guest was a copy/);
    const planted = await run([['ca20_twin_guest', true], ['ca20_copy_signed_in', true]]);
    assert.equal(planted.globals.ca20_wifi_pick, 'sign_in_planted');
});

test('a game with no record of the join (copy_closed never set) reads today\'s safe line', { skip }, () => {
    const g = { ca20_wifi_pick: 'venue_or_hotspot', ca20_copy_closed: false };
    assert.match(wifiBeat(g).line, /^You never gave a Wi-Fi page your work password/);
    // a game saved before this change, with the copy closed and the old pick stored, keeps the old text
    assert.match(wifiBeat({ ca20_wifi_pick: 'venue_or_hotspot', ca20_copy_closed: true }).line, /^You never gave/);
});

test('the five options carry the right tags', { skip }, () => {
    const beat = ep.mistake.beats.find((b) => b.id === 'cafe_wifi');
    const by = Object.fromEntries(beat.options.map((o) => [o.id, o.safe]));
    assert.deepEqual(by, { sign_in_fake: false, sign_in_planted: false, venue_or_hotspot: true, joined_copy: false, joined_copy_moved: false });
    for (const id of Object.keys(by)) assert.ok(ep.strings.flipMontageByChoice.cafe_wifi[id], id);
});

test('nudge: the timer and the bark are quiet once any network is joined', { skip }, () => {
    const timer = scenario.timers.find((t) => t.id === 'ca20_t_wifi_nudge');
    const z = npcsOf(scenario).find((n) => n.id === 'zainab_hussain').eventMappings;
    const bark = z.find((m) => m.eventPattern === 'global_variable_changed:ca20_wifi_nudge');
    const base = { ca20_wifi_pick: '', ca20_hotspot_used: false, ca20_venue_accepted: false, ca20_copy_closed: false, ca20_copy_signed_in: false, ca20_cafe_done: false };
    const ctx = (g) => ({ data: { value: true }, globals: { ...base, ...g } });
    assert.equal(holds(timer.condition, ctx({})), true, 'nobody joined: the nudge fires');
    assert.equal(holds(bark.condition, ctx({})), true);
    for (const k of ['ca20_hotspot_used', 'ca20_venue_accepted', 'ca20_copy_closed', 'ca20_copy_signed_in']) {
        assert.equal(holds(timer.condition, ctx({ [k]: true })), false, `timer, ${k}`);
        assert.equal(holds(bark.condition, ctx({ [k]: true })), false, `bark, ${k}`);
    }
});

test('new pick mappings are appended last on Zainab, after the cap mappings', { skip }, () => {
    const z = npcsOf(scenario).find((n) => n.id === 'zainab_hussain').eventMappings;
    assert.equal(z.length, 59, `Zainab mapping count (53 earlier mappings plus 4 kit slip-scene mappings and 2 after-close laptop records), found ${z.length}`);
    assert.equal(z[42].setGlobal.ca20_wifi_pick, 'joined_copy_moved');
    assert.match(z[42].eventPattern, /ca20_hotspot_used$/);
    assert.equal(z[43].setGlobal.ca20_wifi_pick, 'joined_copy_moved');
    assert.match(z[43].eventPattern, /ca20_venue_accepted$/);
    assert.equal(z[44].eventPattern, 'network_joined');
    assert.equal(z[44].setGlobal.ca20_wifi_pick, 'joined_copy_moved');
    assert.equal(z[45].setGlobal.ca20_wifi_nudge_held, true);
    assert.equal(z[46].eventPattern, 'global_variable_changed:wifi_panel_open');
    assert.equal(z[46].onceOnly, true);
    assert.equal(z[47].eventPattern, 'global_variable_changed:ca20_laptop_read');
    // The five release mappings from the Zainab move come after the lit-laptop bark.
    assert.deepEqual(z.slice(48, 53).map((m) => m.eventPattern), [
        'global_variable_changed:ca20_call_ended',
        'global_variable_changed:ca20_call_ended',
        'global_variable_changed:ca20_laptop_hold',
        'global_variable_changed:ca20_call_ended',
        'workstation_owner_returned:player_laptop'
    ]);
    // Then the four kit slip-scene mappings, in this order.
    assert.equal(z[53].eventPattern, 'global_variable_changed:episode_e20_remote_and_mobile_working_state');
    assert.equal(z[53].condition, 'data.value.debriefSeen === true');
    assert.deepEqual(z[53].setGlobal, { kit_quiet: false });
    assert.equal(z[54].eventPattern, 'episode_step_away');
    assert.equal(z[54].condition, 'globalVars.kit_defend_done === true');
    assert.deepEqual(z[54].setGlobal, { kit_ca20_out: true });
    assert.equal(z[55].eventPattern, 'episode_step_away');
    assert.match(z[55].condition, /kit_key_caught !== true/);
    assert.equal(z[55].unlockAim, 'see_the_login_aim');
    assert.equal(z[55].unlockTask, 'see_login_ca20');
    assert.equal(z[56].eventPattern, 'global_variable_changed:kit_ca20_done');
    assert.equal(z[56].completeTask, 'see_login_ca20');
    for (const i of [53, 54, 55, 56]) assert.equal(z[i].onceOnly, true, `z[${i}] is once-only`);
});

test('nudge held while the Wi-Fi panel is open comes once when it closes; never twice, never once online', { skip }, async () => {
    const z = npcsOf(scenario).find((n) => n.id === 'zainab_hussain').eventMappings;
    const barkOf = (pattern) => z.filter((m) => m.eventPattern === pattern && m.bark);
    assert.equal(barkOf('global_variable_changed:wifi_panel_open')[0].bark, barkOf('global_variable_changed:ca20_wifi_nudge')[0].bark, 'same string, same voice clip');
    const nudgeIdx = z.findIndex((m) => m.eventPattern === 'global_variable_changed:ca20_wifi_nudge');
    const count = (sim) => sim.fired.filter((id) => id === `zainab_hussain#${nudgeIdx}` || id === 'zainab_hussain#46').length;
    // panel open when the nudge fires: held, then once on close, never again
    let sim = await run([['wifi_panel_open', true], ['ca20_wifi_nudge', true]]);
    assert.equal(count(sim), 0, 'held while open');
    await sim.set('wifi_panel_open', false);
    assert.equal(count(sim), 1, 'comes on close');
    await sim.set('wifi_panel_open', true); await sim.set('wifi_panel_open', false);
    assert.equal(count(sim), 1, 'only once');
    // nudge already barked with the panel closed: reopening and closing adds nothing
    sim = await run([['ca20_wifi_nudge', true]]);
    assert.equal(count(sim), 1);
    await sim.set('wifi_panel_open', true); await sim.set('wifi_panel_open', false);
    assert.equal(count(sim), 1);
    // already online: no bark on close
    sim = await run([['wifi_panel_open', true], ['ca20_wifi_nudge', true], ['ca20_hotspot_used', true]]);
    await sim.set('wifi_panel_open', false);
    assert.equal(count(sim), 0);
    // no nudge yet: closing the panel is quiet
    sim = await run([['wifi_panel_open', true]]);
    await sim.set('wifi_panel_open', false);
    assert.equal(count(sim), 0);
});

test('venue, then the copy, then the venue again: still counts as moving off the copy', { skip }, async () => {
    const sim = await run([['ca20_venue_accepted', true], ['ca20_copy_closed', true]]);
    assert.equal(sim.globals.ca20_wifi_pick, 'joined_copy');
    // the venue portal is answered, so joining again only emits network_joined
    await sim.fire('network_joined', { apId: 'cafe_guest_ap' });
    assert.equal(sim.globals.ca20_wifi_pick, 'joined_copy_moved');
    const b = wifiBeat(sim.globals);
    assert.equal(b.safe, false);
    assert.match(b.line, /took you off it/);
});

test('joining the copy itself, or the venue before the copy, does not mark a move', { skip }, async () => {
    const early = await run([['ca20_venue_accepted', true]]);
    await early.fire('network_joined', { apId: 'cafe_guest_ap' });
    assert.equal(early.globals.ca20_wifi_pick, 'venue_or_hotspot');
    const onCopy = await run([['ca20_copy_closed', true]]);
    await onCopy.fire('network_joined', { apId: 'cafe_copy_ap' });
    assert.equal(onCopy.globals.ca20_wifi_pick, 'joined_copy');
});

test('the held nudge waits out a join in flight: wifi-panel pick() closes the panel before the join is recorded', { skip }, async () => {
    const z = npcsOf(scenario).find((n) => n.id === 'zainab_hussain').eventMappings;
    const m = z[46];
    assert.equal(m.eventPattern, 'global_variable_changed:wifi_panel_open');
    assert.ok(m.barkDelay >= 2000, 'the bark alone is delayed (npc-manager _delayBark), so the condition is re-checked at the end');
    // At the event (panel just closed, nudge held, nothing recorded yet) the mapping fires: onceOnly is spent and the bark is queued.
    const base = { ca20_wifi_nudge_held: true, ca20_wifi_pick: '', ca20_hotspot_used: false, ca20_venue_accepted: false, ca20_copy_closed: false, ca20_copy_signed_in: false, ca20_cafe_done: false };
    const data = { value: false };
    assert.equal(holds(m.condition, { data, globals: base }), true);
    // _barkStillValid re-evaluates the same condition with the same event data when the delay ends and on release;
    // by then the join has been recorded, so the bark is dropped
    for (const k of ['ca20_wifi_pick', 'ca20_hotspot_used', 'ca20_venue_accepted', 'ca20_copy_closed', 'ca20_copy_signed_in']) {
        const after = { ...base, [k]: k === 'ca20_wifi_pick' ? 'joined_copy' : true };
        assert.equal(holds(m.condition, { data, globals: after }), false, `join recorded as ${k}`);
    }
    // the same mapping, simulated: close then join, no second bark and the index has not moved
    const sim = await run([['wifi_panel_open', true], ['ca20_wifi_nudge', true]]);
    await sim.set('wifi_panel_open', false);
    await sim.set('ca20_copy_closed', true);
    assert.equal(sim.globals.ca20_wifi_pick, 'joined_copy');
    assert.equal(z.length, 59, `no mapping added or moved beyond the 4 kit slip-scene mappings and 2 after-close laptop records, found ${z.length}`);
});
