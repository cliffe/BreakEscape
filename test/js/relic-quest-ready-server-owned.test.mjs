// Live fault (TOPIC_LIVE_B F6): pq_cole_ready went true when the bell reached the bag, then false the moment Cole's chat
// opened, so "I found it." was never offered. The chat runs syncQuestReady before the story loads; for a relic errand the
// server answers quest_steps with [] (deduction_quests.rb: no authored steps) and the page recounted ready = false over
// the server's value. pq_<s>_ready of a relic errand belongs to the server (RelicQuests#sync_relic_ready_globals!).
// Run with: node test/js/relic-quest-ready-server-owned.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};
const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (p) => readFileSync(join(js, p), 'utf8');
globalThis.window = { gameState: { globalVariables: {} } };
globalThis.document = { querySelector: () => null };
const writerUrl = dataUrl(read('systems/global-writer.js'));
const evalUrl = dataUrl(read('systems/social-deduction.js'));
const stringsUrl = dataUrl(read('systems/deduction-strings.js'));
const idleUrl = dataUrl(read('systems/player-idle.js'));
const intelUrl = dataUrl(read('systems/social-intel.js').split("'./global-writer.js'").join(`'${writerUrl}'`));
const RT = await import(dataUrl(read('systems/deduction-runtime.js')
    .split("'./body-search.js'").join(`'${dataUrl(read('systems/body-search.js'))}'`)
    .split("'./social-deduction.js'").join(`'${evalUrl}'`)
    .split("'./deduction-strings.js'").join(`'${stringsUrl}'`)
    .split("'./player-idle.js'").join(`'${idleUrl}'`)
    .split("'./global-writer.js'").join(`'${writerUrl}'`)
    .split("'./social-intel.js'").join(`'${intelUrl}'`)));

// The served quests view of test_topic_clues (PUBLIC_QUEST_KEYS): Ash's item errand and Cole's relic errand.
const QUESTS = {
    ash: { title: "Ash's flask", want: 'Ash wants the flask.', room: 'tc_store', item: 'tc_flask', stepLabels: ['Find the flask', 'Read the door log'] },
    cole: { title: "Cole's keepsake", want: 'Cole wants something back.', relic: true }
};
function setup({ globals, items, steps }) {
    const g = { ...globals };
    const scenario = { social: { deduction: { suspects: ['ash', 'cole'], slots: [], profiles: [], clues: {}, tiers: [{ at: 0, label: 'Quiet' }], quests: QUESTS } }, deductionCase: {} };
    globalThis.document = { body: { appendChild() {} }, createElement: () => ({ setAttribute() {}, style: {}, remove() {} }) };
    globalThis.window = {
        gameState: { globalVariables: g }, gameScenario: scenario, inventory: { items },
        addEventListener() {}, removeEventListener() {},
        stateSync: { nextClientTs() { return 1; }, applyServerWrites() {}, sync() {}, async syncConfirmed() { return true; } }
    };
    // The server's quest_steps answer as games_controller renders it: a relic errand with no steps answers [].
    const post = async (path) => (String(path).includes('quest_steps') ? { steps } : {});
    const rt = RT.installDeductionRuntime({ scenario, dispatcher: { on() {}, off() {}, emit() {} }, api: { post }, idleMs: 20, pollMs: 5, questReadyMs: 200 });
    return { rt, g };
}
const BELL = { scenarioData: { id: 'relic_bell', type: 'relic', name: 'Small brass bell' } };
const MASK = { scenarioData: { id: 'relic_mask', type: 'relic', name: 'Diving mask' } };

// The server writes true for the wanted relic held (alone or beside a decoy) and false for a decoy alone
// (relic_quest_test.rb proves those three); the chat must leave whichever it wrote.
for (const [label, items, server] of [['the right relic alone', [BELL], true], ['a decoy alone', [MASK], false], ['the right relic and a decoy', [BELL, MASK], true]]) {
    test(`relic errand, ${label}: opening the chat keeps the server's pq_cole_ready (${server})`, async () => {
        const r = setup({ globals: { pq_cole_ready: server, pq_cole_wants: 'key_bells' }, items, steps: { ash: [false, false], cole: [] } });
        assert.equal(await r.rt.syncQuestReady('cole'), server);
        assert.equal(r.g.pq_cole_ready, server, 'the page wrote over a server-owned value');
        assert.ok(!('pq_cole_early' in r.g), 'a relic errand has no early flag');
        r.rt.uninstall();
    });
}

test('an item errand still follows the ticks and the bag, as before', async () => {
    const flask = { scenarioData: { id: 'tc_flask', type: 'flask' } };
    const r = setup({ globals: { pq_ash_ready: false }, items: [flask], steps: { ash: [true, true], cole: [] } });
    assert.equal(await r.rt.syncQuestReady('ash'), true);
    assert.equal(r.g.pq_ash_ready, true);
    r.rt.uninstall();
});
