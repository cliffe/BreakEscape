// ca20 "Later that day", Lorna's call left unfinished: nobody chose it, so the flip card and the
// debrief recap carry the option's `unfinished` marker instead of wording it as the learner's call.
// Run with: node test/js/ca20-unfinished-call.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderScenario } from './helpers/mapping-sim.mjs';
import { montageProps, worldSandboxRecap } from '../../public/break_escape/js/minigames/episode-runner/episode-model.js';

const { scenario, error } = renderScenario('ca20_remote_and_mobile_working');
const skip = error || false;
const ep = scenario?.social?.awarenessEpisode;
const card = (pick) => montageProps(ep, null, { ca20_call_pick: pick }).beats.find((b) => b.id === 'cafe_call');
const recap = (pick) => worldSandboxRecap(ep, { ca20_call_pick: pick }).find((r) => r.beat === 'cafe_call');

test('an unfinished call is marked unfinished on the card and in the recap', { skip }, () => {
    assert.equal(card('unfinished').unfinished, true);
    assert.equal(card('unfinished').taken, true);
    assert.equal(recap('unfinished').unfinished, true);
});

test('a call the learner did make carries no marker', { skip }, () => {
    for (const pick of ['read_it_out', 'rang_back_cafe', 'call_back']) assert.equal(card(pick).unfinished, undefined);
    assert.equal(recap('read_it_out').unfinished, undefined);
});
