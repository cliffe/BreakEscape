// ca20 "Later that day", laptop: leaving it unlocked must show as left, whether or not Kofi's
// chat was answered and whether or not the café day had already closed. The beat falls back on
// ca20_laptop_left_lit (world.fallbackGlobal / fallbackOption), on the card only, never in the
// saved recap; an explicit pick beats the flag.
// Run with: node test/js/ca20-laptop-debrief.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { renderScenario, makeSim, npcsOf, root } from './helpers/mapping-sim.mjs';
import { mistakeBeats, montageProps, worldChoices, worldSandboxRecap } from '../../public/break_escape/js/minigames/episode-runner/episode-model.js';

const { scenario, error } = renderScenario('ca20_remote_and_mobile_working');
const skip = error || false;
const ep = scenario?.social?.awarenessEpisode;
const LEFT = 'workstation_owner_left:player_laptop';

const lines = () => ep.strings.flipMontageByChoice.mind_laptop ?? ep.strings.flipMontageByChoice[beatId()];
const beatId = () => mistakeBeats(ep).find((b) => b.optionGlobal === 'ca20_laptop_pick').id;
const card = (g) => montageProps(ep, null, g).beats.find((b) => b.id === beatId());
const recapped = (g) => worldSandboxRecap(ep, g).some((r) => r.beat === beatId());
const zRows = () => npcsOf(scenario).find((n) => n.id === 'zainab_hussain').eventMappings;
// the event that records the laptop being picked up: the take_it row that is not the walk-away
const pickUpEvent = () => zRows().find((m) => m.setGlobal?.ca20_laptop_pick === 'take_it' && m.eventPattern !== LEFT).eventPattern;

async function day(done = false) {
    const sim = await makeSim(scenario, { delays: true });
    Object.assign(sim.globals, { ca20_cafe_open: true, ca20_cafe_done: done, ca20_in_cafe: true });
    return sim;
}
const walk = async (sim, locked) => {
    sim.globals.player_laptop_screen_locked = locked;
    await sim.fire(LEFT, { objectId: 'player_laptop', ownerId: 'player', screenLocked: locked, reason: 'walked_away' });
};
const pickUp = (sim) => sim.fire(pickUpEvent(), { objectId: 'player_laptop', itemId: 'player_laptop', id: 'player_laptop', screenLocked: sim.globals.player_laptop_screen_locked === true });

function assertLeft(g) {
    const b = card(g);
    assert.equal(b.line, lines().leave_it);
    assert.equal(b.taken, true);
    assert.ok(!recapped(g), 'the saved recap is as before: no laptop entry');
}
function assertTaken(g) {
    assert.equal(card(g).line, lines().take_it);
    assert.ok(!recapped(g));
}

test('card 1: left unlocked, Kofi\'s chat closed without answering', { skip }, async () => {
    const sim = await day();
    await walk(sim, false);
    await sim.fire('conversation_closed:cafe_barista', {});
    assert.equal(sim.globals.ca20_laptop_pick, '');
    assertLeft(sim.globals);
});

test('card 2: left unlocked, call still pending', { skip }, async () => {
    const sim = await day();
    sim.globals.ca20_call_due = true;
    await walk(sim, false);
    assertLeft(sim.globals);
});

test('card 3: left unlocked after the day has closed', { skip }, async () => {
    const sim = await day(true);
    await walk(sim, false);
    assertLeft(sim.globals);
});

test('cards 4 and 5: locked, or taken along, day open or closed', { skip }, async () => {
    for (const done of [false, true]) {
        const locked = await day(done);
        await walk(locked, true);
        assertTaken(locked.globals);
        const taken = await day(done);
        await pickUp(taken);
        assertTaken(taken.globals);
    }
});

test('left unlocked, then locked or packed after the day has closed: still left', { skip }, async () => {
    for (const then of [(sim) => walk(sim, true), pickUp]) {
        const sim = await day();
        await walk(sim, false);
        sim.globals.ca20_cafe_done = true;
        await then(sim);
        assert.equal(sim.globals.ca20_laptop_pick, '');
        assertLeft(sim.globals);
    }
});

test('never walked away: the unplayed line', { skip }, async () => {
    const sim = await day();
    const b = card(sim.globals);
    assert.equal(b.unplayed, true);
    assert.equal(b.line, ep.strings.flipMontageUnplayed[beatId()]);
    assert.ok(!recapped(sim.globals));
});

test('an explicit pick beats the flag; an explicit leave_it is still recapped', { skip }, () => {
    assertTaken({ ca20_laptop_pick: 'take_it', ca20_laptop_left_lit: true });
    const g = { ca20_laptop_pick: 'leave_it', ca20_laptop_left_lit: false };
    assert.equal(card(g).line, lines().leave_it);
    assert.ok(recapped(g));
});

test('the fallback needs the flag exactly true and a real option; a beat without the fields is unchanged', () => {
    const beat = (world) => ({ mistake: { beats: [{ id: 'b', world, options: [{ id: 'x', safe: false }] }] }, strings: { flipMontageUnplayed: { b: 'none' } } });
    const unplayed = (w, g) => montageProps(beat(w), null, g).beats[0].unplayed === true;
    const w = { optionGlobal: 'p', fallbackGlobal: 'f', fallbackOption: 'x' };
    assert.equal(unplayed(w, { f: true }), false);
    for (const f of [false, undefined, 'true', 1]) assert.equal(unplayed(w, { f }), true);
    assert.equal(unplayed({ ...w, fallbackOption: 'nope' }, { f: true }), true);
    assert.equal(unplayed({ optionGlobal: 'p' }, { f: true }), true);
    assert.deepEqual(worldChoices(beat(w), { f: true }), {});
});

test('no other CA episode uses the fallback fields', () => {
    const files = readdirSync(join(root, 'scenarios')).filter((d) => d.startsWith('ca'))
        .map((d) => join('scenarios', d, 'scenario.json.erb')).filter((f) => existsSync(join(root, f)));
    const r = spawnSync('ruby', ['tools/scenario_grep.rb', 'fallback(Global|Option)', ...files], { cwd: root, encoding: 'utf8' });
    const hits = r.stdout.trim().split('\n').map((l) => l.split(':')[0]);
    assert.deepEqual(hits, ['scenarios/ca20_remote_and_mobile_working/scenario.json.erb']);
});

test('a walk-away after the day has closed is recorded with no bark, chat or later reaction', { skip }, async () => {
    const reactions = (sim) => sim.fired.map((id) => { const [n, i] = id.split('#'); return { id, m: npcsOf(scenario).find((x) => x.id === n).eventMappings[Number(i)] }; })
        .filter(({ m }) => m.bark || m.targetKnot).map(({ id }) => id);
    for (const locked of [false, true]) {
        const sim = await day(true);
        await walk(sim, locked);
        await sim.tick();
        assert.deepEqual(reactions(sim), []);
        assert.equal(sim.pending.length, 0);
    }
});
