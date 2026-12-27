// PQ S8 U3: syncQuestReady flushes the client's unsaved sync_state before asking the server for the quest steps (steps that
// ride on sync_state, such as talked, are only known after a sync). A failing or slow sync never stops the chat opening.
// Aims: fun with minimal friction; the hand-in appears when it can land; nothing is given away.
// Run with: node test/js/pq-quest-ready-flushes-sync.test.mjs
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

const SC = { social: { deduction: { suspects: ['ded_x'], slots: [{ id: 'access', label: 'Access' }], profiles: [], clues: {}, tiers: [{ at: 0, label: 'Quiet' }], quests: { a: { ask: 'x' } } } }, deductionCase: {} };
function setup({ sync, post, questReadyMs = 200 }) {
    const g = { pq_a_ready: false };
    globalThis.document = { body: { appendChild() {} }, createElement: () => ({ setAttribute() {}, style: {}, remove() {} }) };
    globalThis.window = {
        gameState: { globalVariables: g }, gameScenario: SC, inventory: { items: [] },
        addEventListener() {}, removeEventListener() {},
        stateSync: { nextClientTs() { return 1; }, applyServerWrites() {}, async syncConfirmed() { return true; }, sync }
    };
    const rt = RT.installDeductionRuntime({ scenario: SC, dispatcher: { on() {}, off() {}, emit() {} }, api: { post }, idleMs: 20, pollMs: 5, questReadyMs });
    return { g, rt };
}

test('the sync runs and finishes before quest_steps is asked', async () => {
    const order = [];
    const { g, rt } = setup({
        sync: () => new Promise((r) => setTimeout(() => { order.push('sync-done'); r(true); }, 10)),
        post: async () => { order.push('quest_steps'); return { steps: { a: [true, true] } }; }
    });
    assert.equal(await rt.syncQuestReady('a'), true);
    assert.deepEqual(order, ['sync-done', 'quest_steps']);
    assert.equal(g.pq_a_ready, true);
    rt.uninstall();
});

test('a sync that throws does not stop the ask', async () => {
    // only the first sync (the flush) fails: the runtime's own later syncs, when it writes the flag, succeed
    let calls = 0;
    const { g, rt } = setup({ sync: () => (calls++ ? Promise.resolve(true) : Promise.reject(new Error('net'))), post: async () => ({ steps: { a: [true, true] } }) });
    assert.equal(await rt.syncQuestReady('a'), true);
    assert.equal(g.pq_a_ready, true);
    rt.uninstall();
});

test('a sync that hangs still lets the chat open within the questReadyMs cap, flag unchanged', async () => {
    let asked = false;
    const { g, rt } = setup({ sync: () => new Promise(() => {}), post: async () => { asked = true; return { steps: { a: [true, true] } }; }, questReadyMs: 60 });
    const t0 = Date.now();
    const r = await rt.syncQuestReady('a');
    const took = Date.now() - t0;
    assert.equal(r, false, 'the flag keeps its old value');
    assert.equal(g.pq_a_ready, false);
    assert.equal(asked, false, 'quest_steps waits behind the hung sync');
    assert.ok(took >= 50 && took < 400, `opened at the cap (${took} ms)`);
    rt.uninstall();
});

test('no sync_state bridge at all: the ask still runs', async () => {
    const { g, rt } = setup({ sync: undefined, post: async () => ({ steps: { a: [true, true] } }) });
    delete window.stateSync.sync;
    assert.equal(await rt.syncQuestReady('a'), true);
    assert.equal(g.pq_a_ready, true);
    rt.uninstall();
});
