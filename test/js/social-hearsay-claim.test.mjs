// The hearsay branch of grantFact and claimCell: a talk-sourced fact the browser does not hold (the constant flag
// social.deduction.hearsayClaims, no intelFacts entry) is claimed once through deduction/fact with via npc; the
// answer writes the entry, one note and one Noted toast; a hearsay fact never counts as a cell.
// Run with: node test/js/social-hearsay-claim.test.mjs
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
// The real applyActions, on the same social-intel module, so the heard flag is carried by the code under test
const escapeUrl = dataUrl(read('utils/escape-html.js'));
const dashesUrl = dataUrl(read('utils/display-dashes.js'));
globalThis.window = {}; // apply-actions.js publishes itself on window at import
const { applyActions } = await import(dataUrl(read('systems/apply-actions.js')
    .split("'../utils/display-dashes.js'").join(`'${dashesUrl}'`)
    .split("'../utils/author-html.js'").join(`'${dataUrl(read('utils/author-html.js')
        .split("'./escape-html.js'").join(`'${escapeUrl}'`)
        .split("'./display-dashes.js'").join(`'${dashesUrl}'`))}'`)
    .split("'../utils/conditional-text.js'").join(`'${dataUrl(read('utils/conditional-text.js')
        .split("'./parse-literal.js'").join(`'${dataUrl(read('utils/parse-literal.js'))}'`))}'`)
    .split("'./global-writer.js'").join(`'${writerUrl}'`)
    .split("'./social-intel.js'").join(`'${intelUrl}'`)));
delete globalThis.window;
const { deductionStrings } = await import(stringsUrl);
const { default: Dispatcher } = await import(dataUrl(read('systems/npc-events.js')));
const keysAfter = Object.keys(globalThis).filter((k) => k !== '__dedSpy').sort().join();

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


// ---- hearsay claim ---------------------------------------------------------------------------------------
const HS = 'x_hs';
const HS_ENTRY = { text: 'Venn says Okafor owes a moneylender.', label: 'Venn on Okafor', hearsay: { suspect: 'ded_x', clue: 'debt', source: 'ded_y' } };
const CLAIM = { via: 'npc', id: 'n1' };

/** A runtime whose case carries the hearsayClaims flag (HS's entry held by the stub only; no id ships). Counts notes and Noted toasts. */
function hsSetup({ ids = true, cells = { [HS]: HS_ENTRY }, globals = {}, opts = {} } = {}) {
    const t = setup({ deduction: ids ? { hearsayClaims: true } : {}, globals, stub: { cells: { ...FIX.cells, ...cells } }, ...opts });
    t.notes = [];
    window.addNote = (title, text) => { t.notes.push({ title, text }); return { id: t.notes.length }; };
    window.applyActions = applyActions;
    t.noted = () => t.toasts.filter((a) => a[2] === 'Noted');
    return t;
}
const say = (npcId = 'n1') => intel.grantFact(HS, { source: 'ink', npcId }); // the #grant_fact an NPC's ink runs

test('hearsay (a): an unknown fact said in talk, with hearsayClaims, claims once through deduction/fact with via npc', async () => {
    const t = hsSetup();
    let pf;
    t.api.gate = () => { pf = clone(t.g[`ded_pf:${HS}`]); };
    assert.deepEqual(say(), { granted: false, pending: true, id: HS });
    await settle();
    assert.deepEqual(pf, CLAIM, 'ded_pf is saved before the request goes out');
    assert.equal(t.log.length, 1);
    assert.equal(t.log[0].route, 'fact');
    assert.deepEqual(t.log[0].body, { fact: HS, ...CLAIM });
    assert.equal(t.g[`ded_pf:${HS}`], undefined);
    assert.equal(t.g[`se_intel_${HS}`], true);
    t.rt.uninstall();
});

test('hearsay (b): the answer writes the entry, one note and one Noted toast, even when se_intel_ is already true', async () => {
    for (const globals of [{}, { [`se_intel_${HS}`]: true }]) {
        const t = hsSetup({ globals });
        say();
        await settle();
        assert.deepEqual(window.gameScenario.social.intelFacts[HS], HS_ENTRY, JSON.stringify(globals));
        assert.equal(t.notes.length, 1, `one note ${JSON.stringify(globals)}`);
        assert.equal(t.notes[0].text, HS_ENTRY.text);
        assert.equal(t.noted().length, 1, `one Noted toast ${JSON.stringify(globals)}`);
        assert.equal(t.noted()[0][0], HS_ENTRY.text, 'the toast shows the reported-speech text');
        assert.equal(t.g[`se_intel_${HS}`], true);
        t.rt.uninstall();
    }
});

test('hearsay (c): a second #grant_fact while in flight, or once it is held, adds no second note, toast or request', async () => {
    const t = hsSetup({ globals: { [`se_intel_${HS}`]: true } });
    const gate = deferred();
    t.api.gate = () => gate.p;
    say();
    await settle();
    assert.deepEqual(say(), { granted: false, pending: true, id: HS }, 'in flight');
    gate.resolve();
    await settle();
    assert.equal(t.log.length, 1, 'one request');
    assert.equal(t.notes.length, 1);
    assert.equal(t.noted().length, 1);
    assert.equal(say().granted, false, 'held');
    await settle();
    assert.equal(t.log.length, 1);
    assert.equal(t.notes.length, 1);
    assert.equal(t.noted().length, 1);
    t.rt.uninstall();
});

test('hearsay (d): a failed request keeps the ded_pf entry; the re-send after a reload grants it once', async () => {
    const t = hsSetup();
    t.stub.fail('fact', 503);
    say();
    await settle();
    assert.deepEqual(t.g[`ded_pf:${HS}`], CLAIM, 'kept');
    assert.equal(t.notes.length + t.noted().length, 0);
    assert.equal(window.gameScenario.social.intelFacts[HS], undefined);
    t.dispatcher.emit('game_loaded', {});
    await settle(20);
    assert.equal(t.log.length, 2);
    assert.deepEqual(t.log[1].body, { fact: HS, ...CLAIM });
    assert.equal(t.g[`ded_pf:${HS}`], undefined);
    assert.equal(t.notes.length, 1);
    assert.equal(t.noted().length, 1);
    t.dispatcher.emit('game_loaded', {});
    await settle(20);
    assert.equal(t.log.length, 2, 'nothing left to re-send');
    t.rt.uninstall();
    // a fresh page load: the saved entry is in the globals before the runtime installs
    const u = hsSetup({ globals: { [`ded_pf:${HS}`]: CLAIM, [`se_intel_${HS}`]: true } });
    u.dispatcher.emit('game_loaded', {});
    await settle(20);
    assert.deepEqual(u.log.map((l) => l.body), [{ fact: HS, ...CLAIM }]);
    assert.equal(u.g[`ded_pf:${HS}`], undefined);
    assert.equal(u.notes.length, 1);
    assert.equal(u.noted().length, 1);
    u.rt.uninstall();
});

test('hearsay (e): a refused claim clears the queue entry and shows no note and no toast', async () => {
    const t = hsSetup({ cells: {} }); // the stub holds no entry: granted false
    say();
    await settle();
    assert.equal(t.log.length, 1);
    assert.equal(t.g[`ded_pf:${HS}`], undefined, 'cleared');
    assert.equal(t.notes.length, 0);
    assert.equal(t.noted().length, 0);
    assert.equal(window.gameScenario.social.intelFacts[HS], undefined);
    t.rt.uninstall();
    // a refusal with the ink's global already true: still no note, no toast
    const u = hsSetup({ cells: {}, globals: { [`se_intel_${HS}`]: true } });
    say();
    await settle();
    assert.equal(u.g[`ded_pf:${HS}`], undefined);
    assert.equal(u.notes.length + u.noted().length, 0);
    u.rt.uninstall();
});

test('hearsay (f): a hearsay fact never appears in cell counts', () => {
    const intelFacts = { ...FIX.cells, [HS]: HS_ENTRY };
    const cells = realEval.cellsOf(FIX.social.deduction, intelFacts);
    assert.ok(!JSON.stringify(cells).includes(HS), 'cellsOf does not list it');
    assert.deepEqual(realEval.hearsayOf(FIX.social.deduction, intelFacts).map((h) => h.fact), [HS]);
    const held = Object.keys(FIX.cells).map((id) => id);
    const without = realEval.evaluateAll(held, FIX.social.deduction, FIX.cells);
    const withHs = realEval.evaluateAll([...held, HS], FIX.social.deduction, intelFacts);
    assert.deepEqual(withHs, without, 'holding it changes no evaluation');
    assert.equal(Object.prototype.hasOwnProperty.call(FIX.social.deduction.skeleton, HS), false, 'no skeleton row');
});

test('hearsay (g): without hearsayClaims an unknown id is Unknown fact, and an entry already held takes the old flip-only path', async () => {
    const t = hsSetup({ ids: null });
    assert.deepEqual(say(), { granted: false, id: HS });
    await settle();
    assert.equal(t.log.length, 0, 'no request');
    assert.equal(t.g[`ded_pf:${HS}`], undefined);
    assert.equal(t.g[`se_intel_${HS}`], undefined);
    // a held entry (old save or plain scenario): the first grant flips the global and notes once, the repeat does nothing
    window.gameScenario.social.intelFacts[HS] = clone(HS_ENTRY);
    assert.equal(say().granted, true);
    assert.equal(t.notes.length, 1);
    assert.equal(say().granted, false);
    assert.equal(t.notes.length, 1);
    assert.equal(t.log.length, 0);
    // an entry held with its global already true, and no hearsayClaims: nothing runs
    const u = hsSetup({ ids: null, globals: { [`se_intel_${HS}`]: true } });
    window.gameScenario.social.intelFacts[HS] = clone(HS_ENTRY);
    assert.equal(say().granted, false);
    assert.equal(u.notes.length, 0);
    t.rt.uninstall();
    u.rt.uninstall();
});

test('hearsay (h): a refusal shows nothing, warns once naming the id, and queues nothing that retries', async () => {
    const warns = [];
    const orig = console.warn;
    console.warn = (...a) => warns.push(a);
    try {
        const t = hsSetup({ cells: {}, globals: { [`se_intel_${HS}`]: true } });
        say();
        await settle();
        assert.equal(t.log.length, 1);
        assert.equal(warns.length, 1, 'one warning');
        assert.ok(JSON.stringify(warns[0]).includes(HS), 'it names the id');
        assert.equal(t.toasts.length, 0, 'no toast or error shown');
        assert.equal(t.notes.length, 0);
        assert.equal(t.g[`ded_pf:${HS}`], undefined, 'nothing queued');
        // not this session, not after a reload, not after a later sync
        t.dispatcher.emit('game_loaded', {});
        window.dispatch('break-escape:sync-ok');
        await settle(20);
        assert.equal(t.log.length, 1, 'no retry');
        assert.equal(warns.length, 1);
        t.rt.uninstall();
        // a refused 4xx answer (an error status the queue does not keep) clears it the same way
        const u = hsSetup();
        u.stub.fail('fact', 404);
        say();
        await settle();
        assert.equal(u.g[`ded_pf:${HS}`], undefined);
        assert.equal(u.toasts.length, 0);
        u.dispatcher.emit('game_loaded', {});
        await settle(20);
        assert.equal(u.log.length, 1);
        u.rt.uninstall();
    } finally {
        console.warn = orig;
    }
});

test('hearsay (i): with the flag, only a talk source claims; any other source stays Unknown fact with no request', async () => {
    const t = hsSetup();
    for (const opts of [{ source: 'osint' }, { source: 'mail' }, { source: 'object_interact', objectId: 'o1' }, { source: 'timer:t1' }, { source: 'event_mapping' }, { source: 'ink' }]) {
        assert.deepEqual(intel.grantFact(HS, opts), { granted: false, id: HS }, JSON.stringify(opts));
    }
    await settle();
    assert.equal(t.log.length, 0);
    assert.equal(t.notes.length + t.noted().length, 0);
    t.rt.uninstall();
});

test('hearsay (j): no hearsay id ships in the scenario before the claim', () => {
    const t = hsSetup();
    const before = JSON.stringify(window.gameScenario);
    assert.ok(!before.includes(`"${HS}"`), 'no id in the scenario the browser holds');
    assert.ok(!before.includes(HS_ENTRY.text));
    t.rt.uninstall();
});

test('hearsay (k): a withheld cell whose global is already true is not claimed as hearsay, flag or no flag', async () => {
    const cell = Object.keys(FIX.social.deduction.skeleton)[0];
    const t = hsSetup({ globals: { [`se_intel_${cell}`]: true } });
    delete window.gameScenario.social.intelFacts[cell];
    const warns = [];
    const orig = console.warn;
    console.warn = (...a) => warns.push(a.join(' '));
    try {
        assert.deepEqual(intel.grantFact(cell, { source: 'ink', npcId: 'n1' }), { granted: false, id: cell });
        await settle();
    } finally {
        console.warn = orig;
    }
    assert.equal(t.log.length, 0, 'no request');
    assert.equal(t.g[`ded_pf:${cell}`], undefined, 'nothing queued');
    assert.ok(warns.some((w) => w.includes(`Unknown fact "${cell}"`)), 'the old warning');
    t.rt.uninstall();
});
