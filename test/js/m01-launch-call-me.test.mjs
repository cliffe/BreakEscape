// m01: with Derek dealt with and the archive unread, HaX's text names the archive and
// stops there. Calling is not the next step, so neither text asks for a call.
// Run with: node test/js/m01-launch-call-me.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderScenario, makeSim, npcsOf } from './helpers/mapping-sim.mjs';

const quiet = { log: console.log, warn: console.warn };
console.log = () => {};
console.warn = () => {};

const { scenario, error } = renderScenario('m01_first_contact');
assert.ok(scenario, `m01 renders: ${error}`);
const rows = npcsOf(scenario).find((n) => n.id === 'agent_0x99').eventMappings;

for (const [name, choice, opening] of [
    ['surrender', 'surrender', "Derek's dealt with."],
    ['arrest', 'arrest', "Derek's in custody."],
]) {
    test(`${name}, archive unread: the text points at the archive and asks for no call`, async () => {
        const sim = await makeSim(scenario);
        await sim.set('final_choice', choice);
        await sim.set('derek_confronted', true);
        const said = sim.fired.filter((id) => id.startsWith('agent_0x99#'))
            .map((id) => rows[Number(id.split('#')[1])].sendTimedMessage?.message).filter(Boolean);
        assert.deepEqual(said, [`${opening} You still need to access the ENTROPY encrypted archive in the server room: the full picture is in there.`]);
    });
}

test.after(() => { console.log = quiet.log; console.warn = quiet.warn; });
