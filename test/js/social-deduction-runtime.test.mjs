// The deduction runtime, core half (deduction plan 5.5, 11.3; P10-U1a): the install gate (T2, T3, T9),
// the route client, the one ordered queue, verdicts, cell and route claims, close, the offline queue
// and persistence, against P10-S1's route stub. Finish, the retry and openDebrief are P10-U1b's.
// Run with: bin/test-js test/js/social-deduction-runtime.test.mjs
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

// ---- T3: import every new module in a bare context ---------------------------------------------------
const keysBefore = Object.keys(globalThis).sort().join();
const writerUrl = dataUrl(read('systems/global-writer.js'));
const condUrl = dataUrl(read('utils/global-condition.js'));
const evalUrl = dataUrl(read('systems/social-deduction.js'));
const stringsUrl = dataUrl(read('systems/deduction-strings.js'));
const intelUrl = dataUrl(read('systems/social-intel.js').split("'./global-writer.js'").join(`'${writerUrl}'`));
const realEval = await import(evalUrl);
// A spy on the evaluator (T10): the truth-reading functions record each call
const BANNED = ['truth', 'grade', 'gradeVerdict', 'settlingFacts', 'deciders'];
const spySrc = [`import * as R from '${evalUrl}';`]
    .concat(Object.keys(realEval).map((k) => (typeof realEval[k] === 'function' && BANNED.includes(k)
        ? `export function ${k}(...a) { (globalThis.__dedSpy ||= []).push('${k}'); return R.${k}(...a); }`
        : `export const ${k} = R.${k};`))).join('\n');
const runtimeSrc = read('systems/deduction-runtime.js')
    .split("'./social-deduction.js'").join(`'${dataUrl(spySrc)}'`)
    .split("'./deduction-strings.js'").join(`'${stringsUrl}'`)
    .split("'./global-writer.js'").join(`'${writerUrl}'`)
    .split("'./social-intel.js'").join(`'${intelUrl}'`);
const RT = await import(dataUrl(runtimeSrc));
const triggersMod = await import(dataUrl(read('systems/scenario-triggers.js')
    .split("'../utils/global-condition.js'").join(`'${condUrl}'`)
    .split("'./global-writer.js'").join(`'${writerUrl}'`)));
const intel = await import(intelUrl);
const { deductionStrings } = await import(stringsUrl);
const { default: Dispatcher } = await import(dataUrl(read('systems/npc-events.js')));
const keysAfter = Object.keys(globalThis).filter((k) => k !== '__dedSpy').sort().join();

test('T3: importing the runtime, the evaluator, the strings, the writer and social-intel changes nothing', () => {
    assert.equal(keysAfter, keysBefore);
    assert.equal(typeof globalThis.window, 'undefined');
    assert.equal(typeof globalThis.document, 'undefined');
    assert.equal(typeof RT.installDeductionRuntime, 'function');
});

// ---- harness -----------------------------------------------------------------------------------------
const S = deductionStrings({});
const clone = (v) => JSON.parse(JSON.stringify(v));
const tick = () => new Promise((r) => setTimeout(r, 0));
const settle = async (n = 8) => { for (let i = 0; i < n; i++) await tick(); };

function spyDispatcher() {
    const d = new Dispatcher();
    d.calls = [];
    for (const m of ['on', 'off', 'once']) {
        const orig = d[m].bind(d);
        d[m] = (...a) => { d.calls.push([m, a[0]]); return orig(...a); };
    }
    return d;
}

function fakeDocument() {
    const children = [];
    return {
        children,
        body: { appendChild(n) { children.push(n); n.parent = children; } },
        createElement() {
            return {
                attrs: {}, style: {}, textContent: '',
                setAttribute(k, v) { this.attrs[k] = v; },
                remove() { const i = children.indexOf(this); if (i >= 0) children.splice(i, 1); }
            };
        }
    };
}

/** A transport shaped like ApiClient.post over the stub; `gate(route)` may delay or fail a request. */
function apiFrom(stub, log) {
    const api = {
        gate: null,
        async post(endpoint, body) {
            const route = endpoint.split('/').pop();
            log.push({ route, body: clone(body), ts: currentTs() });
            if (api.gate) await api.gate(route, body);
            const { status, body: json } = stub.handle(route, body);
            if (status >= 200 && status < 300) return json;
            const err = new Error(json.error || 'stub'); err.status = status; err.body = json;
            throw err;
        }
    };
    return api;
}
let currentTs = () => 0;

function setup({ deduction = {}, globals = {}, stub = {}, bootstrap = {}, board = null, doc = true, hostile = null, limit = 5000 } = {}) {
    const scenario = clone({ social: FIX.social, ...bootstrap });
    Object.assign(scenario.social.deduction, deduction);
    const dispatcher = spyDispatcher();
    const toasts = [];
    const writes = [];
    const serverWrites = [];
    const ran = [];
    const winEvents = {};
    let ts = 0;
    currentTs = () => ts;
    const g = { ...globals };
    globalThis.document = doc ? fakeDocument() : undefined;
    if (!doc) delete globalThis.document;
    globalThis.window = {
        gameState: { globalVariables: g },
        gameScenario: scenario,
        eventDispatcher: dispatcher,
        gameAlert: (...a) => toasts.push(a),
        MinigameFramework: { currentMinigame: board },
        npcHostileSystem: hostile,
        addEventListener(n, f) { (winEvents[n] ||= []).push(f); },
        removeEventListener(n, f) { winEvents[n] = (winEvents[n] || []).filter((x) => x !== f); },
        dispatch(n) { for (const f of winEvents[n] || []) f(); },
        winEvents,
        stateSync: {
            syncs: 0,
            confirmed: true,
            nextClientTs() { ts += 1; return ts; },
            applyServerWrites(answer, clientTs) {
                serverWrites.push({ clientTs, answer: clone(answer) });
                if (clientTs < (this.newest || 0)) return;
                Object.assign(g, answer.serverGlobals || {});
            },
            sync() { this.syncs += 1; },
            async syncConfirmed() { this.confirmCalls = (this.confirmCalls || 0) + 1; return this.confirmed; }
        },
        async applyActions(actions, opts) {
            ran.push({ actions: clone(actions), opts: clone(opts || {}) });
            for (const a of actions) {
                if (a.type === 'grant_fact' && a.entry) {
                    window.gameScenario.social.intelFacts[a.fact] = clone(a.entry);
                    intel.grantFact(a.fact, { source: opts?.source, npcId: opts?.npcId, objectId: opts?.objectId });
                }
            }
        }
    };
    // Record every global write as it lands (writeGlobal writes gameState directly)
    const origWrite = Object.getOwnPropertyDescriptor;
    void origWrite;
    const proxy = new Proxy(g, {
        set(t, k, v) { writes.push([k, clone(v ?? null)]); t[k] = v; return true; },
        deleteProperty(t, k) { delete t[k]; return true; }
    });
    window.gameState.globalVariables = proxy;
    const routeStub = createRouteStub({ suspects: FIX.social.deduction.suspects, cells: FIX.cells, ...stub });
    const log = [];
    const api = apiFrom(routeStub, log);
    const rt = RT.installDeductionRuntime({ scenario, dispatcher, api, verdictLimitMs: limit });
    return { rt, scenario, dispatcher, toasts, writes, serverWrites, ran, g: proxy, stub: routeStub, api, log };
}

const deferred = () => { let resolve; const p = new Promise((r) => { resolve = r; }); return { p, resolve }; };

// ---- T2: not installed ---------------------------------------------------------------------------------
test('T2: no social.deduction installs nothing (no listener, window key, global write or DOM node)', () => {
    for (const scenario of [{}, { social: {} }, { social: { intelFacts: {} } }, { social: { deduction: null } }]) {
        const dispatcher = spyDispatcher();
        const doc = fakeDocument();
        globalThis.document = doc;
        const g = {};
        let wrote = 0;
        globalThis.window = { gameState: { globalVariables: new Proxy(g, { set(t, k, v) { wrote += 1; t[k] = v; return true; } }) }, eventDispatcher: dispatcher };
        const before = Object.keys(window).sort().join();
        let imported = 0;
        const out = RT.installDeductionRuntime({ scenario, dispatcher, api: { post() { imported += 1; } } });
        assert.equal(out, null);
        assert.equal(window.deductionRuntime, undefined);
        assert.equal(Object.keys(window).sort().join(), before);
        assert.equal(dispatcher.calls.length, 0);
        assert.equal(wrote, 0);
        assert.equal(doc.children.length, 0);
        assert.equal(imported, 0);
    }
    // a saved game whose globals lack every new name: still nothing
    globalThis.window = { gameState: { globalVariables: { se_intel_x: true } } };
    assert.equal(RT.installDeductionRuntime({ scenario: { social: { intelFacts: {} } } }), null);
    assert.equal(window.deductionRuntime, undefined);
    delete globalThis.document;
});

// ---- T9: the gate pin on core/game.js --------------------------------------------------------------------
test('T9: the two install calls in core/game.js are lifted and evaluated against the gate cases', () => {
    const src = readFileSync(join(js, 'core/game.js'), 'utf8');
    const trig = src.match(/installScenarioTriggers\(\{[^\n]*\}\);/g) || [];
    const ded = src.match(/installDeductionRuntime\(\{[^\n]*\}\);/g) || [];
    assert.equal(trig.length, 1, 'one installScenarioTriggers call');
    assert.equal(ded.length, 1, 'one installDeductionRuntime call');
    assert.match(src, /import \{ installScenarioTriggers \} from '\.\.\/systems\/scenario-triggers\.js'/);
    assert.match(src, /import \{ installDeductionRuntime \} from '\.\.\/systems\/deduction-runtime\.js'/);
    // Both before the game_loaded emit
    assert.ok(src.indexOf(ded[0]) < src.indexOf("emit('game_loaded'"));
    assert.ok(src.indexOf(trig[0]) < src.indexOf("emit('game_loaded'"));
    const run = new Function('installScenarioTriggers', 'installDeductionRuntime', 'gameScenario', 'window',
        `return [${trig[0].replace(/;$/, '')}, ${ded[0].replace(/;$/, '')}];`);
    const cases = [
        [{}, false, false],
        [{ social: {} }, false, false],
        [{ social: { deduction: {} } }, false, true],
        [{ triggers: [] }, false, false],
        [{ triggers: [{ id: 't1', on: 'game_loaded', actions: [] }] }, true, false]
    ];
    for (const [scenario, wantTrig, wantDed] of cases) {
        const dispatcher = spyDispatcher();
        globalThis.window = { gameState: { globalVariables: {} }, eventDispatcher: dispatcher, breakEscapeConfig: {}, gameScenario: {} };
        const [t, d] = run(triggersMod.installScenarioTriggers, RT.installDeductionRuntime, scenario, window);
        assert.equal(t !== null && t !== undefined, wantTrig, `triggers for ${JSON.stringify(scenario)}`);
        assert.equal(d !== null && d !== undefined, wantDed, `runtime for ${JSON.stringify(scenario)}`);
        if (!wantDed) assert.equal(window.deductionRuntime, undefined);
        if (!wantTrig && !wantDed) assert.equal(dispatcher.calls.length, 0);
        d?.uninstall();
        t?.uninstall?.();
    }
});

test('install: a second install uninstalls the first; one pair of announcement nodes; uninstall removes them', () => {
    const a = setup();
    const doc = globalThis.document;
    assert.equal(doc.children.length, 2);
    assert.deepEqual(doc.children.map((n) => n.attrs.role), ['status', 'alert']);
    assert.equal(doc.children[0].attrs['aria-live'], 'polite');
    const rt2 = RT.installDeductionRuntime({ scenario: a.scenario, dispatcher: a.dispatcher, api: a.api });
    assert.equal(doc.children.length, 2);
    assert.equal(window.deductionRuntime, rt2);
    const ons = a.dispatcher.calls.filter((c) => c[0] === 'on').length;
    const offs = a.dispatcher.calls.filter((c) => c[0] === 'off').length;
    assert.equal(ons - offs, 1, 'one live game_loaded listener');
    assert.equal(window.winEvents['break-escape:sync-ok'].length, 1);
    rt2.uninstall();
    assert.equal(doc.children.length, 0);
    assert.equal(window.deductionRuntime, undefined);
});

// ---- claim table -------------------------------------------------------------------------------------------
test('claimFor: one row each (npc, object, timer, trigger, osint, mail); no row gives null', () => {
    assert.deepEqual(RT.claimFor({ source: 'ink', npcId: 'n1' }), { via: 'npc', id: 'n1' });
    assert.deepEqual(RT.claimFor({ npcId: 'n1' }), { via: 'npc', id: 'n1' });
    assert.deepEqual(RT.claimFor({ source: 'object_interact', objectId: 'o1' }), { via: 'object', id: 'o1' });
    assert.deepEqual(RT.claimFor({ source: 'timer:tm:1' }), { via: 'timer', id: 'tm:1' });
    assert.deepEqual(RT.claimFor({ source: 'trigger:t:1' }), { via: 'trigger', id: 't:1' });
    assert.deepEqual(RT.claimFor({ source: 'osint' }), { via: 'osint' });
    assert.deepEqual(RT.claimFor({ source: 'mail' }), { via: 'mail' });
    for (const o of [{ source: 'event_mapping' }, { source: 'object_interact' }, { source: 'interaction_warning' },
        { source: 'esd_minigame' }, { source: 'wearable' }, null]) assert.equal(RT.claimFor(o), null);
});

// ---- verdicts -------------------------------------------------------------------------------------------
test('recordVerdict: local refusals send nothing', async () => {
    const t = setup({ bootstrap: { deductionCase: { verdicts: { ded_y: { value: 'guilty', kind: 'accuse' } } } } });
    const cases = [
        [['nobody', 'guilty', 'accuse'], 'unknown suspect'],
        [['ded_x', 'guilty', 'act'], 'kind'],
        [['ded_x', 'clear', 'none'], 'kind'],
        [['ded_x', 'clear', 'accuse'], 'value'],
        [['ded_x', 'guilty', 'trust'], 'value'],
        [['ded_y', 'guilty', 'accuse'], 'verdict already given']
    ];
    for (const [args, reason] of cases) assert.deepEqual(await t.rt.recordVerdict(...args), { recorded: false, reason });
    assert.equal(t.log.length, 0);
    t.rt.uninstall();
    const f = setup({ deduction: { verdicts: { allowed: ['accuse', 'final', 'report'], when: 'final', reveal: 'end' } } });
    assert.equal((await f.rt.recordVerdict('ded_x', 'guilty', 'accuse')).reason, 'kind');
    const c = setup({ bootstrap: { deductionCase: { closed: true } } });
    assert.equal((await c.rt.recordVerdict('ded_x', 'guilty', 'accuse')).reason, 'case closed');
    assert.equal(c.log.length + f.log.length, 0);
    c.rt.uninstall();
});

test('verdict (reveal end): ded_pv before the request, one request, mark locked, effects in order, "Verdict recorded" toast', async () => {
    const t = setup({ stub: { effects: { 'v:ded_x': [{ type: 'set_global', name: 'a', value: 1 }] }, writes: { verdict: { serverGlobals: { deduction_verdict_ded_x: 'guilty' } } } } });
    let pvAtRequest;
    t.api.gate = async () => { pvAtRequest = clone(window.gameState.globalVariables['ded_pv:ded_x']); };
    const out = await t.rt.recordVerdict('ded_x', 'guilty', 'accuse', { source: 'ink' });
    assert.deepEqual(out, { recorded: true, outcome: undefined });
    assert.deepEqual(pvAtRequest, { value: 'guilty', kind: 'accuse' });
    assert.deepEqual(t.log.map((l) => l.route), ['verdict']);
    assert.deepEqual(t.log[0].body, { suspect: 'ded_x', value: 'guilty', kind: 'accuse', source: 'ink' });
    assert.equal(t.g['ded_pv:ded_x'], undefined, 'cleared by the answer');
    assert.equal(t.g['ded_mark:ded_x'].mark, 'guilty');
    assert.equal(t.rt.isLocked('ded_x'), true);
    assert.deepEqual(t.rt.setMark('ded_x', 'clear', {}), { ok: false });
    assert.equal(t.g['ded_ran:v:ded_x'], true);
    assert.deepEqual(t.ran.map((r) => r.actions[0].type), ['set_global']);
    // server writes applied with the dispatch clientTs, before the call resolved
    assert.equal(t.g.deduction_verdict_ded_x, 'guilty');
    assert.equal(t.serverWrites[0].clientTs, t.log[0].ts, 'the clientTs taken at dispatch');
    const recorded = t.toasts.find((x) => x[0].startsWith('Verdict recorded: Ada Okafor, accused.'));
    assert.ok(recorded, 'the verdictRecorded line');
    assert.equal(globalThis.document.children[0].textContent, recorded[0], 'announced in the polite node');
    // a second verdict changes nothing
    assert.equal((await t.rt.recordVerdict('ded_x', 'guilty', 'accuse')).reason, 'verdict already given');
    assert.equal(t.log.length, 1);
    t.rt.uninstall();
});

test('verdict (reveal now): the outcome toast from the answer', async () => {
    const t = setup({ deduction: { verdicts: { allowed: ['accuse', 'trust'], when: 'anytime', reveal: 'now' } } });
    t.stub.script('verdict', { outcome: 'wrong_guilty', truth: { status: 'clear', profile: null } });
    const out = await t.rt.recordVerdict('ded_y', 'guilty', 'accuse');
    assert.equal(out.outcome, 'wrong_guilty');
    assert.ok(t.toasts.some((x) => x[0] === 'Wrong call: Ben Venn matched no profile.'));
    t.rt.uninstall();
});

test('server writes: a late verdict answer does not overwrite a newer sync', async () => {
    const t = setup({ stub: { writes: { verdict: { serverGlobals: { gate_g: 'old' } } } } });
    const d = deferred();
    t.api.gate = () => d.p;
    const p = t.rt.recordVerdict('ded_x', 'guilty', 'accuse');
    window.stateSync.newest = window.stateSync.nextClientTs(); // a sync dispatched after the verdict
    t.g.gate_g = 'new';
    d.resolve();
    await p;
    assert.equal(t.g.gate_g, 'new');
    t.rt.uninstall();
});

test('the close hint shows once when every suspect has a verdict; the case stays open', async () => {
    const t = setup();
    await t.rt.recordVerdict('ded_x', 'guilty', 'accuse');
    await t.rt.recordVerdict('ded_y', 'clear', 'trust');
    assert.equal(t.toasts.filter((x) => x[0] === S.closeHint).length, 1);
    assert.equal(t.g.ded_hint.hinted, true);
    assert.equal(t.log.filter((l) => l.route === 'close').length, 0);
    t.rt.uninstall();
});

// ---- the ordered queue ------------------------------------------------------------------------------------
test('queue: a late verdict then an ink close: the close goes only after the verdict answer', async () => {
    const t = setup();
    const d = deferred();
    t.api.gate = (route) => (route === 'verdict' ? d.p : null);
    const v = t.rt.recordVerdict('ded_x', 'guilty', 'report');
    const c = t.rt.close({ source: 'ink' });
    assert.equal(t.g.ded_pc, true, 'ded_pc written before any await');
    await settle();
    assert.deepEqual(t.log.map((l) => l.route), ['verdict']);
    d.resolve();
    await v; const out = await c;
    assert.deepEqual(t.log.map((l) => l.route), ['verdict', 'close']);
    assert.equal(out.ok, true);
    assert.equal(t.g.ded_pc, undefined);
    assert.equal(t.stub.case.verdicts.ded_x.kind, 'report', 'the server never saw none for ded_x');
    t.rt.uninstall();
});

test('queue: a failing verdict holds the close: the board refuses, an ink close stays as ded_pc', async () => {
    const t = setup({ deduction: { verdicts: { allowed: ['report', 'final'], when: 'final', reveal: 'end' } }, limit: 50 });
    t.api.gate = (route) => { if (route === 'verdict') throw new Error('offline'); };
    const v = await t.rt.recordVerdict('ded_x', 'guilty', 'report');
    assert.deepEqual(v, { recorded: false, pending: true });
    assert.ok(t.toasts.some((x) => /Your call is noted/.test(x[0])));
    assert.deepEqual(t.g['ded_pv:ded_x'], { value: 'guilty', kind: 'report' });
    assert.equal(t.rt.isLocked('ded_x'), true);
    const board = await t.rt.submitFinal();
    assert.equal(board.ok, false);
    assert.ok(t.toasts.some((x) => x[0] === S.reachFailed && x[1] === 'warning' && x[3] === 10000));
    const ink = await t.rt.close({ source: 'ink' });
    assert.equal(ink.ok, false);
    assert.equal(t.g.ded_pc, true);
    assert.equal(t.log.filter((l) => l.route === 'close').length, 0);
    // the connection comes back: a successful sync files the verdict, then the close (one of each)
    t.api.gate = null;
    window.dispatch('break-escape:sync-ok');
    await settle(20);
    assert.deepEqual(t.log.filter((l) => l.route !== 'verdict' || true).map((l) => l.route).slice(-2), ['verdict', 'close']);
    assert.equal(t.g.ded_pc, undefined);
    assert.equal(t.g['ded_pv:ded_x'], undefined);
    t.rt.uninstall();
});

test('ink waits: a slow answer is awaited; a silent one releases at the limit, keeps ded_pv and is filed after the next sync (one request)', async () => {
    const t = setup({ limit: 60, stub: { writes: { verdict: { serverGlobals: { deduction_verdict_ded_x: 'guilty' } } } } });
    t.api.gate = () => new Promise((r) => setTimeout(r, 20));
    await t.rt.recordVerdict('ded_x', 'guilty', 'accuse', { source: 'ink' });
    assert.equal(t.g.deduction_verdict_ded_x, 'guilty', 'the next ink line sees the server value');
    const u = setup({ limit: 30 });
    const never = deferred();
    let fail = true;
    u.api.gate = () => (fail ? never.p : null);
    const out = await u.rt.recordVerdict('ded_x', 'guilty', 'accuse', { source: 'ink' });
    assert.deepEqual(out, { recorded: false, pending: true });
    assert.deepEqual(u.g['ded_pv:ded_x'], { value: 'guilty', kind: 'accuse' });
    // the hung request finally fails; the next sync files it once
    fail = false;
    u.api.gate = () => { throw new Error('dropped'); };
    never.resolve();
    await settle();
    u.api.gate = null;
    window.dispatch('break-escape:sync-ok');
    await settle(20);
    assert.equal(u.stub.calls.filter((c) => c.route === 'verdict').length, 1);
    assert.equal(u.g['ded_pv:ded_x'], undefined);
    u.rt.uninstall();
});

test('game_loaded: saved ded_pf, ded_pr, ded_pv and ded_pc go in that order, each from its stored value', async () => {
    const t = setup({
        globals: {
            'ded_pc': true,
            'ded_pv:ded_y': { value: 'clear', kind: 'trust' },
            'ded_pr:trigger:t:1:2': { via: 'trigger', id: 't:1', n: 2 },
            'ded_pf:x_debt': { via: 'npc', id: 'n1' }
        },
        stub: { routeGrants: { 'trigger:t:1:2': ['y_badge'] } }
    });
    window.eventDispatcher.emit('game_loaded', {});
    await settle(30);
    assert.deepEqual(t.log.map((l) => l.route), ['fact', 'fact', 'verdict', 'close']);
    assert.deepEqual(t.log[0].body, { fact: 'x_debt', via: 'npc', id: 'n1' });
    assert.deepEqual(t.log[1].body, { via: 'trigger', id: 't:1', n: 2 });
    for (const k of ['ded_pc', 'ded_pv:ded_y', 'ded_pr:trigger:t:1:2', 'ded_pf:x_debt']) assert.equal(t.g[k], undefined, k);
    assert.equal(t.g.se_intel_y_badge, true);
    assert.equal(t.g.se_intel_x_debt, true);
    t.rt.uninstall();
});

test('repeats: a replayed verdict runs its unmarked effects once; "already given" clears ded_pv and shows the stored mark', async () => {
    const t = setup({
        globals: { 'ded_pv:ded_x': { value: 'guilty', kind: 'accuse' }, 'ded_pv:ded_y': { value: 'guilty', kind: 'accuse' } },
        stub: { case: { verdicts: { ded_x: { value: 'guilty', kind: 'accuse' }, ded_y: { value: 'clear', kind: 'trust' } } } }
    });
    t.stub.script('verdict', { effects: [{ token: 'v:ded_x', actions: [{ type: 'set_global', name: 'b', value: 1 }] }] });
    await t.rt.flushPending();
    assert.equal(t.ran.length, 1);
    assert.equal(t.g['ded_ran:v:ded_x'], true);
    assert.equal(t.g['ded_mark:ded_x'].mark, 'guilty');
    assert.equal(t.g['ded_pv:ded_y'], undefined);
    assert.equal(t.g['ded_mark:ded_y'].mark, 'clear', 'the mark from the answer case');
    await t.rt.runEffects([{ token: 'v:ded_x', actions: [{ type: 'set_global', name: 'b', value: 1 }] }]);
    assert.equal(t.ran.length, 1, 'a marked token is skipped');
    t.rt.uninstall();
});

test('effects: a deduction_tamper effect runs only after syncConfirmed(); a failed sync holds it, the next sync runs it once', async () => {
    const t = setup();
    window.stateSync.confirmed = false;
    const e = [{ token: 'e:1:v', actions: [{ type: 'deduction_tamper', facts: ['x_debt'] }] }];
    await t.rt.runEffects(e);
    assert.equal(t.g['ded_ran:e:1:v'], true, 'the mark is written first');
    assert.equal(t.ran.length, 0);
    window.stateSync.confirmed = true;
    window.dispatch('break-escape:sync-ok');
    await settle();
    assert.equal(t.ran.length, 1);
    await t.rt.runEffects(e); // a bootstrap replay after the mark landed
    assert.equal(t.ran.length, 1, 'at most once');
    t.rt.uninstall();
});

test('reload: deductionEffects run once on game_loaded; a second load with the token marked runs nothing', async () => {
    const effects = [{ token: 'c:ded_x', actions: [{ type: 'reveal_hostiles', npcs: ['h1'] }] }];
    const t = setup({ bootstrap: { deductionEffects: effects } });
    window.eventDispatcher.emit('game_loaded', {});
    await settle();
    assert.equal(t.ran.filter((r) => r.actions[0].type === 'reveal_hostiles').length, 1);
    const saved = { ...t.g };
    t.rt.uninstall();
    const u = setup({ bootstrap: { deductionEffects: effects }, globals: saved });
    window.eventDispatcher.emit('game_loaded', {});
    await settle();
    assert.equal(u.ran.length, 0);
    u.rt.uninstall();
});

// ---- cells and route claims ----------------------------------------------------------------------------------
test('cells: grantFact on a withheld cell claims it; granted merges the entry then grants; ded_pf before the request', async () => {
    const t = setup();
    const seen = [];
    window.eventDispatcher.on('intel_collected', (d) => seen.push(d.id));
    let pf;
    t.api.gate = () => { pf = clone(t.g['ded_pf:x_debt']); };
    const out = t.rt.grantFact('x_debt', { source: 'ink', npcId: 'n1' });
    assert.deepEqual(out, { granted: false, pending: true, id: 'x_debt' });
    await settle();
    assert.deepEqual(pf, { via: 'npc', id: 'n1' });
    assert.deepEqual(t.log[0].body, { fact: 'x_debt', via: 'npc', id: 'n1' });
    assert.equal(t.g['ded_pf:x_debt'], undefined);
    assert.equal(t.g.se_intel_x_debt, true);
    assert.ok(window.gameScenario.social.intelFacts.x_debt);
    assert.deepEqual(seen, ['x_debt']);
    t.rt.uninstall();
});

test('cells: one claim per row; a refused claim grants nothing; a non-cell fact takes the old path', async () => {
    const rows = [
        [{ source: 'ink', npcId: 'n1' }, { via: 'npc', id: 'n1' }],
        [{ source: 'object_interact', objectId: 'o1' }, { via: 'object', id: 'o1' }],
        [{ source: 'timer:tm1' }, { via: 'timer', id: 'tm1' }],
        [{ source: 'trigger:t1' }, { via: 'trigger', id: 't1' }],
        [{ source: 'osint' }, { via: 'osint' }],
        [{ source: 'mail' }, { via: 'mail' }]
    ];
    for (const [opts, claim] of rows) {
        const t = setup();
        intel.grantFact('y_debt', opts); // social-intel's own branch, as applyActions calls it
        await settle();
        assert.deepEqual(t.log[0].body, { fact: 'y_debt', ...claim });
        t.rt.uninstall();
    }
    const r = setup({ stub: { cells: {} } });
    r.rt.grantFact('y_debt', { source: 'osint' });
    await settle();
    assert.equal(r.g.se_intel_y_debt, undefined);
    assert.equal(r.g['ded_pf:y_debt'], undefined, 'cleared by a refusal');
    // a held, non-cell fact: no request
    const n = r.rt.grantFact('x_badge', { source: 'ink', npcId: 'n1' });
    assert.equal(n.granted, true);
    assert.equal(r.log.length, 1);
    // no claim row: logged, no request, not granted
    assert.equal(r.rt.grantFact('y_badge', { source: 'event_mapping' }).granted, false);
    assert.equal(r.log.length, 1);
    r.rt.uninstall();
});

test('route claims: ded_pr from the value; two entries, two grants; refusal clears; a 5xx keeps; no row posts nothing', async () => {
    const t = setup({ stub: { routeGrants: { 'trigger:t1:2': ['x_debt', 'y_debt'] } } });
    let pr;
    t.api.gate = () => { pr = clone(t.g['ded_pr:trigger:t1:2']); };
    const out = await t.rt.claimRoute({ source: 'trigger:t1' }, 2);
    assert.deepEqual(pr, { via: 'trigger', id: 't1', n: 2 });
    assert.deepEqual(t.log[0].body, { via: 'trigger', id: 't1', n: 2 });
    assert.deepEqual(out.facts, ['x_debt', 'y_debt']);
    assert.equal(t.ran.filter((r) => r.actions[0].type === 'grant_fact').length, 2);
    assert.equal(t.g['ded_pr:trigger:t1:2'], undefined);
    t.api.gate = null;
    const refused = await t.rt.claimRoute({ source: 'object_interact', objectId: 'o9' }, 1);
    assert.equal(refused.granted, false);
    assert.equal(t.g['ded_pr:object:o9:1'], undefined);
    t.stub.fail('fact', 503);
    await t.rt.claimRoute({ source: 'timer:tm1' }, 3);
    assert.deepEqual(t.g['ded_pr:timer:tm1:3'], { via: 'timer', id: 'tm1', n: 3 });
    const before = t.log.length;
    await t.rt.claimRoute({ source: 'event_mapping' }, 1);
    await t.rt.claimRoute({ source: 'object_interact' }, 1);
    assert.equal(t.log.length, before);
    // a close queued behind the kept claim sends it again first
    await t.rt.close({ source: 'ink' });
    assert.deepEqual(t.log.slice(before).map((l) => l.route), ['fact', 'close']);
    t.rt.uninstall();
});

// ---- marks, submitFinal, getState, reconcileKOs ------------------------------------------------------------------
test('setMark persists one key per write and syncs; undecided deletes; refused after close', () => {
    const t = setup();
    const n = t.writes.length;
    assert.deepEqual(t.rt.setMark('ded_x', 'guilty', { profile: 'insider' }), { ok: true });
    assert.deepEqual(t.g['ded_mark:ded_x'], { mark: 'guilty', profile: 'insider', because: [] });
    assert.equal(t.writes.length - n, 1);
    assert.ok(JSON.stringify({ 'ded_mark:ded_x': t.g['ded_mark:ded_x'] }).length < 100, 'a mark delta is tens of bytes');
    assert.ok(window.stateSync.syncs >= 1);
    t.rt.setMark('ded_x', 'undecided', {});
    assert.equal('ded_mark:ded_x' in t.g, false);
    t.rt.uninstall();
    const c = setup({ bootstrap: { deductionCase: { closed: true } } });
    assert.deepEqual(c.rt.setMark('ded_x', 'guilty', {}), { ok: false });
    c.rt.uninstall();
});

test('submitFinal: refusals send nothing; otherwise reconcileKOs, one close with every mark as final and the KO list, one showView', async () => {
    const final = { verdicts: { allowed: ['final', 'ko'], when: 'final', reveal: 'end', finalCall: { requireGlobal: 'may_call', requiresAll: true } } };
    const views = [];
    const board = { mode: 'deduction', showView: (v) => views.push(v) };
    const t = setup({ deduction: final, board, hostile: { isNPCKO: (id) => id === 'ded_y' } });
    assert.equal((await t.rt.submitFinal()).reason, 'requireGlobal');
    t.g.may_call = true;
    assert.equal((await t.rt.submitFinal()).reason, 'requiresAll');
    assert.equal(t.log.length, 0);
    t.rt.setMark('ded_x', 'guilty', { profile: 'insider' });
    const out = await t.rt.submitFinal();
    assert.equal(out.ok, true);
    assert.deepEqual(t.log.map((l) => l.route), ['verdict', 'close']);
    assert.deepEqual(t.log[0].body, { suspect: 'ded_y', value: 'guilty', kind: 'ko', source: 'ko' });
    assert.deepEqual(t.log[1].body, { ko: ['ded_y'], verdicts: [{ suspect: 'ded_x', value: 'guilty' }] });
    assert.deepEqual(views, ['debrief']);
    // the reveal merged: cells join intelFacts, the rest joins social.deduction.reveal
    assert.ok(window.gameScenario.social.deduction.reveal);
    t.rt.uninstall();
    const none = setup();
    assert.equal((await none.rt.submitFinal()).reason, 'kind');
    none.rt.uninstall();
});

test('reconcileKOs: one ko verdict per KO-d suspect with none; a second call posts nothing; getState calls it first', async () => {
    const t = setup({ hostile: { isNPCKO: (id) => id === 'ded_x' || id === 'h1' } });
    const st = t.rt.getState();
    assert.equal(st.truth, null);
    await settle();
    assert.deepEqual(t.log.map((l) => l.body.suspect), ['ded_x']);
    assert.equal(t.log[0].body.kind, 'ko');
    t.rt.reconcileKOs();
    await settle();
    assert.equal(t.log.length, 1);
    assert.equal(t.dispatcher.calls.filter((c) => c[1] === 'npc_ko').length, 0);
    t.rt.uninstall();
});

test('close: the reveal merges and the debrief view is asked for; retry due shows the panel with nothing outcome-based', async () => {
    const views = [];
    const board = { mode: 'deduction', showView: (v) => views.push(v) };
    const reveal = { suspects: { ded_x: { outcome: 'right_guilty' } }, notes: [], favours: {}, closingLine: 'Done.', facts: { y_debt: FIX.cells.y_debt } };
    const t = setup({ board, stub: { reveal } });
    await t.rt.close({ source: 'ink' });
    assert.deepEqual(views, ['debrief']);
    assert.ok(window.gameScenario.social.intelFacts.y_debt, 'the cell joins intelFacts');
    assert.equal(window.gameScenario.social.deduction.reveal.closingLine, 'Done.');
    assert.notEqual(t.rt.getState().truth, null, 'truth only after the reveal');
    t.rt.uninstall();
    const views2 = [];
    const r = setup({ board: { mode: 'deduction', showView: (v) => views2.push(v) }, stub: { retryDue: true, reveal } });
    await r.rt.close({ source: 'ink' });
    assert.deepEqual(views2, ['retry']);
    assert.equal(window.gameScenario.social.deduction.reveal, undefined);
    assert.equal(window.gameScenario.social.intelFacts.y_debt, undefined);
    r.rt.uninstall();
    // no deduction board open: the view waits for openDebrief (U1b)
    const o = setup({ stub: { reveal } });
    await o.rt.close({ source: 'ink' });
    assert.equal(o.rt.pendingView, 'debrief');
    o.rt.uninstall();
});

test('markSeen writes ded_seen:<fact> once per held clue fact; getState reads them back', () => {
    const t = setup({ globals: { se_intel_x_badge: true } });
    assert.deepEqual(t.rt.markSeen(), ['x_badge']);
    assert.deepEqual(t.rt.markSeen(), []);
    assert.deepEqual(t.rt.getState().state.seen, ['x_badge']);
    t.rt.uninstall();
});

test('T10: no runtime path calls truth, grade, gradeVerdict, settlingFacts or deciders before a reveal is merged', async () => {
    globalThis.__dedSpy = [];
    const t = setup({ globals: { se_intel_x_badge: true }, hostile: { isNPCKO: () => false } });
    t.rt.getState();
    t.rt.setMark('ded_x', 'guilty', { profile: 'insider' });
    await t.rt.recordVerdict('ded_x', 'guilty', 'accuse');
    t.rt.grantFact('x_debt', { source: 'osint' });
    await settle();
    t.rt.markSeen();
    t.rt.getState();
    assert.deepEqual(globalThis.__dedSpy, []);
    t.rt.uninstall();
});

test('delta size: a verdict writes one small key at a time', async () => {
    const t = setup();
    const n = t.writes.length;
    await t.rt.recordVerdict('ded_x', 'guilty', 'accuse');
    const mine = t.writes.slice(n).filter(([k]) => k.startsWith('ded_'));
    assert.ok(mine.length >= 2);
    for (const [k, v] of mine) assert.ok(JSON.stringify({ [k]: v }).length < 100, `${k} is tens of bytes`);
    t.rt.uninstall();
});

test('every runtime string comes from deductionStrings(deduction.strings)', async () => {
    const t = setup({ deduction: { strings: { verdictRecorded: 'Filed: <name> (<kind word>).' } } });
    await t.rt.recordVerdict('ded_x', 'guilty', 'report');
    assert.ok(t.toasts.some((x) => x[0] === 'Filed: Ada Okafor (reported).'));
    assert.equal(t.toasts[0][2], S.toastTitle);
    t.rt.uninstall();
});
