// m08 debrief hold follow-ups: the Intel Board ("How the case stood") must show before the closing debrief,
// after a reload too. The real ending check (systems/ending-check.js), the real deduction runtime and the real
// NPCManager mapping path, with a stubbed board launch.
//
// Gap 1: a reload between lock-in and the board. The runtime relaunches the board on game_loaded after an idle
// wait, but the reload's first room_entered fires the debrief's room-entry backstop first, and the debrief chat
// closes any board. The runtime now registers a gate with the ending check (only when holdDebriefUntil is set):
// an endingCheck mapping that would open the debrief waits until the board has been shown and closed.
// Gap 3: a debrief board the player opened and left before the fate was decided ran Finish, so the board never
// came back after the fate and the debrief waited for the next room entry. Finish is now refused while held.
// Run with: node test/js/deduction-debrief-gate.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';
import { rubySync } from './helpers/ruby-preload.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const sys = join(js, 'systems');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (p) => readFileSync(join(js, p), 'utf8');
const FX = JSON.parse(readFileSync(join(here, 'fixtures/social_deduction/runtime-B.json'), 'utf8'));
const { createRouteStub } = await import('./fixtures/social_deduction/route-stub.mjs');

['log', 'info', 'debug'].forEach((k) => { console[k] = () => {}; });
globalThis.window = { gameState: { globalVariables: {} } };

// The ending check: the real module (it sets window.endingCheck at import)
const EC = await import(pathToFileURL(join(sys, 'ending-check.js')).href);
const EC_API = window.endingCheck;

// The runtime, through data URLs (its sibling imports are plain .js)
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
const { default: Dispatcher } = await import(dataUrl(read('systems/npc-events.js')));

// NPCManager, from a copy kept under the repo's gitignored tmp/ (never the OS temp dir)
const dir = join(root, 'tmp', 'test-js-deduction-debrief-gate');
mkdirSync(dir, { recursive: true });
// Written aside and renamed into place: copies of this test running at once must never import a half-written file
const put = (name, text) => { const part = join(dir, `${name}.${process.pid}`); writeFileSync(part, text); renameSync(part, join(dir, name)); };
put('npc-los.mjs', readFileSync(join(sys, 'npc-los.js'), 'utf8'));
put('talk-busy.mjs', readFileSync(join(sys, 'talk-busy.js'), 'utf8'));
put('timed-text-hold.mjs', readFileSync(join(sys, 'timed-text-hold.js'), 'utf8'));
put('phone-chat-speaker.mjs', readFileSync(join(sys, '../minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
put('npc-manager.mjs',
    readFileSync(join(sys, 'npc-manager.js'), 'utf8').replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
        .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'")
        .replace("'../utils/parse-literal.js'", `'${pathToFileURL(join(js, 'utils/parse-literal.js')).href}'`));
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);

const clone = (v) => JSON.parse(JSON.stringify(v));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const FAST = { pollMs: 5, idleMs: 20, finishRetryMs: 40, creditsWaitMs: 10 };
const HOLD = { holdDebriefUntil: ['fate_decided'] };
// A loaded machine stalls timers, so nothing here assumes work is done after a set time.
const LIMIT_MS = 20000;
/** Poll until `cond` holds; fails after LIMIT_MS. */
async function until(cond, what) {
    const end = performance.now() + LIMIT_MS;
    while (!cond()) {
        assert.ok(performance.now() < end, `timed out waiting for ${what}`);
        await wait(FAST.pollMs);
    }
}
/** For "nothing happens": `n` timer turns in a row, so the runtime's own poll chain gets its turns too, stall or no stall. */
async function polls(n = 30) { for (let i = 0; i < n; i++) await wait(FAST.pollMs); }
/** The board has launched, and the pollers watching it have had time to see it. */
async function boardUp(t) { await until(() => t.launches.length >= 1, 'the board'); await polls(); }
/** The debrief has opened; a few more turns so that a second one would show. */
async function debriefRun(t) { await until(() => t.runs.length >= 1, 'the debrief'); await polls(); }
/** Date.now() that the test can move on, for the runtime's elapsed-time limits. */
function fakeClock() {
    const real = Date.now;
    let offset = 0;
    Date.now = () => real() + offset;
    return { advance: (ms) => { offset += ms; }, restore: () => { Date.now = real; } };
}

/**
 * A reload of an m08-shaped game: `kase` is the saved case view, `globals` the saved globals. The board launch is
 * stubbed: it makes a deduction board the current minigame; closeBoard() closes it the way the view does (the
 * scene closes, leaving() runs Finish) and emits the board's minigame_completed.
 */
function setup({ kase, globals = {}, deduction = HOLD, opts = {}, launch = 'board' } = {}) {
    EC._resetEndingCheck();
    const scenario = clone({ social: FX.social, deductionCase: kase, deductionReveal: { suspects: {}, notes: [], favours: {}, closingLine: 'Done.', facts: FX.cells } });
    Object.assign(scenario.social.deduction, deduction || {});
    const dispatcher = new Dispatcher();
    const fw = { currentMinigame: null };
    const runs = [];
    const g = new Proxy({ ...globals }, { set(t, k, v) { if (k === 'start_debrief_cutscene' && v === true) runs.push(k); t[k] = v; return true; } });
    globalThis.document = undefined;
    delete globalThis.document;
    globalThis.window = {
        gameState: { globalVariables: g },
        gameScenario: scenario,
        eventDispatcher: dispatcher,
        endingCheck: EC_API,
        gameAlert: () => {},
        MinigameFramework: fw,
        player: { disableMovement: false },
        addEventListener() {}, removeEventListener() {},
        stateSync: { nextClientTs: () => 1, applyServerWrites() {}, sync() {}, async syncConfirmed() { return true; } },
        async applyActions() {}
    };
    const stub = createRouteStub({ suspects: FX.social.deduction.suspects, cells: FX.cells, case: kase, reveal: scenario.deductionReveal });
    const log = [];
    const knobs = { failFinish: false };
    const api = { async post(endpoint, body) {
        const route = endpoint.split('/').pop();
        log.push({ route, body: clone(body) });
        if (route === 'finish' && knobs.failFinish) { const err = new Error('stub down'); err.status = 500; throw err; }
        const { status, body: json } = stub.handle(route, body);
        if (status >= 200 && status < 300) return json;
        const err = new Error('stub'); err.status = status; err.body = json; throw err;
    } };
    const launches = [];
    let board = null;
    const loads = [];
    const loadRegistry = async () => {
        loads.push(1);
        if (launch === 'fail') throw new Error('registry failed to load');
        return { startRegisteredMinigame: (...a) => { launches.push(a); board = { mode: 'deduction', showView() {} }; fw.currentMinigame = board; return true; } };
    };
    const rt = RT.installDeductionRuntime({ scenario, dispatcher, api, verdictLimitMs: 200, ...FAST, loadRegistry, ...opts });
    const mgr = new NPCManager(dispatcher, null);
    mgr.npcs.set('closing_debrief', { id: 'closing_debrief', npcType: 'person', currentKnot: 'start' });
    // The debrief openers: a room-entry backstop and the board's own close (no conversation: the global shows a run)
    // (m08's BASE, cut down: the fate decided and the debrief not started)
    const BASE = 'globalVars.fate_decided === true && globalVars.start_debrief_cutscene !== true';
    const roomEntry = { handlerIndex: 0, once: true, cooldown: 0, endingCheck: true, setGlobal: { start_debrief_cutscene: true }, condition: BASE };
    const boardClose = { handlerIndex: 1, once: true, cooldown: 0, endingCheck: true, setGlobal: { start_debrief_cutscene: true },
        condition: `${BASE} && data.minigameName === 'IntelBoardMinigame'` };
    const enterRoom = (room = 'main_lobby') => mgr._handleEventMapping('closing_debrief', `room_entered:${room}`, roomEntry, { roomId: room });
    // The real order (deduction-view.js): the scene closes and emits minigame_completed, then cleanup runs Finish,
    // all in one task.
    async function closeBoard(mapping = boardClose) {
        assert.ok(fw.currentMinigame, 'a board is open');
        fw.currentMinigame = null;
        mgr._handleEventMapping('closing_debrief', 'minigame_completed', mapping, { minigameName: 'IntelBoardMinigame', success: true });
        return rt.finishDebrief();
    }
    return { rt, mgr, g, fw, runs, launches, loads, log, dispatcher, enterRoom, closeBoard, roomEntry, boardClose, knobs, stub };
}

// m08's own debrief openers, from the rendered scenario (conditions are used, never printed)
const hasRuby = rubySync(['--version']).status === 0;
let openers = null;
function m08Openers() {
    if (openers) return openers;
    const script = `require 'json'; require ${JSON.stringify(join(root, 'lib/break_escape/scenario_binding'))}
      puts BreakEscape::ScenarioBinding.render(File.read(${JSON.stringify(join(root, 'scenarios/m08_the_mole/scenario.json.erb'))}), {})`;
    const r = rubySync(['-e', script], { encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }, maxBuffer: 64 * 1024 * 1024 });
    assert.equal(r.status, 0, 'm08 renders');
    const npc = Object.values(JSON.parse(r.stdout).rooms).flatMap((room) => room.npcs || []).find((n) => n.id === 'closing_debrief');
    const pick = (pattern) => {
        const i = npc.eventMappings.findIndex((m) => m.eventPattern === pattern && m.setGlobal?.start_debrief_cutscene === true);
        assert.ok(i >= 0, `an opener for ${pattern}`);
        const m = npc.eventMappings[i];
        return { handlerIndex: i, once: m.onceOnly === true, cooldown: 0, endingCheck: m.endingCheck === true, setGlobal: m.setGlobal, condition: m.condition };
    };
    openers = { boardClose: pick('minigame_completed'), roomEntry: pick('room_entered:main_lobby') };
    return openers;
}

const M08_GLOBALS = { fate_decided: true, flag1_submitted: true, flag2_submitted: true, flag3_submitted: true,
    flag4_submitted: true, debrief_played: false, start_debrief_cutscene: false, deduction_closed: true };

/** An m08 game with one optional objective open and a page for the ending question. `asked` counts questions. */
function withOptional(setupArgs = {}) {
    const t = setup({ kase: { ...lockedIn }, globals: { ...M08_GLOBALS }, ...setupArgs });
    const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
    globalThis.document = dom.window.document;
    window.objectivesManager = {
        aims: [{ aimId: 'a', status: 'active', tasks: [{ taskId: 'side', title: 'A side job', optional: true, status: 'active' }] }],
        addListener() {}, notifyListeners() {}
    };
    t.asked = 0;
    const append = dom.window.document.body.appendChild.bind(dom.window.document.body);
    dom.window.document.body.appendChild = (n) => { if (n.id === EC.ENDING_CHECK_ID) t.asked += 1; return append(n); };
    t.answer = (which) => dom.window.document.getElementById(`ending-check-${which}`).click();
    t.open = () => !!dom.window.document.getElementById(EC.ENDING_CHECK_ID);
    return t;
}
const done = (t) => { t.rt.uninstall(); EC._resetEndingCheck(); delete globalThis.document; };

// Both routes to the gate: the board's own close (a board opened by hand) and a room entry after a reload
const ROUTES = {
    async boardClose(t) {
        t.fw.currentMinigame = { mode: 'deduction', showView() {} };
        return { fin: t.closeBoard(m08Openers().boardClose), boards: 0 };
    },
    async roomEntry(t) {
        t.dispatcher.emit('game_loaded', {});
        t.mgr._handleEventMapping('closing_debrief', 'room_entered:main_lobby', m08Openers().roomEntry, { roomId: 'main_lobby' });
        await boardUp(t);
        assert.equal(t.launches.length, 1, 'the board shows first');
        assert.equal(t.asked, 0, 'no question over the board');
        return { fin: t.closeBoard(m08Openers().boardClose), boards: 1 };
    }
};

for (const [route, go] of Object.entries(ROUTES)) {
    for (const speed of ['at once', 'after a pause']) {
        test(`m08 ${route}, optional open, Keep going ${speed}: one question, held, reachable, one board`, { skip: !hasRuby }, async () => {
            const t = withOptional();
            const { fin, boards } = await go(t);
            if (speed === 'after a pause') await wait(40);
            assert.equal(t.open(), true, 'Finish asks');
            t.answer('keep');
            assert.equal((await fin).reason, 'keep going');
            await polls();
            assert.equal(t.asked, 1, 'asked once');
            assert.deepEqual(t.runs, [], 'no debrief');
            assert.equal(EC_API.hasHeld(), true, 'the panel can still end it');
            assert.equal(t.launches.length, boards, 'no second board');
            EC_API.endHeld();
            await debriefRun(t);
            assert.deepEqual(t.runs, ['start_debrief_cutscene'], 'End the mission opens the debrief once');
            assert.equal(t.launches.length, boards);
            done(t);
        });

        test(`m08 ${route}, optional open, End now ${speed}: one question, one debrief`, { skip: !hasRuby }, async () => {
            const t = withOptional();
            const { fin, boards } = await go(t);
            if (speed === 'after a pause') await wait(40);
            t.answer('end');
            assert.deepEqual(await fin, { ok: true, settled: true });
            await debriefRun(t);
            assert.equal(t.asked, 1, 'asked once');
            assert.deepEqual(t.runs, ['start_debrief_cutscene']);
            assert.equal(t.launches.length, boards, 'no extra board on a finished case');
            assert.equal(EC_API.hasHeld(), false, 'nothing was held on a first-time End now');
            done(t);
        });
    }
}

/** "Keep going" on the first Finish, then the player opens the case file and finishes it again. */
async function keptThenFinishAgain(route) {
    const t = withOptional();
    const { fin } = await ROUTES[route](t);
    t.answer('keep');
    await fin;
    await polls();
    assert.equal(EC_API.hasHeld(), true, 'held after Keep going');
    t.again = () => {
        t.fw.currentMinigame = { mode: 'deduction', showView() {} };
        return t.closeBoard(m08Openers().boardClose);
    };
    return t;
}

for (const route of Object.keys(ROUTES)) {
    test(`m08 ${route}, Keep going then End now on a second Finish: the held ending runs once, no further question`, { skip: !hasRuby }, async () => {
        const t = await keptThenFinishAgain(route);
        const fin = t.again();
        t.answer('end');
        assert.deepEqual(await fin, { ok: true, settled: true });
        await debriefRun(t);
        assert.deepEqual(t.runs, ['start_debrief_cutscene']);
        assert.equal(t.asked, 2, 'one question per Finish press, none after End now');
        assert.equal(t.open(), false);
        assert.equal(EC_API.hasHeld(), false);
        done(t);
    });
}

for (const [how, breakIt] of [['errors', (t) => { t.knobs.failFinish = true; }], ['is refused', (t) => { t.g.fate_decided = false; }]]) {
    test(`m08: a second Finish that ${how} releases no held ending`, { skip: !hasRuby }, async () => {
        const t = await keptThenFinishAgain('boardClose');
        breakIt(t);
        const fin = t.again();
        if (t.open()) t.answer('end');
        assert.equal((await fin).ok, false);
        await polls();
        assert.deepEqual(t.runs, []);
        assert.equal(EC_API.hasHeld(), true, 'still held');
        done(t);
    });
}

/** m08's real case (`finishEnds: false`): the board finishes, then the debrief's own question is answered "Keep going". */
async function finishedThenKept() {
    const t = withOptional({ kase: { ...lockedIn, finishEnds: false } });
    const { fin } = await ROUTES.boardClose(t);
    assert.deepEqual(await fin, { ok: true, settled: true });
    await until(() => t.open(), 'the question');
    assert.equal(t.open(), true, 'the debrief asks once the board has finished');
    t.answer('keep');
    await until(() => EC_API.hasHeld(), 'the held ending');
    await polls();
    assert.equal(EC_API.hasHeld(), true);
    assert.equal(t.rt.case.finished, true);
    return t;
}
/** The board on the finished debrief, left by `leave(board)`. */
async function reread(t, leave) {
    const { DeductionBoard } = await import(pathToFileURL(join(js, 'minigames/intel-board/deduction-view.js')).href);
    const board = Object.create(DeductionBoard.prototype, Object.fromEntries(
        Object.entries({ view: 'debrief', runtime: t.rt, scene: { close() {} }, caseView: () => t.rt.case })
            .map(([k, value]) => [k, { value, writable: true }])));
    leave(board);
    await polls();
}

test('m08: Finish on a finished debrief with an ending held asks again; End now opens the debrief once', { skip: !hasRuby }, async () => {
    const t = await finishedThenKept();
    await reread(t, (b) => b.finish({ pressed: true }));
    assert.equal(t.open(), true, 'Finish asks');
    t.answer('keep');
    await polls();
    assert.deepEqual(t.runs, [], 'Keep going still holds it');
    assert.equal(EC_API.hasHeld(), true);
    await reread(t, (b) => b.finish({ pressed: true }));
    t.answer('end');
    await debriefRun(t);
    assert.deepEqual(t.runs, ['start_debrief_cutscene']);
    assert.equal(EC_API.hasHeld(), false);
    assert.equal(t.asked, 3);
    done(t);
});

test('m08: closing a finished debrief with X or Esc asks nothing, and neither does Finish with no ending held', { skip: !hasRuby }, async () => {
    const t = await finishedThenKept();
    await reread(t, (b) => b.requestClose());
    assert.equal(t.open(), false, 'the X only closes it');
    assert.equal(EC_API.hasHeld(), true);
    EC_API.endHeld();
    await debriefRun(t);
    await reread(t, (b) => b.finish({ pressed: true }));
    assert.equal(t.open(), false);
    assert.deepEqual(t.runs, ['start_debrief_cutscene']);
    done(t);
});

/** A Finish that never returns must not leave the test hanging. */
const settles = (p, ms = LIMIT_MS) => Promise.race([p, wait(ms).then(() => 'still pending')]);
const assertStopped = (t, out, said) => {
    assert.deepEqual(out, { ok: false, reason: 'request' });
    assert.equal(window.player.disableMovement, false, 'the player is not held');
    assert.equal(t.rt.case.finished, false);
    assert.ok(said.includes('The case file could not be closed yet. Open the case file to try again.'));
};

test('a state sync that hangs ends Finish within the limit; its late answer finishes nothing', async () => {
    const t = setup({ kase: { ...lockedIn }, globals: { fate_decided: true }, opts: { finishLimitMs: 40 } });
    let release;
    window.stateSync.syncConfirmed = () => new Promise((r) => { release = r; });
    const said = [];
    window.gameAlert = (m) => said.push(m);
    assertStopped(t, await settles(t.rt.finishDebrief()), said);
    await boardUp(t);
    assert.equal(t.launches.length, 1, 'the case file comes back');
    release(true);
    await polls();
    assert.equal(t.log.filter((l) => l.route === 'finish').length, 0, 'no finish sent behind the player\'s back');
    assert.equal(t.rt.case.finished, false);
    t.rt.uninstall();
});

test('a finish request that hangs is aborted at the limit', async () => {
    let stub;
    let aborted = 0;
    const loadApiClient = async () => ({ ApiClient: { post(endpoint, body, { signal } = {}) {
        const route = endpoint.split('/').pop();
        if (route !== 'finish') return Promise.resolve(stub.handle(route, body).body);
        return new Promise((_, reject) => signal?.addEventListener('abort', () => { aborted += 1; reject(signal.reason); }));
    } } });
    const t = setup({ kase: { ...lockedIn }, globals: { fate_decided: true }, opts: { api: null, loadApiClient, finishLimitMs: 40 } });
    stub = t.stub;
    const said = [];
    window.gameAlert = (m) => said.push(m);
    assertStopped(t, await settles(t.rt.finishDebrief()), said);
    assert.equal(aborted, 1, 'the request itself was aborted');
    t.rt.uninstall();
});

test('a Finish that ends the mission and gets no answer says "not saved", retries itself and finishes once', async () => {
    const t = setup({ kase: { ...lockedIn }, globals: { fate_decided: true } });
    let waiting = null;
    let tryNow;
    let cleared = 0;
    window.objectivesManager = { watchUnsavedResult: (w, go) => { waiting = w; tryNow = go; }, clearUnsavedResult: () => { cleared++; } };
    const said = [];
    window.gameAlert = (m) => said.push(m);
    t.knobs.failFinish = true;
    assert.deepEqual(await t.rt.finishDebrief(), { ok: false, reason: 'request' });
    assert.equal(waiting(), true, 'still claimed while it is being retried');
    assert.deepEqual(said, [], 'no "could not be closed" beside the box');
    await until(() => t.log.filter((l) => l.route === 'finish').length >= 2, 'its own retry');
    await tryNow();
    t.knobs.failFinish = false;
    await until(() => t.rt.case.finished === true, 'finished');
    const sent = t.log.filter((l) => l.route === 'finish').length;
    await polls();
    assert.equal(t.log.filter((l) => l.route === 'finish').length, sent, 'nothing more is sent');
    assert.equal(waiting(), false);
    assert.equal(cleared, 1);
    t.rt.uninstall();
});

test('"Try again" on a hung Finish aborts it and sends another at once', async () => {
    let stub;
    let tryNow;
    let sends = 0;
    const loadApiClient = async () => ({ ApiClient: { post(endpoint, body, { signal } = {}) {
        const route = endpoint.split('/').pop();
        if (route !== 'finish' || ++sends > 1) return Promise.resolve(stub.handle(route, body).body);
        return new Promise((_, reject) => signal?.addEventListener('abort', () => reject(signal.reason)));
    } } });
    const t = setup({ kase: { ...lockedIn }, globals: { fate_decided: true }, opts: { api: null, loadApiClient, finishLimitMs: 5000 } });
    stub = t.stub;
    window.objectivesManager = { watchUnsavedResult: (w, go) => { tryNow = go; }, clearUnsavedResult() {} };
    const first = t.rt.finishDebrief();
    await until(() => sends === 1, 'the hung request');
    await tryNow();
    await first;
    await until(() => t.rt.case.finished === true, 'finished');
    assert.equal(sends, 2);
    t.rt.uninstall();
});

test('a launch already waiting when Finish starts puts up no board', async () => {
    for (const which of ['keep', 'end']) {
        const t = withOptional();
        assert.equal(t.rt.openDebrief(), true, 'a launch is waiting for idle');
        t.fw.currentMinigame = { mode: 'deduction', showView() {} };
        const fin = t.closeBoard();
        t.answer(which);
        await fin;
        await until(() => t.loads.length >= 1, 'the waiting launch to reach the registry');
        await polls();
        assert.equal(t.launches.length, 0, which);
        done(t);
    }
});

test('a refused Finish says why, and the scenario can reword it', async () => {
    for (const [strings, line] of [[undefined, "Not yet. There's something to settle first."], [{ toastFinishHeld: 'Hold on.' }, 'Hold on.']]) {
        const t = setup({ kase: { ...lockedIn }, globals: { fate_decided: false }, deduction: { ...HOLD, ...(strings && { strings }) } });
        const said = [];
        window.gameAlert = (...a) => said.push(a[0]);
        await t.rt.finishDebrief();
        assert.deepEqual(said, [line]);
        t.rt.uninstall();
    }
});

const lockedIn = { closed: true, disclosed: true, retry: 'none', finished: false };

test('the "could not be closed" toast goes stale when another Finish starts', async () => {
    const t = setup({ kase: { ...lockedIn }, globals: { fate_decided: true } });
    const said = [];
    window.gameAlert = (...a) => said.push(a);
    t.knobs.failFinish = true;
    await t.rt.finishDebrief();
    const stopped = said.find((a) => a[0] === 'The case file could not be closed yet. Open the case file to try again.');
    assert.ok(stopped);
    const { staleIf } = stopped[4];
    assert.equal(staleIf(), false, 'still true of the Finish it answers');
    await t.rt.finishDebrief();
    assert.equal(staleIf(), true, 'a held copy is dropped, not shown after the next Finish');
    t.rt.uninstall();
});
const decide = (t) => {
    t.g.fate_decided = true;
    t.dispatcher.emit('global_variable_changed:fate_decided', { name: 'fate_decided', value: true, oldValue: false });
};

test('gap 1: a reload after lock-in shows the board, then the debrief; the room-entry backstop waits for the board', async () => {
    const t = setup({ kase: { ...lockedIn }, globals: { fate_decided: true } });
    t.dispatcher.emit('game_loaded', {});
    t.enterRoom('main_lobby'); // the reload's first update tick
    assert.deepEqual(t.runs, [], 'the debrief does not start before the board');
    await boardUp(t);
    assert.equal(t.launches.length, 1, 'the board launched once');
    assert.deepEqual(t.runs, [], 'still no debrief while the board is open');
    const fin = await t.closeBoard();
    assert.deepEqual(fin, { ok: true, settled: true }, 'Finish goes through while the gate waits (it is not asked to wait on itself)');
    await debriefRun(t);
    assert.equal(t.rt.case.finished, true);
    assert.deepEqual(t.runs, ['start_debrief_cutscene'], 'the debrief starts once, after the board');
    assert.equal(t.log.filter((l) => l.route === 'finish').length, 1);
    t.rt.uninstall();
});

test('gap 1: the board-close sibling that fires during the gate stands down and holds nothing (no saved trigger)', async () => {
    const t = setup({ kase: { ...lockedIn }, globals: { fate_decided: true } });
    t.enterRoom('main_lobby');
    await boardUp(t);
    await t.closeBoard();
    // Before the gate releases its owner, the sibling must not have run the debrief on its own
    assert.ok(t.runs.length <= 1);
    await debriefRun(t);
    assert.deepEqual(t.runs, ['start_debrief_cutscene'], 'exactly one debrief');
    const saved = t.mgr.exportTriggeredEvents();
    assert.equal(Object.keys(saved).some((k) => k.includes('minigame_completed')), false, 'the stood-down sibling is not saved as fired');
    assert.equal(t.mgr._delayedMappings?.size ?? 0, 0, 'nothing left pending in the manager');
    assert.equal(EC_API.needsAnswer(), false, 'the gate is spent: nothing asks any more');
    t.rt.uninstall();
});

test('gap 1: a reload after the board (case finished) goes straight to the debrief, no board', async () => {
    const t = setup({ kase: { ...lockedIn, finished: true }, globals: { fate_decided: true } });
    t.dispatcher.emit('game_loaded', {});
    assert.equal(EC_API.needsAnswer(), false);
    t.enterRoom('main_lobby');
    await until(() => t.runs.length >= 1, 'the debrief');
    assert.deepEqual(t.runs, ['start_debrief_cutscene'], 'the debrief at once');
    await polls();
    assert.equal(t.launches.length, 0, 'the board is not shown again');
    t.rt.uninstall();
});

test('gap 1: a reload before lock-in shows neither (no board, the gate is not due)', async () => {
    const t = setup({ kase: { closed: false, disclosed: false, retry: 'none', finished: false }, globals: { fate_decided: false } });
    t.dispatcher.emit('game_loaded', {});
    await polls();
    assert.equal(t.launches.length, 0, 'no board');
    assert.equal(EC_API.needsAnswer(), false, 'no gate before the case closes');
    t.rt.uninstall();
});

test('no hold configured: no gate; the mapping runs at once and game_loaded launches the board as before', async () => {
    const t = setup({ kase: { ...lockedIn }, deduction: null, globals: { fate_decided: true } });
    assert.equal(t.rt.debriefHeld(), false);
    assert.equal(EC_API.needsAnswer(), false, 'no gate registered');
    t.dispatcher.emit('game_loaded', {});
    t.enterRoom('main_lobby');
    await until(() => t.runs.length >= 1, 'the debrief');
    assert.deepEqual(t.runs, ['start_debrief_cutscene'], 'unchanged: the mapping is not held');
    await boardUp(t);
    assert.equal(t.launches.length, 1, 'unchanged: the reload still launches the board');
    t.rt.uninstall();
});

test('uninstall clears the gate', async () => {
    const t = setup({ kase: { ...lockedIn }, globals: { fate_decided: true } });
    assert.equal(EC_API.needsAnswer(), true, 'due after lock-in');
    t.rt.uninstall();
    assert.equal(EC_API.needsAnswer(), false);
});

test('the gate never blocks for good: a board that cannot launch lets the debrief go ahead', async () => {
    const t = setup({ kase: { ...lockedIn }, globals: { fate_decided: true }, launch: 'fail' });
    t.enterRoom('main_lobby');
    await debriefRun(t);
    assert.equal(t.launches.length, 0);
    assert.deepEqual(t.runs, ['start_debrief_cutscene'], 'the debrief comes in the end');
    t.rt.uninstall();
});

test('the gate never blocks for good: a minigame that never closes, or a knockout, gives up after gateWaitMs', async () => {
    const clock = fakeClock();
    try {
    const t = setup({ kase: { ...lockedIn }, globals: { fate_decided: true }, opts: { gateWaitMs: 600000 } });
    t.fw.currentMinigame = { mode: 'lockpick' }; // stuck open: the board never gets its idle second
    t.enterRoom('main_lobby');
    await polls();
    assert.deepEqual(t.runs, []);
    clock.advance(600000);
    await debriefRun(t);
    assert.deepEqual(t.runs, ['start_debrief_cutscene'], 'the debrief after the cap');
    assert.equal(EC_API.needsAnswer(), false, 'spent: it does not ask again');
    t.rt.uninstall();
    } finally { clock.restore(); }
});

test('the gate never blocks for good: the mission concluding during the gate releases it', async () => {
    let over = false;
    const t = setup({ kase: { ...lockedIn }, globals: { fate_decided: true }, opts: { gateWaitMs: 600000 } });
    window.BondVisualiser = { isOpen: () => false, isMissionOver: () => over };
    t.fw.currentMinigame = { mode: 'lockpick' };
    t.enterRoom('main_lobby');
    await polls();
    assert.deepEqual(t.runs, []);
    over = true;
    t.dispatcher.emit('mission_concluded', {});
    await debriefRun(t);
    assert.deepEqual(t.runs, ['start_debrief_cutscene']);
    t.rt.uninstall();
});

for (const [how, run] of [['throws', () => { throw new Error('boom'); }], ['rejects', () => Promise.reject(new Error('boom'))]]) {
    test(`the gate never blocks for good: a run that ${how} still opens the debrief`, async () => {
        const t = setup({ kase: { ...lockedIn }, globals: { fate_decided: true } });
        let due = true;
        EC_API.setGate({ due: () => due, run: () => { due = false; return run(); } });
        const warn = console.warn;
        console.warn = () => {};
        try {
            t.enterRoom('main_lobby');
            await debriefRun(t);
        } finally { console.warn = warn; }
        assert.deepEqual(t.runs, ['start_debrief_cutscene']);
        assert.equal(EC_API.needsAnswer(), false, 'no gate run left pending');
        t.rt.uninstall();
    });
}

test('the gate never blocks for good: uninstall during a running gate lets the debrief go ahead', async () => {
    const t = setup({ kase: { ...lockedIn }, globals: { fate_decided: true }, opts: { gateWaitMs: 600000 } });
    t.fw.currentMinigame = { mode: 'lockpick' };
    t.enterRoom('main_lobby');
    await polls();
    assert.deepEqual(t.runs, []);
    t.rt.uninstall();
    await debriefRun(t);
    assert.deepEqual(t.runs, ['start_debrief_cutscene']);
    assert.equal(EC_API.needsAnswer(), false);
});

test('gap 3: lock-in on an already open board parks nothing, yet an early look still brings the board back', async () => {
    const t = setup({ kase: { ...lockedIn }, globals: { fate_decided: false } });
    t.fw.currentMinigame = { mode: 'deduction', showView() {} };
    assert.equal(t.rt.debriefWaitingOnHold(), false);
    const early = await t.closeBoard();
    assert.equal(early.reason, 'held');
    decide(t);
    await boardUp(t);
    assert.equal(t.launches.length, 1, 'the board comes back after the fate');
    t.rt.uninstall();
});

test('other ending callers are not gated: a chat choice or the credits go on as before', async () => {
    const t = setup({ kase: { ...lockedIn }, globals: { fate_decided: true } });
    assert.equal(await EC_API.confirm({ reason: 'choice' }), true, 'a choice is not held by the board');
    assert.equal(await EC_API.confirm({ reason: 'credits' }), true);
    assert.equal(t.launches.length, 0, 'and they launch nothing');
    t.rt.uninstall();
});

test('gap 3: a debrief board left before the fate does not Finish; the fate brings the board back, then the debrief', async () => {
    const t = setup({ kase: { ...lockedIn }, globals: { fate_decided: false } });
    assert.equal(t.rt.openDebrief(), false, 'the close path parks the debrief while held');
    // "Not yet", then the player opens the case file from the HUD: the debrief view, and leaves it
    t.fw.currentMinigame = { mode: 'deduction', showView() {} };
    const early = await t.closeBoard();
    assert.equal(early.ok, false);
    assert.equal(early.reason, 'held', 'Finish waits for the fate');
    assert.equal(t.log.filter((l) => l.route === 'finish').length, 0, 'nothing sent');
    assert.equal(t.rt.case.finished, false);
    assert.deepEqual(t.runs, [], 'the board-close mapping needs the fate (m08 BASE), here: nothing ran');
    decide(t);
    await boardUp(t);
    assert.equal(t.launches.length, 1, 'the board comes back after the fate, no room entry needed');
    await t.closeBoard();
    await debriefRun(t);
    assert.equal(t.rt.case.finished, true);
    assert.deepEqual(t.runs, ['start_debrief_cutscene'], 'the board close starts the debrief');
    t.rt.uninstall();
});

test('gap 3: a mission concluding while held still runs Finish', async () => {
    const t = setup({ kase: { ...lockedIn }, globals: { fate_decided: false } });
    const out = await t.rt.finishDebrief({ concluded: true });
    assert.equal(out.ok, true);
    assert.equal(t.rt.case.finished, true);
    t.rt.uninstall();
});

// KO before the fate (IDEAS_BACKLOG "KO before the fate never shows the board"): the player names Nightshade (the
// case closes at lock-in, the debrief parks on the hold), then knocks the confrontation NPC down before he answers.
// No confrontation chat closes; HaX's npc_ko mapping sets fate_decided, which lifts the hold. The board must show,
// then the debrief. m08's own KO mapping and debrief openers, from the rendered scenario (conditions used, never printed).
let koMapping = null;
function m08KoMapping() {
    if (koMapping) return koMapping;
    const script = `require 'json'; require ${JSON.stringify(join(root, 'lib/break_escape/scenario_binding'))}
      puts BreakEscape::ScenarioBinding.render(File.read(${JSON.stringify(join(root, 'scenarios/m08_the_mole/scenario.json.erb'))}), {})`;
    const r = rubySync(['-e', script], { encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }, maxBuffer: 64 * 1024 * 1024 });
    assert.equal(r.status, 0, 'm08 renders');
    const found = [];
    const walk = (v) => {
        if (Array.isArray(v)) { v.forEach(walk); return; }
        if (!v || typeof v !== 'object') return;
        if (typeof v.id === 'string' && Array.isArray(v.eventMappings)) {
            v.eventMappings.forEach((m, i) => {
                if (m.eventPattern === 'npc_ko:nightshade_confrontation' && m.setGlobal?.nightshade_ko_before_fate === true) found.push({ npcId: v.id, m, i });
            });
        }
        Object.values(v).forEach(walk);
    };
    walk(JSON.parse(r.stdout));
    assert.equal(found.length, 1, 'one KO-before-the-fate mapping');
    const { npcId, m, i } = found[0];
    assert.equal(m.setGlobal.fate_decided, true, 'the KO decides the fate');
    // Cut down to the write that matters here: the timed text and the task are other systems
    koMapping = { npcId, config: { handlerIndex: i, once: true, cooldown: 0, setGlobal: m.setGlobal, condition: m.condition } };
    return koMapping;
}

const PRE_FATE = { ...M08_GLOBALS, fate_decided: false, held_at_choice: false, tomb_gamma_location_known: false };
function koSetup() {
    const t = setup({ kase: { ...lockedIn }, globals: { ...PRE_FATE } });
    const { npcId, config } = m08KoMapping();
    t.mgr.npcs.set(npcId, { id: npcId, npcType: 'phone', currentKnot: 'start' });
    // The lock-in close path: the debrief parks on the hold
    assert.equal(t.rt.openDebrief(), false, 'parked while the fate is open');
    t.ko = () => t.mgr._handleEventMapping(npcId, 'npc_ko:nightshade_confrontation', config, { npcId: 'nightshade_confrontation' });
    return t;
}

test('m08 KO before the fate, player stays: the KO lifts the hold, the board shows, its close starts the debrief', { skip: !hasRuby }, async () => {
    const t = koSetup();
    t.ko();
    assert.equal(t.g.fate_decided, true, 'the KO mapping decided the fate');
    assert.equal(t.g.nightshade_ko_before_fate, true);
    await boardUp(t);
    assert.equal(t.launches.length, 1, 'the board shows with no room entry and no conversation close');
    assert.deepEqual(t.runs, [], 'no debrief over the board');
    await t.closeBoard(m08Openers().boardClose);
    await debriefRun(t);
    assert.equal(t.rt.case.finished, true);
    assert.deepEqual(t.runs, ['start_debrief_cutscene'], 'the debrief starts once, after the board');
    assert.equal(t.launches.length, 1, 'one board');
    done(t);
});

test('m08 KO before the fate, player walks out at once: the room-entry backstop waits for the board', { skip: !hasRuby }, async () => {
    const t = koSetup();
    t.ko();
    t.mgr._handleEventMapping('closing_debrief', 'room_entered:cryptography_lab', m08Openers().roomEntry, { roomId: 'cryptography_lab' });
    assert.deepEqual(t.runs, [], 'the debrief does not start before the board');
    await boardUp(t);
    assert.equal(t.launches.length, 1, 'the board launched once');
    assert.deepEqual(t.runs, [], 'still no debrief while the board is open');
    await t.closeBoard(m08Openers().boardClose);
    await debriefRun(t);
    assert.equal(t.rt.case.finished, true);
    assert.deepEqual(t.runs, ['start_debrief_cutscene'], 'the debrief starts once, after the board');
    done(t);
});
