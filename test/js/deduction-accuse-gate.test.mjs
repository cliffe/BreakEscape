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
    .split("'./body-search.js'").join(`'${dataUrl(read('systems/body-search.js'))}'`)
    .split("'./social-deduction.js'").join(`'${evalUrl}'`)
    .split("'./deduction-strings.js'").join(`'${stringsUrl}'`)
    .split("'./player-idle.js'").join(`'${idleUrl}'`)
    .split("'./global-writer.js'").join(`'${writerUrl}'`)
    .split("'./social-intel.js'").join(`'${intelUrl}'`)));
const { default: Dispatcher } = await import(dataUrl(read('systems/npc-events.js')));

const clone = (v) => JSON.parse(JSON.stringify(v));
const tick = () => new Promise((r) => setTimeout(r, 0));
const settle = async (n = 10) => { for (let i = 0; i < n; i++) await tick(); };

function setup({ accuseAnswer = { ok: true }, quests = ['ded_x'], settleAnswers = [], finale = false, knockouts, strings, accused = [] } = {}) {
    const scenario = clone({ social: FIX.social, deductionCase: { quests, accused, finale } });
    Object.assign(scenario.social.deduction, { slots: [{ id: 'access', label: 'Access' }] });
    if (knockouts !== undefined) scenario.social.deduction.verdicts = { ...(scenario.social.deduction.verdicts || {}), knockouts };
    if (strings) scenario.social.deduction.strings = strings;
    const toasts = [];
    const log = [];
    const hostile = new Set(); const ko = new Set(); const calmed = [];
    let koSync = () => Promise.resolve();
    globalThis.document = { body: { appendChild() {} }, createElement: () => ({ attrs: {}, style: {}, setAttribute() {}, remove() {} }) };
    globalThis.window = {
        gameState: { globalVariables: {} }, gameScenario: scenario, eventDispatcher: new Dispatcher(),
        gameAlert: (...a) => toasts.push(a), MinigameFramework: { currentMinigame: null },
        npcHostileSystem: { isNPCHostile: (s) => hostile.has(s), isNPCKO: (s) => ko.has(s), pendingKoSyncs: () => [koSync()],
            setNPCHostile: (s, on) => { if (!on) hostile.delete(s); calmed.push(s); } },
        addEventListener() {}, removeEventListener() {},
        stateSync: { nextClientTs: () => 1, applyServerWrites() {}, sync() {}, async syncConfirmed() { return true; } },
        async applyActions() {}
    };
    const api = { async post(endpoint, body) {
        const route = endpoint.split('/').pop();
        log.push({ route, body: clone(body) });
        if (route === 'accuse') return accuseAnswer;
        if (route === 'settle' && settleAnswers.length) {
            const a = settleAnswers.shift();
            if (a.ok === false) { const e = new Error('refused'); e.body = a; throw e; }
            if (a.network) throw new Error('network down');
            return a;
        }
        return { ok: true };
    } };
    const rt = RT.installDeductionRuntime({ scenario, dispatcher: window.eventDispatcher, api, verdictLimitMs: 200 });
    return { rt, toasts, log, hostile, ko, calmed, setKoSync: (f) => { koSync = f; } };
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
    assert.equal(asked[0][3].closeX, true); // the X closes; no Cancel button
    assert.doesNotMatch(asked[0][0], /errand/); // none taken
    await settle();
    assert.deepEqual(t.log.map((l) => l.route), ['accuse']);
    assert.deepEqual(t.log[0].body, { suspect: 'ded_x' });
    assert.equal(t.log.some((l) => l.route === 'verdict'), false);
    t.rt.uninstall();
});

test('the confirm names the errand only when one was taken and not handed over', async () => {
    for (const [globals, mentions] of [[{}, false], [{ pq_ded_x_taken: true }, true], [{ pq_ded_x_taken: true, pq_ded_x_handed: true }, false]]) {
        const { rt } = setup();
        Object.assign(window.gameState.globalVariables, globals);
        const asked = confirmWith([false]);
        await rt.startFight('ded_x');
        assert.equal(/their errand is off either way/.test(asked[0][0]), mentions, JSON.stringify(globals));
        assert.match(asked[0][0], /They'll fight.*honest person\.$/);
    }
});

test('accusing the same person again does not say the errand is off, in the same session or after a reload', async () => {
    const t = setup();
    window.gameState.globalVariables.pq_ded_x_taken = true;
    const asked = confirmWith([true, false]);
    assert.equal((await t.rt.startFight('ded_x')).started, true);
    await settle();
    await t.rt.startFight('ded_x');
    assert.equal(asked.length, 2);
    assert.match(asked[0][0], /their errand is off either way/);
    assert.doesNotMatch(asked[1][0], /errand/);
    t.rt.uninstall();
    const r = setup({ accused: ['ded_x'] });
    window.gameState.globalVariables.pq_ded_x_taken = true;
    const again = confirmWith([false]);
    await r.rt.startFight('ded_x');
    assert.doesNotMatch(again[0][0], /errand/);
    r.rt.uninstall();
});

test('somebody who already showed their side is not asked about: a plain line, no question, nothing posted', async () => {
    const t = setup();
    Object.assign(window.gameState.globalVariables, { pq_ded_x_taken: true, pq_ded_x_handed: true, pq_ded_x_revealed: true });
    const asked = confirmWith([true]);
    assert.deepEqual(await t.rt.startFight('ded_x'), { started: false, reason: 'revealed' });
    await settle();
    assert.equal(asked.length, 0);
    assert.equal(t.log.length, 0);
    assert.equal(t.toasts.length, 1);
    assert.match(String(t.toasts[0][0]), /^[^<>]+ has already shown you who they are\./);
    t.rt.uninstall();
    // handed in and nothing shown (an innocent, or the speech still to come): the question as before, nothing given away
    const h = setup();
    Object.assign(window.gameState.globalVariables, { pq_ded_x_taken: true, pq_ded_x_handed: true });
    const again = confirmWith([false]);
    assert.equal((await h.rt.startFight('ded_x')).reason, 'not yet');
    assert.equal(again.length, 1);
    h.rt.uninstall();
});
test('a blank accuseConfirm override counts as unset', async () => {
    const { rt } = setup({ strings: { accuseConfirm: '   ' } });
    const asked = confirmWith([false]);
    await rt.startFight('ded_x');
    assert.match(asked[0][0], /They'll fight/);
    assert.doesNotMatch(asked[0][0], /errand/);
    rt.uninstall();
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

// ---- ending the fight: wiring of settle and lost ------------------------------------------------------
const realNow = Date.now;
const later = (ms) => { const base = realNow(); Date.now = () => base + ms; };
const restoreNow = () => { Date.now = realNow; };

test('a member KO settles after the KO sync is confirmed, and retries on too_soon', async () => {
    const t = setup({ settleAnswers: [{ ok: false, reason: 'too_soon' }, { ok: true, settled: true }] });
    confirmWith([true]);
    await t.rt.startFight('ded_x');
    t.hostile.add('ded_x');
    const order = [];
    let release;
    t.setKoSync(() => new Promise((r) => { release = () => { order.push('ko-synced'); r(); }; }));
    later(5000);
    window.eventDispatcher.emit('npc_ko', { npcId: 'ded_x' });
    await settle();
    assert.equal(t.log.filter((l) => l.route === 'settle').length, 0, 'no settle before the KO sync lands');
    release();
    await new Promise((r) => setTimeout(r, 1300));
    restoreNow();
    const settles = t.log.filter((l) => l.route === 'settle');
    assert.equal(settles.length, 2);
    assert.deepEqual(settles[0].body, { suspect: 'ded_x' });
    assert.equal(t.log.some((l) => l.route === 'verdict'), false);
    t.rt.uninstall();
});

test('a member KO settle survives a network blip: it is retried, not dropped', async () => {
    const t = setup({ settleAnswers: [{ network: true }, { ok: true, settled: true }] });
    confirmWith([true]);
    await t.rt.startFight('ded_x');
    t.hostile.add('ded_x');
    later(5000);
    window.eventDispatcher.emit('npc_ko', { npcId: 'ded_x' });
    await new Promise((r) => setTimeout(r, 1300));
    restoreNow();
    assert.equal(t.log.filter((l) => l.route === 'settle').length, 2);
    t.rt.uninstall();
});

test('the player going down posts lost after the member KO sync, and calms the member', async () => {
    const t = setup();
    confirmWith([true]);
    await t.rt.startFight('ded_x');
    t.hostile.add('ded_x');
    let release;
    t.setKoSync(() => new Promise((r) => { release = r; }));
    window.eventDispatcher.emit('player_ko', {});
    await settle();
    assert.equal(t.log.filter((l) => l.route === 'settle').length, 0, 'lost waits for the KO syncs');
    release();
    await settle(20);
    const settles = t.log.filter((l) => l.route === 'settle');
    assert.deepEqual(settles.map((l) => l.body), [{ suspect: 'ded_x', lost: true }]);
    assert.deepEqual(t.calmed, ['ded_x']);
    t.rt.uninstall();
});

test('a lost settle that comes back too_soon because the member\'s KO landed hands over to the KO settle', async () => {
    const t = setup({ settleAnswers: [{ ok: false, reason: 'too_soon' }, { ok: true, settled: true }] });
    confirmWith([true]);
    await t.rt.startFight('ded_x');
    t.hostile.add('ded_x');
    // the member goes down while the sync before the lost settle is in flight
    t.setKoSync(async () => { t.ko.add('ded_x'); });
    later(5000);
    window.eventDispatcher.emit('player_ko', {});
    await new Promise((r) => setTimeout(r, 1300));
    restoreNow();
    const settles = t.log.filter((l) => l.route === 'settle');
    assert.deepEqual(settles.map((l) => l.body), [{ suspect: 'ded_x', lost: true }, { suspect: 'ded_x' }],
        'the lost settle is refused as early, then the KO settle goes without the lost flag');
    assert.deepEqual(t.calmed, [], 'a refused lost settle does not calm the member');
    t.rt.uninstall();
});

test('a punch below the finale says so and posts nothing', async () => {
    const t = setup({ finale: true });
    confirmWith([true]);
    assert.deepEqual(await t.rt.startFight('ded_x'), { started: false, reason: 'finale' });
    assert.equal(t.log.length, 0);
    assert.equal(t.toasts.length, 1);
    t.rt.uninstall();
});

// ---- the KO sweep in a quests case (B1): a settle, never a verdict ---------------------------------------
test('the KO sweep settles an accused member once, with the npc_ko event too, and records no verdict', async () => {
    const t = setup();
    confirmWith([true]);
    await t.rt.startFight('ded_x');
    t.hostile.add('ded_x');
    t.ko.add('ded_x');
    later(5000);
    t.rt.reconcileKOs();
    window.eventDispatcher.emit('npc_ko', { npcId: 'ded_x' });
    t.rt.reconcileKOs();
    await settle(30);
    restoreNow();
    assert.deepEqual(t.log.filter((l) => l.route === 'settle').map((l) => l.body), [{ suspect: 'ded_x' }]);
    assert.equal(t.log.some((l) => l.route === 'verdict'), false);
    // settled: a later sweep (a reload, a room change) posts nothing more
    t.rt.reconcileKOs();
    await settle(30);
    assert.equal(t.log.filter((l) => l.route === 'settle').length, 1);
    t.rt.uninstall();
});

test('the KO sweep posts nothing for a KO with no open accusation', async () => {
    const t = setup();
    t.ko.add('ded_x');
    t.rt.reconcileKOs();
    await settle(20);
    assert.equal(t.log.length, 0);
    t.rt.uninstall();
});

// ---- verdicts.knockouts "fight" is a no-op on a quests case (m08 slice 1, R1 M1) -------------------------
test('knockouts "fight" on a quests case behaves exactly as without the key: the gate confirms, a KO settles the accusation', async () => {
    const run = async (knockouts) => {
        const t = setup({ knockouts });
        const gate = t.rt.fightGate('ded_x');
        confirmWith([true]);
        assert.deepEqual(await t.rt.startFight('ded_x'), { started: true });
        t.hostile.add('ded_x');
        t.ko.add('ded_x');
        later(5000);
        window.eventDispatcher.emit('npc_ko', { npcId: 'ded_x' });
        await settle(30);
        restoreNow();
        const routes = t.log.map((l) => l.route);
        t.rt.uninstall();
        return { gate, routes };
    };
    const base = await run(undefined);
    const fight = await run('fight');
    assert.equal(base.gate, 'confirm');
    assert.equal(fight.gate, 'confirm', 'not "pass": the first punch still opens the accusation');
    assert.deepEqual(fight.routes, base.routes);
    assert.deepEqual(fight.routes, ['accuse', 'settle']);
});

test('the clues a settled fight hands over are named as from the fight, never as a favour', async () => {
    const t = setup({ settleAnswers: [{ ok: true, settled: true, facts: { x_one: { label: 'One' }, x_two: { label: 'Two' } } }] });
    confirmWith([true]);
    await t.rt.startFight('ded_x');
    t.hostile.add('ded_x');
    t.ko.add('ded_x');
    later(5000);
    window.eventDispatcher.emit('npc_ko', { npcId: 'ded_x' });
    await settle(30);
    restoreNow();
    const said = t.toasts.map((x) => x[0]).filter((x) => /^Noted:/.test(x));
    assert.equal(said.length, 1, JSON.stringify(t.toasts));
    assert.match(said[0], /^Noted: 2 clues from the fight with /);
    assert.doesNotMatch(said[0], /favour/);
    t.rt.uninstall();
});

// ---- the revolver (player-gun.js): the shot route accuses at the server; nothing here posts accuse ----
test('a shot posts only shot, with no confirm; the named members turn hostile with no first-punch warning', async () => {
    const t = setup();
    const asked = confirmWith([]);
    const emitted = [];
    window.eventDispatcher.on('npc_attacked:ded_y', (d) => emitted.push(d));
    const out = await t.rt.shot({ target: 'ded_x', members: ['ded_x', 'ded_y', 'staff'], shotId: 's1' });
    assert.equal(out.ok, true);
    assert.equal(asked.length, 0);
    assert.deepEqual(t.log.map((l) => l.route), ['shot']);
    assert.deepEqual(t.calmed, ['ded_y'], 'only the other member is turned hostile; the round lands on the target');
    assert.equal(emitted.length, 1);
    // what the punch path emits when the round lands on the target
    window.eventDispatcher.emit('npc_attacked:ded_x', { npcId: 'ded_x', wasFriendly: true });
    await settle();
    assert.equal(t.toasts.length, 0);
    t.rt.uninstall();
});

test('the shot target settles at once after its KO (the server backdated the accusation)', async () => {
    const t = setup({ settleAnswers: [{ ok: true, settled: true }] });
    await t.rt.shot({ target: 'ded_x', members: ['ded_x'], shotId: 's1' });
    t.hostile.add('ded_x');
    window.eventDispatcher.emit('npc_ko', { npcId: 'ded_x' });
    await new Promise((r) => setTimeout(r, 300));
    assert.equal(t.log.filter((l) => l.route === 'settle').length, 1);
    t.rt.uninstall();
});

test('a repeat answer with no server writes still sets the rounds from its count', async () => {
    const r = setup(); // the window stubs
    const writes = [];
    window.stateSync.applyServerWrites = (a) => writes.push(a);
    r.rt.uninstall();
    // a runtime whose config names the rounds global, answering as a repeat does
    const scenario = clone({ social: FIX.social, deductionCase: { quests: ['ded_x'], accused: [], finale: false } });
    scenario.social.deduction.shot = { roundsGlobal: 'bs_rounds' };
    const api = { async post() { return { ok: true, rounds: 4, doom: { level: 9 } }; } };
    const rt = RT.installDeductionRuntime({ scenario, dispatcher: window.eventDispatcher, api, verdictLimitMs: 200 });
    await rt.shot({ target: 'ded_x', members: [], shotId: 's1' });
    assert.ok(writes.some((w) => w.serverGlobals?.bs_rounds === 4), JSON.stringify(writes));
    assert.ok(writes.some((w) => w.doom?.level === 9), 'the tide is drawn from the repeat');
    rt.uninstall();
});

test('shotMembers: calm, standing, unsettled suspects only, and none in the finale', async () => {
    const t = setup();
    t.hostile.add('ded_y');
    assert.deepEqual(t.rt.shotMembers(['ded_x', 'ded_y', 'staff', 'ded_x']), ['ded_x']);
    t.rt.uninstall();
    const f = setup({ finale: true });
    assert.deepEqual(f.rt.shotMembers(['ded_x']), []);
    await f.rt.shot({ target: 'ded_x', members: ['ded_x'], shotId: 's2' });
    assert.deepEqual(f.calmed, [], 'no accusations mirrored in the finale');
    f.rt.uninstall();
});


test('A2 item 4: after "Accuse" the first punch adds no "counts as accusing" toast; a punch with no confirm still warns', async () => {
    const t = setup();
    confirmWith([true]);
    assert.deepEqual(await t.rt.startFight('ded_x'), { started: true });
    await settle();
    const before = t.toasts.length;
    window.eventDispatcher.emit('npc_attacked:ded_x', { npcId: 'ded_x', wasFriendly: true });
    assert.equal(t.toasts.length, before, 'the confirm already said it');
    assert.equal(window.gameState.globalVariables['ded_kow:ded_x'], true, 'still spent, so it never comes later');
    window.eventDispatcher.emit('npc_attacked:ded_y', { npcId: 'ded_y', wasFriendly: true });
    assert.equal(t.toasts.length, before + 1, 'no confirm for this one: the toast stays');
    assert.match(String(t.toasts.at(-1)[0]), /counts as accusing/);
    t.rt.uninstall();
});

async function punchToast(t, s = 'ded_x') {
    await settle();
    const before = t.toasts.length;
    window.eventDispatcher.emit(`npc_attacked:${s}`, { npcId: s, wasFriendly: true });
    return t.toasts.slice(before).map((a) => String(a[0]));
}

test('a refused accusation does not use up the next first-punch warning', async () => {
    const t = setup({ accuseAnswer: { ok: false } });
    confirmWith([true]);
    assert.equal((await t.rt.startFight('ded_x')).started, false);
    assert.match((await punchToast(t)).join(), /counts as accusing/);
    t.rt.uninstall();
});

test('a mission\'s own accuse text, or a strict case, keeps the first-punch warning', async () => {
    for (const extra of [{ strings: { accuseConfirm: 'Have it out with <name>?' } }, { rigidity: 'strict' }]) {
        const t = setup({ strings: extra.strings });
        if (extra.rigidity) window.gameScenario.social.deduction.stakes = { rigidity: extra.rigidity };
        confirmWith([true]);
        assert.deepEqual(await t.rt.startFight('ded_x'), { started: true });
        assert.match((await punchToast(t)).join(), /counts as accusing/, JSON.stringify(extra));
        t.rt.uninstall();
    }
});

// ---- accusedFight: who fights where they stand (npc-behavior.js _stepAccusedPost) ----------------------
test('accusedFight is true only for a member with an open accusation, in a running quests case', async () => {
    const t = setup();
    assert.equal(t.rt.accusedFight('ded_x'), false, 'not accused yet');
    confirmWith([true]);
    assert.equal((await t.rt.startFight('ded_x')).started, true);
    assert.equal(t.rt.accusedFight('ded_x'), true);
    assert.equal(t.rt.accusedFight('someone_else'), false);
    t.rt.uninstall();
    assert.equal(t.rt.accusedFight('ded_x'), false, 'an uninstalled runtime names nobody');
    const r = setup({ accuseAnswer: { ok: false } });
    confirmWith([true]);
    await r.rt.startFight('ded_x');
    assert.equal(r.rt.accusedFight('ded_x'), false, 'a refused accusation starts no fight');
    r.rt.uninstall();
});
