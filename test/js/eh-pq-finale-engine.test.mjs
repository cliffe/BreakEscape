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
  const h = { open: true, x: ['seal', 'last_bell', 'wrong_ko'].includes(opts.view.trigger), drops: 0, isOpen: () => h.open, hasX: () => h.open && h.x, dropX: () => { if (!h.x) return false; h.x = false; h.drops++; return true; }, close: () => { h.open = false; if (opts.onClose) opts.onClose(); } };
  c.handles.push(h);
  return h;
}`);
const RT = await import(dataUrl(read('systems/deduction-runtime.js')
    .split("'./body-search.js'").join(`'${dataUrl(read('systems/body-search.js'))}'`)
    .split("'./social-deduction.js'").join(`'${evalUrl}'`)
    .split("'./deduction-strings.js'").join(`'${stringsUrl}'`)
    .split("'./player-idle.js'").join(`'${idleUrl}'`)
    .split("'./global-writer.js'").join(`'${writerUrl}'`)
    .split("'./social-intel.js'").join(`'${intelUrl}'`)
    .split("'../ui/rite-screen.js'").join(`'${screenUrl}'`)));

const settle = async (n = 12) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// A loaded machine stalls timers, so nothing here assumes work is done after a set time.
const LIMIT_MS = 20000;
/** Poll until `cond` holds; fails after LIMIT_MS. */
async function until(cond, what) {
    const end = performance.now() + LIMIT_MS;
    while (!cond()) {
        assert.ok(performance.now() < end, `timed out waiting for ${what}`);
        await wait(5);
    }
}
/** For "nothing happens": `n` timer turns in a row, so the runtime's own poll chain gets its turns too, stall or no stall. */
async function polls(n = 30) { for (let i = 0; i < n; i++) await wait(5); }
/** Count the runtime's reads of a hold, so a test can tell the wait has looked at it several times. */
function watchHold(name, get) {
    const hold = { reads: 0 };
    const look = () => { hold.reads++; return get(); };
    Object.defineProperty(globalThis.window, name, name === 'questLeaveHoldSize'
        ? { configurable: true, writable: true, value: look }
        : { configurable: true, get: look });
    return hold;
}
/** More reads than an unheld wait needs before it goes ahead (idleMs / pollMs is 4). */
const looked = (hold) => until(() => hold.reads >= 20, 'the wait to look at the hold');
/** The game menu, as a flag the test flips and whose reads it can count. */
function gameMenu() {
    const menu = { open: false };
    menu.hold = watchHold('gameMenuOpen', () => menu.open);
    return menu;
}
/**
 * Opens the rite with the game menu coming up while /rite is in flight, holds it until the runtime is waiting on the
 * menu, moves Date.now() on by `waitedMs`, then closes the menu. Resolves once openRite has.
 */
async function openWithMenuDuringFetch(t, waitedMs) {
    const menu = gameMenu();
    let answer;
    t.holdRite(new Promise((r) => { answer = r; }));
    const p = t.rt.openRite({ trigger: 'tide' });
    await until(() => t.order.includes('rite'), 'the rite fetch');
    menu.open = true;
    menu.hold.reads = 0;
    answer();
    await looked(menu.hold);
    assert.deepEqual(triggersOf(t), [], 'not over the menu');
    const real = Date.now;
    Date.now = () => real() + waitedMs;
    try {
        menu.open = false;
        await p;
    } finally { Date.now = real; }
}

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
    calls.length = 0;
    await actions.applyActions([{ type: 'open_rite', trigger: 'auto', ask: 'Look?' }], { source: 't' });
    assert.equal(calls[0].ask, 'Look?', 'ask is passed through');
    delete globalThis.window.deductionRuntime;
});

// ---- the runtime ---------------------------------------------------------------------------------------------------
function setup({ globals = {}, goBelow = { ok: true, trigger: 'tide', effects: [], credits: [] }, reportAnswer = { ok: true }, finale = false, quests = true, fighting = null, refetchMs, riteFailAfter = 0, dedExtra = {} } = {}) {
    globalThis.__rite = { opens: [], handles: [] };
    const order = [];
    const g = { ...globals };
    const scenario = {
        social: { deduction: { suspects: ['ded_x'], slots: [{ id: 'access', label: 'Access' }], profiles: [], clues: {}, tiers: [{ at: 0, label: 'Quiet' }], ...(quests ? { quests: { a: { ask: 'x' } } } : {}), ...dedExtra } },
        deductionCase: { ...(finale ? { finale: true } : {}), ...(fighting ? { fighting } : {}) }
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
    let riteHeld = null; // the first /rite answer waits for this
    const api = {
        async post(endpoint) {
            const route = endpoint.split('/').pop();
            order.push(route);
            if (route === 'rite') { if (riteHeld) { const held = riteHeld; riteHeld = null; await held; } if (riteFailAfter && order.filter((r) => r === 'rite').length > riteFailAfter) return { error: 'offline' }; return { ok: true, level: 100, max: 100, drift: 0, causes: [], finale: false }; }
            if (route === 'go_below') return typeof goBelow === 'function' ? goBelow() : goBelow;
            if (route === 'report_in') { if (reportAnswer instanceof Error) throw reportAnswer; return reportAnswer; }
            return {};
        }
    };
    const rt = RT.installDeductionRuntime({ scenario, dispatcher, api, idleMs: 20, pollMs: 5, riteTimings: { settleMs: 10, retryMs: 10, capMs: 600000, ...(refetchMs ? { refetchMs } : {}) } });
    return { rt, order, g, dispatcher, ran, rite: globalThis.__rite, holdRite: (p) => { riteHeld = p; } };
}
const triggersOf = (t) => t.rite.opens.map((o) => o.view.trigger);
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
    await until(() => done, 'the load to settle');
    assert.equal(done, true);
});

test('whenRiteMayOpen waits for a reveal chat hold, then goes ahead', async () => {
    const t = setup();
    await load(t);
    let held = 1;
    const hold = watchHold('questLeaveHoldSize', () => held);
    let res = null;
    t.rt.whenRiteMayOpen().then((v) => { res = v; });
    await looked(hold);
    assert.equal(res, null, 'still held');
    held = 0;
    await until(() => res !== null, 'the go-ahead');
    assert.equal(res, true);
});

test('whenRiteMayOpen ignores the debrief hold (holdDebriefUntil only holds the debrief launch)', async () => {
    const t = setup({ dedExtra: { holdDebriefUntil: ['fate_decided'] } });
    await load(t);
    assert.equal(t.rt.debriefHeld(), true, 'the hold is on');
    assert.equal(await t.rt.whenRiteMayOpen(), true, 'the rite still opens');
});

test('whenRiteMayOpen at the cap: a no-X trigger opens late while a hold stands', async () => {
    const t = setup();
    await load(t);
    globalThis.window.questLeaveHoldSize = () => 1;
    assert.equal(await t.rt.whenRiteMayOpen({ capMs: 60 }), true, 'no X: opens past the cap');
});

test('whenRiteMayOpen at the cap: an X trigger the player asked for opens late too, as the no-X ones do', async () => {
    const t = setup();
    await load(t);
    globalThis.window.questLeaveHoldSize = () => 1;
    assert.equal(await t.rt.whenRiteMayOpen({ capMs: 60, x: true }), true, 'X: opens past the cap, not silently dropped');
});

test('whenRiteMayOpen: an unheard remark waiting for earshot does not hold the rite', async () => {
    const t = setup();
    await load(t);
    globalThis.window.npcManager = { _delayedMappings: new Map([['ded_x', new Map([['earshot:7', 1]])]]) };
    assert.equal(await t.rt.whenRiteMayOpen(), true, 'opens with the remark still waiting (no cap in play)');
});

test('whenRiteMayOpen: a delayed reveal chat that lands inside the cap still comes first', async () => {
    const t = setup();
    await load(t);
    const pending = new Map([['npc_event:reveal', 1]]);
    let reads = 0;
    globalThis.window.npcManager = { get _delayedMappings() { reads++; return new Map([['ded_x', pending]]); } };
    let res = null;
    t.rt.whenRiteMayOpen().then((v) => { res = v; });
    await until(() => reads >= 20, 'the wait to look at the delayed mapping');
    assert.equal(res, null, 'held while the reveal mapping waits');
    pending.clear();
    await until(() => res !== null, 'the go-ahead');
    assert.equal(res, true);
});

test('whenRiteMayOpen past the cap: a pending delayed mapping no longer holds it, a knock-out still does', async () => {
    const t = setup();
    await load(t);
    globalThis.window.npcManager = { _delayedMappings: new Map([['ded_x', new Map([['npc_event:slow', 1]])]]) };
    assert.equal(await t.rt.whenRiteMayOpen({ capMs: 60 }), true, 'opens once the cap has passed');
    let ko = true;
    let koReads = 0;
    globalThis.window.playerIsKnockedOut = () => { koReads++; return ko; };
    let res = null;
    t.rt.whenRiteMayOpen({ capMs: 40 }).then((v) => { res = v; });
    await wait(80);
    koReads = 0;
    await until(() => koReads >= 20, 'the wait to look at the knock-out');
    assert.equal(res, null, 'a knocked-out player still blocks past the cap');
    ko = false;
    await until(() => res !== null, 'the go-ahead');
    assert.equal(res, true);
    delete globalThis.window.playerIsKnockedOut;
});

test('whenRiteMayOpen never drops the minigame check at the cap', async () => {
    const t = setup();
    await load(t);
    const menu = gameMenu();
    menu.open = true;
    let res = null;
    t.rt.whenRiteMayOpen({ capMs: 40 }).then((v) => { res = v; });
    await wait(80); // past the cap; a stall only takes it further past
    menu.hold.reads = 0;
    await looked(menu.hold);
    assert.equal(res, null, 'the open game menu still blocks past the cap');
    menu.open = false;
    await until(() => res !== null, 'the go-ahead');
    assert.equal(res, true);
});

test('go below with the rite open: effects wait for the rite to close', async () => {
    const t = setup({ goBelow: { ok: true, trigger: 'seal', effects: [{ token: 'gb:1', actions: [{ type: 'set_objective' }] }], credits: [{ npc: 'a', line: 'x' }] } });
    await load(t);
    const h = await t.rt.openRite({ trigger: 'tide' });
    assert.ok(h && h.isOpen());
    const r = await t.rt.doGoBelow();
    assert.equal(r.ok, true);
    await polls();
    assert.deepEqual(t.ran, [], 'nothing ran while the rite is open');
    assert.equal(t.rt.case.credits.length, 1, 'credits are kept for the ending');
    assert.equal(t.rt.case.finale, true);
    h.close();
    await until(() => t.ran.length >= 1, 'the effects');
    await polls();
    assert.deepEqual(t.ran, ['set_objective']);
});

test('go below with no rite open: effects run on the next tick, once (a marked token is skipped)', async () => {
    const eff = [{ token: 'gb:1', actions: [{ type: 'a' }] }, { token: 'gb:2', actions: [{ type: 'b' }] }];
    const t = setup({ goBelow: { ok: true, trigger: 'seal', effects: eff, credits: [] }, globals: { 'ded_ran:gb:1': true } });
    await load(t);
    await t.rt.doGoBelow();
    await until(() => t.ran.length >= 1, 'the effects');
    await polls();
    assert.deepEqual(t.ran, ['b']);
});

test('go below mirrors the solved task after the stamp effects: a completion once, a skip as the settle does', async () => {
    const eff = [{ token: 'gb:1', actions: [{ type: 'hint' }] }];
    const t = setup({ goBelow: { ok: true, trigger: 'all_revealed', effects: eff, credits: [], completedTasks: ['solved'] } });
    const done = new Set();
    let completions = 0;
    window.objectivesManager = {
        applyServerCompletedTask(id) { completions++; if (done.has(id)) return false; done.add(id); t.ran.push(`done:${id}`); return true; },
        async skipTask(id) { t.ran.push(`skip:${id}`); }
    };
    await load(t);
    const h = await t.rt.openRite({ trigger: 'tide' });
    await t.rt.doGoBelow();
    await polls();
    assert.deepEqual(t.ran, [], 'no notice over the rite screen');
    h.close();
    await until(() => t.ran.length >= 2, 'the effects and the completion');
    assert.deepEqual(t.ran, ['hint', 'done:solved'], 'the effects first, then the completion');
    await t.rt.doGoBelow();
    await until(() => completions >= 2, 'the repeat answer to be applied');
    await polls();
    assert.deepEqual(t.ran.filter((r) => r === 'done:solved').length, 1, 'a repeat answer shows nothing twice');

    const s = setup({ goBelow: { ok: true, trigger: 'seal', effects: [], credits: [], skippedTasks: ['solved'] } });
    window.objectivesManager = { applyServerCompletedTask(id) { s.ran.push(`done:${id}`); return true; }, async skipTask(id) { s.ran.push(`skip:${id}`); } };
    await load(s);
    await s.rt.doGoBelow();
    await until(() => s.ran.length >= 1, 'the skip');
    await polls();
    assert.deepEqual(s.ran, ['skip:solved'], 'no completion, no false success');
});

test('go below grants the cells its settle earned, after the rite closes', async () => {
    const facts = { c1: { title: 'one', deduction: { suspect: 'a' } } };
    const t = setup({ goBelow: { ok: true, trigger: 'seal', effects: [], credits: [], facts } });
    await load(t);
    const h = await t.rt.openRite({ trigger: 'tide' });
    await t.rt.doGoBelow();
    await polls();
    assert.equal(globalThis.window.gameScenario.social.intelFacts?.c1, undefined, 'not over the rite screen');
    h.close();
    await until(() => globalThis.window.gameScenario.social.intelFacts?.c1, 'the cell');
    assert.equal(globalThis.window.gameScenario.social.intelFacts.c1.title, 'one');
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

test('the rite screen Go below waits for the knock-out syncs before it posts', async () => {
    const t = setup();
    await load(t);
    let landed;
    window.npcHostileSystem = { pendingKoSyncs: () => (landed ? [] : [new Promise((r) => { landed = r; })]) };
    await t.rt.openRite({ trigger: 'tide' });
    const p = t.rite.opens[0].onGoBelow();
    await until(() => landed, 'the knock-out syncs to be asked for');
    await polls();
    assert.ok(!t.order.includes('go_below'), 'not while the knock-out is still on its way');
    landed();
    assert.equal((await p).ok, true);
    assert.ok(t.order.includes('go_below'));
});

// ---- the rite openers (M1, wrong KO, the stamp) ---------------------------------------------------------------------
test('the wrong-KO flag opens the rite with an X, once, and only while the flag stands', async () => {
    const t = setup();
    await load(t);
    t.dispatcher.emit('global_variable_changed:pq_wrong_ko_finale', {});
    await t.rt.whenRiteMayOpen(); // as long as an open would have taken to get going
    await polls();
    assert.deepEqual(triggersOf(t), [], 'no flag, no rite');
    t.g.pq_wrong_ko_finale = true;
    t.dispatcher.emit('global_variable_changed:pq_wrong_ko_finale', {});
    t.dispatcher.emit('global_variable_changed:pq_wrong_ko_finale', {});
    await until(() => t.rite.opens.length >= 1, 'the rite');
    await t.rt.whenRiteMayOpen(); // room for a second open to show
    await polls();
    assert.deepEqual(triggersOf(t), ['wrong_ko']);
});

test('M1: a no-X tide that crosses while a wrong-KO open is waiting upgrades it, so the screen has no X', async () => {
    const t = setup();
    await load(t);
    let held = 1;
    const hold = watchHold('questLeaveHoldSize', () => held); // the reveal chat holds the open back
    t.g.pq_wrong_ko_finale = true;
    t.dispatcher.emit('global_variable_changed:pq_wrong_ko_finale', {});
    await looked(hold);
    const second = t.rt.openRite({ trigger: 'tide' });
    held = 0;
    const h = await second;
    await polls();
    assert.ok(h, 'the join resolves with the one screen');
    assert.deepEqual(triggersOf(t), ['tide'], 'one screen, and it is the tide one');
});

test('M1: the other order (tide first, then the wrong KO) still shows the tide screen once', async () => {
    const t = setup();
    await load(t);
    let held = 1;
    const hold = watchHold('questLeaveHoldSize', () => held);
    const first = t.rt.openRite({ trigger: 'tide' });
    await looked(hold);
    t.rt.openRite({ trigger: 'wrong_ko' });
    held = 0;
    await first;
    assert.deepEqual(triggersOf(t), ['tide']);
});

test('M1: an X open that nothing upgrades keeps its X, and its cap give-up does not hold the next ask', async () => {
    const t = setup();
    await load(t);
    const h = await t.rt.openRite({ trigger: 'seal' });
    assert.deepEqual(triggersOf(t), ['seal']);
    h.close();
    await t.rt.openRite({ trigger: 'last_bell' });
    assert.deepEqual(triggersOf(t), ['seal', 'last_bell']);
});

test('M1: a wrong-KO screen already up loses its X when the tide crosses, stays open, and closes on its normal path', async () => {
    const t = setup();
    await load(t);
    const h = await t.rt.openRite({ trigger: 'wrong_ko' });
    assert.equal(h.x, true);
    t.g.doom_threshold_rite = true;
    const again = await t.rt.openRite({ trigger: 'tide' });
    assert.equal(again, h, 'the same screen');
    assert.equal(h.x, false, 'its X is dropped');
    assert.equal(h.drops, 1);
    assert.equal(h.isOpen(), true, 'it stays open');
    assert.deepEqual(triggersOf(t), ['wrong_ko'], 'no second screen');
    await t.rt.openRite({ trigger: 'tide' });
    assert.equal(h.drops, 1, 'a second tide changes nothing');
    h.close();
    assert.equal(h.isOpen(), false);
});

test('M1: an X trigger arriving at an open screen keeps the screen as it is', async () => {
    const t = setup();
    await load(t);
    const h = await t.rt.openRite({ trigger: 'wrong_ko' });
    await t.rt.openRite({ trigger: 'seal' });
    assert.equal(h.drops, 0);
    assert.equal(h.x, true);
});

test('m1: a game menu opened during the rite fetch holds the open until it closes', async () => {
    const t = setup();
    await load(t);
    await openWithMenuDuringFetch(t, 0);
    assert.deepEqual(triggersOf(t), ['tide']);
});

test('m-D: a failed re-fetch keeps the earlier good tide answer', async () => {
    const t2 = setup({ refetchMs: 100, riteFailAfter: 1 });
    await load(t2);
    await openWithMenuDuringFetch(t2, 5000);
    assert.equal(t2.order.filter((r) => r === 'rite').length, 2);
    const view = t2.rite.opens[t2.rite.opens.length - 1].view;
    assert.notEqual(view.unavailable, true, 'the screen still shows the first answer');
});

test('m-D: a long wait after the rite fetch asks for the tide again; a short one does not', async () => {
    // The same 5 s wait on a moved clock, either side of the limit: a stall of seconds cannot cross 100000 ms
    for (const [refetchMs, expected] of [[100, 2], [100000, 1]]) {
        const t2 = setup({ refetchMs });
        await load(t2);
        await openWithMenuDuringFetch(t2, 5000);
        assert.equal(t2.order.filter((r) => r === 'rite').length, expected, `refetchMs ${refetchMs}`);
    }
});

test('the stamp (pq_finale) closes an open rite, but not the one a go_below call is closing itself', async () => {
    const t = setup({ goBelow: () => new Promise((r) => setTimeout(() => r({ ok: true, trigger: 'seal', effects: [], credits: [] }), 80)) });
    await load(t);
    const h = await t.rt.openRite({ trigger: 'tide' });
    assert.ok(h.isOpen());
    const going = t.rt.doGoBelow();
    t.g.pq_finale = true;
    t.dispatcher.emit('global_variable_changed:pq_finale', {});
    assert.ok(h.isOpen(), 'mid go_below: the screen closes itself');
    await going;
    h.close();
    const t2 = setup();
    await load(t2);
    const h2 = await t2.rt.openRite({ trigger: 'tide' });
    t2.g.pq_finale = true;
    t2.dispatcher.emit('global_variable_changed:pq_finale', {});
    assert.equal(h2.isOpen(), false, 'a stamp from elsewhere closes a stale rite');
});

test('the stamp with the flag unset closes nothing', async () => {
    const t = setup();
    await load(t);
    const h = await t.rt.openRite({ trigger: 'tide' });
    t.dispatcher.emit('global_variable_changed:pq_finale', {});
    assert.ok(h.isOpen());
});

// ---- fighting seeding ------------------------------------------------------------------------------------------------
test('a reload mid-fight: the case view fighting list is seeded, and a member already KO settles', async () => {
    globalThis.window = globalThis.window || {};
    const t = setup({ fighting: ['ded_x', 'ded_not_a_suspect'] });
    globalThis.window.npcHostileSystem = { isNPCKO: (id) => id === 'ded_x' };
    await load(t);
    // a settle before the fight has run 4 s answers too_soon, so it waits that out
    await until(() => t.order.includes('settle'), 'the settle');
    await polls(); // room for a second one to show
    assert.deepEqual(t.order.filter((r) => r === 'settle'), ['settle'], 'one settle, for the listed suspect only');
});

test('a reload after the stamp seeds nothing', async () => {
    const t = setup({ fighting: ['ded_x'], finale: true });
    globalThis.window.npcHostileSystem = { isNPCKO: () => true };
    await load(t);
    await wait(4600); // longer than the 4 s the engine waits before a seeded settle
    assert.deepEqual(t.order.filter((r) => r === 'settle'), []);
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
