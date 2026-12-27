// The deduction runtime's "gone quiet" refresh (EH1): refreshReach flushes the pending sync before it asks the server,
// stores only strings that are skeleton cell ids, keeps the old list when the request fails or times out, and the
// browser never makes a list of its own.
// Run with: bin/test-js test/js/social-deduction-runtime-reach.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (p) => readFileSync(join(js, p), 'utf8');
const FIX = JSON.parse(readFileSync(join(here, 'fixtures/social_deduction/runtime-core.json'), 'utf8'));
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
const { default: Dispatcher } = await import(dataUrl(read('systems/npc-events.js')));

const clone = (v) => JSON.parse(JSON.stringify(v));

function setup({ answer, fail = false, hangMs = 0, hangFn = null, questReadyMs = 2500 } = {}) {
    const scenario = clone({ social: FIX.social });
    scenario.social.deduction.skeleton = { cell_a: { suspect: 's', slot: 'x' }, cell_b: { suspect: 's', slot: 'y' } };
    const order = [];
    const posts = [];
    globalThis.document = { body: { appendChild() {} }, createElement: () => ({ attrs: {}, style: {}, setAttribute() {}, remove() {} }) };
    globalThis.window = {
        gameState: { globalVariables: {} }, gameScenario: scenario, eventDispatcher: new Dispatcher(),
        gameAlert() {}, MinigameFramework: { currentMinigame: null }, addEventListener() {}, removeEventListener() {},
        stateSync: { nextClientTs() { return 1; }, applyServerWrites() {}, async sync() { order.push('sync'); }, async syncConfirmed() { return true; } }
    };
    const api = {
        async post(endpoint, body) {
            order.push(endpoint);
            posts.push({ endpoint, body: clone(body) });
            const wait = hangFn ? hangFn() : hangMs;
            if (wait) await new Promise((r) => setTimeout(r, wait));
            if (fail) throw new Error('down');
            return answer(body);
        }
    };
    const rt = RT.installDeductionRuntime({ scenario, dispatcher: window.eventDispatcher, api, questReadyMs });
    return { rt, order, posts };
}

test('refreshReach syncs first, posts no body, and stores only skeleton cell ids that are strings', async () => {
    const t = setup({ answer: () => ({ quiet: ['cell_b', 'cell_a', 'quayle_route', 7, null, 'cell_zzz'] }) });
    const out = await t.rt.refreshReach();
    assert.equal(t.order[0], 'sync', 'the pending sync goes first');
    assert.equal(t.order.length, 2);
    assert.match(t.order[1], /reach$/);
    assert.deepEqual(t.posts[0].body, {}, 'nothing is sent');
    assert.deepEqual(out, ['cell_b', 'cell_a']);
    assert.deepEqual(t.rt.quietCells(), ['cell_b', 'cell_a']);
    t.rt.uninstall();
});

test('a failed request keeps the old list; a hung one is cut at questReadyMs and keeps it too', async () => {
    // one runtime: the first call answers with a list, the later ones fail, then hang
    let mode = 'ok';
    let hang = false;
    const t = setup({
        answer: () => { if (mode === 'fail') throw new Error('down'); return { quiet: ['cell_a'], closed: ['cell_b'] }; },
        hangFn: () => hang ? 400 : 0, questReadyMs: 30
    });
    await t.rt.refreshReach();
    assert.deepEqual(t.rt.quietCells(), ['cell_a']);
    assert.deepEqual(t.rt.closedCells(), ['cell_b']);
    mode = 'fail';
    assert.deepEqual(await t.rt.refreshReach(), ['cell_a'], 'a failed request keeps the list');
    assert.deepEqual(t.rt.quietCells(), ['cell_a']);
    assert.deepEqual(t.rt.closedCells(), ['cell_b']);
    mode = 'ok';
    hang = true;
    const t0 = Date.now();
    assert.deepEqual(await t.rt.refreshReach(), ['cell_a'], 'a hung request keeps the list');
    assert.ok(Date.now() - t0 < 250, 'did not wait for the hung request');
    assert.deepEqual(t.rt.closedCells(), ['cell_b']);
    t.rt.uninstall();
    const f = setup({ answer: () => ({ quiet: ['cell_a'] }), fail: true });
    assert.deepEqual(await f.rt.refreshReach(), [], 'nothing known, nothing shown');
    f.rt.uninstall();
});

test('a later answer without a quiet or closed list clears them (a Cold rearm or an earned cell)', async () => {
    let n = 0;
    const t = setup({ answer: () => (n++ === 0 ? { quiet: ['cell_a'], closed: ['cell_b'], case: { quiet: ['cell_a'], closedCells: ['cell_b'] } } : { quiet: [], case: {} }) });
    await t.rt.refreshReach();
    assert.deepEqual(t.rt.quietCells(), ['cell_a']);
    assert.deepEqual(t.rt.closedCells(), ['cell_b']);
    await t.rt.refreshReach();
    assert.deepEqual(t.rt.quietCells(), []);
    assert.deepEqual(t.rt.closedCells(), []);
    // an answer that carries a case with no quiet key at all (the server leaves it out) also clears a held list
    n = 0;
    await t.rt.refreshReach();
    assert.deepEqual(t.rt.quietCells(), ['cell_a']);
    n = 5;
    await t.rt.refreshReach();
    assert.deepEqual(t.rt.quietCells(), []);
    t.rt.uninstall();
});

test('an answer without a quiet list changes nothing; the list is a copy, not the runtime own array', async () => {
    const t = setup({ answer: () => ({ other: 1 }) });
    await t.rt.refreshReach();
    assert.deepEqual(t.rt.quietCells(), []);
    t.rt.quietCells().push('x');
    assert.deepEqual(t.rt.quietCells(), []);
    t.rt.uninstall();
});

test('case.quietText is kept for skeleton cells with string values only, and an answer without it clears it', async () => {
    let n = 0;
    const t = setup({ answer: () => (n++ === 0
        ? { quiet: ['cell_a'], case: { quiet: ['cell_a'], quietText: { cell_a: 'Why.', cell_b: 7, cell_zzz: 'No.' } } }
        : { quiet: ['cell_a'], case: { quiet: ['cell_a'] } }) });
    await t.rt.refreshReach();
    assert.deepEqual(t.rt.getState().case.quietText, { cell_a: 'Why.' });
    await t.rt.refreshReach();
    assert.deepEqual(t.rt.getState().case.quietText, {});
    t.rt.uninstall();
});
