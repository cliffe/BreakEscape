// eh_lodge tide event "caller" (T5, S11): Gordon Hale rings the foyer desk phone. The rendered lodge's desk phone,
// caller NPC, Gwen's tide mapping, t_tide_caller_* triggers and tide_caller_* timers run on the real
// handleObjectInteraction, NPCManager, event dispatcher, applyActions, scenario triggers and timer dispatcher; the
// call is the compiled ink, and the server half is the real TideEventModel. Ink tags are applied through
// applyActions here (not the phone minigame). Failure messages name ids only.
// Run with: node test/js/eh-lodge-tide-caller.test.mjs
import './helpers/phaser-alive-fs.mjs';
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';
import { engineModuleUrl, dataUrl } from './helpers/engine-module-url.mjs';
import { inventoryMenuUrl } from './fixtures/inventory-menu-url.mjs';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
import { holds } from './helpers/mapping-sim.mjs';
const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');

const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
    { input: readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 1 << 27 });
assert.equal(r.status, 0, 'the lodge renders');
const sc = JSON.parse(r.stdout);

const has = (x) => /tide_caller|tide_desk/.test(JSON.stringify(x));
const npcs = Object.values(sc.rooms).flatMap((rm) => rm.npcs || []);
const caller = npcs.find((n) => n.id === 'ded_l_tide_caller');
const gwen = npcs.find((n) => n.id === 'ded_l_steward');
const phone = Object.values(sc.rooms).flatMap((rm) => rm.objects || []).find((o) => o.id === 'lodge_phone');
const scenario = { ...sc, triggers: sc.triggers.filter(has), timers: sc.timers.filter(has) };
const story = readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_tide_caller.json'), 'utf8').replace(/^﻿/, '');
const require = createRequire(import.meta.url);
const inkjs = require(join(root, 'public/break_escape/assets/vendor/ink.js'));
const Story = inkjs.Story || globalThis.inkjs?.Story;

// The clock the timers read.
let now = 1_000_000;
Date.now = () => now;

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
window.__hudLanesDisabled = true;
const anyConst = () => new Proxy(function () {}, { get: () => anyConst() });
globalThis.Phaser ??= new Proxy({ Math: { Distance: { Between: () => 0 }, Angle: { Between: () => 0 } } },
    { get: (t, k) => (k in t ? t[k] : anyConst()) });

const applyUrl = engineModuleUrl('systems/apply-actions.js');
const { applyActions } = await import(applyUrl);
const { default: NPCManager } = await import(pathToFileURL(join(js, 'systems/npc-manager.js')).href);
const { default: NPCEventDispatcher } = await import(pathToFileURL(join(js, 'systems/npc-events.js')).href);
const { installScenarioTriggers } = await import(engineModuleUrl('systems/scenario-triggers.js'));
const { ScenarioTimerDispatcher } = await import(engineModuleUrl('ui/scenario-timer-dispatcher.js'));

// interactions.js with the real applyActions and inventory-menu.js; everything a tap on a desk phone never reaches is stubbed.
const condText = engineModuleUrl('utils/conditional-text.js');
const none = (names) => names.split(' ').map((n) => `export function ${n}(){}`).join(' ');
const stubs = {
    '../utils/constants.js': 'export const INTERACTION_RANGE=0, INTERACTION_RANGE_SQ=0, INTERACTION_CHECK_INTERVAL=0, DOOR_INTERACTION_RANGE_SQ=0; export function overlayDepth(){return 0;} export function overheadLift(){return 0;}',
    '../core/rooms.js': 'export const rooms={};',
    '../core/player.js': none('facePlayerToward'),
    './unlock-system.js': none('handleUnlock'),
    './doors.js': none('handleDoorInteraction'),
    './biometrics.js': none('collectFingerprint handleBiometricScan'),
    './inventory.js': 'export function addToInventory(){return true;} export function createItemIdentifier(){return "";}',
    './ui-sounds.js': none('playUISound playGameSound'),
    '../utils/flag-lock.js': 'export function isRemoteFlagLock(){return false;} export function remoteFlagLockMessage(){return "";}',
    './npc-reach.js': 'export function npcReachDistSq(){return 0;}',
    './examine.js': 'export function shouldExamine(){return false;} export function startExamine(){return false;}',
    './combat-input.js': none('showPastTalkingToast'),
    './consumables.js': 'export function shouldConsumeOnInteract(){return false;} export function useConsumable(){}',
    './talk-closed.js': 'export function refuseTalkIfClosed(){return false;} export function talkClosedByScene(){return false;}',
    './interaction-walls.js': 'export function interactionLineClear(){return true;}',
    '../utils/locked-hint.js': 'export function hintToastMs(){ return 6000; }',
    './interaction-reach.js': `export * from "${pathToFileURL(join(js, 'systems/interaction-reach.js')).href}"; export function reachX(){return 0;} export function reachY(){return 0;} export function reachYSeated(){return 0;} export function aimX(){return 0;} export function aimY(){return 0;} export function aimDiff(p,t,x,y){return {diff:0,x:x,y:y,fromX:p.x,fromY:p.y};} export function npcWalkingAway(){return false;} export function npcGivesWay(){return false;} export function seatOccupant(){return null;} export function objectIdOf(o){return o?.scenarioData?.id ?? o?.objectId ?? null;}`,
    './minigame-registry.js': 'export function hasMinigameStarter(){return false;} export function startRegisteredMinigame(){}',
    '../utils/display-dashes.js': 'export function displayDashes(s){ return s; }',
    '../utils/escape-html.js': 'export function escapeHtml(s){ return String(s ?? ""); }',
};
const real = {
    './inventory-menu.js': inventoryMenuUrl,
    './apply-actions.js': applyUrl,
    '../utils/conditional-text.js': condText,
    './requires-item-hint.js': engineModuleUrl('systems/requires-item-hint.js'),
    './pc-policy.js': engineModuleUrl('systems/pc-policy.js'),
    ...Object.fromEntries(Object.entries(stubs).map(([k, v]) => [k, dataUrl(v)])),
};
let interactions = readFileSync(join(js, 'systems/interactions.js'), 'utf8');
for (const [spec, url] of Object.entries(real)) interactions = interactions.split(`'${spec}'`).join(`'${url}'`);
const dir = mkdtempSync(join(tmpdir(), 'ehtc-'));
writeFileSync(join(dir, 'interactions.mjs'), interactions);
const { handleObjectInteraction } = await import(pathToFileURL(join(dir, 'interactions.mjs')).href);

const tick = () => new Promise((res) => setTimeout(res, 5));

// One page load. `saved` is what a reload keeps: the globals and the timers' state.
async function load(saved = null) {
    const log = { rings: 0, hints: [], calls: [], barks: [], tasks: [] };
    const globals = saved ? structuredClone(saved.globals) : structuredClone(sc.globalVariables);
    const dispatcher = new NPCEventDispatcher();
    window.scenarioTriggers?.uninstall();
    window.gameState = { globalVariables: globals };
    window.gameScenario = scenario;
    window.eventDispatcher = dispatcher;
    window.currentPlayerRoom = window.lastPlayerRoom = 'lodge_foyer';
    window.roomDormancy = null;
    window.rooms = {};
    window.player = { x: 0, y: 0 };
    window.inventory = { items: [] };
    window.npcBehaviorManager = { getBehavior: () => null };
    window.stateSync = { requestSoon() {} };
    window.gameAlert = (msg) => log.hints.push(msg);
    window.showNotification = (msg) => log.hints.push(msg);
    window.playGameSound = () => {};
    window.objectivesManager = { completeTask: (id) => log.tasks.push(id) };
    window.MinigameFramework = {
        currentMinigame: null,
        isOpen() { return !!this.currentMinigame; },
        startMinigame(type, _c, params) {
            log.calls.push({ type, npcId: params.npcId, phoneId: params.phoneId });
            return (this.currentMinigame = { _sceneType: type, params, gameState: { isActive: true } });
        },
    };
    const manager = new NPCManager(dispatcher, { showBark: (b) => log.barks.push(b.message ?? b.text) });
    window.npcManager = manager;
    for (const npc of [gwen, caller]) manager.registerNPC({ ...structuredClone(npc), roomId: 'lodge_foyer' });
    installScenarioTriggers({ scenario, dispatcher, applyActions });
    const timers = new ScenarioTimerDispatcher(scenario, { saved: saved?.timers });
    window.applyActions = applyActions;
    // Ring and hint text, counted whatever surface applyActions draws them on
    const seen = () => [...log.hints, document.body.textContent].join(' | ');
    dispatcher.emit('game_loaded', {});

    const g = {
        log, globals, seen,
        async set(key, value) { await applyActions([{ type: 'set_global', key, value }], { source: 'test' }); await tick(); },
        // Runs the clock on a second at a time, as the game loop does
        async run(seconds) {
            for (let i = 0; i < seconds; i++) { now += 1000; timers.update(now); await tick(); }
        },
        async tap() {
            const before = log.calls.length;
            handleObjectInteraction({ objectId: 'lodge_phone', scenarioData: structuredClone(phone) });
            // a mapped call opens from the scripted-call queue, on real timeouts
            for (let i = 0; i < 300 && log.calls.length === before; i++) { now += 10; await tick(); }
            const opened = log.calls.slice(before);
            assert.equal(opened.length, 1, 'one call opens for one tap');
            return opened[0].npcId === 'ded_l_tide_caller' ? 'caller' : opened[0].phoneId;
        },
        hangUp() { window.MinigameFramework.currentMinigame = null; },
        timersFired: (id) => timers.firedTimers.has(id),
        saved: () => structuredClone({ globals, timers: timers.exportState() }),
    };
    await tick();
    return g;
}

// Plays the compiled call ink, taking the choices named (by a fragment of their text), applying each line's tags.
async function talk(g, ...picks) {
    const s = new Story(story);
    const tags = async () => {
        for (const tag of s.currentTags) {
            const [name, key, value] = tag.split(':').map((x) => x.trim());
            if (name === 'set_global') await g.set(key, value === 'true');
            if (name === 'complete_task') await applyActions([{ type: 'complete_task', taskId: key }], {});
        }
    };
    const drain = async () => { while (s.canContinue) { s.Continue(); await tags(); } };
    s.ChoosePathString(caller.currentKnot);
    await drain();
    for (const pick of picks) {
        const i = s.currentChoices.findIndex((c) => c.text.includes(pick));
        assert.ok(i >= 0, `choice "${pick}"`);
        s.ChooseChoiceIndex(i);
        await drain();
    }
    g.hangUp();
    await g.run(1);
}

const DESK = 'lodge_phone';
const RING = 'The front desk phone is ringing.';
const AGAIN = 'The front desk phone is still ringing.';
const times = (g, text) => g.log.hints.filter((h) => h === text).length;

async function ringing(saved = null) {
    const g = await load(saved);
    await g.set('tide_caller_due', true);
    await g.run(2);
    assert.equal(g.globals.tide_caller_warned, true, 'the phone is ringing');
    return g;
}

// The server's model over the lodge's own tideEvents, with the caller dealt to ev_1. Each step: [activeMs, tasksDone].
function server(steps, finaleFrom = null) {
    const script = `require 'json'; require ${JSON.stringify(join(root, 'lib/break_escape/tide_event_model.rb'))}
      i = JSON.parse(STDIN.read); m = BreakEscape::TideEventModel
      cfg = m.config_in(i['data']); st = m.fresh_state(cfg, { 'ev_1' => 'caller' }); g = {}; out = []
      i['steps'].each do |ms, tasks, globals|
        g.merge!(globals)
        w = m.step(st, peak_rise: 6, active_ms: ms, globals: g, tasks_done: tasks); g.merge!(w)
        out << { 'writes' => w, 'outcome' => st['closed']['ev_1'] }
      end
      puts JSON.generate(out)`;
    const res = spawnSync('/usr/bin/ruby', ['-e', script],
        { input: JSON.stringify({ data: sc, steps }), encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 1 << 27 });
    assert.equal(res.status, 0, res.stderr);
    return JSON.parse(res.stdout);
}

// ---- rings only when due and idle ----
test('silent until due; a tap opens the desk line', async () => {
    const g = await load();
    await g.run(120);
    assert.equal(times(g, RING) + times(g, AGAIN), 0);
    assert.equal(await g.tap(), DESK);
});

test('due while a minigame is open: rings only once it closes, once', async () => {
    const g = await load();
    window.MinigameFramework.currentMinigame = { _sceneType: 'lockpicking', gameState: { isActive: true } };
    await g.set('tide_caller_due', true);
    await g.run(20);
    assert.equal(times(g, RING), 0, 'held while busy');
    assert.equal(g.globals.tide_caller_warned, false, 'not live while busy');
    g.hangUp();
    await g.run(5);
    assert.equal(times(g, RING), 1);
});

// ---- the tap ----
test('before the ring the tap is the desk line; while ringing it is the caller; hung up unanswered, the caller again', async () => {
    const g = await load();
    await g.set('tide_caller_due', true);
    assert.equal(await g.tap(), DESK, 'due but not yet rung');
    g.hangUp();
    await g.run(3);
    assert.equal(await g.tap(), 'caller');
    g.hangUp();
    assert.equal(await g.tap(), 'caller', 'mid-call hang-up: he is still on the line');
});

test('left ringing: it rings again once, 30 s on', async () => {
    const g = await ringing();
    await g.run(25);
    assert.equal(times(g, AGAIN), 0);
    await g.run(120);
    assert.equal(times(g, AGAIN), 1);
});

// ---- outcomes ----
const OUTCOMES = [
    ['refused', ['Sorry, not over the phone'], 'You stopped the list going out.', 'handled'],
    ['checked', ["I'll ring back", 'No thanks'], "You kept to the lodge's own number. The list stays here.", 'handled'],
    ['gave', ['All right, here'], 'You gave a stranger the members list. It has gone out.', 'ignored'],
    ['gave', ["I'll ring back", 'All right, I'], 'You gave a stranger the members list. It has gone out.', 'ignored'],
];
for (const [kind, picks, hint, outcome] of OUTCOMES) {
    test(`${kind} (${picks.join(' / ')}): one toast, the server closes it ${outcome}, the desk line is back`, async () => {
        const g = await ringing();
        assert.equal(await g.tap(), 'caller');
        await talk(g, ...picks);
        await g.run(90);
        assert.equal(g.globals[`tide_caller_${kind}`], true);
        assert.equal(g.globals.tide_caller_done, true);
        assert.equal(times(g, hint), 1);
        assert.equal(times(g, AGAIN), 0, 'no more ringing');
        assert.equal(g.globals.tide_caller_list_out, kind === 'gave');
        assert.deepEqual(g.log.tasks, kind === 'gave' ? [] : ['tide_caller_fixed']);
        assert.equal(await g.tap(), DESK);
        const [, after] = server([[0, [], { tide_caller_due: true }], [1000, g.log.tasks, g.globals]]);
        assert.equal(after.outcome, outcome);
        assert.equal(after.writes.tide_caller_cost, kind === 'gave' ? true : undefined);
        // the cost arriving after a list read out adds no second story
        if (kind === 'gave') {
            const n = g.log.hints.length;
            await g.set('tide_caller_cost', true);
            await g.run(2);
            assert.equal(g.log.hints.length, n, 'no second toast');
            assert.equal(g.log.barks.length, 0, 'Gwen stays quiet');
        }
    });
}

test('never answered: the server writes the cost at its deadline; Gwen reads the list out, once; the desk line is back', async () => {
    const g = await ringing();
    const out = server([
        [0, [], { tide_caller_due: true }], [2000, [], { tide_caller_warned: true }], [120000, [], {}], [200000, [], {}]]);
    assert.equal(out[2].writes.tide_caller_cost, undefined, 'not before the deadline');
    assert.equal(out[3].writes.tide_caller_cost, true);
    await g.run(60);
    await g.set('tide_caller_cost', true);
    await g.run(5);
    assert.equal(g.globals.tide_caller_list_out, true);
    assert.equal(times(g, 'Gwen picked up the desk phone and read the members list out to the caller. It has gone out.'), 1);
    assert.equal(g.log.barks.length, 1, 'Gwen barks once');
    assert.equal(await g.tap(), DESK);
});

for (const flag of ['ded_l_steward_down', 'tide_deep_up']) {
    test(`never answered with Gwen unable to (${flag}): no Gwen bark or Gwen toast, one plain toast; the list is out`, async () => {
        const g = await ringing();
        await g.set(flag, true);
        await g.run(60);
        await g.set('tide_caller_cost', true);
        await g.run(5);
        assert.equal(g.globals.tide_caller_list_out, true);
        assert.equal(times(g, 'Gwen picked up the desk phone and read the members list out to the caller. It has gone out.'), 0);
        assert.equal(times(g, 'Nobody answered the desk phone. The caller got the members list another way. It has gone out.'), 1);
        assert.equal(g.log.barks.length, 0, 'Gwen stays quiet');
    });
}

// ---- finale ----
for (const flag of ['pq_finale', 'pq_all_revealed', 'doom_threshold_rite', 'pq_seal', 'pq_last_bell',
    'pq_wrong_ko_finale', 'lodge_gone_below', 'deduction_closed']) {
    test(`${flag} before the call: no ring, the desk line`, async () => {
        const g = await load();
        await g.set(flag, true);
        await g.set('tide_caller_due', true);
        await g.run(90);
        assert.equal(times(g, RING) + times(g, AGAIN), 0);
        assert.equal(await g.tap(), DESK);
    });
    test(`${flag} while ringing: no second ring, the desk line, no cost`, async () => {
        const g = await ringing();
        await g.set(flag, true);
        await g.run(90);
        assert.equal(times(g, AGAIN), 0);
        assert.equal(await g.tap(), DESK);
    });
}

test('finale while ringing or mid-call: the server drops it with no cost, unless the list is then read out', async () => {
    const warned = [[0, [], { tide_caller_due: true }], [2000, [], { tide_caller_warned: true }]];
    const quiet = server([...warned, [3000, [], { pq_finale: true }], [900000, [], {}]]);
    assert.equal(quiet[2].outcome, 'dropped');
    assert.ok(quiet.every((s) => !s.writes.tide_caller_cost));
    const g = await ringing();
    await g.tap();
    await g.set('pq_finale', true);
    await talk(g, 'All right, here');
    assert.equal(g.globals.tide_caller_gave, true, 'the open call plays out');
    assert.equal(await g.tap(), DESK);
    const late = server([...warned, [3000, [], g.globals]]);
    assert.equal(late[2].writes.tide_caller_cost, true);
});

// ---- reload ----
async function reloadAfter(g) {
    const next = await load(g.saved());
    await next.run(90);
    return next;
}

test('reload before due: still silent, then rings once when due', async () => {
    const a = await load();
    await a.run(5);
    const b = await reloadAfter(a);
    assert.equal(times(b, RING), 0);
    await b.set('tide_caller_due', true);
    await b.run(3);
    assert.equal(times(b, RING), 1);
});

test('reload while ringing: no second first ring, one ring-again, still his call', async () => {
    const b = await reloadAfter(await ringing());
    assert.equal(times(b, RING), 0);
    assert.equal(times(b, AGAIN), 1);
    assert.equal(await b.tap(), 'caller');
    b.hangUp();
    const c = await reloadAfter(b);
    assert.equal(times(c, RING) + times(c, AGAIN), 0, 'the ring-again is spent');
});

test('reload mid-call: the phone still answers him', async () => {
    const a = await ringing();
    await a.tap();
    const b = await reloadAfter(a);
    assert.equal(b.log.calls.length, 0, 'nothing opens by itself');
    assert.equal(await b.tap(), 'caller');
});

for (const [kind, picks] of [['refused', ['Sorry, not over the phone']], ['checked', ["I'll ring back", 'No thanks']],
    ['gave', ['All right, here']], ['cost', null]]) {
    test(`reload after ${kind}: no ring, toast or bark again; the desk line`, async () => {
        const a = await ringing();
        if (picks) { await a.tap(); await talk(a, ...picks); }
        else await a.set('tide_caller_cost', true);
        await a.run(5);
        const b = await reloadAfter(a);
        assert.deepEqual(b.log.hints, []);
        assert.deepEqual(b.log.barks, []);
        assert.equal(await b.tap(), DESK);
    });
}

test('credits: win and lost carry the caller lines once each, and never "kept it" beside a list that went out', () => {
    const lists = [];
    const visit = (x) => {
        if (Array.isArray(x)) {
            const mine = x.filter((c) => /tide_caller_|tide_sleeper_home/.test(c?.condition || ''));
            if (mine.length) lists.push(mine);
        }
        if (x && typeof x === 'object') Object.values(x).forEach(visit);
    };
    visit(sc.music);
    assert.equal(lists.length, 2);
    for (const mine of lists) {
        const on = (globals) => mine.filter((c) => holds(c.condition, { data: {}, globals })).map((c) => c.text.slice(0, 8));
        assert.deepEqual(on({}), []);
        assert.deepEqual(on({ tide_caller_list_out: true }), ['What wou']);
        assert.deepEqual(on({ tide_caller_refused: true }), ['A caller']);
        assert.deepEqual(on({ tide_caller_checked: true }), ['A caller']);
        assert.deepEqual(on({ tide_caller_refused: true, tide_caller_list_out: true }), ['What wou']);
        assert.deepEqual(on({ tide_sleeper_home: true }), ['A sleepw']);
    }
});
