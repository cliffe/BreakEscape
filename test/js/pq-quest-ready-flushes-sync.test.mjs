// PQ S8 U3: syncQuestReady saves the client's unsaved state before asking the server for the ticks, so a tablet just unlocked
// (or an item just taken) counts on the FIRST chat, not only after a reopen.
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
    .split("'./social-deduction.js'").join(`'${evalUrl}'`)
    .split("'./deduction-strings.js'").join(`'${stringsUrl}'`)
    .split("'./player-idle.js'").join(`'${idleUrl}'`)
    .split("'./global-writer.js'").join(`'${writerUrl}'`)
    .split("'./social-intel.js'").join(`'${intelUrl}'`)));

test('the server only learns the ticks once the sync lands: the flag is true on the first ask', async () => {
    let serverKnows = false;
    const g = { pq_a_ready: false };
    const scenario = { social: { deduction: { suspects: ['ded_x'], slots: [{ id: 'access', label: 'Access' }], profiles: [], clues: {}, tiers: [{ at: 0, label: 'Quiet' }], quests: { a: { ask: 'x' } } } }, deductionCase: {} };
    globalThis.document = { body: { appendChild() {} }, createElement: () => ({ setAttribute() {}, style: {}, remove() {} }) };
    globalThis.window = {
        gameState: { globalVariables: g }, gameScenario: scenario, inventory: { items: [] },
        addEventListener() {}, removeEventListener() {},
        stateSync: {
            nextClientTs() { return 1; }, applyServerWrites() {}, async syncConfirmed() { return true; },
            // the unsaved unlock reaches the server only when a sync runs
            sync() { return new Promise((r) => setTimeout(() => { serverKnows = true; r(true); }, 10)); }
        }
    };
    const rt = RT.installDeductionRuntime({
        scenario, dispatcher: { on() {}, off() {}, emit() {} },
        api: { post: async () => ({ steps: { a: [serverKnows, serverKnows] } }) },
        idleMs: 20, pollMs: 5, questReadyMs: 500
    });
    assert.equal(await rt.syncQuestReady('a'), true);
    assert.equal(g.pq_a_ready, true);
    rt.uninstall();
});

test('a sync that throws does not stop the ask', async () => {
    const g = { pq_a_ready: false };
    const scenario = { social: { deduction: { suspects: ['ded_x'], slots: [{ id: 'access', label: 'Access' }], profiles: [], clues: {}, tiers: [{ at: 0, label: 'Quiet' }], quests: { a: { ask: 'x' } } } }, deductionCase: {} };
    globalThis.document = { body: { appendChild() {} }, createElement: () => ({ setAttribute() {}, style: {}, remove() {} }) };
    globalThis.window = {
        gameState: { globalVariables: g }, gameScenario: scenario, inventory: { items: [] },
        addEventListener() {}, removeEventListener() {},
        stateSync: { nextClientTs() { return 1; }, applyServerWrites() {}, async syncConfirmed() { return true; }, sync() { if (this.n++) return Promise.resolve(true); return Promise.reject(new Error('net')); }, n: 0 }
    };
    const rt = RT.installDeductionRuntime({ scenario, dispatcher: { on() {}, off() {}, emit() {} }, api: { post: async () => ({ steps: { a: [true, true] } }) }, idleMs: 20, pollMs: 5, questReadyMs: 200 });
    assert.equal(await rt.syncQuestReady('a'), true);
    rt.uninstall();
});
