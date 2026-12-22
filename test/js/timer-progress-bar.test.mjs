// "progressBar" scenario timers: an NPC preparing something. The fill is accumulated play time, a landed player
// hit stops it for pauseOnHitMs, a knockout ends it for good, and a full bar runs the timer's own actions once.
// Drives the real ScenarioTimerDispatcher, ProgressBarTimers, ScenarioTimerUI, npc-hostile and
// PlayerCombat.applyDamage (the path every player punch takes).
// Run with: node test/js/timer-progress-bar.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { engineModuleUrl, dataUrl, STUB_KNOCKBACK, STUB_OVERHEAD, STUB_NPC_SPRITES } from './helpers/engine-module-url.mjs';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');

const makeEmitter = () => {
    const subs = new Map();
    return {
        on(ev, fn) { if (!subs.has(ev)) subs.set(ev, new Set()); subs.get(ev).add(fn); },
        off(ev, fn) { subs.get(ev)?.delete(fn); },
        emit(ev, payload) { for (const fn of [...(subs.get(ev) || [])]) fn(payload); }
    };
};

// Fake DOM, enough for the HUD widget. Writing innerHTML fails the test: scenario text must go in as text.
class El {
    constructor(tag) {
        this.tag = tag; this.style = {}; this.children = []; this.parentNode = null; this.attrs = {}; this._text = '';
        this.className = ''; this.id = '';
        const names = () => new Set(this.className.split(' ').filter(Boolean));
        const set = (s) => { this.className = [...s].join(' '); };
        this.classList = {
            add: (...c) => { const s = names(); c.forEach(x => s.add(x)); set(s); },
            remove: (...c) => { const s = names(); c.forEach(x => s.delete(x)); set(s); },
            contains: (c) => names().has(c)
        };
    }
    set innerHTML(v) { throw new Error(`innerHTML written: ${v}`); }
    get textContent() { return this._text + this.children.map(c => c.textContent).join(''); }
    set textContent(v) { this._text = String(v); this.children = []; }
    appendChild(c) { c.parentNode = this; this.children.push(c); return c; }
    removeChild(c) { this.children = this.children.filter(x => x !== c); return c; }
    remove() { this.parentNode?.removeChild(this); }
    setAttribute(k, v) { this.attrs[k] = v; }
    all(cls) { return this.children.flatMap(c => [...(c.classList.contains(cls) ? [c] : []), ...c.all(cls)]); }
    querySelector(sel) { return this.all(sel.slice(1))[0] || null; }
}

const flags = {};
let body;
let riteOverlay = false;
const resetDom = () => {
    body = new El('body');
    const find = (el, id) => el.id === id ? el : el.children.map(c => find(c, id)).find(Boolean) || null;
    globalThis.document = {
        hidden: false,
        body,
        createElement: (tag) => new El(tag),
        getElementById: (id) => find(body, id),
        querySelector: (sel) => sel === '.rite-overlay' && riteOverlay ? {} : null
    };
};
resetDom();

globalThis.window = {
    gameState: { globalVariables: {} },
    eventDispatcher: makeEmitter(),
    isVmContextActive: () => !!flags.vm,
    playerIsKnockedOut: () => !!flags.down,
    openModalCount: () => flags.modals || 0,
    gameConfirmOpen: () => !!flags.confirm,
    npcManager: { getNPC: () => null },
    npcBehaviorManager: { getBehavior: () => null },
    MinigameFramework: { isOpen: (name) => flags.scene === name, currentMinigame: null }
};

globalThis.__actionsRun = [];
const applyUrl = dataUrl('export function applyActions(actions, ctx) { globalThis.__actionsRun.push(ctx.source); return []; }');
const literalUrl = dataUrl(readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'));
const dSrc = readFileSync(join(js, 'ui/scenario-timer-dispatcher.js'), 'utf8')
    .split("'../systems/apply-actions.js'").join(`'${applyUrl}'`)
    .split("'../utils/parse-literal.js'").join(`'${literalUrl}'`);
const { ScenarioTimerDispatcher } = await import(dataUrl(dSrc));
const { ProgressBarTimers } = await import(join(js, 'ui/progress-bar-timers.js'));
const uiSrc = readFileSync(join(js, 'ui/scenario-timer.js'), 'utf8')
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'../utils/parse-literal.js'").join(`'${literalUrl}'`);
const { ScenarioTimerUI } = await import(dataUrl(uiSrc));

const quiet = (fn) => { const s = [console.log, console.warn]; console.log = console.warn = () => {}; try { return fn(); } finally { [console.log, console.warn] = s; } };

const { initNPCHostileSystem } = await import(engineModuleUrl('systems/npc-hostile.js', { stubs: { 'utils/constants.js': STUB_OVERHEAD, 'systems/npc-sprites.js': STUB_NPC_SPRITES } }));
const { PlayerCombat } = await import(engineModuleUrl('systems/player-combat.js', { stubs: { 'utils/constants.js': STUB_OVERHEAD, 'utils/knockback.js': STUB_KNOCKBACK } }));

let hostile;
let npcRecords;
let setLog;
function reset() {
    for (const k of Object.keys(flags)) delete flags[k];
    riteOverlay = false;
    resetDom();
    npcRecords = new Map();
    window.npcManager = { getNPC: (id) => npcRecords.get(id) || null };
    window.MinigameFramework.currentMinigame = null;
    window.missionBriefPending = undefined;
    window.breakEscapeRespawning = undefined;
    window.breakEscapeSessionOverlayShowing = undefined;
    window.scenarioTimerUI = undefined;
    window.scenarioTimerDispatcher = undefined;
    window.gameState.globalVariables = {};
    window.eventDispatcher = makeEmitter();
    // Record every global a timer sets, in order
    setLog = [];
    const emit = window.eventDispatcher.emit;
    window.eventDispatcher.emit = (ev, p) => { if (p?.source === 'scenario-timer') setLog.push(p.varName); emit(ev, p); };
    globalThis.__actionsRun = [];
    hostile = quiet(() => initNPCHostileSystem());
    // The module keeps NPC states between tests; this clears them
    for (const id of ['boss', 'other', 'immune']) hostile.forgetNpc(id);
    window.npcHostileSystem = hostile;
}

const bar = (extra = {}, progress = {}) => ({
    id: 'upload', label: 'SENDING', startOnGlobal: 'armed', delayMs: 2000,
    progressBar: { npc: 'boss', pauseOnHitMs: 500, ...progress },
    setGlobal: { upload_done: true }, actions: [{ type: 'hint' }], ...extra
});

function build(timers, { saved = null, armed = true } = {}) {
    if (armed) window.gameState.globalVariables.armed = true;
    const d = quiet(() => ScenarioTimerDispatcher.forGame({ timers }, null, saved, undefined, ProgressBarTimers));
    window.scenarioTimerDispatcher = d;
    // A frame clock of its own: each frame is `step` ms of play
    let now = Date.now();
    d.frame = (ms = 100) => { now += ms; quiet(() => d.update(now)); };
    d.run = (total, step = 100) => { for (let t = 0; t < total; t += step) d.frame(step); };
    d.frame(0); // the first frame only marks the time
    return d;
}
const filled = (d, id = 'upload') => d._bars.filledMs(id);
const hit = (npcId = 'boss', damage = 10) => quiet(() => PlayerCombat.prototype.applyDamage.call(
    Object.assign(Object.create(PlayerCombat.prototype), { scene: null, currentPunch: 'jab' }), npcId, damage));
const knockOut = (npcId = 'boss') => quiet(() => hostile.damageNPC(npcId, 100000)); // not a player hit
const setGlobal = (name, value = true) => {
    window.gameState.globalVariables[name] = value;
    window.eventDispatcher.emit(`global_variable_changed:${name}`, { value });
};

test('dormant until its global: no fill and no bar; then it fills by frame time', () => {
    reset();
    const d = build([bar()], { armed: false });
    d.run(5000);
    assert.equal(filled(d), 0);
    assert.deepEqual(d.progressBarsView(), []);
    setGlobal('armed');
    d.frame(16); // the first running frame only marks the time
    d.run(300);
    assert.equal(filled(d), 300);
    assert.deepEqual(d.progressBarsView(), [{ id: 'upload', label: 'SENDING', fraction: 0.15, paused: false }]);
});

test('one slow frame adds at most 100 ms, and a clock that steps back adds nothing', () => {
    reset();
    const d = build([bar()]);
    d.frame(60000);
    assert.equal(filled(d), 100);
    d.frame(-5000);
    assert.equal(filled(d), 100);
    d.frame(40);
    assert.equal(filled(d), 140);
});

test('a landed hit pauses the fill, a second hit restarts the pause rather than adding', () => {
    reset();
    const d = build([bar()]);
    d.run(400);
    hit();
    assert.equal(d.progressBarsView()[0].paused, true);
    d.run(300);
    assert.equal(filled(d), 400);
    hit();
    d.run(400);
    assert.equal(filled(d), 400, 'the second hit restarted the 500 ms');
    d.run(100);
    assert.equal(d.progressBarsView()[0].paused, false);
    d.run(100);
    assert.equal(filled(d), 500, '500 ms after the second hit, not 1000 ms after the first');
});

test('the rest of the frame that ends a pause fills', () => {
    reset();
    const d = build([bar({}, { pauseOnHitMs: 150 })]);
    hit();
    d.run(200);
    assert.equal(filled(d), 50);
});

test('a hit on another NPC, a koImmune NPC or for no damage does not pause', () => {
    reset();
    npcRecords.set('immune', { id: 'immune', koImmune: true });
    const d = build([bar(), bar({ id: 'second', setGlobal: { second_done: true } }, { npc: 'immune', firstPauseGlobal: 'immune_paused' })]);
    hit('other');
    hit('immune');
    hit('boss', 0);
    d.run(300);
    assert.equal(filled(d), 300);
    assert.equal(filled(d, 'second'), 300);
    assert.equal(window.gameState.globalVariables.immune_paused, undefined);
});

test('firstPauseGlobal is set once, on the first pause', () => {
    reset();
    const d = build([bar({}, { firstPauseGlobal: 'paused_once' })]);
    d.run(100);
    assert.equal(window.gameState.globalVariables.paused_once, undefined);
    hit();
    assert.equal(window.gameState.globalVariables.paused_once, true);
    d.run(800);
    hit();
    hit();
    assert.deepEqual(setLog, ['paused_once']);
});

test('a knockout ends the bar for good, with no cancelOnGlobal, and a knockout punch is not a pause', () => {
    reset();
    const d = build([bar({}, { firstPauseGlobal: 'paused_once' })]);
    d.run(500);
    hit('boss', 100000);
    assert.equal(window.gameState.globalVariables.paused_once, undefined);
    assert.deepEqual(d.progressBarsView(), [], 'gone before the next frame');
    d.run(5000);
    assert.ok(d._cancelledTimers.has('upload'));
    assert.deepEqual(setLog, []);
    assert.deepEqual(globalThis.__actionsRun, []);
    assert.ok(d.exportState().cancelled.includes('upload'));
});

test('a knockout on the frame the bar would fill wins', () => {
    reset();
    const d = build([bar()]);
    d.run(1900);
    knockOut();
    d.run(500);
    assert.deepEqual(setLog, []);
    assert.deepEqual(globalThis.__actionsRun, []);
    assert.ok(d._cancelledTimers.has('upload'));
    assert.ok(!d.firedTimers.has('upload'));
});

test('the cancel global on the frame the bar would fill wins, announced or only stored', () => {
    for (const announce of [true, false]) {
        reset();
        const d = build([bar({ cancelOnGlobal: 'stopped' })]);
        d.run(1900);
        if (announce) setGlobal('stopped');
        else window.gameState.globalVariables.stopped = true;
        d.run(500);
        assert.deepEqual(setLog, [], `announce ${announce}`);
        assert.deepEqual(globalThis.__actionsRun, []);
        assert.ok(d._cancelledTimers.has('upload'));
    }
});

test('a timer listed after the bar that cancels it on the same frame still wins', () => {
    reset();
    const stopper = { id: 'stopper', startOnGlobal: 'armed', delayMs: 2000, setGlobal: { stopped: true } };
    const d = build([bar({ cancelOnGlobal: 'stopped' }), stopper]);
    d.run(1900);
    const start = d._timerStartTimes.get('stopper');
    quiet(() => d.update(start + 1)); // not due yet
    d._bars.advance(d.timers[0], 99);
    quiet(() => d.update(start + 2000)); // both due on this frame
    assert.deepEqual(setLog, ['stopped']);
    assert.deepEqual(globalThis.__actionsRun, []);
    assert.ok(d._cancelledTimers.has('upload'));
    assert.ok(!d.firedTimers.has('upload'));
});

const holds = {
    'a chat': () => { flags.scene = 'person-chat'; return () => { delete flags.scene; }; },
    'a phone chat': () => { flags.scene = 'phone-chat'; return () => { delete flags.scene; }; },
    'the notes screen': () => { flags.scene = 'notes'; return () => { delete flags.scene; }; },
    'the VM view': () => { flags.vm = true; return () => { delete flags.vm; }; },
    'a modal': () => { flags.modals = 1; return () => { delete flags.modals; }; },
    'a game confirm': () => { flags.confirm = true; return () => { delete flags.confirm; }; },
    'the rite screen': () => { riteOverlay = true; return () => { riteOverlay = false; }; },
    'any other minigame': () => { window.MinigameFramework.currentMinigame = { params: {} }; return () => { window.MinigameFramework.currentMinigame = null; }; },
    'the Mission Brief': () => { window.missionBriefPending = true; return () => { window.missionBriefPending = false; }; },
    'the player knocked out': () => { flags.down = true; return () => { delete flags.down; }; },
    'Respawn under way': () => { window.breakEscapeRespawning = true; return () => { window.breakEscapeRespawning = false; }; },
    'a hidden tab': () => { document.hidden = true; return () => { document.hidden = false; }; },
    'a page-load overlay': () => { window.breakEscapeSessionOverlayShowing = true; return () => { window.breakEscapeSessionOverlayShowing = false; }; }
};
for (const [name, hold] of Object.entries(holds)) {
    test(`the fill and the hit pause stand still under ${name}`, () => {
        reset();
        const d = build([bar()]);
        d.run(500);
        hit();
        const release = hold();
        d.run(5000);
        assert.equal(filled(d), 500);
        assert.equal(d._bars.pauseLeftMs('upload'), 500, 'the pause is not used up');
        release();
        d.run(500);
        assert.equal(filled(d), 500, 'the pause runs after the hold');
        d.run(200);
        // The first frame after a page-load overlay counts like any other frame
        assert.equal(filled(d), 700);
    });
}

test('a minigame that is closing no longer holds', () => {
    reset();
    const d = build([bar()]);
    window.MinigameFramework.currentMinigame = { params: {}, _ending: true };
    d.run(300);
    assert.equal(filled(d), 300);
});

test('a full bar runs setGlobal and actions exactly once, and the bar goes', () => {
    reset();
    const d = build([bar()]);
    d.run(1900);
    assert.deepEqual(setLog, []);
    d.run(100);
    assert.deepEqual(setLog, ['upload_done']);
    d.run(3000);
    hit();
    assert.deepEqual(setLog, ['upload_done']);
    assert.deepEqual(globalThis.__actionsRun, ['timer:upload']);
    assert.deepEqual(d.progressBarsView(), []);
    assert.ok(d.exportState().fired.includes('upload'));
});

test('a save keeps the filled time, not the run time, and a reload resumes from it', () => {
    reset();
    const d = build([bar({}, { firstPauseGlobal: 'paused_once' })]);
    d.run(800);
    hit();
    d.run(400);
    const saved = JSON.parse(JSON.stringify(d.exportState(Date.now() + 3600000)));
    assert.equal(saved.started.upload, 800);
    quiet(() => d.destroy());
    const globals = { ...window.gameState.globalVariables };
    reset();
    window.gameState.globalVariables = globals;
    const d2 = build([bar({}, { firstPauseGlobal: 'paused_once' })], { saved });
    assert.equal(filled(d2), 800);
    assert.equal(d2.progressBarsView()[0].paused, false, 'the pause left is not saved');
    hit();
    assert.deepEqual(setLog, [], 'firstPauseGlobal was already set before the reload');
    d2.run(500 + 1100);
    assert.deepEqual(setLog, []);
    d2.run(100);
    assert.deepEqual(setLog, ['upload_done']);
});

test('a bar with no startOnGlobal saves and restores its fill; a save without it loads at zero', () => {
    reset();
    const plainBar = bar({ startOnGlobal: undefined });
    const d = build([plainBar]);
    d.run(600);
    const saved = d.exportState();
    assert.equal(saved.started.upload, 600);
    reset();
    assert.equal(filled(build([plainBar], { saved })), 600);
    reset();
    assert.equal(filled(build([plainBar], { saved: { elapsedMs: 900000, fired: [], cancelled: [], started: {} } })), 0);
    reset();
    assert.equal(filled(build([bar()], { saved: { elapsedMs: 900000 } })), 0, 'a very old save shape');
});

test('an NPC already knocked out on load ends the bar on the first frame', async () => {
    reset();
    knockOut();
    const exported = hostile.exportHostility();
    reset();
    // A reloaded page has an empty npc-hostile module: a second instance of it, with the saved record restored
    const fresh = await import(engineModuleUrl('systems/npc-hostile.js', {
        stubs: { 'utils/constants.js': STUB_OVERHEAD, 'systems/npc-sprites.js': STUB_NPC_SPRITES },
        transform: (path, src) => path === 'systems/npc-hostile.js' ? `${src}\n// after reload` : src
    }));
    hostile = quiet(() => fresh.initNPCHostileSystem());
    window.npcHostileSystem = hostile;
    assert.equal(hostile.isNPCKO('boss'), false, 'nothing carried over');
    quiet(() => hostile.restoreHostility(exported));
    assert.equal(hostile.isNPCKO('boss'), true, 'restored as knocked out');
    const d = build([bar()], { saved: { elapsedMs: 5000, fired: [], cancelled: [], started: { upload: 2000 } } });
    assert.ok(d._cancelledTimers.has('upload'));
    assert.deepEqual(setLog, []);
    assert.deepEqual(d.progressBarsView(), []);
});

test('a bar whose NPC was knocked out before it starts never shows', () => {
    reset();
    const d = build([bar()], { armed: false });
    knockOut();
    setGlobal('armed');
    assert.deepEqual(d.progressBarsView(), []);
    d.run(5000);
    assert.ok(d._cancelledTimers.has('upload'));
    assert.deepEqual(setLog, []);
});

test('a scenario without progressBar behaves as before', () => {
    reset();
    const plain = { id: 'clock', label: 'CLOCK', startOnGlobal: 'armed', delayMs: 2000, showCountdown: true, setGlobal: { clock_done: true } };
    const d = build([plain]);
    let heard = 0;
    d._onPlayerHit = () => { heard++; };
    hit();
    assert.equal(heard, 0);
    const startedAt = d._timerStartTimes.get('clock');
    assert.equal(d.exportState(startedAt + 700).started.clock, 700, 'run time, as before');
    assert.deepEqual(d.progressBarsView(), []);
    flags.scene = 'person-chat';
    quiet(() => d.update(startedAt + 2000));
    assert.deepEqual(setLog, ['clock_done'], 'wall time, one step, a chat open');
});

test('without the ProgressBars class the bar timer stays dormant', () => {
    reset();
    window.gameState.globalVariables.armed = true;
    const d = quiet(() => new ScenarioTimerDispatcher({ timers: [bar()] }));
    quiet(() => d.update(Date.now() + 999999));
    assert.deepEqual(setLog, []);
    assert.equal(d.isDone('upload'), false);
});

// ---- HUD ----
function hud(timers) {
    const ui = quiet(() => new ScenarioTimerUI(null, { timers }));
    clearInterval(ui.tickInterval);
    window.scenarioTimerUI = ui;
    return ui;
}
const tickHud = (ui) => quiet(() => ui._tick());

test('the HUD draws a bar, never a clock, even with showCountdown set', () => {
    reset();
    const ui = hud([bar({ showCountdown: true, holdToasts: true })]);
    const d = build([bar({ showCountdown: true, holdToasts: true })]);
    ui.timers = d.timers;
    d.run(1000);
    tickHud(ui);
    const box = ui.displayElement;
    assert.equal(box.style.display, 'block');
    assert.equal(ui.labelElement.style.display, 'none');
    assert.equal(ui.clockElement.style.display, 'none');
    assert.equal(ui.clockElement.textContent, '--:--', 'no time is ever written');
    assert.deepEqual(ui.runningClockLines(), []);
    assert.equal(ui.hasToastHoldingClock(), false);
    assert.equal(box.all('scenario-timer-bar-row').length, 1);
    assert.equal(box.querySelector('.scenario-timer-bar-fill').style.width, '50.0000%');
    assert.equal(box.querySelector('.scenario-timer-bar-state').textContent, '');
    hit();
    tickHud(ui);
    assert.equal(box.querySelector('.scenario-timer-bar-state').textContent, 'PAUSED');
    assert.ok(box.querySelector('.scenario-timer-bar-row').classList.contains('scenario-timer-bar--paused'));
});

test('the bar label goes in as text, not HTML', () => {
    reset();
    const label = '<img src=x onerror="boom()"> & co';
    const ui = hud([]);
    const d = build([bar({ label })]);
    d.run(100);
    tickHud(ui); // the fake DOM throws on any innerHTML write
    assert.equal(ui.displayElement.querySelector('.scenario-timer-bar-label').textContent, label);
    assert.equal(ui.displayElement.querySelector('.scenario-timer-bar-label').children.length, 0);
});

test('a clock and a bar show together; the box goes when both are done', () => {
    reset();
    const timers = [{ id: 'clock', label: 'CLOCK', delayMs: 600000, showCountdown: true, setGlobal: { clock_done: true } }, bar()];
    const ui = hud(timers);
    const d = build(timers);
    d.run(100);
    tickHud(ui);
    assert.equal(ui.labelElement.textContent, 'CLOCK');
    assert.match(ui.clockElement.textContent, /^(09|10):\d\d$/);
    assert.ok(ui.displayElement.querySelector('.scenario-timer-bars').classList.contains('scenario-timer-bars--with-clock'));
    d.run(1900);
    tickHud(ui);
    assert.equal(ui.displayElement.all('scenario-timer-bar-row').length, 0);
    assert.equal(ui.displayElement.style.display, 'block', 'the clock still runs');
    d._cancelTimer(timers[0], 'test');
    tickHud(ui);
    assert.equal(ui.displayElement.style.display, 'none');
});

test('a clock finishing does not hide the box while a bar runs, and the knockout does', () => {
    reset();
    const timers = [{ id: 'clock', label: 'CLOCK', delayMs: 100, showCountdown: true }, bar()];
    const ui = hud(timers);
    const d = build(timers);
    tickHud(ui);
    d.run(300);
    assert.ok(d.isDone('clock'));
    assert.equal(ui.displayElement.style.display, 'block');
    tickHud(ui);
    assert.equal(ui.labelElement.style.display, 'none');
    knockOut();
    d.frame(16);
    tickHud(ui);
    assert.equal(ui.displayElement.style.display, 'none');
});
