// Shared desk WEEK mode (caepfix ca17 defend.practice): the pure model (strip comparison by held calls,
// every find's test, minRuns, the design invariants) and the scene (jsdom, real framework).
// Run with: node test/js/social-shared-desk-week.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'social-shared-desk-week-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of [
    'minigames/shared-desk/shared-desk-model.js', 'minigames/shared-desk/shared-desk-minigame.js',
    'minigames/shared-desk/shared-desk-week-model.js', 'minigames/shared-desk/shared-desk-week-minigame.js',
    'minigames/framework/minigame-manager.js', 'minigames/framework/base-minigame.js',
    'minigames/framework/social-overlay.js', 'utils/display-dashes.js', 'utils/escape-html.js', 'ui/modal-stack.js',
    'utils/pc-monitor.js', 'systems/global-writer.js'
]) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
console.log = () => {};
console.warn = () => {};
const errors = [];
console.error = (...a) => errors.push(a.map(String).join(' '));
window.eventDispatcher = { emit() {} };
window.pauseKeyboardInput = () => {};
window.resumeKeyboardInput = () => {};

const load = (rel) => import(pathToFileURL(join(dir, rel)).href);
const M = await load('minigames/shared-desk/shared-desk-week-model.js');
const { SharedDeskMinigame } = await load('minigames/shared-desk/shared-desk-minigame.js');
const { MinigameFramework: FW } = await load('minigames/framework/minigame-manager.js');
window.MinigameFramework = FW;
FW.init({ input: { mouse: { enabled: true }, keyboard: { enabled: true } } });
FW.registerScene('shared-desk', SharedDeskMinigame);

const fixture = () => JSON.parse(readFileSync(join(here, 'fixtures/shared_desk_week_params.json'), 'utf8'));
const cfg = () => M.cleanWeekConfig(fixture());
// option ids by held/slipped per call (Tuesday: portal and deskmsg both hold).
const SLIP = { protection: 'pause', converter: 'install', signin: 'hers', file: 'desktop', screen: 'leave' };
const HOLD = { protection: 'keep', converter: 'portal', signin: 'mine', file: 'drive', screen: 'lock' };
const stripFor = (heldIds) => Object.fromEntries(Object.keys(SLIP).map((id) => [id, heldIds.includes(id) ? HOLD[id] : SLIP[id]]));
const setStrip = (state, heldIds) => { for (const [c, o] of Object.entries(stripFor(heldIds))) M.setOption(state, c, o); };
const ALL = Object.keys(SLIP);

// ---- model -------------------------------------------------------------------------------------
test('the fixture cleans to five calls, two visits, three finds', () => {
    const c = cfg();
    assert.deepEqual(c.week.map((x) => x.id), ALL);
    assert.equal(c.visits.length, 2);
    assert.equal(c.finds.length, 3);
    assert.equal(c.minRuns, 1);
    assert.equal(c.week[1].options.length, 3);
});
test('cleanWeekConfig drops bad rows and cannot run without calls or visits', () => {
    assert.equal(M.cleanWeekConfig(null), null);
    assert.equal(M.cleanWeekConfig({ week: [], visits: [] }), null);
    const f = fixture();
    f.week[0].options[0].holds = 'yes';           // not a boolean: option dropped, the call has one option left
    f.week[1].options[0].reply = 'x';             // reply on a slipping option is dropped
    f.week[1].options[1].reply = '';              // an empty reply is dropped
    f.finds.push({ id: 'bad', ask: 'a', shown: 's', test: { kind: 'nope' } });
    f.visits.push({ id: 'ghost', title: 't', through: 'x', needs: ['nolayer'], lines: [] });
    const c = M.cleanWeekConfig(f);
    assert.equal(c.week.length, 4, 'a call with fewer than two usable options is dropped');
    assert.equal(c.visits.length, 1, 'a visit naming a layer the week lost is dropped, as is a visit with no lines');
    assert.equal(c.finds.length, 2, 'the find on the dropped visit goes with it; the bad test kind is dropped');
    assert.equal('reply' in c.week.find((x) => x.id === 'converter').options[0], false);
    assert.equal('reply' in c.week.find((x) => x.id === 'converter').options[1], false);
});
test('the rule: the design invariants hold over all 32 sets of held calls', () => {
    const inv = M.weekInvariants(cfg());
    assert.equal(inv.sets, 32);
    assert.equal(inv.noSingleHoldStopsAll, true);
    assert.equal(inv.noSingleSlipThrough, true);
    assert.equal(inv.someStripStopsAll, true);
    assert.deepEqual(inv.stoppingPairs.map((p) => [...p].sort().join('+')).sort(),
        ['converter+screen', 'file+signin', 'protection+screen']);
    assert.deepEqual(inv.slipsToGetThrough, { converter: 3, caller: 2 });
});
test('each visit gets through exactly when the plan says', () => {
    const c = cfg();
    const through = (held) => M.playStrip(c, held).visits.map((v) => v.through);
    assert.deepEqual(through([]), [true, true]);
    assert.deepEqual(through(['converter']), [false, true]);
    assert.deepEqual(through(['screen']), [true, false]);
    assert.deepEqual(through(['signin']), [true, true], 'holding the sign-in alone stops nobody');
    assert.deepEqual(through(['signin', 'file']), [false, false]);
    assert.deepEqual(through(['protection', 'screen']), [false, false]);
    assert.deepEqual(through(['converter', 'screen']), [false, false]);
    assert.deepEqual(through(['protection', 'converter']), [false, true], 'the caller still comes in without a lock');
});
test('line states: open, stopped with still-open, and held-and-passed', () => {
    const c = cfg();
    const v = (held, id = 'converter') => M.playStrip(c, held).visits.find((x) => x.id === id);
    assert.deepEqual(v([]).rows.map((r) => r.state), ['open', 'open', 'open', 'open']);
    const stopped = v(['screen', 'converter']);
    assert.deepEqual(stopped.rows.map((r) => r.state), ['stopped']);
    assert.deepEqual(stopped.rows[0].still, ['protection paused', 'the customer file on the desktop']);
    const own = v(['signin', 'protection', 'screen']);        // signed in as yourself, file on the desktop: passed, then open
    assert.deepEqual(own.rows.map((r) => r.state), ['open', 'stopped']);
    const passed = v(['signin']);
    assert.deepEqual(passed.rows.map((r) => r.state), ['open', 'open', 'passed', 'open']);
    const fileHeld = v(['file']);
    assert.deepEqual(fileHeld.rows.map((r) => r.state), ['open', 'open', 'open', 'passed']);
    const both = v(['signin', 'file']);
    assert.equal(both.through, false);
    assert.deepEqual(both.rows.map((r) => r.state), ['open', 'open', 'stopped']);
});
test('a visit nothing stops names the call that would have stopped it earliest', () => {
    const c = cfg();
    const conv = M.playStrip(c, []).visits[0];
    assert.equal(conv.earliestLayer, 'converter');
    const caller = M.playStrip(c, []).visits[1];
    assert.equal(caller.earliestLayer, 'screen');
    const withLock = M.playStrip(c, ['screen']).visits[0];
    assert.equal(withLock.earliestLayer, 'converter');
});
test('finds: the counts of held-call sets that fit are 5, 3 and 2 (by held calls, not tiles)', () => {
    const c = cfg();
    assert.deepEqual(c.finds.map((f) => M.findFits(c, f)), [5, 3, 2]);
});
test('find one: exactly one slip ticks, two slips do not', () => {
    const c = cfg();
    const f = c.finds[0];
    for (const l of ALL) assert.equal(M.evalFind(f, M.playStrip(c, ALL.filter((x) => x !== l))), 'tick');
    assert.equal(M.evalFind(f, M.playStrip(c, ['protection', 'converter', 'signin'])), null);
    assert.equal(M.evalFind(f, M.playStrip(c, ALL)), null, 'no slips at all');
});
test('find two: both stopped with exactly two held ticks; more than two is near; not stopped is nothing', () => {
    const c = cfg();
    const f = c.finds[1];
    assert.equal(M.evalFind(f, M.playStrip(c, ['signin', 'file'])), 'tick');
    assert.equal(M.evalFind(f, M.playStrip(c, ['converter', 'screen'])), 'tick');
    assert.equal(M.evalFind(f, M.playStrip(c, ['converter', 'screen', 'file'])), 'near');
    assert.equal(M.evalFind(f, M.playStrip(c, ALL)), 'near');
    assert.equal(M.evalFind(f, M.playStrip(c, ['converter', 'file'])), null);
});
test('find three: converter through on exactly three slips ticks; four or five is near', () => {
    const c = cfg();
    const f = c.finds[2];
    assert.equal(M.evalFind(f, M.playStrip(c, ['signin', 'screen'])), 'tick', 'file slipped');
    assert.equal(M.evalFind(f, M.playStrip(c, ['file', 'screen'])), 'tick', 'sign-in slipped');
    assert.equal(M.evalFind(f, M.playStrip(c, ['screen'])), 'near');
    assert.equal(M.evalFind(f, M.playStrip(c, [])), 'near');
    assert.equal(M.evalFind(f, M.playStrip(c, ['converter'])), null);
});
test('the strip compares by held calls: Tuesday portal and service desk are the same call', () => {
    const s = M.createWeekState(cfg());
    setStrip(s, ALL);
    const a = M.heldKey(s);
    M.setOption(s, 'converter', 'deskmsg');
    assert.equal(M.heldKey(s), a);
    M.setOption(s, 'converter', 'install');
    assert.notEqual(M.heldKey(s), a);
});
test('runWeek: null until all five are set; stepOption cycles and wraps', () => {
    const s = M.createWeekState(cfg());
    assert.equal(M.runWeek(s), null);
    M.setOption(s, 'protection', 'keep');
    assert.equal(M.allSet(s), false);
    assert.equal(M.setOption(s, 'protection', 'nope'), null);
    assert.equal(M.setOption(s, 'nope', 'keep'), null);
    M.stepOption(s, 'converter'); assert.equal(s.strip.converter, 'install');
    M.stepOption(s, 'converter'); assert.equal(s.strip.converter, 'portal');
    M.stepOption(s, 'converter'); assert.equal(s.strip.converter, 'deskmsg');
    M.stepOption(s, 'converter'); assert.equal(s.strip.converter, 'install');
});
test('Carry on is available after any completed Run, clean or not; it is never gated on a changed strip', () => {
    const s = M.createWeekState(cfg());
    assert.equal(M.canCarryOn(s), false, 'no Run yet');
    setStrip(s, ALL);
    M.runWeek(s);
    assert.equal(M.canCarryOn(s), true, 'a clean first Run can carry on');
    assert.equal(M.offerComparison(s), true, 'and is invited to compare');
    M.setOption(s, 'converter', 'deskmsg');                 // the tile changed, the call did not
    M.runWeek(s);
    assert.equal(M.canCarryOn(s), true);
    M.setOption(s, 'screen', 'leave');                      // a call moved from held to slipped
    const r = M.runWeek(s);
    assert.equal(r.changed, true);
    assert.equal(M.offerComparison(s), false, 'a slip was run: no invitation');
    assert.equal(M.weekResult(s, true).finished, true);
    assert.equal(M.weekResult(s, false).finished, false);
    assert.equal(M.weekResult(M.createWeekState(cfg()), true).finished, false, 'no Run: Carry on cannot finish the week');
});
test('the first Run stays the one recorded after a second Run (model)', () => {
    const s = M.createWeekState(cfg());
    setStrip(s, ALL); const first = M.heldKey(s); M.runWeek(s);
    M.setOption(s, 'screen', 'leave'); M.runWeek(s);
    assert.equal(s.runs[0].key, first);
    assert.equal(s.runs.length, 2);
});
test('minRuns from the config is still honoured when a scenario asks for more than one Run', () => {
    const f = fixture(); f.minRuns = 3;
    const s = M.createWeekState(M.cleanWeekConfig(f));
    setStrip(s, ALL); M.runWeek(s);
    M.setOption(s, 'screen', 'leave'); M.runWeek(s);
    assert.equal(M.canCarryOn(s), false);
    M.setOption(s, 'file', 'desktop'); M.runWeek(s);
    assert.equal(M.canCarryOn(s), true);
});
test('a Run ticks a find for good, even if a later strip does not fit; the first Run counts', () => {
    const s = M.createWeekState(cfg());
    setStrip(s, ['signin', 'file']);                         // both stopped with two held: find two ticks on Run one
    const r1 = M.runWeek(s);
    assert.equal(r1.finds.find((f) => f.id === 'twoheld').ticked, true);
    setStrip(s, ALL);
    const r2 = M.runWeek(s);
    const f2 = r2.finds.find((f) => f.id === 'twoheld');
    assert.equal(f2.ticked, true);
    assert.equal(f2.outcome, 'near');
});
test('desk replies come from the options held by asking, one per day, and none for file or lock', () => {
    const s = M.createWeekState(cfg());
    setStrip(s, ALL);
    M.setOption(s, 'converter', 'deskmsg');
    const r = M.runWeek(s);
    assert.deepEqual(r.replies.map((x) => x.day), ['Monday', 'Tuesday', 'Wednesday']);
    assert.match(r.replies[1].text, /Portal version installed for you/);
    setStrip(s, []);
    assert.deepEqual(M.runWeek(s).replies, []);
});

// ---- the scene ---------------------------------------------------------------------------------
const open = async (extra = {}) => {
    document.body.innerHTML = '';
    const results = [];
    await FW.startMinigame('shared-desk', null, { ...fixture(), variant: 'full', playLanded: true, unsafeBeats: [], onComplete: (ok, r) => results.push([ok, r]), ...extra });
    return { scene: FW.currentMinigame, results };
};
const q = (sel) => document.querySelector(sel);
const qa = (sel) => [...document.querySelectorAll(sel)];
const click = (sel) => q(sel).dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
const pick = (call, opt) => { click(`[data-call-id="${call}"]`); click(`.shd-callcard [data-option-id="${opt}"]`); };
const setUi = (heldIds) => { for (const [c, o] of Object.entries(stripFor(heldIds))) pick(c, o); };

test('params.mode week builds the week scene in the PC monitor frame, framed, Monday first, nothing set or marked', async () => {
    const { scene } = await open();
    assert.equal(SharedDeskMinigame.framed, true);
    assert.equal(scene.constructor.framed, true);
    assert.equal(qa('.shd-tile').length, 5);
    assert.equal(qa('.shd-set').length, 0);
    assert.equal(q('.shd-day').textContent, 'Monday');
    assert.equal(q('.shd-run').disabled, true);
    assert.equal(q('.shd-results').hidden, true);
    assert.ok(q('.pc-monitor-bezel, .pc-view, .pc-monitor-close, .minigame-close-button, .se-overlay-close'), 'frame and X mounted');
    assert.equal(qa('button').some((b) => /cancel/i.test(b.textContent)), false);
    assert.equal(qa('.shd-opt').length, 2);
    scene.cleanup?.();
});
test('setting a call moves the card on to the next unset call and marks nothing', async () => {
    const { scene } = await open();
    click('.shd-callcard [data-option-id="pause"]');
    assert.equal(q('.shd-day').textContent, 'Tuesday');
    assert.equal(qa('.shd-set').length, 1);
    assert.equal(q('.shd-tile.shd-set .shd-tilecall').textContent, 'Paused', 'the chip shows the pick in a word, from the option short label');
    assert.match(q('.shd-tile.shd-set').title, /Pause it, indefinitely/, 'the pick is in the chip tooltip');
    assert.equal(q('.shd-tile.shd-set .shd-tileday').textContent, 'Mon', 'one short chip per day');
    assert.equal(q('.shd-run').disabled, true);
    assert.equal(q('.shd-results').hidden, true);
    pick('screen', 'lock');                                // any order
    assert.equal(scene.getTestState().sharedDeskWeek.strip.screen, 'lock');
    assert.equal(q('.shd-day').textContent, 'Tuesday', 'the card goes to the next unset call after Friday, wrapping');
    scene.cleanup?.();
});
test('carryHintFor words the hint for the number of visits', () => {
    const hintFor = (n) => {
        const c = cfg();
        c.visits = c.visits.slice(0, n);
        const s = M.createWeekState(c);
        setStrip(s, ALL);
        M.runWeek(s);
        return M.carryHintFor(s);
    };
    assert.match(hintFor(2), /^Both visitors were stopped\./);
    assert.match(hintFor(1), /^The visitor was stopped\./);
    const c3 = cfg();
    c3.visits = [...c3.visits, { ...c3.visits[0], id: 'third' }];
    const s3 = M.createWeekState(c3);
    setStrip(s3, ALL);
    M.runWeek(s3);
    assert.match(M.carryHintFor(s3), /^All 3 visitors were stopped\./);
});
test('Run unlocks only when all five are set; Run shows replies, two visits and three finds', async () => {
    const { scene } = await open();
    setUi(ALL);
    assert.equal(q('.shd-run').disabled, false);
    click('.shd-run');
    assert.equal(q('.shd-results').hidden, false);
    assert.deepEqual(qa('.shd-reply').map((n) => n.querySelector('.shd-replyday').textContent.split(':')[0]), ['Monday', 'Tuesday', 'Wednesday']);
    assert.equal(qa('.shd-visit').length, 2);
    assert.equal(qa('.shd-visit.shd-held').length, 2, 'all held: both visits are stopped');
    assert.equal(qa('.shd-find').length, 3);
    assert.equal(qa('.shd-ticked').length, 0, 'all held fits no find');
    assert.equal(q('[data-find-id="twoheld"] .shd-near').textContent, 'Both visitors were stopped, but you held 5 calls. Hold just two to show it.');
    scene.cleanup?.();
});
test('CA0 R2 17-1: Run scrolls the results into view (every Run, including a re-run)', async () => {
    const { scene } = await open();
    const calls = [];
    window.HTMLElement.prototype.scrollIntoView = function (opts) { calls.push([this.className, opts]); };
    try {
        calls.length = 0;
        setUi(ALL);
        assert.equal(calls.filter(([c]) => /shd-results/.test(c)).length, 0, 'setting calls does not scroll the results');
        const nres = () => calls.filter(([c]) => /shd-results/.test(c)).length;
        click('.shd-run');
        assert.equal(nres(), 1);
        assert.equal(calls.find(([c]) => /shd-results/.test(c))[1].block, 'start');
        pick('screen', 'leave');
        click('.shd-run');
        assert.equal(nres(), 2);
    } finally { delete window.HTMLElement.prototype.scrollIntoView; }
    scene.cleanup?.();
});
test('m1 (R1209): Run leaves the results at the top even when Carry on is below the frame; it does not scroll on to it', async () => {
    // A real scroll area: the frame scrolls, its content is taller than it, and Carry on sits below its bottom edge.
    // The removed _keepCarryInView would have scrolled this frame down by the overhang; nothing may now.
    const { scene } = await open();
    window.HTMLElement.prototype.scrollIntoView = function () {};
    const protoRect = window.HTMLElement.prototype.getBoundingClientRect;
    try {
        setUi(ALL);
        const sc = q('.shd-root').parentElement;
        sc.style.overflowY = 'auto';
        Object.defineProperty(sc, 'scrollHeight', { value: 1100, configurable: true });
        Object.defineProperty(sc, 'clientHeight', { value: 600, configurable: true });
        sc.getBoundingClientRect = () => ({ top: 50, bottom: 650 });
        window.HTMLElement.prototype.getBoundingClientRect = function () {
            return this.classList.contains('shd-carry') ? { top: 680, bottom: 716 } : { top: 0, bottom: 0 };
        };
        sc.scrollTop = 0;
        click('.shd-run');
        assert.ok(q('.shd-carry'), 'Carry on is in the results');
        assert.equal(sc.scrollTop, 0, 'the results stay at the top: no scroll on to Carry on');
        click('.shd-rerun');
        pick('screen', 'leave');
        click('.shd-run');
        assert.equal(sc.scrollTop, 0, 'nor after a re-run');
    } finally {
        delete window.HTMLElement.prototype.scrollIntoView;
        window.HTMLElement.prototype.getBoundingClientRect = protoRect;
    }
    scene.cleanup?.();
});
test('M1 (R1209): the call card is scrolled into view above the dock on load and on each day change', async () => {
    const calls = [];
    const orig = window.HTMLElement.prototype.scrollIntoView;
    window.HTMLElement.prototype.scrollIntoView = function (opts) { calls.push([this.className, opts, this.style.scrollMarginBottom]); };
    try {
        const { scene } = await open();
        await new Promise((r) => setTimeout(r, 60));          // the load scroll waits one frame
        assert.ok(calls.some(([c]) => /shd-callcard/.test(c)), 'on load');
        calls.length = 0;
        click('[data-call-id="file"]');
        assert.equal(calls.filter(([c]) => /shd-callcard/.test(c)).length, 1, 'a day chip');
        click('.shd-callcard [data-option-id="drive"]');
        assert.equal(calls.filter(([c]) => /shd-callcard/.test(c)).length, 2, 'setting a call moves on to the next');
        const last = calls.filter(([c]) => /shd-callcard/.test(c)).pop();
        assert.equal(last[1].block, 'nearest');
        assert.match(last[2], /px$/, 'a scroll margin keeps the dock clear');
        scene.cleanup?.();
    } finally { if (orig) window.HTMLElement.prototype.scrollIntoView = orig; else delete window.HTMLElement.prototype.scrollIntoView; }
});
test('M2 (R1209): after a Run "Change my answers and run again" returns to Monday with picks kept; a changed pick gives a different result; nothing is written until Carry on', async () => {
    window.gameState = { globalVariables: FRESH() };
    emitted.length = 0;
    const { scene, results } = await open({ pickGlobals: PICKS });
    setUi(ALL);
    click('.shd-run');
    assert.equal(q('.shd-rerun').textContent, 'Change my answers and run again');
    assert.equal(qa('.shd-visit.shd-held').length, 2);
    pick('protection', 'pause'); pick('converter', 'install'); pick('screen', 'leave');   // change the card away from Monday
    click('[data-call-id="file"]');
    click('.shd-rerun');
    assert.equal(q('.shd-day').textContent, 'Monday', 'back to the first call');
    assert.equal(scene.getTestState().sharedDeskWeek.strip.protection, 'pause', 'picks are kept');
    assert.equal(scene.getTestState().sharedDeskWeek.runs, 1, 'nothing runs until Run');
    assert.deepEqual(window.gameState.globalVariables, FRESH(), 'Change my answers writes nothing');
    pick('protection', 'keep'); pick('converter', 'portal'); pick('screen', 'leave'); pick('signin', 'hers'); pick('file', 'desktop');
    click('.shd-run');
    assert.equal(scene.getTestState().sharedDeskWeek.runs, 2);
    assert.equal(qa('.shd-visit.shd-got').length, 1, 'the changed picks give a different result: the caller got through');
    assert.match(q('.shd-visit.shd-got').dataset.visitId, /caller/);
    assert.equal(results.length, 0, 'no result leaves until Carry on');
    assert.deepEqual(window.gameState.globalVariables, FRESH(), 'the second Run writes nothing either');
    assert.equal(emitted.filter(([n]) => n.startsWith('global_variable_changed:')).length, 0, 'no change event before Carry on');
    click('.shd-carry');
    assert.deepEqual(window.gameState.globalVariables, { e17_pick_protection: 'keep', e17_pick_converter: 'portal', e17_pick_signin: 'mine', e17_pick_file: 'drive', e17_pick_screen: 'lock' }, 'Carry on records the FIRST Run picks');
    assert.equal(results[0][1].finished, true);
    scene.cleanup?.();
});
test('R1209 m1: the day chips show a short form of each pick from the option data; unset and no-short chips use the text defaults', async () => {
    const { scene } = await open();
    const chip = (id) => q(`[data-call-id="${id}"] .shd-tilecall`).textContent;
    assert.deepEqual(ALL.map(chip), ['?', '?', '?', '?', '?'], 'unset chips show the chipUnsetLabel default');
    setUi(ALL);
    assert.deepEqual(ALL.map(chip), ['Kept on', 'Portal', 'Own', 'Drive', 'Locked']);
    pick('converter', 'install'); pick('signin', 'hers');
    assert.deepEqual([chip('converter'), chip('signin')], ['Install', 'Hers'], 'a slip reads differently from a hold on the chip');
    scene.cleanup?.();
    const f = fixture();
    delete f.week[0].options[0].short;
    f.chipSetLabel = 'Done'; f.chipUnsetLabel = 'Blank';
    const b = await open(f);
    assert.equal(q('[data-call-id="protection"] .shd-tilecall').textContent, 'Blank', 'chipUnsetLabel from the text keys');
    pick('protection', 'pause');
    assert.equal(q('[data-call-id="protection"] .shd-tilecall').textContent, 'Done', 'an option with no short falls back to chipSetLabel');
    b.scene.cleanup?.();
});
test('R1209 m1: a short label longer than the chip can hold is dropped by cleanWeekConfig', () => {
    const f = fixture();
    f.week[0].options[0].short = 'Far too long to fit';
    f.week[0].options[1].short = 'Fine';
    const c = M.cleanWeekConfig(f);
    assert.equal(c.week[0].options[0].short, undefined);
    assert.equal(c.week[0].options[1].short, 'Fine');
    assert.equal(M.MAX_SHORT, 10);
});
test('R1209 m4: the find count wording for 0, 1 and several slips; a plain string is used for every count', () => {
    const t = { zero: 'None slipped.', one: 'One slipped.', many: '{slips} slipped.' };
    assert.equal(M.countText(t, 0), 'None slipped.');
    assert.equal(M.countText(t, 1), 'One slipped.');
    assert.equal(M.countText(t, 4), '{slips} slipped.');
    assert.equal(M.countText({ many: 'Several.' }, 0), 'Several.', 'zero falls back to many');
    assert.equal(M.countText('Same.', 3), 'Same.');
    assert.equal(M.countText(null, 3), null);
    const f = fixture();
    f.finds[0].none = { one: 'One.', many: 'Many {slips}.', bogus: 'x' };
    assert.deepEqual(M.cleanWeekConfig(f).finds[0].none, { many: 'Many {slips}.', one: 'One.' });
    f.finds[0].none = { zero: 'No many.' };
    assert.equal(M.cleanWeekConfig(f).finds[0].none, null, 'an object without many is dropped');
});
test('R1209 m4: "0 slips" is a plain sentence, many slips name the count, and a found item shows one label', async () => {
    const { scene } = await open();
    setUi(ALL);
    click('.shd-run');
    assert.equal(q('[data-find-id="oneslip"] .shd-near').textContent, 'Nothing slipped in this run. Let one call slip, and only one.');
    assert.doesNotMatch(q('.shd-finds').textContent, /\b0 slips|\{|Not shown/);
    setUi([]);
    click('.shd-run');
    assert.equal(q('[data-find-id="oneslip"] .shd-near').textContent, '5 calls slipped in this run. Let just one slip.');
    setUi(['protection', 'converter', 'signin', 'file']);
    click('.shd-run');
    const li = q('[data-find-id="oneslip"]');
    assert.equal(li.querySelector('.shd-tick').textContent, 'Found:');
    assert.doesNotMatch(li.textContent, /Found:.*Found:|Shown:/, 'one label, not two');
    assert.doesNotMatch(li.querySelector('.shd-shown').textContent, /^Found/);
    scene.cleanup?.();
});
test('R1209 m6: slip days and held days carry different classes and a text tag, not colour alone', async () => {
    const f = fixture();
    for (const c of f.week) for (const o of c.options) o.result = o.holds ? 'Held it.' : 'It slipped.';
    const { scene } = await open(f);
    setUi(['protection', 'converter', 'file', 'screen']);   // Wednesday slips
    click('.shd-run');
    const slip = q('.shd-replyslip');
    const held = q('.shd-replyheld');
    assert.match(slip.querySelector('.shd-replyday').textContent, /^Wednesday/);
    assert.equal(slip.querySelector('.shd-replytag').textContent.trim(), 'Slip');
    assert.equal(held.querySelector('.shd-replytag').textContent.trim(), 'Held');
    const css = readFileSync(join(here, '../../public/break_escape/css/shared-desk-minigame.css'), 'utf8');
    assert.match(css, /\.shd-replyslip\s*\{[^}]*border-left-color: var\(--shd-bad\)/);
    assert.match(css, /\.shd-replyheld\s*\{[^}]*border-left-color: var\(--shd-good\)/);
    assert.doesNotMatch(css, /\.shd-reply[a-z]*[^{]*\{[^}]*border-radius/, 'pixel-art UI: no radius');
    scene.cleanup?.();
});
test('M2 (R1209): each find line says plainly what the run showed, no [x] / [ ]', async () => {
    const { scene } = await open();
    setUi(ALL);
    click('.shd-run');
    const f = Object.fromEntries(qa('.shd-find').map((n) => [n.dataset.findId, n.textContent]));
    assert.ok(qa('.shd-tick').every((n) => /^(Found|Not found yet):$/.test(n.textContent)));
    assert.equal(/\[[x ]\]/.test(q('.shd-finds').textContent), false);
    assert.match(f.twoheld, /Not found yet: Slip three, hold two.*Both visitors were stopped, but you held 5 calls/);
    assert.match(f.oneslip, /Not found yet: Let one call slip.*Nothing slipped in this run\. Let one call slip, and only one\./);
    assert.match(f.fewslips, /The converter did not get through this time\./);
    setUi(['signin', 'file']);
    click('.shd-run');
    assert.match(q('[data-find-id="twoheld"]').textContent, /^Found: Slip three/);
    scene.cleanup?.();
});
test('m2 (R1209): the results list one line per day for all five picks, a slip with its cost', async () => {
    const f = fixture();
    const res = { pause: 'You paused it.', keep: 'You kept it on.', install: 'You installed it.', portal: 'Portal.', deskmsg: 'Desk.', hers: 'You signed in as her.', mine: 'Your own name.', desktop: 'Desktop.', drive: 'Drive.', leave: 'Open.', lock: 'Locked.' };
    for (const c of f.week) for (const o of c.options) if (res[o.id]) o.result = res[o.id];
    const { scene } = await open(f);
    setUi(['protection', 'converter', 'file', 'screen']);   // Wednesday slips
    click('.shd-run');
    const lines = qa('.shd-reply').map((n) => n.textContent);
    assert.equal(lines.length, 5);
    assert.deepEqual(qa('.shd-replyday').map((n) => n.textContent.split(':')[0]), ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']);
    assert.match(lines[2], /You signed in as her\./);
    assert.equal(qa('.shd-replyslip').length, 1);
    assert.equal(qa('.shd-replyheld').length, 4);
    assert.match(lines[0], /You kept it on\. Desk: Leave it on/, 'a held call shows its result then the desk reply');
    scene.cleanup?.();
});
test('a clean first Run offers Carry on and the plain invitation line; Carry on finishes the week', async () => {
    const { scene, results } = await open();
    assert.equal(q('.shd-carry'), null, 'nothing before a Run');
    setUi(ALL);
    click('.shd-run');
    assert.ok(q('.shd-carry'), 'Carry on after one clean Run');
    assert.equal(q('.shd-carryhint').textContent, 'Both visitors were stopped. Want to see what one slip changes? Change a call and run again, or carry on.');
    assert.equal(results.length, 0);
    click('.shd-carry');
    assert.equal(results.length, 1);
    assert.equal(results[0][1].finished, true);
});
test('after a slip is run Carry on stays and the invitation line goes; a second Run on an unchanged strip still carries on', async () => {
    const { scene, results } = await open();
    setUi(ALL);
    click('.shd-run');
    pick('converter', 'deskmsg');                          // unchanged by held calls
    click('.shd-run');
    assert.ok(q('.shd-carry'));
    assert.equal(scene.getTestState().sharedDeskWeek.runs, 2);
    pick('screen', 'leave');                               // a slip
    click('.shd-run');
    assert.ok(q('.shd-carry'));
    assert.equal(q('.shd-carryhint'), null, 'no invitation once a slip has been run');
    click('.shd-carry');
    assert.equal(results[0][1].finished, true);
});
test('a first Run with a slip carries on with no invitation line', async () => {
    const { scene } = await open();
    setUi(['converter']);
    click('.shd-run');
    assert.ok(q('.shd-carry'));
    assert.equal(q('.shd-carryhint'), null);
    scene.cleanup?.();
});
test('the first Run is still what the debrief records after a clean first Run and a second Run with slips', async () => {
    window.gameState = { globalVariables: FRESH() };
    const { results } = await open({ pickGlobals: PICKS });
    setUi(ALL);
    click('.shd-run');
    pick('screen', 'leave'); pick('file', 'desktop');
    click('.shd-run');
    click('.shd-carry');
    const g = window.gameState.globalVariables;
    assert.notEqual(g.e17_pick_screen, 'leave', 'the second Run slip is not recorded');
    assert.notEqual(g.e17_pick_file, 'desktop');
    assert.equal(g.e17_pick_screen, 'lock');
    assert.equal(results[0][1].finished, true);
});
test('a first-Run find ticks and a near line shows for a near strip', async () => {
    const { scene } = await open();
    setUi(['signin', 'file']);
    click('.shd-run');
    assert.deepEqual(qa('.shd-ticked').map((n) => n.dataset.findId), ['twoheld']);
    assert.match(q('.shd-ticked .shd-shown').textContent, /Three different pairs/);
    setUi(['signin', 'file', 'screen']);
    click('.shd-run');
    assert.equal(qa('.shd-ticked').length, 1, 'ticks stay');
    scene.cleanup?.();
});
test('the near line shows for a Run that meets the outcome with the wrong count', async () => {
    const { scene } = await open();
    setUi(['converter', 'screen', 'file']);
    click('.shd-run');
    assert.equal(q('[data-find-id="twoheld"] .shd-near').textContent, 'Both visitors were stopped, but you held 3 calls. Hold just two to show it.');
    scene.cleanup?.();
});
test('X part-way returns finished false, and the next open starts from Monday with nothing kept', async () => {
    const a = await open();
    setUi(ALL);
    click('.shd-run');
    pick('screen', 'leave');
    click('.shd-run');
    assert.ok(q('.shd-carry'), 'ready to carry on, but not pressed');
    a.scene.requestClose();
    assert.equal(a.results.length, 1);
    assert.equal(a.results[0][1].finished, false);
    const b = await open();
    assert.equal(q('.shd-day').textContent, 'Monday');
    assert.equal(qa('.shd-set').length, 0);
    assert.equal(q('.shd-results').hidden, true);
    assert.equal(b.scene.getTestState().sharedDeskWeek.runs, 0);
    b.scene.cleanup?.();
});
test('X before any Run also returns finished false and writes no global', async () => {
    const { scene, results } = await open({ landedGlobal: 'e17_landed' });
    scene.requestClose();
    assert.equal(results[0][1].finished, false);
});
test('hostile text goes in as text, never markup', async () => {
    const f = fixture();
    f.week[0].prompt = '<img src=x onerror=alert(1)>';
    f.week[0].options[0].label = '<b>bold</b>';
    f.week[0].options[1].reply = '<script>x</script>';
    f.visits[0].lines[0].open = '"><svg onload=1>';
    f.visits[0].title = '<i>t</i>';
    f.finds[0].shown = '<u>u</u>';
    f.points[0] = '<a href=x>p</a>';
    const { scene } = await open(f);
    setUi(['protection', 'converter', 'signin', 'file', 'screen']);
    click('.shd-run');
    assert.equal(document.querySelector('.shd-root img, .shd-root b, .shd-root script, .shd-root svg, .shd-root i, .shd-root u, .shd-root a'), null);
    assert.match(q('.shd-reply').textContent, /<script>x<\/script>/);
    scene.cleanup?.();
});
test('a config that cannot run shows a plain line and closes with finished false', async () => {
    const { scene, results } = await open({ week: [], visits: [] });
    assert.match(q('.shd-error').textContent, /not set up/);
    scene.requestClose();
    assert.equal(results[0][1].finished, false);
});
// ---- B3: Carry on writes the first Run's picks ----------------------------------------------------
const PICKS = { protection: 'e17_pick_protection', converter: 'e17_pick_converter', signin: 'e17_pick_signin', file: 'e17_pick_file', screen: 'e17_pick_screen' };
const FRESH = () => ({ e17_pick_protection: '', e17_pick_converter: '', e17_pick_signin: '', e17_pick_file: '', e17_pick_screen: '' });
const emitted = [];
window.eventDispatcher = { emit(name, data) { emitted.push([name, data]); } };
test('Carry on writes the FIRST Run picks to pickGlobals, not the second Run picks', async () => {
    window.gameState = { globalVariables: FRESH() };
    emitted.length = 0;
    const { scene, results } = await open({ pickGlobals: PICKS });
    setUi(['converter']);                                   // first Run: portal, and the other four slip
    click('.shd-run');
    assert.deepEqual(window.gameState.globalVariables, FRESH(), 'a Run alone writes nothing');
    setUi(['converter', 'screen', 'file']);                 // second Run, changed strip
    click('.shd-run');
    assert.deepEqual(window.gameState.globalVariables, FRESH(), 'nor does the second Run');
    click('.shd-carry');
    assert.deepEqual(window.gameState.globalVariables, { e17_pick_protection: 'pause', e17_pick_converter: 'portal', e17_pick_signin: 'hers', e17_pick_file: 'desktop', e17_pick_screen: 'leave' });
    assert.equal(emitted.filter(([n]) => n.startsWith('global_variable_changed:e17_pick_')).length, 5, 'one change event per pick');
    assert.deepEqual(results[0][1], { finished: true }, 'closeResult is unchanged');
    scene.cleanup?.();
});
test('a pick already equal is not rewritten', async () => {
    window.gameState = { globalVariables: { ...FRESH(), e17_pick_protection: 'pause', e17_pick_screen: 'leave' } };
    emitted.length = 0;
    const { scene } = await open({ pickGlobals: PICKS });
    setUi([]);
    click('.shd-run');
    setUi(['screen']);
    click('.shd-run');
    click('.shd-carry');
    const names = emitted.filter(([n]) => n.startsWith('global_variable_changed:e17_pick_')).map(([n]) => n.replace('global_variable_changed:', ''));
    assert.deepEqual(names.sort(), ['e17_pick_converter', 'e17_pick_file', 'e17_pick_signin']);
    scene.cleanup?.();
});
test('X after a Run, or after two, writes no pick', async () => {
    window.gameState = { globalVariables: FRESH() };
    const a = await open({ pickGlobals: PICKS });
    setUi(ALL);
    click('.shd-run');
    a.scene.requestClose();
    assert.deepEqual(window.gameState.globalVariables, FRESH());
    const b = await open({ pickGlobals: PICKS });
    setUi(ALL); click('.shd-run'); pick('screen', 'leave'); click('.shd-run');
    assert.ok(q('.shd-carry'));
    b.scene.requestClose();
    assert.deepEqual(window.gameState.globalVariables, FRESH());
    assert.equal(b.results[0][1].finished, false);
});
test('close with X then reopen: Carry on writes the first Run of the later sitting', async () => {
    window.gameState = { globalVariables: FRESH() };
    const a = await open({ pickGlobals: PICKS });
    setUi([]);                                              // careless first Run: nothing held
    click('.shd-run');
    a.scene.requestClose();
    assert.deepEqual(window.gameState.globalVariables, FRESH(), 'X writes nothing');
    const b = await open({ pickGlobals: PICKS });
    setUi(ALL);                                             // first Run of the new sitting: everything safe
    click('.shd-run');
    pick('screen', 'leave');
    click('.shd-run');
    click('.shd-carry');
    assert.equal(window.gameState.globalVariables.e17_pick_protection, 'keep', 'the pre-X Run is not remembered');
    assert.equal(window.gameState.globalVariables.e17_pick_converter, 'portal');
    b.scene.cleanup?.();
});
test('no pickGlobals, no writes; an unknown call id or a non-string name is skipped', async () => {
    window.gameState = { globalVariables: {} };
    emitted.length = 0;
    const a = await open();
    setUi(ALL); click('.shd-run'); pick('screen', 'leave'); click('.shd-run'); click('.shd-carry');
    assert.deepEqual(window.gameState.globalVariables, {});
    assert.equal(emitted.filter(([n]) => /e17_pick_|_pick/.test(n)).length, 0);
    const b = await open({ pickGlobals: { nocall: 'x_pick', screen: 7, file: 'f_pick' } });
    setUi([]); click('.shd-run'); pick('screen', 'lock'); click('.shd-run'); click('.shd-carry');
    assert.deepEqual(window.gameState.globalVariables, { f_pick: 'desktop' });
});
test('the tiles and the Run button sit in one dock stuck to the bottom, after the call card', async () => {
    const { scene } = await open();
    const dock = q('.shd-dock');
    assert.ok(dock, 'a dock');
    assert.ok(dock.querySelector('.shd-strip') && dock.querySelector('.shd-run'), 'tiles and Run inside it');
    assert.ok(q('.shd-callcard').compareDocumentPosition(dock) & 4, 'dock follows the call card');
    const css = readFileSync(join(here, '../../public/break_escape/css/shared-desk-minigame.css'), 'utf8');
    assert.match(css, /\.shd-dock \{[^}]*position: sticky;[^}]*bottom: 0/);
    scene.cleanup?.();
});
test('the harness saw no console errors', () => { assert.deepEqual(errors, []); });
