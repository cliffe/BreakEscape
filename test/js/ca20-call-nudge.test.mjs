// ca20: Lorna's "ring me" text can sit in a hold (another toast, a call) after its mapping has fired. If the
// player rings her in that time, the text must be dropped, so each mapping's text carries skipIfGlobal.
// (The engine's own check, at delivery and when a held toast is released, is in e6-timed-message-gap.test.mjs.)
// Run with: node test/js/ca20-call-nudge.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderScenario, npcsOf } from './helpers/mapping-sim.mjs';

const { scenario, error } = renderScenario('ca20_remote_and_mobile_working');
const skip = error || false;

test('every "ring me" text from Lorna is dropped once her call has ended', { skip }, () => {
    const nudges = npcsOf(scenario).flatMap((n) => n.eventMappings || [])
        .filter((m) => m.setGlobal?.ca20_call_nudged === true && m.sendTimedMessage);
    assert.equal(nudges.length, 3, 'one for each order the player can finish the calls, the wifi and the drink in');
    for (const m of nudges) {
        assert.equal(m.sendTimedMessage.skipIfGlobal, 'ca20_call_ended');
        assert.ok(m.condition.includes('ca20_call_ended'), 'and is not scheduled after the call either');
    }
});
