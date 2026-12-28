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
function setup({ fighting = null, caseExtra = {}, globals = {}, settleWith = async () => ({ ok: true, settled: true }), capMs = 600000, settleCapMs } = {}) {
    const order = [];
    globalThis.__rite = { opens: [], order };
    const g = { ...globals };
    const scenario = {
        social: { deduction: { suspects: ['ded_x'], slots: [{ id: 'access', label: 'Access' }], profiles: [], clues: {}, tiers: [{ at: 0, label: 'Quiet' }], quests: { ded_x: { ask: 'x' } } } },
        deductionCase: { quests: ['ded_x'], ...caseExtra, ...(fighting ? { fighting } : {}) }
    };
    const dispatcher = new Dispatcher();
    const ko = { npc: false, hostile: true };
    globalThis.document = { body: { appendChild() {} }, createElement: () => ({ setAttribute() {}, style: {}, remove() {} }) };
    globalThis.window = {
        gameState: { globalVariables: g },
        gameScenario: scenario,
        addEventListener() {}, removeEventListener() {},
        applyActions: async () => {},
        questLeaveHoldSize: () => 0,
        npcHostileSystem: { isNPCKO: () => ko.npc, isNPCHostile: () => ko.hostile, setNPCHostile: (id, v) => { ko.hostile = v; } },
        stateSync: { nextClientTs() { return 1; }, applyServerWrites() {}, sync() {}, async syncConfirmed() { return true; } }
    };
    let riteHeld = null; // the next /rite answer waits for this
    const api = {
        async post(endpoint, body) {
            const route = endpoint.split('/').pop();
            order.push(route);
            if (route === 'rite') { if (riteHeld) { const h = riteHeld; riteHeld = null; await h; } return { ok: true, level: 100, max: 100, drift: 0, causes: [], finale: false }; }
            if (route === 'settle') { const out = await settleWith(body); order.push(body.lost ? 'settled-lost' : 'settled'); return out; }
            return {};
        }
    };
    const real = Date.now;
    Date.now = () => real() - 5000; // the seeded accusation's start: 5 s ago
    let rt;
    try {
        rt = RT.installDeductionRuntime({ scenario, dispatcher, api, idleMs: 20, pollMs: 5,
            riteTimings: { settleMs: 10, retryMs: 10, capMs, ...(settleCapMs ? { settleCapMs } : {}) } });
    } finally { Date.now = real; }
    return { rt, order, g, dispatcher, ko, rite: globalThis.__rite, holdRite: (pr) => { riteHeld = pr; } };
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
