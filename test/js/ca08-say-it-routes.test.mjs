// Look-up discoverability, slice 3b, ca08: "Say it to Anjali Rao" is completed only when the
// rehearsal ink sets kit_ca08_said before kit_ca08_reported, and skipped when the kiosk's Skip
// writes reported alone. Run with: node test/js/ca08-say-it-routes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderScenario, makeSim, npcsOf, root } from './helpers/mapping-sim.mjs';

const { scenario, error } = renderScenario('ca08_after_the_click');
const skip = error || false;
const ep = scenario?.social?.awarenessEpisode;
const T = 'say_it_to_anjali';

test('beat data: say_it is practice with its labels', { skip }, () => {
    const b = ep.stepAways.find((x) => x.id === 'say_it');
    assert.equal(b.role, 'practice');
    assert.equal(ep.strings.worldBeatGo, 'Go to Anjali');
    assert.equal(ep.strings.worldBeatSkip, 'Skip this part');
    assert.equal(ep.strings.worldBeatBack, "I'm done with Anjali");
    assert.ok(ep.strings.worldBeatTime);
    assert.match(ep.strings.worldBeatWaiting, /I'm done with Anjali/);
    assert.equal(scenario.globalVariables.kit_ca08_said, false);
});

test('ink sets said on the line before reported', () => {
    const ink = readFileSync(`${root}/scenarios/ca08_after_the_click/ink/anjali_rao.ink`, 'utf8');
    assert.match(ink, /^VAR kit_ca08_said = false$/m);
    assert.match(ink, /~ kit_ca08_said = true\n~ kit_ca08_reported = true\n/);
    const json = readFileSync(`${root}/scenarios/ca08_after_the_click/ink/anjali_rao.json`, 'utf8');
    assert.ok(json.indexOf('kit_ca08_said') > 0);
});

test('mappings: completion needs said (same index), skip mapping is last on Anjali', { skip }, () => {
    const a = npcsOf(scenario).find((x) => x.id === 'anjali_rao').eventMappings;
    const done = a.find((m) => m.completeTask === T);
    assert.match(done.condition, /globalVars\.kit_ca08_said === true/);
    const last = a[a.length - 1];
    assert.equal(last.eventPattern, 'global_variable_changed:kit_ca08_reported');
    assert.equal(last.skipTask, T);
    assert.match(last.condition, /!globalVars\.kit_ca08_said/);
    assert.equal(a.indexOf(done), a.length - 2, 'completion mapping keeps its index');
});

const routes = {
    'skip (Carry on writes reported alone)': [async (s) => { await s.set('kit_ca08_reported', true); }, 'skipped'],
    'go and finish (ink sets said, then reported)': [async (s) => { await s.set('kit_ca08_said', true); await s.set('kit_ca08_reported', true); }, 'completed'],
    'go, then Back on the waiting card (reported alone)': [async (s) => { await s.fire('episode_world_beat', { beatId: 'say_it' }); await s.set('kit_ca08_reported', true); }, 'skipped'],
    'go and leave early (no rehearsal, reported alone)': [async (s) => { await s.fire('episode_world_beat', { beatId: 'say_it' }); await s.set('kit_ca08_reported', true); }, 'skipped'],
};
for (const [name, [run, want]] of Object.entries(routes)) {
    test(`route: ${name}`, { skip }, async () => {
        const sim = await makeSim(scenario);
        await run(sim);
        assert.equal(sim.status(T), want);
        assert.deepEqual(sim.open(), [], 'nothing open (the task is required, so it never shows in the warning)');
    });
}
