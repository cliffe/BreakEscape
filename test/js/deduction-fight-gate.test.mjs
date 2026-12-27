// EP1 (lodge plan §8.1, d17): the deduction runtime's first-punch gate. fightGate answers "confirm" only for a
// calm case suspect with no verdict while the case is open and attacks are on; startFight opens the game's
// confirm ("Not yet" first and focused, the cancel), "Not yet" sends nothing and asks again next time,
// "Fight" records the ko verdict through the server-graded route, and a refusal or no answer starts no
// fight and queues nothing. Harness copied from social-deduction-runtime-events.test.mjs.
// Run with: bin/test-js test/js/deduction-fight-gate.test.mjs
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
// The real apply-actions, with only its three small utility imports stubbed (the end-to-end d17 test)
const stubUrl = (src) => dataUrl(src);
globalThis.window = {}; // apply-actions publishes itself on window at load
const AA = await import(dataUrl(read('systems/apply-actions.js')
    .replace("'../utils/display-dashes.js'", `'${stubUrl('export const displayDashes = s => s;')}'`)
    .replace("'../utils/author-html.js'", `'${stubUrl('export const authorHtml = s => s;')}'`)
    .replace("'../utils/conditional-text.js'", `'${stubUrl('export const resolveObjectField = (o, k) => o && o[k];')}'`)
    .replace("'./global-writer.js'", `'${writerUrl}'`)
    .replace("'./social-intel.js'", `'${intelUrl}'`)));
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

function apiFrom(stub, log) {
    return {
        async post(endpoint, body) {
            const route = endpoint.split('/').pop();
            log.push({ route, body: clone(body) });
            const { status, body: json } = stub.handle(route, body);
            if (status >= 200 && status < 300) return json;
            const err = new Error(json.error || 'stub'); err.status = status; err.body = json;
            throw err;
        }
    };
}

const SLOTS = [{ id: 'access', label: 'Access' }, { id: 'motive', label: 'Motive' }];

function setup({ deduction = {}, globals = {}, stub = {}, bootstrap = {}, current = null, hostile = null, scenarioKeys = {}, hang = false, slow = false, drop = false } = {}) {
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
    // slow: each post waits for release(); `atRequest` holds g['ded_fight:ded_x'] as it was when the request went out
    let release = () => {};
    const gate = new Promise((r) => { release = r; });
    const atRequest = [];
    const real = apiFrom(routeStub, log);
    const slowApi = { async post(endpoint, body) { atRequest.push(g['ded_fight:ded_x']); await gate; return real.post(endpoint, body); } };
    const rt = RT.installDeductionRuntime({ scenario, dispatcher, api: drop ? { post: async () => { throw new Error('connection dropped'); } } : slow ? slowApi : hang ? { post: () => new Promise(() => {}) } : apiFrom(routeStub, log), verdictLimitMs: 200 });
    return { rt, scenario, dispatcher, toasts, writes, ran, g: proxy, stub: routeStub, log, release, atRequest };
}
const emitted = (t, prefix) => t.dispatcher.calls.filter((c) => c[0] === 'emit' && String(c[1]).startsWith(prefix));
const named = (t, name) => t.writes.filter((w) => w[0] === name);
const alertText = () => document.children.find((n) => n.attrs.role === 'alert')?.textContent;


const verdicts = (t) => t.log.filter((l) => l.route === 'verdict').map((l) => [l.body.suspect, l.body.value, l.body.kind, l.body.source]);
function confirmWith(answers) {
    const asked = [];
    window.gameConfirm = (...a) => { asked.push(a); return Promise.resolve(answers.shift()); };
    return asked;
}
const calm = () => ({ isNPCHostile: () => false, isNPCKO: () => false });

test('fightGate: "confirm" for a calm suspect with no verdict; "pass" for a non-suspect, a hostile or KO suspect, and with attacks off', () => {
    let hostile = false; let ko = false;
    const t = setup({ hostile: { isNPCHostile: () => hostile, isNPCKO: () => ko } });
    assert.equal(t.rt.fightGate('ded_x'), 'confirm');
    assert.equal(t.rt.fightGate('guard_1'), 'pass');
    hostile = true;
    assert.equal(t.rt.fightGate('ded_x'), 'pass');
    hostile = false; ko = true;
    assert.equal(t.rt.fightGate('ded_x'), 'pass');
    t.rt.uninstall();
    const u = setup({ hostile: calm(), scenarioKeys: { disableAttacks: true } });
    assert.equal(u.rt.fightGate('ded_x'), 'pass');
    u.rt.uninstall();
});

test('fightGate: "pass" for a suspect already named (any kind), and once the case is closed', async () => {
    const t = setup({ hostile: calm(), bootstrap: { deductionCase: { verdicts: { ded_y: { value: 'guilty', kind: 'report' } } } } });
    assert.equal(t.rt.fightGate('ded_y'), 'pass');
    assert.equal(t.rt.fightGate('ded_x'), 'confirm');
    t.rt.uninstall();
    const u = setup({ hostile: calm(), bootstrap: { deductionCase: { closed: true } } });
    assert.equal(u.rt.fightGate('ded_x'), 'pass');
    u.rt.uninstall();
});

test('the confirm: the full name and the cost, "Fight" and "Not yet" (the cancel, placed first)', async () => {
    const t = setup({ hostile: calm() });
    const asked = confirmWith([false]);
    await t.rt.startFight('ded_x');
    assert.equal(asked.length, 1);
    const [text, ok, cancel, opts] = asked[0];
    assert.match(text, /^Start a fight with Ada Okafor\? They'll fight back/);
    assert.match(text, /counts as naming them/);
    assert.deepEqual([ok, cancel], ['Fight', 'Not yet']);
    assert.equal(opts.safeFirst, true);
    t.rt.uninstall();
});

test('"Not yet": no request, no verdict, no global; the next punch asks again', async () => {
    const t = setup({ hostile: calm() });
    const asked = confirmWith([false, false]);
    assert.deepEqual(await t.rt.startFight('ded_x'), { started: false, reason: 'not yet' });
    await settle();
    assert.equal(t.log.length, 0);
    assert.equal(t.rt.isLocked('ded_x'), false);
    assert.equal(t.g['ded_fight:ded_x'], undefined);
    assert.equal(t.rt.fightGate('ded_x'), 'confirm');
    await t.rt.startFight('ded_x');
    assert.equal(asked.length, 2);
    t.rt.uninstall();
});

test('one confirm at a time: a second punch while it is open opens no second one', async () => {
    const t = setup({ hostile: calm() });
    let answer;
    const asked = [];
    window.gameConfirm = (...a) => { asked.push(a); return new Promise((r) => { answer = r; }); };
    const first = t.rt.startFight('ded_x');
    assert.deepEqual(await t.rt.startFight('ded_x'), { started: false, reason: 'asking' });
    assert.deepEqual(await t.rt.startFight('ded_y'), { started: false, reason: 'asking' });
    answer(false);
    await first;
    assert.equal(asked.length, 1);
    t.rt.uninstall();
});

test('"Fight": one ko verdict through the verdict route (source "fight"); started once recorded; the gate then passes', async () => {
    const t = setup({ hostile: calm() });
    confirmWith([true]);
    const out = await t.rt.startFight('ded_x');
    assert.equal(out.started, true);
    assert.deepEqual(verdicts(t), [['ded_x', 'guilty', 'ko', 'fight']]);
    assert.equal(t.rt.case.verdicts.ded_x.kind, 'ko');
    assert.equal(t.rt.isLocked('ded_x'), true);
    assert.equal(t.g['ded_mark:ded_x'].mark, 'guilty');
    assert.equal(t.g['ded_fight:ded_x'], true);
    assert.equal(t.g['ded_pv:ded_x'], undefined, 'never queued');
    assert.equal(t.rt.fightGate('ded_x'), 'pass');
    // the fresh hit's npc_attacked (wasFriendly) adds no warning toast, and the knockout no second verdict
    const before = t.toasts.length;
    window.eventDispatcher.emit('npc_attacked:ded_x', { npcId: 'ded_x', wasFriendly: true });
    window.eventDispatcher.emit('npc_ko', { npcId: 'ded_x' });
    await settle();
    assert.equal(t.toasts.length, before);
    assert.deepEqual(verdicts(t), [['ded_x', 'guilty', 'ko', 'fight']]);
    t.rt.uninstall();
});

test('a refused verdict starts no fight: a warning, nothing queued, the gate still asks', async () => {
    const t = setup({ hostile: calm() });
    t.stub.script('verdict', { recorded: false, reason: 'kind not allowed', case: {} });
    confirmWith([true]);
    const out = await t.rt.startFight('ded_x');
    assert.deepEqual(out, { started: false, reason: 'kind not allowed' });
    assert.equal(t.toasts.at(-1)[0], S.fightRefused);
    assert.equal(t.toasts.at(-1)[1], 'warning');
    assert.equal(t.g['ded_fight:ded_x'], undefined);
    assert.equal(t.g['ded_pv:ded_x'], undefined);
    t.rt.uninstall();
});

test('no answer (a 503) starts no fight and is never retried later', async () => {
    const t = setup({ hostile: calm() });
    t.stub.fail('verdict', 503);
    confirmWith([true]);
    const out = await t.rt.startFight('ded_x');
    assert.equal(out.started, false);
    assert.equal(t.toasts.at(-1)[0], S.fightRefused);
    assert.equal(t.g['ded_pv:ded_x'], undefined, 'not saved for a retry');
    window.eventDispatcher.emit('game_loaded', {});
    await settle();
    assert.equal(verdicts(t).length, 1, 'only the one failed send');
    assert.equal(t.rt.fightGate('ded_x'), 'confirm');
    t.rt.uninstall();
});

test('offline: no request at all', async () => {
    const t = setup({ hostile: calm() });
    confirmWith([true]);
    const had = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    Object.defineProperty(globalThis, 'navigator', { value: { onLine: false }, configurable: true });
    try {
        const out = await t.rt.startFight('ded_x');
        assert.deepEqual(out, { started: false, reason: 'offline' });
        assert.equal(t.log.length, 0);
        assert.equal(t.toasts.at(-1)[0], S.fightRefused);
    } finally {
        if (had) Object.defineProperty(globalThis, 'navigator', had); else delete globalThis.navigator;
    }
    t.rt.uninstall();
});

test('the mission\'s strings replace the confirm text and both labels', async () => {
    const t = setup({ hostile: calm(), deduction: { strings: { fightConfirm: 'Fight <name>? It names them a cultist.', fightConfirmFight: 'Fight', fightConfirmNotYet: 'Not yet' } } });
    const asked = confirmWith([false]);
    await t.rt.startFight('ded_y');
    assert.equal(asked[0][0], 'Fight Ben Venn? It names them a cultist.');
    t.rt.uninstall();
});

test('EP1-R1-2: a hung verdict request gives up at the limit: "You can\'t start that now.", the next punch asks again', async () => {
    const t = setup({ hostile: calm(), hang: true });
    const asked = confirmWith([true, false]);
    const out = await t.rt.startFight('ded_x');
    assert.deepEqual(out, { started: false, reason: 'limit' });
    assert.equal(t.toasts.at(-1)[0], S.fightSlow, 'EP1-R3-1: the limit toast does not say no');
    assert.notEqual(S.fightSlow, S.fightRefused);
    assert.equal(t.rt.fightGate('ded_x'), 'hold', 'EP1-R3-2: pending means held, not a second confirm');
    assert.equal(t.g['ded_fight:ded_x'], true, 'the mark is kept while the answer may still come');
    assert.deepEqual(await t.rt.startFight('ded_x'), { started: false, reason: 'asking' });
    assert.equal(asked.length, 1, 'single-flight: no second confirm while the request is pending');
    t.rt.uninstall();
});

test('EP1-R1-4: a strict case adds "A wrong one loses the mission." to the default confirm; a light case and a mission\'s own text do not', async () => {
    const strict = setup({ hostile: calm(), deduction: { stakes: { rigidity: 'strict' } } });
    let asked = confirmWith([false]);
    await strict.rt.startFight('ded_x');
    assert.ok(asked[0][0].endsWith(S.firstPunchStrict), asked[0][0]);
    strict.rt.uninstall();
    const light = setup({ hostile: calm(), deduction: { stakes: { rigidity: 'light' } } });
    asked = confirmWith([false]);
    await light.rt.startFight('ded_x');
    assert.ok(!asked[0][0].includes('loses the mission'));
    light.rt.uninstall();
    const own = setup({ hostile: calm(), deduction: { stakes: { rigidity: 'strict' }, strings: { fightConfirm: 'Fight <name>?' } } });
    asked = confirmWith([false]);
    await own.rt.startFight('ded_y');
    assert.equal(asked[0][0], 'Fight Ben Venn?');
    own.rt.uninstall();
});

test('EP1-R1-5 / R2-3: the fight mark is on before the request goes out, cleared on a refusal, kept when the answer is lost', async () => {
    const t = setup({ hostile: calm(), slow: true });
    confirmWith([true]);
    const p = t.rt.startFight('ded_x');
    await settle();
    assert.deepEqual(t.atRequest, [true], 'written before the request');
    t.release();
    assert.equal((await p).started, true);
    t.rt.uninstall();
    const r = setup({ hostile: calm() });
    r.stub.script('verdict', { recorded: false, reason: 'kind not allowed', case: {} });
    confirmWith([true]);
    await r.rt.startFight('ded_x');
    assert.equal(named(r, 'ded_fight:ded_x')[0][1], true);
    assert.equal(r.g['ded_fight:ded_x'], undefined, 'a refusal clears it');
    r.rt.uninstall();
    // a dropped connection (no status): the answer may have been stored, so the mark stays
    const lost = setup({ hostile: calm(), drop: true });
    confirmWith([true]);
    const out = await lost.rt.startFight('ded_x');
    assert.equal(out.started, false);
    assert.equal(lost.g['ded_fight:ded_x'], true, 'a lost answer keeps the mark');
    lost.rt.uninstall();
});

test('EP1-R2-2: after the time limit a second punch opens no second confirm and keeps the mark; the late answer starts the fight', async () => {
    const hostileSet = new Set();
    const hostile = { isNPCHostile: (s) => hostileSet.has(s), isNPCKO: () => false, setNPCHostile: (s) => hostileSet.add(s) };
    const t = setup({ hostile, slow: true });
    const asked = confirmWith([true, true]);
    assert.deepEqual(await t.rt.startFight('ded_x'), { started: false, reason: 'limit' });
    assert.deepEqual(await t.rt.startFight('ded_x'), { started: false, reason: 'asking' });
    assert.equal(asked.length, 1);
    assert.equal(t.g['ded_fight:ded_x'], true);
    assert.equal(hostileSet.has('ded_x'), false, 'calm until the answer');
    t.release();
    await settle(30);
    assert.equal(t.g['ded_fight:ded_x'], true, 'the recorded verdict keeps its mark');
    assert.equal(hostileSet.has('ded_x'), true, 'the late answer makes "started a fight" true');
    assert.equal(emitted(t, 'npc_attacked:ded_x').length, 1);
    assert.equal(verdicts(t).length, 1, 'one request only');
    t.rt.uninstall();
});

test('EP1-R1-6: a suspect who turns hostile during the confirm: no request, no "can\'t start" toast', async () => {
    let hostileNow = false;
    const t = setup({ hostile: { isNPCHostile: () => hostileNow, isNPCKO: () => false } });
    window.gameConfirm = () => { hostileNow = true; return Promise.resolve(true); };
    const before = t.toasts.length;
    assert.deepEqual(await t.rt.startFight('ded_x'), { started: false, reason: 'hostile' });
    assert.equal(t.log.length, 0);
    assert.equal(t.toasts.length, before);
    t.rt.uninstall();
});

test('EP1-R1: the "Verdict recorded" toast says the fight wording for a fight (a mission with reveal later)', async () => {
    const t = setup({ hostile: calm() });
    confirmWith([true]);
    await t.rt.startFight('ded_x');
    const recorded = t.toasts.map((a) => a[0]).filter((x) => /^Verdict recorded/.test(String(x)));
    assert.ok(recorded.every((x) => x.includes('started a fight') && !x.includes('knocked out')), recorded.join('|'));
    t.rt.uninstall();
});

// ---- d17: a fight verdict's lose_ally walks the suspect out only when the fight ends, never mid-fight ----
const LEAVE = [{ type: 'lose_ally', npc: 'ded_x', global: 'ded_x_gone', text: 'Ada has gone.' }];
// `real`: run the real apply-actions lose_ally branch (walkNPCOut recorded on a stub behaviour manager) instead of a copy.
// `npcRoom`: where the NPC is now (its behaviour's room); the registry home room stays 'hall'.
function leaveSetup(extra = {}) {
    const { reloaded, real, effects, ...rest } = extra;
    let ko = false; let hostile = false;
    const sys = { isNPCHostile: () => hostile, isNPCKO: () => ko };
    const eff = effects || { 'v:ded_x': LEAVE };
    const t = setup({ hostile: sys, stub: { effects: eff }, ...rest, ...(reloaded ? { bootstrap: { deductionCase: { verdicts: { ded_x: { value: 'guilty', kind: 'ko' } } }, deductionEffects: reloaded === 'replay' ? [{ token: 'tok1', actions: LEAVE }] : undefined } } : {}) });
    const walked = [];
    const room = { npc: 'hall' };
    window.currentPlayerRoom = 'hall';
    window.npcManager = { getNPC: () => ({ roomId: 'hall' }) };
    window.npcBehaviorManager = { getBehavior: () => ({ roomId: room.npc }), walkNPCOut: (id) => walked.push(id) };
    if (real) {
        window.applyActions = AA.applyActions;
        window.gameAlert = () => {};
    } else {
        // the lose_ally rule as a copy: the global and text at once; the walk-out unless the caller defers it
        window.applyActions = async (actions, opts = {}) => {
            for (const a of actions) {
                if (a.type !== 'lose_ally') continue;
                window.gameState.globalVariables[a.global || 'x'] = true;
                if (a.leave !== false && !(typeof opts.deferLeave === 'function' && opts.deferLeave(a.npc))) walked.push(a.npc);
            }
        };
    }
    const emit = (e, d) => window.eventDispatcher.emit(e, d);
    return {
        t, walked, emit,
        set: (o) => {
            if ('ko' in o) ko = o.ko;
            if ('hostile' in o) hostile = o.hostile;
            if ('npcRoom' in o) room.npc = o.npcRoom;
            if ('playerRoom' in o) window.currentPlayerRoom = o.playerRoom;
        }
    };
}
const hostileUp = (L) => { L.set({ hostile: true }); L.emit('npc_attacked:ded_x', { npcId: 'ded_x', wasFriendly: true }); };

test('d17: a fight verdict defers the walk-out (global at once); the key waits for hostility; a knockout drops it, she is never walked out', async () => {
    const L = leaveSetup();
    const { t, walked } = L;
    confirmWith([true]);
    await t.rt.startFight('ded_x');
    await settle();
    assert.equal(t.g.ded_x_gone, true, 'the global applies at once');
    assert.deepEqual(walked, [], 'no walk-out mid-fight');
    assert.equal(t.g['ded_fl:ded_x'], undefined, 'not hostile yet: no saved key (m3)');
    hostileUp(L);
    assert.equal(t.g['ded_fl:ded_x'], true, 'hostile: the deferred walk-out is saved');
    L.set({ ko: true });
    L.emit('npc_ko', { npcId: 'ded_x' });
    await settle();
    assert.deepEqual(walked, [], 'knocked out: no walk-out');
    assert.equal(t.g['ded_fl:ded_x'], undefined);
    t.rt.uninstall();
});

test('d17: if the fight ends otherwise (she calms, or the player leaves the room) the deferred walk-out runs once', async () => {
    for (const end of ['calm', 'leave']) {
        const L = leaveSetup();
        const { t, walked } = L;
        confirmWith([true]);
        await t.rt.startFight('ded_x');
        await settle();
        hostileUp(L);
        assert.deepEqual(walked, []);
        if (end === 'calm') { L.set({ hostile: false }); L.emit('npc_hostile_state_changed', { npcId: 'ded_x', isHostile: false }); }
        else L.emit('room_entered', { roomId: 'corridor', previousRoom: 'hall' });
        await settle();
        assert.deepEqual(walked, ['ded_x'], end);
        assert.equal(t.g['ded_fl:ded_x'], undefined);
        L.emit('room_entered', { roomId: 'corridor' });
        L.emit('npc_hostile_state_changed', { npcId: 'ded_x', isHostile: false });
        L.emit('game_loaded', {});
        await settle();
        assert.equal(walked.length, 1, 'once only, even after a second calm, room change and game_loaded');
        t.rt.uninstall();
    }
});

test('d17: end to end with the real apply-actions lose_ally: deferred while hostile, then walkNPCOut runs once when she calms', async () => {
    const L = leaveSetup({ real: true });
    const { t, walked } = L;
    confirmWith([true]);
    await t.rt.startFight('ded_x');
    await settle();
    assert.equal(t.g.ded_x_gone, true);
    assert.deepEqual(walked, [], 'the real branch held the walk-out back');
    hostileUp(L);
    L.set({ hostile: false });
    L.emit('npc_hostile_state_changed', { npcId: 'ded_x', isHostile: false });
    await settle();
    assert.deepEqual(walked, ['ded_x'], 'the real branch walks her out when the runtime settles it');
    t.rt.uninstall();
    // and a non-fight verdict through the real branch walks her out at once
    const M = leaveSetup({ real: true });
    await M.t.rt.recordVerdict('ded_x', 'guilty', 'accuse', { source: 'scenario' });
    await settle();
    assert.deepEqual(M.walked, ['ded_x']);
    M.t.rt.uninstall();
});

test('routeHeld end to end: a real runtime and the real apply-actions say "already in your case file" on the repeat click only', async () => {
    const t = setup({ stub: { routeGrants: { 'object:o1:0': ['x_debt'] } } });
    window.applyActions = AA.applyActions;
    window.deductionRuntime = t.rt;
    const panels = [];
    window.gameDisplay = (body) => panels.push(body);
    const quiet = console.log; console.log = () => {};
    try {
        const list = [{ type: 'grant_fact', route: 0 }, { type: 'hint', display: 'panel', title: 'Log', message: 'A debt note.' }];
        const opts = { source: 'object_interact', objectId: 'o1', objectData: { name: 'Log', observations: 'A log.' } };
        AA.applyActions(list, opts);
        await settle();
        assert.equal(t.g.se_intel_x_debt, true, 'the claim earned the cell');
        assert.equal(panels.length, 1);
        assert.doesNotMatch(panels[0], /already/, 'click 1: nothing was held when the panel was built');
        AA.applyActions(list, opts);
        await settle();
        assert.equal(panels.length, 2);
        assert.match(panels[1], /Noted: already in your case file\./, 'click 2: the claim settled and its cell is held');
    } finally { console.log = quiet; }
    t.rt.uninstall();
});

test('close: a fight-verdict suspect who is still hostile walks out at the close (the stand-down calm ends the fight; accepted, CONTRACT.md section 8)', async () => {
    const L = leaveSetup();
    const { t, walked } = L;
    window.npcHostileSystem.setNPCHostile = (id, v) => { L.set({ hostile: v }); L.emit('npc_hostile_state_changed', { npcId: id, isHostile: v }); };
    confirmWith([true]);
    await t.rt.startFight('ded_x');
    hostileUp(L);
    await settle();
    assert.equal(t.g['ded_fl:ded_x'], true, 'fighting: the walk-out is held');
    assert.deepEqual(walked, []);
    const out = await t.rt.close({ source: 'ink' });
    await settle();
    assert.equal(out.ok, true);
    assert.deepEqual(walked, ['ded_x'], 'calmed by the close, she walks out');
    assert.equal(t.g['ded_fl:ded_x'], undefined, 'and the key is cleared');
    t.rt.uninstall();
});

test('d17 m2: "left the room" is the NPC\'s current room, not its home: a chaser crossing a door still follows, a multiRoom patroller settles when the player goes elsewhere', async () => {
    // the home room is 'hall'; she is chasing in 'corridor'. The player crosses into 'corridor' with her: no settle.
    const A = leaveSetup();
    confirmWith([true]);
    await A.t.rt.startFight('ded_x');
    hostileUp(A);
    A.set({ npcRoom: 'corridor' });
    A.emit('room_entered', { roomId: 'corridor' });
    await settle();
    assert.deepEqual(A.walked, [], 'the player is in her room: the fight goes on');
    assert.equal(A.t.g['ded_fl:ded_x'], true);
    // ... and entering her home room (not where she is now) settles
    A.emit('room_entered', { roomId: 'hall' });
    await settle();
    assert.deepEqual(A.walked, ['ded_x'], 'the player is not in her current room');
    A.t.rt.uninstall();
    // a multiRoom patroller hostile in room B: the player enters A, which is her home: settles
    const B = leaveSetup();
    confirmWith([true]);
    await B.t.rt.startFight('ded_x');
    hostileUp(B);
    B.set({ npcRoom: 'roomB' });
    B.emit('room_entered', { roomId: 'hall' });
    await settle();
    assert.deepEqual(B.walked, ['ded_x']);
    B.t.rt.uninstall();
});

test('d17: room_entered into her own room is a no-op; non-suspect and isHostile:true events do not settle', async () => {
    const L = leaveSetup();
    confirmWith([true]);
    await L.t.rt.startFight('ded_x');
    hostileUp(L);
    L.emit('room_entered', { roomId: 'hall' });
    L.emit('room_entered', {});
    L.emit('npc_hostile_state_changed', { npcId: 'guard_1', isHostile: false });
    L.emit('npc_hostile_state_changed', { npcId: 'ded_x', isHostile: true });
    L.emit('npc_hostile_state_changed', undefined);
    await settle();
    assert.deepEqual(L.walked, []);
    assert.equal(L.t.g['ded_fl:ded_x'], true, 'the key is still held');
    L.t.rt.uninstall();
});

test('d17 m3: a late fight answer with the player already gone walks her out at once; with the player still there it waits', async () => {
    for (const gone of [true, false]) {
        const L = leaveSetup({ slow: true });
        confirmWith([true]);
        const p = L.t.rt.startFight('ded_x');
        await new Promise((r) => setTimeout(r, 300)); // past the 200 ms limit
        const out = await p;
        assert.equal(out.reason, 'limit');
        if (gone) L.set({ playerRoom: 'corridor' });
        L.t.release();
        await settle(20);
        assert.equal(L.t.g.ded_x_gone, true, 'the global applied');
        if (gone) {
            assert.deepEqual(L.walked, ['ded_x'], 'settled at once');
            assert.equal(L.t.g['ded_fl:ded_x'], undefined);
        } else {
            assert.deepEqual(L.walked, []);
            assert.equal(L.t.g['ded_fl:ded_x'], true, 'hostile (late fight) and still in the room: held');
        }
        L.t.rt.uninstall();
    }
});

test('d17 m3: a fight verdict recorded before she is hostile writes no key; a room change or reload in that gap does not walk her out', async () => {
    const L = leaveSetup();
    confirmWith([true]);
    await L.t.rt.startFight('ded_x');
    L.emit('room_entered', { roomId: 'corridor' });
    L.emit('game_loaded', {});
    await settle();
    assert.deepEqual(L.walked, []);
    assert.equal(L.t.g['ded_fl:ded_x'], undefined);
    L.t.rt.uninstall();
});

test('d17 m1: a replayed bootstrap fight verdict honours the deferral while she is hostile, and walks her out at once when she is not', async () => {
    // hostile on load: global at once, no walk-out, key saved; calm later walks her out
    const A = leaveSetup({ reloaded: 'replay' });
    A.set({ hostile: true });
    A.emit('game_loaded', {});
    await settle(20);
    assert.equal(A.t.g.ded_x_gone, true);
    assert.deepEqual(A.walked, [], 'no mid-fight walk-out on replay');
    assert.equal(A.t.g['ded_fl:ded_x'], true);
    A.set({ hostile: false });
    A.emit('npc_hostile_state_changed', { npcId: 'ded_x', isHostile: false });
    await settle();
    assert.deepEqual(A.walked, ['ded_x']);
    A.t.rt.uninstall();
    // not hostile on load: the fight is over, she walks out with the replay
    const B = leaveSetup({ reloaded: 'replay' });
    B.emit('game_loaded', {});
    await settle(20);
    assert.deepEqual(B.walked, ['ded_x']);
    assert.equal(B.t.g['ded_fl:ded_x'], undefined);
    B.t.rt.uninstall();
    // the real apply-actions branch, same replay
    const C = leaveSetup({ reloaded: 'replay', real: true });
    C.set({ hostile: true });
    C.emit('game_loaded', {});
    await settle(20);
    assert.deepEqual(C.walked, []);
    assert.equal(C.t.g['ded_fl:ded_x'], true);
    C.t.rt.uninstall();
});

test('d17 m4: a respawn reset (isHostile:false, reset:true) counts as the fight ending: the deferred walk-out runs once', async () => {
    const L = leaveSetup();
    confirmWith([true]);
    await L.t.rt.startFight('ded_x');
    hostileUp(L);
    L.set({ hostile: false });
    L.emit('npc_hostile_state_changed', { npcId: 'ded_x', isHostile: false, reset: true });
    await settle();
    assert.deepEqual(L.walked, ['ded_x']);
    assert.equal(L.t.g['ded_fl:ded_x'], undefined);
    L.emit('npc_hostile_state_changed', { npcId: 'ded_x', isHostile: false, reset: true });
    await settle();
    assert.equal(L.walked.length, 1);
    L.t.rt.uninstall();
});

test('d17: a non-fight verdict walks her out at once (no deferral, no saved mark)', async () => {
    const { t, walked } = leaveSetup();
    const out = await t.rt.recordVerdict('ded_x', 'guilty', 'accuse', { source: 'scenario' });
    await settle();
    assert.equal(out.recorded, true);
    assert.deepEqual(walked, ['ded_x']);
    assert.equal(t.g['ded_fl:ded_x'], undefined);
    t.rt.uninstall();
});

test('d17: a reload mid-fight keeps the deferred walk-out: still hostile waits; calm after the reload walks her out; KO drops it', async () => {
    // still hostile on load: kept
    let a = leaveSetup({ reloaded: true, globals: { 'ded_fl:ded_x': true } });
    a.set({ hostile: true });
    window.eventDispatcher.emit('game_loaded', {});
    await settle();
    assert.deepEqual(a.walked, []);
    assert.equal(a.t.g['ded_fl:ded_x'], true);
    // later she is knocked out: dropped
    a.set({ ko: true });
    window.eventDispatcher.emit('npc_ko', { npcId: 'ded_x' });
    await settle();
    assert.deepEqual(a.walked, []);
    a.t.rt.uninstall();
    // not hostile on load: the walk-out runs
    const b = leaveSetup({ reloaded: true, globals: { 'ded_fl:ded_x': true } });
    window.eventDispatcher.emit('game_loaded', {});
    await settle();
    assert.deepEqual(b.walked, ['ded_x']);
    assert.equal(b.t.g['ded_fl:ded_x'], undefined);
    b.t.rt.uninstall();
    // knocked out on load: dropped
    const c = leaveSetup({ reloaded: true, globals: { 'ded_fl:ded_x': true } });
    c.set({ ko: true });
    window.eventDispatcher.emit('game_loaded', {});
    await settle();
    assert.deepEqual(c.walked, []);
    assert.equal(c.t.g['ded_fl:ded_x'], undefined);
    c.t.rt.uninstall();
});

test('d17: reload while hostile, then a room change to somewhere she is not, settles at once; into her own room it holds', async () => {
    const A = leaveSetup({ reloaded: true, globals: { 'ded_fl:ded_x': true } });
    A.set({ hostile: true });
    A.emit('game_loaded', {});
    A.emit('room_entered', { roomId: 'hall' });
    await settle();
    assert.deepEqual(A.walked, [], 'into her own room: held');
    A.emit('room_entered', { roomId: 'corridor' });
    await settle();
    assert.deepEqual(A.walked, ['ded_x'], 'a non-home room: settles');
    A.t.rt.uninstall();
});

test('d17 m5: the KO handler clears the key before onKO runs (the clear is its first write), and no walk-out follows', async () => {
    const L = leaveSetup();
    confirmWith([true]);
    await L.t.rt.startFight('ded_x');
    hostileUp(L);
    assert.equal(L.t.g['ded_fl:ded_x'], true);
    // the clear must be the first write the KO handler makes
    const writes = L.t.writes;
    const seen = writes.length;
    L.set({ ko: true });
    L.emit('npc_ko', { npcId: 'ded_x' });
    await settle();
    const flIdx = writes.findIndex((w, i) => i >= seen && w[0] === 'ded_fl:ded_x');
    const otherIdx = writes.findIndex((w, i) => i >= seen && w[0] !== 'ded_fl:ded_x' && w[0] !== '#sync');
    assert.ok(flIdx >= 0, 'the key was cleared');
    assert.ok(otherIdx < 0 || flIdx < otherIdx, 'the clear is the first write of the KO handler');
    assert.equal(L.t.g['ded_fl:ded_x'], undefined);
    assert.deepEqual(L.walked, []);
    L.t.rt.uninstall();
});

test('EP1-R3-2: fightHeld toasts "Waiting for an answer." once per pending fight; the gate is "confirm" again after it settles', async () => {
    const t = setup({ hostile: calm(), slow: true });
    confirmWith([true]);
    assert.equal((await t.rt.startFight('ded_x')).reason, 'limit');
    const before = t.toasts.length;
    t.rt.fightHeld('ded_x');
    t.rt.fightHeld('ded_x');
    assert.equal(t.toasts.length, before + 1);
    assert.equal(t.toasts.at(-1)[0], S.fightWaiting);
    assert.equal(t.rt.fightGate('ded_y'), 'confirm', 'another suspect is not held');
    t.release();
    await settle(30);
    t.rt.uninstall();
});

test('no quests: a refused fight does not use up the next first-punch warning', async () => {
    const t = setup({ hostile: calm() });
    const offline = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { onLine: false } });
    try {
        confirmWith([true]);
        assert.equal((await t.rt.startFight('ded_x')).started, false);
    } finally {
        if (offline) Object.defineProperty(globalThis, 'navigator', offline); else delete globalThis.navigator;
    }
    const before = t.toasts.length;
    window.eventDispatcher.emit('npc_attacked:ded_x', { npcId: 'ded_x', wasFriendly: true });
    assert.match(t.toasts.slice(before).map((a) => String(a[0])).join(), /counts as accusing/);
    t.rt.uninstall();
});
