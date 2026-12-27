// The runtime's openRite (personal quests S6c): the order of its calls, the data fallback, the double-open guard,
// the unmark when the screen fails to come up, and the reopen on a reload with the tide standing.
// The rite screen module is a stub here (a data URL cannot import it); rite-screen.test.mjs covers the real one.
// Run with: bin/test-js test/js/rite-wiring.test.mjs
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
  if (c.failOpen) throw new Error('screen failed');
  const h = { open: true, isOpen: () => h.open, close: () => { h.open = false; } };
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
// The rite waits for the load to settle (a real game always emits game_loaded)
const load = async (t) => { t.dispatcher.emit('game_loaded', {}); await settle(); };

function setup({ globals = {}, riteAnswer = { ok: true, level: 100, max: 100, drift: 0, causes: [], finale: false }, riteThrows = false, finale = false } = {}) {
    globalThis.__rite = { opens: [], handles: [], failOpen: false };
    const order = [];
    const g = { ...globals };
    const scenario = {
        social: { deduction: { suspects: ['ded_x'], slots: [{ id: 'access', label: 'Access' }], tiers: [{ at: 0, label: 'Quiet' }], quests: { a: { ask: 'x' } } } },
        deductionCase: finale ? { finale: true } : {}
    };
    const dispatcher = new Dispatcher();
    globalThis.document = { body: { appendChild() {} }, createElement: () => ({ setAttribute() {}, style: {}, remove() {} }) };
    globalThis.window = {
        gameState: { globalVariables: g },
        gameScenario: scenario,
        addEventListener() {},
        removeEventListener() {},
        stateSync: {
            nextClientTs() { return 1; },
            applyServerWrites() {},
            sync() {},
            async syncConfirmed() { order.push('syncConfirmed'); await new Promise((r) => setTimeout(r, 5)); return true; }
        }
    };
    const api = {
        async post(endpoint) {
            const route = endpoint.split('/').pop();
            order.push(route);
            if (route === 'rite') { if (riteThrows) { const e = new Error('net'); e.status = 0; throw e; } return riteAnswer; }
            if (route === 'go_below') return { ok: true, trigger: 'tide' };
            return {};
        }
    };
    const rt = RT.installDeductionRuntime({ scenario, dispatcher, api, idleMs: 20, pollMs: 5, riteTimings: { settleMs: 10, retryMs: 10, capMs: 400 } });
    return { rt, order, g, dispatcher, rite: globalThis.__rite };
}

test('Go below syncs the last-bell write first, then asks the server; the rite data is fetched before the screen opens', async () => {
    const t = setup({ globals: { pq_a_handed: true, pq_a_revealed: true } });
    await load(t);
    const h = await t.rt.openRite({ trigger: 'last_bell' });
    assert.ok(h && h.isOpen());
    assert.deepEqual(t.order, ['rite']);
    const opts = t.rite.opens[0];
    assert.equal(opts.view.trigger, 'last_bell');
    assert.equal(opts.view.data.level, 100);
    assert.equal(opts.view.unavailable, false);
    assert.equal(opts.view.atRite.length, 1, 'a member handed to and revealed is at the rite');
    const res = await opts.onGoBelow();
    assert.deepEqual(t.order, ['rite', 'syncConfirmed', 'go_below']);
    assert.equal(res.ok, true);
    t.rt.uninstall();
});

test('a failed rite fetch opens the screen with no data and marks it unavailable (no false "nothing you did")', async () => {
    const t = setup({ riteThrows: true, globals: { pq_a_handed: true } });
    await load(t);
    await t.rt.openRite({ trigger: 'tide' });
    const v = t.rite.opens[0].view;
    assert.deepEqual(v.data, {});
    assert.equal(v.unavailable, true);
    assert.equal(v.atRite.length, 0);
    t.rt.uninstall();
});

test('a second openRite, in flight or after, returns the open screen and stacks no second one', async () => {
    const t = setup();
    await load(t);
    const [a, b] = await Promise.all([t.rt.openRite({ trigger: 'tide' }), t.rt.openRite({ trigger: 'tide' })]);
    assert.equal(a, b);
    assert.equal(t.rite.opens.length, 1);
    assert.equal(await t.rt.openRite({ trigger: 'tide' }), a);
    assert.equal(t.rite.opens.length, 1);
    a.close();
    await t.rt.openRite({ trigger: 'tide' });
    assert.equal(t.rite.opens.length, 2, 'once closed, it may open again');
    t.rt.uninstall();
});

test('if the screen fails to come up on the tide trigger, the effect is not left marked as run', async () => {
    const t = setup({ globals: { 'doom_ran:doom:rite': true } });
    await load(t);
    t.rite.failOpen = true;
    const warn = console.warn; console.warn = () => {};
    const h = await t.rt.openRite({ trigger: 'tide' });
    console.warn = warn;
    assert.equal(h, null);
    assert.equal(t.g['doom_ran:doom:rite'], undefined);
    t.rt.uninstall();
    const u = setup({ globals: { 'doom_ran:doom:rite': true } });
    await load(u);
    u.rite.failOpen = true;
    console.warn = () => {};
    await u.rt.openRite({ trigger: 'seal' });
    console.warn = warn;
    assert.equal(u.g['doom_ran:doom:rite'], true, 'only the tide trigger clears the mark');
    u.rt.uninstall();
});

test('a reload with the tide standing and no finale reopens the screen with no X trigger once the load settles', async () => {
    const t = setup({ globals: { doom_threshold_rite: true } });
    t.dispatcher.emit('game_loaded', {});
    await wait(150);
    assert.equal(t.rite.opens.length, 1);
    assert.equal(t.rite.opens[0].view.trigger, 'tide');
    t.dispatcher.emit('game_loaded', {});
    await wait(60);
    assert.equal(t.rite.opens.length, 1, 'never twice');
    t.rt.uninstall();
});

test('a reload with everyone unmasked leaves the player in the game: they say when the rite starts', async () => {
    const a = setup({ globals: { pq_all_revealed: true, doom_threshold_rite: false } });
    a.dispatcher.emit('game_loaded', {});
    await wait(150);
    assert.equal(a.rite.opens.length, 0);
    await a.rt.openRite({ trigger: 'all_revealed' });
    assert.equal(a.rite.opens.length, 1, 'the handler can still open it');
    a.rt.uninstall();
    const b = setup({ globals: { pq_all_revealed: true, doom_threshold_rite: true } });
    b.dispatcher.emit('game_loaded', {});
    await wait(150);
    assert.equal(b.rite.opens.length, 1, 'the tide standing still reopens it');
    assert.equal(b.rite.opens[0].view.trigger, 'all_revealed');
    b.rt.uninstall();
});

test('no reopen when the tide is not standing, or the finale is stamped', async () => {
    const a = setup({ globals: { doom_threshold_rite: false } });
    a.dispatcher.emit('game_loaded', {});
    await wait(100);
    assert.equal(a.rite.opens.length, 0);
    a.rt.uninstall();
    const b = setup({ globals: { doom_threshold_rite: true }, finale: true });
    b.dispatcher.emit('game_loaded', {});
    await wait(100);
    assert.equal(b.rite.opens.length, 0);
    b.rt.uninstall();
});

test('after a successful Go below, a late openRite (the doom-bar replay) opens no second no-X screen (R2 m2)', async () => {
    const t = setup();
    await load(t);
    const h = await t.rt.openRite({ trigger: 'tide' });
    const res = await t.rite.opens[0].onGoBelow();
    assert.equal(res.ok, true);
    h.close();
    assert.equal(await t.rt.openRite({ trigger: 'tide' }), null);
    assert.equal(t.rite.opens.length, 1);
    t.rt.uninstall();
});

test('a successful Go below drops held speech before the screen closes', async () => {
    const t = setup();
    await load(t);
    const h = await t.rt.openRite({ trigger: 'tide' });
    const drops = [];
    globalThis.window.barkSystem = { dropHeldSpeech: (reason) => { drops.push({ reason, open: h.isOpen() }); return 1; } };
    const res = await t.rite.opens[0].onGoBelow();
    assert.equal(res.ok, true);
    assert.deepEqual(drops, [{ reason: 'went below', open: true }], 'dropped while the screen still holds the lines');
    delete globalThis.window.barkSystem;
    t.rt.uninstall();
});

test("the rite view is built with the gauge's own readout config", async () => {
    const t = setup();
    await load(t);
    const display = { format: 'unit', unit: 'ft', scale: 0.05, decimals: 1 };
    globalThis.window.doomBar = { config: { display } };
    await t.rt.openRite({ trigger: 'seal' });
    assert.deepEqual(t.rite.opens[0].view.display, display);
    t.rt.uninstall();
});

// ---- open_rite `ask`: the player is offered the screen first -----------------------------------------------------------

// gameConfirm that records its calls and answers when the test says so
function confirmStub() {
    const calls = [];
    window.gameConfirm = (...args) => new Promise((resolve) => calls.push({ args, answer: resolve }));
    return calls;
}
const asked = async (calls) => { for (let i = 0; i < 100 && !calls.length; i++) await wait(5); assert.equal(calls.length, 1, 'the question is up'); };

test('ask: Look now opens the screen, asked before the server fetch', async () => {
    const t = setup();
    await load(t);
    const calls = confirmStub();
    const p = t.rt.openRite({ trigger: 'seal', ask: '  Look?  ' });
    await asked(calls);
    assert.deepEqual(calls[0].args, ['Look?', 'Look now', 'Not yet']);
    assert.deepEqual(t.order, [], 'nothing is fetched while the question is up');
    calls[0].answer(true);
    assert.ok(await p);
    assert.equal(t.rite.opens.length, 1);
});

test('ask: Not yet opens and writes nothing, and a later call without ask opens', async () => {
    const t = setup();
    await load(t);
    const calls = confirmStub();
    const before = { ...t.g };
    const p = t.rt.openRite({ trigger: 'seal', ask: 'Look?' });
    await asked(calls);
    calls[0].answer(false);
    assert.equal(await p, null);
    assert.equal(t.rite.opens.length, 0);
    assert.deepEqual(t.order, []);
    assert.deepEqual(t.g, before);
    assert.ok(await t.rt.openRite({ trigger: 'seal' }));
    assert.equal(calls.length, 1);
});

test('ask: a second call without ask while the question is up does not ask twice', async () => {
    const t = setup();
    await load(t);
    const calls = confirmStub();
    const first = t.rt.openRite({ trigger: 'seal', ask: 'Look?' });
    await asked(calls);
    const second = t.rt.openRite({ trigger: 'seal' });
    calls[0].answer(true);
    assert.equal(await second, await first);
    assert.equal(calls.length, 1);
    assert.equal(t.rite.opens.length, 1);
});

test('ask: the tide never asks', async () => {
    const t = setup();
    await load(t);
    const calls = confirmStub();
    assert.ok(await t.rt.openRite({ trigger: 'tide', ask: 'Look?' }));
    assert.equal(calls.length, 0);
});

test('ask: a tide that arrives during the question opens the screen on Not yet', async () => {
    const t = setup();
    await load(t);
    const calls = confirmStub();
    const p = t.rt.openRite({ trigger: 'seal', ask: 'Look?' });
    await asked(calls);
    t.rt.openRite({ trigger: 'tide' });
    calls[0].answer(false);
    assert.ok(await p);
    assert.equal(t.rite.opens.length, 1);
    assert.equal(t.rite.opens[0].view.trigger, 'tide');
});

test('ask: absent, bad, or with no gameConfirm, the screen opens as before', async () => {
    for (const ask of [undefined, '', '   ', 7, true, 'x'.repeat(201)]) {
        const t = setup();
        await load(t);
        const calls = confirmStub();
        assert.ok(await t.rt.openRite({ trigger: 'seal', ask }), String(ask));
        assert.equal(calls.length, 0, String(ask));
    }
    const t = setup();
    await load(t);
    assert.ok(await t.rt.openRite({ trigger: 'seal', ask: 'Look?' }));
});
