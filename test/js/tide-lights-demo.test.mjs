// test_tide_lights (T5 tide events, slice 6): the two fixes and the steward's lines, on the rendered
// scenario and the compiled ink.
// Fixes: the player resets the fuse board before the blackout or in the dark; the town's fix comes a
// minute after the cost. Whichever comes first wins, the other does nothing, exactly one announcement is
// made, and a reload decides from the saved globals alone. The board, the back timer, its trigger and the
// rooms' dim variant are read from the scenario and run with the engine's own evaluators.
// Lines: the steward's (and the guest's) line for a new lights state is heard on the next talk, a reopen
// at the hub or a reload, through the game's reopen path (person-chat-reopen.js refreshReopenedChoices);
// nothing he already said comes back, and the old goodbye line is gone.
// Run with: node test/js/tide-lights-demo.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { renderScenario } from './helpers/mapping-sim.mjs';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'tide-lights-demo-'));
const copy = (from, to, swaps = []) => {
    let src = readFileSync(join(js, from), 'utf8');
    for (const [a, b] of swaps) src = src.replace(a, b);
    writeFileSync(join(dir, to), src);
};
copy('utils/parse-literal.js', 'parse-literal.mjs');
copy('utils/global-condition.js', 'global-condition.mjs', [["'./parse-literal.js'", "'./parse-literal.mjs'"]]);
copy('utils/conditional-text.js', 'conditional-text.mjs', [["'./parse-literal.js'", "'./parse-literal.mjs'"]]);
copy('minigames/person-chat/person-chat-reopen.js', 'reopen.mjs');
copy('systems/ink/ink-engine.js', 'ink-engine.mjs');
globalThis.inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const { evaluateActionCondition } = await import(pathToFileURL(join(dir, 'global-condition.mjs')).href);
const { evaluateGlobalCondition } = await import(pathToFileURL(join(dir, 'conditional-text.mjs')).href);
const R = await import(pathToFileURL(join(dir, 'reopen.mjs')).href);
const { default: InkEngine } = await import(pathToFileURL(join(dir, 'ink-engine.mjs')).href);

const rendered = renderScenario('test_tide_lights');
assert.ok(rendered.scenario, rendered.error);
const SC = rendered.scenario;
const ROOMS = Object.values(SC.rooms);
const objectById = (id) => ROOMS.flatMap((r) => r.objects || []).find((o) => o.id === id);
const BOARD = objectById('tl_fuse_board').triggerOnInteract;
const BACK_TIMER = SC.timers.find((t) => t.id === 'tide_lights_back_timer');
const TOWN_LINE = SC.triggers.find((t) => t.id === 't_tide_lights_back').actions[0].message;
const fresh = (extra = {}) => ({ ...SC.globalVariables, ...extra });
const reload = (g) => JSON.parse(JSON.stringify(g));

// apply-actions.js: each action in order, its condition read against the globals as they stand.
function useBoard(g) {
    const said = [];
    const tasks = [];
    for (const a of BOARD) {
        if (a.condition !== undefined && evaluateActionCondition(a.condition, g) !== true) continue;
        if (a.type === 'hint') said.push(a.message);
        else if (a.type === 'complete_task') tasks.push(a.taskId);
        else if (a.type === 'set_global') g[a.key] = a.value;
    }
    return { said, tasks };
}
// The server's confirmation of the fix task: the scenario trigger on it, which a refused task never reaches.
function confirmFix(g) {
    const said = [];
    for (const t of SC.triggers.filter((x) => x.on === 'objective_task_completed:tide_lights_fixed')) {
        for (const a of t.actions) {
            if (a.type === 'hint') said.push(a.message);
            else if (a.type === 'set_global') g[a.key] = a.value;
        }
    }
    return said;
}
// The back timer as the dispatcher fires it (also on a reload, where it re-arms on the saved cost): its
// condition, then setGlobal, and the scenario trigger that announces tide_lights_back.
function townFix(g) {
    const announced = [];
    if (!evaluateGlobalCondition(BACK_TIMER.condition, g)) return announced;
    for (const [k, v] of Object.entries(BACK_TIMER.setGlobal)) {
        g[k] = v;
        for (const t of SC.triggers) {
            if (t.on === `global_variable_changed:${k}` && (!t.where || t.where.value === v)) {
                announced.push(...t.actions.filter((a) => a.type === 'hint').map((a) => a.message));
            }
        }
    }
    return announced;
}
// Every room's dim variant (lighting.js resolveRoomLighting reads it with this evaluator).
const darkRooms = (g) => ROOMS.filter((r) => (r.lighting.variants || []).some((v) => evaluateGlobalCondition(v.condition, g))).length;

const DARK = { tide_lights_due: true, tide_lights_warned: true, tide_lights_cost: true };

test('every room has the dim variant, and the blackout darkens all three', () => {
    assert.equal(ROOMS.length, 3);
    assert.equal(darkRooms(fresh()), 0);
    assert.equal(darkRooms(fresh({ tide_lights_due: true, tide_lights_warned: true })), 0);
    assert.equal(darkRooms(fresh(DARK)), 3);
});

test('before the blackout: the board completes the silent fix task and says the lights steady', () => {
    const g = fresh({ tide_lights_due: true, tide_lights_warned: true });
    const { said, tasks } = useBoard(g);
    assert.deepEqual(said, []);
    assert.deepEqual(tasks, ['tide_lights_fixed']);
    assert.notEqual(g.tide_lights_reset, true, 'not reset until the server confirms');
    assert.deepEqual(confirmFix(g), ['You reset the main fuse. The lights steady.']);
    assert.equal(g.tide_lights_reset, true);
    assert.deepEqual(useBoard(g).said, ['The fuses look fine.'], 'a second use has nothing to do');
});

test('a refused fix at the deadline: the blackout still happens, and the board still works in the dark', () => {
    const g = fresh({ tide_lights_due: true, tide_lights_warned: true });
    useBoard(g); // no confirmFix: the server refused
    g.tide_lights_cost = true;
    assert.equal(darkRooms(g), 3);
    const cost = SC.triggers.find((t) => t.id === 't_tide_lights_cost');
    assert.equal(evaluateActionCondition(cost.condition, g), true, 'the blackout is announced');
    assert.equal(evaluateActionCondition(cost.condition, { ...g, tide_lights_reset: true }), false, 'not while lit');
    assert.deepEqual(townFix(reload(g)), [TOWN_LINE], 'the back timer still runs');
    assert.deepEqual(useBoard(g).said, ['You reset the main fuse. The lights come back on.']);
    assert.equal(darkRooms(g), 0);
});

test('player fixes in the dark, then the town timer fires: lights back at once, one announcement, after a reload too', () => {
    const g = fresh(DARK);
    const { said, tasks } = useBoard(g);
    assert.deepEqual(said, ['You reset the main fuse. The lights come back on.']);
    assert.deepEqual(tasks, [], 'the event is already closed as ignored: no fix task');
    assert.equal(darkRooms(g), 0, 'lights back at once');
    assert.deepEqual(townFix(g), [], 'the town fix does nothing');
    assert.notEqual(g.tide_lights_back, true);
    const r = reload(g);
    assert.equal(darkRooms(r), 0);
    assert.deepEqual(townFix(r), [], 'the re-armed timer after a reload does nothing either');
    assert.deepEqual(useBoard(r).said, ['The fuses look fine.']);
});

test('town fixes first, then the player uses the board: one announcement, the board has nothing to do, after a reload too', () => {
    const g = fresh(DARK);
    assert.deepEqual(townFix(g), [TOWN_LINE]);
    assert.equal(darkRooms(g), 0);
    assert.deepEqual(useBoard(g), { said: ['The fuses look fine.'], tasks: [] });
    assert.notEqual(g.tide_lights_reset, true);
    const r = reload(g);
    assert.equal(darkRooms(r), 0);
    assert.deepEqual(townFix(r), [], 'no second announcement after a reload');
    assert.deepEqual(useBoard(r).said, ['The fuses look fine.']);
});

test('reload while dark: still dark, and the board still works in the dark', () => {
    const r = reload(fresh({ ...DARK, tl_key_given: true }));
    assert.equal(darkRooms(r), 3);
    assert.deepEqual(useBoard(r).said, ['You reset the main fuse. The lights come back on.']);
    assert.equal(darkRooms(r), 0);
});

test('no board line says to wait for help any more', () => {
    for (const a of BOARD.filter((x) => x.type === 'hint')) assert.doesNotMatch(a.message, /wait for help/);
});

// ---- the ink, through the game's reopen path (as m01-kevin-chat-e.test.mjs) ----
const loadInk = (name) => JSON.parse(readFileSync(join(root, `scenarios/test_tide_lights/ink/${name}.json`), 'utf8').replace(/^\uFEFF/, ''));
const STEWARD = loadInk('tl_steward');
const GUEST = loadInk('tl_guest');
const GLOBALS = Object.keys(SC.globalVariables);
let n = 0;
// gs stands for gameState.globalVariables; it outlives a story, as it does a reload.
async function chat(ink, gs, savedJson = null) {
    const id = `tl${n++}`;
    const engine = new InkEngine(id);
    await engine.loadStory(ink);
    const story = engine.story;
    if (savedJson) story.state.LoadJson(savedJson);
    const declared = GLOBALS.filter((k) => story.variablesState.GlobalVariableExistsWithName(k));
    story.variablesState.variableChangedEvent = (name, val) => { if (declared.includes(name)) gs[name] = val?.valueObject ?? val; };
    R.forgetShownText(id);
    const c = { id, engine, story, gs, said: [], tags: [] };
    c.sync = () => { for (const k of declared) story.variablesState[k] = gs[k]; };
    c.run = () => {
        let r;
        do {
            r = engine.continue();
            c.tags.push(...(r.tags || []));
            if (r.text && r.text.trim()) { c.said.push(r.text.trim()); R.rememberShownText(id, r.text, r.tags); }
        } while (!r.choices.length && r.canContinue);
    };
    c.from = (knot) => { c.sync(); story.ChoosePathString(knot); c.run(); return c; };
    c.choices = () => story.currentChoices.map((x) => x.text);
    c.pick = (re) => {
        const i = c.choices().findIndex((t) => re.test(t));
        assert.ok(i >= 0, `choice ${re} offered, got ${JSON.stringify(c.choices())}`);
        story.ChooseChoiceIndex(i);
        R.rememberPlayerChoice(id);
        c.run();
        return c;
    };
    // Close at the choices and open again (or after a reload), as person-chat-minigame does.
    c.reopen = (saved = story.state.ToJson()) => {
        c.sync();
        const out = R.refreshReopenedChoices({ npcId: id, story, engine, savedJson: saved, isGlobal: (k) => declared.includes(k) });
        if (out.result?.text) c.said.push(out.result.text);
        return out;
    };
    c.heard = () => { const t = c.said.join('\n'); c.said = []; return t; };
    return c;
}
const GOING = /main fuse is on its way out/;
const GONE = /That's the fuse gone/;
const TOWN = /Back on at last/;
const HOLDING = /The lights are holding now/;
const OFFER = /I can reset it for you/;
const GOODBYE = /Right you are/;

test('steward: each new state is heard on the next talk after a Leave, and never repeated', async () => {
    const gs = fresh({ tide_lights_due: true, tide_lights_warned: true });
    const c = (await chat(STEWARD, gs)).from('start');
    assert.match(c.heard(), GOING);
    c.pick(/Give me your keys/);
    const refused = c.heard();
    assert.match(refused, /without a good reason/);
    assert.doesNotMatch(refused, GOING, 'back at the hub from a choice: no repeat');
    c.pick(/^Leave$/);
    assert.equal(c.heard(), '', 'no goodbye line');
    gs.tide_lights_cost = true;
    c.reopen();
    assert.match(c.heard(), GONE);
    c.reopen();
    assert.equal(c.heard(), '', 'nothing new: the reopen only shows his last line again');
    assert.ok(c.choices().some((t) => OFFER.test(t)), 'the key is still offered in the dark');
    c.pick(OFFER);
    assert.ok(c.tags.includes('give_item:key'));
    c.pick(/^Leave$/);
    gs.tide_lights_reset = true;
    c.reopen();
    const after = c.heard();
    assert.match(after, HOLDING);
    assert.doesNotMatch(after, GOODBYE);
    assert.ok(!c.choices().some((t) => OFFER.test(t) || /board again/.test(t)));
});

test('steward: first talk in the dark offers the key; the town fix is heard after a reload', async () => {
    const gs = fresh(DARK);
    const c = (await chat(STEWARD, gs)).from('start');
    const first = c.heard();
    assert.match(first, GONE);
    assert.doesNotMatch(first, /Evening/);
    c.pick(OFFER);
    c.pick(/^Leave$/);
    c.heard();
    gs.tide_lights_back = true;
    // Reload: a new story from the saved state, then the reopen against the globals as they are now
    const saved = c.story.state.ToJson();
    const r = await chat(STEWARD, gs, saved);
    r.reopen(saved);
    assert.match(r.heard(), TOWN);
    assert.ok(!r.choices().some((t) => /board again/.test(t)), 'no pointer to the board once the lights are back');
    r.reopen();
    assert.equal(r.heard(), '');
});

test('steward: player fix in the dark heard after a reload, and the reload after that says nothing new', async () => {
    const gs = fresh(DARK);
    const c = (await chat(STEWARD, gs)).from('start');
    c.pick(OFFER).pick(/^Leave$/);
    c.heard();
    gs.tide_lights_reset = true;
    const saved = c.story.state.ToJson();
    const r = await chat(STEWARD, gs, saved);
    r.reopen(saved);
    assert.match(r.heard(), HOLDING);
    const saved2 = r.story.state.ToJson();
    const r2 = await chat(STEWARD, gs, saved2);
    r2.reopen(saved2);
    assert.equal(r2.heard(), '');
});

test('steward: no state yet, the greeting; no line says "Right you are" any more', async () => {
    const c = (await chat(STEWARD, fresh())).from('start');
    assert.match(c.heard(), /Evening/);
    assert.ok(!c.choices().some((t) => OFFER.test(t)));
    assert.doesNotMatch(readFileSync(join(root, 'scenarios/test_tide_lights/ink/tl_steward.ink'), 'utf8'), GOODBYE);
});

test('guest: a lights-on line, a dark line on the next talk, and one when the lights come back', async () => {
    const gs = fresh({ tide_lights_due: true, tide_lights_warned: true });
    const c = (await chat(GUEST, gs)).from('start');
    const on = c.heard();
    assert.match(on, /river under the floor/);
    assert.doesNotMatch(on, /Good to see you/);
    c.pick(/^Leave$/);
    gs.tide_lights_cost = true;
    c.reopen();
    assert.match(c.heard(), /can't see my own hands/);
    c.reopen();
    assert.equal(c.heard(), '');
    gs.tide_lights_reset = true;
    const saved = c.story.state.ToJson();
    const r = await chat(GUEST, gs, saved);
    r.reopen(saved);
    assert.match(r.heard(), /That's better/);
});

test('guest: first talk in the dark gets the dark line only', async () => {
    const c = (await chat(GUEST, fresh(DARK))).from('start');
    const t = c.heard();
    assert.match(t, /can't see my own hands/);
    assert.doesNotMatch(t, /river under the floor/);
});
