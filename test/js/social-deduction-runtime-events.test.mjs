// The deduction runtime, events half (deduction plan 5.5, 11.3; P10-U2): knockouts (the npc_ko verdict,
// the first-punch warning, the game_loaded and room_entered listeners that call P10-U1's reconcileKOs),
// tampering (the cell-naming toast, emptyText, saved, both fade globals in one delta, the install
// repair), favours (one request, the batch toast, the unchanged remove_item, re-removal on a restore's
// pickup) and the nudge (the how line, the marked line, deduction_decidable_<s>, held while a chat is
// open). Against P10-S1's route stub, with the board and chat stubs of §5.5 "Runtime and board".
// Run with: bin/test-js test/js/social-deduction-runtime-events.test.mjs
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
const { createRouteStub } = await import('./fixtures/social_deduction/route-stub.mjs');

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
const intel = await import(intelUrl);
const { deductionStrings } = await import(stringsUrl);
const { default: Dispatcher } = await import(dataUrl(read('systems/npc-events.js')));

// ---- harness (the shape of social-deduction-runtime.test.mjs's) --------------------------------------
const S = deductionStrings({});
const clone = (v) => JSON.parse(JSON.stringify(v));
const tick = () => new Promise((r) => setTimeout(r, 0));
const settle = async (n = 10) => { for (let i = 0; i < n; i++) await tick(); };

function spyDispatcher() {
    const d = new Dispatcher();
    d.calls = [];
    for (const m of ['on', 'off', 'emit']) {
        const orig = d[m].bind(d);
        d[m] = (...a) => { d.calls.push([m, a[0]]); return orig(...a); };
    }
    return d;
}

function fakeDocument() {
    const children = [];
    return {
        children,
        body: { appendChild(n) { children.push(n); } },
        createElement() {
            return {
                attrs: {}, style: {}, textContent: '',
                setAttribute(k, v) { this.attrs[k] = v; },
                remove() { const i = children.indexOf(this); if (i >= 0) children.splice(i, 1); }
            };
        }
    };
}

function apiFrom(stub, log, hold = { ms: 0 }) {
    return {
        async post(endpoint, body) {
            const route = endpoint.split('/').pop();
            log.push({ route, body: clone(body) });
            if (hold.ms) await new Promise((r) => setTimeout(r, hold.ms));
            const { status, body: json } = stub.handle(route, body);
            if (status >= 200 && status < 300) return json;
            const err = new Error(json.error || 'stub'); err.status = status; err.body = json;
            throw err;
        }
    };
}

const SLOTS = [{ id: 'access', label: 'Access' }, { id: 'motive', label: 'Motive' }];

function setup({ deduction = {}, globals = {}, stub = {}, bootstrap = {}, current = null, hostile = null, scenarioKeys = {} } = {}) {
    const scenario = clone({ social: FIX.social, ...bootstrap, ...scenarioKeys });
    Object.assign(scenario.social.deduction, { slots: SLOTS }, deduction);
    const dispatcher = spyDispatcher();
    const toasts = [];
    const writes = [];
    const ran = [];
    const g = { ...globals };
    globalThis.document = fakeDocument();
    globalThis.window = {
        gameState: { globalVariables: g },
        gameScenario: scenario,
        eventDispatcher: dispatcher,
        gameAlert: (...a) => toasts.push(a),
        MinigameFramework: { currentMinigame: current },
        npcHostileSystem: hostile,
        addEventListener() {},
        removeEventListener() {},
        stateSync: {
            nextClientTs() { return 1; },
            applyServerWrites(answer) { Object.assign(window.gameState.globalVariables, answer.serverGlobals || {}); },
            sync() { writes.push(['#sync']); },
            async syncConfirmed() { return true; }
        },
        async applyActions(actions, opts) { ran.push({ actions: clone(actions), opts: clone(opts || {}) }); }
    };
    const proxy = new Proxy(g, {
        set(t, k, v) { writes.push([k, clone(v ?? null)]); t[k] = v; return true; },
        deleteProperty(t, k) { delete t[k]; return true; }
    });
    window.gameState.globalVariables = proxy;
    const routeStub = createRouteStub({ suspects: FIX.social.deduction.suspects, cells: FIX.cells, ...stub });
    const log = [];
    const hold = { ms: 0 };
    const rt = RT.installDeductionRuntime({ scenario, dispatcher, api: apiFrom(routeStub, log, hold), verdictLimitMs: 200 });
    return { hold, rt, scenario, dispatcher, toasts, writes, ran, g: proxy, stub: routeStub, log };
}
const emitted = (t, prefix) => t.dispatcher.calls.filter((c) => c[0] === 'emit' && String(c[1]).startsWith(prefix));
const named = (t, name) => t.writes.filter((w) => w[0] === name);
const alertText = () => document.children.find((n) => n.attrs.role === 'alert')?.textContent;

// ---- verdictBeat ---------------------------------------------------------------------------------------
test('verdictBeat "ink": an ink verdict raises no toast; a KO verdict toasts at once as a warning; off, both toast as before', async () => {
    const answer = { recorded: true, outcome: 'right_guilty', truth: { status: 'guilty' } };
    const run = async (deduction, via) => {
        const t = setup({ deduction: { verdicts: { allowed: ['accuse', 'ko'], when: 'anytime', reveal: 'now' }, ...deduction } });
        t.stub.script('verdict', answer);
        if (via === 'ink') await t.rt.recordVerdict('ded_x', 'guilty', 'accuse', { source: 'ink' });
        else { window.eventDispatcher.emit('npc_ko', { npcId: 'ded_x' }); await settle(); }
        t.rt.uninstall();
        return t.toasts;
    };
    assert.equal((await run({ verdictBeat: 'ink' }, 'ink')).length, 0);
    const ko = await run({ verdictBeat: 'ink' }, 'ko');
    assert.equal(ko.length, 1);
    assert.equal(ko[0][1], 'warning');
    assert.equal((await run({}, 'ink')).length, 1);
    assert.equal((await run({}, 'ko'))[0][1], 'info');
});

test('verdictBeat "ink": when the ink gave up waiting (offline, or a late answer) the engine still speaks: the "noted" toast, then the outcome toast on arrival', async () => {
    const answer = { recorded: true, outcome: 'wrong_guilty', truth: { status: 'clear' } };
    const t = setup({ deduction: { verdictBeat: 'ink', verdicts: { allowed: ['accuse'], when: 'anytime', reveal: 'now' } } });
    t.stub.script('verdict', answer);
    t.hold.ms = 400;   // slower than verdictLimitMs (200)
    const out = await t.rt.recordVerdict('ded_x', 'guilty', 'accuse', { source: 'ink' });
    assert.deepEqual(out, { recorded: false, pending: true });
    assert.equal(t.toasts.length, 1, 'the "noted" line at once');
    await new Promise((r) => setTimeout(r, 450));
    await settle();
    assert.equal(t.toasts.length, 2, 'the outcome toast when the late answer lands: the ink had no beat for it');
    assert.equal(t.toasts[1][1], 'warning');
    t.rt.uninstall();
});

test('an answer with skippedTasks skips them through the objectives manager', async () => {
    const t = setup({ deduction: { verdicts: { allowed: ['accuse'], when: 'anytime', reveal: 'now' } } });
    const skipped = [];
    window.objectivesManager = { skipTask: async (id) => { skipped.push(id); } };
    t.stub.script('verdict', { recorded: true, outcome: 'wrong_guilty', truth: { status: 'clear' }, skippedTasks: ['solve_it'] });
    await t.rt.recordVerdict('ded_x', 'guilty', 'accuse', { source: 'ink' });
    assert.deepEqual(skipped, ['solve_it']);
    t.rt.uninstall();
});

// ---- knockouts --------------------------------------------------------------------------------------
test('KO: npc_ko for a suspect records a ko verdict under anytime; the mark locks as guilty', async () => {
    const t = setup();
    window.eventDispatcher.emit('npc_ko', { npcId: 'ded_x' });
    await settle();
    assert.deepEqual(t.log.map((l) => [l.route, l.body.suspect, l.body.value, l.body.kind]), [['verdict', 'ded_x', 'guilty', 'ko']]);
    assert.equal(t.rt.isLocked('ded_x'), true);
    assert.equal(t.g['ded_mark:ded_x'].mark, 'guilty');
    t.rt.uninstall();
});

test('KO: under when "final" the KO is recorded at once (judged at the close)', async () => {
    const t = setup({ deduction: { verdicts: { allowed: ['final', 'ko'], when: 'final', reveal: 'end' } } });
    window.eventDispatcher.emit('npc_ko', { npcId: 'ded_y' });
    await settle();
    assert.deepEqual(t.log.map((l) => [l.route, l.body.suspect, l.body.kind]), [['verdict', 'ded_y', 'ko']]);
    assert.equal(t.rt.case.verdicts.ded_y.kind, 'ko');
    assert.equal(t.rt.case.closed, false);
    t.rt.uninstall();
});

test('KO: ignored for a non-suspect, and with attacks off', async () => {
    const t = setup();
    window.eventDispatcher.emit('npc_ko', { npcId: 'guard_1' });
    await settle();
    assert.equal(t.log.length, 0);
    t.rt.uninstall();
    const u = setup({ scenarioKeys: { disableAttacks: true } });
    window.eventDispatcher.emit('npc_ko', { npcId: 'ded_x' });
    window.eventDispatcher.emit('npc_attacked:ded_x', { npcId: 'ded_x', wasFriendly: true });
    await settle();
    assert.equal(u.log.length, 0);
    assert.equal(u.toasts.length, 0);
    u.rt.uninstall();
});

test('first punch: the first npc_attacked:<s> with wasFriendly warns once (alert node, warning, 10 s)', async () => {
    const t = setup();
    window.eventDispatcher.emit('npc_attacked:ded_x', { npcId: 'ded_x', wasFriendly: false });
    assert.equal(t.toasts.length, 0);
    window.eventDispatcher.emit('npc_attacked:ded_x', { npcId: 'ded_x', wasFriendly: true });
    window.eventDispatcher.emit('npc_attacked:ded_x', { npcId: 'ded_x', wasFriendly: true });
    assert.equal(t.toasts.length, 1);
    assert.deepEqual(t.toasts[0].slice(0, 2), [S.firstPunch, 'warning']);
    assert.equal(t.toasts[0][3], 10000);
    assert.equal(alertText(), S.firstPunch);
    assert.equal(t.g['ded_kow:ded_x'], true);
    assert.equal(named(t, 'ded_kow:ded_x').length, 1);
    // another suspect gets its own warning; a reload with ded_kow set warns no more
    window.eventDispatcher.emit('npc_attacked:ded_y', { npcId: 'ded_y', wasFriendly: true });
    assert.equal(t.toasts.length, 2);
    t.rt.uninstall();
    const u = setup({ globals: { 'ded_kow:ded_x': true } });
    window.eventDispatcher.emit('npc_attacked:ded_x', { npcId: 'ded_x', wasFriendly: true });
    assert.equal(u.toasts.length, 0);
    u.rt.uninstall();
});

test('first punch: a strict case adds "A wrong one loses the mission."', () => {
    const t = setup({ deduction: { stakes: { rigidity: 'strict' } } });
    window.eventDispatcher.emit('npc_attacked:ded_y', { npcId: 'ded_y', wasFriendly: true });
    assert.equal(t.toasts[0][0], S.firstPunch + S.firstPunchStrict);
    assert.equal(t.toasts[0][0], 'Knocking out a suspect counts as accusing them. A wrong one loses the mission.');
    t.rt.uninstall();
});

test('KO listeners: game_loaded and room_entered call reconcileKOs; a silent reload KO gets its verdict, no npc_ko emitted', async () => {
    const ko = new Set();
    const t = setup({ hostile: { isNPCKO: (id) => ko.has(id) } });
    await settle();
    assert.equal(t.log.length, 0, 'install sweeps nothing');
    ko.add('ded_x');
    window.eventDispatcher.emit('game_loaded', {});
    await settle();
    assert.deepEqual(t.log.filter((l) => l.route === 'verdict').map((l) => [l.body.suspect, l.body.kind]), [['ded_x', 'ko']]);
    ko.add('ded_y');
    window.eventDispatcher.emit('room_entered', { roomId: 'r2' });
    await settle();
    assert.deepEqual(t.log.filter((l) => l.route === 'verdict').map((l) => [l.body.suspect, l.body.kind]), [['ded_x', 'ko'], ['ded_y', 'ko']]);
    window.eventDispatcher.emit('room_entered', { roomId: 'r3' });
    window.eventDispatcher.emit('game_loaded', {});
    await settle();
    assert.equal(t.log.filter((l) => l.route === 'verdict').length, 2, 'idempotent');
    assert.equal(emitted(t, 'npc_ko').length, 0);
    t.rt.uninstall();
});

// Live run 1, Part 4 step 1: "Go below" must end the fight
test('close stands down every hostile standing suspect (behaviour setHostile), leaves a KO down, and a closed case does the same on load', async () => {
    const hostile = new Set(['ded_x', 'ded_y', 'door_guard']); const ko = new Set(['ded_y']);
    const calmed = [];
    const behaviors = { ded_x: { setHostile: (v) => { calmed.push(['ded_x', v]); if (!v) hostile.delete('ded_x'); } } };
    const t = setup({ hostile: { isNPCHostile: (id) => hostile.has(id), isNPCKO: (id) => ko.has(id), setNPCHostile: (id, v) => { calmed.push([id, v, 'sys']); if (!v) hostile.delete(id); } },
    });
    window.npcBehaviorManager = { getBehavior: (id) => behaviors[id] || null };
    await settle();
    const out = await t.rt.close({ source: 'ink' });
    assert.equal(out.ok, true);
    assert.deepEqual(calmed, [['ded_x', false]], 'the standing suspect is calmed through its behaviour; the KO is left alone, and a non-suspect hostile is never touched');
    assert.equal(hostile.has('door_guard'), true, 'the doorman keeps fighting');
    t.rt.uninstall();

    // an open case: nothing is calmed
    const open = new Set(['ded_x']); const log = [];
    const t2 = setup({ hostile: { isNPCHostile: (id) => open.has(id), isNPCKO: () => false, setNPCHostile: (id, v) => log.push([id, v]) } });
    await settle();
    window.eventDispatcher.emit('game_loaded', {});
    assert.deepEqual(log, [], 'an open case leaves the fight alone');
    t2.rt.uninstall();

    // a reload of a closed case with no behaviour yet: the bare hostile system calms it
    const t3 = setup({ bootstrap: { deductionCase: { closed: true } }, hostile: { isNPCHostile: (id) => open.has(id), isNPCKO: () => false, setNPCHostile: (id, v) => { log.push([id, v]); open.delete(id); } } });
    await settle();
    window.eventDispatcher.emit('game_loaded', {});
    assert.deepEqual(log, [['ded_x', false]]);
    t3.rt.uninstall();
});

// Live run 2, Part 4 step 1: a punched suspect is hostile in the hostile system only, so the behaviour's
// own flag reads calm and its setHostile(false) is a no-op: the close must still calm the system
test('close calms a suspect the behaviour thinks is calm (punched hostile: system only), through the hub close path too', async () => {
    const hostile = new Set(['ded_x']);
    const calls = [];
    const sprite = { clearTint: () => calls.push('tint') };
    const behaviors = { ded_x: { sprite, chasePath: [1], chasePathIndex: 1, setHostile: (v) => { calls.push(['behaviour', v]); } } };
    const t = setup({ hostile: { isNPCHostile: (id) => hostile.has(id), isNPCKO: () => false, setNPCHostile: (id, v) => { calls.push([id, v, 'sys']); if (!v) hostile.delete(id); } } });
    window.npcBehaviorManager = { getBehavior: (id) => behaviors[id] || null };
    await settle();
    const out = await t.rt.close({ source: 'ink' });
    assert.equal(out.ok, true);
    assert.equal(hostile.has('ded_x'), false, 'the system no longer has her hostile');
    assert.deepEqual(calls.filter((c) => c[2] === 'sys'), [['ded_x', false, 'sys']]);
    assert.deepEqual(behaviors.ded_x.chasePath, [], 'the chase is dropped');
    assert.ok(!calls.includes('tint'), 'no hostile tint exists to clear (the bar marker goes with the hostile bar)');
    t.rt.uninstall();
});

// ---- tampering --------------------------------------------------------------------------------------
test('tamper: fades the first unheld, unfaded fact; both fade globals in one delta; the default toast names the cell', () => {
    const t = setup({ globals: { se_intel_x_badge: true } });
    t.writes.length = 0;
    const out = t.rt.tamper(['x_badge', 'x_debt', 'y_debt'], {});
    assert.equal(out, 'x_debt');
    assert.equal(t.g.deduction_faded_x_debt, true);
    assert.equal(t.g['ded_faded:x_debt'], true);
    assert.equal(t.g['ded_saved:x_badge'], true);
    // ded_saved then its sync; then both fade globals before one sync
    assert.deepEqual(t.writes.map((w) => w[0]), ['ded_saved:x_badge', '#sync', 'deduction_faded_x_debt', 'ded_faded:x_debt', '#sync']);
    assert.equal(t.toasts.length, 1);
    assert.equal(t.toasts[0][0], 'Someone has been at the evidence: Ada Okafor, Motive. It may turn up elsewhere.');
    assert.equal(t.toasts[0][1], 'warning');
    // the next call fades the next one; ded_saved is written once
    assert.equal(t.rt.tamper(['x_badge', 'x_debt', 'y_debt'], {}), 'y_debt');
    assert.equal(named(t, 'ded_saved:x_badge').length, 1);
    assert.equal(t.toasts[1][0], 'Someone has been at the evidence: Ben Venn, Motive. It may turn up elsewhere.');
    t.rt.uninstall();
});

test('tamper: nothing left returns null; emptyText toasts when given, nothing otherwise', () => {
    const t = setup({ globals: { se_intel_x_badge: true, 'ded_faded:x_debt': true, deduction_faded_x_debt: true } });
    assert.equal(t.rt.tamper(['x_badge', 'x_debt'], {}), null);
    assert.equal(t.toasts.length, 0);
    assert.equal(t.rt.tamper(['x_badge', 'x_debt'], { emptyText: 'The desk is bare.' }), null);
    assert.deepEqual(t.toasts.map((x) => x[0]), ['The desk is bare.']);
    t.rt.uninstall();
});

test('tamper: tamperText, then the action text, replace the default', () => {
    const t = setup({ deduction: { tamperText: 'Someone has been at the evidence.' } });
    t.rt.tamper(['x_debt'], {});
    t.rt.tamper(['y_debt'], { text: 'The ledger is gone.' });
    assert.deepEqual(t.toasts.map((x) => x[0]), ['Someone has been at the evidence.', 'The ledger is gone.']);
    t.rt.uninstall();
});

test('tamper: after close it is recorded and nothing else (no toast)', () => {
    const t = setup({ globals: { se_intel_y_badge: true }, bootstrap: { deductionCase: { closed: true, disclosed: true } } });
    assert.equal(t.rt.tamper(['y_badge', 'y_debt'], { text: 'Gone.' }), 'y_debt');
    assert.equal(t.g['ded_faded:y_debt'], true);
    assert.equal(t.g['ded_saved:y_badge'], true);
    assert.equal(t.toasts.length, 0);
    assert.equal(t.rt.tamper(['y_badge', 'y_debt'], { emptyText: 'Bare.' }), null);
    assert.equal(t.toasts.length, 0);
    t.rt.uninstall();
});

test('tamper: install repairs a disagreement (either fade global true makes both true)', () => {
    const t = setup({ globals: { 'ded_faded:x_debt': true, deduction_faded_y_debt: true, deduction_faded_x_badge: false } });
    assert.equal(t.g.deduction_faded_x_debt, true);
    assert.equal(t.g['ded_faded:y_debt'], true);
    assert.equal(t.g['ded_faded:x_badge'], undefined);
    assert.equal(t.writes.filter((w) => w[0] === '#sync').length, 1, 'one sync for the repair');
    t.rt.uninstall();
    const u = setup({ globals: { 'ded_faded:x_debt': true, deduction_faded_x_debt: true } });
    assert.equal(u.writes.length, 0, 'nothing to repair, nothing written');
    u.rt.uninstall();
});

// ---- favours ----------------------------------------------------------------------------------------
const FAVOUR = {
    deduction: { favours: { ded_y: { unlockFact: 'y_badge', room: 'archive', item: 'ledger_1' } } },
    stub: {
        favourFacts: { ded_y: ['y_badge', 'y_debt'] },
        effects: { 'f:ded_y': [{ type: 'remove_item', item: 'ledger_1' }, { type: 'set_global', key: 'b_reward', value: true }] }
    }
};
const chat = { _sceneType: 'person-chat' };

test('favour: one request; facts granted with one batch toast; remove_item (key item only) first, at once with the chat open', async () => {
    const t = setup({ ...FAVOUR, current: chat });
    const p = t.rt.doFavour('ded_y');
    await p;
    assert.deepEqual(t.log.map((l) => [l.route, l.body]), [['favour', { suspect: 'ded_y' }]]);
    assert.equal(t.g.se_intel_y_badge, true);
    assert.equal(t.g.se_intel_y_debt, true);
    const batch = t.toasts.filter((x) => x[2] === S.toastTitle);
    assert.deepEqual(batch.map((x) => x[0]), ["Noted: 2 clues from Ben Venn's favour"]);
    assert.equal(t.ran.length, 1);
    assert.deepEqual(t.ran[0].actions[0], { type: 'remove_item', item: 'ledger_1' });
    assert.equal(t.ran[0].actions[1].key, 'b_reward');
    assert.equal(window.MinigameFramework.currentMinigame, chat, 'the chat is still open');
    assert.deepEqual(t.rt.case.favours, ['ded_y']);
    assert.equal(t.g['ded_ran:f:ded_y'], true);
    // a second doFavour sends nothing and runs nothing
    await t.rt.doFavour('ded_y');
    assert.equal(t.log.length, 1);
    assert.equal(t.ran.length, 1);
    t.rt.uninstall();
});

test('favour: one clue toasts the singular; an unconfigured suspect sends nothing; a favour stays on offer after a non-KO verdict', async () => {
    const t = setup({ deduction: FAVOUR.deduction, stub: { favourFacts: { ded_y: ['y_debt'] } } });
    await t.rt.doFavour('ded_x');
    assert.equal(t.log.length, 0);
    await t.rt.recordVerdict('ded_y', 'clear', 'trust', {});
    await t.rt.doFavour('ded_y');
    assert.deepEqual(t.log.map((l) => l.route), ['verdict', 'favour']);
    assert.ok(t.toasts.some((x) => x[0] === "Noted: 1 clue from Ben Venn's favour"));
    t.rt.uninstall();
});

test('favour: with another minigame open the effects wait until it closes', async () => {
    const box = { _sceneType: 'container' };
    const t = setup({ ...FAVOUR, current: box });
    let done = false;
    t.rt.doFavour('ded_y').then(() => { done = true; });
    await settle();
    assert.equal(t.log.length, 1);
    assert.equal(t.ran.length, 0, 'waits for the container to close');
    assert.equal(done, false);
    window.MinigameFramework.currentMinigame = null;
    window.eventDispatcher.emit('minigame_ended', { success: true });
    await settle();
    assert.equal(done, true);
    assert.deepEqual(t.ran[0].actions[0], { type: 'remove_item', item: 'ledger_1' });
    t.rt.uninstall();
});

test('favour: a failed request leaves the case view unchanged and toasts the reach line', async () => {
    const t = setup(FAVOUR);
    t.stub.fail('favour', 503);
    const out = await t.rt.doFavour('ded_y');
    assert.equal(out.ok, false);
    assert.deepEqual(t.rt.case.favours, []);
    assert.equal(t.ran.length, 0);
    assert.ok(t.toasts.some((x) => x[0] === S.reachFailed && x[1] === 'warning'));
    t.rt.uninstall();
});

test('favour: a reload with the favour recorded re-removes the item when the restore pickup arrives, not on install', async () => {
    const t = setup({ deduction: FAVOUR.deduction, bootstrap: { deductionCase: { favours: ['ded_y'] } } });
    assert.equal(t.scenario.triggers, undefined, 'no triggers block');
    await settle();
    assert.equal(t.ran.length, 0, 'nothing on install');
    window.eventDispatcher.emit('item_picked_up:ledger', { itemId: 'ledger_1', roomId: null });
    window.eventDispatcher.emit('item_picked_up:key', { itemId: 'other_1' });
    await settle();
    assert.equal(t.ran.length, 1);
    assert.deepEqual(t.ran[0].actions, [{ type: 'remove_item', item: 'ledger_1' }]);
    assert.equal(t.log.length, 0, 'no request');
    t.rt.uninstall();
});

// ---- the nudge --------------------------------------------------------------------------------------
/** Hold a cell: its entry merged and its global set, then the event social-intel emits. */
function earn(t, fact) {
    t.scenario.social.intelFacts[fact] = clone(FIX.cells[fact]);
    t.g[`se_intel_${fact}`] = true;
    window.eventDispatcher.emit('intel_collected', { id: fact });
}

test('nudge: one toast when a suspect first becomes decidable, with the card how line; deduction_decidable_<s> with it', () => {
    const t = setup({ deduction: { nudge: true }, globals: { se_intel_x_badge: true } });
    // x_badge and x_debt decide Okafor on her card; Okafor's badge (count 1) clears Venn by the count
    earn(t, 'x_debt');
    assert.deepEqual(t.toasts.map((x) => x[0]), ["You have enough on Ada Okafor. Check the clues against the ‘What to look for’ page.", 'You have enough on Ben Venn. Check the counts.']);
    assert.equal(t.toasts[0][2], 'Case file');
    assert.equal(t.g.deduction_decidable_ded_x, true);
    assert.equal(t.g['ded_nudged:ded_x'], true);
    assert.equal(t.g.deduction_decidable_ded_y, true);
    assert.equal(named(t, 'ded_nudged:ded_x').length, 1);
    earn(t, 'y_debt'); // both already nudged
    assert.equal(t.toasts.length, 2);
    t.rt.uninstall();
});

test('nudge: an icon board that falls back to words names the list the board shows', () => {
    const t = setup({ deduction: { nudge: true, boardView: 'icons' }, globals: { se_intel_x_badge: true } });
    earn(t, 'x_debt'); // the fixture's clues have no icons, so the board is drawn in words
    assert.match(t.toasts[0][0], /against the ‘What to look for’ page\.$/);
    t.rt.uninstall();
});

test('nudge: the count how line, and no marked line when the suspect is already marked (R3-1.4)', () => {
    const t = setup({ deduction: { nudge: true }, globals: { se_intel_x_badge: true, 'ded_mark:ded_y': { mark: 'clear', because: [] } } });
    earn(t, 'x_debt');
    assert.deepEqual(t.toasts.map((x) => x[0]), [
        "You have enough on Ada Okafor. Check the clues against the ‘What to look for’ page.",
        'You have enough on Ben Venn. Check the counts.'
    ]);
    assert.equal(t.g.deduction_decidable_ded_y, true);
    t.rt.uninstall();
});

test('nudge: none with nudge false, none for a judged suspect, none after close', async () => {
    const off = setup({ deduction: { nudge: false }, globals: { se_intel_x_badge: true } });
    earn(off, 'x_debt');
    assert.equal(off.toasts.length, 0);
    assert.equal(off.g.deduction_decidable_ded_x, undefined);
    off.rt.uninstall();
    const ko = setup({ deduction: { nudge: true }, globals: { se_intel_x_badge: true }, hostile: { isNPCKO: (id) => id === 'ded_x' } });
    ko.rt.reconcileKOs();
    await settle();
    ko.toasts.length = 0;
    earn(ko, 'x_debt');
    assert.deepEqual(ko.toasts.map((x) => x[0]), ['You have enough on Ben Venn. Check the counts.'], 'only the suspect with no verdict');
    assert.equal(ko.g.deduction_decidable_ded_x, undefined);
    ko.rt.uninstall();
    const closed = setup({ deduction: { nudge: true }, globals: { se_intel_x_badge: true }, bootstrap: { deductionCase: { closed: true } } });
    earn(closed, 'x_debt');
    assert.equal(closed.toasts.length, 0);
    closed.rt.uninstall();
});

test('nudge: none for a suspect already handed their item, now or when a held nudge comes due (A2 item 2)', () => {
    const t = setup({ deduction: { nudge: true }, globals: { se_intel_x_badge: true, pq_ded_x_handed: true } });
    earn(t, 'x_debt');
    assert.deepEqual(t.toasts.map((x) => x[0]), ['You have enough on Ben Venn. Check the counts.'], 'only the suspect not handed');
    assert.equal(t.g.deduction_decidable_ded_x, undefined);
    t.rt.uninstall();
    const held = setup({ deduction: { nudge: true }, globals: { se_intel_x_badge: true }, current: { _sceneType: 'phone-chat' } });
    earn(held, 'x_debt');
    assert.equal(held.g['ded_nudged:ded_x'], 'pending');
    held.g.pq_ded_x_handed = true; // handed over in that chat
    window.MinigameFramework.currentMinigame = null;
    window.eventDispatcher.emit('minigame_ended', { success: true });
    assert.deepEqual(held.toasts.map((x) => x[0]), ['You have enough on Ben Venn. Check the counts.']);
    held.rt.uninstall();
});

test('nudge: its toast goes stale once the suspect is handed their item, so one standing aside is dropped', () => {
    const t = setup({ deduction: { nudge: true }, globals: { se_intel_x_badge: true } });
    earn(t, 'x_debt');
    const { staleIf } = t.toasts[0][4];
    assert.equal(staleIf(), false, 'still to decide');
    t.g.pq_ded_x_handed = true;
    assert.equal(staleIf(), true, 'handed over');
    t.rt.uninstall();
});

test('nudge: with a chat open the global is written at once and only the toast waits ("pending", then true)', () => {
    const t = setup({ deduction: { nudge: true }, globals: { se_intel_x_badge: true }, current: { _sceneType: 'phone-chat' } });
    earn(t, 'x_debt');
    assert.equal(t.g.deduction_decidable_ded_x, true);
    assert.equal(t.g['ded_nudged:ded_x'], 'pending');
    assert.equal(t.g['ded_nudged:ded_y'], 'pending');
    assert.equal(t.toasts.length, 0);
    window.eventDispatcher.emit('minigame_ended', { success: true }); // a child closing; the chat is still current
    assert.equal(t.toasts.length, 0);
    window.MinigameFramework.currentMinigame = null;
    window.eventDispatcher.emit('minigame_ended', { success: true });
    assert.equal(t.g['ded_nudged:ded_x'], true);
    assert.deepEqual(t.toasts.map((x) => x[0]), ["You have enough on Ada Okafor. Check the clues against the ‘What to look for’ page.", 'You have enough on Ben Venn. Check the counts.']);
    window.eventDispatcher.emit('minigame_ended', { success: true });
    assert.equal(t.toasts.length, 2);
    t.rt.uninstall();
});

test('nudge: a reload with one "pending" shows it on game_loaded', async () => {
    const t = setup({ deduction: { nudge: true }, globals: { se_intel_x_badge: true, se_intel_x_debt: true, 'ded_nudged:ded_x': 'pending' } });
    t.scenario.social.intelFacts.x_debt = clone(FIX.cells.x_debt);
    assert.equal(t.toasts.length, 0);
    window.eventDispatcher.emit('game_loaded', {});
    await settle();
    assert.deepEqual(t.toasts.map((x) => x[0]), ["You have enough on Ada Okafor. Check the clues against the ‘What to look for’ page."]);
    assert.equal(t.g['ded_nudged:ded_x'], true);
    t.rt.uninstall();
});

test('every event listener goes with uninstall', () => {
    const t = setup({ ...FAVOUR, deduction: { ...FAVOUR.deduction, nudge: true }, bootstrap: { deductionCase: { favours: ['ded_y'] } } });
    t.rt.uninstall();
    window.eventDispatcher.emit('npc_ko', { npcId: 'ded_x' });
    window.eventDispatcher.emit('npc_attacked:ded_x', { npcId: 'ded_x', wasFriendly: true });
    window.eventDispatcher.emit('item_picked_up:ledger', { itemId: 'ledger_1' });
    window.eventDispatcher.emit('intel_collected', { id: 'x_debt' });
    assert.equal(t.toasts.length, 0);
    assert.equal(t.ran.length, 0);
    assert.equal(t.log.length, 0);
    const ons = t.dispatcher.calls.filter((c) => c[0] === 'on').length;
    const offs = t.dispatcher.calls.filter((c) => c[0] === 'off').length;
    assert.equal(ons, offs);
});

// keep the imported social-intel instance referenced (the runtime grants through the same module)
test('the runtime and this test share one social-intel module', () => {
    assert.equal(typeof intel.grantFact, 'function');
});

test('reconcileKOs: with attacks off a KO already on the NPC records nothing; with attacks on it records the ko verdict', async () => {
    const hostile = { isNPCKO: (s) => s === 'ded_x' };
    const off = setup({ hostile, scenarioKeys: { disableAttacks: true } });
    assert.deepEqual(off.rt.reconcileKOs(), []);
    window.eventDispatcher.emit('room_entered', {});
    await settle();
    assert.equal(off.log.length, 0, 'no refused ko request');
    off.rt.uninstall();
    const on = setup({ hostile });
    assert.deepEqual(on.rt.reconcileKOs(), ['ded_x']);
    await settle();
    assert.deepEqual(on.log.map((l) => [l.route, l.body.kind]), [['verdict', 'ko']]);
    on.rt.uninstall();
});

test('nudge: a held "pending" nudge is dropped (marked true, no toast) if the suspect is judged before the chat ends', async () => {
    const t = setup({ deduction: { nudge: true }, globals: { se_intel_x_badge: true }, current: { _sceneType: 'phone-chat' } });
    earn(t, 'x_debt');
    assert.equal(t.g['ded_nudged:ded_x'], 'pending');
    t.g['ded_pv:ded_x'] = { value: 'guilty', kind: 'accuse' }; // judged while the chat is open
    window.MinigameFramework.currentMinigame = null;
    window.eventDispatcher.emit('minigame_ended', { success: true });
    assert.equal(t.g['ded_nudged:ded_x'], true);
    assert.ok(!t.toasts.some((x) => String(x[0]).includes('Ada Okafor')), 'no toast for the judged suspect');
    assert.ok(t.toasts.some((x) => String(x[0]).includes('Ben Venn')), 'the other suspect still gets its toast');
    t.rt.uninstall();
});

test('nudge: held nudges show nothing once the case is closed', async () => {
    const t = setup({ deduction: { nudge: true }, globals: { se_intel_x_badge: true }, current: { _sceneType: 'phone-chat' } });
    earn(t, 'x_debt');
    await t.rt.close?.();
    window.MinigameFramework.currentMinigame = null;
    t.toasts.length = 0;
    window.eventDispatcher.emit('minigame_ended', { success: true });
    assert.ok(!t.toasts.some((x) => String(x[0]).startsWith('You have enough')), 'no nudge after the close');
    t.rt.uninstall();
});

// ---- server-earned cells reconcile on load (EQ13 R1 minor 3) ------------------------------------------
test('game_loaded: a server-earned cell missing from local state becomes held, quietly; held and unearned cells are untouched', async () => {
    const t = setup({ globals: { se_intel_x_badge: true }, bootstrap: { deductionCase: { earned: ['x_badge', 'x_debt'] } } });
    t.scenario.social.intelFacts.x_debt = clone(FIX.cells.x_debt); // the earned entry the bootstrap carries
    window.eventDispatcher.emit('game_loaded', {});
    await settle();
    assert.equal(t.g.se_intel_x_debt, true);
    assert.deepEqual(named(t, 'se_intel_x_debt'), [['se_intel_x_debt', true]]);
    assert.deepEqual(named(t, 'se_intel_x_badge'), [], 'an already-held cell is not written again');
    assert.equal(t.g.se_intel_y_badge, undefined, 'a cell the server does not list stays unheld');
    assert.equal(t.toasts.length, 0, 'no toast');
    assert.equal(t.log.length, 0, 'no claim request');
    // A second load (or an answer carrying the same case) changes nothing
    window.eventDispatcher.emit('game_loaded', {});
    await settle();
    assert.deepEqual(named(t, 'se_intel_x_debt'), [['se_intel_x_debt', true]]);
    assert.deepEqual(t.rt.reconcileEarned(), []);
    assert.equal(t.toasts.length, 0);
    t.rt.uninstall();
});

test('reconcile: an earned id with no entry here, or not a cell, is left alone and claims nothing', async () => {
    const t = setup({ bootstrap: { deductionCase: { earned: ['y_debt', 'not_a_cell'] } } });
    t.scenario.social.intelFacts.not_a_cell = { text: 'x', label: 'x' };
    window.eventDispatcher.emit('game_loaded', {});
    await settle();
    assert.equal(t.g.se_intel_y_debt, undefined);
    assert.equal(t.g.se_intel_not_a_cell, undefined);
    assert.equal(t.log.length, 0);
    t.rt.uninstall();
});

test('reconcile: a route answer whose case lists a newly earned cell with its entry makes it held', async () => {
    const t = setup({ globals: { se_intel_x_badge: true, se_intel_x_debt: true } });
    t.scenario.social.intelFacts.y_badge = clone(FIX.cells.y_badge);
    t.stub.handle = () => ({ status: 200, body: { recorded: true, case: { earned: ['x_badge', 'y_badge'] } } });
    await t.rt.recordVerdict('ded_x', 'guilty', 'accuse', { source: 'board' });
    await settle();
    assert.equal(t.g.se_intel_y_badge, true);
    t.rt.uninstall();
});

test('reconcile: a fade the server accepted, then the cell earned by a route that skips the check, stays faded (EQ19 R2-1, R2-2)', async () => {
    const t = setup({ globals: { se_intel_x_badge: true } });
    t.scenario.social.intelFacts.x_debt = clone(FIX.cells.x_debt);
    assert.equal(t.rt.tamper(['x_badge', 'x_debt'], {}), 'x_debt');
    t.stub.handle = () => ({ status: 200, body: { recorded: true, case: { earned: ['x_badge', 'x_debt'], fadedEarned: ['x_debt'] } } });
    await t.rt.recordVerdict('ded_x', 'guilty', 'accuse', { source: 'board' });
    await settle();
    assert.equal(t.g.se_intel_x_debt, true, 'now held');
    assert.equal(t.g.deduction_faded_x_debt, true, 'the server kept the fade: "(recovered)" stays');
    assert.equal(t.g['ded_faded:x_debt'], true);
    // the tamper is spent: a later answer that no longer lists it does not clear the (now server-sent) fade
    t.stub.handle = () => ({ status: 200, body: { recorded: true, case: { earned: ['x_badge', 'x_debt'] } } });
    await t.rt.recordVerdict('ded_x', 'guilty', 'accuse', { source: 'board' });
    await settle();
    assert.equal(t.g.deduction_faded_x_debt, true);
    t.rt.uninstall();
});

test('reconcile: a fade this browser wrote on a cell the server had already earned is cleared when the answer says so (EQ19 R1 minor 1); a server-sent fade is left', async () => {
    const t = setup({ globals: { se_intel_x_badge: true } });
    t.scenario.social.intelFacts.x_debt = clone(FIX.cells.x_debt);
    assert.equal(t.rt.tamper(['x_badge', 'x_debt'], {}), 'x_debt');
    assert.equal(t.g.deduction_faded_x_debt, true);
    t.stub.handle = () => ({ status: 200, body: { recorded: true, case: { earned: ['x_badge', 'x_debt'] } } });
    await t.rt.recordVerdict('ded_x', 'guilty', 'accuse', { source: 'board' });
    await settle();
    assert.equal(t.g.se_intel_x_debt, true, 'now held');
    assert.equal(t.g.deduction_faded_x_debt, undefined, 'the fade is gone');
    assert.equal(t.g['ded_faded:x_debt'], undefined);
    t.rt.uninstall();
    // a fade the server sent (present at boot) is not this browser's tamper: kept, shows "(recovered)"
    const u = setup({ globals: { se_intel_x_badge: true, deduction_faded_x_debt: true, 'ded_faded:x_debt': true }, bootstrap: { deductionCase: { earned: ['x_badge', 'x_debt'] } } });
    u.scenario.social.intelFacts.x_debt = clone(FIX.cells.x_debt);
    window.eventDispatcher.emit('game_loaded', {});
    await settle();
    assert.equal(u.g.se_intel_x_debt, true);
    assert.equal(u.g.deduction_faded_x_debt, true);
    u.rt.uninstall();
});

// The queue (pump) turns a throwing job into { error }, so no route can make the job reject today; the guard is
// pinned on the source so a later change to the queue cannot leave the toast suppressed for that suspect (3c).
test('recordVerdict clears inkWaiting and the limit timer in a finally, so a rejected job cannot leave the toast suppressed', () => {
    const body = read('systems/deduction-runtime.js').match(/async function recordVerdict[\s\S]*?\n    }\n/)[0];
    const fin = body.match(/try \{\s*out = await Promise\.race\(\[job, limit\]\);\s*\} finally \{([\s\S]*?)\}/);
    assert.ok(fin, 'the race is awaited inside try/finally');
    assert.match(fin[1], /clearTimeout\(timer\)/);
    assert.match(fin[1], /inkWaiting\.delete\(s\)/);
});
