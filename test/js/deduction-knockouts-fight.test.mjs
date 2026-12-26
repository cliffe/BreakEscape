// verdicts.knockouts (m08 case-board slice 1): "verdict" (the default, also an absent key) records a suspect's
// KO as a verdict; "fight" records none, raises no first-punch warning or fight confirm, and never calms a hostile
// suspect when the case closes. Run with: node test/js/deduction-knockouts-fight.test.mjs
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


const KO_ALLOWED = { allowed: ['accuse'], when: 'anytime', reveal: 'end' };
const withKnockouts = (k) => ({ verdicts: { ...KO_ALLOWED, ...(k === undefined ? {} : { knockouts: k }) } });

for (const k of [undefined, 'verdict', 'bogus']) {
    test(`knockouts ${JSON.stringify(k)}: npc_ko, the first punch and the game_loaded sweep behave as today`, async () => {
        const ko = new Set();
        const t = setup({ deduction: withKnockouts(k), hostile: { isNPCKO: (id) => ko.has(id) } });
        window.eventDispatcher.emit('npc_attacked:ded_x', { npcId: 'ded_x', wasFriendly: true });
        assert.equal(t.toasts.length, 1, 'the first-punch warning');
        window.eventDispatcher.emit('npc_ko', { npcId: 'ded_x' });
        await settle();
        assert.deepEqual(t.log.map((l) => [l.route, l.body.suspect, l.body.kind]), [['verdict', 'ded_x', 'ko']]);
        ko.add('ded_y');
        window.eventDispatcher.emit('game_loaded', {});
        await settle();
        assert.equal(t.log.filter((l) => l.route === 'verdict' && l.body.suspect === 'ded_y' && l.body.kind === 'ko').length, 1);
        assert.equal(t.rt.fightGate('ded_x'), 'pass', 'a judged suspect passes the gate as today');
        t.rt.uninstall();
    });
}

test('knockouts "fight": a KO is no verdict (npc_ko, game_loaded, room_entered, close), no popup, no first-punch warning, gate passes', async () => {
    const ko = new Set(['ded_x']);
    const t = setup({ deduction: withKnockouts('fight'), hostile: { isNPCKO: (id) => ko.has(id), isNPCHostile: () => false } });
    window.eventDispatcher.emit('npc_attacked:ded_y', { npcId: 'ded_y', wasFriendly: true });
    window.eventDispatcher.emit('npc_ko', { npcId: 'ded_x' });
    window.eventDispatcher.emit('game_loaded', {});
    window.eventDispatcher.emit('room_entered', { roomId: 'r2' });
    await settle();
    assert.equal(t.log.length, 0, 'no verdict route was called');
    assert.equal(t.toasts.length, 0, 'no toast, no first-punch warning');
    assert.equal(document.children.filter((n) => n.textContent).length, 0, 'no alert text');
    assert.equal(t.g['ded_kow:ded_y'], undefined);
    assert.equal(t.g['ded_pv:ded_x'], undefined);
    assert.equal(t.rt.isLocked('ded_x'), false);
    assert.equal(t.rt.fightGate('ded_y'), 'pass', 'no fight confirm: a punch at a calm suspect lands');
    assert.deepEqual(t.rt.reconcileKOs ? t.rt.reconcileKOs() : [], []);
    const out = await t.rt.close({ source: 'ink' });
    assert.equal(out.ok, true);
    const closes = t.log.filter((l) => l.route === 'close');
    assert.equal(closes.length, 1);
    assert.deepEqual(closes[0].body.ko, [], 'the close carries no KO');
    t.rt.uninstall();
});

test('knockouts "fight": the close does not calm a hostile suspect, at the close or on a later load; without the key it does', async () => {
    const run = async (k) => {
        const hostile = new Set(['ded_x']); const calls = [];
        const t = setup({ deduction: withKnockouts(k), hostile: { isNPCHostile: (id) => hostile.has(id), isNPCKO: () => false, setNPCHostile: (id, v) => { calls.push([id, v]); if (!v) hostile.delete(id); } } });
        window.npcBehaviorManager = { getBehavior: () => null };
        await settle();
        await t.rt.close({ source: 'ink' });
        window.eventDispatcher.emit('game_loaded', {});
        await settle();
        t.rt.uninstall();
        return { calls, still: hostile.has('ded_x') };
    };
    const fight = await run('fight');
    assert.deepEqual(fight.calls, []);
    assert.equal(fight.still, true, 'still swinging after the close');
    for (const k of [undefined, 'verdict']) {
        const r = await run(k);
        assert.deepEqual(r.calls, [['ded_x', false]]);
        assert.equal(r.still, false);
    }
});

test('knockouts "fight": a closed case reloaded with a hostile suspect leaves them hostile', async () => {
    const hostile = new Set(['ded_x']); const calls = [];
    const t = setup({ deduction: withKnockouts('fight'), bootstrap: { deductionCase: { closed: true } },
        hostile: { isNPCHostile: (id) => hostile.has(id), isNPCKO: () => false, setNPCHostile: (id, v) => calls.push([id, v]) } });
    await settle();
    window.eventDispatcher.emit('game_loaded', {});
    assert.deepEqual(calls, []);
    t.rt.uninstall();
});

// ---- R1 minor 1: under "fight" a knocked-out suspect is not "decided" (judged, submitFinal's requiresAll) ------
test('knockouts "fight": a KO\'d undecided suspect still blocks a requiresAll final call; without the key a KO decides them', async () => {
    const run = async (k) => {
        const deduction = { verdicts: { allowed: ['final'], when: 'final', reveal: 'end', finalCall: { requiresAll: true }, ...(k === undefined ? {} : { knockouts: k }) } };
        const t = setup({ deduction, hostile: { isNPCKO: (id) => id === 'ded_x', isNPCHostile: () => false } });
        t.g['ded_mark:ded_y'] = { mark: 'guilty' };
        const out = await t.rt.submitFinal();
        t.rt.uninstall();
        return out;
    };
    assert.equal((await run('fight')).reason, 'requiresAll', 'a knocked-down suspect left undecided blocks the call');
    assert.notEqual((await run(undefined)).reason, 'requiresAll', 'as before: the KO stands in for a decision');
    assert.notEqual((await run('verdict')).reason, 'requiresAll');
});

test('attacks off, no knockouts key: a KO still stands in for a decision (requiresAll, judged), as before the key; "fight" does not', async () => {
    const run = async (k) => {
        const deduction = { verdicts: { allowed: ['final'], when: 'final', reveal: 'end', finalCall: { requiresAll: true }, ...(k === undefined ? {} : { knockouts: k }) } };
        const t = setup({ deduction, scenarioKeys: { disableAttacks: true }, hostile: { isNPCKO: (id) => id === 'ded_x', isNPCHostile: () => false } });
        t.g['ded_mark:ded_y'] = { mark: 'guilty' };
        const out = await t.rt.submitFinal();
        t.rt.uninstall();
        return out;
    };
    assert.notEqual((await run(undefined)).reason, 'requiresAll', 'attacks off, no key: unchanged from before the slice');
    assert.equal((await run('fight')).reason, 'requiresAll', 'the opt-out still holds with attacks off');
});

// ---- R1 minor 2: the client refuses a ko verdict under "fight", as the server does ----------------------------
test('knockouts "fight": a ko verdict is refused locally (kind), nothing written or posted; without the key it goes', async () => {
    const t = setup({ deduction: withKnockouts('fight') });
    const out = await t.rt.recordVerdict('ded_x', 'guilty', 'ko', { source: 'scenario' });
    assert.deepEqual(out, { recorded: false, reason: 'kind' });
    assert.equal(t.log.length, 0);
    assert.equal(named(t, 'ded_pv:ded_x').length, 0, 'no pending write, so no locked flicker');
    t.rt.uninstall();
    const u = setup({ deduction: withKnockouts(undefined) });
    const ok = await u.rt.recordVerdict('ded_x', 'guilty', 'ko', { source: 'ko' });
    assert.equal(ok.reason, undefined);
    assert.equal(u.log.filter((l) => l.route === 'verdict' && l.body.kind === 'ko').length, 1);
    u.rt.uninstall();
});

test('a settle that closed the solved task is mirrored on the client', async () => {
    const t = setup({ deduction: withKnockouts('fight'), hostile: { isNPCKO: () => true, isNPCHostile: () => false } });
    const skipped = [];
    window.objectivesManager = { async skipTask(id) { skipped.push(id); } };
    const handle = t.stub.handle;
    t.stub.handle = (route, body) => (route === 'settle'
        ? { status: 200, body: { ok: true, settled: true, effects: [], facts: [], skippedTasks: ['solved_t'] } }
        : handle(route, body));
    const out = await t.rt.doSettle('ded_x');
    assert.equal(out.settled, true);
    assert.deepEqual(skipped, ['solved_t']);
    t.rt.uninstall();
});
