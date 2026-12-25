// The objectives panel's End button asks "End the mission now?" (ending-check.js askEndHeldEnding).
// While that question is up, other ending triggers can still fire: the held aim again (a timer or a
// retry drain), a different concluding aim, a credits entry, or the watcher (the last optional task
// done). Review R1 (both majors): a trigger that waited on the panel's question was left waiting
// for ever on End now, its in-flight flag (task._endingChecking, _endingCheckPending) stuck, and the
// held ending's own re-run then stood down on that flag: no debrief, no button, nothing to reload.
// Now such a trigger stands down at once. Each case is run with End now and with Keep going: End
// now runs exactly one ending, Keep going leaves one hold, its saved record and the button.
// Real modules: ending-check.js, objectives-manager.js (completeTask), objectives-panel.js (the
// button), scenario-music-events.js (switchIfConditionMet via the event dispatcher).
// Stubbed: the server post, the music controller, ending audio, the conclude request.
// Run with: node test/js/ending-check-panel-question-callers.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

const dir = mkdtempSync(join(tmpdir(), 'ending-panel-callers-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['systems/ending-check.js', 'utils/display-dashes.js', 'utils/aim-closed-by-skip.js', 'utils/desktop-app.js', 'systems/objectives-manager.js',
    'ui/objectives-panel.js', 'ui/modal-stack.js', 'ui/hud-lanes.js', 'utils/room-display-name.js', 'utils/global-condition.js', 'utils/parse-literal.js', 'utils/portrait-variants.js',
    'systems/combat-input.js', 'minigames/helpers/chat-helpers.js', 'music/scenario-music-events.js', 'music/closing-sequence.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
const stub = (rel, body) => writeFileSync(join(dir, rel), body);
stub('music/music-controller.js', `export default { isLeader: true, context: null, playTrack() {}, switchPlaylist() {},
  stopAfterCurrentTrack() {}, startDefault() {}, getState() { return { playlist: null, trackTitle: null, playing: false }; } };`);
stub('music/ending-audio.js', 'export const playEndingMusic = () => ({ ready: Promise.resolve() }); export const whenEndingAudible = () => ({ ready: Promise.resolve() });');
stub('music/music-config.js', 'export const MUSIC_CONFIG = { playlists: {} };');
stub('music/conclude-mission.js', `export const concludeWithRetry = () => { globalThis.__concluded.push('credits'); return Promise.resolve({ concluded: true, missing: [], offline: false, score: 1 }); };
export const offlineEndingOptions = (o) => o; export const refusedEndingOptions = (o) => o; export const queueConcludeRetry = () => {};
export const withScoreLine = (c) => c; export const withCaseClosedLine = (c) => c; export const scoreStatusNote = () => undefined;`);

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
['log', 'info', 'warn', 'debug'].forEach((k) => { console[k] = () => {}; });
window.gameState = { globalVariables: {} };
window.NPCGameBridge = {};
const handlers = new Map();
window.eventDispatcher = {
    on: (n, f) => { if (!handlers.has(n)) handlers.set(n, []); handlers.get(n).push(f); },
    off: (n, f) => handlers.set(n, (handlers.get(n) || []).filter((g) => g !== f)),
    emit: (n, d) => (handlers.get(n) || []).slice().forEach((f) => f(d)),
};
window.BondVisualiser = { open() {}, setAutoOpenSuppressed() {} };
window.phoneRinger = { suspend() {}, close() {} };
globalThis.__concluded = [];

const imp = (rel) => import(pathToFileURL(join(dir, rel)));
const E = await imp('systems/ending-check.js');
const { ObjectivesManager } = await imp('systems/objectives-manager.js');
const { ObjectivesPanel } = await imp('ui/objectives-panel.js');
const M = await imp('music/scenario-music-events.js');
const facade = window.endingCheck;   // the real one, installed by ending-check.js

const task = (taskId, title, extra = {}) => ({ taskId, title, type: 'custom', status: 'active', ...extra });
const aim = (aimId, tasks, extra = {}) => ({ aimId, title: aimId, status: 'active', order: 0, tasks, ...extra });
const AIMS = [
    aim('main', [task('a', 'Do the work', { status: 'completed' }), task('opt1', 'Find the spare key', { optional: true }),
        task('opt2', 'Read the notice', { optional: true })]),
    aim('end', [task('final', 'File your debrief')], { missionConclusion: true }),
    aim('end2', [task('final2', 'Leave by the roof')], { missionConclusion: true })
];
const TRIGGER = 'global_variable_changed:night_over';
const SCENARIO = { music: { events: [{ trigger: TRIGGER, playlist: 'victory', credits: [{ text: 'Thanks for playing' }] }] } };

const overlay = () => document.getElementById(E.ENDING_CHECK_ID);
const click = (id) => document.getElementById(id).click();
const settle = async () => { for (let i = 0; i < 8; i++) await new Promise((r) => setTimeout(r, 0)); };
const record = () => window.gameState.globalVariables.__ending_held;
/** Whether a caller's run has finished (a run left waiting on the question would never finish). */
async function finished(run) {
    let done = false;
    run.then(() => { done = true; }, () => { done = true; });
    await settle();
    return done;
}

let m, panel, posted;
function setup() {
    E._resetEndingCheck();
    M._resetEndingMusicLock();
    handlers.clear();
    globalThis.__concluded = [];
    window.gameState = { globalVariables: {} };
    window.breakEscapeConfig = { gameId: 1 };
    window.player = { disableMovement: false };
    window.endingCheck = facade;
    m = new ObjectivesManager({ on() {}, emit() {} });
    m.initialize(JSON.parse(JSON.stringify(AIMS)));
    window.objectivesManager = m;
    posted = [];
    m.serverCompleteTaskWithRetry = async (id) => { posted.push(id); return { success: true, missionConcluded: true }; };
    m.handleMissionConcluded = () => {};
    m.showTaskCompleteNotification = () => {};
    window.gameScenario = SCENARIO;
    M.initScenarioMusicEvents(SCENARIO);
    panel = new ObjectivesPanel(m);
}
function teardown() { panel?.destroy?.(); panel?.container?.remove(); overlay()?.remove(); }

const button = () => { panel.render(m.getActiveAims()); return panel.container.querySelector('.objectives-end-button'); };
const fireCredits = () => window.eventDispatcher.emit(TRIGGER, { name: 'night_over', value: true });

/** Hold the 'final' aim the real way: completeTask asks, the player says Keep going. */
async function holdAim() {
    const run = m.completeTask('final');
    await settle();
    assert.ok(overlay(), 'the aim asks first');
    click('ending-check-keep');
    await run;
    assert.equal(E.hasHeldEnding(), true);
    assert.deepEqual(record(), { reason: 'aim', taskId: 'final' });
}
/** Hold the credits the real way: the entry fires, asks, the player says Keep going. */
async function holdCredits() {
    fireCredits();
    await settle();
    assert.ok(overlay(), 'the credits ask first');
    click('ending-check-keep');
    await settle();
    assert.equal(E.hasHeldEnding(), true);
    assert.deepEqual(record(), { reason: 'credits', trigger: TRIGGER });
}
/** Tap the panel's End button: the question is up, nothing has ended. */
function openPanelQuestion() {
    button().click();
    assert.ok(overlay(), 'the panel question is up');
    assert.equal(E.endingIsAsking(), true);
}

/** After Keep going: one hold, its saved record, the button, nothing in flight. */
function assertStillHeld(rec, how) {
    assert.equal(overlay(), null, `${how}: the question closed`);
    assert.equal(E.hasHeldEnding(), true, `${how}: still held`);
    assert.deepEqual(record(), rec, `${how}: the saved record is the held ending's own`);
    assert.ok(button(), `${how}: the button is still offered`);
    assert.ok(!m.taskIndex.final._endingChecking, `${how}: the aim's flag is clear`);
    assert.equal(window.musicEndingInFlight(), false, `${how}: no credits in flight`);
}

const ANSWERS = [['End now', 'ending-check-end'], ['Keep going', 'ending-check-keep']];

for (const [how, id] of ANSWERS) {
    test(`the held aim fires again under the panel question, then ${how}`, async () => {
        setup();
        try {
            await holdAim();
            openPanelQuestion();
            const again = m.completeTask('final');   // a timer or a drain re-fires the same aim
            await settle();
            assert.equal(document.querySelectorAll(`#${E.ENDING_CHECK_ID}`).length, 1, 'no second question');
            click(id);
            assert.equal(await finished(again), true, 'the re-fired aim\'s run finished');
            if (id === 'ending-check-end') {
                assert.deepEqual(posted, ['final'], 'the held aim completes, once');
                assert.equal(m.taskIndex.final.status, 'completed');
                assert.equal(E.hasHeldEnding(), false);
                assert.equal(record(), undefined);
                assert.equal(overlay(), null);
            } else {
                assert.deepEqual(posted, []);
                assertStillHeld({ reason: 'aim', taskId: 'final' }, how);
            }
            assert.equal(m.taskIndex.final._endingChecking, false, 'the in-flight flag is clear');
        } finally { teardown(); }
    });

    test(`a different concluding aim fires under the panel question, then ${how}`, async () => {
        setup();
        try {
            await holdAim();
            openPanelQuestion();
            const other = m.completeTask('final2');
            await settle();
            assert.equal(document.querySelectorAll(`#${E.ENDING_CHECK_ID}`).length, 1, 'no second question');
            assert.equal(m.taskIndex.final2._endingChecking, false, 'the other aim is not left waiting');
            assert.deepEqual(record(), { reason: 'aim', taskId: 'final' }, 'the held record is untouched');
            click(id);
            assert.equal(await finished(other), true, 'the other aim\'s run finished');
            if (id === 'ending-check-end') {
                assert.deepEqual(posted, ['final'], 'exactly one ending: the held one');
                assert.equal(E.hasHeldEnding(), false);
            } else {
                assert.deepEqual(posted, []);
                assertStillHeld({ reason: 'aim', taskId: 'final' }, how);
            }
        } finally { teardown(); }
    });

    test(`the held credits entry fires again under the panel question, then ${how}`, async () => {
        setup();
        try {
            await holdCredits();
            openPanelQuestion();
            fireCredits();
            await settle();
            assert.equal(document.querySelectorAll(`#${E.ENDING_CHECK_ID}`).length, 1, 'no second question');
            assert.equal(window.musicEndingInFlight(), false, 'the re-fired entry is not left in flight');
            click(id);
            await settle();
            if (id === 'ending-check-end') {
                assert.deepEqual(globalThis.__concluded, ['credits'], 'the credits play, once');
                assert.equal(E.hasHeldEnding(), false);
                assert.equal(record(), undefined);
            } else {
                assert.deepEqual(globalThis.__concluded, []);
                assertStillHeld({ reason: 'credits', trigger: TRIGGER }, how);
            }
            assert.equal(window.musicEndingInFlight(), false, 'nothing in flight');
            // The entry can still fire later: a held one then is asked about, a played one owns the music
            if (id === 'ending-check-keep') { fireCredits(); await settle(); assert.equal(window.musicEndingInFlight(), true, 'it can still ask later'); click('ending-check-keep'); await settle(); }
        } finally { teardown(); }
    });

    test(`a credits entry fires under the panel question over a held aim, then ${how}`, async () => {
        setup();
        try {
            await holdAim();
            openPanelQuestion();
            fireCredits();
            await settle();
            assert.equal(window.musicEndingInFlight(), false, 'the credits are not left waiting');
            assert.deepEqual(record(), { reason: 'aim', taskId: 'final' }, 'the held record is untouched');
            click(id);
            await settle();
            if (id === 'ending-check-end') {
                assert.deepEqual(posted, ['final'], 'the held aim ends');
                assert.deepEqual(globalThis.__concluded, [], 'and only it: one ending');
                assert.equal(E.hasHeldEnding(), false);
            } else {
                assert.deepEqual(posted, []);
                assertStillHeld({ reason: 'aim', taskId: 'final' }, how);
            }
        } finally { teardown(); }
    });

    test(`the watcher under the panel question, with the held aim re-fired, after ${how === 'End now' ? 'no answer' : 'Keep going'}`, async () => {
        setup();
        try {
            await holdAim();
            openPanelQuestion();
            const again = m.completeTask('final');
            await settle();
            if (id === 'ending-check-keep') {
                click(id);
                assert.equal(await finished(again), true, 'the re-fired aim\'s run finished');
                assertStillHeld({ reason: 'aim', taskId: 'final' }, how);
                openPanelQuestion();   // asked again, and left up
            }
            // The last optional tasks are done: the watcher ends it, the question closes
            m.taskIndex.opt1.status = 'completed';
            m.taskIndex.opt2.status = 'completed';
            m.notifyListeners();
            assert.equal(await finished(again), true, 'the re-fired aim\'s run finished');
            assert.equal(overlay(), null, 'the question closed');
            assert.deepEqual(posted, ['final'], 'the ending ran once');
            assert.equal(E.hasHeldEnding(), false);
            assert.equal(record(), undefined);
            assert.equal(E.endingIsAsking(), false);
            assert.equal(m.taskIndex.final._endingChecking, false);
        } finally { teardown(); }
    });
}
