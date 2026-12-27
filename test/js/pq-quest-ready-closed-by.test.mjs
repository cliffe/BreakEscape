// vish R1 m2: a quest whose closedBy global is true never offers the hand-in: syncQuestReady writes pq_<npc>_ready and
// pq_<npc>_early false at once, without asking the server, even when both steps are ticked and the item is held.
// Run with: node test/js/pq-quest-ready-closed-by.test.mjs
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

const NAME = 'pq_a_ready';
const HELD = [{ scenarioData: { id: 'tool_a', type: 'text_file' } }];
function setup({ globals, quest, post }) {
    const g = { ...globals };
    const scenario = { social: { deduction: { suspects: ['ded_x'], slots: [{ id: 'access', label: 'Access' }], profiles: [], clues: {}, tiers: [{ at: 0, label: 'Quiet' }], quests: { a: quest } } }, deductionCase: {} };
    globalThis.document = { body: { appendChild() {} }, createElement: () => ({ setAttribute() {}, style: {}, remove() {} }) };
    globalThis.window = {
        gameState: { globalVariables: g }, gameScenario: scenario, inventory: { items: HELD },
        addEventListener() {}, removeEventListener() {},
        stateSync: { nextClientTs() { return 1; }, applyServerWrites() {}, sync() {}, async syncConfirmed() { return true; } }
    };
    const calls = [];
    const rt = RT.installDeductionRuntime({ scenario, dispatcher: { on() {}, off() {}, emit() {} }, api: { post: (...a) => { calls.push(a); return post(...a); } }, idleMs: 20, pollMs: 5, questReadyMs: 60 });
    return { rt, g, calls };
}
const allDone = async () => ({ steps: { a: [true, true] } });
const quest = { ask: 'x', item: 'tool_a', closedBy: 'a_gone', closedText: 'A has gone.' };

test('closedBy true: ready and early go false, with both steps ticked and the item held', async () => {
    const r = setup({ globals: { a_gone: true, [NAME]: true, pq_a_early: true }, quest, post: allDone });
    assert.equal(await r.rt.syncQuestReady('a'), false);
    assert.equal(r.g[NAME], false, 'the hand-in choice is hidden');
    assert.equal(r.g.pq_a_early, false, 'no "a step is still open" line either');
    assert.equal(r.calls.filter(([p]) => String(p).includes('quest_steps')).length, 0, 'no server round trip needed');
    r.rt.uninstall();
});

test('closedBy true on a quest with no item writes ready false and no early flag', async () => {
    const r = setup({ globals: { a_gone: true, [NAME]: true }, quest: { ask: 'x', closedBy: 'a_gone', closedText: 'A has gone.' }, post: allDone });
    assert.equal(await r.rt.syncQuestReady('a'), false);
    assert.equal(r.g[NAME], false);
    assert.ok(!('pq_a_early' in r.g), 'a talk quest has no early flag');
    r.rt.uninstall();
});

test('closedBy false, absent or not strictly true: ready follows the ticks as before', async () => {
    for (const globals of [{ a_gone: false }, {}, { a_gone: 'true' }]) {
        const r = setup({ globals: { ...globals, [NAME]: false }, quest, post: allDone });
        const got = await r.rt.syncQuestReady('a');
        assert.equal(got, true, `${JSON.stringify(globals)} calls=${JSON.stringify(r.calls)}`);
        assert.equal(r.g[NAME], true);
        r.rt.uninstall();
    }
});
