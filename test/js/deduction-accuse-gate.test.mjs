// Personal quests S5: in a quests case the first punch at a member opens the accuse confirm and posts the
// accusation, never a verdict. Harness shape of deduction-fight-gate.test.mjs.
// Run with: node test/js/deduction-accuse-gate.test.mjs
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
globalThis.window = {};
const RT = await import(dataUrl(read('systems/deduction-runtime.js')
    .split("'./social-deduction.js'").join(`'${evalUrl}'`)
    .split("'./deduction-strings.js'").join(`'${stringsUrl}'`)
    .split("'./player-idle.js'").join(`'${idleUrl}'`)
    .split("'./global-writer.js'").join(`'${writerUrl}'`)
    .split("'./social-intel.js'").join(`'${intelUrl}'`)));
const { default: Dispatcher } = await import(dataUrl(read('systems/npc-events.js')));

const clone = (v) => JSON.parse(JSON.stringify(v));
const tick = () => new Promise((r) => setTimeout(r, 0));
const settle = async (n = 10) => { for (let i = 0; i < n; i++) await tick(); };

function setup({ accuseAnswer = { ok: true }, quests = ['ded_x'] } = {}) {
    const scenario = clone({ social: FIX.social, deductionCase: { quests, accused: [], finale: false } });
    Object.assign(scenario.social.deduction, { slots: [{ id: 'access', label: 'Access' }] });
    const toasts = [];
    const log = [];
    globalThis.document = { body: { appendChild() {} }, createElement: () => ({ attrs: {}, style: {}, setAttribute() {}, remove() {} }) };
    globalThis.window = {
        gameState: { globalVariables: {} }, gameScenario: scenario, eventDispatcher: new Dispatcher(),
        gameAlert: (...a) => toasts.push(a), MinigameFramework: { currentMinigame: null },
        npcHostileSystem: { isNPCHostile: () => false, isNPCKO: () => false },
        addEventListener() {}, removeEventListener() {},
        stateSync: { nextClientTs: () => 1, applyServerWrites() {}, sync() {}, async syncConfirmed() { return true; } },
        async applyActions() {}
    };
    const api = { async post(endpoint, body) {
        const route = endpoint.split('/').pop();
        log.push({ route, body: clone(body) });
        if (route === 'accuse') return accuseAnswer;
        return { ok: true };
    } };
    const rt = RT.installDeductionRuntime({ scenario, dispatcher: window.eventDispatcher, api, verdictLimitMs: 200 });
    return { rt, toasts, log };
}
const confirmWith = (answers) => {
    const asked = [];
    window.gameConfirm = (...a) => { asked.push(a); return Promise.resolve(answers.shift()); };
    return asked;
};

test('a first punch at a member opens the accuse confirm, and "Accuse" posts accuse and no verdict', async () => {
    const t = setup();
    const asked = confirmWith([true]);
    const out = await t.rt.startFight('ded_x');
    assert.deepEqual(out, { started: true });
    assert.match(asked[0][0], /^Accuse .* to their face\?/);
    assert.deepEqual([asked[0][1], asked[0][2]], ['Accuse', 'Not yet']);
    assert.equal(asked[0][3].safeFirst, true);
    await settle();
    assert.deepEqual(t.log.map((l) => l.route), ['accuse']);
    assert.deepEqual(t.log[0].body, { suspect: 'ded_x' });
    assert.equal(t.log.some((l) => l.route === 'verdict'), false);
    t.rt.uninstall();
});

test('"Not yet" posts nothing; a refused accusation starts no fight and says so', async () => {
    const t = setup();
    confirmWith([false]);
    assert.deepEqual(await t.rt.startFight('ded_x'), { started: false, reason: 'not yet' });
    await settle();
    assert.equal(t.log.length, 0);
    t.rt.uninstall();
    const r = setup({ accuseAnswer: { ok: false, reason: 'not_available' } });
    confirmWith([true]);
    assert.deepEqual(await r.rt.startFight('ded_x'), { started: false, reason: 'refused' });
    assert.equal(r.toasts.length, 1);
    r.rt.uninstall();
});

test('settle and go below post their routes, with the lost flag only when asked', async () => {
    const t = setup();
    await t.rt.doSettle('ded_x');
    await t.rt.doSettle('ded_x', { lost: true });
    await t.rt.doGoBelow();
    assert.deepEqual(t.log.map((l) => [l.route, l.body]), [
        ['settle', { suspect: 'ded_x' }], ['settle', { suspect: 'ded_x', lost: true }], ['go_below', {}]]);
    t.rt.uninstall();
});
