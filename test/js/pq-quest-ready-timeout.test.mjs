// R3 m3: syncQuestReady waits a short time for quest_steps; a hung or failed request never stops the chat opening,
// and the pq_<npc>_ready global is left as it was (never set false by a timeout or a failure).
// Run with: node test/js/pq-quest-ready-timeout.test.mjs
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
function setup({ post, ready, item = null, inventory = [] }) {
    const g = { [NAME]: ready };
    const scenario = { social: { deduction: { suspects: ['ded_x'], slots: [{ id: 'access', label: 'Access' }], profiles: [], clues: {}, tiers: [{ at: 0, label: 'Quiet' }], quests: { a: item ? { ask: 'x', item } : { ask: 'x' } } } }, deductionCase: {} };
    globalThis.document = { body: { appendChild() {} }, createElement: () => ({ setAttribute() {}, style: {}, remove() {} }) };
    globalThis.window = {
        gameState: { globalVariables: g }, gameScenario: scenario, inventory: { items: inventory },
        addEventListener() {}, removeEventListener() {},
        stateSync: { nextClientTs() { return 1; }, applyServerWrites() {}, sync() {}, async syncConfirmed() { return true; } }
    };
    const rt = RT.installDeductionRuntime({ scenario, dispatcher: { on() {}, off() {}, emit() {} }, api: { post }, idleMs: 20, pollMs: 5, questReadyMs: 60 });
    return { rt, g };
}

test('a hung quest_steps request: the sync resolves after the wait and the flag is left as it was', async () => {
    for (const was of [true, false]) {
        const { rt, g } = setup({ ready: was, post: () => new Promise(() => {}) });
        const t0 = Date.now();
        const r = await rt.syncQuestReady('a');
        assert.ok(Date.now() - t0 < 1000, 'resolved soon after the timeout');
        assert.equal(r, was);
        assert.equal(g[NAME], was, 'not written false (or true) by a timeout');
        rt.uninstall();
    }
});

test('a failed quest_steps request with a cold cache leaves the flag as it was', async () => {
    for (const bad of [() => Promise.reject(Object.assign(new Error('net'), { status: 0 })), async () => ({})]) {
        const { rt, g } = setup({ ready: true, post: bad });
        assert.equal(await rt.syncQuestReady('a'), true);
        assert.equal(g[NAME], true, 'a player who could hand in still sees the choice');
        rt.uninstall();
    }
});

test('a prompt answer still writes the flag from the ticks', async () => {
    const { rt, g } = setup({ ready: false, post: async () => ({ steps: { a: [true, true] } }) });
    assert.equal(await rt.syncQuestReady('a'), true);
    assert.equal(g[NAME], true);
    rt.uninstall();
});

test('PQ S8 m2: item held with a step open writes pq_<npc>_early; ticks done clears it; an item-less quest never writes it', async () => {
    const held = [{ scenarioData: { id: 'tool_a', type: 'text_file' } }];
    let r = setup({ ready: false, item: 'tool_a', inventory: held, post: async () => ({ steps: { a: [true, false] } }) });
    assert.equal(await r.rt.syncQuestReady('a'), false);
    assert.equal(r.g.pq_a_early, true, 'held but not ready');
    r.rt.uninstall();
    r = setup({ ready: false, item: 'tool_a', inventory: held, post: async () => ({ steps: { a: [true, true] } }) });
    assert.equal(await r.rt.syncQuestReady('a'), true);
    assert.ok(r.g.pq_a_early !== true, 'ready: not early');
    r.rt.uninstall();
    r = setup({ ready: false, item: 'tool_a', inventory: [], post: async () => ({ steps: { a: [true, false] } }) });
    await r.rt.syncQuestReady('a');
    assert.ok(r.g.pq_a_early !== true, 'not held: not early');
    r.rt.uninstall();
    r = setup({ ready: false, post: async () => ({ steps: { a: [true, false] } }) });
    await r.rt.syncQuestReady('a');
    assert.ok(!('pq_a_early' in r.g), 'a talk quest has no early flag');
    r.rt.uninstall();
});

test('PQ S8 R1 M2: a timeout or failure clears a stale pq_<npc>_early (never the ready flag)', async () => {
    const held = [{ scenarioData: { id: 'tool_a', type: 'text_file' } }];
    for (const post of [() => new Promise(() => {}), () => Promise.reject(Object.assign(new Error('net'), { status: 0 }))]) {
        const r = setup({ ready: false, item: 'tool_a', inventory: held, post });
        r.g.pq_a_early = true;
        assert.equal(await r.rt.syncQuestReady('a'), false);
        assert.equal(r.g.pq_a_early, false, 'stale early cleared');
        assert.equal(r.g[NAME], false, 'ready left as it was');
        r.rt.uninstall();
    }
});

test('a quest is ready when its step list is non-empty and every step is ticked, with or without an item', async () => {
    const held = [{ scenarioData: { id: 'tool_a', type: 'text_file' } }];
    const cases = [[[false], false], [[true], true], [[true, false], false], [[false, true], false], [[true, true], true], [[], false]];
    for (const [ticks, want] of cases) {
        for (const item of [null, 'tool_a']) {
            const r = setup({ ready: !want, item, inventory: item ? held : [], post: async () => ({ steps: { a: ticks } }) });
            const label = `${JSON.stringify(ticks)} item ${item}`;
            assert.equal(await r.rt.syncQuestReady('a'), want, label);
            assert.equal(r.g[NAME], want, label);
            if (item) assert.equal(r.g.pq_a_early === true, !want, `early ${label}`);
            r.rt.uninstall();
        }
        const none = setup({ ready: false, item: 'tool_a', inventory: [], post: async () => ({ steps: { a: ticks } }) });
        assert.equal(await none.rt.syncQuestReady('a'), false, `item not held ${JSON.stringify(ticks)}`);
        none.rt.uninstall();
    }
});
