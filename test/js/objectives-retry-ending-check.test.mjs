// Objective completion retry, slice 3: the ending question with the real ending-check module and the
// real objectives manager. "End the mission now" is asked once even when the first POST fails and a
// timed re-post lands the conclusion; "Keep going" posts nothing and arms no timer.
// Plan: tmp/handover/be0/plans/OBJECTIVE_RETRY_PLAN.md, 4.3, cases B3 and B4.
// Run with: node test/js/objectives-retry-ending-check.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

const dir = mkdtempSync(join(tmpdir(), 'ending-check-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['systems/ending-check.js', 'utils/display-dashes.js', 'utils/aim-closed-by-skip.js', 'utils/desktop-app.js', 'systems/objectives-manager.js',
    'ui/objectives-panel.js', 'ui/modal-stack.js', 'ui/hud-lanes.js', 'utils/room-display-name.js', 'utils/global-condition.js', 'utils/portrait-variants.js',
    'systems/combat-input.js', 'minigames/helpers/chat-helpers.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const quiet = (k) => { console[k] = () => {}; };
['log', 'info', 'warn', 'debug'].forEach(quiet);
window.gameState = { globalVariables: {} };
window.NPCGameBridge = {};

const imp = (rel) => import(pathToFileURL(join(dir, rel)));
const E = await imp('systems/ending-check.js');
const { ObjectivesManager } = await imp('systems/objectives-manager.js');

const task = (taskId, title, extra = {}) => ({ taskId, title, type: 'custom', status: 'active', ...extra });
const aim = (aimId, tasks, extra = {}) => ({ aimId, title: aimId, status: 'active', order: 0, tasks, ...extra });
const SCENARIO = [
    aim('main', [task('a', 'Do the work'), task('opt1', 'Find the spare key', { optional: true }),
        task('opt2', 'Read the notice', { optional: true }), task('opt_locked', 'A hidden extra', { optional: true, status: 'locked' })]),
    aim('later', [task('opt_hidden', 'Not unlocked yet', { optional: true })], { status: 'locked' }),
    aim('end', [task('final', 'File your debrief')], { missionConclusion: true })
];

const overlay = () => document.getElementById(E.ENDING_CHECK_ID);
const click = (id) => document.getElementById(id).click();


const events = [];
function retryManager() {
    const m = new ObjectivesManager({ on() {}, emit(name, data) { events.push({ name, data }); } });
    m.initialize(JSON.parse(JSON.stringify(SCENARIO)));
    m._retryDelaysMs = [20, 40];
    m._retryRandom = () => 0;
    return m;
}
const concludedCount = () => events.filter((e) => e.name === 'mission_concluded').length;
const waitFor = async (fn, ms = 4000) => { const end = Date.now() + ms; while (Date.now() < end) { if (fn()) return true; await new Promise((r) => setTimeout(r, 10)); } return fn(); };

let posts = [];
let answerFor = () => ({ success: false });
let asked = 0;

test.beforeEach(() => {
    E._resetEndingCheck();
    events.length = 0;
    posts = [];
    asked = 0;
    window.breakEscapeConfig = { gameId: 1 };
    window.player = { disableMovement: false };
    window.endingCheck = {
        needsAnswer: E.endingNeedsAnswer, hold: E.holdEnding, hasHeld: E.hasHeldEnding, endHeld: E.endHeldEnding,
        confirm: (...a) => { asked++; return E.confirmEnding(...a); }
    };
    globalThis.fetch = async (url) => {
        const id = String(url).split('/').pop();
        posts.push(id);
        const r = answerFor(id, posts.filter((p) => p === id).length);
        if (r === 'throw') throw new Error('network down');
        return { status: 200, ok: true, json: async () => r };
    };
});
test.afterEach(() => {
    window.objectivesManager?.stopRetryTimer?.();
    delete window.endingCheck;
    delete globalThis.fetch;
});

test('B3 End the mission now, first POSTs fail, the retry lands: one question, one conclusion', async () => {
    const m = retryManager();
    window.objectivesManager = m;
    m.taskIndex.a.status = 'completed';
    // The four in-line POSTs fail; the timed re-post gets the conclusion.
    answerFor = (id, n) => (n <= 4 ? 'throw' : { success: true, missionConcluded: true });
    const run = m.completeTask('final');
    await new Promise((r) => setTimeout(r, 0));
    assert.ok(overlay(), 'asked before posting');
    click('ending-check-end');
    await run;
    assert.equal(posts.length, 4, 'four in-line POSTs, all lost');
    assert.ok(m.retryQueue.has('final'));
    assert.ok(await waitFor(() => concludedCount() === 1), 'the timed re-post concluded the mission');
    assert.equal(asked, 1, 'the question was asked once in total');
    assert.equal(overlay(), null, 'and not again on the retry');
    assert.equal(concludedCount(), 1);
    assert.equal(m.taskIndex.final.status, 'completed');
});

test('B3 the same, with the first answer lost after the server concluded (Already completed)', async () => {
    const m = retryManager();
    window.objectivesManager = m;
    m.taskIndex.a.status = 'completed';
    answerFor = (id, n) => (n <= 4 ? 'throw'
        : { success: true, message: 'Already completed', missionConcluded: false, missionConcludedAt: '2026-12-06T10:00:00Z' });
    const run = m.completeTask('final');
    await new Promise((r) => setTimeout(r, 0));
    click('ending-check-end');
    await run;
    assert.ok(await waitFor(() => concludedCount() === 1));
    assert.equal(asked, 1);
    await new Promise((r) => setTimeout(r, 120));
    assert.equal(concludedCount(), 1, 'no second ending');
    assert.equal(overlay(), null);
});

test('B4 Keep going: no POST, the id is not queued, no timer is armed', async () => {
    const m = retryManager();
    window.objectivesManager = m;
    m.taskIndex.a.status = 'completed';
    answerFor = () => 'throw';
    const run = m.completeTask('final');
    await new Promise((r) => setTimeout(r, 0));
    assert.ok(overlay());
    click('ending-check-keep');
    await run;
    assert.deepEqual(posts, []);
    assert.equal(m.retryQueue.has('final'), false);
    assert.equal(m._retryTimer, null);
    assert.equal(m._sceneRecheckTimer, null);
    assert.equal(m._pendingConclusionTaskId, null);
    assert.equal(m.taskIndex.final.status, 'active');
    assert.equal(E.hasHeldEnding(), true);
    await new Promise((r) => setTimeout(r, 120));
    assert.deepEqual(posts, [], 'still nothing after the delays have passed');
});
