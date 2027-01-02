// An inf_* change that arrives by state sync: the real StateSync.applyServerWrites, the real global writer and
// dispatcher, and the real deduction runtime. One clue_influence_changed per change, with `why` from the block.
// Run with: node test/js/influence-sync-view.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, cpSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
// The whole engine, as .js modules in a folder that says they are modules
const dir = mkdtempSync(join(tmpdir(), 'influence-sync-'));
cpSync(js, dir, { recursive: true });
writeFileSync(join(dir, 'package.json'), '{"type":"module"}');

for (const k of ['log', 'info', 'debug']) console[k] = () => {};
globalThis.window = { breakEscapeConfig: { gameId: 1, apiBasePath: '/games/1', csrfToken: 't' }, addEventListener() {}, removeEventListener() {} };
const load = (name) => import(pathToFileURL(join(dir, name)).href);
const { StateSync } = await load('state-sync.js');
const { writeGlobal } = await load('systems/global-writer.js');
const { default: Dispatcher } = await load('systems/npc-events.js');
const RT = await load('systems/deduction-runtime.js');

const person = (have, last = null) => ({ have, raised: { find: false, moment: false, favour: 'none' }, last });

function setup({ post = async () => ({}) } = {}) {
    const dispatcher = new Dispatcher();
    const scenario = {
        social: {
            people: [{ id: 'a', name: 'Ann' }, { id: 'b', name: 'Bo' }],
            deduction: {
                suspects: ['a', 'b'],
                topicClues: { asked: [], askCount: {}, influence: { cost: { other: 1, self: 2 }, people: { a: person(1), b: person(2) } } }
            }
        }
    };
    Object.assign(window, {
        gameState: { globalVariables: { inf_a: 1, inf_b: 2 } },
        gameScenario: scenario,
        eventDispatcher: dispatcher,
        npcConversationStateManager: { isGlobalVariable: () => true, broadcastGlobalVariableChange() {} }
    });
    const rt = RT.installDeductionRuntime({ scenario, dispatcher, api: { post } });
    const sync = new StateSync();
    sync.writeGlobal = writeGlobal;
    window.stateSync = sync;
    sync.sync = async () => {};
    const events = [];
    dispatcher.on('clue_influence_changed', (e) => events.push([e, rt.influenceOf(e.suspect)]));
    return { rt, sync, events, scenario };
}
const raised = { find: false, moment: false, favour: 'done' };
const answer = (have, last) => ({
    success: true,
    serverGlobals: { inf_a: have },
    influenceView: { cost: { other: 1, self: 2 }, favour: 2, people: { a: { have, raised, last }, b: person(2) } }
});

test('a sync answer gives one event, with why from last and raised already up to date', () => {
    const t = setup();
    t.sync.applyServerWrites(answer(3, 'favour'), 10);
    assert.deepEqual(t.events.map(([e]) => e), [{ suspect: 'a', from: 1, to: 3, delta: 2, why: 'favour' }]);
    assert.deepEqual(t.events[0][1].raised, raised);
    assert.equal(t.events[0][1].have, 3);
    assert.equal(t.scenario.social.deduction.topicClues.influence.people.a.last, 'favour');
    t.rt.uninstall();
});

test('an older answer that lands late changes neither the number nor the marks, and says nothing', () => {
    const t = setup();
    t.sync.applyServerWrites(answer(3, 'favour'), 10);
    const old = answer(0, 'caught');
    old.influenceView.people.a.raised = { find: false, moment: false, favour: 'open' };
    t.sync.applyServerWrites(old, 5);
    assert.equal(t.events.length, 1);
    assert.equal(t.rt.influenceOf('a').have, 3);
    assert.deepEqual(t.rt.influenceOf('a').raised, raised);
    assert.equal(t.scenario.social.deduction.topicClues.influence.people.a.last, 'favour');
    t.rt.uninstall();
});

test('an ask refused for influence corrects the stale number quietly, and it stays corrected', async () => {
    const replies = [{ asked: false, reason: 'influence', need: 1, have: 0 }, { asked: false, reason: 'closed' }];
    const t = setup({ post: async () => replies.shift() });
    const refused = await t.rt.ask({ speaker: 'a', about: 'b', topic: 'location', channel: 'person' });
    assert.deepEqual(refused, { ok: false, reason: 'influence', need: 1, have: 0 });
    assert.equal(t.rt.influenceOf('a').have, 0);
    assert.equal(window.gameState.globalVariables.inf_a, 0);
    assert.equal(t.sync.confirmed.globalVariables.inf_a, '0', 'held as the server\'s value, so never sent back');

    await t.rt.ask({ speaker: 'a', about: 'b', topic: 'location', channel: 'person' });
    assert.equal(t.rt.influenceOf('a').have, 0);
    assert.equal(t.rt.influenceOf('b').have, 2);
    assert.deepEqual(t.events, []);
    t.rt.uninstall();
});
