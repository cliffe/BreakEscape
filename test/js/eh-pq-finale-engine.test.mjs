// Personal quests slice 7a, client half: the open_rite trigger rules, rt.reportIn, whenRiteMayOpen, the go-below effects
// waiting for the rite to close, the cache eviction, and the member credits in the end sequence.
// The rite screen module is a stub here (a data URL cannot import it); rite-screen.test.mjs covers the real one.
// Run with: bin/test-js test/js/eh-pq-finale-engine.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (p) => readFileSync(join(js, p), 'utf8');
const { default: Dispatcher } = await import(dataUrl(read('systems/npc-events.js')));
const closing = await import(dataUrl(read('music/closing-sequence.js')));

// apply-actions with its static imports stubbed (its open_rite case and resolveRiteTrigger are what is under test)
const actionsSrc = read('systems/apply-actions.js')
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'../utils/author-html.js'").join(`'${dataUrl('export const authorHtml = (s) => String(s == null ? "" : s);')}'`)
    .split("'../utils/conditional-text.js'").join(`'${dataUrl('export const resolveObjectField = (o, k) => o && o[k];')}'`)
    .split("'./global-writer.js'").join(`'${dataUrl('export function writeGlobal() {}')}'`)
    .split("'./social-intel.js'").join(`'${dataUrl('export function grantFact(){return{granted:false};} export function readyToastText(){return "";} export function readyToastTitle(){return "";}')}'`);
globalThis.window = { gameState: { globalVariables: {} } };
globalThis.document = { querySelector: () => null };
const actions = await import(dataUrl(actionsSrc));

const writerUrl = dataUrl(read('systems/global-writer.js'));
const evalUrl = dataUrl(read('systems/social-deduction.js'));
const stringsUrl = dataUrl(read('systems/deduction-strings.js'));
const idleUrl = dataUrl(read('systems/player-idle.js'));
const intelUrl = dataUrl(read('systems/social-intel.js').split("'./global-writer.js'").join(`'${writerUrl}'`));
const screenUrl = dataUrl(`
export function riteView(args) { return { ...args }; }
export const triggerHasX = (t) => ['seal', 'last_bell', 'wrong_ko'].includes(t);
export function openRiteScreen(opts) {
  const c = globalThis.__rite;
  c.opens.push(opts);
  const h = { open: true, isOpen: () => h.open, close: () => { h.open = false; if (opts.onClose) opts.onClose(); } };
  c.handles.push(h);
  return h;
}`);
const RT = await import(dataUrl(read('systems/deduction-runtime.js')
    .split("'./social-deduction.js'").join(`'${evalUrl}'`)
    .split("'./deduction-strings.js'").join(`'${stringsUrl}'`)
    .split("'./player-idle.js'").join(`'${idleUrl}'`)
    .split("'./global-writer.js'").join(`'${writerUrl}'`)
    .split("'./social-intel.js'").join(`'${intelUrl}'`)
    .split("'../ui/rite-screen.js'").join(`'${screenUrl}'`)));

const settle = async (n = 12) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- open_rite triggers ----------------------------------------------------------------------------------------------
test('resolveRiteTrigger: an unknown or missing trigger means tide, a known one passes', () => {
    const { resolveRiteTrigger: r } = actions;
    assert.equal(r(undefined, {}), 'tide');
    assert.equal(r('bogus', {}), 'tide');
    assert.equal(r(5, {}), 'tide');
    for (const t of ['tide', 'all_revealed', 'seal', 'last_bell', 'wrong_ko']) assert.equal(r(t, {}), t);
});

test('resolveRiteTrigger auto: the server order, and null when nothing stands', () => {
    const { resolveRiteTrigger: r } = actions;
    assert.equal(r('auto', {}), null);
    assert.equal(r('auto', null), null);
    assert.equal(r('auto', { pq_wrong_ko_finale: true }), 'wrong_ko');
    assert.equal(r('auto', { pq_wrong_ko_finale: true, pq_last_bell: true }), 'last_bell');
    assert.equal(r('auto', { pq_wrong_ko_finale: true, pq_last_bell: true, pq_seal: true }), 'seal');
    assert.equal(r('auto', { pq_seal: true, doom_threshold_rite: true }), 'tide');
    assert.equal(r('auto', { pq_seal: true, doom_threshold_rite: true, pq_all_revealed: true }), 'all_revealed');
    assert.equal(r('auto', { pq_seal: false }), null);
});

test('the open_rite action calls openRite with the resolved trigger and skips an auto with nothing standing', async () => {
    const calls = [];
    globalThis.window.deductionRuntime = { openRite: (o) => { calls.push(o); return Promise.resolve(null); } };
    globalThis.window.gameState = { globalVariables: {} };
    await actions.applyActions([{ type: 'open_rite', trigger: 'auto' }], { source: 't' });
    assert.equal(calls.length, 0, 'auto with nothing standing opens nothing');
    globalThis.window.gameState.globalVariables.pq_seal = true;
    await actions.applyActions([{ type: 'open_rite', trigger: 'auto' }, { type: 'open_rite' }], { source: 't' });
    assert.deepEqual(calls.map((c) => c.trigger), ['seal', 'tide']);
    delete globalThis.window.deductionRuntime;
});

// ---- the runtime ---------------------------------------------------------------------------------------------------
function setup({ globals = {}, goBelow = { ok: true, trigger: 'tide', effects: [], credits: [] }, reportAnswer = { ok: true }, finale = false, quests = true } = {}) {
    globalThis.__rite = { opens: [], handles: [] };
    const order = [];
    const g = { ...globals };
    const scenario = {
        social: { deduction: { suspects: ['ded_x'], slots: [{ id: 'access', label: 'Access' }], tiers: [{ at: 0, label: 'Quiet' }], ...(quests ? { quests: { a: { ask: 'x' } } } : {}) } },
        deductionCase: finale ? { finale: true } : {}
    };
    const dispatcher = new Dispatcher();
    const ran = [];
    globalThis.document = { body: { appendChild() {} }, createElement: () => ({ setAttribute() {}, style: {}, remove() {} }) };
    globalThis.window = {
        gameState: { globalVariables: g },
        gameScenario: scenario,
        addEventListener() {}, removeEventListener() {},
        applyActions: async (list) => { ran.push(...list.map((a) => a.type)); },
        questLeaveHoldSize: () => 0,
        stateSync: { nextClientTs() { return 1; }, applyServerWrites() {}, sync() {}, async syncConfirmed() { return true; } }
    };
    const api = {
        async post(endpoint) {
            const route = endpoint.split('/').pop();
            order.push(route);
            if (route === 'rite') return { ok: true, level: 100, max: 100, drift: 0, causes: [], finale: false };
            if (route === 'go_below') return typeof goBelow === 'function' ? goBelow() : goBelow;
            if (route === 'report_in') { if (reportAnswer instanceof Error) throw reportAnswer; return reportAnswer; }
            return {};
        }
    };
    const rt = RT.installDeductionRuntime({ scenario, dispatcher, api, idleMs: 20, pollMs: 5, riteTimings: { settleMs: 10, retryMs: 10, capMs: 300 } });
    return { rt, order, g, dispatcher, ran, rite: globalThis.__rite };
}
const load = async (t) => { t.dispatcher.emit('game_loaded', {}); await settle(); };

test('reportIn posts report_in, clears pq_report_failed and resolves ok', async () => {
    const t = setup();
    await load(t);
    t.g.pq_report_failed = true;
    const r = await t.rt.reportIn();
    assert.deepEqual(r, { ok: true });
    assert.ok(t.order.includes('report_in'));
    assert.notEqual(t.g.pq_report_failed, true);
});

test('reportIn on a failed request sets pq_report_failed and resolves not ok', async () => {
    const e = new Error('net'); e.status = 0;
    const t = setup({ reportAnswer: e });
    await load(t);
    const r = await t.rt.reportIn();
    assert.equal(r.ok, false);
    assert.equal(t.g.pq_report_failed, true);
});

test('two concurrent reportIn calls post once', async () => {
    const t = setup();
    await load(t);
    const [a, b] = await Promise.all([t.rt.reportIn(), t.rt.reportIn()]);
    assert.equal(a.ok, true);
    assert.equal(b.ok, true);
    assert.equal(t.order.filter((x) => x === 'report_in').length, 1);
});

test('whenRiteMayOpen waits for the load to settle', async () => {
    const t = setup();
    let done = false;
    t.rt.whenRiteMayOpen().then(() => { done = true; });
    await wait(80);
    assert.equal(done, false, 'not before game_loaded');
    await load(t);
    await wait(120);
    assert.equal(done, true);
});

test('whenRiteMayOpen waits for a reveal chat hold, then goes ahead', async () => {
    const t = setup();
    await load(t);
    let held = 1;
    globalThis.window.questLeaveHoldSize = () => held;
    let res = null;
    t.rt.whenRiteMayOpen().then((v) => { res = v; });
    await wait(80);
    assert.equal(res, null, 'still held');
    held = 0;
    await wait(120);
    assert.equal(res, true);
});

test('whenRiteMayOpen at the cap: a no-X trigger opens late, an X trigger gives up while a hold stands', async () => {
    const t = setup();
    await load(t);
    globalThis.window.questLeaveHoldSize = () => 1;
    assert.equal(await t.rt.whenRiteMayOpen({ capMs: 60 }), true, 'no X: opens past the cap');
    assert.equal(await t.rt.whenRiteMayOpen({ capMs: 60, x: true }), false, 'X: a held reveal means no rite');
});

test('whenRiteMayOpen never drops the minigame check at the cap', async () => {
    const t = setup();
    await load(t);
    globalThis.window.gameMenuOpen = true;
    let res = null;
    t.rt.whenRiteMayOpen({ capMs: 40 }).then((v) => { res = v; });
    await wait(150);
    assert.equal(res, null, 'the open game menu still blocks past the cap');
    globalThis.window.gameMenuOpen = false;
    await wait(120);
    assert.equal(res, true);
});

test('go below with the rite open: effects wait for the rite to close', async () => {
    const t = setup({ goBelow: { ok: true, trigger: 'seal', effects: [{ token: 'gb:1', actions: [{ type: 'set_objective' }] }], credits: [{ npc: 'a', line: 'x' }] } });
    await load(t);
    const h = await t.rt.openRite({ trigger: 'tide' });
    assert.ok(h && h.isOpen());
    const r = await t.rt.doGoBelow();
    assert.equal(r.ok, true);
    await wait(50);
    assert.deepEqual(t.ran, [], 'nothing ran while the rite is open');
    assert.equal(t.rt.case.credits.length, 1, 'credits are kept for the ending');
    assert.equal(t.rt.case.finale, true);
    h.close();
    await wait(30);
    assert.deepEqual(t.ran, ['set_objective']);
});

test('go below with no rite open: effects run on the next tick, once (a marked token is skipped)', async () => {
    const eff = [{ token: 'gb:1', actions: [{ type: 'a' }] }, { token: 'gb:2', actions: [{ type: 'b' }] }];
    const t = setup({ goBelow: { ok: true, trigger: 'seal', effects: eff, credits: [] }, globals: { 'ded_ran:gb:1': true } });
    await load(t);
    await t.rt.doGoBelow();
    await wait(40);
    assert.deepEqual(t.ran, ['b']);
});

test('go below evicts unloaded rooms from roomDataCache and keeps loaded ones', async () => {
    const t = setup();
    await load(t);
    globalThis.window.rooms = { hall: {} };
    globalThis.window.roomDataCache = new Map([['hall', 1], ['finale_room', 2]]);
    await t.rt.doGoBelow();
    assert.deepEqual([...globalThis.window.roomDataCache.keys()], ['hall']);
});

test('a refused go below leaves the case and the cache alone', async () => {
    const t = setup({ goBelow: { ok: false } });
    await load(t);
    globalThis.window.rooms = {};
    globalThis.window.roomDataCache = new Map([['x', 1]]);
    const r = await t.rt.doGoBelow();
    assert.equal(r.ok, false);
    assert.notEqual(t.rt.case.finale, true);
    assert.equal(globalThis.window.roomDataCache.size, 1);
});

// ---- credits ---------------------------------------------------------------------------------------------------------
test('a memberCredits item adds the server credits as literal text, capped', () => {
    const hostile = '<img src=x onerror=alert(1)>' + 'z'.repeat(400);
    const many = Array.from({ length: 20 }, (_, i) => ({ npc: `n${i}`, line: `Line ${i}` }));
    const out = closing.expandCredits([{ memberCredits: true, section: 'The lodge' }], () => true, [{ npc: 'a', line: hostile }, ...many]);
    assert.equal(out[0].text, 'The lodge');
    assert.equal(out.length, 1 + closing.MAX_MEMBER_CREDITS);
    assert.ok(out[1].text.startsWith('<img src=x'), 'kept as text, never parsed here');
    assert.equal(out[1].text.length, closing.MAX_MEMBER_CREDIT_CHARS);
});

test('a memberCredits item with no credits adds nothing, not even its header', () => {
    assert.deepEqual(closing.expandCredits([{ memberCredits: true, section: 'The lodge' }], () => true, []), []);
    assert.deepEqual(closing.expandCredits([{ memberCredits: true, section: 'The lodge' }], () => true, undefined), []);
});
