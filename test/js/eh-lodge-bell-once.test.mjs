// Eldritch Hacker lodge, "Go below" on the Handler's phone and the one last bell.
// Go below is offered from the first public catch (or once a way down is already open), only asks when chosen, and only
// the yes rings the bell. The 60-minute timer then stays quiet, run through the real dispatcher with a fake clock, live
// and after a reload. No tide event starts once pq_finale is set.
// Run with: node test/js/eh-lodge-bell-once.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { renderScenario } from './helpers/mapping-sim.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const json = readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_handler.json'), 'utf8').replace(/^\uFEFF/, '');

// --- The phone ---

const MEMBERS = ['quayle', 'menon', 'oduya', 'wrona', 'hargreaves'];
const CATCHES = ['handed', 'revealed', 'beaten', 'wronged'];
const BELOW = 'Go below';

function run(story) {
    const tags = [];
    while (story.canContinue) { story.Continue(); tags.push(...story.currentTags); }
    return tags;
}
function open(vars = {}) {
    const story = new Story(json);
    story.allowExternalFunctionFallbacks = true;
    story.variablesState.eh_briefing_done = true;
    story.variablesState.rite_call = 0; // every case declares it; unset means an old case
    for (const [k, v] of Object.entries(vars)) story.variablesState[k] = v;
    story.ChoosePathString('hub');
    run(story);
    return story;
}
const menu = (story) => story.currentChoices.map((c) => c.text);
function pick(story, start) {
    const i = menu(story).findIndex((t) => t.startsWith(start));
    assert.ok(i >= 0, `choice ${start} is offered`);
    story.ChooseChoiceIndex(i);
    return run(story);
}
const writes = (tags) => tags.filter((t) => t.startsWith('set_global:'));
const bell = (story) => [story.variablesState.pq_last_bell, story.variablesState.rite_call];

test('Go below is not offered before the first public catch, on the hub or the kit menu', () => {
    const private_ = { quayle_show_won: true, tc_open_ded_l_quayle: true, lodge_lesson_on: true };
    for (const vars of [{}, private_]) {
        const story = open(vars);
        assert.ok(!menu(story).includes(BELOW), 'hub');
        pick(story, 'The kit?');
        assert.ok(!menu(story).includes(BELOW), 'kit menu');
    }
});

test('any first public catch offers it, on the hub and the kit menu', () => {
    for (const m of MEMBERS) for (const c of CATCHES) {
        const story = open({ [`pq_ded_l_${m}_${c}`]: true });
        assert.equal(menu(story).at(-1), BELOW, `${m} ${c}: hub`);
        pick(story, 'The kit?');
        assert.equal(menu(story).at(-1), BELOW, `${m} ${c}: kit menu`);
    }
});

test('choosing it only asks, and Not yet sets nothing', () => {
    const story = open({ pq_ded_l_menon_handed: true });
    const before = bell(story);
    assert.deepEqual(before, [false, 0]);
    assert.deepEqual(writes(pick(story, BELOW)), [], 'asking writes nothing');
    assert.deepEqual(bell(story), before, 'asking changes nothing');
    assert.deepEqual(menu(story), ["Yes. I'm going down.", 'Not yet.']);
    assert.deepEqual(writes(pick(story, 'Not yet.')), [], 'Not yet writes nothing');
    assert.deepEqual(bell(story), before, 'Not yet changes nothing');
    assert.equal(story.variablesState.pq_last_bell, false);
});

test('only the yes rings the bell, and the choice cannot ring a second one', () => {
    const story = open({ pq_ded_l_menon_handed: true });
    pick(story, BELOW);
    const first = pick(story, 'Yes.');
    assert.deepEqual(writes(first), ['set_global:pq_last_bell:true']);
    assert.deepEqual(bell(story), [true, 0]);
    // The thread reopened: the same choice now opens the way down and asks for no bell
    story.ChoosePathString('hub');
    run(story);
    pick(story, BELOW);
    assert.deepEqual(writes(pick(story, 'Yes.')), [], 'no second bell');
    assert.deepEqual(bell(story), [true, 1]);
});

// --- The timers, in the real dispatcher ---

const js = join(root, 'public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
let listeners = {};
let written = [];
let actions = [];
globalThis.__applied = (list) => { actions.push(...list); return []; };
globalThis.window = {
    gameState: { globalVariables: {} },
    eventDispatcher: {
        on(e, h) { (listeners[e] ||= []).push(h); },
        off() {},
        emit(e, p) { for (const h of listeners[e] || []) h(p); }
    },
    stateSync: { writeGlobal: (k, v) => written.push([k, v]) },
    gameClock: { startTime: 0, _exportedMs: 0 },
    isVmContextActive: () => false,
    MinigameFramework: { isOpen: () => false }
};
const applyUrl = dataUrl('export function applyActions(list) { return globalThis.__applied(list); }');
const source = readFileSync(join(js, 'ui/scenario-timer-dispatcher.js'), 'utf8')
    .split("'../systems/apply-actions.js'").join(`'${applyUrl}'`)
    .split("'../utils/parse-literal.js'").join(`'${dataUrl(readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'))}'`);
const { ScenarioTimerDispatcher } = await import(dataUrl(source));
await import(join(js, 'utils/global-condition.js'));

const { scenario: lodge } = renderScenario('eh_lodge');
assert.ok(lodge, 'eh_lodge renders');
const timer = (id) => lodge.timers.find((t) => t.id === id);

const quiet = (fn) => { const s = [console.log, console.warn]; console.log = console.warn = () => {}; try { return fn(); } finally { [console.log, console.warn] = s; } };
const realNow = Date.now;
let now = 1_000_000;
test.beforeEach(() => { now = 1_000_000; Date.now = () => now; listeners = {}; written = []; actions = []; window.gameState.globalVariables = {}; });
test.afterEach(() => { Date.now = realNow; });

const MINUTE = 60 * 1000;
const boot = (t, saved) => quiet(() => ScenarioTimerDispatcher.forGame({ timers: [t] }, { startTime: now - (saved?.elapsedMs || 0) }, saved || null, saved?.elapsedMs));
const set = (k, v) => { window.gameState.globalVariables[k] = v; quiet(() => window.eventDispatcher.emit(`global_variable_changed:${k}`, { value: v })); };
const pass = (d, ms) => { now += ms; quiet(() => d.update(now)); };
const rings = () => written.filter(([k]) => k === 'pq_last_bell').length;
const reload = (d, t) => {
    const saved = JSON.parse(JSON.stringify(d.exportState(now)));
    d.destroy();
    listeners = {};
    now += 5000;
    return { saved, d: boot(t, saved) };
};

const STOPS = ['pq_last_bell', 'pq_finale', 'lodge_gone_below'];

test('the 60-minute condition holds until the bell has rung, the finale has started or the player is below', () => {
    const t = timer('pq_last_bell_t');
    assert.equal(t.delayMs, 60 * MINUTE);
    const d = boot(t);
    assert.equal(d._evaluateCondition(t.condition, {}), true);
    for (const g of STOPS) assert.equal(d._evaluateCondition(t.condition, { [g]: true }), false, g);
});

test('left alone, it rings once at 60 minutes, live and after a reload (the control)', () => {
    const t = timer('pq_last_bell_t');
    for (const reloaded of [false, true]) {
        window.gameState.globalVariables = {};
        written = []; listeners = {};
        let d = boot(t);
        set('lodge_evening_started', true);
        pass(d, 30 * MINUTE);
        if (reloaded) d = reload(d, t).d;
        pass(d, 29 * MINUTE);
        assert.equal(rings(), 0, 'not early');
        pass(d, 2 * MINUTE);
        assert.equal(rings(), 1, reloaded ? 'after a reload' : 'live');
    }
});

for (const stop of STOPS) {
    test(`${stop} early: 60 minutes pass with no second set and no actions, live and after reloads`, () => {
        const t = timer('pq_last_bell_t');
        let d = boot(t);
        set('lodge_evening_started', true);
        pass(d, 10 * MINUTE);
        set(stop, true);
        // Reload before it is due
        const early = reload(d, t);
        d = early.d;
        if (stop !== 'pq_last_bell') assert.equal(early.saved.started[t.id], 10 * MINUTE, 'the running time is restored');
        pass(d, 61 * MINUTE);
        assert.equal(rings(), 0);
        assert.deepEqual(actions, []);
        assert.equal(d.isDone(t.id), true);
        // Reload after it was due
        const late = reload(d, t);
        assert.deepEqual(late.saved.fired, [t.id]);
        pass(late.d, 61 * MINUTE);
        assert.equal(rings(), 0);
        assert.deepEqual(actions, []);
    });

    test(`${stop} early, no reload: 60 minutes pass with no second set and no actions`, () => {
        const t = timer('pq_last_bell_t');
        const d = boot(t);
        set('lodge_evening_started', true);
        pass(d, 10 * MINUTE);
        set(stop, true);
        pass(d, 61 * MINUTE);
        assert.equal(rings(), 0);
        assert.deepEqual(actions, []);
    });
}

// Run one timer with its own condition satisfied, long past its delay; report what it did
function fire(t, finale) {
    const globals = {};
    for (const [, not, name] of String(t.condition || '').matchAll(/(!?)globalVars\.(\w+)/g)) globals[name] = !not;
    if (t.startOnGlobal) globals[t.startOnGlobal] = true;
    globals.pq_finale = finale;
    window.gameState.globalVariables = globals;
    written = []; actions = []; listeners = {};
    const d = boot(t);
    pass(d, t.delayMs + 1000);
    d.destroy();
    return written.length + actions.length > 0;
}

// These run on or after the finale by design: they take creatures and dark away, or note where things ended up.
// None of them brings a sound, a card or a creature.
const TIDY_UP = [
    'tide_deep_down_clear_t', 'tide_deep_finale_clear_t', 'tide_lights_back_t', 'tide_sleeper_beast_limit_t',
    'tide_sleeper_deep_limit_t', 'tide_sleeper_deep_arrived_t', 'tide_guest_in_backstop_t'
];

test('every tide event timer does nothing once pq_finale is true', () => {
    const tide = lodge.timers.filter((t) => t.id.startsWith('tide_'));
    const events = tide.filter((t) => !TIDY_UP.includes(t.id));
    assert.equal(tide.length - events.length, TIDY_UP.length, 'every named tidy-up timer still exists');
    assert.ok(events.length >= 10, 'the tide events are there');
    for (const t of events) {
        assert.equal(fire(t, false), true, `${t.id} does something before the finale (the control)`);
        assert.equal(fire(t, true), false, `${t.id} does nothing after it`);
    }
    for (const id of TIDY_UP) {
        const t = timer(id);
        const shows = (t.actions || []).filter((a) => a.type !== 'set_global').length;
        assert.equal(shows, 0, `${id} has no sound, card or other effect`);
    }
});
