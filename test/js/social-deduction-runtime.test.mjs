// The deduction runtime, core half (deduction plan 5.5, 11.3; P10-U1a): the install gate (T2, T3, T9),
// the route client, the one ordered queue, verdicts, cell and route claims, close, the offline queue
// and persistence, against P10-S1's route stub; Finish, the retry and openDebrief (P10-U1b) at the end.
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
const condUrl = dataUrl(read('utils/global-condition.js')
    .split("'./parse-literal.js'").join(`'${dataUrl(read('utils/parse-literal.js'))}'`));
const evalUrl = dataUrl(read('systems/social-deduction.js'));
const stringsUrl = dataUrl(read('systems/deduction-strings.js'));
const idleUrl = dataUrl(read('systems/player-idle.js'));
const intelUrl = dataUrl(read('systems/social-intel.js').split("'./global-writer.js'").join(`'${writerUrl}'`));
const realEval = await import(evalUrl);
// A spy on the evaluator (T10): the truth-reading functions record each call
const BANNED = ['truth', 'grade', 'gradeVerdict', 'settlingFacts', 'deciders'];
const spySrc = [`import * as R from '${evalUrl}';`]
    .concat(Object.keys(realEval).map((k) => (typeof realEval[k] === 'function' && BANNED.includes(k)
        ? `export function ${k}(...a) { (globalThis.__dedSpy ||= []).push('${k}'); return R.${k}(...a); }`
        : `export const ${k} = R.${k};`))).join('\n');
const runtimeSrc = read('systems/deduction-runtime.js')
    .split("'./body-search.js'").join(`'${dataUrl(read('systems/body-search.js'))}'`)
    .split("'./social-deduction.js'").join(`'${dataUrl(spySrc)}'`)
    .split("'./deduction-strings.js'").join(`'${stringsUrl}'`)
    .split("'./player-idle.js'").join(`'${idleUrl}'`)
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
    for (const m of ['on', 'off', 'once', 'emit']) {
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

function setup({ deduction = {}, globals = {}, stub = {}, bootstrap = {}, board = null, doc = true, hostile = null, limit = 5000, fixture = FIX, opts = {}, win = {} } = {}) {
    const scenario = clone({ social: fixture.social, ...(fixture.music ? { music: fixture.music } : {}), ...bootstrap });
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
        ...win,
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
    const routeStub = createRouteStub({ suspects: fixture.social.deduction.suspects, cells: fixture.cells, ...stub });
    const log = [];
    const api = apiFrom(routeStub, log);
    const rt = RT.installDeductionRuntime({ scenario, dispatcher, api, verdictLimitMs: limit, ...opts });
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
    // U1's game_loaded and mission_concluded, then P10-U2's: npc_ko, npc_attacked:<s> per suspect (2),
    // game_loaded, room_entered, item_picked_up:*, intel_collected, minigame_ended, then EP1's
    // npc_hostile_state_changed (the deferred walk-out), then PQ S7a's global_variable_changed:pq_finale
    // (closes the rite on the stamp; tracked, so uninstall removes it), then the three that turn an accused member who
    // was away when it was due: room_entered, npc_arrived:*, global_variable_changed:*,
    // then clue confirm's intel_met_again
    assert.equal(ons - offs, 16, 'one live set of listeners');
    assert.equal(window.winEvents['break-escape:sync-ok'].length, 1);
    assert.equal(window.winEvents.online.length, 1);
    // BF-E2: the strings are published for apply-actions' re-click line, and go with the runtime
    assert.equal(window.deductionStrings.clueAlreadyHeld, 'Noted: already in your case file.');
    rt2.uninstall();
    const live = new Map();
    for (const [op, ev] of a.dispatcher.calls) if (op === 'on' || op === 'off') live.set(ev, (live.get(ev) || 0) + (op === 'on' ? 1 : -1));
    assert.deepEqual([...live].filter(([, n]) => n !== 0), [], 'uninstall takes off every listener, by name');
    assert.equal(doc.children.length, 0);
    assert.equal(window.deductionRuntime, undefined);
    assert.equal(window.deductionStrings, undefined);
});

test('install: routeHeldIds starts empty on every install (a new game or a load) and goes with the runtime', () => {
    const a = setup();
    assert.ok(window.routeHeldIds instanceof Set && window.routeHeldIds.size === 0);
    window.routeHeldIds.add('old_game_object');
    const rt2 = RT.installDeductionRuntime({ scenario: a.scenario, dispatcher: a.dispatcher, api: a.api });
    assert.equal(window.routeHeldIds.size, 0, 'a second install starts from none');
    rt2.uninstall();
    assert.equal(window.routeHeldIds, undefined);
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
    assert.deepEqual({ value: pvAtRequest.value, kind: pvAtRequest.kind, source: pvAtRequest.source }, { value: 'guilty', kind: 'accuse', source: 'ink' });
    assert.equal(typeof pvAtRequest.earlyOpen, 'boolean', 'the early flag is saved for a replay');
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

test('H-n3: an answer that carries only a doom view still goes to applyServerWrites', async () => {
    const t = setup({ stub: { writes: { verdict: { doom: { level: 30, crossed: [], recent: [], rev: 1 } } } } });
    await t.rt.recordVerdict('ded_x', 'guilty', 'accuse');
    assert.equal(t.serverWrites.length, 1);
    assert.equal(t.serverWrites[0].answer.doom.level, 30);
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
    assert.deepEqual({ value: t.g['ded_pv:ded_x'].value, kind: t.g['ded_pv:ded_x'].kind }, { value: 'guilty', kind: 'report' });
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
    assert.deepEqual({ value: u.g['ded_pv:ded_x'].value, kind: u.g['ded_pv:ded_x'].kind }, { value: 'guilty', kind: 'accuse' });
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
    assert.equal(t.g['ded_ran:e:1:v'], undefined, 'the mark waits for the sync, so a reload re-runs the effect');
    assert.equal(t.ran.length, 0);
    window.stateSync.confirmed = true;
    window.dispatch('break-escape:sync-ok');
    await settle();
    assert.equal(t.ran.length, 1);
    assert.equal(t.g['ded_ran:e:1:v'], true);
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

test('R2-1: a claim given a grant_facts batch holds it open until the answer lands, then flushes', async () => {
    const t = setup();
    let seenOpen = null;
    t.api.gate = () => { seenOpen = batch.open; };
    const batch = { open: 0, flushes: [], flush() { this.flushes.push(this.open); } };
    intel.grantFact('y_debt', { source: 'ink', npcId: 'n1', batch });
    assert.equal(batch.open, 1, 'held open at once');
    await settle();
    assert.equal(seenOpen, 1, 'still open when the request goes out');
    assert.equal(batch.open, 0);
    assert.deepEqual(batch.flushes, [0], 'one flush, with no claim left open');
    assert.deepEqual(t.ran[0].opts.batch === undefined, false, 'the answer is granted with the batch in its options');
    t.rt.uninstall();
});

// PM-5: a claim that settles without a grant (refused, or the request errors) still closes its hold on the
// batch: the batch flushes, nothing was added, so N does not count it.
test('PM-5: a refused claim in a batch flushes with nothing added', async () => {
    const t = setup({ stub: { cells: {} } });
    const batch = { open: 0, count: 0, flushes: [], flush() { this.flushes.push(this.open); } };
    t.rt.grantFact('y_debt', { source: 'osint', batch });
    assert.equal(batch.open, 1, 'held open while the claim is out');
    await settle();
    assert.equal(batch.open, 0);
    assert.deepEqual(batch.flushes, [0], 'flushed once, no claim left open');
    assert.equal(t.ran.length, 0, 'nothing granted, so nothing added to the batch');
    assert.equal(t.g.se_intel_y_debt, undefined);
    t.rt.uninstall();
});

test('PM-5: an errored claim in a batch flushes with nothing added', async () => {
    const t = setup();
    const batch = { open: 0, count: 0, flushes: [], flush() { this.flushes.push(this.open); } };
    t.stub.fail('fact', 503);
    t.rt.grantFact('y_debt', { source: 'osint', batch });
    await settle();
    assert.equal(batch.open, 0);
    assert.deepEqual(batch.flushes, [0]);
    assert.equal(t.ran.length, 0);
    assert.equal(t.g.se_intel_y_debt, undefined);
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

test('routeHeld: false until the route claim settles and its cells are held; per source and number', async () => {
    const t = setup({ stub: { routeGrants: { 'object:o1:0': ['x_debt', 'y_debt'] } } });
    const opts = { source: 'object_interact', objectId: 'o1' };
    assert.equal(t.rt.routeHeld(opts, 0), false, 'nothing claimed yet');
    await t.rt.claimRoute(opts, 0);
    t.g.se_intel_x_debt = true; t.g.se_intel_y_debt = true;
    assert.equal(t.rt.routeHeld(opts, 0), true);
    delete t.g.se_intel_y_debt;
    assert.equal(t.rt.routeHeld(opts, 0), false, 'one of the two cells is no longer held');
    t.g.se_intel_y_debt = true;
    assert.equal(t.rt.routeHeld(opts, 1), false, 'another route number');
    assert.equal(t.rt.routeHeld({ source: 'object_interact', objectId: 'o2' }, 0), false, 'another object');
    assert.equal(t.rt.routeHeld({ source: 'osint' }, 0), false);
    t.rt.uninstall();
});

test('routeHeld: a refused claim, a claim that granted no cells, and a failed repeat never say held', async () => {
    const opts = { source: 'object_interact', objectId: 'o1' };
    // refused: the route has no grant, so the server answers granted:false
    const a = setup({ stub: { routeGrants: {} } });
    const refused = await a.rt.claimRoute(opts, 0);
    assert.equal(refused.granted, false);
    assert.equal(a.rt.routeHeld(opts, 0), false, 'a refused claim records nothing');
    a.rt.uninstall();
    // granted:true with no cells (a fact id the cell table does not carry): nothing to hold
    const b = setup({ stub: { routeGrants: { 'object:o1:0': ['no_such_cell'] } } });
    const empty = await b.rt.claimRoute(opts, 0);
    assert.deepEqual(empty.facts, []);
    assert.equal(b.rt.routeHeld(opts, 0), false, 'zero cells is not held');
    b.rt.uninstall();
    // a failed repeat leaves an earlier success standing
    const c = setup({ stub: { routeGrants: { 'object:o1:0': ['x_debt'] } } });
    await c.rt.claimRoute(opts, 0);
    assert.equal(c.rt.routeHeld(opts, 0), true);
    c.stub.fail('fact', 503);
    const again = await c.rt.claimRoute(opts, 0);
    assert.equal(again.granted, false);
    assert.equal(c.rt.routeHeld(opts, 0), true, 'the 503 repeat did not wipe the record');
    c.rt.uninstall();
});

test('a claim answer that lists routeHeld ids raises break-escape:route-info once (MCI J3), and one that lists none does not', async () => {
    const t = setup({ stub: { routeGrants: { 'object:o1:0': ['x_debt'] } } });
    const seen = [];
    globalThis.window.dispatchEvent = (ev) => seen.push(ev);
    const oldCE = globalThis.CustomEvent;
    globalThis.CustomEvent = class { constructor(type, init) { this.type = type; this.detail = init?.detail; } };
    try {
        const orig = t.api.post;
        let held = ['lodge_laptop', 5];
        t.api.post = async (e, b) => { const a = await orig(e, b); if (e.endsWith('/fact')) a.routeHeld = held; return a; };
        await t.rt.claimRoute({ source: 'object_interact', objectId: 'o1' }, 0);
        const evs = seen.filter((e) => e.type === 'break-escape:route-info');
        assert.equal(evs.length, 1);
        assert.deepEqual(evs[0].detail.ids, ['lodge_laptop']);
        assert.ok(window.routeHeldIds.has('lodge_laptop'));
        held = [];
        await t.rt.claimRoute({ source: 'object_interact', objectId: 'o1' }, 0);
        assert.equal(seen.filter((e) => e.type === 'break-escape:route-info').length, 1, 'an empty list raises nothing');
    } finally {
        globalThis.CustomEvent = oldCE;
        t.rt.uninstall();
    }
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
    assert.deepEqual(t.log[1].body, { ko: ['ded_y'], verdicts: [{ suspect: 'ded_x', value: 'guilty', profile: 'insider' }] });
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
    assert.equal(t.dispatcher.calls.filter((c) => c[0] === 'emit' && String(c[1]).startsWith('npc_ko')).length, 0);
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
    // no deduction board open: the view waits for openDebrief's idle launch (U1b)
    const launches = [];
    const o = setup({ stub: { reveal }, opts: { pollMs: 5, idleMs: 10, loadRegistry: async () => ({ startRegisteredMinigame: (...a) => launches.push(a) }) } });
    await o.rt.close({ source: 'ink' });
    assert.equal(launches.length, 0, 'never at once');
    await new Promise((r) => setTimeout(r, 60));
    assert.deepEqual(launches.map((a) => a[2]), [{ view: 'debrief' }]);
    o.rt.uninstall();
});

test('markSeen writes ded_seen:<fact> once per held clue fact; getState reads them back', () => {
    const t = setup({ globals: { se_intel_x_badge: true } });
    assert.deepEqual(t.rt.markSeen(), ['x_badge']);
    assert.deepEqual(t.rt.markSeen(), []);
    assert.deepEqual(t.rt.getState().state.seen, ['x_badge']);
    t.rt.uninstall();
});

test('unseenCount: held clues without ded_seen; a pure read that writes nothing', () => {
    const t = setup();
    assert.equal(t.rt.unseenCount(), 0, 'nothing held');
    t.rt.uninstall();
    const u = setup({ globals: { se_intel_x_badge: true, se_intel_y_badge: true } });
    window.gameScenario.social.intelFacts.y_badge = { text: 'Second clue.', label: 'Badge log 2', deduction: { suspect: 'ded_y', clue: 'badge' } };
    window.gameScenario.social.intelFacts.y_debt = { text: 'Third clue.', label: 'Debt letter', deduction: { suspect: 'ded_y', clue: 'debt' } };
    const before = u.writes.length;
    const snap = JSON.stringify(window.gameState?.globalVariables ?? null);
    assert.equal(u.rt.unseenCount(), 2);
    assert.equal(u.rt.unseenCount(), 2);
    assert.equal(u.writes.length, before, 'no writes');
    assert.equal(JSON.stringify(window.gameState?.globalVariables ?? null), snap);
    u.rt.markSeen();
    assert.equal(u.rt.unseenCount(), 0);
    window.gameState.globalVariables.se_intel_y_debt = true;
    assert.equal(u.rt.unseenCount(), 1, 'a third grant after markSeen counts alone');
    u.rt.uninstall();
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

// ---- P10-U1b: Finish, the retry, openDebrief, the concluded branch, the inventory guard ----------------
const FX = Object.fromEntries(['A', 'B', 'D'].map((n) => [n, JSON.parse(readFileSync(join(here, `fixtures/social_deduction/runtime-${n}.json`), 'utf8'))]));
const guardMod = await import(dataUrl(read('systems/forced-minigame-guard.js')));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const FAST = { pollMs: 5, idleMs: 20, finishRetryMs: 40, creditsWaitMs: 80 };
const closedCase = (extra = {}) => ({ closed: true, disclosed: true, retry: 'none', finished: false, ...extra });
const revealOf = (fx) => ({ suspects: {}, notes: [], favours: {}, closingLine: 'Done.', facts: fx.cells });

/** A closed, disclosed, unfinished case of a fixture, as a reload gives it. */
function finishSetup(name, { stub = {}, win = {}, opts = {}, bootstrap = {}, kase = {}, deduction = {}, globals = {} } = {}) {
    const fx = FX[name];
    const c = closedCase(kase);
    const launches = [];
    const t = setup({
        fixture: fx,
        deduction,
        globals,
        bootstrap: { deductionCase: c, deductionReveal: revealOf(fx), ...bootstrap },
        stub: { case: c, reveal: revealOf(fx), effects: { close: [{ type: 'set_global', key: `${name.toLowerCase()}_closed_effect`, value: true }] }, ...stub },
        win: { player: { disableMovement: false }, ...win },
        opts: { ...FAST, loadRegistry: async () => ({ startRegisteredMinigame: (...a) => { launches.push(a); return true; } }), ...opts }
    });
    t.launches = launches;
    return t;
}

test('Finish (D): movement and the guard held from the call; one syncConfirmed, one finish, skippedTasks, the effects; credits hold movement until the visualiser is up', async () => {
    let visOpen = false;
    const skipped = [];
    const order = [];
    const t = finishSetup('D', { win: { BondVisualiser: { isOpen: () => visOpen, isMissionOver: () => false }, objectivesManager: { skipTask: (id) => { skipped.push(id); order.push('skip'); } } } });
    t.stub.script('finish', { serverGlobals: { d_ending: true }, skippedTasks: ['d_case_solved'] });
    window.stateSync.syncConfirmed = async () => { order.push('sync'); return true; };
    const origApply = window.applyActions;
    window.applyActions = async (a, o) => { order.push(`effect:${a[0].key}`); return origApply(a, o); };
    const p = t.rt.finishDebrief();
    assert.equal(window.player.disableMovement, true);
    assert.equal(t.rt.blockingInventory, true);
    assert.equal(guardMod.inventoryBlockedByForcedMinigame({ framework: { currentMinigame: null } }), true, 'the real guard blocks with no minigame');
    assert.deepEqual(await t.rt.finishDebrief(), { ok: false, reason: 'running' }, 'a second call returns at once');
    const out = await p;
    assert.deepEqual(out, { ok: true, settled: true });
    const fin = t.log.filter((l) => l.route === 'finish');
    assert.equal(fin.length, 1);
    assert.deepEqual(fin[0].body, { endingConfirmed: false });
    assert.deepEqual(order, ['sync', 'skip', 'effect:d_closed_effect']);
    assert.deepEqual(skipped, ['d_case_solved']);
    assert.equal(t.g.d_ending, true, 'server writes applied');
    assert.equal(t.rt.blockingInventory, false);
    assert.equal(guardMod.inventoryBlockedByForcedMinigame({ framework: { currentMinigame: null } }), false);
    assert.equal(window.player.disableMovement, true, 'held for the credits');
    visOpen = true;
    await wait(40);
    assert.equal(window.player.disableMovement, false, 'given back once the credits are up');
    assert.equal(t.rt.case.finished, true);
    t.rt.uninstall();
});

test('Finish: a credits global and no visualiser gives movement back after the wait; a success-screen ending gives it back at once, to the value found', async () => {
    const t = finishSetup('D', { win: { BondVisualiser: { isOpen: () => false } } });
    t.stub.script('finish', { serverGlobals: { d_ending: true } });
    await t.rt.finishDebrief();
    assert.equal(window.player.disableMovement, true);
    await wait(150);
    assert.equal(window.player.disableMovement, false);
    t.rt.uninstall();
    const b = finishSetup('B', { win: { player: { disableMovement: 'found' } } });
    b.stub.script('finish', { serverCompletedTasks: ['b_case_closed'], serverMissionConcluded: true });
    await b.rt.finishDebrief();
    assert.equal(window.player.disableMovement, 'found', 'restored at once, only the value found');
    b.rt.uninstall();
});

test('Finish step 0 (B): Keep going sends nothing, gives movement and the guard back and toasts; End now carries endingConfirmed', async () => {
    let answer = false;
    const asked = [];
    const t = finishSetup('B', { bootstrap: { deductionFinishEnds: true }, win: { endingCheck: { needsAnswer: () => true, confirm: async (o) => { asked.push(o); return answer; } } } });
    const out = await t.rt.finishDebrief();
    assert.equal(out.reason, 'keep going');
    assert.deepEqual(asked, [{ reason: 'deduction' }]);
    assert.equal(t.log.filter((l) => l.route === 'finish').length, 0);
    assert.equal(window.player.disableMovement, false);
    assert.equal(t.rt.blockingInventory, false);
    assert.ok(t.toasts.some((x) => x[0] === S.toastFinishStays));
    answer = true;
    await t.rt.finishDebrief();
    assert.deepEqual(t.log.filter((l) => l.route === 'finish').map((l) => l.body), [{ endingConfirmed: true }]);
    t.rt.uninstall();
    // finishEnds false (from the close answer): no question
    const n = finishSetup('B', { bootstrap: { deductionFinishEnds: false }, win: { endingCheck: { needsAnswer: () => true, confirm: async () => { throw new Error('asked'); } } } });
    assert.equal((await n.rt.finishDebrief()).ok, true);
    n.rt.uninstall();
});

test('Finish: settled false and a failed request toast "could not be closed yet", leave the case unfinished and give everything back', async () => {
    const t = finishSetup('B');
    const realHandle = t.stub.handle;
    let unsettle = true;
    t.stub.handle = (route, body) => {
        const r = realHandle(route, body);
        if (route === 'finish' && unsettle) { r.body.settled = false; r.body.case.finished = false; }
        return r;
    };
    assert.equal((await t.rt.finishDebrief()).reason, 'unsettled');
    assert.ok(t.toasts.some((x) => x[0] === S.toastFinishStopped && x[1] === 'warning'));
    assert.equal(t.rt.case.finished, false);
    unsettle = false;
    t.stub.fail('finish', 503);
    t.toasts.length = 0;
    assert.equal((await t.rt.finishDebrief()).reason, 'request');
    assert.ok(t.toasts.some((x) => x[0] === S.toastFinishStopped));
    assert.equal(window.player.disableMovement, false);
    assert.equal(t.rt.blockingInventory, false);
    assert.equal((await t.rt.finishDebrief()).ok, true, 'reopening offers Finish again');
    t.rt.uninstall();
});

// Live run 1 (L7 Part 1 step 3): one Finish got a server 500; the view had already closed the overlay, nothing
// reopened the debrief, and the toast said "open the case file to try again" with no way to
test('Finish: a failed request or an unsettled answer brings the debrief back so Finish can be pressed again', async () => {
    const t = finishSetup('B');
    t.stub.fail('finish', 500);
    assert.equal((await t.rt.finishDebrief()).reason, 'request');
    await new Promise((r) => setTimeout(r, 120));
    assert.equal(t.launches.length, 1, 'the debrief is launched again after a failed Finish');
    assert.equal(t.launches[0][2].view, 'debrief');
    t.rt.uninstall();
});

test('Finish: two failed Finishes in a row give two reopens, one per failure, never two boards at once', async () => {
    const t = finishSetup('B');
    t.stub.fail('finish', 500);
    t.stub.fail('finish', 500);
    assert.equal((await t.rt.finishDebrief()).reason, 'request');
    await new Promise((r) => setTimeout(r, 120));
    assert.equal(t.launches.length, 1, 'first failure: one reopen');
    assert.equal((await t.rt.finishDebrief()).reason, 'request');
    await new Promise((r) => setTimeout(r, 120));
    assert.equal(t.launches.length, 2, 'second failure: one more reopen, not two');
    assert.ok(t.launches.every((l) => l[2].view === 'debrief'));
    await new Promise((r) => setTimeout(r, 200));
    assert.equal(t.launches.length, 2, 'nothing reopens by itself afterwards');
    t.rt.uninstall();
});

test('Finish refuses without a request unless the case view is closed, disclosed and not finished', async () => {
    const t = setup({ fixture: FX.B });
    assert.equal((await t.rt.finishDebrief()).reason, 'state');
    assert.equal(t.log.length, 0);
    t.rt.uninstall();
});

test('retry (D with retry due): Try again unlocks the final marks and shows the board once; See the debrief merges the reveal and shows the debrief', async () => {
    const views = [];
    const board = { mode: 'deduction', showView: (v) => views.push(v) };
    const fx = FX.D;
    const t = setup({ fixture: fx, board, globals: { d_last_stop: true }, stub: { retryDue: true, reveal: revealOf(fx) }, opts: FAST });
    for (const s of fx.social.deduction.suspects) t.rt.setMark(s, 'clear', { because: [] });
    await t.rt.submitFinal();
    assert.deepEqual(views, ['retry']);
    assert.ok(fx.social.deduction.suspects.every((s) => t.rt.isLocked(s)));
    assert.deepEqual(await t.rt.retryCall(), { ok: true });
    assert.deepEqual(t.log.filter((l) => l.route === 'retry').map((l) => l.body), [{ choice: 'retry' }]);
    assert.deepEqual(views, ['retry', 'board']);
    assert.ok(fx.social.deduction.suspects.every((s) => !t.rt.isLocked(s)), 'final marks unlocked');
    t.rt.uninstall();
    const v2 = [];
    const d = setup({ fixture: fx, board: { mode: 'deduction', showView: (v) => v2.push(v) }, bootstrap: { deductionCase: { closed: true, retry: 'due' } }, stub: { case: { closed: true, retry: 'due' }, reveal: revealOf(fx) }, opts: FAST });
    assert.deepEqual(await d.rt.declineRetry(), { ok: true });
    assert.deepEqual(v2, ['debrief']);
    assert.equal(d.rt.case.disclosed, true);
    assert.ok(window.gameScenario.social.intelFacts[Object.keys(fx.cells)[0]], 'the reveal merged');
    d.stub.fail('retry', 503);
    assert.equal((await d.rt.declineRetry()).ok, false);
    assert.ok(d.toasts.some((x) => x[0] === S.reachFailed));
    d.rt.uninstall();
});

test('openDebrief: showView on the open board; else one launch through the registry after the idle second; never twice; the flag clears when the board closes', async () => {
    const views = [];
    const t = finishSetup('A', { win: { MinigameFramework: { currentMinigame: { mode: 'deduction', showView: (v) => views.push(v) } } } });
    assert.equal(t.rt.openDebrief(), true);
    assert.deepEqual(views, ['debrief']);
    assert.equal(t.launches.length, 0);
    t.rt.uninstall();
    const fw = { currentMinigame: { mode: 'person-chat' } };
    const shown = [];
    const o = finishSetup('A', { win: { MinigameFramework: fw }, opts: { loadRegistry: async () => ({ startRegisteredMinigame: (...a) => { shown.push(a); fw.currentMinigame = { mode: 'deduction', showView() {} }; } }) } });
    o.rt.openDebrief();
    assert.equal(o.rt.openDebrief(), false, 'a second launch is stopped');
    await wait(60);
    assert.equal(shown.length, 0, 'no launch over an open chat');
    fw.currentMinigame = null;
    await wait(80);
    assert.deepEqual(shown, [['case-file', { minigameData: { mode: 'deduction' } }, { view: 'debrief' }]]);
    o.rt.openDebrief();
    await wait(60);
    assert.equal(shown.length, 1, 'the open board takes showView, no launch');
    fw.currentMinigame = null; // the board closes
    await wait(30);
    o.rt.openDebrief();
    await wait(80);
    assert.equal(shown.length, 2, 'launched again once the board closed');
    o.rt.uninstall();
});

test('openDebrief idle wait: a minigame seen at a poll restarts the second; the ending-check overlay and a pending delayed mapping count as busy', async () => {
    const fw = { currentMinigame: null };
    const inner = new Map([['k', 1]]);
    let overlay = true;
    const t = finishSetup('B', { win: { MinigameFramework: fw, npcManager: { _delayedMappings: new Map([['npc', inner]]) } }, opts: { pollMs: 10, idleMs: 40 } });
    document.getElementById = (id) => (id === 'ending-check-overlay' && overlay ? {} : null);
    t.rt.openDebrief();
    await wait(80);
    assert.equal(t.launches.length, 0, 'overlay showing');
    overlay = false;
    await wait(80);
    assert.equal(t.launches.length, 0, 'a delayed mapping pending');
    inner.clear();
    await wait(25);
    fw.currentMinigame = { mode: 'phone-chat' };
    await wait(25);
    fw.currentMinigame = null;
    await wait(25);
    assert.equal(t.launches.length, 0, 'the busy poll restarted the second');
    await wait(80);
    assert.equal(t.launches.length, 1);
    t.rt.uninstall();
});

test('game_loaded with a closed, unfinished case opens the debrief (retry panel when due) once the game is idle', async () => {
    const t = finishSetup('B', { kase: { disclosed: false, retry: 'due' } });
    t.dispatcher.emit('game_loaded', {});
    await wait(80);
    assert.deepEqual(t.launches.map((a) => a[2]), [{ view: 'retry' }]);
    t.rt.uninstall();
});

// m08: the case closes (earlyCollapse) during the confrontation chat and the close's showView asks for the debrief.
// The board must not launch by itself until the fate is decided (`fate_decided`, set by the lock-in or the knockout),
// so "Not yet" and "Back" leave the player free, and the commit (any route) still brings the debrief.
const HOLD = { holdDebriefUntil: ['fate_decided'] };
const decide = (t) => {
    t.g.fate_decided = true;
    t.dispatcher.emit('global_variable_changed:fate_decided', { name: 'fate_decided', value: true, oldValue: false });
};

test('holdDebriefUntil, the real close path: closeJob -> showView(debrief) behind an open chat parks the view; nothing pops after the chat; the commit launches it once', async () => {
    const reveal = { suspects: {}, notes: [], favours: {}, closingLine: 'Done.', facts: FIX.cells };
    const fw = { currentMinigame: { mode: 'person-chat' } };
    const launches = [];
    const o = setup({ deduction: HOLD, stub: { reveal }, win: { MinigameFramework: fw }, opts: { ...FAST, loadRegistry: async () => ({ startRegisteredMinigame: (...a) => launches.push(a) }) } });
    await o.rt.close({ source: 'ink' }); // the confrontation names the mole: the case closes inside the chat
    assert.equal(o.rt.case.closed, true);
    assert.equal(o.rt.debriefWaitingOnHold(), true, 'the close path parked the debrief');
    o.g.fate_decided = false; // "Not yet" (or "Back"): the fate stays open
    fw.currentMinigame = null; // the chat closes
    await wait(150);
    assert.equal(launches.length, 0, 'no board while the fate is open');
    assert.equal(o.rt.openDebrief(), false, 'a fresh request while held launches nothing');
    await wait(60);
    assert.equal(launches.length, 0);
    decide(o); // the lock-in (or the knockout mapping)
    await wait(80);
    assert.deepEqual(launches.map((a) => a[2]), [{ view: 'debrief' }], 'one launch once the fate is decided');
    assert.equal(o.rt.debriefWaitingOnHold(), false);
    await wait(60);
    assert.equal(launches.length, 1, 'the poll does not launch it again');
    o.rt.uninstall();
});

test('holdDebriefUntil: a launch already waiting on idle parks when the hold comes back on', async () => {
    const fw = { currentMinigame: { mode: 'person-chat' } };
    const t = finishSetup('B', { win: { MinigameFramework: fw }, deduction: HOLD, globals: { fate_decided: true } });
    assert.equal(t.rt.openDebrief(), true, 'queued behind the open chat');
    await wait(20);
    t.g.fate_decided = false;
    fw.currentMinigame = null;
    await wait(120);
    assert.equal(t.launches.length, 0);
    assert.equal(t.rt.debriefWaitingOnHold(), true);
    decide(t);
    await wait(80);
    assert.deepEqual(t.launches.map((a) => a[2]), [{ view: 'debrief' }]);
    t.rt.uninstall();
});

test('holdDebriefUntil: the hold before the request keeps it waiting; the poll releases it when the change event is missed', async () => {
    const t = finishSetup('B', { deduction: { holdDebriefUntil: 'fate_decided' } });
    assert.equal(t.rt.debriefHeld(), true, 'an unset global holds');
    assert.equal(t.rt.openDebrief(), false);
    await wait(80);
    assert.equal(t.launches.length, 0);
    t.g.fate_decided = true; // no event: the case poll picks it up
    await wait(100);
    assert.equal(t.launches.length, 1);
    t.rt.uninstall();
});

test('holdDebriefUntil with two names: held until every one is true', async () => {
    const t = finishSetup('B', { deduction: { holdDebriefUntil: ['fate_decided', 'other_done'] }, globals: { fate_decided: true } });
    t.rt.openDebrief();
    await wait(80);
    assert.equal(t.launches.length, 0);
    t.g.other_done = true;
    t.dispatcher.emit('global_variable_changed:other_done', { name: 'other_done', value: true });
    await wait(80);
    assert.equal(t.launches.length, 1);
    t.rt.uninstall();
});

test('holdDebriefUntil: a reload while held (game_loaded on a closed, unfinished case) opens nothing until the fate is decided', async () => {
    const t = finishSetup('B', { deduction: HOLD, globals: { fate_decided: false } });
    t.dispatcher.emit('game_loaded', {});
    await wait(120);
    assert.equal(t.launches.length, 0, 'no board on the reload');
    decide(t);
    await wait(80);
    assert.deepEqual(t.launches.map((a) => a[2]), [{ view: 'debrief' }]);
    t.rt.uninstall();
});

test('holdDebriefUntil: the hold landing during the registry import stops the launch; the commit launches it', async () => {
    let gate;
    const ready = new Promise((r) => { gate = r; });
    const launches = [];
    const t = finishSetup('B', { deduction: HOLD, globals: { fate_decided: true }, opts: { loadRegistry: async () => { await ready; return { startRegisteredMinigame: (...a) => launches.push(a) }; } } });
    t.rt.openDebrief();
    await wait(60); // idle passed: the launch now waits on the import
    t.g.fate_decided = false;
    gate();
    await wait(30);
    assert.equal(launches.length, 0, 'the import resolved into a hold');
    assert.equal(t.rt.debriefWaitingOnHold(), true);
    decide(t);
    await wait(80);
    assert.deepEqual(launches.map((a) => a[2]), [{ view: 'debrief' }]);
    t.rt.uninstall();
});

test('holdDebriefUntil: a newer request wins over an older one when both end up parked', async () => {
    const fw = { currentMinigame: { mode: 'person-chat' } };
    const t = finishSetup('B', { win: { MinigameFramework: fw }, deduction: HOLD, globals: { fate_decided: true } });
    t.rt.openDebrief({ view: 'retry' }); // waits behind the chat
    await wait(20);
    t.g.fate_decided = false;
    t.rt.openDebrief({ view: 'debrief' }); // newer, parked at once
    fw.currentMinigame = null;
    await wait(100); // the older launch's wait resolves 'held'
    decide(t);
    await wait(80);
    assert.deepEqual(t.launches.map((a) => a[2]), [{ view: 'debrief' }], 'the newer view, once');
    t.rt.uninstall();
});

test('holdDebriefUntil: a request made after the hold lifted supersedes a parked one the poll has not released yet', async () => {
    const t = finishSetup('B', { deduction: HOLD });
    t.rt.openDebrief({ view: 'retry' }); // parked
    t.g.fate_decided = true; // no event yet
    t.rt.openDebrief({ view: 'debrief' }); // not held now: launches, and clears the parked one
    assert.equal(t.rt.debriefWaitingOnHold(), false);
    await wait(120);
    assert.deepEqual(t.launches.map((a) => a[2]), [{ view: 'debrief' }]);
    t.rt.uninstall();
});

test('holdDebriefUntil: a mission concluding while held still runs Finish; a later release launches nothing', async () => {
    let over = false;
    const t = finishSetup('D', { deduction: HOLD, win: { BondVisualiser: { isOpen: () => false, isMissionOver: () => over } } });
    t.rt.openDebrief();
    await wait(40);
    assert.equal(t.rt.debriefWaitingOnHold(), true);
    over = true;
    t.dispatcher.emit('mission_concluded', {});
    await wait(60);
    assert.equal(t.log.filter((l) => l.route === 'finish').length, 1, 'Finish ran despite the hold');
    assert.equal(t.rt.case.finished, true);
    decide(t);
    await wait(80);
    assert.equal(t.launches.length, 0, 'a finished case never relaunches');
    t.rt.uninstall();
});

test('holdDebriefUntil: an open board still shows the debrief while held (the player asked for it)', async () => {
    const views = [];
    const t = finishSetup('B', { win: { MinigameFramework: { currentMinigame: { mode: 'deduction', showView: (v) => views.push(v) } } }, deduction: HOLD });
    assert.equal(t.rt.openDebrief(), true);
    assert.deepEqual(views, ['debrief']);
    t.rt.uninstall();
});

test('holdDebriefUntil absent: an unset global of the same name changes nothing (other scenarios launch as before)', async () => {
    const t = finishSetup('B', { globals: { fate_decided: false } });
    assert.equal(t.rt.debriefHeld(), false);
    t.rt.openDebrief();
    await wait(80);
    assert.equal(t.launches.length, 1);
    t.rt.uninstall();
});

// m08 live2: after the lock-in or the KO two delayed mappings stay pending for tens of seconds. Only a debrief that
// was parked by the hold and then released skips them; every other launch keeps the full idle wait.
const pendingDelayed = () => { const inner = new Map([['k', 1]]); return { inner, npcManager: { _delayedMappings: new Map([['npc', inner]]) } }; };

test('released skip, other launches unchanged: a debrief with no hold waits while a delayed mapping is pending', async () => {
    const d = pendingDelayed();
    const t = finishSetup('B', { win: { npcManager: d.npcManager } });
    t.rt.openDebrief();
    await wait(120);
    assert.equal(t.launches.length, 0, 'a pending delayed mapping still counts as busy');
    d.inner.clear();
    await wait(80);
    assert.equal(t.launches.length, 1);
    t.rt.uninstall();
});

test('released skip: a hold already met when the request comes (a reload with the fate decided) is not a release and keeps the full wait', async () => {
    const d = pendingDelayed();
    const t = finishSetup('B', { deduction: HOLD, globals: { fate_decided: true }, win: { npcManager: d.npcManager } });
    t.dispatcher.emit('game_loaded', {});
    await wait(120);
    assert.equal(t.launches.length, 0, 'nothing was parked, so the delayed mapping counts');
    d.inner.clear();
    await wait(80);
    assert.equal(t.launches.length, 1);
    t.rt.uninstall();
});

test('released skip: a debrief released from the hold launches while a delayed mapping is pending, not while a minigame is open', async () => {
    const d = pendingDelayed();
    const fw = { currentMinigame: { mode: 'person-chat' } };
    const t = finishSetup('B', { deduction: HOLD, win: { MinigameFramework: fw, npcManager: d.npcManager } });
    t.rt.openDebrief();
    assert.equal(t.rt.debriefWaitingOnHold(), true, 'parked');
    decide(t); // the lock-in, inside the chat
    await wait(80);
    assert.equal(t.launches.length, 0, 'the chat is still open');
    fw.currentMinigame = null;
    await wait(80);
    assert.deepEqual(t.launches.map((a) => a[2]), [{ view: 'debrief' }], 'launched with the delayed mapping still pending');
    assert.equal(d.inner.size, 1);
    t.rt.uninstall();
});

test('released skip: a release by the case poll (no change event) also skips the pending delayed mapping', async () => {
    const d = pendingDelayed();
    const t = finishSetup('B', { deduction: HOLD, win: { npcManager: d.npcManager } });
    t.rt.openDebrief();
    await wait(40);
    t.g.fate_decided = true; // no event
    await wait(120);
    assert.equal(t.launches.length, 1);
    t.rt.uninstall();
});

test('concluded mission (missionConcludedAt): game_loaded sends one Finish, no launch, no idle wait, no ending question; a later mission_concluded sends none', async () => {
    const asked = [];
    const t = finishSetup('D', { win: { breakEscapeConfig: { missionConcludedAt: '2026-12-01' }, BondVisualiser: { isOpen: () => true, isMissionOver: () => true }, endingCheck: { needsAnswer: () => true, confirm: async () => { asked.push(1); return true; } } } });
    t.dispatcher.emit('game_loaded', {});
    await wait(40);
    assert.equal(t.log.filter((l) => l.route === 'finish').length, 1);
    assert.equal(t.launches.length, 0);
    assert.equal(asked.length, 0);
    assert.equal(window.player.disableMovement, false, 'movement back at once');
    t.dispatcher.emit('mission_concluded', {});
    t.dispatcher.emit('game_loaded', {});
    await wait(40);
    assert.equal(t.log.filter((l) => l.route === 'finish').length, 1);
    t.rt.uninstall();
    // unconcluded: the visualiser open keeps the idle wait and sends nothing
    const u = finishSetup('D', { win: { BondVisualiser: { isOpen: () => true, isMissionOver: () => false } } });
    u.dispatcher.emit('game_loaded', {});
    await wait(60);
    assert.equal(u.log.length, 0);
    assert.equal(u.launches.length, 0);
    u.dispatcher.emit('mission_concluded', {});
    await wait(30);
    assert.equal(u.log.filter((l) => l.route === 'finish').length, 1, 'mission_concluded sends one Finish');
    u.rt.uninstall();
    // a concluded mission with the case open: nothing
    const c = setup({ fixture: FX.D, win: { breakEscapeConfig: { missionConcludedAt: 'x' } }, opts: FAST });
    c.dispatcher.emit('game_loaded', {});
    c.dispatcher.emit('mission_concluded', {});
    await wait(30);
    assert.equal(c.log.length, 0);
    c.rt.uninstall();
});

test('concluded mission: a failing Finish retries every finishRetryMs and on online with no toast; stops once settled or on uninstall', async () => {
    const t = finishSetup('D', { win: { breakEscapeConfig: { missionConcludedAt: 'x' } } });
    t.stub.fail('finish', 503);
    t.stub.fail('finish', 502);
    t.dispatcher.emit('game_loaded', {});
    await wait(20);
    assert.equal(t.log.filter((l) => l.route === 'finish').length, 1);
    window.dispatch('online');
    await wait(10);
    assert.equal(t.log.filter((l) => l.route === 'finish').length, 2, 'online retries at once');
    await wait(60);
    assert.equal(t.log.filter((l) => l.route === 'finish').length, 3, 'then the timer');
    assert.equal(t.rt.case.finished, true);
    await wait(80);
    assert.equal(t.log.filter((l) => l.route === 'finish').length, 3, 'nothing after settled');
    assert.ok(!t.toasts.some((x) => x[0] === S.toastFinishStopped), 'no toast');
    t.rt.uninstall();
    const u = finishSetup('D', { win: { breakEscapeConfig: { missionConcludedAt: 'x' } } });
    u.stub.fail('finish', 503);
    u.dispatcher.emit('game_loaded', {});
    await wait(15);
    u.rt.uninstall();
    await wait(80);
    assert.equal(u.log.filter((l) => l.route === 'finish').length, 1, 'no request after uninstall');
});

test('credits conclusion (isMissionOver only), Finish failing: the poll stops at the first sight; retries follow finishRetryMs, not the poll', async () => {
    const t = finishSetup('D', { opts: { pollMs: 5, finishRetryMs: 40 }, win: { BondVisualiser: { isOpen: () => false, isMissionOver: () => true } } });
    for (let i = 0; i < 20; i++) t.stub.fail('finish', 503);
    t.dispatcher.emit('game_loaded', {});
    await wait(200);
    const n = t.log.filter((l) => l.route === 'finish').length;
    assert.ok(n >= 2 && n <= Math.ceil(200 / 40) + 1, `finish requests stay within the retry cadence (got ${n})`);
    t.rt.uninstall();
});

test('concluded mission: a 4xx refusal of Finish is not retried; a 503 is', async () => {
    const t = finishSetup('D', { opts: { finishRetryMs: 20 }, win: { breakEscapeConfig: { missionConcludedAt: 'x' } } });
    for (let i = 0; i < 10; i++) t.stub.fail('finish', 422);
    t.dispatcher.emit('game_loaded', {});
    await wait(120);
    assert.equal(t.log.filter((l) => l.route === 'finish').length, 1, 'one request, no retry after a 422');
    t.rt.uninstall();
});

test('credits conclusion (isMissionOver only): the poll sends one Finish, step 0 skipped, no launch; a due retry is declined with no view first', async () => {
    let over = false;
    const views = [];
    const t = finishSetup('A', { opts: { idleMs: 400 }, win: { BondVisualiser: { isOpen: () => over, isMissionOver: () => over }, endingCheck: { needsAnswer: () => true, confirm: async () => { throw new Error('asked'); } } } });
    t.rt.openDebrief();
    await wait(10);
    over = true;
    await wait(40);
    assert.equal(t.log.filter((l) => l.route === 'finish').length, 1);
    assert.equal(t.launches.length, 0);
    t.rt.uninstall();
    // after a Keep going, with nothing waiting: the interval poll
    let over2 = false;
    const k = finishSetup('A', { bootstrap: { deductionFinishEnds: true }, win: { BondVisualiser: { isOpen: () => over2, isMissionOver: () => over2 }, endingCheck: { needsAnswer: () => true, confirm: async () => false } } });
    await k.rt.finishDebrief();
    over2 = true;
    await wait(40);
    assert.equal(k.log.filter((l) => l.route === 'finish').length, 1);
    k.rt.uninstall();
    // retry due
    let over3 = false;
    const r = finishSetup('D', { kase: { disclosed: false, retry: 'due' }, stub: { case: { closed: true, retry: 'due' } }, win: { MinigameFramework: { currentMinigame: null }, BondVisualiser: { isOpen: () => over3, isMissionOver: () => over3 } } });
    window.MinigameFramework.currentMinigame = null;
    over3 = true;
    await wait(40);
    assert.deepEqual(r.log.map((l) => [l.route, l.body.choice]), [['retry', 'decline'], ['finish', undefined]]);
    assert.equal(r.launches.length, 0);
    assert.deepEqual(views, []);
    r.rt.uninstall();
});

test('a 403 on a verdict keeps ded_pv (state-sync treats 403 as a refusal to retry later, not a drop)', async () => {
    const t = setup();
    t.stub.fail('verdict', 403);
    const out = await t.rt.recordVerdict('ded_x', 'guilty', 'accuse');
    assert.equal(out.pending, true);
    assert.equal(t.g['ded_pv:ded_x'].value, 'guilty');
    assert.equal(t.g['ded_pv:ded_x'].kind, 'accuse');
    t.rt.uninstall();
});

// ---- wave 2 client R2 (R2-1 to R2-3) ---------------------------------------------------------------
const TAMPER = (token) => ({ token, actions: [{ type: 'deduction_tamper', facts: ['x_debt'] }] });

test('R2-1: two overlapping runs of one tamper token (game_loaded waiting on syncConfirmed, then a server repeat) run the effect once', async () => {
    const e = TAMPER('v:ded_x');
    const t = setup({ bootstrap: { deductionEffects: [e] } });
    window.stateSync.syncConfirmed = async () => { await wait(20); return true; };
    t.dispatcher.emit('game_loaded', {});
    await wait(5);
    await t.rt.runEffects([clone(e)]); // the repeat answer's effects, same token, while the first still waits
    await wait(60);
    assert.equal(t.ran.length, 1, 'one fade');
    assert.equal(t.g['ded_ran:v:ded_x'], true);
    t.rt.uninstall();
});

test('R2-2: overlapping runWaitingTamper calls do not throw, and the game_loaded chain still flushes and launches the debrief', async () => {
    const rejections = [];
    const onRej = (r) => rejections.push(r);
    process.on('unhandledRejection', onRej);
    const t = finishSetup('D');
    window.stateSync.confirmed = false;
    await t.rt.runEffects([TAMPER('e:1:v')]);
    assert.equal(t.ran.length, 0);
    window.stateSync.syncConfirmed = async () => { await wait(15); return true; };
    window.dispatch('break-escape:sync-ok'); // a first waiting-tamper run starts
    t.dispatcher.emit('game_loaded', {}); // the chain's run overlaps it
    await wait(120);
    process.off('unhandledRejection', onRej);
    assert.deepEqual(rejections, []);
    assert.equal(t.ran.length, 1, 'the effect ran once');
    assert.equal(t.launches.length, 1, 'the chain reached the debrief launch');
    t.rt.uninstall();
});

test('R2-3: a concluded mission\'s failed decline step with a 4xx is not retried; a 503 is', async () => {
    const mk = () => finishSetup('D', { kase: { disclosed: false, retry: 'due' }, stub: { case: { closed: true, retry: 'due' } }, opts: { finishRetryMs: 20 }, win: { breakEscapeConfig: { missionConcludedAt: 'x' } } });
    const t = mk();
    for (let i = 0; i < 10; i++) t.stub.fail('retry', 422);
    t.dispatcher.emit('game_loaded', {});
    await wait(150);
    assert.equal(t.log.filter((l) => l.route === 'retry').length, 1, 'one decline, no forever-retry');
    assert.equal(t.log.filter((l) => l.route === 'finish').length, 0);
    t.rt.uninstall();
    const u = mk();
    for (let i = 0; i < 10; i++) u.stub.fail('retry', 503);
    u.dispatcher.emit('game_loaded', {});
    await wait(150);
    assert.ok(u.log.filter((l) => l.route === 'retry').length >= 2, 'a 503 retries on the finish cadence');
    u.rt.uninstall();
});

// ---- wave 2 client R3 (R3-1, R3-2, R3-4) -----------------------------------------------------------
test('R3-1: a sync-ok that arrives while a waiting run is inside a failing confirm triggers one more pass', async () => {
    const t = finishSetup('D');
    window.stateSync.confirmed = false;
    await t.rt.runEffects([TAMPER('e:1:v')]);
    assert.equal(t.ran.length, 0);
    let calls = 0;
    window.stateSync.syncConfirmed = async () => { calls++; if (calls === 1) { await wait(20); return false; } return true; };
    window.dispatch('break-escape:sync-ok'); // the first run starts and waits
    await wait(5);
    window.dispatch('break-escape:sync-ok'); // arrives while it waits: must not be dropped
    await wait(80);
    assert.equal(calls, 2, 'one more confirm');
    assert.equal(t.ran.length, 1, 'the fade ran');
    t.rt.uninstall();
});

test('R3-2: a failed decline whose answer carries a disclosed case still goes on to Finish', async () => {
    const t = finishSetup('D', { kase: { disclosed: false, retry: 'due' }, stub: { case: { closed: true, retry: 'due' } }, opts: { finishRetryMs: 20 }, win: { breakEscapeConfig: { missionConcludedAt: 'x' } } });
    t.api.gate = (route) => {
        if (route !== 'retry') return null;
        const err = new Error('no retry due'); err.status = 422;
        err.body = { error: 'no retry due', case: { closed: true, disclosed: true, retry: 'used' } };
        throw err;
    };
    t.dispatcher.emit('game_loaded', {});
    await wait(150);
    assert.equal(t.log.filter((l) => l.route === 'retry').length, 1, 'one decline');
    assert.equal(t.log.filter((l) => l.route === 'finish').length, 1, 'Finish sent');
    t.rt.uninstall();
});

test('R3-4: a tamper effect does nothing when the runtime is uninstalled during its confirm', async () => {
    const t = setup();
    window.stateSync.syncConfirmed = async () => { await wait(20); return true; };
    const p = t.rt.runEffects([TAMPER('v:ded_x')]);
    await wait(5);
    t.rt.uninstall();
    await p;
    await wait(30);
    assert.equal(t.ran.length, 0, 'no fade');
    assert.equal(t.g['ded_ran:v:ded_x'], undefined, 'no mark');
});

// ---- EQ19 R1 minor 3: the real mergeReveal, run through a boot with a reveal -----------------------------
test('EQ19: a booted deductionReveal puts every cell\'s entry in intelFacts (a missed one too) and leaves its intel global unset; the rest goes to deduction.reveal', () => {
    const fx = FX.B;
    const cells = Object.keys(fx.cells);
    const missed = cells[0];
    const t = setup({
        fixture: fx,
        bootstrap: { deductionCase: closedCase(), deductionReveal: { ...revealOf(fx), closingLine: 'Merged.' } }
    });
    const live = window.gameScenario.social;
    for (const c of cells) assert.deepEqual(live.intelFacts[c], fx.cells[c], `${c} entry merged`);
    assert.equal(window.gameState.globalVariables[`se_intel_${missed}`], undefined, 'merging an entry does not hold the cell');
    assert.equal(live.deduction.reveal.closingLine, 'Merged.');
    assert.equal(live.deduction.reveal.facts, undefined, 'facts are split out of deduction.reveal');
    t.rt.uninstall();
});

// ---- icon board B3: the call memory, the local tide diff, markTipSeen, the toast icon ---------------------
const doomBarStub = (recent = []) => ({ recent, getView() { return { recent: this.recent.map(clone) }; } });
const ent = (source, amount, level, extra = {}) => ({ source, amount, level, ...extra });
const NOW = { verdicts: { allowed: ['accuse', 'trust'], when: 'anytime', reveal: 'now' } };

test('icon B3: tideEntriesSince agrees with doom-bar newEntries over generated pairs', async () => {
    const real = await import(dataUrl(read('systems/doom-bar.js')
        .replace(/^import .*$/gm, '')
        .replace(/\bexport default\b[^;]*;?/g, '')));
    assert.equal(typeof real.newEntries, 'function');
    let seed = 7;
    const rnd = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
    const mk = () => ent(['a', 'b'][rnd(2)], [3, -3, 9][rnd(3)], rnd(3));
    let n = 0;
    for (let i = 0; i < 400; i++) {
        const pool = Array.from({ length: 1 + rnd(5) }, mk);
        const prev = pool.slice(0, rnd(4));
        const next = rnd(2) ? pool.slice(rnd(3), rnd(3) + 3) : prev.concat(Array.from({ length: rnd(3) }, mk)).slice(-3);
        assert.deepEqual(RT.tideEntriesSince(prev, next), real.newEntries(prev, next));
        n++;
    }
    for (const [p, q] of [[null, undefined], [[], []], [[ent('s', 1, 0)], []], [[], [ent('s', 1, 0)]]]) {
        assert.deepEqual(RT.tideEntriesSince(p, q), real.newEntries(p, q));
    }
    assert.equal(n, 400);
});

test('icon B3: a call keeps its answer, the call-time held set and the new tide entries (quiet ones kept: toast false only skips the toast), in memory only', async () => {
    const t = setup({ deduction: NOW });
    window.doomBar = doomBarStub([ent('old', 3, 1)]);
    t.g.se_intel_x_badge = true;
    t.api.gate = async () => { window.doomBar.recent.push(ent('wrong_call', 27, 2), ent('hush', 1, 2, { quiet: true })); };
    t.stub.script('verdict', { outcome: 'wrong_guilty', truth: { status: 'clear', profile: null } });
    assert.equal(t.rt.lastVerdict('ded_x'), null);
    const globalsBefore = Object.keys(t.g).sort().join();
    await t.rt.recordVerdict('ded_x', 'guilty', 'accuse');
    t.g.se_intel_x_debt = true; // held after the call: not in the call-time set
    const lv = t.rt.lastVerdict('ded_x');
    assert.equal(lv.outcome, 'wrong_guilty');
    assert.deepEqual(lv.truth, { status: 'clear', profile: null });
    assert.deepEqual(lv.heldAtCall, ['x_badge']);
    assert.deepEqual(lv.doomEntries, [ent('wrong_call', 27, 2), ent('hush', 1, 2, { quiet: true })]);
    assert.equal(t.rt.lastVerdict('ded_y'), null, 'per suspect');
    assert.equal(Object.keys(window).some((k) => /lastVerdict/i.test(k)), false, 'no global');
    assert.equal(JSON.stringify(t.g).includes('wrong_call'), false, 'not saved in the globals');
    assert.equal(Object.keys(t.g).filter((k) => !globalsBefore.split(',').includes(k)).some((k) => /last|doom/i.test(k)), false);
    // a copy: editing it changes nothing
    lv.heldAtCall.push('zzz');
    assert.deepEqual(t.rt.lastVerdict('ded_x').heldAtCall, ['x_badge']);
    delete window.doomBar;
    t.rt.uninstall();
});

test('icon B3: two calls queued at once each diff from a snapshot taken in their own job', async () => {
    const t = setup({ deduction: NOW });
    window.doomBar = doomBarStub([]);
    const gates = [];
    t.api.gate = async () => {
        gates.push(clone(window.doomBar.recent));
        const k = gates.length;
        window.doomBar.recent.push(ent(`call${k}`, 10 * k, k));
        if (k === 1) t.g.se_intel_x_badge = true;
    };
    t.stub.script('verdict', { outcome: 'wrong_guilty', truth: { status: 'clear', profile: null } });
    t.stub.script('verdict', { outcome: 'right_clear', truth: { status: 'clear', profile: null } });
    const a = t.rt.recordVerdict('ded_x', 'guilty', 'accuse');
    const b = t.rt.recordVerdict('ded_y', 'guilty', 'accuse');
    await Promise.all([a, b]);
    assert.deepEqual(gates, [[], [ent('call1', 10, 1)]], 'the second snapshot already holds the first call');
    assert.deepEqual(t.rt.lastVerdict('ded_x').doomEntries, [ent('call1', 10, 1)]);
    assert.deepEqual(t.rt.lastVerdict('ded_y').doomEntries, [ent('call2', 20, 2)], 'not polluted by the first');
    assert.deepEqual(t.rt.lastVerdict('ded_x').heldAtCall, []);
    assert.deepEqual(t.rt.lastVerdict('ded_y').heldAtCall, ['x_badge'], 'held set read inside the job');
    delete window.doomBar;
    t.rt.uninstall();
});

test('icon B3: an ink call with no board mark still keeps its call; no doom bar means no entries', async () => {
    const t = setup({ deduction: { ...NOW, verdictBeat: 'ink' } });
    assert.equal(t.g['ded_mark:ded_x'], undefined, 'no board mark');
    t.stub.script('verdict', { outcome: 'right_guilty', truth: { status: 'guilty', profile: 'insider' } });
    const out = await t.rt.recordVerdict('ded_x', 'guilty', 'accuse', { source: 'ink' });
    assert.equal(out.recorded, true);
    assert.equal(t.g['ded_mark:ded_x'].profile, null, 'an in-world call keeps no profile');
    const lv = t.rt.lastVerdict('ded_x');
    assert.equal(lv.outcome, 'right_guilty');
    assert.equal(lv.truth.profile, 'insider');
    assert.deepEqual(lv.doomEntries, []);
    // a refused or unanswered call keeps nothing
    assert.equal(t.rt.lastVerdict('ded_y'), null);
    t.rt.uninstall();
});

test('icon B3: markTipSeen writes ded_tip:count once, through writeState, and getState().seen never lists it', () => {
    const t = setup();
    const tipWrites = () => t.writes.filter(([k]) => k === 'ded_tip:count');
    assert.equal(t.rt.markTipSeen('count'), true);
    assert.equal(t.g['ded_tip:count'], true);
    assert.equal(window.stateSync.syncs > 0, true, 'synced through writeState');
    assert.equal(t.rt.markTipSeen('count'), false, 'idempotent');
    assert.equal(tipWrites().length, 1);
    assert.equal(t.rt.markTipSeen('other'), false);
    assert.equal(t.g['ded_tip:other'], undefined);
    t.g.se_intel_x_badge = true;
    t.rt.markSeen();
    const seen = t.rt.getState().state.seen;
    assert.deepEqual(seen, ['x_badge']);
    assert.equal(seen.includes('count'), false);
    t.rt.uninstall();
});

test('Deduced stamp: emptyCaseView carries deduced: {}; an answer\'s case replaces it', async () => {
    assert.deepEqual(RT.emptyCaseView().deduced, {});
    const t = setup({ stub: { case: { deduced: { ded_x: 'insider' } } } });
    assert.deepEqual(t.rt.case.deduced || {}, {}, 'nothing before an answer');
    t.rt.uninstall();
});

test('Deduced stamp: the pick (the mark\'s profile) goes with a guilty verdict and with each close entry; never for a clear call or a knockout', async () => {
    const t = setup();
    t.rt.setMark('ded_x', 'guilty', { profile: 'insider' });
    await t.rt.recordVerdict('ded_x', 'guilty', 'accuse');
    assert.deepEqual(t.log[0].body, { suspect: 'ded_x', value: 'guilty', kind: 'accuse', source: 'scenario', profile: 'insider' });
    t.rt.uninstall();
    const none = setup();
    none.rt.setMark('ded_x', 'guilty', {});
    await none.rt.recordVerdict('ded_x', 'guilty', 'accuse');
    assert.equal('profile' in none.log[0].body, false, 'no pick, no key');
    await none.rt.recordVerdict('ded_y', 'clear', 'trust');
    assert.equal('profile' in none.log[1].body, false, 'a clear call sends none');
    none.rt.uninstall();
    const ko = setup({ hostile: { isNPCKO: (id) => id === 'ded_y' } });
    ko.rt.setMark('ded_y', 'guilty', { profile: 'insider' });
    ko.rt.reconcileKOs();
    await settle();
    assert.equal(ko.log.find((l) => l.body.kind === 'ko').body.profile, undefined, 'a knockout sends none');
    ko.rt.uninstall();
});

test('MCI L: markHearsayStruck writes ded_hs_struck once, through writeState, and never clears it', () => {
    const t = setup();
    const w = () => t.writes.filter(([k]) => k === 'ded_hs_struck');
    assert.equal(t.g.ded_hs_struck, undefined);
    assert.equal(t.rt.markHearsayStruck(), true);
    assert.equal(t.g.ded_hs_struck, true);
    assert.equal(t.rt.markHearsayStruck(), false, 'idempotent');
    assert.equal(w().length, 1);
});

// MCI L run finding 3: the struck flag is written where a cell is learned, with the casebook never rendered
const hsSetup = (globals = {}) => {
    const t = setup({ globals });
    const f = t.scenario.social.intelFacts;
    for (const id of ['x_debt', 'y_badge', 'y_debt']) f[id] = clone(FIX.cells[id]);
    for (const c of ['debt', 'nodebt']) t.scenario.social.deduction.clues[c].count = 1;
    f.x_hs_debt = { text: 'Someone says Okafor has no debts.', label: 'Hearsay', hearsay: { suspect: 'ded_x', clue: 'nodebt', slot: 'motive', source: 'ded_y' } };
    return t;
};
test('MCI L: a held hearsay that a learned cell contradicts writes ded_hs_struck once, with no casebook view', () => {
    const t = hsSetup();
    const w = () => t.writes.filter(([k]) => k === 'ded_hs_struck');
    intel.grantFact('x_hs_debt', { source: 'ink', npcId: 'n1' });
    assert.equal(t.g.ded_hs_struck, undefined, 'only pencilled: not struck');
    intel.grantFact('x_debt', { source: 'ink', npcId: 'n1' });
    assert.equal(t.g.ded_hs_struck, true);
    intel.grantFact('y_debt', { source: 'ink', npcId: 'n1' });
    assert.equal(w().length, 1, 'written once');
    t.rt.uninstall();
});
test('MCI L: a cell without any hearsay held writes no flag; a loaded game that is already struck writes once', () => {
    let t = hsSetup();
    intel.grantFact('x_debt', { source: 'ink', npcId: 'n1' });
    assert.equal(t.g.ded_hs_struck, undefined, 'no hearsay held');
    t.rt.uninstall();
    t = hsSetup({ se_intel_x_hs_debt: true, se_intel_x_debt: true });
    t.dispatcher.emit('game_loaded', {});
    assert.equal(t.g.ded_hs_struck, true, 'a loaded game with a struck entry');
    t.dispatcher.emit('game_loaded', {});
    assert.equal(t.writes.filter(([k]) => k === 'ded_hs_struck').length, 1);
    t.rt.uninstall();
});

// MCI L R2 m1: hearsay that a held cell confirms (inked) is not struck, so nothing is written
const hsConfirmSetup = (globals = {}) => {
    const t = hsSetup(globals);
    t.scenario.social.intelFacts.x_nodebt = { text: 'Okafor has no debts.', label: 'Accounts', deduction: { suspect: 'ded_x', clue: 'nodebt' } };
    t.scenario.social.deduction.skeleton.x_nodebt = { suspect: 'ded_x', slot: 'motive' };
    return t;
};
test('MCI L: hearsay that a held cell confirms writes no ded_hs_struck, after a grant and through game_loaded', () => {
    let t = hsConfirmSetup();
    intel.grantFact('x_hs_debt', { source: 'ink', npcId: 'n1' });
    intel.grantFact('x_nodebt', { source: 'ink', npcId: 'n1' });
    assert.equal(t.g.se_intel_x_nodebt, true);
    assert.equal(t.g.ded_hs_struck, undefined, 'confirmed: not struck');
    assert.equal(t.writes.filter(([k]) => k === 'ded_hs_struck').length, 0);
    t.rt.uninstall();
    t = hsConfirmSetup({ se_intel_x_hs_debt: true, se_intel_x_nodebt: true });
    t.dispatcher.emit('game_loaded', {});
    assert.equal(t.g.ded_hs_struck, undefined, 'loaded game, confirmed: not struck');
    assert.equal(t.writes.filter(([k]) => k === 'ded_hs_struck').length, 0);
    t.rt.uninstall();
});
// MCI L R2 m2: the earned-cell restore and a second install each write exactly once
test('MCI L: a restored earned cell that contradicts held hearsay writes ded_hs_struck once', () => {
    const t = hsSetup({ se_intel_x_hs_debt: true });
    t.rt.uninstall();
    const r = setup({ globals: { se_intel_x_hs_debt: true }, bootstrap: { deductionCase: { earned: ['x_debt'] } } });
    const f = r.scenario.social.intelFacts;
    f.x_debt = clone(FIX.cells.x_debt);
    f.x_hs_debt = clone(t.scenario.social.intelFacts.x_hs_debt);
    for (const c of ['debt', 'nodebt']) r.scenario.social.deduction.clues[c].count = 1;
    r.rt.reconcileEarned();
    assert.equal(r.g.se_intel_x_debt, true, 'the earned cell was restored');
    assert.equal(r.g.ded_hs_struck, true);
    assert.equal(r.writes.filter(([k]) => k === 'ded_hs_struck').length, 1);
    r.rt.uninstall();
});
test('MCI L: installing the runtime twice, then a contradicting grant, writes ded_hs_struck once', () => {
    const a = hsSetup();
    const rt2 = RT.installDeductionRuntime({ scenario: a.scenario, dispatcher: a.dispatcher, api: a.api });
    intel.grantFact('x_hs_debt', { source: 'ink', npcId: 'n1' });
    intel.grantFact('x_debt', { source: 'ink', npcId: 'n1' });
    assert.equal(a.g.ded_hs_struck, true);
    assert.equal(a.writes.filter(([k]) => k === 'ded_hs_struck').length, 1, 'one write, no stale closure');
    rt2.uninstall();
    a.rt.uninstall();
});

test('Deduced stamp: markDeducedSeen writes ded_dseen:<s> once through writeState, lists it in getState, and a retry that clears the verdict clears it', async () => {
    const views = [];
    const board = { mode: 'deduction', showView: (v) => views.push(v) };
    const fx = FX.D;
    const [s0] = fx.social.deduction.suspects;
    const t = setup({ fixture: fx, board, globals: { d_last_stop: true }, stub: { retryDue: true, reveal: revealOf(fx) }, opts: FAST });
    assert.equal(t.rt.markDeducedSeen('nobody'), false, 'only a suspect');
    assert.equal(t.rt.markDeducedSeen(s0), true);
    assert.equal(t.g[`ded_dseen:${s0}`], true);
    assert.equal(t.rt.markDeducedSeen(s0), false, 'idempotent');
    assert.equal(t.writes.filter(([k]) => k === `ded_dseen:${s0}`).length, 1);
    assert.deepEqual(t.rt.getState().state.dseen, [s0]);
    assert.equal(t.rt.getState().state.seen.includes(s0), false, 'not a ded_seen: fact mark');
    for (const s of fx.social.deduction.suspects) t.rt.setMark(s, 'clear', { because: [] });
    await t.rt.submitFinal();
    assert.equal(t.g[`ded_dseen:${s0}`], true, 'a close keeps it');
    await t.rt.retryCall();
    assert.equal(t.g[`ded_dseen:${s0}`], undefined, 'the retry removed the verdict, so the seen mark goes');
    assert.deepEqual(t.rt.getState().state.dseen, []);
    t.rt.uninstall();
});

test('Deduced stamp: a case adopted at bootstrap clears a ded_dseen mark whose verdict is gone, and keeps one whose verdict stands', () => {
    const fx = FX.D;
    const [s0, s1] = fx.social.deduction.suspects;
    const gone = setup({ fixture: fx, globals: { [`ded_dseen:${s0}`]: true }, bootstrap: { deductionCase: { verdicts: {} } } });
    assert.equal(gone.g[`ded_dseen:${s0}`], undefined, 'a retry done elsewhere left no verdict, so the stale mark goes at install');
    assert.deepEqual(gone.rt.getState().state.dseen, []);
    gone.rt.uninstall();
    const kept = setup({ fixture: fx, globals: { [`ded_dseen:${s0}`]: true }, bootstrap: { deductionCase: { verdicts: { [s0]: { value: 'guilty', kind: 'final' } } } } });
    assert.equal(kept.g[`ded_dseen:${s0}`], true, 'a standing verdict keeps its mark');
    assert.equal(s1 !== s0, true);
    kept.rt.uninstall();
});

test('Deduced stamp: a case adopted from a refused answer\'s error body clears a ded_dseen mark whose verdict is gone, and keeps one whose verdict stands', async () => {
    const fx = FX.D;
    const [s0, s1] = fx.social.deduction.suspects;
    const refuse = (kase) => (route) => {
        if (route !== 'retry') return null;
        const err = new Error('no retry due'); err.status = 422;
        err.body = { error: 'no retry due', case: kase };
        throw err;
    };
    const t = setup({ fixture: fx, globals: { [`ded_dseen:${s0}`]: true, [`ded_dseen:${s1}`]: true } });
    t.api.gate = refuse({ verdicts: { [s1]: { value: 'guilty', kind: 'final' } } });
    await t.rt.retryCall();
    assert.equal(t.g[`ded_dseen:${s0}`], undefined, 'the error body\'s case has no verdict for s0, so its mark goes');
    assert.equal(t.g[`ded_dseen:${s1}`], true, 'a standing verdict keeps its mark');
    assert.deepEqual(t.rt.getState().state.dseen, [s1]);
    t.rt.uninstall();
});

test('Deduced stamp: a bootstrap with no deductionCase adopts nothing, so no ded_dseen mark is cleared', () => {
    const fx = FX.D;
    const [s0] = fx.social.deduction.suspects;
    const t = setup({ fixture: fx, globals: { [`ded_dseen:${s0}`]: true } });
    assert.equal(t.g[`ded_dseen:${s0}`], true);
    assert.deepEqual(t.rt.getState().state.dseen, [s0]);
    t.rt.uninstall();
});

test('icon B3: a granted cell toasts "Noted" with the clue icon under the icon view, none under text', () => {
    const icons = { badge: { icon: 'keypad' }, nobadge: { icon: 'keypad/none' } };
    const t = setup({ deduction: { boardView: 'icons' } });
    for (const [id, c] of Object.entries(icons)) Object.assign(window.gameScenario.social.deduction.clues[id], c);
    window.gameScenario.social.intelFacts.y_badge = clone(FIX.cells.y_badge);
    t.rt.grantFact('x_badge');
    t.rt.grantFact('y_badge');
    const noted = t.toasts.filter((x) => x[2] === 'Noted');
    assert.equal(noted.length, 2);
    assert.deepEqual(noted[0][4], { icon: '/break_escape/assets/icons/deduction/keypad.png' });
    assert.deepEqual(noted[1][4], { icon: '/break_escape/assets/icons/deduction/keypad.png' }, 'a /none clue shows its base icon');
    assert.equal(t.rt.clueIcon('nothing'), null, 'an unknown fact');
    t.rt.uninstall();
    const u = setup();
    Object.assign(window.gameScenario.social.deduction.clues.badge, { icon: 'keypad' });
    u.rt.grantFact('x_badge');
    assert.deepEqual(u.toasts.find((x) => x[2] === 'Noted')[4], {}, 'text view: no icon');
    u.rt.uninstall();
});

// ---- B3b: loadSettled(), the deduction_restore tag, CHAT_SCENES ---------------------------------------------
const collectSources = (t) => { const out = []; t.dispatcher.on('intel_collected', (e) => out.push([e.id, e.source])); return out; };
const flushMicro = async (n = 50) => { for (let i = 0; i < n; i++) await Promise.resolve(); };
const raceSettled = (p) => Promise.race([p.then(() => 'settled', () => 'rejected'), new Promise((r) => setTimeout(() => r('pending'), 20))]);

test('B3b loadSettled: created at install, resolves at once after game_loaded on an empty queue', async () => {
    const t = setup();
    assert.equal(typeof t.rt.loadSettled, 'function');
    assert.equal(t.rt.loadSettled(), t.rt.loadSettled(), 'one promise, made at install');
    assert.equal(await raceSettled(t.rt.loadSettled()), 'pending', 'not before game_loaded');
    window.eventDispatcher.emit('game_loaded', {});
    assert.equal(await raceSettled(t.rt.loadSettled()), 'settled');
    t.rt.uninstall();
});

test('B3b loadSettled: waits for a claim onSyncOk sent before game_loaded (the load flush skips it as in flight)', async () => {
    const t = setup({ globals: { 'ded_pf:x_debt': { via: 'npc', id: 'n1' } } });
    const gate = deferred();
    t.api.gate = (route) => (route === 'fact' ? gate.p : null);
    window.dispatch('break-escape:sync-ok'); // before game_loaded
    await settle(5);
    assert.equal(t.log.filter((l) => l.route === 'fact').length, 1);
    window.eventDispatcher.emit('game_loaded', {});
    assert.equal(await raceSettled(t.rt.loadSettled()), 'pending', 'the claim is still on the wire');
    gate.resolve();
    assert.equal(await raceSettled(t.rt.loadSettled()), 'settled');
    assert.equal(t.log.filter((l) => l.route === 'fact').length, 1, 'sent once');
    assert.equal(t.g.se_intel_x_debt, true);
    t.rt.uninstall();
});

test('B3b loadSettled: resolves 10 s after game_loaded when a request never answers', async (ctx) => {
    ctx.mock.timers.enable({ apis: ['setTimeout'] });
    const t = setup({ globals: { 'ded_pf:x_debt': { via: 'npc', id: 'n1' } } });
    t.api.gate = () => new Promise(() => {});
    ctx.mock.timers.tick(60000); // install time does not count toward the cap
    let done = false;
    t.rt.loadSettled().then(() => { done = true; });
    window.eventDispatcher.emit('game_loaded', {});
    await flushMicro();
    ctx.mock.timers.tick(9999);
    await flushMicro();
    assert.equal(done, false, 'not at 9.999 s');
    ctx.mock.timers.tick(1);
    await flushMicro();
    assert.equal(done, true, 'at 10 s from game_loaded');
    t.rt.uninstall();
});

test('B3b loadSettled: a throwing game_loaded chain still resolves it, never rejects', async () => {
    const t = setup();
    t.scenario.deductionEffects = [{ token: 'e:1:v', actions: [{ type: 'deduction_tamper', facts: ['x_debt'] }] }];
    window.stateSync.syncConfirmed = async () => { throw new Error('boom'); };
    const seen = [];
    const onRej = (e) => seen.push(e);
    process.on('unhandledRejection', onRej);
    window.eventDispatcher.emit('game_loaded', {});
    assert.equal(await raceSettled(t.rt.loadSettled()), 'settled');
    await settle(3);
    process.off('unhandledRejection', onRej);
    t.rt.uninstall();
});

test('B3b loadSettled: uninstall resolves it and clears the cap timer', async (ctx) => {
    ctx.mock.timers.enable({ apis: ['setTimeout'] });
    const cleared = [];
    const realClear = globalThis.clearTimeout;
    globalThis.clearTimeout = (h) => { cleared.push(h); return realClear(h); };
    ctx.after(() => { globalThis.clearTimeout = realClear; });
    const t = setup({ globals: { 'ded_pf:x_debt': { via: 'npc', id: 'n1' } } });
    t.api.gate = () => new Promise(() => {});
    let done = false;
    t.rt.loadSettled().then(() => { done = true; });
    window.eventDispatcher.emit('game_loaded', {});
    await flushMicro();
    assert.equal(done, false);
    const before = cleared.length;
    t.rt.uninstall();
    await flushMicro();
    assert.equal(done, true);
    assert.ok(cleared.length > before, 'the cap timer is cleared');
    // before game_loaded too: a fresh install resolves on uninstall
    const u = setup();
    let doneU = false;
    u.rt.loadSettled().then(() => { doneU = true; });
    u.rt.uninstall();
    await flushMicro();
    assert.equal(doneU, true);
});

test('B3b source tags: reconcileEarned and every savedEntries send carry deduction_restore; live claims keep their source', async () => {
    // reconcileEarned (the load grant)
    const r = setup({ bootstrap: { deductionCase: { earned: ['x_debt'] } } });
    r.scenario.social.intelFacts.x_debt = clone(FIX.cells.x_debt);
    const rs = collectSources(r);
    window.eventDispatcher.emit('game_loaded', {});
    await settle(10);
    assert.deepEqual(rs, [['x_debt', 'deduction_restore']]);
    r.rt.uninstall();

    // the load flush, an onSyncOk retry, and a close's inline retry send from savedEntries
    const t = setup({ globals: { 'ded_pf:x_debt': { via: 'npc', id: 'n1' }, 'ded_pr:trigger:t:1:2': { via: 'trigger', id: 't:1', n: 2 } }, stub: { routeGrants: { 'trigger:t:1:2': ['y_badge'] } } });
    const ts = collectSources(t);
    window.eventDispatcher.emit('game_loaded', {});
    await settle(30);
    assert.deepEqual(ts.sort(), [['x_debt', 'deduction_restore'], ['y_badge', 'deduction_restore']]);
    t.rt.uninstall();

    const s = setup({ globals: { 'ded_pf:x_debt': { via: 'npc', id: 'n1' } } });
    const ss = collectSources(s);
    s.stub.fail('fact', 503); // the first send is kept for a retry
    window.dispatch('break-escape:sync-ok');
    await settle(20);
    window.dispatch('break-escape:sync-ok'); // the retry
    await settle(20);
    assert.deepEqual(ss, [['x_debt', 'deduction_restore']]);
    s.rt.uninstall();

    const c = setup({ globals: { 'ded_pf:x_debt': { via: 'npc', id: 'n1' } } });
    const cs = collectSources(c);
    await c.rt.close({});
    await settle(20);
    assert.ok(cs.every(([, src]) => src === 'deduction_restore'), JSON.stringify(cs));
    c.rt.uninstall();

    // live claims keep their route source
    const l = setup({ stub: { routeGrants: { 'object:o1:1': ['y_badge'] } } });
    const ls = collectSources(l);
    await l.rt.claimCell('x_debt', { via: 'object', id: 'o1' }, { source: 'object_interact', objectId: 'o1' });
    await l.rt.claimRoute({ source: 'object_interact', objectId: 'o1' }, 1);
    assert.ok(ls.length >= 1);
    assert.ok(ls.every(([, src]) => src === 'object_interact'), JSON.stringify(ls));
    l.rt.uninstall();
});

test('B3b CHAT_SCENES: exported, frozen, and isChat is built from it', () => {
    assert.deepEqual([...RT.CHAT_SCENES], ['person-chat', 'phone-chat', 'person-chat-minigame']);
    assert.ok(Object.isFrozen(RT.CHAT_SCENES));
    const src = readFileSync(join(js, 'systems/deduction-runtime.js'), 'utf8');
    assert.match(src, /const isChat = \(m\) => !!m && CHAT_SCENES\.includes\(m\._sceneType\);/);
    assert.doesNotMatch(src, /\['person-chat', 'phone-chat', 'person-chat-minigame'\]\.includes/);
});

// ---- ending stand-down (REVIEW_R2 M2): the deduction Finish commits and uncommits the ending ----
/** A recorder with the commit state of window.endingCheck, so the order against the finish request shows. */
function endingRecorder({ needs = false, confirm = async () => true } = {}) {
    const rec = { state: null, calls: [], atFinish: 'unset' };
    rec.endingCheck = {
        needsAnswer: () => needs,
        confirm: async (o) => { rec.calls.push(['confirm', o.reason]); const yes = await confirm(o); if (yes) rec.state = 'confirmed'; return yes; },
        commitIfNoQuestion: (r) => { rec.calls.push(['commitIfNoQuestion', r]); if (needs) return false; rec.state = r; return true; },
        uncommit: (r) => { rec.calls.push(['uncommit', r]); rec.state = null; return true; }
    };
    return rec;
}
function watchFinish(t, rec) {
    const real = t.stub.handle;
    t.stub.handle = (route, body) => { if (route === 'finish') rec.atFinish = rec.state; return real(route, body); };
}

test('ending stand-down: Finish with nothing open commits "deduction" before the finish request and keeps it on success', async () => {
    const rec = endingRecorder();
    const t = finishSetup('B', { bootstrap: { deductionFinishEnds: true }, win: { endingCheck: rec.endingCheck } });
    watchFinish(t, rec);
    assert.equal((await t.rt.finishDebrief()).ok, true);
    assert.equal(rec.atFinish, 'deduction', 'the commit is in place when the finish request goes out');
    assert.equal(rec.state, 'deduction');
    assert.ok(!rec.calls.some((c) => c[0] === 'uncommit'));
    t.rt.uninstall();
});

test('ending stand-down: a refused Finish (request fails) clears the commit', async () => {
    const rec = endingRecorder();
    const t = finishSetup('B', { bootstrap: { deductionFinishEnds: true }, win: { endingCheck: rec.endingCheck } });
    t.stub.fail('finish', 503);
    assert.equal((await t.rt.finishDebrief()).reason, 'request');
    assert.deepEqual(rec.calls.filter((c) => c[0] !== 'needsAnswer'), [['commitIfNoQuestion', 'deduction'], ['uncommit', 'deduction-refused']]);
    assert.equal(rec.state, null);
    t.rt.uninstall();
});

test('ending stand-down: an unsettled Finish clears the commit', async () => {
    const rec = endingRecorder();
    const t = finishSetup('B', { bootstrap: { deductionFinishEnds: true }, win: { endingCheck: rec.endingCheck } });
    const real = t.stub.handle;
    t.stub.handle = (route, body) => { const r = real(route, body); if (route === 'finish') { r.body.settled = false; r.body.case.finished = false; } return r; };
    assert.equal((await t.rt.finishDebrief()).reason, 'unsettled');
    assert.deepEqual(rec.calls.map((c) => c.join(':')), ['commitIfNoQuestion:deduction', 'uncommit:deduction-unsettled']);
    assert.equal(rec.state, null);
    t.rt.uninstall();
});

test('ending stand-down: finishEnds false and a concluded game never commit; Keep going commits nothing', async () => {
    const f = endingRecorder();
    const a = finishSetup('B', { bootstrap: { deductionFinishEnds: false }, win: { endingCheck: f.endingCheck } });
    assert.equal((await a.rt.finishDebrief()).ok, true);
    assert.equal(f.state, null, 'finishEnds false: not the ending');
    assert.ok(!f.calls.some((c) => c[0] === 'commitIfNoQuestion'));
    a.rt.uninstall();

    const k = endingRecorder({ needs: true, confirm: async () => false });
    const b = finishSetup('B', { bootstrap: { deductionFinishEnds: true }, win: { endingCheck: k.endingCheck } });
    assert.equal((await b.rt.finishDebrief()).reason, 'keep going');
    assert.equal(k.state, null);
    assert.ok(!k.calls.some((c) => c[0] === 'commitIfNoQuestion' || c[0] === 'uncommit'));
    b.rt.uninstall();

    const c = endingRecorder();
    const d = finishSetup('D', { win: { endingCheck: c.endingCheck, breakEscapeConfig: { missionConcludedAt: '2026-12-01' }, BondVisualiser: { isOpen: () => true, isMissionOver: () => true } } });
    await d.rt.finishDebrief();
    assert.ok(!c.calls.some((x) => x[0] === 'commitIfNoQuestion'), 'a concluded game is already over');
    d.rt.uninstall();
});

// ---- B2: the hand-over warning (roleSets.rules.questConfirm) ------------------------------------------------------
function questSetup({ questConfirm = 'vouch', say = true, items } = {}) {
    const asked = [];
    let answer = say;
    const t = setup({
        deduction: { quests: { ded_x: { item: 'keepsake' } }, ...(questConfirm === undefined ? {} : { questConfirm }) },
        win: {
            inventory: { items: items || [{ scenarioData: { id: 'keepsake', name: 'the locket' } }] },
            gameConfirm: (...a) => { asked.push(a); return Promise.resolve(answer); }
        }
    });
    const posts = [];
    let ticks = [true, true];
    const stepAsks = [];
    t.api.post = async (endpoint, body) => {
        if (endpoint === '/deduction/quest_steps') { stepAsks.push(ticks); return ticks ? { steps: { ded_x: ticks } } : {}; }
        posts.push([endpoint, clone(body)]);
        return { facts: [], effects: [] };
    };
    return { ...t, asked, posts, stepAsks, answer: (v) => { answer = v; }, ticks: (v) => { ticks = v; } };
}

test('questConfirm: confirm sends one request; the popup carries the item and name, safe button first, dismissable', async () => {
    const t = questSetup();
    const r = await t.rt.doQuest('ded_x');
    assert.equal(r.ok, true);
    assert.deepEqual(t.posts, [['/deduction/quest', { suspect: 'ded_x' }]]);
    assert.equal(t.asked.length, 1);
    const [message, confirm, cancel, options] = t.asked[0];
    assert.match(message, /^Give the locket to Ada Okafor\?\n\n/);
    assert.deepEqual([confirm, cancel], ['Hand it over', 'Keep it for now']);
    assert.deepEqual(options, { safeFirst: true, dismissable: true, armMs: 500 });
    t.rt.uninstall();
});

test('questConfirm: keep (false or a closed popup) sends nothing and answers kept; the next try asks again', async () => {
    const t = questSetup({ say: false });
    for (const v of [false, undefined]) {
        t.answer(v);
        assert.deepEqual(await t.rt.doQuest('ded_x'), { ok: false, error: 'kept' });
    }
    assert.equal(t.posts.length, 0);
    t.answer(true);
    assert.equal((await t.rt.doQuest('ded_x')).ok, true);
    assert.equal(t.asked.length, 3);
    assert.equal(t.posts.length, 1);
    t.rt.uninstall();
});

test('questConfirm: a double tap asks once and sends once', async () => {
    const t = questSetup();
    const gate = deferred();
    t.answer(gate.p);
    const first = t.rt.doQuest('ded_x');
    const second = t.rt.doQuest('ded_x');
    assert.equal(second, first, 'the second tag waits for the first one\'s result');
    gate.resolve(true);
    assert.equal((await second).ok, true);
    assert.equal((await first).ok, true);
    assert.equal(t.asked.length, 1);
    assert.equal(t.posts.length, 1);
    t.rt.uninstall();
});

test('doQuest: a 422 not_dealt warns that the case is not ready (review R2, minor 8)', async () => {
    const t = questSetup({ questConfirm: null });
    t.api.post = async () => { throw Object.assign(new Error('x'), { status: 422, body: { error: 'not_dealt' } }); };
    assert.deepEqual(await t.rt.doQuest('ded_x'), { ok: false, error: 'not_dealt' });
    assert.ok(t.toasts.some((x) => x[0] === S.caseNotReady && x[1] === 'warning'), JSON.stringify(t.toasts));
    assert.ok(!t.toasts.some((x) => x[0] === S.reachFailed));
    t.rt.uninstall();
});

test('questConfirm: absent or malformed asks nothing and sends as before', async () => {
    for (const questConfirm of [null, 'yes', { body: 'B', confirm: 'C' }]) {
        const t = questSetup({ questConfirm, say: false });
        assert.equal((await t.rt.doQuest('ded_x')).ok, true, JSON.stringify(questConfirm));
        assert.equal(t.asked.length, 0);
        assert.equal(t.posts.length, 1);
        t.rt.uninstall();
    }
});

test('questConfirm: a quest with no item (a staff errand handed in by word) asks nothing and sends as before', async () => {
    const asked = [];
    const u = setup({
        deduction: { quests: { ded_x: { item: 'keepsake' }, ded_y: {}, ded_z: { item: '' } }, questConfirm: 'vouch' },
        win: {
            inventory: { items: [{ scenarioData: { id: 'keepsake', name: 'the locket' } }] },
            gameConfirm: (...a) => { asked.push(a); return Promise.resolve(false); }
        }
    });
    const posts = [];
    u.api.post = async (endpoint, body) => {
        if (endpoint === '/deduction/quest_steps') return { steps: { ded_x: [true, true] } };
        posts.push([endpoint, clone(body)]);
        return { facts: [], effects: [] };
    };
    for (const s of ['ded_y', 'ded_z']) assert.equal((await u.rt.doQuest(s)).ok, true, s);
    assert.equal(asked.length, 0, 'no popup for an item-less quest');
    assert.deepEqual(posts.map((p) => p[1].suspect), ['ded_y', 'ded_z']);
    assert.deepEqual(await u.rt.doQuest('ded_x'), { ok: false, error: 'kept' }, 'a quest with an item still asks');
    assert.equal(asked.length, 1);
    u.rt.uninstall();
});

test('questConfirm: the object form is the author\'s text', async () => {
    const t = questSetup({ questConfirm: { heading: '<name>?', body: 'Take <item>.', confirm: 'Yes', cancel: 'No' } });
    await t.rt.doQuest('ded_x');
    assert.deepEqual(t.asked[0].slice(0, 3), ['Ada Okafor?\n\nTake the locket.', 'Yes', 'No']);
    t.rt.uninstall();
});

test('questConfirm: no popup when the server is known to refuse; the request still goes and the server answers', async () => {
    const cases = {
        'already handed': { setUp: () => { window.gameState.globalVariables.pq_ded_x_handed = true; } },
        'item not held': { items: [] },
        'a step open': { setUp: (t) => t.ticks([true, false]) }
    };
    for (const [name, { items, setUp }] of Object.entries(cases)) {
        const t = questSetup({ items, say: false });
        setUp?.(t);
        await t.rt.doQuest('ded_x');
        assert.equal(t.asked.length, 0, name);
        assert.deepEqual(t.posts, [['/deduction/quest', { suspect: 'ded_x' }]], name);
        t.rt.uninstall();
    }
});

test('questConfirm: steps unknown (no answer) still asks; a stale open tick is asked again', async () => {
    const t = questSetup({ say: false });
    t.ticks(null);
    await t.rt.doQuest('ded_x');
    assert.equal(t.asked.length, 1, 'not known to be refused');
    t.ticks([false, false]);
    await t.rt.refreshQuestSteps?.();
    t.ticks([true, true]);
    await t.rt.doQuest('ded_x');
    assert.equal(t.asked.length, 2, 'the server\'s ticks now are what count');
    assert.equal(t.posts.length, 0);
    t.rt.uninstall();
});

// ---- hand-in and chat close (be0/handin-close) ----------------------------------------------------------------------
/** questSetup with a gameConfirm that honours options.signal (an abort resolves null) and a gated quest POST. */
function closeSetup({ say = true, fail = null } = {}) {
    const t = questSetup({ say });
    const popups = [];
    window.gameConfirm = (...a) => {
        t.asked.push(a);
        const signal = a[3]?.signal;
        if (signal?.aborted) return Promise.resolve(null);
        const d = deferred();
        popups.push(d);
        signal?.addEventListener('abort', () => d.resolve(null), { once: true });
        return d.p;
    };
    const gate = deferred();
    const origPost = t.api.post;
    t.api.post = async (endpoint, body) => {
        if (endpoint === '/deduction/quest') { t.posts.push([endpoint, clone(body)]); await gate.p; if (fail) throw fail; return { facts: [], effects: [] }; }
        return origPost(endpoint, body);
    };
    return { ...t, popups, release: () => gate.resolve() };
}
const QUEST_AWAY = (await import(stringsUrl)).QUEST_AWAY_STRINGS;

test('handin-close: a chat closed before the popup opens sends nothing and answers closed (no refusal code)', async () => {
    const t = closeSetup();
    const c = new AbortController();
    c.abort();
    assert.deepEqual(await t.rt.doQuest('ded_x', { signal: c.signal }), { ok: false, error: 'closed' });
    assert.equal(t.posts.length, 0);
    assert.equal(t.rt.questHandInSent('ded_x'), false);
    t.rt.uninstall();
});

test('handin-close: closing the chat under the popup closes it with no answer; nothing sent; the next try asks again', async () => {
    const t = closeSetup();
    const c = new AbortController();
    const run = t.rt.doQuest('ded_x', { signal: c.signal });
    await settle();
    assert.equal(t.popups.length, 1, 'the popup is up');
    assert.equal(t.asked[0][3].signal, c.signal, 'the popup carries the chat\'s close signal');
    c.abort();
    assert.deepEqual(await run, { ok: false, error: 'closed' });
    assert.equal(t.posts.length, 0);
    const again = t.rt.doQuest('ded_x', { signal: new AbortController().signal });
    await settle();
    assert.equal(t.popups.length, 2, 'the offer is there again');
    t.popups[1].resolve(true);
    await settle();
    t.release();
    assert.equal((await again).ok, true);
    assert.equal(t.posts.length, 1);
    t.rt.uninstall();
});

test('handin-close: a reopened chat takes over a running hand-in; the old chat\'s close no longer counts', async () => {
    const t = closeSetup();
    const first = new AbortController();
    const second = new AbortController();
    const gateSteps = deferred();
    const post = t.api.post;
    t.api.post = async (e, b) => { if (e === '/deduction/quest_steps') await gateSteps.p; return post(e, b); };
    t.ticks(null); // steps unknown: the popup waits for quest_steps
    const run = t.rt.doQuest('ded_x', { signal: first.signal });
    await settle();
    first.abort();
    const again = t.rt.doQuest('ded_x', { signal: second.signal });
    assert.equal(again, run, 'the same run');
    gateSteps.resolve();
    await settle();
    assert.equal(t.popups.length, 1, 'asked under the new chat');
    assert.equal(t.asked[0][3].signal, second.signal);
    t.popups[0].resolve(true);
    await settle();
    t.release();
    assert.equal((await run).ok, true);
    assert.equal(t.posts.length, 1);
    t.rt.uninstall();
});

test('handin-close: after the yes the request goes on; landing with no chat open gives one plain toast', async () => {
    const t = closeSetup();
    const c = new AbortController();
    const run = t.rt.doQuest('ded_x', { signal: c.signal });
    await settle();
    t.popups[0].resolve(true);
    await settle();
    assert.equal(t.posts.length, 1, 'sent');
    assert.equal(t.rt.questHandInSent('ded_x'), true);
    c.abort();
    window.currentConversationNPCId = null;
    t.release();
    assert.equal((await run).ok, true);
    assert.equal(t.rt.questHandInSent('ded_x'), false);
    const landed = QUEST_AWAY.landed.replace('<name>', 'Ada Okafor');
    assert.equal(t.toasts.filter((x) => x[0] === landed).length, 1, JSON.stringify(t.toasts));
    t.rt.uninstall();
});

test('handin-close: an answer that lands in the same chat, or with the chat reopened, adds no toast', async () => {
    for (const reopened of [false, true]) {
        const t = closeSetup();
        const c = new AbortController();
        const run = t.rt.doQuest('ded_x', { signal: c.signal });
        await settle();
        t.popups[0].resolve(true);
        await settle();
        if (reopened) { c.abort(); window.currentConversationNPCId = 'ded_x'; }
        t.release();
        assert.equal((await run).ok, true);
        assert.ok(!t.toasts.some((x) => x[0] === QUEST_AWAY.landed.replace('<name>', 'Ada Okafor')), String(reopened));
        window.currentConversationNPCId = null;
        t.rt.uninstall();
    }
});

test('handin-close: a failed request after the chat closed says so once (no reach warning as well); try again works', async () => {
    const t = closeSetup({ fail: new Error('offline') });
    const c = new AbortController();
    const run = t.rt.doQuest('ded_x', { signal: c.signal });
    await settle();
    t.popups[0].resolve(true);
    await settle();
    c.abort();
    window.currentConversationNPCId = null;
    t.release();
    assert.deepEqual(await run, { ok: false, error: 'request' });
    const failed = QUEST_AWAY.failed.replace('<name>', 'Ada Okafor');
    assert.equal(t.toasts.filter((x) => x[0] === failed).length, 1, JSON.stringify(t.toasts));
    assert.ok(!t.toasts.some((x) => x[0] === S.reachFailed));
    assert.ok(!t.rt.questHandInSent('ded_x'));
    t.rt.uninstall();
});

test('handin-close: clues by topic, closed while the thing is being shown: no popup, and a failed show says nothing', async () => {
    for (const fail of [null, new Error('offline')]) {
        const t = closeSetup();
        window.gameScenario.social = { ...(window.gameScenario.social || {}), deduction: { ...(window.gameScenario.social?.deduction || {}), topicClues: { tiles: {}, asked: [] } } };
        const gate = deferred();
        const sent = [];
        t.api.post = async (endpoint, body) => { sent.push([endpoint, clone(body)]); await gate.p; if (fail) throw fail; return { shown: true }; };
        const c = new AbortController();
        const run = t.rt.doQuest('ded_x', { signal: c.signal });
        await settle();
        assert.deepEqual(sent.map((x) => x[1].show), [true], 'the show is out');
        c.abort();
        window.currentConversationNPCId = null;
        gate.resolve();
        assert.deepEqual(await run, { ok: false, error: 'closed' });
        assert.equal(t.asked.length, 0, 'no popup over the map');
        assert.equal(sent.length, 1, 'nothing handed over');
        assert.equal(t.toasts.length, 0, JSON.stringify(t.toasts));
        t.rt.uninstall();
    }
});

// ---- clues by topic: deductionRuntime.ask (ENGINE_PLAN_B.md 3.2, builder 2E) -----------------------------
/** A transport answering deduction/ask from `replies` in order (a function gets the body); logs every call. */
function askApi(replies) {
    const calls = [];
    return {
        calls,
        async post(endpoint, body) {
            calls.push({ route: endpoint.split('/').pop(), body: clone(body) });
            const r = replies.shift();
            const v = typeof r === 'function' ? r(body) : r;
            if (v instanceof Error) throw v;
            return clone(v);
        }
    };
}
const TC_VIEW = { asked: [], askCap: 2, askCount: {}, openers: {} };
const heardEntry = (n, about, topic, line) => ({ n, about, topic, clue: `c${n}`, text: `t${n}`, line, how: 'heard', from: 'x', channel: 'phone' });

test('ask: an answer merges heard by n, adds the asked key and bumps askCount at once; a repeat changes neither', async () => {
    const sus = FIX.social.deduction.suspects;
    const [a, b] = sus;
    const api = askApi([
        { asked: true, heard: [heardEntry(1, b, 'hair', 'She has red hair.')], line: 'She has red hair.' },
        { asked: true, repeat: true, heard: [heardEntry(1, b, 'hair', 'She has red hair.')], line: 'She has red hair.' }
    ]);
    const { rt, scenario } = setup({ deduction: { topicClues: clone(TC_VIEW) }, opts: { api } });
    const r1 = await rt.ask({ speaker: a, about: b, topic: 'hair', channel: 'phone' });
    assert.deepEqual(r1, { ok: true, line: 'She has red hair.' });
    assert.deepEqual(api.calls[0], { route: 'ask', body: { speaker: a, about: b, topic: 'hair', channel: 'phone' } });
    const tc = rt.topicClues();
    assert.equal(tc, scenario.social.deduction.topicClues, 'the live view is the bootstrap view');
    assert.deepEqual(tc.asked, [`${a}/${b}/hair`]);
    assert.equal(tc.askCount[a], 1);
    assert.equal(rt.getState().case.heard.length, 1);
    const r2 = await rt.ask({ speaker: a, about: b, topic: 'hair', channel: 'phone' });
    assert.deepEqual(r2, { ok: true, line: 'She has red hair.', repeat: true });
    assert.deepEqual(tc.asked, [`${a}/${b}/hair`]);
    assert.equal(tc.askCount[a], 1);
    assert.equal(rt.getState().case.heard.length, 1, 'merged by n, not appended');
    rt.uninstall?.();
});

test('ask: a refusal passes the server reason and changes nothing; a failed call is reason "request"', async () => {
    const [a, b] = FIX.social.deduction.suspects;
    const api = askApi([{ asked: false, reason: 'cap_reached' }, Object.assign(new Error('x'), { status: 500, body: {} }), { asked: false }]);
    const { rt } = setup({ deduction: { topicClues: clone(TC_VIEW) }, opts: { api } });
    assert.deepEqual(await rt.ask({ speaker: a, about: b, topic: 'hair', channel: 'person' }), { ok: false, reason: 'cap_reached' });
    assert.deepEqual(await rt.ask({ speaker: a, about: b, topic: 'hair', channel: 'person' }), { ok: false, reason: 'request' });
    assert.deepEqual(await rt.ask({ speaker: a, about: b, topic: 'hair', channel: 'person' }), { ok: false, reason: 'request' });
    assert.deepEqual(rt.topicClues().asked, []);
    assert.deepEqual(rt.topicClues().askCount, {});
    assert.equal((rt.getState().case.heard || []).length, 0);
    rt.uninstall?.();
});

test('ask: without askCap no askCount is written; two answers in order keep heard sorted by n', async () => {
    const [a, b, c] = FIX.social.deduction.suspects;
    const api = askApi([
        { asked: true, heard: [heardEntry(2, c, 'coat', 'L2')], line: 'L2' },
        { asked: true, heard: [heardEntry(1, b, 'hair', 'L1')], line: 'L1' }
    ]);
    const view = { asked: [], openers: {} };
    const { rt } = setup({ deduction: { topicClues: view }, opts: { api } });
    await rt.ask({ speaker: a, about: c, topic: 'coat', channel: 'person' });
    await rt.ask({ speaker: a, about: b, topic: 'hair', channel: 'person' });
    assert.equal(rt.topicClues().askCount, undefined);
    assert.deepEqual(rt.getState().case.heard.map((e) => e.n), [1, 2]);
    rt.uninstall?.();
});

test('ask and breakIn: a 409 not_dealt is reason "not_dealt", not a failed request (review R2, minor 8)', async () => {
    const [a, b] = FIX.social.deduction.suspects;
    const notDealt = () => Object.assign(new Error('x'), { status: 409, body: { error: 'not_dealt' } });
    const api = askApi([notDealt(), notDealt()]);
    const { rt } = setup({ deduction: { topicClues: clone(TC_VIEW) }, opts: { api } });
    assert.deepEqual(await rt.ask({ speaker: a, about: b, topic: 'hair', channel: 'person' }), { ok: false, reason: 'not_dealt' });
    assert.deepEqual(await rt.breakIn(a, 'belongings'), { ok: false, reason: 'not_dealt' });
    rt.uninstall?.();
});

// ---- clues by topic: deductionRuntime.breakIn (ENGINE_PLAN_B.md 3.3, builder 2C) ---------------------------
test('breakIn: posts deduction/breakin, marks the live view used and returns the facts; a refusal passes its reason', async () => {
    const [a] = FIX.social.deduction.suspects;
    const entry = { text: 'A pale-gold pendant.', label: 'Pendant', deduction: { suspect: a, topic: 'belongings' } };
    const api = askApi([
        { found: false, reason: 'not_open' },
        { found: true, facts: { tc_x_belongings_0: entry } },
        { found: true, repeat: true, facts: { tc_x_belongings_0: entry } },
        Object.assign(new Error('x'), { status: 422, body: {} })
    ]);
    const view = { asked: [], openers: {}, breakIns: { [a]: { object: 'bag', name: 'Her bag', used: false } } };
    const { rt, scenario } = setup({ deduction: { topicClues: view }, opts: { api } });
    assert.deepEqual(await rt.breakIn(a, 'belongings'), { ok: false, reason: 'not_open' });
    assert.equal(rt.topicClues().breakIns[a].used, false, 'a refusal leaves it unused');
    const found = await rt.breakIn(a, 'belongings');
    assert.equal(found.ok, true);
    assert.deepEqual(Object.keys(found.facts), ['tc_x_belongings_0']);
    assert.deepEqual(api.calls[1], { route: 'breakin', body: { suspect: a, topic: 'belongings' } });
    assert.equal(scenario.social.deduction.topicClues.breakIns[a].used, true);
    assert.ok(window.gameScenario.social.intelFacts.tc_x_belongings_0, 'the fact entry is merged');
    assert.equal((await rt.breakIn(a, 'location')).repeat, true);
    assert.deepEqual(await rt.breakIn(a, 'location'), { ok: false, reason: 'request' });
    rt.uninstall?.();
});

// ---- a location log that opens one name: deductionRuntime.logPick (RULES_V63_SPEC.md section 1) ------------
test('logPick: posts deduction/log_pick with the reader, suspect and route, applies the case, grants the cell; a refusal or a dropped call uses nothing', async () => {
    const [a] = FIX.social.deduction.suspects;
    const entry = { text: 'Down at the slipway.', label: 'Slipway', deduction: { suspect: a, topic: 'location' } };
    const log = { rev: 'r2', title: 'Door log', rows: [{ id: 'seed_1', at: 'Mon 22:10', note: 'Slipway gate', suspect: a, name: 'Ash', opened: true, found: 'down at the slipway' }] };
    const api = askApi([
        { found: false, reason: 'known' },
        Object.assign(new Error('offline'), { status: 0 }),
        { found: true, facts: { tc_x_location_0: entry }, case: { earned: ['tc_x_location_0'] }, log },
        { found: true, repeat: true, facts: { tc_x_location_0: entry }, log }
    ]);
    const { rt } = setup({ deduction: { topicClues: { asked: [], openers: {} } }, opts: { api } });
    assert.deepEqual(await rt.logPick({ reader: 'door_terminal', suspect: a }), { ok: false, reason: 'known' });
    assert.deepEqual(await rt.logPick({ reader: 'door_terminal', suspect: a }), { ok: false, reason: 'request' });
    assert.equal(window.gameScenario.social.intelFacts?.tc_x_location_0, undefined, 'nothing granted before the pick');
    const res = await rt.logPick({ reader: 'door_terminal', suspect: a, route: { from: 'pc_1' }, place: 'Door log' });
    assert.equal(res.ok, true);
    assert.deepEqual(res.log, log, 'the new log_rows answer comes back for the screen');
    assert.deepEqual(api.calls[2], { route: 'log_pick', body: { reader: 'door_terminal', suspect: a, from: 'pc_1' } });
    assert.ok(window.gameScenario.social.intelFacts.tc_x_location_0, 'the fact entry is merged');
    assert.deepEqual(rt.getState().case.earned, ['tc_x_location_0'], 'the reply case is applied');
    assert.equal((await rt.logPick({ reader: 'door_terminal', suspect: a })).repeat, true);
    rt.uninstall?.();
});

test('logPick: a location held as told takes the server\'s log origin, so the casebook shows it as found there (F6)', async () => {
    const [a] = FIX.social.deduction.suspects;
    const told = { how: 'talk', from: 'someone', channel: 'person' };
    const hack = { how: 'hack', place: 'The door log' };
    const entry = { text: 'Down at the slipway.', label: 'Slipway', deduction: { suspect: a, topic: 'location' } };
    const api = askApi([{ found: true, facts: { tc_x_location_0: { ...entry, origin: hack } }, case: { earned: ['tc_x_location_0'] } }]);
    const { rt } = setup({ deduction: { topicClues: { asked: [], openers: {} } }, opts: { api } });
    window.gameScenario.social.intelFacts = { ...(window.gameScenario.social.intelFacts || {}), tc_x_location_0: { ...entry, origin: told } };
    assert.equal((await rt.logPick({ reader: 'door_terminal', suspect: a, place: 'Door log' })).ok, true);
    assert.deepEqual(window.gameScenario.social.intelFacts.tc_x_location_0.origin, hack);
    assert.equal(window.gameScenario.social.intelFacts.tc_x_location_0.text, entry.text, 'the rest of the entry is kept');
    rt.uninstall?.();
});

// ---- relic quests: deductionRuntime.questAsk (the #quest_ask tag) -----------------------------------------
test('questAsk: posts quest_ask with the suspect, merges the request into heard by n; a repeat adds nothing', async () => {
    const [a] = FIX.social.deduction.suspects;
    const req = { n: 1, about: a, topic: 'interests', clue: 'c1', how: 'request', from: a, channel: 'person', item: 'the brass compass', text: 't1' };
    const api = askApi([{ asked: true, heard: [req] }, { asked: true, repeat: true, heard: [req] }]);
    const { rt } = setup({ deduction: { topicClues: clone(TC_VIEW) }, opts: { api } });
    assert.deepEqual(await rt.questAsk(a), { ok: true });
    assert.deepEqual(api.calls[0], { route: 'quest_ask', body: { suspect: a } });
    assert.deepEqual(rt.getState().case.heard, [req]);
    assert.deepEqual(await rt.questAsk(a), { ok: true, repeat: true });
    assert.equal(rt.getState().case.heard.length, 1, 'merged by n, not appended');
    assert.deepEqual(rt.topicClues().asked, [], 'a request is not an Ask about question');
    rt.uninstall?.();
});

test('questAsk: a refusal passes the server reason; a failed call or no suspect is "request"; nothing is heard', async () => {
    const [a] = FIX.social.deduction.suspects;
    const api = askApi([{ asked: false, reason: 'out_of_reach' }, Object.assign(new Error('x'), { status: 500, body: {} }), { asked: false }]);
    const { rt } = setup({ deduction: { topicClues: clone(TC_VIEW) }, opts: { api } });
    assert.deepEqual(await rt.questAsk(a), { ok: false, reason: 'out_of_reach' });
    assert.deepEqual(await rt.questAsk(a), { ok: false, reason: 'request' });
    assert.deepEqual(await rt.questAsk(a), { ok: false, reason: 'request' });
    assert.deepEqual(await rt.questAsk(''), { ok: false, reason: 'request' });
    assert.equal(api.calls.length, 3, 'no call without a suspect');
    assert.equal((rt.getState().case.heard || []).length, 0);
    rt.uninstall?.();
});

// ---- the hand-over popup in a topic-clue case: show first (a check only, nothing earned), then the popup ----------
async function showSetup({ quest, heard = [], items = [], showReply } = {}) {
    const asked = [];
    let answer = false;
    const [a] = FIX.social.deduction.suspects;
    const t = setup({
        deduction: { quests: { [a]: quest }, questConfirm: 'vouch', topicClues: clone(TC_VIEW) },
        win: { inventory: { items }, gameConfirm: (...x) => { asked.push(x); return Promise.resolve(answer); } }
    });
    const posts = [];
    t.api.post = async (endpoint, body) => {
        if (endpoint === '/deduction/quest_ask') return { asked: true, heard: clone(heard) };
        posts.push([endpoint, clone(body)]);
        if (body.show === true) {
            if (showReply instanceof Error) throw showReply;
            // an older server still sent the clue with the show: the page must not grant it (LIVEFIX8 G)
            return showReply || { shown: true, facts: { tc_shown_0: { text: 'Shown clue.' } } };
        }
        return { facts: { tc_handed_0: { text: 'Handed clue.' } }, effects: [] };
    };
    if (heard.length) await t.rt.questAsk(a);
    return { ...t, a, asked, posts, answer: (v) => { answer = v; } };
}

test('relic quest: show goes first, the popup names the requested relic; keep hands nothing over and earns nothing', async () => {
    const [a] = FIX.social.deduction.suspects;
    const req = { n: 1, about: a, topic: 'interests', clue: 'c1', how: 'request', from: a, channel: 'person', item: 'the ship in a bottle', text: 't1' };
    const t = await showSetup({ quest: { relic: true }, heard: [req] });
    assert.deepEqual(await t.rt.doQuest(a), { ok: false, error: 'kept' });
    assert.deepEqual(t.posts, [['/deduction/quest', { suspect: a, show: true }]]);
    assert.equal(t.asked.length, 1);
    assert.match(t.asked[0][0], /^Give the ship in a bottle to /);
    assert.ok(!window.gameScenario.social.intelFacts?.tc_shown_0, 'keeping it earns no clue');
    assert.ok(!window.gameScenario.social.intelFacts?.tc_handed_0, 'nor the hand-in clue');
    t.answer(true);
    assert.equal((await t.rt.doQuest(a)).ok, true);
    assert.deepEqual(t.posts.slice(1), [['/deduction/quest', { suspect: a, show: true }], ['/deduction/quest', { suspect: a }]]);
    assert.ok(window.gameScenario.social.intelFacts.tc_handed_0, 'the hand-in pays the clue');
    assert.ok(!window.gameScenario.social.intelFacts.tc_shown_0, 'a show never does');
    t.rt.uninstall();
});

test('ordinary errand (LIVEFIX8 G): keep earns nothing and sends no hand-in; the choice stays; hand over then pays', async () => {
    const t = await showSetup({ quest: { item: 'flask' }, items: [{ scenarioData: { id: 'flask', name: 'the flask' } }] });
    const granted = () => Object.keys(window.gameScenario.social.intelFacts || {}).filter((k) => /^tc_(shown|handed)_0$/.test(k));
    assert.deepEqual(await t.rt.doQuest(t.a), { ok: false, error: 'kept' });
    assert.deepEqual(t.posts, [['/deduction/quest', { suspect: t.a, show: true }]], 'only the check is sent');
    assert.deepEqual(granted(), [], 'no clue on keep');
    // kept again: still offered, still nothing
    assert.deepEqual(await t.rt.doQuest(t.a), { ok: false, error: 'kept' });
    assert.equal(t.asked.length, 2, 'the popup comes back: the choice is not used up');
    assert.deepEqual(granted(), []);
    t.answer(true);
    assert.equal((await t.rt.doQuest(t.a)).ok, true);
    assert.deepEqual(t.posts.slice(2).map((p) => p[1]), [{ suspect: t.a, show: true }, { suspect: t.a }]);
    assert.deepEqual(granted(), ['tc_handed_0'], 'the clue comes with the hand-in only');
    t.rt.uninstall();
});

test('relic quest: a request the page has not heard still gets the popup first, and the popup does not name it', async () => {
    const t = await showSetup({ quest: { relic: true } });
    assert.deepEqual(await t.rt.doQuest(t.a), { ok: false, error: 'kept' });
    assert.deepEqual(t.posts, [['/deduction/quest', { suspect: t.a, show: true }]], 'nothing handed over');
    assert.equal(t.asked.length, 1);
    assert.match(t.asked[0][0], /^Give it to /);
    t.rt.uninstall();
});

test('relic quest: never asked, the show is refused: no popup and no hand-in', async () => {
    const refusal = Object.assign(new Error('no'), { status: 422, body: { error: 'not asked' } });
    const t = await showSetup({ quest: { relic: true }, showReply: refusal });
    assert.deepEqual(await t.rt.doQuest(t.a), { ok: false, error: 'not asked' });
    assert.equal(t.asked.length, 0);
    assert.equal(t.posts.length, 1);
    t.rt.uninstall();
});

test('ordinary errand in a topic-clue case: show first, then the popup with the held item\'s name', async () => {
    const t = await showSetup({ quest: { item: 'keepsake' }, items: [{ scenarioData: { id: 'keepsake', name: 'the locket' } }] });
    t.answer(true);
    assert.equal((await t.rt.doQuest(t.a)).ok, true);
    assert.deepEqual(t.posts.map((p) => p[1]), [{ suspect: t.a, show: true }, { suspect: t.a }]);
    assert.match(t.asked[0][0], /^Give the locket to /);
    t.rt.uninstall();
});

test('a show the server refuses: no popup, no hand-in, the refusal passes through', async () => {
    const refusal = Object.assign(new Error('no'), { status: 422, body: { error: 'item not held' } });
    const t = await showSetup({ quest: { item: 'keepsake' }, items: [{ scenarioData: { id: 'keepsake', name: 'the locket' } }], showReply: refusal });
    assert.deepEqual(await t.rt.doQuest(t.a), { ok: false, error: 'item not held' });
    assert.equal(t.asked.length, 0);
    assert.equal(t.posts.length, 1);
    t.rt.uninstall();
});

test('not_dealt: a refused verdict or close is not kept or re-sent, and says the case is not ready (R4 minor 1)', async () => {
    const t = setup();
    let posts = 0;
    t.api.post = async () => { posts++; throw Object.assign(new Error('x'), { status: 409, body: { error: 'not_dealt' } }); };
    const out = await t.rt.recordVerdict('ded_x', 'guilty', 'accuse', { source: 'ink' });
    assert.equal(out.pending, false);
    assert.equal(t.g['ded_pv:ded_x'], undefined);
    await t.rt.flushPending();
    assert.equal(posts, 1, 'nothing re-sent');
    const closed = await t.rt.close();
    assert.equal(closed.reason, 'not_dealt');
    assert.ok(!t.g.ded_pc);
    assert.equal((await t.rt.retryCall()).reason, 'not_dealt');
    await t.rt.declineRetry();
    assert.equal(t.toasts.filter((x) => x[0] === S.caseNotReady && x[1] === 'warning').length, 4, JSON.stringify(t.toasts));
    assert.ok(!t.toasts.some((x) => x[0] === S.reachFailed));
    t.rt.uninstall();
});

// ---- topicClues errands: the clue you already had, and a popup that names the person ---------------------------------
function topicQuest({ held, handed } = {}) {
    const asked = [];
    const t = setup({
        deduction: { topicClues: {}, quests: { ded_x: { item: 'keepsake' } }, questConfirm: 'vouch' },
        globals: { ...(held ? { se_intel_tc_x: true } : {}), ...(handed ? { pq_ded_x_handed: true } : {}) },
        win: {
            inventory: { items: [{ scenarioData: { id: 'keepsake', name: 'the locket' } }] },
            gameConfirm: (...a) => { asked.push(a); return Promise.resolve(true); }
        }
    });
    t.api.post = async (endpoint, body) => (body.show && !handed ? { facts: {}, shown: true }
        : { facts: { tc_x: { label: 'Drowned bells.' } }, effects: [] });
    const knew = () => t.toasts.map((a) => a[0]).filter((x) => String(x).startsWith('You already knew'));
    return { ...t, asked, knew };
}

test('topic errand: a clue already held says so once; a new one and a replay say nothing', async () => {
    const had = topicQuest({ held: true });
    assert.equal((await had.rt.doQuest('ded_x')).ok, true);
    assert.deepEqual(had.knew(), ['You already knew: Drowned bells.']);
    const body = had.asked[0][0];
    assert.match(body, /vouching for Ada Okafor\./);
    assert.match(body, /If Ada Okafor is a cultist/);
    assert.doesNotMatch(body, /\bthem\b|\bthey\b/);
    had.rt.uninstall();
    const fresh = topicQuest();
    await fresh.rt.doQuest('ded_x');
    assert.deepEqual(fresh.knew(), []);
    fresh.rt.uninstall();
    const replay = topicQuest({ held: true, handed: true });
    await replay.rt.doQuest('ded_x');
    assert.deepEqual(replay.knew(), []);
    replay.rt.uninstall();
});

test('a tap never hushes the caption: a clue object reads its own words straight after (4I)', async () => {
    const t = setup({ stub: { routeGrants: { 'object:o1:0': ['x_debt'] } } });
    const orig = t.api.post;
    t.api.post = async (e, b) => { const a = await orig(e, b); if (e.endsWith('/fact')) a.routeHeld = ['o1']; return a; };
    const hushed = [];
    window.hushHeldLine = (id) => hushed.push([id, window.routeHeldIds.has(id)]);
    const opts = { source: 'object_interact', objectId: 'o1' };
    await t.rt.claimRoute(opts, 0);
    assert.deepEqual(hushed, []);
    t.rt.uninstall();
});

test('claimRoute: an objectTexts answer writes the dealt words into the tapped object and marks it earned; a second copy waits for the same claim', async () => {
    let release;
    const posts = [];
    const api = { post: (path, body) => new Promise((resolve) => {
        posts.push(body);
        release = () => resolve({ granted: true, facts: {}, objectText: { id: 'o1', field: 'text', text: 'DEALT' } });
    }) };
    const t = setup({ opts: { api } });
    const first = { id: 'o1', text: 'authored' };
    const copy = { id: 'o1', text: 'authored' };
    const options = (objectData) => ({ source: 'object_interact', objectId: 'o1', objectData, onClaimSettled: () => {} });
    const a = t.rt.claimRoute(options(first), 0);
    const b = t.rt.claimRoute(options(copy), 0);
    await settle();
    release();
    assert.equal((await a).granted, true);
    assert.equal((await b).granted, true);
    assert.equal(posts.length, 1, 'one request');
    for (const data of [first, copy]) assert.deepEqual([data.text, data.clueEarned], ['DEALT', true]);
    t.rt.uninstall();
});

// ---- quests contract: influence, favours, moments ------------------------------------------------------
function influenceSetup(replies, { have = { a: 1, b: 2 }, quests = true } = {}) {
    const [a, b] = FIX.social.deduction.suspects;
    const api = askApi(replies);
    const influence = {
        cost: { other: 1, self: 2 },
        people: {
            [a]: { have: have.a, raised: { find: false, moment: false, favour: 'open' } },
            [b]: { have: have.b, raised: { find: false, moment: null, favour: 'none' } }
        }
    };
    const t = setup({
        deduction: { topicClues: { ...clone(TC_VIEW), influence }, favours: { [a]: { kind: 'favour', title: 'T' } } },
        bootstrap: quests ? { deductionCase: { quests: [], favours: [] } } : {},
        globals: { [`inf_${a}`]: have.a, [`inf_${b}`]: have.b },
        opts: { api }
    });
    const events = [];
    t.dispatcher.on('clue_influence_changed', (e) => events.push(e));
    // server writes announce themselves, as the real state sync does
    window.stateSync.applyServerWrites = (answer) => {
        for (const [name, value] of Object.entries(answer.serverGlobals || {})) {
            window.gameState.globalVariables[name] = value;
            t.dispatcher.emit(`global_variable_changed:${name}`, { name, value });
        }
    };
    return { ...t, api, a, b, events };
}
const serverCase = (extra = {}) => ({ quests: [], favours: [], ...extra });

test('influence: influenceOf reads the view; null for a stranger and in a case without influence', () => {
    const t = influenceSetup([]);
    assert.deepEqual(t.rt.influenceOf(t.a), { have: 1, costSelf: 2, costOther: 1, raised: { find: false, moment: false, favour: 'open' } });
    assert.equal(t.rt.influenceOf('nobody'), null);
    assert.equal(t.rt.influenceOf('toString'), null);
    t.rt.uninstall?.();
    const plain = setup({ deduction: { topicClues: clone(TC_VIEW) } });
    assert.equal(plain.rt.influenceOf(t.a), null);
    plain.rt.uninstall?.();
});

test('influence: clue_influence_changed fires on a change in play, not for a load catch-up or the same value', () => {
    const t = influenceSetup([]);
    const emit = (value, extra = {}) => t.dispatcher.emit(`global_variable_changed:inf_${t.a}`, { name: `inf_${t.a}`, value, ...extra });
    emit(1);
    emit(3, { _reconcile: true });
    assert.deepEqual(t.events, []);
    assert.equal(t.rt.influenceOf(t.a).have, 3);
    emit(2);
    assert.deepEqual(t.events, [{ suspect: t.a, from: 3, to: 2, delta: -1, why: null }]);
    t.dispatcher.emit('global_variable_changed:inf_nobody', { name: 'inf_nobody', value: 4 });
    assert.equal(t.events.length, 1);
    assert.equal(window.gameScenario.social.deduction.topicClues.influence.people[t.a].have, 2);
    t.rt.uninstall?.();
});

test('influence: an ask that spends updates the view and fires one event; without a case block raised is left alone', async () => {
    const [a, b] = FIX.social.deduction.suspects;
    const t = influenceSetup([
        { asked: true, heard: [], line: 'l', influence: { speaker: a, have: 0, spent: 1 }, serverGlobals: { [`inf_${a}`]: 0 } },
        { found: true, facts: {}, serverGlobals: { [`inf_${b}`]: 3 } }
    ]);
    await t.rt.ask({ speaker: a, about: b, topic: 'hair', channel: 'person' });
    assert.deepEqual(t.events, [{ suspect: a, from: 1, to: 0, delta: -1, why: null }]);
    assert.equal(t.rt.influenceOf(a).have, 0);
    assert.equal(t.rt.influenceOf(a).raised.find, false);
    await t.rt.breakIn(b, 'hair');
    assert.equal(t.rt.influenceOf(b).have, 3);
    assert.equal(t.rt.influenceOf(b).raised.find, false);
    assert.equal(t.events.length, 2);
    assert.equal(t.rt.influenceOf(a).raised.find, false);
    t.rt.uninstall?.();
});

test('influence: a case view carrying the server block replaces what the page worked out', async () => {
    const [a] = FIX.social.deduction.suspects;
    const block = { cost: { other: 1, self: 2 }, people: { [a]: { have: 4, raised: { find: true, moment: true, favour: 'done' } } } };
    const t = influenceSetup([{ counted: true, case: serverCase({ influence: block }) }]);
    assert.deepEqual(await t.rt.moment('m1'), { ok: true, counted: true });
    assert.deepEqual(t.api.calls[0], { route: 'moment', body: { id: 'm1' } });
    assert.deepEqual(t.rt.influenceOf(a), { have: 4, costSelf: 2, costOther: 1, raised: { find: true, moment: true, favour: 'done' } });
    assert.deepEqual(t.events, [{ suspect: a, from: 1, to: 4, delta: 3, why: null }]);
    t.rt.uninstall?.();
});

test('influence: a failed or empty moment call is quiet', async () => {
    const [a] = FIX.social.deduction.suspects;
    const t = influenceSetup([{ counted: true, serverGlobals: { [`inf_${a}`]: 2 } }, new Error('offline')]);
    await t.rt.moment('m1');
    assert.equal(t.rt.influenceOf(a).have, 2);
    assert.deepEqual(await t.rt.moment('m2'), { ok: false });
    assert.deepEqual(await t.rt.moment(''), { ok: false });
    assert.equal(t.api.calls.length, 2);
    assert.equal(t.toasts.length, 0);
    t.rt.uninstall?.();
});

test('favourAsk: posts favour_ask, merges the request; a refusal passes the reason', async () => {
    const [a] = FIX.social.deduction.suspects;
    const req = { n: 1, about: a, topic: 'interests', clue: 'c1', how: 'request', from: a, channel: 'person', text: 't1' };
    const t = influenceSetup([{ asked: true, heard: [req] }, { asked: false, reason: 'talk_closed' }, new Error('offline')]);
    assert.deepEqual(await t.rt.favourAsk(a), { ok: true });
    assert.deepEqual(t.api.calls[0], { route: 'favour_ask', body: { suspect: a } });
    assert.deepEqual(t.rt.getState().case.heard, [req]);
    assert.deepEqual(await t.rt.favourAsk(a), { ok: false, reason: 'talk_closed' });
    assert.deepEqual(await t.rt.favourAsk(a), { ok: false, reason: 'request' });
    assert.deepEqual(await t.rt.favourAsk(''), { ok: false, reason: 'request' });
    t.rt.uninstall?.();
});

test('doFavour in a quests case: posts once, runs the effects, marks the favour done; a repeat sends nothing', async () => {
    const [a] = FIX.social.deduction.suspects;
    const effects = [{ token: 'f:x', actions: [{ type: 'set_global', name: 'n', value: true }] }];
    const t = influenceSetup([{ case: serverCase({ favours: [a] }), facts: {}, effects, serverGlobals: { [`inf_${a}`]: 3, [`fav_${a}_done`]: true } }]);
    const [one, two] = await Promise.all([t.rt.doFavour(a), t.rt.doFavour(a)]);
    assert.deepEqual(one, { ok: true, granted: 0 });
    assert.equal(one, two);
    assert.deepEqual(t.api.calls.map((c) => c.route), ['favour']);
    assert.equal(t.ran.length, 1);
    assert.equal(t.rt.influenceOf(a).raised.favour, 'done');
    assert.deepEqual(t.events, [{ suspect: a, from: 1, to: 3, delta: 2, why: null }]);
    assert.deepEqual(await t.rt.doFavour(a), { ok: true, granted: 0 });
    assert.equal(t.api.calls.length, 1);
    t.rt.uninstall?.();
});

test('doFavour in a quests case: the server refusal comes back as error', async () => {
    const [a, b] = FIX.social.deduction.suspects;
    const refusal = Object.assign(new Error('steps'), { status: 422, body: { error: 'steps' } });
    const t = influenceSetup([refusal, new Error('offline')]);
    assert.deepEqual(await t.rt.doFavour(a), { ok: false, error: 'steps' });
    assert.deepEqual(await t.rt.doFavour(a), { ok: false, error: 'request' });
    assert.deepEqual(await t.rt.doFavour(b), { ok: false, error: 'no favour' });
    assert.equal(t.api.calls.length, 2);
    t.rt.uninstall?.();
});

test('influence: one event per answer with the total and the newest id, sent once the view has the new number', async () => {
    const [a] = FIX.social.deduction.suspects;
    const raised = { find: true, moment: false, favour: 'done' };
    const block = { cost: { other: 1, self: 2 }, favour: 2, people: { [a]: { have: 4, raised, last: 'favour' } } };
    // two rows land at once: the global says 4 in one step, and the block names the newest
    const t = influenceSetup([{ case: serverCase({ favours: [a], influence: block }), facts: {}, effects: [], serverGlobals: { [`inf_${a}`]: 4 } }]);
    const seen = [];
    t.dispatcher.on('clue_influence_changed', () => seen.push([t.rt.topicClues().influence.people[a].have, t.rt.influenceOf(a).raised.find]));
    await t.rt.doFavour(a);
    assert.deepEqual(t.events, [{ suspect: a, from: 1, to: 4, delta: 3, why: 'favour' }]);
    assert.deepEqual(seen, [[4, true]]);
    assert.equal(t.rt.topicClues().influence.favour, 2);
    assert.equal(t.rt.topicClues().influence.people[a].last, 'favour');
    t.rt.uninstall?.();
});

test('influence: an ask spend carries why from the block; too little says need and have and moves nothing', async () => {
    const [a, b] = FIX.social.deduction.suspects;
    const block = { cost: { other: 1, self: 2 }, people: { [a]: { have: 0, raised: { find: false, moment: false, favour: 'open' }, last: `ask:${a}/${b}/hair` } } };
    const t = influenceSetup([
        { asked: true, heard: [], line: 'l', influence: { speaker: a, have: 0, spent: 1 }, case: serverCase({ influence: block }), serverGlobals: { [`inf_${a}`]: 0 } },
        { asked: false, reason: 'influence', need: 2, have: 0 }
    ]);
    await t.rt.ask({ speaker: a, about: b, topic: 'hair', channel: 'person' });
    assert.deepEqual(t.events, [{ suspect: a, from: 1, to: 0, delta: -1, why: `ask:${a}/${b}/hair` }]);
    assert.deepEqual(await t.rt.ask({ speaker: a, about: a, topic: 'hair', channel: 'person' }), { ok: false, reason: 'influence', need: 2, have: 0 });
    assert.equal(t.events.length, 1);
    assert.equal(t.toasts.length, 0);
    t.rt.uninstall?.();
});

test('influence: an answer that moves no number sends no event (people settled at go below)', async () => {
    const [a] = FIX.social.deduction.suspects;
    const block = { cost: { other: 1, self: 2 }, people: { [a]: { have: 1, raised: { find: false, moment: false, favour: 'open' }, last: null } } };
    const t = influenceSetup([{ counted: false, case: serverCase({ influence: block }) }]);
    await t.rt.moment('m1');
    assert.deepEqual(t.events, []);
    t.rt.uninstall?.();
});

test('favours: an entry without kind is the old errand, even when the case view lists quests', async () => {
    const [a] = FIX.social.deduction.suspects;
    const t = influenceSetup([{ case: serverCase({ favours: [a] }), facts: {}, effects: [] }]);
    delete window.gameScenario.social.deduction.favours[a].kind;
    const out = await t.rt.doFavour(a);
    assert.equal(out.ok, true);
    assert.deepEqual(t.api.calls.map((c) => c.route), ['favour']);
    assert.deepEqual(await t.rt.doFavour(a), { ok: false, reason: 'not offered' }); // the errand's own answer when done
    t.rt.uninstall?.();
});
