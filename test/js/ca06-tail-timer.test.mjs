// ca06 R9: run the real ScenarioTimerDispatcher over ca06's Zainab permit timers. The 45 s tail counts from the
// question being put (kit_ca06_notice_choice becoming 'asked'), never from the notice read (kit_ca06_asked).
// Run with: node --test test/js/ca06-tail-timer.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const load = (p) => JSON.parse(readFileSync(join(root, p), 'utf8').replace(/<%[\s\S]*?%>/g, ''));
const full = load('scenarios/ca06_texts_and_qr/scenario.json.erb');

const listeners = new Map();
const bus = {
    on(e, h) { (listeners.get(e) || listeners.set(e, []).get(e)).push(h); },
    off() {},
    emit(e, p) { for (const h of listeners.get(e) || []) h(p); }
};
globalThis.window = { gameState: { globalVariables: {} }, eventDispatcher: bus };
const hints = [];
const applyUrl = dataUrl('export function applyActions(a) { for (const x of a) globalThis.__hints.push(x.message); return []; }');
globalThis.__hints = hints;
const src = readFileSync(join(js, 'ui/scenario-timer-dispatcher.js'), 'utf8')
    .split("'../systems/apply-actions.js'").join(`'${applyUrl}'`)
    .split("'../utils/parse-literal.js'").join(`'${pathToFileURL(join(js, 'utils/parse-literal.js')).href}'`);
const { ScenarioTimerDispatcher } = await import(dataUrl(src));
await import(join(js, 'utils/global-condition.js'));


const quiet = (fn) => { const s = [console.log, console.warn]; console.log = console.warn = () => {}; try { return fn(); } finally { [console.log, console.warn] = s; } };
const ids = ['kit_ca06_t_tail', 'kit_ca06_t_done', 'kit_ca06_t_done_out'];
const make = (initial = {}, opts = {}) => {
    listeners.clear(); hints.length = 0;
    const gv = { ...full.globalVariables, ...initial };
    window.gameState.globalVariables = gv;
    const d = quiet(() => new ScenarioTimerDispatcher({ timers: full.timers.filter((t) => ids.includes(t.id)) }, opts));
    const set = (k, v) => { gv[k] = v; quiet(() => bus.emit(`global_variable_changed:${k}`, { value: v })); };
    return { d, gv, set, at: (ms) => quiet(() => d.update(Date.now() + ms)) };
};

test('notice read, question never put: no silent at 60 s or 120 s (the old bug fired it at 45 s)', () => {
    const { gv, set, at } = make();
    set('kit_ca06_out', true);
    set('kit_ca06_asked', true);
    at(60000);
    assert.equal(gv.kit_ca06_notice_choice, '');
    at(120000);
    assert.equal(gv.kit_ca06_notice_choice, '', 'still unresolved, so a later talk gets the question');
});

test('question put (ink writes asked), no answer: silent 45 s later, not before', () => {
    const { gv, set, at } = make();
    set('kit_ca06_out', true);
    set('kit_ca06_asked', true);
    set('kit_ca06_notice_choice', 'asked');
    at(0);   // the first frame starts the quiet spell (no chat is open in this harness)
    at(30000);
    assert.equal(gv.kit_ca06_notice_choice, 'asked');
    at(50000);
    assert.equal(gv.kit_ca06_notice_choice, 'silent');
});

test('a real answer inside the 45 s is never overwritten', () => {
    const { gv, set, at } = make();
    set('kit_ca06_out', true);
    set('kit_ca06_notice_choice', 'asked');
    set('kit_ca06_notice_choice', 'check');
    at(60000);
    assert.equal(gv.kit_ca06_notice_choice, 'check');
});

test('backstops: done is set 145 s after out when never asked, and 85 s after an ask', () => {
    let m = make();
    m.set('kit_ca06_out', true);
    m.at(0);
    m.at(140000);
    assert.equal(m.gv.kit_ca06_done, false);
    m.at(150000);
    assert.equal(m.gv.kit_ca06_done, true);
    m = make();
    m.set('kit_ca06_out', true);
    m.set('kit_ca06_asked', true);
    m.at(0);
    m.at(90000);
    assert.equal(m.gv.kit_ca06_done, true);
});

test('reload resume: the quiet spell restarts after a reload, so a tail saved 30 s in lapses a full 45 s after the first frame', () => {
    const { gv, at } = make(
        { kit_ca06_out: true, kit_ca06_asked: true, kit_ca06_notice_choice: 'asked' },
        { saved: { elapsedMs: 30000, started: { kit_ca06_t_tail: 30000 } } });
    at(0);
    at(20000);
    assert.equal(gv.kit_ca06_notice_choice, 'asked', 'not yet: the quiet spell restarted at the reload');
    at(44000);
    assert.equal(gv.kit_ca06_notice_choice, 'asked');
    at(46000);
    assert.equal(gv.kit_ca06_notice_choice, 'silent', 'silent a tail after the reload');
});

test('R11: after the debrief nothing re-asks (bark, ask and every re-arm carry the clause) and Finish closes the notice task', () => {
    const npc = (full.rooms.training_room.npcs || []).find((n) => n.id === 'kit_zainab_hussain');
    const maps = npc.eventMappings;
    const clause = 'globalVars.kit_ca06_debriefed !== true';
    const bark = maps.filter((m) => m.targetKnot === 'ca06_visit');
    const asks = maps.filter((m) => m.setGlobal && 'kit_ca06_asked' in m.setGlobal);
    const cues = maps.filter((m) => m.askCue);
    assert.ok(bark.length >= 2 && asks.length >= 2 && cues.length >= 2, 'bark, ask and cue, live and re-armed');
    for (const m of [...bark, ...asks, ...cues]) assert.ok(m.condition.includes(clause), `${m.eventPattern}: ${m.condition}`);
    // the re-arms (game_loaded) are the ones the kit builds itself
    assert.equal(maps.filter((m) => m.eventPattern === 'game_loaded' && m.condition.includes(clause)).length, 4);
    const host = full.rooms.training_room.npcs.flatMap((n) => n.eventMappings || []);
    const skip = host.filter((m) => m.skipTask === 'read_parking_notice');
    assert.equal(skip.length, 2);
    assert.ok(skip.some((m) => m.condition.includes("done.includes('debrief')") && m.condition.includes('kit_ca06_out === true') && m.condition.includes('kit_ca06_done !== true')));
});
