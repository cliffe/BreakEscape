// Cult penalty plan E-A1, the browser side (CULT_PENALTY_PLAN.md section 7). Every key is opt-in:
//   - the objectives manager mirrors the server's skippedTasks (skipsOnComplete), locked tasks stay hidden;
//   - a task with endingCheck: false never counts as an open optional objective;
//   - set_global syncSoon calls stateSync.requestSoon only when set (and adds no state);
//   - a music event with caseClosedLine: false drops the "Case closed" line, outcome "active" reads ACTIVE;
//   - conclusionScreen.deferToMusic: the aim's screen is skipped only for a live conclude while a music ending can
//     fire; a refused conclude, "Keep going" and a reload still show a screen, a reload filled from the matching entry;
//   - no m01-m10 scenario uses a key of this plan.
// Run with: bin/test-js test/js/cult-penalty-engine-keys.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, writeFileSync, mkdtempSync, statSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { shimAim } from './helpers/aim-shim.mjs';

// The engine's emoji progress lines (console.log/info) are muted: under `node --test`
// they can corrupt the runner's IPC framing ("Unable to deserialize cloned data"), a
// false failure. Warnings and errors still print. Set TEST_VERBOSE=1 by hand to see
// everything (bin/test-js -v does not set it).
if (!process.env.TEST_VERBOSE) console.log = console.info = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const read = (p) => readFileSync(join(js, p), 'utf8');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

globalThis.window = { gameState: { globalVariables: {} } };
globalThis.document = { querySelector: () => null };
window.gameAlert = () => {};

const { ObjectivesManager } = await import(dataUrl(shimAim(read('systems/objectives-manager.js'))));
const panelSrc = shimAim(read('ui/objectives-panel.js'))
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'./modal-stack.js'").join(`'${dataUrl('export const openModalCount = () => 0;')}'`)
    .split("'./hud-lanes.js'").join(`'${dataUrl(read('ui/hud-lanes.js'))}'`);
const { ObjectivesPanel } = await import(dataUrl(panelSrc));
const endingCheck = await import(dataUrl(shimAim(read('systems/ending-check.js'))
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)));

const task = (taskId, extra = {}) => ({ taskId, title: taskId, type: 'manual', status: 'active', ...extra });
const dispatcher = () => { const emitted = []; return { on() {}, emit(name) { emitted.push(name); }, emitted }; };

function lodgeLike() {
    return [
        { aimId: 'rite', title: 'Stop the rite', status: 'active', order: 0, missionConclusion: true,
          conclusionScreen: { type: 'bond_visualiser', deferToMusic: true, bondVisualiserOpts: { headerText: 'CASE CLOSED', statusText: 'CLOSED' } },
          tasks: [task('find_gate'), task('close_gate'),
                  task('rite_lost', { status: 'locked', optional: true, skippedLabel: 'lost', skipsOnComplete: ['find_gate', 'close_gate'], endingCheck: false })] },
    ];
}

function manager() {
    window.gameState = { globalVariables: {} };
    window.breakEscapeConfig = {};
    const m = new ObjectivesManager(dispatcher());
    m._retryDelaysMs = []; // no backoff or scene timer outlives a test (objective retry)
    m.initialize(lodgeLike());
    return m;
}

function render(m) {
    const panel = Object.create(ObjectivesPanel.prototype);
    Object.assign(panel, { content: { innerHTML: '', querySelector: () => null }, aimCollapsed: {}, aimStatus: {}, manager: m });
    panel.escapeHtml = (s) => String(s);
    panel.render(m.getActiveAims());
    return panel.content.innerHTML;
}

// ---- skippedTasks and the panel ------------------------------------------------------------------------------------

test('skipsOnComplete: the server answer skips the named tasks here with no POST, and the aim completes with the gaps', async () => {
    const m = manager();
    assert.doesNotMatch(render(m), /data-task-id="rite_lost"/, 'the locked task is hidden');
    m.serverCompleteTask = async () => ({ success: true, skippedTasks: ['find_gate', 'close_gate'], missionConcluded: false });
    let posts = 0;
    m.skipTask = async () => { posts += 1; };
    await m.completeTask('rite_lost');
    assert.equal(posts, 0, 'mirrored, never posted again');
    assert.equal(m.getTask('find_gate').status, 'skipped');
    assert.equal(m.getTask('close_gate').status, 'skipped');
    assert.equal(m.getTask('rite_lost').status, 'completed');
    assert.equal(m.getAim('rite').status, 'completed', 'completes with gaps');
    const html = render(m);
    assert.match(html, /task-skipped" data-task-id="find_gate"/);
    assert.match(html, /task-skipped-label">skipped</);
});

test('skippedTasks leaves a settled task and an unknown id alone; a locked task stays hidden until it is shown', () => {
    const m = manager();
    m.taskIndex.find_gate.status = 'completed';
    m.applyServerSkippedTasks(['find_gate', 'nope', 'close_gate']);
    assert.equal(m.getTask('find_gate').status, 'completed');
    assert.equal(m.getTask('close_gate').status, 'skipped');
    assert.doesNotMatch(render(m), /data-task-id="rite_lost"/, 'a locked task is never listed');
    m.applyServerSkippedTasks(undefined);
    m.applyServerSkippedTasks('not a list');
});

test('an empty, absent or all-settled skippedTasks list does not notify the listeners (no panel re-render)', () => {
    const m = manager();
    let calls = 0;
    m.notifyListeners = () => { calls += 1; };
    m.applyServerSkippedTasks([]);
    m.applyServerSkippedTasks(undefined);
    m.taskIndex.find_gate.status = 'completed';
    m.applyServerSkippedTasks(['find_gate', 'nope']);
    assert.equal(calls, 0);
    m.applyServerSkippedTasks(['close_gate']);
    assert.equal(calls, 1, 'a real skip notifies once');
});

test('a refused completion mirrors nothing', async () => {
    const m = manager();
    m.serverCompleteTask = async () => ({ success: false, error: 'Not available yet' });
    await m.completeTask('rite_lost');
    assert.equal(m.getTask('find_gate').status, 'active');
    assert.equal(m.getTask('rite_lost').status, 'active', 'reverted on refusal');
});

// ---- endingCheck: false ----------------------------------------------------------------------------------------------

test('endingCheck: false keeps an open optional task out of the ending warning; without it the task counts', () => {
    const m = manager();
    m.taskIndex.rite_lost.status = 'active';
    assert.deepEqual(endingCheck.openOptionalObjectives(m), []);
    delete m.taskIndex.rite_lost.endingCheck;
    assert.deepEqual(endingCheck.openOptionalObjectives(m).map((o) => o.taskId), ['rite_lost']);
});

// ---- syncSoon -------------------------------------------------------------------------------------------------------

test('set_global syncSoon: requestSoon only when set; an existing set_global is unchanged and no state is added', () => {
    const src = read('systems/apply-actions.js');
    const at = src.indexOf("case 'set_global':");
    const block = src.slice(at, src.indexOf('break;', at));
    assert.match(block, /if \(action\.syncSoon === true\)/);
    assert.match(block, /stateSync\?\.requestSoon\?\.\(\)/);
    assert.match(block, /writeGlobal\(action\.key, action\.value, \{ emitAlways: true, openChat: false, reconcile \}\)/, 'the write is as before, with the reconcile mark passed on');
    // the only line the key adds is inside that one guard
    const guarded = block.slice(block.indexOf('if (action.syncSoon === true)'));
    assert.equal((block.match(/requestSoon/g) || []).length, 1);
    assert.ok(guarded.includes('requestSoon'));
});

// ---- caseClosedLine and outcome: "active" -----------------------------------------------------------------------------

const cm = await import(dataUrl(read('music/conclude-mission.js')));
const ct = await import(dataUrl(read('music/credits-theme.js')));
const ded = { social: { deduction: {} } };

test('caseClosedLine: false drops the Case closed line for that entry only', () => {
    const credits = [{ text: 'THE RITE WAS FINISHED' }];
    assert.equal(cm.withCaseClosedLine(credits, ded, { caseClosedLine: false }), credits, 'dropped');
    assert.equal(cm.withCaseClosedLine(credits, ded, { caseClosedLine: true }).length, 2);
    assert.equal(cm.withCaseClosedLine(credits, ded, {}).length, 2, 'absent: as today');
    assert.equal(cm.withCaseClosedLine(credits, ded).length, 2, 'no entry: as today');
    assert.equal(cm.withCaseClosedLine(credits, ded, { caseClosedLine: false }).some((l) => l.text === cm.CASE_CLOSED_LINE), false);
});

test('outcome "active" on an entry reads ACTIVE in red, with no threatText; "contained" reads CONTAINED', () => {
    const lost = ct.creditsThreat({ outcome: 'active', headerText: 'THE RITE WAS FINISHED', statusText: 'LOST', credits: [], over: true });
    assert.deepEqual(lost, { text: 'ACTIVE', tone: 'bad' });
    const won = ct.creditsThreat({ outcome: 'contained', headerText: 'CASE CLOSED', statusText: 'CLOSED', credits: [], over: true });
    assert.deepEqual(won, { text: 'CONTAINED', tone: 'good' });
});

// ---- deferToMusic ---------------------------------------------------------------------------------------------------

function loadMusic() {
    const dir = mkdtempSync(join(tmpdir(), 'cp-defer-'));
    writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
    const put = (name, body) => writeFileSync(join(dir, name), body);
    put('music-controller.js', 'export default { playTrack() {}, switchPlaylist() {}, stopAfterCurrentTrack() {}, startDefault() {}, getState() { return {}; }, isLeader: false, context: null };');
    put('closing-sequence.js', read('music/closing-sequence.js'));
    put('ending-audio.js', 'export const playEndingMusic = () => ({ ready: Promise.resolve() }); export const whenEndingAudible = () => ({ ready: Promise.resolve() });');
    put('music-config.js', 'export const MUSIC_CONFIG = { playlists: {} };');
    put('conclude-mission.js', read('music/conclude-mission.js')
        .replace('export async function concludeWithRetry(', 'async function realConclude(')
        + '\nexport const concludeWithRetry = (id) => globalThis.__concludeCall(id);\n');
    put('scenario-music-events.js', read('music/scenario-music-events.js'));
    return import(pathToFileURL(join(dir, 'scenario-music-events.js')).href);
}
const music = await loadMusic();

const winEntry = { trigger: 'global_variable_changed:lodge_ending', condition: 'value === true && globalVars.lodge_lost !== true',
    playlist: 'victory', headerText: 'MISSION COMPLETE', statusText: 'CLOSED', outcome: 'contained', credits: [{ text: 'CASE CLOSED', style: 'title' }] };
const lostEntry = { trigger: 'global_variable_changed:lodge_lost', condition: 'value === true && globalVars.lodge_fed === true && globalVars.lodge_ending !== true',
    playlist: 'defeat', headerText: 'THE RITE WAS FINISHED', statusText: 'LOST', outcome: 'active', caseClosedLine: false, credits: [{ text: 'THE RITE WAS FINISHED', style: 'title' }] };
const scenario = { social: { deduction: {} }, music: { events: [winEntry, lostEntry] } };

function world({ globals, conclude = { concluded: true, missing: [], score: 90 }, asking = false }) {
    const opened = [];
    const handlers = new Map();
    globalThis.window = {
        eventDispatcher: { on: (n, f) => handlers.set(n, f), off() {}, emit() {} },
        gameState: { globalVariables: { ...globals } },
        breakEscapeConfig: { gameId: 7 },
        stateSync: { sync: async () => {} },
        BondVisualiser: { open: (o) => opened.push({ via: 'music', ...o }), setAutoOpenSuppressed() {} },
        phoneRinger: { suspend() {}, close() {} },
        addEventListener() {}, removeEventListener() {},
        gameAlert: () => {},
        gameScenario: scenario,
        musicEndingCanFire: music.endingCanFire,
        endingReplayOptions: music.endingReplayOptions,
        startEndingReplayMusic: music.startEndingReplayMusic,
    };
    globalThis.__concludeCall = async () => conclude;
    music._resetEndingMusicLock();
    music.initScenarioMusicEvents(scenario);
    const m = Object.create(ObjectivesManager.prototype);
    m.eventDispatcher = { emit() {} };
    m.aimIndex = {};
    window.objectivesManager = m;
    const aim = lodgeLike()[0];
    const open = window.BondVisualiser.open;
    window.BondVisualiser.open = (o) => opened.push({ via: o.credits ? 'music' : 'aim', ...o });
    return { m, aim, opened, handlers, fire: (name, data) => handlers.get(name)?.(data), globals: window.gameState.globalVariables, open, asking };
}
ObjectivesManager.DEFER_TO_MUSIC_GRACE_MS = 15;
const graceTick = () => new Promise((r) => setTimeout(r, 60));
const tick = async () => { for (let i = 0; i < 4; i += 1) await new Promise((r) => setImmediate(r)); };

test('deferToMusic: a live win shows the event\'s screen only, in either order', async () => {
    // the global first (the music event fires), then the task answer
    let w = world({ globals: {} });
    w.globals.lodge_ending = true;
    w.fire('global_variable_changed:lodge_ending', { name: 'lodge_ending', value: true });
    await tick();
    w.m.handleMissionConcluded(w.aim);
    await tick();
    assert.deepEqual(w.opened.map((o) => o.via), ['music'], 'one screen, the music event\'s');
    assert.equal(w.opened[0].headerText, 'MISSION COMPLETE');
    // the task answer first, with the global already set on this client
    w = world({ globals: { lodge_ending: true } });
    w.m.handleMissionConcluded(w.aim);
    assert.deepEqual(w.opened, [], 'deferred: the aim screen is skipped');
    w.fire('global_variable_changed:lodge_ending', { name: 'lodge_ending', value: true });
    await tick();
    assert.deepEqual(w.opened.map((o) => o.via), ['music']);
});

test('deferToMusic: a live LOST shows the event\'s screen only, with no Case closed line and ACTIVE', async () => {
    for (const taskFirst of [false, true]) {
        const w = world({ globals: { lodge_fed: true, lodge_lost: true } });
        if (taskFirst) w.m.handleMissionConcluded(w.aim);
        w.fire('global_variable_changed:lodge_lost', { name: 'lodge_lost', value: true });
        await tick();
        if (!taskFirst) w.m.handleMissionConcluded(w.aim);
        assert.deepEqual(w.opened.map((o) => o.via), ['music'], `taskFirst=${taskFirst}`);
        assert.equal(w.opened[0].headerText, 'THE RITE WAS FINISHED');
        assert.equal(w.opened[0].statusText, 'LOST');
        assert.equal(w.opened[0].outcome, 'active');
        assert.equal(w.opened[0].credits.some((l) => l.text === cm.CASE_CLOSED_LINE), false, 'no Case closed line');
    }
    // the win still gets the line
    const win = world({ globals: { lodge_ending: true } });
    win.fire('global_variable_changed:lodge_ending', { name: 'lodge_ending', value: true });
    await tick();
    assert.equal(win.opened[0].credits.some((l) => l.text === cm.CASE_CLOSED_LINE), true);
});

test('deferToMusic: with no entry that can fire (the globals say neither ending), the aim\'s screen opens after the grace', async () => {
    const w = world({ globals: {} });
    w.m.handleMissionConcluded(w.aim);
    assert.deepEqual(w.opened, [], 'waits the grace first');
    await graceTick();
    assert.deepEqual(w.opened.map((o) => o.via), ['aim']);
    assert.equal(w.opened[0].headerText, 'CASE CLOSED');
    // a LOST whose lodge_fed is false does not match either entry
    const forged = world({ globals: { lodge_lost: true } });
    forged.m.handleMissionConcluded(forged.aim);
    await graceTick();
    assert.deepEqual(forged.opened.map((o) => o.via), ['aim']);
});

test('deferToMusic race: the task answer first, the ending\'s global a moment later, shows ONE screen (the music\'s)', async () => {
    for (const [name, globals, key] of [['win', { lodge_ending: true }, 'lodge_ending'], ['lost', { lodge_fed: true, lodge_lost: true }, 'lodge_lost']]) {
        const w = world({ globals: {} });
        w.m.handleMissionConcluded(w.aim);                        // the answer arrives, no global set yet
        assert.deepEqual(w.opened, [], `${name}: nothing yet`);
        Object.assign(w.globals, globals);                        // the global reaches the browser inside the grace
        w.fire(`global_variable_changed:${key}`, { name: key, value: true });
        await tick();
        await graceTick();                                        // the grace passes: the aim's screen must stay shut
        assert.deepEqual(w.opened.map((o) => o.via), ['music'], `${name}: one screen`);
    }
});

test('deferToMusic race: the global set but its event not yet run keeps the aim screen waiting for it', async () => {
    const w = world({ globals: {} });
    w.m.handleMissionConcluded(w.aim);
    w.globals.lodge_ending = true;                                // set, trigger event still to come
    await graceTick();
    assert.deepEqual(w.opened, [], 'the grace ends with the ending coming: still waiting');
    w.fire('global_variable_changed:lodge_ending', { name: 'lodge_ending', value: true });
    await tick();
    assert.deepEqual(w.opened.map((o) => o.via), ['music']);
});

test('deferToMusic race: a refused conclude after the takeover still opens the deferred aim screen', async () => {
    const w = world({ globals: {}, conclude: { concluded: false, missing: ['task:x'] } });
    w.m.handleMissionConcluded(w.aim);
    w.globals.lodge_ending = true;
    w.fire('global_variable_changed:lodge_ending', { name: 'lodge_ending', value: true });
    await tick();
    await graceTick();
    assert.deepEqual(w.opened.map((o) => o.via), ['aim']);
});

test('deferToMusic: a screen without the key is never deferred, even while an ending can fire', () => {
    const w = world({ globals: { lodge_ending: true } });
    const aim = { ...w.aim, conclusionScreen: { type: 'bond_visualiser', bondVisualiserOpts: { headerText: 'X' } } };
    w.m.handleMissionConcluded(aim);
    assert.deepEqual(w.opened.map((o) => o.via), ['aim']);
});

test('deferToMusic: a reload shows the aim\'s screen, filled from the matching entry (the win, then LOST)', () => {
    const won = world({ globals: { lodge_ending: true } });
    won.m.handleMissionConcluded(won.aim, { replay: true });
    assert.equal(won.opened[0].via, 'music', 'the replay carries the entry\'s credits');
    assert.equal(won.opened[0].headerText, 'MISSION COMPLETE');
    assert.equal(won.opened[0].statusText, 'CLOSED');
    assert.equal(won.opened[0].outcome, 'contained');
    const lost = world({ globals: { lodge_fed: true, lodge_lost: true } });
    lost.m.handleMissionConcluded(lost.aim, { replay: true });
    assert.equal(lost.opened[0].headerText, 'THE RITE WAS FINISHED');
    assert.equal(lost.opened[0].statusText, 'LOST');
    assert.equal(lost.opened[0].outcome, 'active');
    assert.equal(lost.opened[0].credits.some((l) => l.text === cm.CASE_CLOSED_LINE), false);
    assert.equal(lost.opened.length, 1);
});

test('deferToMusic: a reload keeps the aim\'s own header where the matching entry sets none', () => {
    const bare = { trigger: 'global_variable_changed:lodge_ending', condition: 'value === true', credits: [{ text: 'END' }] };
    const w = world({ globals: { lodge_ending: true } });
    window.gameScenario = { social: { deduction: {} }, music: { events: [bare] } };
    w.m.handleMissionConcluded(w.aim, { replay: true });
    assert.equal(w.opened[0].headerText, 'CASE CLOSED', 'not erased by an undefined');
    assert.equal(w.opened[0].statusText, 'CLOSED');
});

test('deferToMusic: a refused conclude still shows a screen (MISSION ENDED), and "not finished" shows the aim\'s own', async () => {
    const refused = world({ globals: { lodge_ending: true }, conclude: { refused: true, concluded: false, missing: [] } });
    refused.m.handleMissionConcluded(refused.aim);
    refused.fire('global_variable_changed:lodge_ending', { name: 'lodge_ending', value: true });
    await tick();
    assert.equal(refused.opened.length, 1);
    assert.match(refused.opened[0].headerText, /MISSION ENDED/i);

    const unfinished = world({ globals: { lodge_ending: true }, conclude: { concluded: false, missing: ['task:x'] } });
    unfinished.m.handleMissionConcluded(unfinished.aim);
    assert.deepEqual(unfinished.opened, []);
    unfinished.fire('global_variable_changed:lodge_ending', { name: 'lodge_ending', value: true });
    await tick();
    assert.deepEqual(unfinished.opened.map((o) => o.via), ['aim'], 'the deferred aim screen opens instead');
    assert.equal(unfinished.opened[0].headerText, 'CASE CLOSED');
});

test('deferToMusic: "Keep going" holds the ending and the aim\'s own screen shows', async () => {
    const w = world({ globals: { lodge_ending: true } });
    let held = null;
    window.endingCheck = { needsAnswer: () => true, confirm: async () => false, hold: (fn) => { held = fn; } };
    w.m.handleMissionConcluded(w.aim);
    assert.deepEqual(w.opened, [], 'deferred while the question is up');
    w.fire('global_variable_changed:lodge_ending', { name: 'lodge_ending', value: true });
    await tick();
    assert.ok(held, 'the ending is held');
    assert.deepEqual(w.opened.map((o) => o.via), ['aim'], 'a screen still shows');
    assert.equal(music.endingCanFire(scenario), false, 'a held ending cannot fire');
});

test('endingEntryCanFire: global triggers only; set, and its condition holds', () => {
    const t = (cond, data) => new Function('globalVars', ...Object.keys(data), `return (${cond});`)({ lodge_fed: true }, ...Object.values(data));
    assert.equal(music.endingEntryCanFire([lostEntry], { lodge_lost: true }, t), true);
    assert.equal(music.endingEntryCanFire([lostEntry], { lodge_lost: false }, t), false, 'not set');
    assert.equal(music.endingEntryCanFire([{ ...lostEntry, trigger: 'end_now' }], { lodge_lost: true }, t), false, 'a non-global trigger never counts');
    assert.equal(music.endingEntryCanFire([{ trigger: 'global_variable_changed:x', playlist: 'p' }], { x: true }, t), false, 'no credits, no ending');
});

// ---- no m01-m10 scenario uses a key of the plan -----------------------------------------------------------------------

// syncSoon is not on this list: it is a general set_global option (an early save of one global), and
// m02 uses it on purpose, once, for field_kit_connected. The test after this one pins that single use.
test('no m01-m10 scenario uses an E-A1 key (syncSoon aside, a general set_global option m02 uses)', () => {
    const keys = ['requireServerGlobal', 'skipsOnComplete', 'refuseWhenServerGlobal', 'conclusionCredit', 'deferToMusic', 'caseClosedLine'];
    const dirs = readdirSync(join(root, 'scenarios'))
        .filter((d) => /^m(0[1-9]|10)_/.test(d) && statSync(join(root, 'scenarios', d)).isDirectory());
    assert.ok(dirs.length >= 8, 'the mission scenarios were found');
    for (const d of dirs) {
        for (const f of readdirSync(join(root, 'scenarios', d))) {
            if (!/\.(json|erb|ink)$/.test(f) || f.endsWith('.compiled.json')) continue;
            const text = readFileSync(join(root, 'scenarios', d, f), 'utf8');
            for (const k of keys) assert.ok(!text.includes(`"${k}"`), `${d}/${f} uses ${k}`);
        }
    }
});

test('syncSoon in m01-m10: only m02, once, on the field kit set_global', () => {
    const dirs = readdirSync(join(root, 'scenarios'))
        .filter((d) => /^m(0[1-9]|10)_/.test(d) && statSync(join(root, 'scenarios', d)).isDirectory());
    const uses = [];
    for (const d of dirs) {
        for (const f of readdirSync(join(root, 'scenarios', d))) {
            if (!/\.(json|erb|ink)$/.test(f) || f.endsWith('.compiled.json')) continue;
            const lines = readFileSync(join(root, 'scenarios', d, f), 'utf8').split('\n');
            for (const line of lines) if (line.includes('"syncSoon"')) uses.push({ d, f, line });
        }
    }
    assert.equal(uses.length, 1, `one use expected, found ${uses.map((u) => `${u.d}/${u.f}`).join(', ')}`);
    assert.equal(uses[0].d, 'm02_ransomed_trust');
    assert.equal(uses[0].f, 'scenario.json.erb');
    assert.match(uses[0].line, /"type":\s*"set_global"/);
    assert.match(uses[0].line, /"key":\s*"field_kit_connected"/);
});
