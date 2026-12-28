// EH early fights, fight A (eh_lodge): Eddie Tarrant leaves the bar for the terrace, a lamp dies and a Deep One stands
// where he stood. Runs the rendered scenario's triggers, timers and event mappings through the real scenario-triggers,
// timer dispatcher, npc-manager, apply-actions and global writer. Only walking and sprites are stubbed: a walk-out is
// hidden and reports npc_left after WALK_MS. Every room's NPCs register at boot, as room preload does, unless a world
// is made with { lazy: true }: then a room's NPCs register when the player first enters it (the start room at boot).
// setTimeout runs on the fake clock (w.run), so delayMs mappings fire in step with the timers; a reload drops them.
// Assertion messages carry ids and counts only, never scenario text.
// Run with: bin/test-js test/js/eh-lodge-early-deep.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, cpSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const template = readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');
function render(seed) {
    const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', `srand(${seed}); puts ERB.new(STDIN.read).result(binding)`],
        { input: template, encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 1 << 28 });
    assert.equal(r.status, 0, r.stderr.slice(0, 500));
    return JSON.parse(r.stdout);
}
const sc = render(1);

const EDDIE_BAR = 'ded_l_eddie';
const EDDIE_OUT = 'ded_l_eddie_out';
const DEEP = 'ded_l_early_deep_a';
const CASE = 'wrona_tablet_case';
const roomNpcs = (s) => Object.entries(s.rooms).flatMap(([room, r]) => (r.npcs || []).map((n) => ({ ...n, roomId: room })));
const roomObjects = (s) => Object.entries(s.rooms).flatMap(([room, r]) => (r.objects || []).map((o) => ({ ...o, roomId: room })));
const npcById = (id) => roomNpcs(sc).find((n) => n.id === id);
const records = [EDDIE_BAR, EDDIE_OUT, DEEP].map(npcById);

const OURS = /^(t_lodge_(eddie|deep_a|pc_terrace|wrona_case_opened)|lodge_(eddie|deep_a)_)/;
const triggers = sc.triggers.filter((t) => OURS.test(t.id));
const timers = sc.timers.filter((t) => OURS.test(t.id));
const CHAIN = ['lodge_deep_a_entry', 'lodge_deep_a_armed', 'lodge_deep_a_line', 'lodge_deep_a_lamp_out', 'lodge_deep_a_turned'];
// The one place the scenario sets lodge_gone_below: the rite screen's go-below list
const goBelowAction = sc.social.deduction.accusation.onGoBelow.always.find((a) => a.key === 'lodge_gone_below');

// ── the engine modules, copied as they are so their relative imports resolve ────────────────────────────────────────
const dir = mkdtempSync(join(tmpdir(), 'eh-lodge-early-deep-'));
cpSync(join(root, 'public/break_escape/js'), dir, { recursive: true });
writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
globalThis.window = { gameState: { globalVariables: {} }, eventDispatcher: { on() {}, off() {}, emit() {} } };
const load = (p) => import(pathToFileURL(join(dir, p)).href);
const out = { log: console.log, info: console.info, warn: console.warn, error: console.error, debug: console.debug };
const errors = [];
console.log = console.info = console.warn = console.debug = () => {};
console.error = (...a) => { errors.push(String(a[0]).slice(0, 120)); };
test.after(() => Object.assign(console, out));

const { default: NPCManager } = await load('systems/npc-manager.js');
const { installScenarioTriggers } = await load('systems/scenario-triggers.js');
const { ScenarioTimerDispatcher, scenarioQuietLeftMs, scenarioCardsHeldMs, endScenarioCardHold } = await load('ui/scenario-timer-dispatcher.js');
const { applyActions } = await load('systems/apply-actions.js');
const { writeGlobal } = await load('systems/global-writer.js');

const WALK_MS = 4000;
const STEP = 100;
let now = 1_000_000;
Date.now = () => now;
const timeouts = new Map();
let timeoutSeq = 0;
globalThis.setTimeout = (fn, ms = 0, ...args) => { timeoutSeq += 1; timeouts.set(timeoutSeq, { due: now + (Number(ms) || 0), fn: () => fn(...args) }); return timeoutSeq; };
globalThis.clearTimeout = (id) => { timeouts.delete(id); };
function runDueTimeouts() {
    for (;;) {
        const next = [...timeouts].filter(([, t]) => t.due <= now).sort((a, b) => a[1].due - b[1].due || a[0] - b[0])[0];
        if (!next) return;
        timeouts.delete(next[0]);
        next[1].fn();
    }
}
/** An open person-chat, as the engine sees it (MinigameFramework.currentMinigame, isOpen). */
function setChatOpen(open) {
    window.MinigameFramework = open ? { currentMinigame: { params: {} }, isOpen: (scene) => scene === 'person-chat' } : undefined;
}

function makeDispatcher() {
    const listeners = new Map();
    return {
        on(name, cb) { listeners.set(name, [...(listeners.get(name) || []), cb]); },
        off(name, cb) { listeners.set(name, (listeners.get(name) || []).filter((f) => f !== cb)); },
        emit(name, data) { (listeners.get(name) || []).slice().forEach((cb) => cb(data, name)); }
    };
}

/** One page load. `save` (from world.save()) makes it a reload. */
function makeWorld(save = null, { lazy = false } = {}) {
    timeouts.clear();
    setChatOpen(false);
    const g = structuredClone(save ? save.globals : sc.globalVariables);
    const bus = makeDispatcher();
    const log = [];          // [ms, event] : globals turning true, barks, reveals, walk-outs starting
    const walks = new Map(); // npcId -> due time
    let manager = null;
    window.gameState = { globalVariables: g };
    window.eventDispatcher = bus;
    window.gameScenario = sc;
    delete window.scenarioTriggers;
    manager = new NPCManager(bus, { showBark: (o) => log.push([now, `bark:${o.npcId || o.npc?.id || '?'}`]) });
    window.npcManager = manager;
    const hidden = (id) => {
        const e = manager.getNPC(id);
        if (!e) return true;   // not registered: its room has not loaded
        return (e.isVisible ?? !e.behavior?.initiallyHidden) === false;
    };
    window.npcBehaviorManager = {
        setNPCVisible(id, v) {
            if (v && id === DEEP && hidden(id)) log.push([now, 'reveal']);
            if (v && id === EDDIE_OUT && hidden(id)) log.push([now, `shown:${id}`]);
            manager.recordNpcVisibility(id, v);
        },
        walkNPCOut(id) {
            if (hidden(id)) return;
            manager.recordNpcVisibility(id, false, { persistOnly: true });
            walks.set(id, now + WALK_MS);
            log.push([now, `walk:${id}`]);
        },
        walkNPCIn(id) {
            if (!hidden(id)) return;
            log.push([now, `walkin:${id}`]);
            manager.recordNpcVisibility(id, true);
        },
        cancelWalk(id) { walks.delete(id); return null; }
    };
    if (save) {
        manager.restoreNpcVisibility(save.visibility);
        manager.restoreTriggeredEvents(save.mappings);
    }
    installScenarioTriggers({ scenario: { ...sc, triggers }, dispatcher: bus, applyActions });
    const registered = new Set();
    const registerRoom = (room) => {
        for (const n of records) {
            if (n.roomId !== room || registered.has(n.id)) continue;
            registered.add(n.id);
            manager.registerNPC(structuredClone(n));
        }
    };
    for (const room of lazy ? [save?.room || 'lodge_foyer'] : [...new Set(records.map((n) => n.roomId))]) registerRoom(room);
    const dispatcher = new ScenarioTimerDispatcher({ timers }, { saved: save?.timers });
    bus.emit('game_loaded', {});
    for (const k of Object.keys(g)) {
        bus.on(`global_variable_changed:${k}`, (d) => { if (d?.value === true) log.push([now, k]); });
    }

    const w = {
        g, log, manager, bus, dispatcher,
        visible: (id) => !hidden(id),
        registered: (id) => registered.has(id),
        chat: setChatOpen,
        room: save?.room || 'lodge_foyer',
        preload: registerRoom,   // a room's NPCs register without the player going in
        set(k, v = true) { writeGlobal(k, v); },
        enter(id) {
            const from = w.room;
            w.room = id;
            registerRoom(id);
            bus.emit('room_entered', { roomId: id });
            bus.emit(`room_entered:${id}`, { roomId: id });
            bus.emit('room_exited', { roomId: from, nextRoom: id });
        },
        openCase() { bus.emit('item_unlocked', { itemId: CASE, itemType: 'suitcase' }); },
        goBelow() { applyActions([goBelowAction], { source: 'test:go-below' }); },
        run(ms, each) {
            for (let t = 0; t < ms; t += STEP) {
                now += STEP;
                runDueTimeouts();
                for (const [id, due] of [...walks]) {
                    if (now < due) continue;
                    walks.delete(id);
                    window.npcBehaviorManager.setNPCVisible(id, false);
                    bus.emit(`npc_left:${id}`, { npcId: id });
                }
                dispatcher.update(now);
                each?.();
            }
        },
        runUntil(key, limit = 60000) {
            for (let t = 0; t < limit && g[key] !== true; t += STEP) w.run(STEP);
            assert.equal(g[key], true, `${key} within ${limit} ms`);
        },
        save() {
            return structuredClone({ globals: g, room: w.room, visibility: manager.exportNpcVisibility(),
                mappings: manager.exportTriggeredEvents(), timers: dispatcher.exportState(now) });
        }
    };
    return w;
}

// ── walk-through helpers ─────────────────────────────────────────────────────────────────────────────────────────────
const meet = (w) => { w.enter('lodge_bar'); w.set('lodge_eddie_met'); };
const sendOut = (w) => w.set('pq_ded_l_quayle_handed');
/** Met, sent, walked out, player still in the bar. */
function eddieOutside() {
    const w = makeWorld();
    meet(w);
    sendOut(w);
    w.runUntil('lodge_eddie_out');
    return w;
}
/** The world at the first moment `key` is true on the usual path. */
function worldAt(key) {
    const w = makeWorld();
    meet(w);
    if (key === 'lodge_eddie_met') return w;
    sendOut(w);
    w.runUntil('lodge_eddie_left_bar');
    if (key === 'lodge_eddie_left_bar') return w;
    w.runUntil('lodge_eddie_out');
    if (key === 'lodge_eddie_out') return w;
    w.enter('lodge_terrace');
    w.runUntil(key);
    return w;
}
const times = (w, what) => w.log.filter(([, e]) => e === what).length;
const chainSet = (w) => CHAIN.filter((k) => w.g[k] === true);
function assertNoScene(w, label) {
    assert.deepEqual(chainSet(w), [], `${label}: no scene global`);
    assert.equal(w.visible(DEEP), false, `${label}: Deep One hidden`);
}
function assertSceneDone(w, label) {
    assert.equal(w.g.lodge_deep_a_turned, true, `${label}: turned`);
    assert.equal(w.visible(DEEP), true, `${label}: Deep One shown`);
    assert.equal(w.visible(EDDIE_OUT), false, `${label}: Eddie gone from the terrace`);
    assert.equal(w.visible(EDDIE_BAR), false, `${label}: Eddie gone from the bar`);
}

// ── cases ────────────────────────────────────────────────────────────────────────────────────────────────────────────
test('1. order: entry, armed, line, lamp out, turned; Eddie swapped for the Deep One on the same spot', () => {
    const w = eddieOutside();
    assert.equal(w.visible(EDDIE_OUT), true);
    assert.equal(w.visible(DEEP), false);
    w.enter('lodge_terrace');
    w.run(10000, () => assert.ok(!(w.visible(EDDIE_OUT) && w.visible(DEEP)), 'never both'));
    const at = CHAIN.map((k) => w.log.find(([, e]) => e === k)?.[0]);
    assert.ok(at.every(Number.isFinite), 'every step happened');
    assert.ok(at.every((t, i) => i === 0 || t > at[i - 1]), `strictly in order: ${at.map((t) => t - at[0]).join(',')}`);
    assert.ok(at[1] - at[0] >= 3000 && at[2] - at[1] >= 400 && at[3] - at[2] >= 2200 && at[4] - at[3] >= 1000, 'delays');
    const lineBark = w.log.findIndex(([t, e]) => t === at[2] && e === `bark:${EDDIE_OUT}`);
    assert.ok(lineBark >= 0, 'his line is barked at the line step');
    assertSceneDone(w, 'end');
    assert.deepEqual(npcById(DEEP).position, npcById(EDDIE_OUT).position);
    assert.equal(npcById(DEEP).roomId, npcById(EDDIE_OUT).roomId);
    assert.deepEqual(errors, []);
});

test('2. the scene happens once only', () => {
    const w = eddieOutside();
    w.enter('lodge_terrace');
    w.run(10000);
    for (let i = 0; i < 3; i++) {
        w.enter('lodge_bar');
        w.enter('lodge_terrace');
        w.openCase();
        w.run(10000);
    }
    w.set('lodge_eddie_out');
    const again = makeWorld(w.save());
    again.enter('lodge_bar');
    again.enter('lodge_terrace');
    again.openCase();
    again.run(30000);
    for (const k of CHAIN.filter((c) => c !== 'lodge_deep_a_armed')) assert.equal(times(w, k), 1, `${k} once`);
    assert.ok(times(w, 'lodge_deep_a_armed') <= 1, 'armed at most once');
    assert.equal(times(w, 'reveal'), 1);
    assert.equal(times(w, `bark:${EDDIE_OUT}`), 1);
    assert.deepEqual(CHAIN.map((k) => times(again, k)), [0, 0, 0, 0, 0], 'nothing after a reload');
    assert.equal(times(again, `bark:${EDDIE_OUT}`), 0);
});

test('3. no walk-out and no scene unless Eddie has been met, however the terrace is visited', () => {
    const w = makeWorld();
    w.enter('lodge_terrace');
    w.enter('lodge_bar');
    sendOut(w);
    w.set('pq_ded_l_wrona_wants');
    w.openCase();
    w.enter('lodge_terrace');
    w.run(60000);
    assert.equal(w.g.lodge_eddie_go, false);
    assert.equal(w.g.lodge_eddie_left_bar, false);
    assert.equal(w.g.lodge_eddie_out, false);
    assert.equal(w.visible(EDDIE_BAR), true);
    assert.equal(w.visible(EDDIE_OUT), false);
    assertNoScene(w, 'unmet');
    // nor from meeting him and standing on the terrace with no reason to leave the bar
    const fresh = makeWorld();
    meet(fresh);
    fresh.enter('lodge_terrace');
    fresh.run(60000);
    assert.equal(fresh.g.lodge_eddie_go, false);
    assertNoScene(fresh, 'met only');
    // the ink's opening knot is what sets "met"
    const ink = readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_eddie.json'), 'utf8');
    assert.ok(ink.includes('"VAR=":"lodge_eddie_met"'), 'the compiled ink assigns lodge_eddie_met');
});

test('4. case opened before meeting him: the scene plays on a later terrace visit, once he is out', () => {
    const w = makeWorld();
    w.set('pq_ded_l_wrona_wants');
    w.enter('lodge_terrace');
    w.openCase();
    w.run(20000);
    assertNoScene(w, 'before meeting');
    meet(w); // wrona_taken is already set, so the next room entry sends him
    w.enter('lodge_hall');
    w.runUntil('lodge_eddie_out');
    w.run(20000);
    assertNoScene(w, 'player elsewhere');
    w.enter('lodge_terrace');
    w.run(10000);
    assertSceneDone(w, 'later visit');
});

test('4b. Wrona errand taken, case still shut: the scene starts on the next terrace visit', () => {
    const w = makeWorld();
    meet(w);
    w.set('pq_ded_l_wrona_wants');
    w.runUntil('lodge_eddie_out');
    assertNoScene(w, 'player still in the bar');
    w.enter('lodge_terrace');
    w.run(10000);
    assertSceneDone(w, 'terrace visit');
});

test('4c. case opened first, no quest taken: meeting him is enough, the scene plays on the next terrace visit', () => {
    const w = makeWorld();
    w.enter('lodge_terrace');
    w.openCase();
    w.run(20000);
    assert.equal(w.g.lodge_eddie_go, false, 'not before he is met');
    meet(w);
    w.runUntil('lodge_eddie_out');
    w.run(20000);
    assertNoScene(w, 'player still in the bar');
    w.enter('lodge_terrace');
    w.run(10000);
    assertSceneDone(w, 'back on the terrace');
});

test('4d. met first, no quest taken: opening the case sends him out, also after a reload', () => {
    const w = makeWorld();
    meet(w);
    w.enter('lodge_terrace');
    w.run(20000);
    assert.equal(w.g.lodge_eddie_go, false, 'no reason to leave yet');
    const again = makeWorld(w.save());
    again.openCase();
    again.runUntil('lodge_eddie_out');
    again.run(10000);
    assertSceneDone(again, 'opened while on the terrace');
});

test('4f. seen from the terrace, he walks in from the bar once, never switched on at the bench', () => {
    const w = makeWorld();
    meet(w);
    w.enter('lodge_terrace');
    w.openCase();
    w.runUntil('lodge_eddie_out');
    w.run(10000);
    assert.equal(times(w, `walk:${EDDIE_BAR}`), 1, 'one walk out of the bar');
    assert.equal(times(w, `walkin:${EDDIE_OUT}`), 1, 'one walk in, from the door');
    assert.equal(times(w, `shown:${EDDIE_OUT}`), 0, 'never just switched on');
    assertSceneDone(w, 'scene');
});

test('4g. reload mid-walk: the catch-up still walks him in from the bar, once', () => {
    const w = makeWorld();
    meet(w);
    w.openCase();
    w.runUntil('lodge_eddie_left_bar');
    const again = makeWorld(w.save());
    again.runUntil('lodge_eddie_out');
    again.run(1000);
    assert.equal(times(again, `walkin:${EDDIE_OUT}`), 1, 'catch-up walk-in');
    assert.equal(again.visible(EDDIE_OUT), true);
});

test('4e. the case never sends him once the evening has gone below or the case file is closed', () => {
    for (const key of ['deduction_closed', 'lodge_gone_below']) {
        const w = makeWorld();
        meet(w);
        w.set(key);
        w.openCase();
        w.run(20000);
        assert.equal(times(w, `walk:${EDDIE_BAR}`), 0, `${key}: no walk-out`);
        assertNoScene(w, key);
    }
});

test('5. player already on the terrace when he comes out: it still arms', () => {
    const w = makeWorld();
    meet(w);
    w.enter('lodge_terrace');
    sendOut(w);
    assertNoScene(w, 'still walking');
    w.runUntil('lodge_eddie_out');
    w.run(10000);
    assertSceneDone(w, 'no second entry needed');
});

test('6. player leaves during the dark second: the turn still completes', () => {
    const w = worldAt('lodge_deep_a_lamp_out');
    assert.equal(w.g.lodge_deep_a_turned, false);
    w.enter('lodge_bar');
    w.run(5000);
    assertSceneDone(w, 'after leaving');
});

for (const key of ['lodge_eddie_left_bar', 'lodge_eddie_out', 'lodge_deep_a_armed', 'lodge_deep_a_line',
    'lodge_deep_a_lamp_out', 'lodge_deep_a_turned']) {
    test(`7. reload at ${key}: the chain resumes or stays finished, never two of him, never none for good`, () => {
        const before = worldAt(key);
        const w = makeWorld(before.save());
        const inv = () => assert.ok([EDDIE_BAR, EDDIE_OUT, DEEP].filter((id) => w.visible(id)).length <= 1, 'at most one');
        inv();
        w.run(40000, inv);
        if (w.room !== 'lodge_terrace') {
            assert.equal(w.visible(EDDIE_OUT), true, 'he is on the terrace');
            w.enter('lodge_terrace');
        }
        w.run(20000, inv);
        assertSceneDone(w, key);
        assert.ok(times(w, 'reveal') <= 1, 'revealed at most once more');
    });
}

function goBelowAt(point) {
    const w = point === 'before meeting' ? makeWorld() : worldAt(point);
    const had = chainSet(w);
    w.goBelow();
    assert.equal(w.g.lodge_gone_below, true);
    assert.equal(w.g.lodge_eddie_badge, point !== 'before meeting' && !had.includes('lodge_deep_a_turned'), `badge at ${point}`);
    w.run(40000);
    w.openCase();
    w.enter('lodge_bar');
    w.enter('lodge_terrace');
    w.run(40000);
    assert.deepEqual(chainSet(w), had, `scene steps after going below at ${point}`);
    assert.equal(w.visible(EDDIE_BAR), false, 'gone from the bar');
    assert.equal(w.visible(EDDIE_OUT), false, 'gone from the terrace');
    assert.equal(w.visible(DEEP), had.includes('lodge_deep_a_turned'), `Deep One after going below at ${point}`);
    return w;
}
for (const point of ['before meeting', 'lodge_eddie_met', 'lodge_eddie_left_bar', 'lodge_eddie_out', 'lodge_deep_a_entry',
    'lodge_deep_a_armed', 'lodge_deep_a_line', 'lodge_deep_a_lamp_out', 'lodge_deep_a_turned']) {
    test(`8. going below at ${point}: no scene after it, badge only if met and not turned`, () => { goBelowAt(point); });
}

test('8b. the badge also follows a knock-out of the Deep One, and only true', () => {
    const w = worldAt('lodge_deep_a_turned');
    assert.equal(npcById(DEEP).globalVarOnKO, 'lodge_ko_deep_a');
    assert.equal(w.g.lodge_eddie_badge, false);
    w.set('lodge_ko_deep_a');
    assert.equal(w.g.lodge_eddie_badge, true);
    const badge = roomObjects(sc).find((o) => o.id === 'lodge_eddie_badge');
    assert.equal(badge.roomId, 'lodge_terrace');
    assert.equal(badge.revealOnGlobal, 'lodge_eddie_badge');
});

test('9. nothing arms after deduction_closed', () => {
    const terrace = eddieOutside();
    terrace.set('deduction_closed');
    terrace.enter('lodge_terrace');
    terrace.openCase();
    terrace.run(20000);
    assertNoScene(terrace, 'entry and case');

    const onTerrace = makeWorld();
    meet(onTerrace);
    onTerrace.enter('lodge_terrace');
    sendOut(onTerrace);
    onTerrace.set('deduction_closed');
    onTerrace.runUntil('lodge_eddie_out');
    onTerrace.run(20000);
    assertNoScene(onTerrace, 'coming out to the player');

    for (const [at, next] of [['lodge_deep_a_entry', 'lodge_deep_a_armed'], ['lodge_deep_a_armed', 'lodge_deep_a_line']]) {
        const w = worldAt(at);
        w.set('deduction_closed');
        w.run(20000);
        assert.equal(w.g[next], false, `${next} not set after closing at ${at}`);
        assert.equal(w.visible(DEEP), false);
    }
});

test('10. the Deep One: maxHP 30, damage 4, cooldown 5250, reveal grace 2500; weaker than the finale helpers', () => {
    const h = npcById(DEEP).behavior.hostile;
    assert.deepEqual([h.maxHP, h.attackDamage, h.attackCooldown, h.revealGraceMs], [30, 4, 5250, 2500]);
    assert.equal(h.startHostile, true);
    assert.equal(npcById(DEEP).behavior.initiallyHidden, true);
    const helpers = ['ded_l_deep_1', 'ded_l_deep_2', 'ded_l_deep_3'].map(npcById);
    assert.ok(helpers.every(Boolean), 'the three finale helpers exist');
    for (const n of helpers) {
        const f = n.behavior.hostile;
        assert.ok(h.maxHP <= f.maxHP, `maxHP not above ${n.id}`);
        assert.ok(h.attackDamage <= f.attackDamage, `damage not above ${n.id}`);
        assert.ok(h.attackDamage / h.attackCooldown < f.attackDamage / f.attackCooldown, `less damage per second than ${n.id}`);
    }
});

test('11. no clue: in every deal, nothing of Eddie\'s is read by a claim, route or mark', () => {
    const NAMES = /lodge_eddie|ded_l_eddie|lodge_deep_a|lodge_ko_deep_a|ded_l_early_deep_a|lodge_tarrant|lodge_pc_on_terrace|lodge_wrona_case_opened/;
    // The deal is drawn by the server from topicClues, so one render holds every deal's cells and templates. Across
    // ERB seeds only the ask values and the dealt lock codes (with the clues that print them) differ, so both
    // renders are checked.
    assert.ok(sc.social.deduction.topicClues?.tiles, 'every deal is in social.deduction.topicClues');
    const other = render(2);
    assert.deepEqual(Object.keys(sc).filter((k) => JSON.stringify(sc[k]) !== JSON.stringify(other[k])).sort(),
        ['globalVariables', 'resources', 'rooms', 'social']);
    assert.ok(JSON.stringify(sc.social.deduction.topicClues) === JSON.stringify(other.social.deduction.topicClues), 'the deals themselves are the same');
    for (const s of [sc, other]) {
        // claims, routes, marks, intel facts and people all live under social, doom and objectives
        for (const key of ['social', 'doom', 'objectives', 'logSources', 'accountProfiles', 'credentials']) {
            assert.ok(!NAMES.test(JSON.stringify(s[key] ?? null)), `${key} names none of them`);
        }
        const theirs = [...roomNpcs(s).filter((n) => [EDDIE_BAR, EDDIE_OUT, DEEP].includes(n.id)),
            ...roomObjects(s).filter((o) => /^lodge_(eddie_badge|tarrant_notice)$/.test(o.id))];
        assert.equal(theirs.length, 5, 'five records');
        for (const t of theirs) {
            assert.ok(!/"(routeFacts|addCapture|grantFact|grant_fact|facts|onPickup|routeKeepsText)"|"type":"(grant_fact|add_capture|intel)/.test(JSON.stringify(t)),
                `${t.id} grants nothing`);
        }
        const others = JSON.stringify({ rooms: Object.fromEntries(Object.entries(s.rooms).map(([k, r]) => [k, {
            // The handler's text about the father and son (PLAN 11) is the one designed reader of both globals.
            npcs: (r.npcs || []).filter((n) => ![EDDIE_BAR, EDDIE_OUT, DEEP, 'ded_l_handler'].includes(n.id)),
            objects: (r.objects || []).filter((o) => !theirs.some((t) => t.id === o.id)) }])) });
        assert.ok(!/lodge_eddie_(notice|badge)_read|lodge_tarrant_notice/.test(others), 'no one else reads the notice or badge');
        const routes = s.social.intelFacts.tc_ded_l_wrona_belongings_1.deduction.routes;
        assert.ok(routes.some((r) => r.via === 'object' && r.id === 'lodge_item_55'), 'the case route is the case find');
        const tabletCase = roomObjects(s).find((o) => o.id === CASE);
        assert.equal(tabletCase.roomId, 'lodge_terrace', 'the case route points at the terrace');
        assert.ok(tabletCase.contents.some((c) => c.id === 'lodge_item_55'), 'and the find is in that case');
    }
});

test('12. the tablet case is on the terrace and no longer in the bar', () => {
    assert.deepEqual(roomObjects(sc).filter((o) => o.id === CASE).map((o) => o.roomId), ['lodge_terrace']);
    assert.ok(!(sc.rooms.lodge_bar.objects || []).some((o) => o.id === CASE));
});

// ── R1 state fixes: an open chat, late room loads and reloads ────────────────────────────────────────────────────────
const firstAt = (w, what) => w.log.find(([, e]) => e === what)?.[0];
const oneEddie = (w) => () => assert.ok([EDDIE_BAR, EDDIE_OUT, DEEP].filter((id) => w.visible(id)).length <= 1, 'never two of him');

test('13. met while a chat is open and a hand-in already true: Eddie stays until the chat closes, then walks', () => {
    const w = makeWorld();
    w.enter('lodge_bar');
    sendOut(w);
    assert.equal(w.g.lodge_eddie_go, false, 'not sent before he is met');
    w.chat(true);
    w.set('lodge_eddie_met');           // ded_l_eddie.ink start, mid-conversation
    assert.equal(w.g.lodge_eddie_go, true);
    w.run(60000, () => {
        assert.equal(w.visible(EDDIE_BAR), true, 'still in the bar while the chat is open');
        assert.equal(w.visible(EDDIE_OUT), false, 'not on the terrace yet');
    });
    assert.equal(w.g.lodge_eddie_left_bar, false, 'no walk-out (or catch-up) while the chat is open');
    assert.equal(times(w, `walk:${EDDIE_BAR}`), 0, 'no walk started while the chat is open');
    w.chat(false);
    const closedAt = now;
    w.runUntil('lodge_eddie_out');
    assert.ok(firstAt(w, 'lodge_eddie_left_bar') > closedAt, 'he leaves after the close');
    assert.ok(firstAt(w, 'lodge_eddie_left_bar') - closedAt < 2000, 'and soon after it');
    // the 20 s catch-up can set left_bar by itself, so check the walk-out ran
    assert.equal(times(w, `walk:${EDDIE_BAR}`), 1, 'he walks out once');
    assert.ok(firstAt(w, `walk:${EDDIE_BAR}`) > closedAt, 'the walk starts after the close');
    assert.ok(firstAt(w, `walk:${EDDIE_BAR}`) - closedAt < 2000, 'and soon after it');
    assert.equal(w.visible(EDDIE_BAR), false);
    assert.equal(w.visible(EDDIE_OUT), true);
});

/** A lazy world with Eddie met in the bar, then a reload in the foyer. */
function metThenReloadInFoyer() {
    const a = makeWorld(null, { lazy: true });
    meet(a);
    a.enter('lodge_foyer');
    return makeWorld(a.save(), { lazy: true });
}
function endsOnTerraceOnce(w, label) {
    const inv = oneEddie(w);
    w.run(60000, inv);
    assert.equal(w.g.lodge_eddie_out, true, `${label}: out`);
    if (w.room !== 'lodge_terrace') w.enter('lodge_terrace');
    assert.equal(w.visible(EDDIE_OUT), true, `${label}: on the terrace as the player arrives`);
    w.run(20000, inv);
    assertSceneDone(w, label);
    assert.equal(times(w, 'reveal'), 1, `${label}: the scene plays once`);
    w.enter('lodge_bar');
    assert.equal(w.visible(EDDIE_BAR), false, `${label}: not back in the bar`);
    const again = makeWorld(w.save(), { lazy: true });
    again.enter('lodge_terrace');
    again.run(30000, oneEddie(again));
    assert.deepEqual(CHAIN.map((k) => times(again, k)), [0, 0, 0, 0, 0], `${label}: nothing again after a reload`);
}

test('14a. lazy rooms: reload in the foyer after met, hand-in with the bar not loaded, then the terrace', () => {
    const w = metThenReloadInFoyer();
    assert.equal(w.registered(EDDIE_BAR), false, 'bar not loaded');
    sendOut(w);
    assert.equal(w.g.lodge_eddie_go, true);
    endsOnTerraceOnce(w, 'hand-in, bar unloaded');
});

test('14b. lazy rooms: the bar loads late, after he was sent: he is not standing there', () => {
    const w = metThenReloadInFoyer();
    sendOut(w);
    w.enter('lodge_bar');
    assert.equal(w.visible(EDDIE_BAR), false, 'hidden when the bar loads with lodge_eddie_go set');
    w.enter('lodge_foyer');
    endsOnTerraceOnce(w, 'bar loaded late');
});

test('14c. lazy rooms: reload during the walk-out, terrace not loaded', () => {
    const a = makeWorld(null, { lazy: true });
    meet(a);
    sendOut(a);
    a.runUntil('lodge_eddie_left_bar');
    a.run(1000);
    assert.equal(a.g.lodge_eddie_out, false, 'mid-walk');
    const w = makeWorld(a.save(), { lazy: true });
    assert.equal(w.room, 'lodge_bar');
    assert.equal(w.visible(EDDIE_BAR), false, 'not back in the bar after the reload');
    endsOnTerraceOnce(w, 'reload mid-walk');
});

test('14d. lazy rooms: reload after he is out, terrace not loaded', () => {
    const a = makeWorld(null, { lazy: true });
    meet(a);
    sendOut(a);
    a.runUntil('lodge_eddie_out');
    assert.equal(a.registered(EDDIE_OUT), false, 'terrace never loaded');
    const w = makeWorld(a.save(), { lazy: true });
    endsOnTerraceOnce(w, 'reload after out');
});

test('14e. a normal walk-out: the go catch-up finds him already gone and changes nothing', () => {
    const w = eddieOutside();
    const leftAt = firstAt(w, 'lodge_eddie_left_bar');
    w.run(60000);
    assert.equal(times(w, 'lodge_eddie_left_bar'), 1);
    assert.equal(firstAt(w, 'lodge_eddie_left_bar'), leftAt);
    assert.equal(w.visible(EDDIE_OUT), true);
    assert.equal(w.visible(EDDIE_BAR), false);
});

test('14f. lazy rooms: bar registered but not entered, lodge_eddie_out turns true: he is hidden in the bar', () => {
    const w = makeWorld(null, { lazy: true });
    w.preload('lodge_bar');
    assert.equal(w.room, 'lodge_foyer');
    assert.equal(w.visible(EDDIE_BAR), true, 'standing in the bar');
    w.set('lodge_eddie_out');
    assert.equal(w.visible(EDDIE_BAR), false, 'gone from the bar');
});

test('14g. lazy rooms: out, then the player goes below before the terrace ever registers: he stays hidden there', () => {
    const w = makeWorld(null, { lazy: true });
    meet(w);
    sendOut(w);
    w.runUntil('lodge_eddie_out');
    assert.equal(w.registered(EDDIE_OUT), false, 'terrace not loaded');
    w.goBelow();
    w.run(40000);
    w.enter('lodge_terrace');
    assert.equal(w.visible(EDDIE_OUT), false, 'hidden as the terrace loads');
    w.run(20000);
    assert.equal(w.visible(EDDIE_OUT), false, 'and stays hidden');
    assertNoScene(w, 'gone below');
});

for (const at of ['lodge_deep_a_line', 'lodge_deep_a_lamp_out']) {
    test(`15. deduction closed at ${at}: no Deep One`, () => {
        const w = worldAt(at);
        w.set('deduction_closed');
        w.run(20000);
        assert.equal(w.g.lodge_deep_a_turned, false, 'not turned');
        assert.equal(w.visible(DEEP), false, 'no Deep One');
        assert.equal(times(w, 'reveal'), 0);
    });
}

// ── the change is seen: walk-out through the door, windows closed, room to tap ──────────────────────────────────────
test('16. the walk-out opens the terrace door, and its tile is where Eddie and the Deep One stand', () => {
    const outs = npcById(EDDIE_BAR).eventMappings.filter((m) => m.walkOut);
    assert.equal(outs.length, 1);
    const { to, openDoor } = outs[0].walkOut;
    assert.equal(openDoor, true);
    assert.equal(to.room, npcById(EDDIE_OUT).roomId);
    assert.deepEqual({ x: to.x, y: to.y }, npcById(EDDIE_OUT).position);
    assert.deepEqual(npcById(DEEP).position, npcById(EDDIE_OUT).position);
    const badge = roomObjects(sc).find((o) => o.id === 'lodge_eddie_badge').position;
    const at = npcById(DEEP).position;
    assert.ok(Math.hypot(badge.x - at.x, badge.y - at.y) <= 1, 'badge within a tile of where he fell');
});

const SCENE_TIMERS = ['lodge_deep_a_armed_t', 'lodge_deep_a_line_t', 'lodge_deep_a_lamp_t'];
test('17. the three scene timers wait for windows to close; only the first settles', () => {
    const t = SCENE_TIMERS.map((id) => timers.find((x) => x.id === id));
    assert.deepEqual(t.map((x) => [x.waitUntilIdle, x.waitForScreens, x.settleMs]),
        [[true, true, 600], [true, true, undefined], [true, true, undefined]]);
});

test('17a. the line timer opens a quiet moment lasting to the end of the attack grace', () => {
    const [armed, line, lamp] = SCENE_TIMERS.map((id) => timers.find((x) => x.id === id));
    const grace = npcById(DEEP).behavior.hostile.revealGraceMs;
    assert.equal(armed.quietMs, line.delayMs + lamp.delayMs + grace);
    assert.equal(line.quietMs, undefined);
    assert.equal(lamp.quietMs, undefined);
});

test('17d. cards stay held from the quiet moment until the Deep One is down; the quiet moment (combat hint) ends on time', () => {
    const [armed] = SCENE_TIMERS.map((id) => timers.find((x) => x.id === id));
    assert.deepEqual(armed.holdCardsUntil, { global: npcById(DEEP).globalVarOnKO, maxMs: 60000 });
    endScenarioCardHold();
    const w = eddieOutside();
    w.enter('lodge_terrace');
    w.set('pq_ded_l_wrona_wants');
    w.openCase();
    w.run(10000);
    assertSceneDone(w, 'scene');
    assert.equal(scenarioQuietLeftMs(), 0, 'the quiet moment is over by the attack');
    assert.ok(scenarioCardsHeldMs() > 0, 'cards still held during the fight');
    w.set('lodge_ko_deep_a');
    assert.equal(scenarioCardsHeldMs(), 0, 'released on the knock-out');
    for (const t of SCENE_TIMERS.slice(1).map((id) => timers.find((x) => x.id === id))) assert.equal(t.holdCardsUntil, undefined);
});

/** A lock, container or reader window: a minigame that is not a chat. */
const screen = (open) => { window.MinigameFramework = open ? { currentMinigame: { params: {} }, isOpen: () => false } : undefined; };

test('17b. with the case window open nothing happens; after it closes the scene runs from 600 ms', () => {
    const w = eddieOutside();
    w.enter('lodge_terrace');
    w.set('pq_ded_l_wrona_wants');
    screen(true);
    w.openCase();
    w.run(30000);
    assert.deepEqual(['lodge_deep_a_line', 'lodge_deep_a_lamp_out', 'lodge_deep_a_turned'].filter((k) => w.g[k]), []);
    screen(false);
    const closed = now;
    w.run(10000);
    const at = CHAIN.slice(2).map((k) => firstAt(w, k) - closed);
    assert.ok(at[0] >= 600 && at[0] <= 800, `line ${at[0]} ms after the close`);
    assert.ok(at[0] < at[1] && at[1] < at[2], `in order: ${at.join(',')}`);
    assertSceneDone(w, 'after the window');
});

for (const step of ['lodge_deep_a_line', 'lodge_deep_a_lamp_out']) {
    test(`17c. a window opened after ${step} holds the next step`, () => {
        const w = worldAt(step);
        const next = CHAIN[CHAIN.indexOf(step) + 1];
        screen(true);
        w.run(30000);
        assert.equal(w.g[next], false, `${next} held`);
        screen(false);
        w.run(10000);
        assertSceneDone(w, step);
    });
}

// Tap areas as core/game.js gatherInteractablesNearClick draws them: a sprite's bounds, or within a tile of its
// position. An NPC's sprite is an 80 px box whose centre is 31 px above the tile point; an object's origin is top-left.
const TILE = 32;
const npcBox = (id) => {
    const p = npcById(id).position;
    return { left: p.x * TILE - 40, right: p.x * TILE + 40, top: p.y * TILE - 71, bottom: p.y * TILE + 9 };
};
// With no sprite of its own an object takes the picture of the map slot it fills (tabletop_audit.py shows which)
const SLOT_PICTURE = { phone: 'phone1', safe: 'safe2' };
const objectBox = (id) => {
    const o = roomObjects(sc).find((x) => x.id === id);
    const png = readFileSync(join(root, 'public/break_escape/assets/objects', `${o.sprite || SLOT_PICTURE[o.type] || o.type}.png`));
    const x = o.position.x * TILE, y = o.position.y * TILE;
    return { left: x, top: y, right: x + png.readUInt32BE(16), bottom: y + png.readUInt32BE(20) };
};
const meets = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
const gapTo = (box, x, y) => Math.hypot(Math.max(box.left - x, 0, x - box.right), Math.max(box.top - y, 0, y - box.bottom));

test('18. Eddie in the bar: his tap area is clear of the tablet, the duffel, the barman and the terrace door', () => {
    const eddie = npcBox(EDDIE_BAR);
    const tablet = objectBox('wrona_tablet');
    assert.ok(!meets(eddie, tablet), 'boxes apart');
    // The tablet lies on the bench below him. The engine tests a tap on his pixels, not the 80 px frame (tap-pick.js opaqueAt).
    const figure = (id) => { const b = npcBox(id); return { left: b.left + 26, right: b.right - 26, top: b.top + 12, bottom: b.bottom - 6 }; };
    assert.ok(gapTo(figure(EDDIE_BAR), tablet.left, tablet.top) > TILE, "outside the tablet's one-tile tap slop");
    assert.ok(!meets(eddie, objectBox('lodge_wrona_duffel')), 'duffel');
    assert.ok(!meets(eddie, npcBox('ded_l_barman')), 'barman');
    for (const n of sc.rooms.lodge_bar.npcs.filter((x) => Number.isFinite(x.position?.x))) {
        assert.ok(!meets(figure(n.id), tablet), `${n.id}'s figure is clear of the tablet`);
    }
    // the east side door: the last tile column of the 11-tile room, centre 2.5 tiles down, two tiles tall
    assert.ok(!meets(eddie, { left: 320, right: 352, top: 48, bottom: 112 }), 'terrace door');
});

test('19. the foyer: the Wi-Fi card and the desk items are clear of Gwen, the phone and each other', () => {
    const gwen = npcBox('ded_l_steward');
    const p = npcById('ded_l_steward').position;
    // Her opaque pixels in the 80 px frame (idle: x 27..52, y 14..70), plus the 2 px figure slop (tap-pick.js)
    const figure = { left: p.x * TILE - 40 + 25, right: p.x * TILE - 40 + 54, top: p.y * TILE - 71 + 12, bottom: p.y * TILE - 71 + 72 };
    const foyer = sc.rooms.lodge_foyer.objects.filter((o) => Number.isFinite(o.position?.x));
    const card = objectBox('lodge_wifi_card');
    assert.ok(!meets(card, gwen), "the card is outside Gwen's whole frame box");
    for (const o of foyer.filter((x) => x.id !== 'lodge_wifi_card')) {
        const key = o.sprite || o.type;
        const box = objectBox(o.id);
        assert.ok(key && !meets(card, box), `the card is clear of ${o.id}`);
        // the one-tile slop round an object's top-left does not reach the card's middle
        assert.ok(Math.hypot(box.left - (card.left + card.right) / 2, box.top - (card.top + card.bottom) / 2) > TILE, `${o.id}: outside its tap slop`);
    }
    for (const id of ['front_desk_pc', 'lodge_phone', 'lodge_gwen_drawer']) {
        assert.ok(!meets(objectBox(id), figure), `${id} is clear of Gwen's figure`);
    }
});
