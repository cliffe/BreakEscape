// E4: the full-meter (tide) rite screen waits for a live fight to end and for that fight's settle to answer, and never
// waits for good. Drives the real openRite / whenRiteMayOpen of deduction-runtime.js; only the screen module is a stub.
// Run with: node test/js/rite-waits-for-fight.test.mjs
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
  c.order.push('screen');
  const h = { open: true, isOpen: () => h.open, hasX: () => false, dropX: () => false, close: () => { h.open = false; } };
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
const LIMIT_MS = 20000; // a loaded machine stalls timers: nothing assumes work is done after a set time
async function until(cond, what) {
    const end = performance.now() + LIMIT_MS;
    while (!cond()) {
        assert.ok(performance.now() < end, `timed out waiting for ${what}`);
        await wait(5);
    }
}
/** The fight as the game reports it (player-damage-interrupt.js playerInFight), with a count of reads. */
function fight(on = false) {
    const f = { on, reads: 0 };
    globalThis.window.playerInFight = () => { f.reads++; return f.on; };
    return f;
}
/** Enough reads of the fight that an unheld wait would long since have gone ahead (idleMs / pollMs is 4). */
// An open that never looks at the fight stops the wait too, so the assertion after it says what went wrong.
const lookedAt = async (f, t) => { f.reads = 0; await until(() => f.reads >= 20 || t.rite.opens.length > 0, 'the wait to look at the fight'); };

/**
 * One quests case with member ded_x. `fighting` seeds an open accusation as a reload does (case view `fighting`);
 * it is dated 5 s back so a settle need not wait out the 4 s minimum fight. `settleWith` answers each settle.
 */
function setup({ fighting = null, caseExtra = {}, globals = {}, settleWith = async () => ({ ok: true, settled: true }), capMs = 600000, settleCapMs, fightCeilingMs, accuseWith = async () => ({ ok: true }) } = {}) {
    const order = [];
    globalThis.__rite = { opens: [], order };
    const g = { ...globals };
    const scenario = {
        social: { deduction: { suspects: ['ded_x'], slots: [{ id: 'access', label: 'Access' }], profiles: [], clues: {}, tiers: [{ at: 0, label: 'Quiet' }], quests: { ded_x: { ask: 'x' } } } },
        deductionCase: { quests: ['ded_x'], ...caseExtra, ...(fighting ? { fighting } : {}) }
    };
    const dispatcher = new Dispatcher();
    const ko = { npc: false, hostile: true };
    const calmed = [];
    globalThis.document = { body: { appendChild() {} }, createElement: () => ({ setAttribute() {}, style: {}, remove() {} }) };
    globalThis.window = {
        gameState: { globalVariables: g },
        gameScenario: scenario,
        addEventListener() {}, removeEventListener() {},
        applyActions: async () => {},
        questLeaveHoldSize: () => 0,
        npcHostileSystem: { isNPCKO: () => ko.npc, isNPCHostile: () => ko.hostile, setNPCHostile: (id, v) => { ko.hostile = v; if (!v) calmed.push(id); } },
        stateSync: { nextClientTs() { return 1; }, applyServerWrites() {}, sync() {}, async syncConfirmed() { return true; } }
    };
    let riteHeld = null; // the next /rite answer waits for this
    const api = {
        async post(endpoint, body) {
            const route = endpoint.split('/').pop();
            order.push(route);
            if (route === 'rite') { if (riteHeld) { const h = riteHeld; riteHeld = null; await h; } return { ok: true, level: 100, max: 100, drift: 0, causes: [], finale: false }; }
            if (route === 'settle') { const out = await settleWith(body); order.push(body.lost ? 'settled-lost' : 'settled'); return out; }
            if (route === 'accuse') return accuseWith(body);
            return {};
        }
    };
    const real = Date.now;
    Date.now = () => real() - 5000; // the seeded accusation's start: 5 s ago
    let rt;
    try {
        rt = RT.installDeductionRuntime({ scenario, dispatcher, api, idleMs: 20, pollMs: 5,
            riteTimings: { settleMs: 10, retryMs: 10, capMs, ...(settleCapMs ? { settleCapMs } : {}), ...(fightCeilingMs ? { fightCeilingMs } : {}) } });
    } finally { Date.now = real; }
    return { rt, order, g, dispatcher, ko, calmed, rite: globalThis.__rite, holdRite: (pr) => { riteHeld = pr; } };
}
const opened = (t) => t.rite.opens.length;
const load = async (t) => {
    const real = Date.now;
    Date.now = () => real() - 5000;
    try { t.dispatcher.emit('game_loaded', {}); await settle(); } finally { Date.now = real; }
};

test('a tide that fills mid-fight waits for the fight, even past the 30 s cap, and opens soon after it ends', async () => {
    const t = setup({ capMs: 40 });
    await load(t);
    const f = fight(true);
    const p = t.rt.openRite({ trigger: 'tide' });
    await wait(80); // past the cap
    await lookedAt(f, t);
    assert.equal(opened(t), 0, 'no rite over a live fight, cap or no cap');
    f.on = false;
    const h = await p;
    assert.ok(h && h.isOpen(), 'opens once the fight is over');
    assert.equal(t.rite.opens[0].view.trigger, 'tide');
    t.rt.uninstall();
});

test('a fight that starts during the settle pause holds it', async () => {
    const t = setup();
    await load(t);
    const f = fight(false);
    // calm at the first look, fighting from the second (the look after the pause) until the test ends it
    let looks = 0;
    globalThis.window.playerInFight = () => { f.reads++; looks++; return looks >= 2 && f.on !== false; };
    f.on = null;
    const p = t.rt.openRite({ trigger: 'tide' });
    await until(() => looks >= 2 || opened(t) > 0, 'the look after the pause');
    await lookedAt(f, t);
    assert.equal(opened(t), 0, 'the fight that began in the pause holds it');
    f.on = false;
    await p;
    assert.equal(opened(t), 1);
    t.rt.uninstall();
});

test('a fight that starts during the rite fetch sends it back to the wait', async () => {
    const t = setup();
    await load(t);
    const f = fight(false);
    let answer;
    t.holdRite(new Promise((r) => { answer = r; }));
    const p = t.rt.openRite({ trigger: 'tide' });
    await until(() => t.order.includes('rite'), 'the rite fetch');
    f.on = true;
    answer();
    await lookedAt(f, t);
    assert.equal(opened(t), 0, 'held while the fight is on');
    f.on = false;
    await p;
    assert.equal(opened(t), 1);
    t.rt.uninstall();
});

test('the last cultist falls in that fight: the settle answers before the screen opens', async () => {
    let answerSettle;
    const settleHeld = new Promise((r) => { answerSettle = r; });
    const t = setup({ fighting: ['ded_x'], settleWith: async () => { await settleHeld; return { ok: true, settled: true }; } });
    await load(t);
    const f = fight(true);
    const p = t.rt.openRite({ trigger: 'tide' });
    await lookedAt(f, t);
    // the winning blow: the member goes down, the fight is over in the same moment
    t.ko.npc = true;
    t.dispatcher.emit('npc_ko', { npcId: 'ded_x' });
    f.on = false;
    await until(() => t.order.includes('settle'), 'the settle request');
    await lookedAt(f, t);
    assert.equal(opened(t), 0, 'the screen waits for the settle in flight');
    answerSettle();
    await p;
    assert.equal(opened(t), 1);
    const o = t.order;
    assert.ok(o.indexOf('settled') >= 0 && o.indexOf('settled') < o.indexOf('screen'), `settled before the screen: ${o.join(',')}`);
    t.rt.uninstall();
});

test('searchBody: a member knocked out in that fight and not yet searched does not hold it (GO BELOW settles them)', async () => {
    const t = setup({ fighting: ['ded_x'], caseExtra: { searchBody: true } });
    await load(t);
    const f = fight(true);
    const p = t.rt.openRite({ trigger: 'tide' });
    await lookedAt(f, t);
    assert.equal(opened(t), 0);
    t.ko.npc = true;
    t.dispatcher.emit('npc_ko', { npcId: 'ded_x' });
    f.on = false;
    await p;
    assert.equal(opened(t), 1);
    assert.ok(!t.order.includes('settle'), 'no search was made for the player');
    t.rt.uninstall();
});

test('never for good: the player is knocked out mid-fight; once up, the screen opens', async () => {
    const t = setup({ fighting: ['ded_x'] });
    await load(t);
    const f = fight(true);
    let down = false;
    let downReads = 0;
    globalThis.window.playerIsKnockedOut = () => { downReads++; return down; };
    const p = t.rt.openRite({ trigger: 'tide' });
    await lookedAt(f, t);
    down = true;
    t.dispatcher.emit('player_ko', {});
    await until(() => t.order.includes('settled-lost'), 'the lost settle');
    downReads = 0; // while down, the idle wait holds before the fight is read: count its looks at the knock-out
    await until(() => downReads >= 20 || opened(t) > 0, 'the wait to look at the knock-out');
    assert.equal(opened(t), 0, 'not over a knocked-out player');
    down = false;
    f.on = false; // the member was calmed by the lost settle, and the last hit ages out
    await p;
    assert.equal(opened(t), 1);
    t.rt.uninstall();
});

test('never for good: the player runs and the fight lapses; the accusation stays open and does not hold it', async () => {
    const t = setup({ fighting: ['ded_x'] });
    await load(t);
    const f = fight(true);
    const p = t.rt.openRite({ trigger: 'tide' });
    await lookedAt(f, t);
    assert.equal(opened(t), 0);
    f.on = false; // out of range, no recent hit
    await p;
    assert.equal(opened(t), 1);
    assert.ok(!t.order.includes('settle'), 'nothing was settled: the accusation is still open');
    t.rt.uninstall();
});

test('never for good: the opponent leaves the room; the screen opens', async () => {
    const t = setup({ fighting: ['ded_x'] });
    await load(t);
    const f = fight(true);
    const p = t.rt.openRite({ trigger: 'tide' });
    await lookedAt(f, t);
    t.ko.hostile = false; // the member walks out of the room: no one in range
    f.on = false;
    await p;
    assert.equal(opened(t), 1);
    t.rt.uninstall();
});

test('never for good: a reload mid-fight with the tide standing reopens the screen', async () => {
    const t = setup({ fighting: ['ded_x'], globals: { doom_threshold_rite: true } });
    fight(false); // after a reload nobody is fighting yet
    await load(t);
    await until(() => opened(t) === 1, 'the reopen');
    assert.equal(t.rite.opens[0].view.trigger, 'tide');
    t.rt.uninstall();
});

test('never for good: a refused settle does not hold it', async () => {
    const refused = Object.assign(new Error('no'), { status: 422, body: { reason: 'refused' } });
    const t = setup({ fighting: ['ded_x'], settleWith: async () => { throw refused; } });
    await load(t);
    const f = fight(true);
    const p = t.rt.openRite({ trigger: 'tide' });
    await lookedAt(f, t);
    t.ko.npc = true;
    t.dispatcher.emit('npc_ko', { npcId: 'ded_x' });
    f.on = false;
    await p;
    assert.equal(opened(t), 1);
    t.rt.uninstall();
});

test('never for good: an offline settle (every try fails) does not hold it', async () => {
    const offline = Object.assign(new Error('net'), { status: 0 });
    const t = setup({ fighting: ['ded_x'], settleWith: async () => { throw offline; } });
    await load(t);
    const f = fight(true);
    const p = t.rt.openRite({ trigger: 'tide' });
    await lookedAt(f, t);
    t.ko.npc = true;
    t.dispatcher.emit('npc_ko', { npcId: 'ded_x' });
    f.on = false;
    await p; // settleAfterKo gives up after its last try (about 5 s)
    assert.equal(opened(t), 1);
    assert.ok(t.order.filter((r) => r === 'settle').length >= 2, 'the settle was retried first');
    t.rt.uninstall();
});

test('never for good: a settle still busy past its cap stops holding the wait', async () => {
    let answerSettle;
    const settleHeld = new Promise((r) => { answerSettle = r; });
    const t = setup({ fighting: ['ded_x'], settleWith: async () => { await settleHeld; return { ok: true }; } });
    await load(t);
    const f = fight(false);
    t.ko.npc = true;
    t.dispatcher.emit('npc_ko', { npcId: 'ded_x' });
    await until(() => t.order.includes('settle'), 'the settle request');
    let held = null;
    t.rt.whenRiteMayOpen({ fight: true, settleCapMs: 600000 }).then((v) => { held = v; });
    f.reads = 0;
    await until(() => f.reads >= 20 || held !== null, 'the wait to look at the settle');
    assert.equal(held, null, 'a settle in flight holds the wait');
    let ok = null;
    t.rt.whenRiteMayOpen({ fight: true, settleCapMs: 60 }).then((v) => { ok = v; });
    await until(() => ok !== null, 'the wait to give up on the settle');
    assert.equal(ok, true, 'the wait goes ahead past the settle cap');
    answerSettle();
    t.rt.uninstall();
});

for (const trigger of ['seal', 'last_bell', 'all_revealed']) {
    test(`other triggers are unchanged: ${trigger} does not wait for a fight`, async () => {
        const t = setup();
        await load(t);
        fight(true);
        const h = await t.rt.openRite({ trigger });
        assert.ok(h && h.isOpen(), `${trigger} opens over a live fight as today`);
        t.rt.uninstall();
    });
}

test('a tide joining a waiting X open gets the fight wait too', async () => {
    const t = setup();
    await load(t);
    const f = fight(false);
    globalThis.window.gameMenuOpen = true; // keeps the seal open waiting
    const p = t.rt.openRite({ trigger: 'seal' });
    await wait(30);
    t.rt.openRite({ trigger: 'tide' });
    f.on = true;
    globalThis.window.gameMenuOpen = false;
    await lookedAt(f, t);
    assert.equal(opened(t), 0, 'the joined tide holds the open over the fight');
    f.on = false;
    await p;
    assert.equal(t.rite.opens[0].view.trigger, 'tide');
    t.rt.uninstall();
});

// ---- the two-minute ceiling: one total from the moment the meter filled ---------------------------------------
/** The server fills the meter: the global is written and announced. */
const fill = (t) => { t.g.doom_threshold_rite = true; t.dispatcher.emit('global_variable_changed:doom_threshold_rite', { name: 'doom_threshold_rite', value: true }); };
/** Load on the real clock, so a ceiling counted from the load is not already 5 s old. */
const loadNow = async (t) => { t.dispatcher.emit('game_loaded', {}); await settle(); };
/** Looks at `spy` for a while: long enough that an unheld wait would have opened. */
const stillShut = async (t, what, ms = 120) => { await wait(ms); assert.equal(opened(t), 0, what); };

test('a fight that goes on for good holds the full meter two minutes and no longer (the ceiling)', async () => {
    const t = setup({ fighting: ['ded_x'], fightCeilingMs: 200 });
    await load(t);
    fight(true); // a chaser that keeps moving never lapses
    fill(t);
    await t.rt.openRite({ trigger: 'tide' });
    assert.equal(opened(t), 1);
    t.rt.uninstall();
});

test('one total: fights that come and go do not restart it', async () => {
    const t = setup({ fightCeilingMs: 400 });
    await load(t);
    const f = fight(true);
    globalThis.window.gameMenuOpen = true; // keeps it shut while the fights change over
    fill(t);
    const p = t.rt.openRite({ trigger: 'tide' });
    for (let i = 0; i < 6; i++) { await wait(80); f.on = !f.on; }
    f.on = true; // a new fight, after the total has run out
    globalThis.window.gameMenuOpen = false;
    await until(() => opened(t) === 1, 'the open over the new fight');
    await p;
    t.rt.uninstall();
});

test('counted from the fill, not the first hold: a fight started afterwards gets no fresh wait', async () => {
    const t = setup({ fightCeilingMs: 100 });
    await load(t);
    const f = fight(false);
    fill(t);
    await wait(160);
    f.on = true;
    t.rt.openRite({ trigger: 'tide' });
    await until(() => opened(t) === 1, 'the open');
    t.rt.uninstall();
});

test('out of time mid-fight: the enemy is calmed, nothing is saved as a result, and a reload reaches the finale', async () => {
    const t = setup({ fighting: ['ded_x'], fightCeilingMs: 150 });
    await load(t);
    fight(true);
    fill(t);
    await t.rt.openRite({ trigger: 'tide' });
    assert.equal(opened(t), 1);
    assert.equal(t.ko.hostile, false, 'no fight runs on behind the screen');
    assert.deepEqual(t.calmed, ['ded_x']);
    assert.equal(t.ko.npc, false, 'not beaten');
    assert.ok(!t.order.includes('settle'), 'no result posted, won or lost');
    t.rt.uninstall();
    // the reload, straight after: the accusation is still open at the server, the calm was saved
    const u = setup({ fighting: ['ded_x'], globals: { doom_threshold_rite: true } });
    u.ko.hostile = false;
    fight(false);
    await loadNow(u);
    await until(() => opened(u) === 1, 'the reopen');
    assert.ok(!u.order.includes('settle'), 'still not beaten, and nothing posted for them');
    u.rt.uninstall();
});

test('after a reload with the meter full, the ceiling counts from the load', async () => {
    const t = setup({ fighting: ['ded_x'], globals: { doom_threshold_rite: true }, fightCeilingMs: 200 });
    fight(true); // the restored hostile is still at the player
    await loadNow(t);
    await until(() => opened(t) === 1, 'the reopen');
    assert.equal(t.ko.hostile, false);
    t.rt.uninstall();
});

test('out of time, a settle in flight is still let finish', async () => {
    let answerSettle;
    const settleHeld = new Promise((r) => { answerSettle = r; });
    const t = setup({ fighting: ['ded_x'], fightCeilingMs: 60, settleWith: async () => { await settleHeld; return { ok: true, settled: true }; } });
    await load(t);
    fight(true);
    t.ko.npc = true;
    t.dispatcher.emit('npc_ko', { npcId: 'ded_x' });
    await until(() => t.order.includes('settle'), 'the settle request');
    fill(t);
    t.rt.openRite({ trigger: 'tide' });
    await stillShut(t, 'the result is being saved', 200);
    answerSettle();
    await until(() => opened(t) === 1, 'the open');
    assert.ok(t.order.indexOf('settled') < t.order.indexOf('screen'));
    t.rt.uninstall();
});

test('out of time, a reveal held or spoken on screen is let finish', async () => {
    for (const reveal of ['held chat', 'line on screen']) {
        const t = setup({ fightCeilingMs: 600, capMs: 500 });
        await load(t);
        let up = true;
        if (reveal === 'held chat') globalThis.window.questLeaveHoldSize = () => (up ? 1 : 0);
        else globalThis.document.querySelector = (sel) => (up && sel.includes('npc-bark--speech') ? {} : null);
        fight(true); // held past the 30 s cap (capMs) before the ceiling runs out
        fill(t);
        t.rt.openRite({ trigger: 'tide' });
        await stillShut(t, `not over the ${reveal}`, 750);
        up = false;
        await until(() => opened(t) === 1, 'the open');
        t.rt.uninstall();
    }
});

/** A punch at ded_x: the accuse confirm answers `yes` once `confirm.answer` is called. */
function punch(t) {
    const confirm = { open: false, answer: null };
    t.ko.hostile = false;
    globalThis.window.gameConfirmOpen = () => confirm.open;
    globalThis.window.gameConfirm = () => new Promise((r) => { confirm.open = true; confirm.answer = (yes) => { confirm.open = false; r(yes); }; });
    confirm.done = t.rt.startFight('ded_x');
    return confirm;
}

test('the accuse confirm box holds it, before the ceiling and after, until the player answers', async () => {
    for (const fightCeilingMs of [600000, 40]) {
        const t = setup({ fightCeilingMs });
        await load(t);
        fight(false);
        const c = punch(t);
        fill(t);
        t.rt.openRite({ trigger: 'tide' });
        await stillShut(t, 'not over the question', 200);
        c.answer(false); // "Not yet"
        await until(() => opened(t) === 1, 'the open');
        t.rt.uninstall();
    }
});

test('an accusation still being answered holds it, past the ceiling too', async () => {
    let answer;
    const held = new Promise((r) => { answer = r; });
    const t = setup({ fightCeilingMs: 40, accuseWith: async () => { await held; return { ok: true }; } });
    await load(t);
    fight(false);
    const c = punch(t);
    c.answer(true);
    await until(() => t.order.includes('accuse'), 'the accusation');
    fill(t);
    t.rt.openRite({ trigger: 'tide' });
    await stillShut(t, 'not over an accusation being answered', 200);
    answer();
    await until(() => opened(t) === 1, 'the open');
    assert.equal((await c.done).started, true);
    t.rt.uninstall();
});

test('an accusation that never answers stops holding it at the settle cap, and a late answer lands no punch', async () => {
    let answer;
    const held = new Promise((r) => { answer = r; });
    const t = setup({ settleCapMs: 100, accuseWith: async () => { await held; return { ok: true }; } });
    await load(t);
    fight(false);
    const c = punch(t);
    c.answer(true);
    await until(() => t.order.includes('accuse'), 'the accusation');
    fill(t);
    await t.rt.openRite({ trigger: 'tide' });
    assert.equal(opened(t), 1);
    answer();
    assert.equal((await c.done).started, false, 'no fight behind the screen');
    t.rt.uninstall();
});

test('a KO during the rite fetch: the settle goes first and the tide level is asked for again', async () => {
    const t = setup({ fighting: ['ded_x'] });
    await load(t);
    const f = fight(false);
    let answer;
    t.holdRite(new Promise((r) => { answer = r; }));
    const p = t.rt.openRite({ trigger: 'tide' });
    await until(() => t.order.includes('rite'), 'the rite fetch');
    t.ko.npc = true;
    t.dispatcher.emit('npc_ko', { npcId: 'ded_x' });
    f.on = false;
    await settle();
    answer();
    await p;
    assert.equal(t.order.filter((r) => r === 'rite').length, 2, t.order.join(','));
    assert.ok(t.order.indexOf('settled') < t.order.lastIndexOf('rite'), t.order.join(','));
    t.rt.uninstall();
});

test('a reload with the tide standing and everyone unmasked still waits for a fight', async () => {
    const t = setup({ globals: { doom_threshold_rite: true, pq_all_revealed: true } });
    const f = fight(true);
    await loadNow(t);
    await lookedAt(f, t);
    assert.equal(opened(t), 0);
    f.on = false;
    await until(() => opened(t) === 1, 'the reopen');
    assert.equal(t.rite.opens[0].view.trigger, 'all_revealed');
    t.rt.uninstall();
});

test('the feet gauge keeps its own readout when the bar is not installed yet', async () => {
    const t = setup();
    globalThis.window.gameScenario.doom = { display: { format: 'unit', unit: 'ft' } };
    await load(t);
    fight(false);
    await t.rt.openRite({ trigger: 'tide' });
    assert.deepEqual(t.rite.opens[0].view.display, { format: 'unit', unit: 'ft' });
    t.rt.uninstall();
});

test('"Not yet" stands: the ceiling never opens a screen the player turned down', async () => {
    const t = setup({ fightCeilingMs: 40 });
    await load(t);
    fight(false);
    globalThis.window.gameConfirm = async () => false;
    fill(t);
    assert.equal(await t.rt.openRite({ trigger: 'wrong_ko', ask: 'Go down now?' }), null);
    await stillShut(t, 'nothing opens by itself');
    t.rt.uninstall();
});

// ---- ENG review R3 -------------------------------------------------------------------------------------------
test('a fight that starts during the second fetch is waited for too', async () => {
    const t = setup();
    await load(t);
    const f = fight(false);
    let first, second;
    t.holdRite(new Promise((r) => { first = r; }));
    const p = t.rt.openRite({ trigger: 'tide' });
    await until(() => t.order.includes('rite'), 'the rite fetch');
    f.on = true;
    t.holdRite(new Promise((r) => { second = r; }));
    first();
    await lookedAt(f, t);
    f.on = false;
    await until(() => t.order.filter((r) => r === 'rite').length === 2, 'the second fetch');
    f.on = true;
    second();
    await lookedAt(f, t);
    assert.equal(opened(t), 0, 'held while the new fight is on');
    f.on = false;
    await p;
    assert.equal(opened(t), 1);
    t.rt.uninstall();
});

test('out of time, a hostile in another room who is no part of the case is left hostile', async () => {
    const t = setup({ fighting: ['ded_x'], fightCeilingMs: 60 });
    await load(t);
    const hostile = new Set(['ded_x', 'guard_here', 'guard_far']);
    const npcs = new Map([['guard_here', { roomId: 'hall' }], ['guard_far', { roomId: 'cellar' }]]);
    globalThis.window.npcHostileSystem = { isNPCKO: () => false, isNPCHostile: (id) => hostile.has(id), setNPCHostile: (id, v) => { if (!v) hostile.delete(id); } };
    globalThis.window.npcManager = { npcs, getNPC: (id) => npcs.get(id) };
    globalThis.window.currentPlayerRoom = 'hall';
    fight(true);
    fill(t);
    await t.rt.openRite({ trigger: 'tide' });
    assert.equal(opened(t), 1);
    assert.deepEqual([...hostile], ['guard_far']);
    t.rt.uninstall();
});

test('out of time, a hostile accused is calmed even when no live fight is reported', async () => {
    const t = setup({ fighting: ['ded_x'], fightCeilingMs: 60 });
    await load(t);
    fight(false); // a capped chase, or a chaser in another room
    fill(t);
    await wait(120);
    await t.rt.openRite({ trigger: 'tide' });
    assert.equal(opened(t), 1);
    assert.equal(t.ko.hostile, false);
    assert.deepEqual(t.calmed, ['ded_x']);
    t.rt.uninstall();
});

test('before the limit, a reveal line on screen is waited for, and no longer than the 30 s cap', async () => {
    for (const capMs of [600000, 150]) {
        const t = setup({ capMs });
        await load(t);
        let up = true;
        globalThis.document.querySelector = (sel) => (up && sel.includes('npc-bark--speech') ? {} : null);
        fight(false);
        fill(t);
        const p = t.rt.openRite({ trigger: 'tide' });
        if (capMs > 1000) {
            await stillShut(t, 'not over the line', 200);
            up = false;
        }
        await p; // with the short cap the line never leaves
        assert.equal(opened(t), 1);
        t.rt.uninstall();
    }
});

// ---- the real route: the server's answer reaches the threat bar, which asks for the finale -------------------------
const doomUrl = dataUrl(['global-writer', 'vm-context-pause', 'doom-strings', 'player-idle'].reduce(
    (src, name) => src.split(`'./${name}.js'`).join(`'${name === 'global-writer' ? writerUrl : name === 'player-idle' ? idleUrl : dataUrl(read(`systems/${name}.js`))}'`),
    read('systems/doom-bar.js')));

test('through the threat bar: a fight that never ends holds the finale until two minutes from the fill, then it opens', async () => {
    const { installDoomBar } = await import(doomUrl);
    const t = setup({ fighting: ['ded_x'] }); // the real two minutes, with the clock moved on
    await loadNow(t);
    fight(true);
    const real = Date.now;
    let ahead = 0;
    Date.now = () => real() + ahead;
    const w = globalThis.window;
    let handed = 0;
    w.applyActions = async (actions) => { for (const a of actions) if (a.type === 'open_rite') { handed++; w.deductionRuntime.openRite({ trigger: 'tide' }); } };
    w.gameAlert = () => {};
    const bar = installDoomBar({ scenario: { doom: { label: 'Storm', max: 100, start: 20, style: 'tide', display: {}, strings: {}, thresholds: [{ id: 'rite', at: 100, label: 'Ashore' }] } },
        dispatcher: t.dispatcher, api: { async post() { return {}; } }, idleMs: 20, idlePollMs: 5 });
    try {
        fill(t);
        bar.applyAnswer({ doom: { level: 100, crossed: ['rite'], recent: [] }, doomEffects: [{ token: 'doom:rite', actions: [{ type: 'open_rite' }], toast: '' }] }, 1);
        await until(() => handed === 1, 'the bar to ask for the finale during the fight');
        await stillShut(t, 'the fight still holds it at first');
        ahead = 118000;
        await stillShut(t, 'and just short of two minutes');
        ahead = 121000;
        await until(() => opened(t) === 1, 'the open at two minutes');
        assert.equal(t.ko.hostile, false, 'no fight left running behind the screen');
        assert.ok(!t.order.includes('settle'), 'and nothing saved as a result of it');
    } finally { Date.now = real; bar.uninstall(); t.rt.uninstall(); }
});
