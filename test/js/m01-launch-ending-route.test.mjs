// m01's launch ending on the player's own route (PX leg 10b-6, game 28391): EXECUTE at the
// device before the ENTROPY archive is read, then the archive, the report, the ending
// warning, and the closing debrief closing. The credits must be the launch entry's: the
// end playlist's "Steel Shadows" track, SHATTER EXECUTED, the scenario's own
// ticker, and ending_track_heard recording that track. Also the held route ("Keep going",
// then a reload, then the ending): the rebuilt ending must be the launch entry, not the
// first entry on the same trigger (the abort one, victory music and SHATTER ABORTED).
// Both endings head MISSION COMPLETE (owner, 21 Dec): the launch is an in-world failure,
// carried by the EXECUTED row's outcome (THREAT ACTIVE), not a game-level fail. Only the
// abort ending also says MISSION PASSED (owner, 23 Dec).
// Real modules: the rendered m01 scenario, scenario-music-events.js, closing-sequence.js,
// credits-theme.js. Stubbed: the music controller, ending audio, the conclude request.
// Run with: node test/js/m01-launch-ending-route.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { renderScenario, root, makeSim, npcsOf } from './helpers/mapping-sim.mjs';

const jsRoot = join(root, 'public/break_escape/js');
const quiet = { log: console.log, warn: console.warn };
console.log = () => {};
console.warn = () => {};

const { scenario, error } = renderScenario('m01_first_contact');
assert.ok(scenario, `m01 renders: ${error}`);
const TRIGGER = 'conversation_closed:closing_debrief_person';
const LAUNCH_TRACK = 'Steel Shadows in E Minor (Remastered)';
const HEADER = 'MISSION COMPLETE // AUDIO INTEL';

const T = await import(pathToFileURL(join(jsRoot, 'music/credits-theme.js')).href);

let loadCount = 0;
/** A fresh copy of scenario-music-events.js (a page load), with the music and server stubbed. */
async function loadEvents() {
    const dir = mkdtempSync(join(tmpdir(), `m01-launch-route-${loadCount++}-`));
    writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
    const stub = (name, body) => writeFileSync(join(dir, name), body);
    stub('music-controller.js', `const s = { playlist: null, trackTitle: null, playing: false };
export default {
  isLeader: true, context: null,
  playTrack(title, playlist) { globalThis.__music.push(['track', title, playlist]); Object.assign(s, { playlist, trackTitle: title, playing: true }); },
  switchPlaylist(playlist) { globalThis.__music.push(['playlist', playlist]); Object.assign(s, { playlist, trackTitle: 'shuffled', playing: true }); },
  stopAfterCurrentTrack() {}, startDefault() {},
  getState() { return { ...s }; },
};`);
    stub('ending-audio.js', 'export const playEndingMusic = () => ({ ready: Promise.resolve() }); export const whenEndingAudible = () => ({ ready: Promise.resolve() });');
    stub('music-config.js', 'export const MUSIC_CONFIG = { playlists: {} };');
    stub('conclude-mission.js', `export const concludeWithRetry = () => Promise.resolve({ concluded: true, missing: [], offline: false, score: 77 });
export const offlineEndingOptions = (o) => o; export const refusedEndingOptions = (o) => o; export const queueConcludeRetry = () => {};
export const withScoreLine = (c) => c; export const withCaseClosedLine = (c) => c; export const scoreStatusNote = () => undefined;`);
    writeFileSync(join(dir, 'closing-sequence.js'), readFileSync(join(jsRoot, 'music/closing-sequence.js'), 'utf8'));
    writeFileSync(join(dir, 'scenario-music-events.js'), readFileSync(join(jsRoot, 'music/scenario-music-events.js'), 'utf8'));
    return import(pathToFileURL(join(dir, 'scenario-music-events.js')).href);
}

/** The page's window: the game's globals, an event dispatcher, a visualiser, an ending check. */
function page(globals, { endNow }) {
    const handlers = new Map();
    const opened = [];
    const rebuilders = {};
    const held = [];
    globalThis.__music = [];
    globalThis.window = {
        eventDispatcher: {
            on: (n, f) => { if (!handlers.has(n)) handlers.set(n, []); handlers.get(n).push(f); },
            off: (n, f) => handlers.set(n, (handlers.get(n) || []).filter((g) => g !== f)),
            emit: (n, d) => (handlers.get(n) || []).slice().forEach((f) => f(d)),
        },
        gameState: { globalVariables: globals },
        gameScenario: scenario,
        breakEscapeConfig: { gameId: 1 },
        stateSync: { sync: async () => {} },
        BondVisualiser: { open: (o) => opened.push(o), setAutoOpenSuppressed() {} },
        phoneRinger: { suspend() {}, close() {} },
        endingCheck: {
            needsAnswer: () => true,     // two optional objectives still open, as on PX's run
            confirm: () => Promise.resolve(endNow),
            hold: (proceed, opts) => held.push({ proceed, opts }),
            commit() {}, uncommit() {},
            registerRebuilder: (reason, fn) => { rebuilders[reason] = fn; },
        },
        addEventListener() {}, removeEventListener() {},
    };
    return { opened, rebuilders, held, emit: (n, d) => window.eventDispatcher.emit(n, d) };
}

const settle = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => setImmediate(r)); };

/** PX's order: EXECUTE first (the device's onLaunch setGlobal), the archive after, then the report. */
function playLaunchBeforeArchive(p, globals) {
    for (const [k, v] of Object.entries({ player_launched_attack: true, ready_for_debrief: true })) {
        globals[k] = v;
        p.emit(`global_variable_changed:${k}`, { name: k, value: v });
    }
    p.emit('attack_launched', { source: 'launch_device' });
    globals.entropy_reveal_read = true;
    p.emit('global_variable_changed:entropy_reveal_read', { name: 'entropy_reveal_read', value: true });
}

/** The rows the visualiser would show: those whose condition holds. */
const shown = (credits, globalVars) => credits
    .filter((c) => !c.condition || new Function('globalVars', `return (${c.condition});`)(globalVars))
    .map((c) => c.text);

function assertLaunchCredits(p, globals, how) {
    assert.deepEqual(globalThis.__music, [['track', LAUNCH_TRACK, 'end']], `${how}: only the launch track plays, from the end playlist`);
    assert.equal(p.opened.length, 1, `${how}: one credits open`);
    const o = p.opened[0];
    assert.equal(o.headerText, HEADER, `${how}: the header reads MISSION COMPLETE`);
    assert.equal(o.statusText, 'SHATTER EXECUTED');
    const texts = o.credits.map((c) => c.text);
    assert.ok(texts.includes('OPERATION SHATTER: EXECUTED') && !texts.includes('OPERATION SHATTER: ABORTED'), `${how}: the launch row`);
    const onScreen = shown(o.credits, globals);
    assert.ok(onScreen.includes('MISSION COMPLETE') && onScreen.includes('NEXT: Mission 2, Ransomed Trust'), `${how}: complete and next rows`);
    assert.ok(!onScreen.includes('MISSION PASSED'), `${how}: no pass row once the attack went out`);
    assert.ok(!texts.some((t) => /FAIL/i.test(t)) && !/FAIL/i.test(o.headerText + o.statusText), `${how}: no fail text`);
    assert.equal(o.credits.find((c) => c.text === 'OPERATION SHATTER: EXECUTED').outcome, 'active');
    assert.equal(T.creditsThreat({ over: true, headerText: o.headerText, statusText: o.statusText, credits: o.credits }).text, 'ACTIVE', `${how}: THREAT reads ACTIVE`);
    assert.equal(globals.ending_track_heard, LAUNCH_TRACK, `${how}: the reload replays the same track`);
    // The visualiser takes these on open: the header over the default, and the scenario's ticker.
    assert.equal(T.creditsHeader(T.nextCreditsHeader(null, o), undefined), HEADER);
    const { ticker } = T.scenarioCreditsOverlay(scenario, 'First Contact');
    assert.ok(ticker && ticker.includes('INCIDENT REVIEW: OPEN'), `${how}: the scenario ticker replaces the default`);
    assert.ok(!/ENTROPY CONTAINED|DEBRIEF COMPLETE|WELL PLAYED|MISSION COMPLETE/.test(ticker));
}

test('the rendered m01 launch entry carries its own music, header and the shared ticker', () => {
    const entries = scenario.music.events.filter((e) => e.trigger === TRIGGER);
    assert.equal(entries.length, 2, 'one entry per ending');
    const launch = entries.find((e) => e.condition === 'globalVars.player_launched_attack');
    assert.ok(launch, 'a launch entry');
    assert.equal(launch.playlist, 'end');
    assert.equal(launch.track, LAUNCH_TRACK);
    assert.equal(launch.headerText, HEADER);
    assert.ok(Array.isArray(scenario.creditsOverlay?.ticker) && scenario.creditsOverlay.ticker.length > 0);
});

test('PX route: launch before the archive, then report, "End the mission now", debrief closes: launch credits', async () => {
    const M = await loadEvents();
    const globals = { ...scenario.globalVariables };
    const p = page(globals, { endNow: true });
    M.initScenarioMusicEvents(scenario);
    playLaunchBeforeArchive(p, globals);
    p.emit(TRIGGER, { npcId: 'closing_debrief_person' });
    await settle();
    assertLaunchCredits(p, globals, 'end now');
});

test('held route: "Keep going", reload, then the ending runs from the rebuilt hold: launch credits', async () => {
    let M = await loadEvents();
    const globals = { ...scenario.globalVariables };
    let p = page(globals, { endNow: false });
    M.initScenarioMusicEvents(scenario);
    playLaunchBeforeArchive(p, globals);
    p.emit(TRIGGER, { npcId: 'closing_debrief_person' });
    await settle();
    assert.equal(p.held.length, 1, 'the ending is held');
    assert.deepEqual(globalThis.__music, [], 'nothing plays while held');
    const record = p.held[0].opts.persist;
    assert.equal(record.trigger, TRIGGER);

    // Reload: a fresh module, the saved globals, and ending-check asking the rebuilder for the hold.
    M = await loadEvents();
    p = page(globals, { endNow: true });
    M.initScenarioMusicEvents(scenario);
    const proceed = p.rebuilders.credits?.(record);
    assert.equal(typeof proceed, 'function', 'the held credits ending can be rebuilt');
    proceed();
    await settle();
    assertLaunchCredits(p, globals, 'rebuilt hold');
});

test('held route on the abort ending still rebuilds the abort credits', async () => {
    const M = await loadEvents();
    const globals = { ...scenario.globalVariables, player_aborted_attack: true, entropy_reveal_read: true };
    const p = page(globals, { endNow: true });
    M.initScenarioMusicEvents(scenario);
    p.rebuilders.credits({ reason: 'credits', trigger: TRIGGER })();
    await settle();
    assert.deepEqual(globalThis.__music, [['track', 'Ghost in the Wire', 'victory']]);
    assert.equal(p.opened[0].statusText, 'SHATTER ABORTED');
    assert.ok(shown(p.opened[0].credits, globals).includes('MISSION PASSED'), 'the abort ending keeps its pass row');
});

test.after(() => { console.log = quiet.log; console.warn = quiet.warn; });

// ---- the launch countdown: the scenario's rows on the send, zero and the timed-out route ----
const rowsFired = (sim) => sim.fired.filter((id) => /^(agent_0x99|derek_lawson)#/.test(id)).map((id) => {
    const [npc, i] = id.split('#');
    return npcsOf(scenario).find((n) => n.id === npc).eventMappings[Number(i)];
});
const said = (sim) => rowsFired(sim).map((m) => m.bark || m.sendTimedMessage?.message || m.actions?.[0]?.message).filter(Boolean);
const REPORTS = "I'm seeing reports. Hospital switchboards, emergency lines. ";
const countdown = scenario.timers.find((t) => t.id === 'm01_launch_countdown');

// The timer's setGlobal. A live game reads it back from jsonb, which orders keys by length,
// then bytes; the reverse order is run too, so no row may depend on which key lands first.
const jsonb = Object.keys(countdown.setGlobal).sort((a, b) => Buffer.byteLength(a) - Buffer.byteLength(b) || Buffer.compare(Buffer.from(a), Buffer.from(b)));
const ORDERS = { 'jsonb order': jsonb, 'reverse order': [...jsonb].reverse() };
async function zero(sim, order) {
    for (const k of ORDERS[order]) await sim.set(k, countdown.setGlobal[k]);
}
async function sending() {
    const sim = await makeSim(scenario);
    await sim.set('derek_fight_triggered', true);
    await sim.set('final_choice', 'fight');
    return sim;
}

test('KO before the bar fills: the send stops and no code goes in', async () => {
    const sim = await sending();
    assert.equal(sim.globals.m01_derek_sending, true);
    await sim.set('derek_confronted', true);
    assert.ok(said(sim).includes('He never finished typing it in.'));
    assert.equal(sim.globals.m01_derek_code_in, false);
    assert.equal(sim.globals.final_choice, 'fight');
});

test('the countdown is cancelled by either device outcome and holds in chats and the VM view', () => {
    assert.equal(countdown.delayMs, 300000);
    assert.equal(countdown.cancelOnGlobal, 'ready_for_debrief');
    assert.ok(countdown.waitUntilIdle && countdown.holdWhileForced && countdown.holdInVmContext);
});

// What the player ends up with after a route: the lines said (order-free, both keys land in
// one tick), the globals and the deactivate task.
const outcome = (sim) => ({ said: said(sim).sort(), globals: { ...sim.globals }, task: sim.status('deactivate_launch') });

async function zeroDerekUp(order) {
    const sim = await sending();
    await sim.set('m01_derek_code_in', true);
    await zero(sim, order);
    assert.ok(said(sim).includes(REPORTS + "Derek's still loose: deal with him."));
    assert.ok(said(sim).includes('There it goes.'));
    assert.equal(sim.globals.ready_for_debrief, false);
    await sim.set('derek_confronted', true);
    assert.ok(said(sim).some((m) => m.startsWith('Now get the authorisation code')));
    assert.equal(sim.globals.ready_for_debrief, false, 'the code is still out');
    await sim.set('launch_code_submitted', true);
    assert.equal(sim.globals.ready_for_debrief, true);
    return outcome(sim);
}

async function zeroDerekDown(order, code) {
    const sim = await sending();
    await sim.set('m01_derek_code_in', true);
    await sim.set('derek_confronted', true);
    if (code) await sim.set('launch_code_submitted', true);
    await zero(sim, order);
    const expected = REPORTS + (code ? 'Open this thread and report to me.' : 'Enter the authorisation code on the device anyway: the prosecution needs its logs. Then report to me.');
    assert.deepEqual(said(sim).filter((m) => m.startsWith(REPORTS)), [expected]);
    assert.equal(sim.globals.ready_for_debrief, code);
    if (!code) await sim.set('launch_code_submitted', true);
    assert.equal(sim.globals.ready_for_debrief, true);
    return outcome(sim);
}

for (const [name, route] of [
    ['zero with Derek up, then KO, then the code: ready_for_debrief only with all three', zeroDerekUp],
    ['zero with Derek down, code in', (order) => zeroDerekDown(order, true)],
    ['zero with Derek down, code out', (order) => zeroDerekDown(order, false)],
]) {
    test(`${name}; same in either key order`, async () => {
        const results = [];
        for (const order of Object.keys(ORDERS)) results.push(await route(order));
        assert.deepEqual(results[1], results[0]);
    });
}

test('after zero the device pickup text and every knock-out text stand down', () => {
    const rows = npcsOf(scenario).find((n) => n.id === 'agent_0x99').eventMappings;
    const ko = rows.filter((m) => m.eventPattern === 'npc_ko:derek_lawson' && m.sendTimedMessage);
    assert.equal(ko.length, 4);
    assert.ok(ko.every((m) => m.sendTimedMessage.skipIfGlobal === 'launch_timed_out'));
    const pickup = rows.find((m) => m.eventPattern === 'item_picked_up:launch-device');
    assert.match(pickup.condition, /!globalVars\.launch_timed_out/);
});
