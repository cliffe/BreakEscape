// scenarios/test_tide_sleepwalker through its states: due -> warned (walker in) -> talked home; due -> warned -> cost
// (walker walks into the sea) -> the lesser creature in (held while the big one is up) -> down; the finale; a reload in
// each. The scenario is rendered by the validator's ERB path; its timers run on the real ScenarioTimerDispatcher and
// the eventMappings are replayed here (setGlobal, setVisible, walkIn, walkOut, reveal_hostiles, hint, play_sound,
// glimpse, timed text). The walker's ink is played with the game's ink runtime.
// Run with: node test/js/tide-sleepwalker-state.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { renderScenario, holds, root } from './helpers/mapping-sim.mjs';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (p) => readFileSync(join(js, p), 'utf8');

const rendered = renderScenario('test_tide_sleepwalker');
assert.ok(rendered.scenario, rendered.error);
const scenario = rendered.scenario;

let listeners = {};
let fighting = false;
globalThis.window = {
    gameState: { globalVariables: {} },
    eventDispatcher: {
        on: (ev, f) => { (listeners[ev] ||= []).push(f); },
        off() {},
        emit: (ev, d) => (listeners[ev] || []).forEach((f) => f(d))
    },
    playerInFight: () => fighting
};
['log', 'warn', 'info'].forEach((k) => { console[k] = () => {}; });
await import(join(js, 'utils/global-condition.js'));
const parseUrl = dataUrl(read('utils/parse-literal.js'));
const { ScenarioTimerDispatcher } = await import(dataUrl(read('ui/scenario-timer-dispatcher.js')
    .split("'../systems/apply-actions.js'").join(`'${dataUrl('export function applyActions() { return []; }')}'`)
    .split("'../utils/parse-literal.js'").join(`'${parseUrl}'`)));

const npcIn = (room, id) => scenario.rooms[room].npcs.find((n) => n.id === id);
const handler = npcIn('sw_hall', 'sw_handler');
const walker = npcIn('sw_quay', 'sw_walker');
const beast = npcIn('sw_foyer', 'sw_beast');

/** A game: what a save keeps (globals, recorded visibility, used onceOnly rows, timers) and one page load on top. */
function game() {
    const globals = structuredClone(scenario.globalVariables);
    const vis = new Map();
    const used = new Set();
    const log = { texts: 0, hints: 0, reveals: 0, glimpses: 0, falls: 0, walkIns: 0, walkOuts: 0, footsteps: 0, crashes: 0 };
    let timers = null;
    const loaded = { quay: false, foyer: false }; // a room's NPC mappings listen once it has loaded since the last reload

    function set(key, value) {
        const oldValue = globals[key];
        if (oldValue === value) return;
        globals[key] = value;
        window.eventDispatcher.emit(`global_variable_changed:${key}`, { name: key, value, oldValue });
        fire(`global_variable_changed:${key}`, { name: key, value, oldValue });
    }
    function fire(pattern, data = {}) {
        const npcs = [handler, ...(loaded.quay ? [walker] : []), ...(loaded.foyer ? [beast] : [])];
        for (const npc of npcs) {
            npc.eventMappings.forEach((m, i) => {
                const id = `${npc.id}#${i}`;
                if (m.eventPattern !== pattern || used.has(id) || !holds(m.condition, { data, globals })) return;
                if (m.onceOnly) used.add(id);
                if (m.sendTimedMessage) log.texts++;
                for (const [k, v] of Object.entries(m.setGlobal || {})) set(k, v);
                if (m.setVisible !== undefined) vis.set(npc.id, m.setVisible);
                if (m.walkIn) { vis.set(npc.id, true); log.walkIns++; }
                if (m.walkOut) { vis.set(npc.id, false); log.walkOuts++; }
                for (const a of m.actions || []) {
                    if (a.type === 'reveal_hostiles') { a.npcs.forEach((n) => vis.set(n, true)); log.reveals++; }
                    else if (a.type === 'hint') log.hints++;
                    else if (a.type === 'glimpse') log.glimpses++;
                    else if (a.type === 'play_sound' && a.sound === 'body_fall') log.falls++;
                    else assert.fail(`unhandled action ${a.type}`);
                }
            });
        }
    }
    function load() {
        const saved = timers ? timers.exportState() : undefined;
        listeners = {};
        fighting = false;
        loaded.quay = false;
        loaded.foyer = false;
        window.gameState.globalVariables = globals;
        timers = new ScenarioTimerDispatcher(structuredClone({ timers: scenario.timers }), { saved });
        timers._executeSetGlobal = (u) => Object.entries(u).forEach(([k, v]) => set(k, v));
        timers._runActions = (t) => {
            for (const a of t.actions) {
                if (a.type === 'play_sound' && a.sound === 'footsteps') log.footsteps++;
                if (a.type === 'screen_shake') log.crashes++;
            }
            return [];
        };
    }
    const shown = (npc) => vis.get(npc.id) ?? npc.behavior.initiallyHidden !== true;
    const g = {
        globals, log, set, load,
        reload() { load(); fire('game_loaded'); },
        enterQuay() { loaded.quay = true; fire('room_entered:sw_quay'); },
        enterFoyer() { loaded.foyer = true; fire('room_entered:sw_foyer'); },
        /** Run the timers as if `ms` had passed (the default is past both delays). */
        wait(ms = 60000) { timers.update(Date.now() + ms); },
        walkerShown: () => shown(walker),
        beastShown: () => shown(beast)
    };
    load();
    return g;
}
/** Up to the footsteps, with the player already on the quay (so the walker's mappings listen). */
function warned({ onQuay = true } = {}) {
    const g = game();
    if (onQuay) g.enterQuay();
    g.set('tide_sleeper_due', true);
    g.wait(1000); // past the 500 ms warning
    assert.equal(g.globals.tide_sleeper_warned, true);
    return g;
}
/** Ignored: the server writes the cost, and the creature comes 20 s later. */
function cost() {
    const g = warned();
    g.set('tide_sleeper_cost', true);
    return g;
}
function beastIn() {
    const g = cost();
    g.wait();
    assert.equal(g.globals.tide_sleeper_beast_in, true);
    return g;
}

// ---- the walker's ink ----
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const compiled = readFileSync(join(root, 'scenarios/ink/tide_sleepwalker.json'), 'utf8').replace(/^\uFEFF/, '');
/** Continue to the next choice point; returns the lines and the tags seen. */
function run(story) {
    const lines = []; const tags = [];
    while (story.canContinue) {
        const l = story.Continue().trim();
        if (l) lines.push(l);
        tags.push(...story.currentTags.map((t) => t.trim()));
    }
    return { lines, tags, choices: story.currentChoices.map((c) => c.text) };
}
function fresh(home = false) {
    const story = new Story(compiled);
    story.variablesState.tide_sleeper_home = home;
    story.ChoosePathString('start');
    return story;
}
const pick = (story, startsWith) => {
    const i = story.currentChoices.findIndex((c) => c.text.startsWith(startsWith));
    assert.ok(i >= 0, `no choice "${startsWith}" in ${story.currentChoices.map((c) => c.text).join(' | ')}`);
    story.ChooseChoiceIndex(i);
    return run(story);
};

test('ink: grabbing and shouting fail and can be tried again; calm, then the hand, wakes them with the global and the task', () => {
    const story = fresh();
    let r = run(story);
    assert.ok(r.lines[0].startsWith('Narrator:') && r.lines[1].startsWith('Sleepwalker:'), r.lines.join(' / '));
    const first = r.choices;
    assert.equal(first.length, 4);
    for (const c of ['Grab', 'Shout', 'Grab']) {
        r = pick(story, c);
        assert.deepEqual(r.choices, first, `${c}: back to the same choices`);
        assert.ok(!r.tags.some((t) => t.startsWith('set_global') || t.startsWith('complete_task')), `${c} sets nothing`);
    }
    r = pick(story, 'Speak quietly');
    assert.ok(r.lines.some((l) => l.startsWith('Sleepwalker: Cold')));
    r = pick(story, 'Take their hand');
    assert.ok(r.tags.includes('set_global:tide_sleeper_home:true'), r.tags.join(' '));
    assert.ok(r.tags.includes('complete_task:tide_sleeper_fixed'), r.tags.join(' '));
    assert.ok(r.tags.includes('exit_conversation'));
    assert.deepEqual(r.choices, ['Goodnight.']);
    r = pick(story, 'Goodnight');
    assert.deepEqual([r.tags.includes('exit_conversation'), r.choices], [true, ['Goodnight.']]);
});

test('ink: leaving exits and keeps the place (first choices, or the calm step); awake on a fresh story is a goodbye only', () => {
    const story = fresh();
    run(story);
    let r = pick(story, 'Leave them be');
    assert.ok(r.tags.includes('exit_conversation'));
    assert.equal(r.choices.length, 4);
    pick(story, 'Speak quietly');
    r = pick(story, 'Leave them be');
    assert.ok(r.tags.includes('exit_conversation'));
    assert.ok(r.choices[0].startsWith('Take their hand'));
    r = run(fresh(true));
    assert.deepEqual([r.lines.length, r.lines[0].startsWith('Sleepwalker: I\'m going home'), r.choices], [1, true, ['Goodnight.']]);
});

test('ink: every choice is 15 words or fewer, and "Sleepwalker:" names the walker and no one else', () => {
    const src = readFileSync(join(root, 'scenarios/ink/tide_sleepwalker.ink'), 'utf8');
    for (const m of src.matchAll(/^\s*[+*]\s*\[([^\]]*)\]/gm)) assert.ok(m[1].split(/\s+/).length <= 15, m[1]);
    const named = Object.values(scenario.rooms).flatMap((r) => r.npcs || []).filter((n) => n.displayName?.toLowerCase() === 'sleepwalker');
    assert.deepEqual(named.map((n) => n.id), ['sw_walker']);
    assert.equal(walker.storyPath, 'scenarios/ink/tide_sleepwalker.json');
});

test('art: the walker wears sleepwalker_pyjamas, the creature and its glimpse deep_one_pyjamas, atlases present; a punch passes the walker', () => {
    assert.equal(walker.spriteSheet, 'sleepwalker_pyjamas');
    assert.equal(beast.spriteSheet, 'deep_one_pyjamas');
    const glimpse = handler.eventMappings.flatMap((m) => m.actions || []).find((a) => a.type === 'glimpse');
    assert.equal(glimpse.texture, beast.spriteSheet);
    for (const k of [walker.spriteSheet, beast.spriteSheet]) {
        for (const ext of ['png', 'json']) assert.ok(existsSync(join(root, `public/break_escape/assets/characters/${k}.${ext}`)), `${k}.${ext}`);
    }
    assert.ok(existsSync(join(root, 'public/break_escape', walker.spriteTalk)), walker.spriteTalk);
    assert.ok(existsSync(join(root, 'public/break_escape', beast.spriteTalk)), beast.spriteTalk);
    assert.equal(walker.nonCombatant, true);
    assert.equal(walker.behavior.hostile, undefined);
});

test('talked home: footsteps once, the walker comes in and walks out with a hint; nothing comes up; the same after a reload', () => {
    const g = warned();
    assert.deepEqual([g.log.footsteps, g.log.walkIns, g.walkerShown()], [1, 1, true]);
    g.set('tide_sleeper_home', true); // the ink's #set_global
    assert.deepEqual([g.walkerShown(), g.log.walkOuts, g.log.hints], [false, 1, 1]);
    g.wait(); g.wait();
    assert.deepEqual([g.globals.tide_sleeper_beast_in, g.beastShown(), g.log.texts], [false, false, 0]);
    g.reload();
    g.enterQuay();
    g.enterFoyer();
    g.wait();
    assert.deepEqual([g.walkerShown(), g.beastShown(), g.log.footsteps, g.log.hints], [false, false, 1, 1]);
});

test('warned while the player is elsewhere: no walk-in, but the walker is at the water when they reach the quay, and after a reload', () => {
    const g = warned({ onQuay: false });
    assert.deepEqual([g.log.walkIns, g.walkerShown()], [0, false]);
    g.enterQuay();
    assert.equal(g.walkerShown(), true);
    g.reload();
    g.enterQuay();
    assert.deepEqual([g.walkerShown(), g.log.footsteps], [true, 1]);
});

test('ignored: the walker walks off with one splash, one glimpse and one text; 20 s later the creature comes in, revealed', () => {
    const g = cost();
    assert.deepEqual([g.walkerShown(), g.log.walkOuts, g.log.falls, g.log.glimpses, g.log.texts], [false, 1, 1, 1, 1]);
    g.wait(5000);
    assert.equal(g.globals.tide_sleeper_beast_in, false, 'not before its delay');
    g.wait();
    assert.deepEqual([g.globals.tide_sleeper_beast_up, g.log.reveals > 0, g.beastShown(), g.log.crashes], [true, true, true, 1]);
    g.enterFoyer();
    assert.equal(g.beastShown(), true);
    g.reload();
    g.enterQuay();
    assert.deepEqual([g.walkerShown(), g.beastShown(), g.globals.tide_sleeper_beast_up, g.log.falls, g.log.texts], [false, true, true, 1, 1]);
});

test('cost saved before it arrives: after a reload it still comes, once out of a fight', () => {
    const g = cost();
    g.reload();
    fighting = true;
    g.wait();
    assert.equal(g.globals.tide_sleeper_beast_in, false, 'held while the player fights');
    fighting = false;
    g.wait();
    assert.deepEqual([g.globals.tide_sleeper_beast_up, g.beastShown()], [true, true]);
});

test('never up with the big one: held while tide_deep_up, then comes once it is down; held across a reload too', () => {
    for (const reload of [false, true]) {
        const g = cost();
        g.set('tide_deep_up', true);
        if (reload) g.reload();
        g.wait(); g.wait();
        assert.deepEqual([g.globals.tide_sleeper_beast_in, g.beastShown()], [false, false], `held, reload ${reload}`);
        g.set('tide_deep_up', false);
        g.wait();
        assert.deepEqual([g.globals.tide_sleeper_beast_up, g.beastShown()], [true, true], `in, reload ${reload}`);
    }
});

test('knocked down: up false, one hint, the walker\'s fate texted once; still so after a reload', () => {
    const g = beastIn();
    g.enterFoyer();
    g.set('tide_sleeper_beast_down', true);
    assert.deepEqual([g.globals.tide_sleeper_beast_up, g.log.hints, g.log.texts], [false, 1, 2]);
    g.reload();
    g.enterFoyer();
    g.wait();
    assert.deepEqual([g.globals.tide_sleeper_beast_up, g.log.hints, g.log.texts], [false, 1, 2]);
});

test('down but up still saved (between the two writes): a reload clears up', () => {
    const g = beastIn();
    g.globals.tide_sleeper_beast_down = true; // stored with no change event
    g.reload();
    assert.equal(g.globals.tide_sleeper_beast_up, false);
});

test('finale while it is up: up false and hidden, in the foyer or on the way in after a reload', () => {
    const a = beastIn();
    a.enterFoyer();
    a.set('tide_finale_open', true);
    assert.deepEqual([a.globals.tide_sleeper_beast_up, a.beastShown()], [false, false]);
    const b = beastIn();
    b.reload();
    b.set('tide_finale_open', true);
    b.enterFoyer();
    assert.deepEqual([b.globals.tide_sleeper_beast_up, b.beastShown()], [false, false]);
});

test('finale before it comes: it never comes; high water before the footsteps calls the warning off', () => {
    const g = cost();
    g.set('tide_finale_open', true);
    g.wait(); g.wait();
    g.enterFoyer();
    assert.deepEqual([g.globals.tide_sleeper_beast_in, g.beastShown()], [false, false]);
    const h = game();
    h.set('tide_sleeper_due', true);
    h.set('doom_threshold_robes', true);
    h.wait();
    assert.deepEqual([h.globals.tide_sleeper_warned, h.log.footsteps], [false, 0]);
});

test('the big one due, player never in the foyer: the lesser one goes back to the water and the big one comes; not seen again', () => {
    const g = beastIn();
    g.set('tide_deep_due', true);
    g.wait(1000);
    assert.deepEqual([g.globals.tide_sleeper_beast_gone, g.globals.tide_sleeper_beast_up, g.globals.tide_deep_up], [true, false, false]);
    g.wait();
    assert.equal(g.globals.tide_deep_up, true);
    g.enterFoyer();
    assert.equal(g.beastShown(), false);
    g.set('tide_deep_up', false);
    g.reload();
    g.enterFoyer();
    g.wait();
    assert.deepEqual([g.beastShown(), g.globals.tide_sleeper_beast_up, g.log.texts], [false, false, 1]);
});

test('the big one due during the fight: the lesser one stays until the fight ends, and the two are never up together', () => {
    for (const reload of [false, true]) {
        const g = beastIn();
        g.enterFoyer();
        fighting = true;
        g.set('tide_deep_due', true);
        if (reload) { g.reload(); g.enterFoyer(); fighting = true; }
        g.wait(); g.wait();
        assert.deepEqual([g.beastShown(), g.globals.tide_sleeper_beast_up, g.globals.tide_deep_up], [true, true, false], `reload ${reload}`);
        fighting = false;
        const seen = [];
        window.eventDispatcher.on('global_variable_changed:tide_deep_up', () => seen.push(g.globals.tide_sleeper_beast_up));
        g.wait();
        assert.deepEqual([g.beastShown(), g.globals.tide_sleeper_beast_up, g.globals.tide_deep_up, seen], [false, false, true, [false]]);
    }
});

test('the big one due before the lesser one came: it never comes, during the warning or after the big one is down', () => {
    const g = cost();
    g.set('tide_deep_due', true);
    g.wait(); g.wait();
    g.set('tide_deep_up', false);
    g.wait();
    g.enterFoyer();
    assert.deepEqual([g.globals.tide_sleeper_beast_in, g.beastShown()], [false, false]);
});

test('gone but up still saved (between the two writes): a reload clears up', () => {
    const g = beastIn();
    g.globals.tide_sleeper_beast_gone = true;
    g.reload();
    assert.equal(g.globals.tide_sleeper_beast_up, false);
});

test('the handler after the cost: no longer a quiet night', () => {
    const story = new Story(compiled);
    story.variablesState.tide_sleeper_cost = true;
    story.ChoosePathString('handler');
    assert.ok(run(story).lines[0].startsWith('Priya Nair: Stay ready.'));
});

// ---- the step-off, the reloads round the splash, silent tasks, hints, greetings ----
const mapping = (npc, pattern) => npc.eventMappings.find((m) => m.eventPattern === pattern);

test('cost: the walker goes to its home tile and steps south off the quay, facing the sea until then', () => {
    const out = mapping(walker, 'global_variable_changed:tide_sleeper_cost').walkOut;
    assert.deepEqual(out.to, { room: 'sw_quay', ...walker.position });
    assert.deepEqual(out.stepOff, { dx: 0, dy: 24, ms: 600 });
    assert.equal(out.openDoor, undefined, 'never leaves by a door');
    assert.deepEqual(walker.position, { x: 8, y: 7.2 });
    assert.equal(mapping(walker, 'global_variable_changed:tide_sleeper_warned').walkIn.face, 'south');
    assert.equal(walker.behavior.facePlayer, false);
});

test('cost with the quay never loaded: the splash and text still play once, and the walker is not there later', () => {
    const g = warned({ onQuay: false });
    g.set('tide_sleeper_cost', true);
    assert.deepEqual([g.log.walkOuts, g.log.falls, g.log.texts], [0, 1, 1]);
    g.enterQuay();
    assert.equal(g.walkerShown(), false);
});

test('a reload before the splash: it still plays once; a reload after it: not again', () => {
    const g = warned();
    g.reload();
    g.enterQuay();
    assert.deepEqual([g.walkerShown(), g.log.falls], [true, 0]);
    g.set('tide_sleeper_cost', true);
    assert.deepEqual([g.walkerShown(), g.log.walkOuts, g.log.falls, g.log.texts], [false, 1, 1, 1]);
    g.reload();
    g.enterQuay();
    assert.deepEqual([g.walkerShown(), g.log.walkOuts, g.log.falls, g.log.texts], [false, 1, 1, 1]);
});

test('the hidden tasks are silent, and no event hint has a heading', () => {
    const hidden = scenario.objectives.find((a) => a.aimId === 'sw_aim_hidden').tasks;
    assert.deepEqual(hidden.map((t) => [t.taskId, t.silent]), [['tide_sleeper_fixed', true], ['sw_never_task', true]]);
    const npcs = Object.values(scenario.rooms).flatMap((r) => r.npcs || []);
    const hints = [...npcs.flatMap((n) => n.eventMappings), ...scenario.timers]
        .flatMap((m) => m.actions || []).filter((a) => a.type === 'hint');
    assert.equal(hints.length, 5);
    for (const h of hints) assert.equal(h.title, '', h.message);
    assert.ok(JSON.stringify(scenario.rooms).includes('about a minute after the footsteps'));
});

test('the handler and the creature have their own knots; the creature does not speak', () => {
    for (const [npc, knot, first, choice] of [[handler, 'handler', 'Priya Nair: Quiet night so far.', 'Will do.'],
        [beast, 'beast', 'Narrator: It doesn\'t answer.', 'Back away.']]) {
        assert.equal(npc.storyPath, 'scenarios/ink/tide_sleepwalker.json');
        assert.equal(npc.currentKnot, knot);
        const story = new Story(compiled);
        story.ChoosePathString(knot);
        let r = run(story);
        assert.ok(r.lines.length === 1 && r.lines[0].startsWith(first), r.lines.join(' / '));
        assert.deepEqual(r.choices, [choice]);
        r = pick(story, choice);
        assert.deepEqual([r.tags.includes('exit_conversation'), r.choices], [true, [choice]]);
    }
});

// The creature's spot on room_office's real walls and tables: the engine's 8 px grid and 18 x 10 body (the model of
// lodge-art-walkability.test.mjs, sprite centre 26 px above the body centre).
test('the creature stands on clear floor between the desks, with a way to both foyer doors', () => {
    const map = JSON.parse(readFileSync(join(root, 'public/break_escape/assets/rooms/room_office.json'), 'utf8'));
    const layer = (n) => map.layers.find((l) => l.name === n);
    const W = map.width, H = map.height, TILE = 32, STEP = 8, BODY = [18, 10], DY = 26, LIP = 2 * TILE + 8;
    const blocked = [[0, 0, W * TILE, LIP]];
    layer('walls').data.forEach((v, i) => { if (v) blocked.push([(i % W) * TILE, Math.floor(i / W) * TILE, TILE, TILE]); });
    for (const o of layer('tables').objects) blocked.push([o.x, o.y - o.height, o.width, o.height]);   // tile objects: y is the bottom
    assert.equal(blocked.filter((b) => b[2] > TILE).length, 5, 'the back wall strip and four tables');
    const doors = [[32, 0, 32, LIP], [32, (H - 1) * TILE, 32, TILE]];   // north and south gaps
    const free = (i, j) => {
        const x = i * STEP - BODY[0] / 2, y = j * STEP + DY - BODY[1] / 2;
        if (x < 0 || y < 0 || x + BODY[0] > W * TILE || y + BODY[1] > H * TILE) return false;
        const hit = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];
        const body = [x, y, BODY[0], BODY[1]];
        // a wall tile is open where the body is in a door gap
        return blocked.every((b) => !hit(body, b)
            || doors.some((d) => x >= d[0] && x + BODY[0] <= d[0] + d[2] && y >= d[1] && y + BODY[1] <= d[1] + d[3])
            || doors.some((d) => hit(body, d) && hit(b, d) && b[2] === TILE && b[3] === TILE));
    };
    const start = [beast.position.x * TILE / STEP, beast.position.y * TILE / STEP];
    assert.ok(free(...start), 'the creature stands inside furniture or a wall');
    const seen = new Set([start.join()]);
    const queue = [start];
    while (queue.length) {
        const [i, j] = queue.pop();
        for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
            if (!seen.has(`${a},${b}`) && free(a, b)) { seen.add(`${a},${b}`); queue.push([a, b]); }
        }
    }
    for (const [name, x, y] of [['north', 48, 84], ['south', 48, H * TILE - 44]]) {
        assert.ok(seen.has(`${x / STEP},${Math.round(y / STEP)}`) || seen.has(`${x / STEP},${Math.floor(y / STEP)}`), `no way to the ${name} door`);
    }
});
