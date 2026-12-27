// eh_lodge, tide slice 11: the sleepwalker on the terrace and the lesser creature, on the REAL rendered lodge.
// The lodge is rendered by the validator's ERB path. Its tide timers (and the early Deep One's scene timers) run on the
// real ScenarioTimerDispatcher, on a virtual clock; the handler's tide mappings and the terrace pair's mappings are replayed
// here (setGlobal, setVisible, walkIn, walkOut, reveal_hostiles, hint, timed text). The walker's ink is the lodge's own.
// Routes: talked back; ignored -> creature -> beaten; sent back by the Deep One (after a fight, a knock-out, leaving);
// avoided; the early Deep One up; the Deep One due before the climb-out; the finale mid-event; a reload in each state.
// Checked throughout: the lesser creature is never up with the Deep One or with the early Deep One, and the boatman's
// text comes once on every end after the walker went in, never during the Deep One's arrival and never at the finale.
// Failure messages name ids only. Run with: node test/js/eh-lodge-tide-sleeper.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { renderScenario, holds, root } from './helpers/mapping-sim.mjs';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (p) => readFileSync(join(js, p), 'utf8');

const rendered = renderScenario('eh_lodge');
assert.ok(rendered.scenario, 'the lodge renders');
const sc = rendered.scenario;

let clock = 1_000_000;
Date.now = () => clock;
let listeners = {};
let fighting = false;
let knockedOut = false;
globalThis.window = {
    gameState: { globalVariables: {} },
    eventDispatcher: {
        on: (ev, f) => { (listeners[ev] ||= []).push(f); },
        off() {},
        emit: (ev, d) => (listeners[ev] || []).forEach((f) => f(d))
    },
    playerInFight: () => fighting,
    playerIsKnockedOut: () => knockedOut
};
['log', 'warn', 'info'].forEach((k) => { console[k] = () => {}; });
await import(join(js, 'utils/global-condition.js'));
const parseUrl = dataUrl(read('utils/parse-literal.js'));
const { ScenarioTimerDispatcher } = await import(dataUrl(read('ui/scenario-timer-dispatcher.js')
    .split("'../systems/apply-actions.js'").join(`'${dataUrl('export function applyActions() { return []; }')}'`)
    .split("'../utils/parse-literal.js'").join(`'${parseUrl}'`)));

function npcById(id) {
    for (const [room, r] of Object.entries(sc.rooms)) for (const n of r.npcs || []) if (n.id === id) return { room, npc: n };
    assert.fail(`${id} is not in the lodge`);
}
const handler = npcById('ded_l_handler').npc;
const walkerAt = npcById('tide_sleeper_walker');
const beastAt = npcById('ded_l_tide_sleeper_beast');
const walker = walkerAt.npc, beast = beastAt.npc;
assert.equal(walkerAt.room, 'lodge_terrace');
assert.equal(beastAt.room, 'lodge_terrace');
assert.equal(npcById('ded_l_early_deep_a').room, 'lodge_terrace');

const TIDE = /tide_sleeper|tide_deep|lodge_deep_a|lodge_ko_deep_a/;
const handlerMaps = handler.eventMappings.map((m, i) => [m, i]).filter(([m]) => TIDE.test(m.eventPattern + ' ' + (m.condition || '') + ' ' + Object.keys(m.setGlobal || {}).join(' ')));
const TIMERS = sc.timers.filter((t) => t.id.startsWith('tide_') || t.id.startsWith('lodge_deep_a_'));
const timerById = (id) => { const t = sc.timers.find((x) => x.id === id); assert.ok(t, `timer ${id}`); return t; };
const BOATMAN = 'A fisherman just rang.';
const SLIPPED = 'Out on the terrace, the wet thing has slipped back into the sea.';

/** A game: what a save keeps (globals, recorded visibility, used onceOnly rows, timers) and one page load on top. */
function game() {
    const globals = structuredClone(sc.globalVariables);
    const vis = new Map();
    const used = new Set();
    const log = { texts: [], hints: [], reveals: 0, walkIns: 0, walkOuts: 0, footsteps: 0, crashes: 0, together: [] };
    let timers = null;
    let terrace = false; // the terrace pair's mappings listen once the terrace has loaded since the last reload
    const shown = (npc) => vis.get(npc.id) ?? npc.behavior.initiallyHidden !== true;

    function check(at) {
        if (globals.tide_sleeper_beast_up && globals.tide_deep_up) log.together.push(`${at}: with the Deep One`);
        if (globals.tide_sleeper_beast_up && globals.lodge_deep_a_turned && !globals.lodge_ko_deep_a) log.together.push(`${at}: with the early Deep One`);
    }
    function set(key, value) {
        if (globals[key] === value) return;
        const oldValue = globals[key];
        globals[key] = value;
        check(key);
        window.eventDispatcher.emit(`global_variable_changed:${key}`, { name: key, value, oldValue });
        fire(`global_variable_changed:${key}`, { name: key, value, oldValue });
    }
    function apply(npc, m) {
        if (m.sendTimedMessage) log.texts.push(m.sendTimedMessage.message);
        for (const [k, v] of Object.entries(m.setGlobal || {})) set(k, v);
        if (m.setVisible !== undefined) vis.set(npc.id, m.setVisible);
        if (m.walkIn) { vis.set(npc.id, true); log.walkIns++; }
        if (m.walkOut) { vis.set(npc.id, false); log.walkOuts++; }
        for (const a of m.actions || []) {
            if (a.type === 'reveal_hostiles') { a.npcs.forEach((n) => vis.set(n, true)); log.reveals++; }
            else if (a.type === 'hint') log.hints.push(a.message);
            else if (a.type !== 'play_sound') assert.fail(`unhandled mapping action ${a.type}`);
        }
    }
    function fire(pattern, data = {}) {
        const rows = [...handlerMaps.map(([m, i]) => [handler, m, i]),
            ...(terrace ? [walker, beast].flatMap((n) => n.eventMappings.map((m, i) => [n, m, i])) : [])];
        for (const [npc, m, i] of rows) {
            const id = `${npc.id}#${i}`;
            if (m.eventPattern !== pattern || used.has(id)) continue;
            let ok;
            try { ok = holds(m.condition, { data, globals }); } catch (e) { assert.fail(`${id}: condition not readable`); }
            if (!ok) continue;
            if (m.onceOnly) used.add(id);
            apply(npc, m);
        }
    }
    function load() {
        const saved = timers ? timers.exportState() : undefined;
        listeners = {};
        fighting = false;
        knockedOut = false;
        terrace = false;
        window.gameState.globalVariables = globals;
        timers = new ScenarioTimerDispatcher(structuredClone({ timers: TIMERS }), { saved });
        timers._executeSetGlobal = (u) => Object.entries(u).forEach(([k, v]) => set(k, v));
        timers._runActions = (t) => {
            for (const a of t.actions || []) {
                if (a.type === 'play_sound' && a.sound === 'footsteps') log.footsteps++;
                else if (a.type === 'screen_shake') log.crashes++;
                else if (a.type === 'hint') log.hints.push(a.message);
                else if (a.type === 'set_global') set(a.key, a.value);
                else if (a.type === 'reveal_hostiles') a.npcs.forEach((n) => vis.set(n, true));
            }
            return [];
        };
    }
    const g = {
        globals, log, set, load, timers: () => timers,
        reload() { load(); fire('game_loaded'); },
        enterTerrace() { terrace = true; fire('room_entered:lodge_terrace'); },
        /** Knocked down: the KO leaves it lying (not standing), and globalVarOnKO writes its down global. */
        koBeast() { vis.set(beast.id, false); set('tide_sleeper_beast_down', true); },
        /** Run the timers for `ms` of game time, a quarter second a frame. */
        wait(ms = 1000) { for (let t = 0; t < ms; t += 250) { clock += 250; timers.update(clock); } },
        walkerShown: () => shown(walker),
        beastShown: () => shown(beast),
        boatman: () => log.texts.filter((t) => t.startsWith(BOATMAN)).length,
        slipped: () => log.hints.filter((h) => h === SLIPPED).length
    };
    load();
    return g;
}
function warned() {
    const g = game();
    g.enterTerrace();
    g.set('tide_sleeper_due', true);
    g.wait(1000);
    assert.equal(g.globals.tide_sleeper_warned, true, 'tide_sleeper_warned');
    return g;
}
function cost() {
    const g = warned();
    g.set('tide_sleeper_cost', true);
    return g;
}
function beastIn() {
    const g = cost();
    g.wait(61000);
    assert.deepEqual([g.globals.tide_sleeper_beast_in, g.globals.tide_sleeper_beast_up, g.beastShown()], [true, true, true], 'beast in');
    return g;
}
/** The Deep One comes in (warning, 20 s, settle) and is knocked down. */
function deepComesAndFalls(g) {
    g.wait(25000);
    assert.equal(g.globals.tide_deep_in, true, 'tide_deep_in');
    g.set('tide_deep_down', true);
    g.wait(2000);
    assert.equal(g.globals.tide_deep_clear, true, 'tide_deep_clear');
}

// ---- the walker's ink ----
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const compiled = readFileSync(join(root, 'scenarios/eh_lodge/ink/tide_sleeper.json'), 'utf8').replace(/^\uFEFF/, '');
function run(story) {
    const tags = [];
    while (story.canContinue) { story.Continue(); tags.push(...story.currentTags.map((t) => t.trim())); }
    return tags;
}
function pick(story, startsWith) {
    const i = story.currentChoices.findIndex((c) => c.text.startsWith(startsWith));
    assert.ok(i >= 0, `choice ${startsWith}`);
    story.ChooseChoiceIndex(i);
    return run(story);
}

test('the lesser creature timer condition reads true on the real evaluator when it should come (no empty term)', () => {
    const t = timerById('tide_sleeper_beast_t');
    assert.ok(!/&&\s*&&/.test(t.condition), 'tide_sleeper_beast_t has an empty && term');
    const d = new ScenarioTimerDispatcher({ timers: [] });
    assert.equal(d._evaluateCondition(t.condition, { tide_sleeper_cost: true }), true);
});

test('talked back: the ink sends the walker home; no creature, no boatman, same after a reload', () => {
    const g = warned();
    assert.deepEqual([g.log.footsteps, g.log.walkIns, g.walkerShown()], [1, 1, true]);
    const story = new Story(compiled);
    story.ChoosePathString(walker.currentKnot);
    run(story);
    pick(story, 'Speak quietly');
    const tags = pick(story, 'Take their hand');
    assert.ok(tags.includes('set_global:tide_sleeper_home:true'), 'the ink sets tide_sleeper_home');
    g.set('tide_sleeper_home', true);
    assert.deepEqual([g.walkerShown(), g.log.walkOuts], [false, 1]);
    g.wait(300000);
    g.set('tide_deep_due', true);
    deepComesAndFalls(g);
    g.wait(60000);
    assert.deepEqual([g.globals.tide_sleeper_beast_in, g.beastShown(), g.boatman(), g.globals.tide_sleeper_alive], [false, false, 0, false]);
    g.reload();
    g.enterTerrace();
    g.wait(30000);
    assert.deepEqual([g.walkerShown(), g.beastShown(), g.boatman()], [false, false, 0]);
});

test('ignored, then the creature, then beaten: one hint, the boatman once ~6 s later, nothing more when the Deep One comes', () => {
    const g = beastIn();
    assert.equal(g.log.texts.filter((t) => !t.startsWith(BOATMAN)).length, 1, 'the coastguard text');
    g.koBeast();
    assert.deepEqual([g.globals.tide_sleeper_beast_up, g.globals.tide_sleeper_alive, g.boatman()], [false, true, 0]);
    g.wait(5000);
    assert.equal(g.boatman(), 0, 'not before its delay');
    g.wait(2000);
    assert.equal(g.boatman(), 1);
    g.set('tide_deep_due', true);
    deepComesAndFalls(g);
    g.reload();
    g.enterTerrace();
    g.wait(60000);
    assert.deepEqual([g.boatman(), g.beastShown(), g.globals.tide_sleeper_beast_up, g.log.together], [1, false, false, []]);
});

test('reload with the creature up: revealed again and still up; then beaten, the boatman once', () => {
    const g = beastIn();
    g.reload();
    assert.deepEqual([g.globals.tide_sleeper_beast_up, g.beastShown()], [true, true]);
    g.enterTerrace();
    g.koBeast();
    g.reload();
    g.wait(10000);
    assert.equal(g.boatman(), 1);
});

test('sent back by the Deep One, after the fight: the Deep One waits for it, the boatman after the Deep One is in', () => {
    const g = beastIn();
    fighting = true;
    g.set('tide_deep_due', true);
    g.wait(60000);
    assert.deepEqual([g.globals.tide_sleeper_beast_up, g.globals.tide_deep_in], [true, false], 'held through the fight');
    fighting = false;
    g.wait(1000);
    assert.deepEqual([g.globals.tide_sleeper_beast_gone, g.globals.tide_sleeper_beast_up, g.slipped(), g.beastShown()], [true, false, 1, false]);
    assert.equal(g.globals.tide_sleeper_deep_arriving, true);
    g.wait(15000);
    assert.equal(g.boatman(), 0, 'not during the Deep One\'s arrival');
    g.wait(10000);
    assert.equal(g.globals.tide_deep_in, true, 'the Deep One comes');
    assert.equal(g.boatman(), 0, 'not as it comes in');
    g.wait(16000);
    assert.equal(g.boatman(), 1, 'the boatman once the arrival is over');
    g.set('tide_deep_down', true);
    g.wait(60000);
    assert.deepEqual([g.boatman(), g.slipped(), g.log.together], [1, 1, []]);
});

test('sent back: a fight kept going for ever still ends at the 2-minute backstop; the Deep One then comes', () => {
    const g = beastIn();
    fighting = true;
    g.set('tide_deep_due', true);
    g.wait(119000);
    assert.equal(g.globals.tide_sleeper_beast_up, true);
    g.wait(2000);
    assert.deepEqual([g.globals.tide_sleeper_beast_up, g.globals.tide_sleeper_beast_gone], [false, true]);
    fighting = false;
    g.wait(30000);
    assert.deepEqual([g.globals.tide_deep_in, g.log.together], [true, []]);
});

test('sent back: knocked out mid-fight (timers wait for the respawn) or leaving the terrace ends the hold', () => {
    for (const how of ['ko', 'leave']) {
        const g = beastIn();
        fighting = true;
        g.set('tide_deep_due', true);
        g.wait(10000);
        if (how === 'ko') { knockedOut = true; fighting = false; g.wait(10000); assert.equal(g.globals.tide_sleeper_beast_up, true, 'held while down'); knockedOut = false; }
        else fighting = false; // the creature is leashed to the terrace: out of the room is out of the fight
        g.wait(1000);
        assert.deepEqual([g.globals.tide_sleeper_beast_up, g.globals.tide_sleeper_beast_gone], [false, true], how);
        g.wait(30000);
        assert.deepEqual([g.globals.tide_deep_in, g.log.together], [true, []], how);
    }
});

test('the Deep One\'s entry timer itself holds while the lesser creature is up (a guard behind tide_sleeper_back_t)', () => {
    const g = game();
    g.set('tide_sleeper_beast_up', true);
    g.set('tide_deep_warned', true);
    g.wait(60000);
    assert.equal(g.globals.tide_deep_in, false, 'held');
    g.set('tide_sleeper_beast_up', false);
    g.wait(3000);
    assert.equal(g.globals.tide_deep_in, true, 'comes once it is not up');
});

test('reload while sent back is pending (mid-fight): still sent back after the fight, the boatman once', () => {
    const g = beastIn();
    fighting = true;
    g.set('tide_deep_due', true);
    g.wait(5000);
    g.reload();
    g.wait(3000);
    assert.equal(g.globals.tide_sleeper_beast_gone, true);
    g.wait(60000);
    g.reload();
    g.wait(30000);
    assert.deepEqual([g.boatman(), g.log.together], [1, []]);
});

test('avoided: it slips back after 4 minutes, the boatman once; the terrace is empty after a reload', () => {
    const g = cost();
    g.wait(61000);
    g.wait(238000);
    assert.equal(g.globals.tide_sleeper_beast_up, true);
    g.wait(3000);
    assert.deepEqual([g.globals.tide_sleeper_beast_gone, g.globals.tide_sleeper_beast_up, g.slipped()], [true, false, 1]);
    g.wait(7000);
    assert.equal(g.boatman(), 1);
    g.reload();
    g.enterTerrace();
    g.wait(10000);
    assert.deepEqual([g.beastShown(), g.boatman()], [false, 1]);
});

test('the Deep One due before the climb-out and never beaten: no creature; the boatman once, at the 10-minute limit', () => {
    const g = cost();
    g.wait(30000);
    g.set('tide_deep_due', true);
    g.wait(80000);
    assert.equal(g.boatman(), 0);
    g.wait(500000);
    assert.deepEqual([g.globals.tide_sleeper_beast_in, g.beastShown(), g.boatman()], [false, false, 1]);
    g.reload();
    g.wait(120000);
    assert.deepEqual([g.globals.tide_sleeper_beast_in, g.boatman()], [false, 1]);
});

const PROMISE = 'Something else is moving';
const promised = (g) => g.log.texts.filter((t) => t.includes(PROMISE)).length;
const coastguard = (g) => g.log.texts.filter((t) => t.startsWith('The coastguard')).length;

test('walker steps off while the Deep One is live: no creature, none promised, even once it is beaten', () => {
    const g = warned();
    g.set('tide_deep_due', true);
    g.set('tide_sleeper_cost', true);
    assert.deepEqual([coastguard(g), promised(g)], [1, 0]);
    deepComesAndFalls(g);
    g.wait(120000);
    assert.deepEqual([g.globals.tide_sleeper_beast_in, g.boatman()], [false, 1]);
});

test('walker steps off with the Deep One beaten and gone: the lesser creature comes, promised once, and stays past 2 minutes', () => {
    for (const reload of [false, true]) {
        const g = warned();
        g.set('tide_deep_due', true);
        deepComesAndFalls(g);
        if (reload) { g.reload(); g.enterTerrace(); }
        g.set('tide_sleeper_cost', true);
        assert.deepEqual([coastguard(g), promised(g)], [1, 1]);
        g.wait(61000);
        assert.deepEqual([g.globals.tide_sleeper_beast_in, g.beastShown()], [true, true], `reload ${reload}`);
        g.wait(120000);
        assert.deepEqual([g.globals.tide_sleeper_beast_up, g.log.together], [true, []]);
    }
});

test('the Deep One becomes due after the text: the creature waits for it to be beaten, then comes', () => {
    const g = cost();
    assert.equal(promised(g), 1);
    g.wait(30000);
    g.set('tide_deep_due', true);
    g.wait(120000);
    assert.deepEqual([g.globals.tide_sleeper_beast_in, g.globals.tide_deep_in], [false, true], 'held');
    g.set('tide_deep_down', true);
    g.wait(3000);
    assert.deepEqual([g.globals.tide_sleeper_beast_in, g.log.together], [true, []]);
});

test('early Deep One up: the creature waits; it comes once the early one is down, never both up', () => {
    const g = cost();
    g.set('lodge_deep_a_entry', true);
    g.wait(30000);
    assert.equal(g.globals.lodge_deep_a_turned, true, 'the early one is up');
    g.wait(60000);
    assert.equal(g.globals.tide_sleeper_beast_in, false, 'held');
    g.set('lodge_ko_deep_a', true);
    g.wait(2000);
    assert.deepEqual([g.globals.tide_sleeper_beast_up, g.log.together, g.boatman()], [true, [], 0]);
});

test('early Deep One up: the walker\'s warning waits, so it does not come onto the terrace during that fight', () => {
    const g = game();
    g.set('tide_sleeper_deep_a_up', true);
    g.set('tide_sleeper_due', true);
    g.wait(60000);
    assert.equal(g.globals.tide_sleeper_warned, false, 'held');
    g.set('tide_sleeper_deep_a_up', false);
    g.wait(3000);
    assert.equal(g.globals.tide_sleeper_warned, true, 'warned once it is down');
});

test('early Deep One never beaten: past its 4-minute limit the creature never comes; the boatman once', () => {
    const g = cost();
    g.set('lodge_deep_a_entry', true);
    g.wait(241000);
    assert.deepEqual([g.globals.tide_sleeper_beast_missed, g.globals.tide_sleeper_alive], [true, true]);
    g.wait(7000);
    assert.equal(g.boatman(), 1);
    g.set('lodge_ko_deep_a', true);
    g.reload();
    g.wait(120000);
    assert.deepEqual([g.globals.tide_sleeper_beast_in, g.boatman(), g.log.together], [false, 1, []]);
});

test('early Deep One\'s scene waits while the creature is up, and starts once it is down', () => {
    const g = beastIn();
    g.set('lodge_deep_a_entry', true);
    g.wait(30000);
    assert.deepEqual([g.globals.lodge_deep_a_armed, g.globals.lodge_deep_a_turned], [false, false], 'held');
    g.koBeast();
    g.wait(30000);
    assert.deepEqual([g.globals.lodge_deep_a_turned, g.log.together], [true, []]);
});

test('errand route, case opened on the terrace (armed with no entry): the early one counts as up', () => {
    const g = cost();
    g.set('lodge_deep_a_armed', true); // what t_lodge_deep_a_case sets; lodge_deep_a_entry stays false
    assert.equal(g.globals.tide_sleeper_deep_a_up, true, 'up with the armed flag');
    g.wait(90000);
    assert.deepEqual([g.globals.lodge_deep_a_turned, g.globals.tide_sleeper_beast_in], [true, false], 'the lesser one is held');
    g.set('lodge_ko_deep_a', true);
    g.wait(2000);
    assert.deepEqual([g.globals.tide_sleeper_deep_a_up, g.globals.tide_sleeper_beast_up, g.log.together], [false, true, []]);
});

test('errand route: the early one waits while the lesser creature is up, then rises; never both', () => {
    const g = beastIn();
    g.set('lodge_deep_a_armed', true);
    g.wait(60000);
    assert.equal(g.globals.lodge_deep_a_line, false, 'held');
    g.koBeast();
    g.wait(30000);
    assert.deepEqual([g.globals.lodge_deep_a_turned, g.log.together], [true, []]);
});

test('errand route: the held early one also rises when the lesser creature only slips away', () => {
    const g = beastIn();
    g.set('lodge_deep_a_armed', true);
    g.wait(300000);
    assert.deepEqual([g.globals.tide_sleeper_beast_up, g.globals.lodge_deep_a_turned, g.log.together], [false, true, []]);
});

test('reload, errand route: an armed early one with no entry is repaired as up, and as down after its knock-out', () => {
    const g = game();
    g.globals.lodge_deep_a_armed = true; // stored with no change event (an older save)
    g.reload();
    assert.equal(g.globals.tide_sleeper_deep_a_up, true);
    g.globals.lodge_ko_deep_a = true;
    g.reload();
    assert.equal(g.globals.tide_sleeper_deep_a_up, false);
});

test('reload with the early one up: tide_sleeper_deep_a_up is repaired both ways', () => {
    const g = game();
    g.globals.lodge_deep_a_entry = true; // stored with no change event (an older save)
    g.reload();
    assert.equal(g.globals.tide_sleeper_deep_a_up, true);
    g.globals.lodge_ko_deep_a = true;
    g.reload();
    assert.equal(g.globals.tide_sleeper_deep_a_up, false);
});

test('finale mid-event: walker and creature hidden, up false, no boatman ever (before or after the event ended)', () => {
    const a = beastIn();
    a.set('pq_finale', true);
    a.wait(300000);
    assert.deepEqual([a.globals.tide_sleeper_beast_up, a.beastShown(), a.boatman()], [false, false, 0]);
    a.reload();
    a.enterTerrace();
    assert.deepEqual([a.beastShown(), a.globals.tide_sleeper_beast_up], [false, false]);

    const b = beastIn();
    b.koBeast();
    b.wait(2000);
    b.set('pq_finale', true);
    b.wait(60000);
    assert.equal(b.boatman(), 0, 'the boatman is dropped at the finale');

    const c = warned();
    c.set('pq_finale', true);
    assert.equal(c.walkerShown(), false);
    c.set('tide_sleeper_cost', true);
    c.wait(300000);
    assert.deepEqual([c.globals.tide_sleeper_beast_in, c.boatman()], [false, 0]);
});
