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

test('hanging up on Lorna leaves the call owed, and never undoes a code already read out', { skip }, () => {
    const lorna = npcsOf(scenario).find((n) => n.id === 'lorna_easton');
    const hungUp = lorna.eventMappings.filter((m) => m.eventPattern === 'phone_call_hung_up:lorna_easton');
    const fires = (globalVars) => hungUp.filter((m) => new Function('globalVars', `return ${m.condition};`)(globalVars))
        .map((m) => m.setGlobal);
    // Owed sends "Call back" to the callback knot, as for a missed or declined call
    const missed = lorna.eventMappings.find((m) => m.eventPattern === 'phone_call_missed:lorna_easton');
    assert.deepEqual(fires({ ca20_call_ended: false, ca20_call_code_given: false }), [missed.setGlobal]);
    assert.deepEqual(fires({ ca20_call_ended: false, ca20_call_code_given: true }), [{ ca20_call_ended: true }]);
    assert.deepEqual(fires({ ca20_call_ended: true, ca20_call_code_given: true }), []);
    assert.ok(hungUp.every((m) => !m.onceOnly), 'a second hang-up counts too');
});
