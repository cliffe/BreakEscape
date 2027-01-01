// eh_lodge: the evening's clocks start once, on lodge_evening_started, however the opening call goes. Heard to its end, the
// call's last line sets it together with eh_briefing_done (the finished-call timing is unchanged). Hung up early, trigger
// t_lodge_evening_hung_up sets it (and lodge_brief_cut, so the thread says "Call me back"). Never answered, the porch
// (t_lodge_evening_porch) or timer lodge_evening_fallback_t (3 minutes of game time, held while the player is busy or the
// tutorial prompt is up) sets it. eh_briefing_done keeps meaning "heard the whole briefing": the call rings until then.
// The timers run through the real ScenarioTimerDispatcher (reloads through exportState / saved), the tide's drift through
// the real doom model, and the ink through inkjs.
// Run with: node test/js/lodge-evening-start.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { renderScenario } from './helpers/mapping-sim.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

// ---- a window with a working event bus, a phone-chat flag and the tutorial prompt -----------------------------------
let openScene = null;
let promptUp = false;
const listeners = new Map();
const bus = {
    on(ev, fn) { if (!listeners.has(ev)) listeners.set(ev, []); listeners.get(ev).push(fn); },
    off(ev, fn) { listeners.set(ev, (listeners.get(ev) || []).filter((f) => f !== fn)); },
    emit(ev, data) { for (const fn of [...(listeners.get(ev) || [])]) fn(data); },
};
globalThis.window = {
    gameState: { globalVariables: {} },
    eventDispatcher: bus,
    isVmContextActive: () => false,
    MinigameFramework: { isOpen: (name) => openScene === name },
};
globalThis.document = { querySelector: (sel) => (promptUp && sel === '.tutorial-prompt-overlay' ? {} : null) };

const applyUrl = dataUrl('export function applyActions() { return []; }');
const dSrc = readFileSync(join(js, 'ui/scenario-timer-dispatcher.js'), 'utf8')
    .split("'../systems/apply-actions.js'").join(`'${applyUrl}'`)
    .split("'../utils/parse-literal.js'").join(`'${dataUrl(readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'))}'`);
const { ScenarioTimerDispatcher } = await import(dataUrl(dSrc));
const { evaluateActionCondition } = await import(join(js, 'utils/global-condition.js'));
const doomModel = await import(join(js, 'systems/doom-model.js'));

const { scenario: sc, error } = renderScenario('eh_lodge');
assert.ok(sc, error);
const EVENING = 'lodge_evening_started';
const CLOCKS = ['lodge_quay_glimpse_t', 'pq_last_bell_t', 'lodge_laptop_nudge_t'];
const FALLBACK = 'lodge_evening_fallback_t';
const trig = (id) => sc.triggers.find((t) => t.id === id);
const handler = Object.values(sc.rooms).flatMap((rm) => rm.npcs || []).find((n) => n.id === 'ded_l_handler');

const quiet = (fn) => { const s = [console.log, console.warn]; console.log = console.warn = () => {}; try { return fn(); } finally { [console.log, console.warn] = s; } };
let clock = 1_000_000;
const realNow = Date.now;
Date.now = () => clock;

/** One game: the lodge's own timers, a fresh bus, the scenario's starting globals (plus any given). */
function game(extra = {}, saved = null, startTime = undefined) {
    listeners.clear();
    openScene = null;
    promptUp = false;
    window.gameState.globalVariables = { ...sc.globalVariables, ...extra };
    const timers = sc.timers.filter((t) => [...CLOCKS, FALLBACK].includes(t.id)).map((t) => JSON.parse(JSON.stringify(t)));
    const opts = saved ? { saved, startTime } : {};
    const d = quiet(() => new ScenarioTimerDispatcher({ timers }, opts));
    const g = {
        d,
        G: window.gameState.globalVariables,
        at: (ms) => { clock = d.startTime + ms; quiet(() => d.update(clock)); },
        set(key, value) {
            const old = g.G[key];
            g.G[key] = value;
            if (old !== value) bus.emit(`global_variable_changed:${key}`, { name: key, value, oldValue: old });
        },
        /** A scenario trigger, as scenario-triggers.js runs it: its condition, then its set_global actions. */
        fire(id) {
            const t = trig(id);
            if (t.condition && !evaluateActionCondition(t.condition, g.G)) return false;
            for (const a of t.actions) if (a.type === 'set_global') g.set(a.key, a.value);
            return true;
        },
        started: (id) => d._timerStartTimes.get(id),
        save: () => ({ ...quiet(() => d.exportState(clock)), elapsedMs: clock - d.startTime }),
    };
    return g;
}

// ---- data -------------------------------------------------------------------------------------------------------------
test('every clock reads lodge_evening_started; the briefing readers keep eh_briefing_done', () => {
    assert.equal(sc.globalVariables[EVENING], false);
    assert.equal(sc.globalVariables.lodge_brief_cut, false);
    for (const id of CLOCKS) assert.equal(sc.timers.find((t) => t.id === id).startOnGlobal, EVENING, id);
    assert.equal(sc.doom.showWhen, EVENING);
    assert.equal(sc.doom.drift.from, EVENING);
    // The errand text needs the evening only: it says nothing that the briefing told
    const errand = handler.eventMappings.find((m) => m.eventPattern === 'npc_picked_up:*');
    assert.match(errand.condition, /globalVars\.lodge_evening_started === true/);
    assert.doesNotMatch(errand.condition, /eh_briefing_done/);
    // In-person opening (27 Dec): no call rings; the opening's closing step sets the briefing flag and the evening
    // together, as the call's last line did, and the task still ticks on the briefing flag
    assert.equal(handler.timedConversation, undefined);
    assert.equal(trig('t_lodge_brief_answered').on, 'global_variable_changed:eh_briefing_done');
    // Nothing else in the scenario names the briefing flag, but the turn call's three rows (it rings only after the first call)
    // and the narrator line's row, which fires on it
    const uses = [];
    const walk = (v, p) => {
        if (typeof v === 'string') { if (v.includes('eh_briefing_done')) uses.push(p); return; }
        if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) if (!k.startsWith('_')) walk(x, `${p}.${k}`); // _why notes are for authors
    };
    walk(sc, '');
    assert.deepEqual(uses.map((p) => p.replace(/\.\d+\./g, '.N.')).sort(), [
        '.triggers.N.condition',
        '.triggers.N.on',
        '.rooms.lodge_quay.npcs.N.eventMappings.N.condition',
        '.rooms.lodge_quay.npcs.N.eventMappings.N.condition',
        '.rooms.lodge_quay.npcs.N.eventMappings.N.eventPattern',
        '.rooms.lodge_quay.npcs.N.eventMappings.N.eventPattern',
    ].sort());
});

test('the in-person opening plays once, then opens the casebook on its key once and leaves the quay', () => {
    const npcs = sc.rooms.lodge_quay.npcs;
    const o = npcs.find((n) => n.id === 'ded_l_opening_handler');
    // Last person in the list, so no earlier mapping moves. Phone contacts (no mappings) may follow it.
    const after = npcs.slice(npcs.indexOf(o) + 1);
    assert.ok(after.every((n) => n.npcType === 'phone' && !n.eventMappings), 'only phone contacts follow it');
    assert.equal(o.npcType, 'person');
    assert.equal(o.hiddenIf, 'globalVars.ded_l_opening_done === true');
    assert.equal(o.unlockableAvatar, false);
    assert.deepEqual([o.timedConversation.waitForEvent, o.timedConversation.targetKnot, o.timedConversation.skipIfGlobal, o.timedConversation.disableClose],
        ['game_loaded', 'opening', 'ded_l_opening_done', true]);
    const [row, ...rest] = o.eventMappings;
    assert.equal(rest.length, 0);
    assert.equal(row.eventPattern, 'conversation_closed:ded_l_opening_handler');
    assert.equal(row.onceOnly, true);
    assert.match(row.condition, /ded_l_opening_done === true && !globalVars\.ded_l_opening_key_shown/);
    assert.deepEqual(row.setGlobal, { ded_l_opening_key_shown: true });
    assert.equal(row.setVisible, false);
    assert.deepEqual(row.openMinigame, { type: 'case-file', minigameData: { mode: 'deduction', openKey: true } });
    assert.equal(sc.globalVariables.lodge_inperson_on, true);
    assert.equal(sc.globalVariables.ded_l_opening_done, false);
    assert.equal(sc.globalVariables.ded_l_opening_key_shown, false);
    assert.equal(sc.show_scenario_brief, 'on_resume');
});

test('the three ways in are wired as described', () => {
    const hung = trig('t_lodge_evening_hung_up');
    assert.equal(hung.on, 'phone_call_hung_up:ded_l_handler');
    assert.equal(hung.condition, '!globalVars.eh_briefing_done');
    assert.deepEqual(hung.actions.map((a) => [a.key, a.value]), [['lodge_brief_cut', true], [EVENING, true]]);
    const porch = trig('t_lodge_evening_porch');
    assert.equal(porch.on, 'room_entered:lodge_porch');
    assert.equal(porch.condition, `!globalVars.${EVENING}`);
    const fb = sc.timers.find((t) => t.id === FALLBACK);
    assert.equal(fb.startOnGlobal, undefined, 'counts from the game start');
    assert.equal(fb.delayMs, 3 * 60 * 1000);
    assert.equal(fb.waitUntilIdle, true);
    assert.equal(fb.condition, `!globalVars.${EVENING}`);
    assert.deepEqual(fb.setGlobal, { [EVENING]: true });
});

// ---- ink ---------------------------------------------------------------------------------------------------------------
const compiled = readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_handler.json'), 'utf8').replace(/^\uFEFF/, '');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
function talk(knot, picks, vars = {}) {
    const story = new Story(compiled);
    story.variablesState.rite_call = 0;
    for (const [k, v] of Object.entries(vars)) story.variablesState[k] = v;
    story.ChoosePathString(knot);
    const out = [];
    const run = () => { while (story.canContinue) out.push({ text: story.Continue().trim(), tags: [...(story.currentTags || [])] }); };
    run();
    for (const p of picks) {
        story.ChooseChoiceIndex(story.currentChoices.findIndex((c) => c.text.includes(p)));
        run();
    }
    return out;
}

test('the finished call sets the evening on the same line as the briefing, inside and outside', () => {
    for (const lodge_inside of [false, true]) {
        // An older game (no turn call) hears the key, the rules and the lesson offer in this call
        const lines = talk('brief_call', ['Go on', 'work it out myself'], { lodge_inside });
        const at = (tag) => lines.findIndex((l) => l.tags.includes(tag));
        assert.ok(at('set_global:eh_briefing_done:true') >= 0);
        assert.equal(at(`set_global:${EVENING}:true`), at('set_global:eh_briefing_done:true'), 'one line, one moment');
        assert.equal(lines.filter((l) => l.tags.includes(`set_global:${EVENING}:true`)).length, 1);
    }
    // No earlier line starts the evening: a call in progress has not started it
    const opening = talk('brief_call', []);
    assert.ok(opening.every((l) => !l.tags.some((t) => t.startsWith(`set_global:${EVENING}`))));
});

test('the thread before the briefing: answer the call, or call back once it was cut short; neither assumes the briefing', () => {
    const before = talk('start', []).map((l) => l.text).join(' ');
    assert.match(before, /^Answer my call, or call me back\./);
    const cut = talk('start', [], { lodge_brief_cut: true }).map((l) => l.text).join(' ');
    assert.match(cut, /^Call me back\./);
    assert.doesNotMatch(cut, /casebook|tide|cultist/i);
    // Heard to the end: the hub, whatever lodge_brief_cut says
    const after = talk('start', [], { eh_briefing_done: true, lodge_brief_cut: true });
    assert.doesNotMatch(after.map((l) => l.text).join(' '), /Call me back|Answer my call/);
});

test('the way below opens for a player who never heard the briefing: the thread goes to the hub, where Go below is', () => {
    for (const open of ['pq_last_bell', 'pq_seal', 'pq_wrong_ko_finale']) {
        const lines = talk('start', [], { lodge_brief_cut: true, [open]: true });
        assert.doesNotMatch(lines.map((l) => l.text).join(' '), /Call me back|Answer my call/, open);
        assert.ok(!lines.some((l) => l.tags.includes('exit_conversation')), `${open}: the thread stays open`);
    }
});

test('a call back after the clocks started does not promise a full hour', () => {
    // The hour is said by the turn call; an older game (no turn call) hears it in the first call
    for (const [knot, picks, base] of [['turn_call', ['A sea god'], { lodge_turn_on: true }], ['brief_call', ['Go on'], {}]]) {
        const hour = (globals) => talk(knot, picks, { ...base, ...globals }).map((l) => l.text).join(' ');
        assert.match(hour({}), /You've got about an hour before the last bell\./, knot);
        const late = hour({ call_is_callback: true, lodge_brief_cut: true, [EVENING]: true });
        assert.match(late, /You've got under an hour before the last bell\./, knot);
        assert.doesNotMatch(late, /about an hour/, knot);
    }
});

// ---- the clocks ---------------------------------------------------------------------------------------------------------
test('finished call: the clocks start at its end, exactly as before; the fallback then does nothing', () => {
    const g = game();
    g.at(30_000);
    for (const id of CLOCKS) assert.equal(g.started(id), null, `${id} dormant during the call`);
    g.at(95_000);
    g.set('eh_briefing_done', true);
    g.set(EVENING, true);
    const t0 = clock;
    for (const id of CLOCKS) assert.equal(g.started(id), t0, id);
    g.at(180_000);
    g.at(200_000);
    assert.ok(g.d.firedTimers.has(FALLBACK), 'the fallback ran its condition and stopped');
    for (const id of CLOCKS) assert.equal(g.started(id), t0, `${id} not restarted`);
});

test('call hung up early: the hang-up starts the clocks once; a second hang-up on a callback changes nothing', () => {
    const g = game();
    g.at(40_000);
    assert.ok(g.fire('t_lodge_evening_hung_up'));
    assert.equal(g.G.lodge_brief_cut, true);
    assert.equal(g.G.eh_briefing_done, false, 'the briefing is still owed');
    const t0 = clock;
    for (const id of CLOCKS) assert.equal(g.started(id), t0, id);
    g.at(100_000);
    g.fire('t_lodge_evening_hung_up');
    assert.equal(g.fire('t_lodge_evening_porch'), false);
    for (const id of CLOCKS) assert.equal(g.started(id), t0, `${id} not restarted`);
    // The callback heard to its end sets the briefing; the evening tag is a no-op
    g.set('eh_briefing_done', true);
    g.set(EVENING, true);
    for (const id of CLOCKS) assert.equal(g.started(id), t0);
    assert.equal(g.fire('t_lodge_evening_hung_up'), false, 'briefed: a later hang-up is not a cut briefing');
});

test('never answered: the porch starts the evening', () => {
    const g = game();
    g.at(50_000);
    assert.ok(g.fire('t_lodge_evening_porch'));
    for (const id of CLOCKS) assert.equal(g.started(id), clock, id);
    assert.equal(g.G.eh_briefing_done, false);
});

test('never answered, still on the quay: the fallback starts the evening after 3 minutes, not during a call or under the tutorial prompt', () => {
    const g = game();
    g.at(179_999);
    assert.equal(g.G[EVENING], false);
    promptUp = true;
    g.at(180_000);
    g.at(240_000);
    assert.equal(g.G[EVENING], false, 'held under the tutorial prompt');
    promptUp = false;
    openScene = 'phone-chat';
    g.at(250_000);
    assert.equal(g.G[EVENING], false, 'held while the call is open');
    openScene = null;
    g.at(260_000);
    assert.equal(g.G[EVENING], true);
    for (const id of CLOCKS) assert.equal(g.started(id), clock, id);
});

test('a call answered late and heard to its end while the fallback is held: the call sets the evening, the fallback stays out', () => {
    const g = game();
    openScene = 'phone-chat';
    g.at(170_000);
    g.at(200_000);
    g.set('eh_briefing_done', true);
    g.set(EVENING, true);
    const t0 = clock;
    openScene = null;
    g.at(201_000);
    assert.ok(g.d.firedTimers.has(FALLBACK));
    for (const id of CLOCKS) assert.equal(g.started(id), t0);
});

// ---- reloads -----------------------------------------------------------------------------------------------------------
test('reload before the call or while it rings: the fallback keeps its game time', () => {
    const g = game();
    g.at(120_000);
    const saved = g.save();
    clock += 5_000; // the page reloads
    const g2 = game({}, saved);
    g2.at(179_999 - 120_000 + 120_000);
    assert.equal(g2.G[EVENING], false);
    g2.at(180_000);
    assert.equal(g2.G[EVENING], true, 'due at 3 minutes of game time, not 3 minutes after the reload');
});

// A reload mid-call emits phone_call_missed, which no trigger reads: the porch or the fallback starts the evening, or the
// player calls back and hangs up or finishes
test('reload mid-call (nothing set yet): the evening has not started and starts by any of the three ways after', () => {
    const g = game();
    openScene = 'phone-chat';
    g.at(60_000);
    const saved = g.save();
    clock += 5_000;
    const g2 = game({}, saved);
    for (const id of CLOCKS) assert.equal(g2.started(id), null);
    g2.at(70_000);
    assert.ok(g2.fire('t_lodge_evening_hung_up'));
    for (const id of CLOCKS) assert.equal(g2.started(id), clock);
});

for (const how of ['finished', 'hung up', 'porch', 'fallback']) {
    test(`reload after the clocks started (${how}): they resume, the fallback does not run again, nothing restarts`, () => {
        const g = game();
        if (how === 'fallback') g.at(180_000);
        else {
            g.at(90_000);
            if (how === 'finished') { g.set('eh_briefing_done', true); g.set(EVENING, true); }
            if (how === 'hung up') g.fire('t_lodge_evening_hung_up');
            if (how === 'porch') g.fire('t_lodge_evening_porch');
        }
        const t0 = clock;
        g.at((t0 - g.d.startTime) + 600_000);
        const saved = g.save();
        const globals = { ...g.G };
        clock += 5_000;
        const g2 = game(globals, saved, g.d.startTime);
        for (const id of ['pq_last_bell_t']) {
            const ran = clock - g2.started(id);
            assert.ok(Math.abs(ran - 605_000) <= 5_000, `${id} resumes from about ten minutes (ran ${ran})`);
        }
        assert.ok(g2.d.firedTimers.has(FALLBACK), 'the fallback is done for good');
        const before = g2.started('pq_last_bell_t');
        g2.set(EVENING, true);
        g2.fire('t_lodge_evening_porch');
        g2.at(clock - g2.d.startTime + 1000);
        assert.equal(g2.started('pq_last_bell_t'), before, 'no double start');
    });
}

// ---- the tide --------------------------------------------------------------------------------------------------------
test('the tide drifts from the moment the evening starts, and a second write does not move that moment', () => {
    // The shape the server sends (doom_model.rb), as in lodge-tide-sim
    const { start, max, drift, thresholds } = sc.doom;
    const cfg = {
        start, max, sources: {}, serverOnly: [], thresholds: thresholds.map((t) => [t.id, t.at]),
        drift: { perMinute: drift.perMinute, until: drift.until, from: drift.from, fromDefault: sc.globalVariables[EVENING] },
    };
    const st = doomModel.freshState ? doomModel.freshState() : { added: 0, applied: {}, recent: [], activeMs: 0, lastTickAt: null, driftFromMs: null, crossed: [] };
    const globals = { ...sc.globalVariables, eh_briefing_done: false };
    const tick = (t) => doomModel.tick(cfg, st, t, { globals });
    tick(1000);
    tick(61_000);
    assert.equal(st.driftFromMs, null, 'no drift before the evening');
    globals[EVENING] = true; // cut short: no briefing
    tick(121_000);
    const from = st.driftFromMs;
    assert.ok(Number.isFinite(from));
    globals.eh_briefing_done = true;
    tick(181_000);
    assert.equal(st.driftFromMs, from);
});

test.after(() => { Date.now = realNow; });
