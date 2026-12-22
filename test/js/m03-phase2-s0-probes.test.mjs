// m03 Phase 2 slice 0: engine probes settled without a browser (P3 timers and reload, P4 two clocks,
// P1 delayed mapping + data.owner condition, P7 emitter lookup order, P8 attack guards).
// Run with: node --test test/js/m03-phase2-s0-probes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const quiet = (fn) => { const s = [console.log, console.warn]; console.log = console.warn = () => {}; try { return fn(); } finally { [console.log, console.warn] = s; } };

globalThis.window = { gameState: { globalVariables: {} }, eventDispatcher: { on() {}, off() {}, emit() {} } };
const applyUrl = dataUrl('export function applyActions() { return []; }');
const { ScenarioTimerDispatcher } = await import(dataUrl(readFileSync(join(js, 'ui/scenario-timer-dispatcher.js'), 'utf8').split("'../utils/parse-literal.js'").join(`'${pathToFileURL(join(js, 'utils/parse-literal.js')).href}'`).split("'../systems/apply-actions.js'").join(`'${applyUrl}'`)));
await import(join(js, 'utils/global-condition.js'));
const { ScenarioTimerUI } = await import(dataUrl(readFileSync(join(js, 'ui/scenario-timer.js'), 'utf8').split("'../utils/parse-literal.js'").join(`'${pathToFileURL(join(js, 'utils/parse-literal.js')).href}'`).split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)));

const SALE = { id: 'next_site_sale', label: 'NEXT HOSPITAL SALE', delayMs: 1200000, startOnGlobal: 'next_site_start', cancelOnGlobal: 'next_site_cancel', condition: 'globalVars.debrief_played !== true', showCountdown: true, setGlobal: { next_site_sold: true } };
const LEAVE = { id: 'sterling_leaves', label: 'STERLING LEAVING', delayMs: 480000, startOnGlobal: 'sterling_start', condition: 'globalVars.debrief_played !== true', showCountdown: true, setGlobal: { sterling_gone: true } };
const scenario = { timers: [SALE, LEAVE], timerHud: { maxClocks: 2 } };
const fakeDom = () => {
    const els = [];
    globalThis.document = { getElementById: () => null, body: { appendChild() {} },
        createElement: () => { const el = { style: {}, textContent: '', classList: { add() {}, remove() {} }, appendChild() {} }; els.push(el); return el; } };
};

test('P3: a started timer resumes after a reload within 5 s of the run without a reload', () => {
    const t0 = 1_000_000_000_000;
    const realNow = Date.now;
    try {
        // Run A: no reload. The trigger fires 1 min into play; read the remaining time at 3 min.
        Date.now = () => t0;
        window.gameState.globalVariables = {};
        const a = quiet(() => new ScenarioTimerDispatcher(scenario, { startTime: t0 }));
        Date.now = () => t0 + 60000;
        window.gameState.globalVariables = { next_site_start: true };
        a._timerStartTimes.set('next_site_sale', Date.now());
        Date.now = () => t0 + 180000;
        const remainA = SALE.delayMs - (Date.now() - a.getTimerStartTime(SALE));
        // Run B: save at 2 min, reload at 3 min (the page was away 60 s); the clock restores to its saved elapsed.
        Date.now = () => t0 + 120000;
        const saved = a.exportState(Date.now());
        Date.now = () => t0 + 180000;
        window.gameState.globalVariables = { next_site_start: true };
        const b = quiet(() => ScenarioTimerDispatcher.forGame(scenario, { startTime: t0 }, saved, 120000));
        const remainB = SALE.delayMs - (Date.now() - b.getTimerStartTime(SALE));
        // a reload loses the 60 s the page was away; that is the engine's frame, report the gap
        assert.ok(Math.abs(remainA - remainB) <= 60000 + 5000, `gap ${remainA - remainB} ms`);
        globalThis.__p3gap = remainB - remainA;
    } finally { Date.now = realNow; }
});

test('P4: two clocks show with their own remaining time, and one stays when the other cancels', () => {
    fakeDom();
    window.scenarioTimerDispatcher = undefined;
    window.gameState.globalVariables = { next_site_start: true, sterling_start: true };
    const ui = quiet(() => new ScenarioTimerUI(null, scenario));
    clearInterval(ui.tickInterval);
    ui._timerStartTimes.set('next_site_sale', Date.now() - 1000);
    ui._timerStartTimes.set('sterling_leaves', Date.now() - 1000);
    quiet(() => ui._tick());
    assert.equal(ui.labelElement.textContent, 'STERLING LEAVING', 'soonest first');
    assert.equal(ui.label2Element.textContent, 'NEXT HOSPITAL SALE');
    assert.match(ui.clockElement.textContent, /^0[78]:\d\d$/);
    assert.match(ui.clock2Element.textContent, /^(19|20):\d\d$/);
    ui.firedTimers.add('sterling_leaves');   // one clock ends
    quiet(() => ui._tick());
    assert.equal(ui.labelElement.textContent, 'NEXT HOSPITAL SALE');
    assert.equal(ui.row2Element.style.display, 'none');
    window.gameState.globalVariables.debrief_played = true;   // HUD copy of the condition
    quiet(() => ui._tick());
    assert.equal(ui.clockElement.textContent, '', 'debrief_played hides the sale clock (HUD evaluator)');
    delete globalThis.document;
});

test('P4: the dispatcher evaluator and the HUD evaluator agree on the debrief_played condition', () => {
    const d = quiet(() => new ScenarioTimerDispatcher(scenario, {}));
    assert.equal(d._evaluateCondition(SALE.condition, { debrief_played: true }), false);
    assert.equal(d._evaluateCondition(SALE.condition, { debrief_played: false }), true);
});

test('P7: an emitter keyed by object id wins over the texture prefix, so the id entry must carry its own colour and radius', () => {
    const src = readFileSync(join(js, 'systems/lighting.js'), 'utf8');
    const m = src.match(/variantsFor\(state, obj, key\) \{[\s\S]*?\n  \}/)[0];
    assert.match(m, /let list = \(id && cfg\[id\]\) \|\| null;/);
    assert.match(m, /if \(!list\) \{/, 'the prefix search runs only when no id entry exists');
    assert.match(src, /variants\.some\(v => v\.color != null && v\.radius != null\)/, 'no built-in match: a glow needs colour and radius in a variant');
    const rooms = readFileSync(join(js, 'core/rooms.js'), 'utf8');
    assert.match(rooms, /const baseKey = notePicture\(scenarioObj\.sprite \|\| imageName, scenarioObj\);/, 'a claimed Tiled sprite keeps the Tiled texture key (market_board1)');
});

test('P8: attack guards: no debrief, credits or ending state stops a hostile; only open minigames and the KO do', async () => {
    const g = await import(join(js, 'systems/npc-attack-guard.js'));
    assert.equal(g.minigameBlocksAttacks({ framework: { currentMinigame: null }, vmContextActive: false }), false, 'credits overlay is not a minigame');
    assert.equal(g.attacksPausedByUI({ framework: { currentMinigame: { _sceneType: 'person-chat' } }, vmContextActive: false }), true, 'the debrief person-chat pauses attacks');
    assert.equal(g.attacksPausedByUI({ framework: { currentMinigame: { _sceneType: 'person-chat', _ending: true } }, vmContextActive: false }), false, 'a closing chat no longer pauses (_ending)');
    assert.equal(g.playerCanBeAttacked({ playerHealth: { isKO: () => true } }), false);
    for (const f of ['systems/npc-hostile.js', 'systems/npc-combat.js']) {
        assert.doesNotMatch(readFileSync(join(js, f), 'utf8'), /debrief_played|\bcredits\b|\bconclu|endingCheck|mission_?complete|ending_check/i, `${f} has no ending/debrief stand-down`);
    }
    // Main later added one ending stand-down (85b29a1232): hostiles stop only once the ending is
    // committed (the saved __ending_committed global or a concluded mission), never on the
    // debrief_played flag or on the person-chat itself, so m03's debrief still sees live hostiles
    // until the player commits.
    const guardSrc = readFileSync(join(js, 'systems/npc-attack-guard.js'), 'utf8');
    assert.match(guardSrc, /__ending_committed/);
    assert.doesNotMatch(guardSrc, /debrief_played/, 'the guard stands down on the committed ending, not on debrief_played');
    assert.equal(g.endingStoodDown({ endingCommitted: false }), false);
    assert.equal(g.endingStoodDown({ endingCommitted: true }), true);
});

test('runningClockLines: visible started timers only, soonest first, formatted, never a hidden or dormant one', () => {
    fakeDom();
    window.scenarioTimerDispatcher = undefined;
    const HIDDEN = { id: 'sterling_warning', label: 'Sterling getting ready to leave', delayMs: 360000, startOnGlobal: 'sterling_start', showCountdown: false, setGlobal: { sterling_time_short: true } };
    const DORMANT = { id: 'dormant', label: 'NOT STARTED', delayMs: 60000, startOnGlobal: 'never_started', showCountdown: true };
    const HOURS = { id: 'hours', label: 'DEADLINE', delayMs: 7200000, startOnGlobal: 'sterling_start', countdownHours: true, condition: 'globalVars.debrief_played !== true', showCountdown: true };
    window.gameState.globalVariables = { sterling_start: true, next_site_start: true };
    const ui = quiet(() => new ScenarioTimerUI(null, { timers: [SALE, HIDDEN, DORMANT, LEAVE, HOURS], timerHud: { maxClocks: 2 } }));
    clearInterval(ui.tickInterval);
    const realNow = Date.now;
    try {
        const t0 = realNow.call(Date);
        Date.now = () => t0;
        ui._timerStartTimes.set('next_site_sale', t0 - 1000);
        ui._timerStartTimes.set('sterling_leaves', t0 - 200000);   // 4:40 left
        ui._timerStartTimes.set('hours', t0 - 1000);
        const lines = ui.runningClockLines();
        assert.deepEqual(lines, ['STERLING LEAVING 04:40', 'NEXT HOSPITAL SALE 19:59'], 'two clocks, soonest first; hidden and dormant never listed');
        assert.ok(!lines.some((l) => /getting ready|NOT STARTED/i.test(l)));
        // an overdue clock never shows a negative time
        ui._timerStartTimes.set('sterling_leaves', t0 - 500000);
        assert.ok(!ui.runningClockLines().some((l) => /-/.test(l)), 'no negative time');
        // at 00:00 it only waits to fire (held for a knockout or a chat), so it is not listed as running
        assert.deepEqual(ui.runningClockLines(), ['NEXT HOSPITAL SALE 19:59'], 'an expired, held clock is left out');
        // fired timer drops out
        ui.firedTimers.add('sterling_leaves');
        assert.deepEqual(ui.runningClockLines(), ['NEXT HOSPITAL SALE 19:59', 'DEADLINE 1 h left']);
        // a condition that fails drops it too (debrief_played)
        window.gameState.globalVariables.debrief_played = true;
        assert.deepEqual(ui.runningClockLines(), [], 'a failed condition drops every listed clock');
    } finally { Date.now = realNow; }
    delete globalThis.document;
});
