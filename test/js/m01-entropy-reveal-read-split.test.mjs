// m01: agent_0x99 answers the ENTROPY archive being read once, on one of five rows, by how the
// player got there: launched the attack, aborted it (after-abort call taken, or still waiting),
// confronted Derek with no device used, or none of those. Exactly one sendTimedMessage fires per route. Rows are found by their condition in the
// rendered scenario; the message text is not asserted (it is being rewritten).
// Run with: node test/js/m01-entropy-reveal-read-split.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderScenario, npcsOf, makeSim } from './helpers/mapping-sim.mjs';

const { scenario, error } = renderScenario('m01_first_contact');
assert.ok(scenario, `m01 renders: ${error}`);

const PATTERN = 'global_variable_changed:entropy_reveal_read';
const LAUNCHED = 'player_launched_attack';
const ABORTED = 'player_aborted_attack';

const rows = [];
const agent = npcsOf(scenario).find((n) => n.id === 'agent_0x99');
(agent.eventMappings || []).forEach((m, i) => {
    if (m.eventPattern === PATTERN && m.sendTimedMessage) rows.push({ id: `agent_0x99#${i}`, condition: m.condition });
});
const rowWhere = (re) => rows.filter((r) => re.test(r.condition));

/** Which row id a route should land on, found by what its condition tests. */
const ROUTES = [
    { name: 'launched the attack', seed: { [LAUNCHED]: true }, row: rowWhere(new RegExp(`globalVars\\.${LAUNCHED} === true`)) },
    { name: 'aborted the attack, call taken', seed: { [ABORTED]: true, m01_abort_call_done: true }, row: rowWhere(/aborted_attack === true.*m01_abort_call_done === true/) },
    { name: 'aborted the attack, call waiting', seed: { [ABORTED]: true }, row: rowWhere(/aborted_attack === true.*m01_abort_call_done !== true/) },
    { name: 'confronted Derek, no device used', seed: { derek_confronted: true }, row: rowWhere(/globalVars\.derek_confronted === true/) },
    { name: 'none of those', seed: {}, row: rowWhere(/^(?!.*derek_confronted === true)(?!.*(?:launched|aborted)_attack === true)/) },
];

test('the archive-read messages are five rows on agent_0x99, one per route', () => {
    assert.equal(rows.length, 5, `five timed-message rows: ${rows.map((r) => r.id)}`);
    for (const r of ROUTES) assert.equal(r.row.length, 1, `${r.name}: exactly one row selected by its condition`);
    assert.equal(new Set(ROUTES.map((r) => r.row[0].id)).size, 5, 'five different rows');
});

for (const route of ROUTES) {
    test(`archive read after: ${route.name}: exactly one agent_0x99 timed message, on its own row`, async () => {
        const sim = await makeSim(scenario, { delays: true });
        Object.assign(sim.globals, route.seed);
        await sim.set('entropy_reveal_read', true);
        await sim.tick();
        const ids = new Set(rows.map((r) => r.id));
        const fired = sim.fired.filter((id) => ids.has(id));
        assert.deepEqual(fired, [route.row[0].id], `${route.name}: fired ${fired}`);
    });
}
