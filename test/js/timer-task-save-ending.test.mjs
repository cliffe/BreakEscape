// A timer that completes the ending task, with the real objectives manager and the real ending question:
// a page closed at any moment before the server has the task must still reach the ending on the next load, once.
// Run with: node test/js/timer-task-save-ending.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'timer-task-save-ending-'));
const put = (rel, src) => { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), src); };
put('package.json', '{"type":"module"}\n');
for (const rel of ['systems/ending-check.js', 'utils/display-dashes.js', 'utils/aim-closed-by-skip.js', 'utils/desktop-app.js', 'systems/objectives-manager.js',
    'ui/objectives-panel.js', 'ui/modal-stack.js', 'ui/hud-lanes.js', 'utils/room-display-name.js', 'utils/global-condition.js', 'utils/portrait-variants.js',
    'systems/combat-input.js', 'minigames/helpers/chat-helpers.js', 'ui/scenario-timer-dispatcher.js', 'systems/apply-actions.js',
    'utils/escape-html.js', 'utils/author-html.js', 'utils/parse-literal.js']) put(rel, readFileSync(join(js, rel), 'utf8'));
put('utils/conditional-text.js', 'export const resolveObjectField = (o, k) => o && o[k];');
put('systems/global-writer.js', 'export function writeGlobal() {}');
put('systems/social-intel.js', 'export function grantFact() {} export function readyToastText() { return ""; } export function readyToastTitle() { return ""; }');

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
['log', 'info', 'warn', 'debug'].forEach((k) => { console[k] = () => {}; });
window.gameState = { globalVariables: {} };
window.NPCGameBridge = {};
const imp = (rel) => import(pathToFileURL(join(dir, rel)));
const E = await imp('systems/ending-check.js');
const { ObjectivesManager } = await imp('systems/objectives-manager.js');
const { ScenarioTimerDispatcher } = await imp('ui/scenario-timer-dispatcher.js');

const TIMER = { id: 'ending', startOnGlobal: 'opened', delayMs: 1000, actions: [{ type: 'complete_task', taskId: 'final' }] };
const scenario = (optional) => [
    { aimId: 'main', title: 'main', status: 'active', order: 0, tasks: [{ taskId: 'a', title: 'Work', type: 'custom', status: 'completed' },
        ...(optional ? [{ taskId: 'opt', title: 'Extra', type: 'custom', status: 'active', optional: true }] : [])] },
    { aimId: 'end', title: 'end', status: 'active', order: 1, missionConclusion: true, tasks: [{ taskId: 'final', title: 'Finish', type: 'custom', status: 'active' }] }
];
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 4000) => { const end = Date.now() + ms; while (!fn() && Date.now() < end) await tick(10); return fn(); };
const overlay = () => document.getElementById(E.ENDING_CHECK_ID);
const click = (id) => document.getElementById(id).click();

let answer; let posts; let concluded;
// A page: a new manager, ending check and dispatcher over the saved globals and timer state
function page({ optional = false, saved = null, globals = {} } = {}) {
    window.objectivesManager?.stopRetryTimer?.();
    E._resetEndingCheck();
    document.body.innerHTML = '';
    posts = 0; concluded = 0;
    window.gameState = { globalVariables: { opened: true, ...JSON.parse(JSON.stringify(globals)) } };
    window.breakEscapeConfig = { gameId: 1 };
    window.player = { disableMovement: false };
    window.gameAlert = () => {};
    window.endingCheck = {
        needsAnswer: E.endingNeedsAnswer, hold: E.holdEnding, hasHeld: E.hasHeldEnding, endHeld: E.endHeldEnding, confirm: E.confirmEnding,
        registerRebuilder: E.registerHoldRebuilder, restoreHeld: E.restoreHeldEnding
    };
    const m = new ObjectivesManager({ on() {}, emit(name) { if (name === 'mission_concluded') concluded++; } });
    window.objectivesManager = m;
    m.initialize(scenario(optional));
    m._retryDelaysMs = [20, 40]; m._retryRandom = () => 0;
    E.restoreHeldEnding({ manager: m });
    const d = new ScenarioTimerDispatcher({ timers: [TIMER] }, saved ? { saved: JSON.parse(JSON.stringify(saved)) } : {});
    if (!saved) d._timerStartTimes.set('ending', Date.now() - 5000);
    return { m, d };
}
// What a reload brings back: the globals and the timers as they are saved at this moment
const save = (d) => ({ saved: d.exportState(), globals: { ...window.gameState.globalVariables } });
const run = (d) => d.update(Date.now() + 5000);

globalThis.fetch = async () => {
    posts++;
    const r = answer(posts);
    if (r === 'throw') throw new Error('network down');
    if (typeof r === 'number') return { status: r, ok: false, json: async () => ({}) };
    return { status: 200, ok: true, json: async () => r };
};
const OK = () => ({ success: true, missionConcluded: true });
// A failed test can leave a retry running, which would keep this file open for good: end it, as a failure
test.after(() => { window.objectivesManager?.stopRetryTimer?.(); setTimeout(() => process.exit(1), 10000).unref(); });

async function endsOnceOnReload(kept, optional = false) {
    answer = OK;
    const { d } = page({ optional, ...kept });
    run(d); await tick();
    if (overlay()) click('ending-check-end');
    assert.ok(await until(() => concluded === 1), 'the ending came back');
    run(d); await tick(60);
    assert.equal(concluded, 1); assert.equal(posts, 1);
    assert.deepEqual(d.exportState().fired, ['ending']);
}

test('a normal finish: one POST, one ending, saved as fired', async () => {
    answer = OK;
    const { d } = page();
    run(d);
    assert.ok(await until(() => concluded === 1));
    assert.equal(posts, 1);
    assert.deepEqual(d.exportState().fired, ['ending']);
});

test('the connection drops: the next load ends the mission; without a reload the retry ends it once', async () => {
    answer = () => 'throw';
    let { m, d } = page();
    run(d);
    assert.ok(await until(() => m.retryQueue.has('final')));
    m.stopRetryTimer?.();
    await endsOnceOnReload(save(d));

    answer = (n) => (n <= 4 ? 'throw' : OK());
    ({ m, d } = page());
    run(d);
    assert.ok(await until(() => concluded === 1));
    await tick(60);
    assert.equal(concluded, 1);
    assert.deepEqual(d.exportState().fired, ['ending']);
});

test('a lost session asks for a reload, and the reload ends the mission', async () => {
    answer = () => 401;
    const { m, d } = page();
    run(d);
    assert.ok(await until(() => m._reloadAlerted.has('final')));
    assert.equal(m.retryQueue.has('final'), false);
    await endsOnceOnReload(save(d));
});

test('closed under the ending question: the hold comes back and is not asked again until the player ends it', async () => {
    answer = OK;
    let { d } = page({ optional: true });
    run(d); await tick();
    assert.ok(overlay());
    const kept = save(d);
    assert.deepEqual(kept.saved.fired, []);
    ({ d } = page({ optional: true, ...kept }));
    assert.equal(E.hasHeldEnding(), true);
    run(d); await tick();
    assert.equal(overlay(), null, 'the timer leaves it to the hold');
    assert.equal(posts, 0);
    assert.deepEqual(d.exportState().fired, [], 'still open: ending the hold may yet fail');
    E.endHeldEnding();
    assert.ok(await until(() => concluded === 1));
    assert.equal(posts, 1);
    assert.deepEqual(d.exportState().fired, ['ending']);
});

test('"End the mission now" with the connection down, from the question and from the hold', async () => {
    for (const viaHold of [false, true]) {
        answer = () => 'throw';
        const { m, d } = page({ optional: true });
        run(d); await tick();
        const underQuestion = d.exportState();
        assert.deepEqual(underQuestion.fired, []);
        if (viaHold) { click('ending-check-keep'); await tick(); assert.deepEqual(d.exportState().fired, []); E.endHeldEnding(); }
        else click('ending-check-end');
        assert.ok(await until(() => m.retryQueue.has('final')));
        m.stopRetryTimer?.();
        await endsOnceOnReload(save(d), true);
    }
});
