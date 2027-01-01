// The ending question names a running countdown (PX m10 R6 m6): "Finish them first" while
// Seattle's clock runs read as if there were time to spare. The question now carries a line
// with the live HUD clocks, refreshed while it is open, and stops refreshing once answered.
// Run with: node test/js/ending-check-clock-line.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
['log', 'info', 'warn', 'debug'].forEach((k) => { console[k] = () => {}; });
window.gameState = { globalVariables: {} };

const dir = mkdtempSync(join(tmpdir(), 'ending-check-clock-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['systems/ending-check.js', 'utils/display-dashes.js', 'utils/aim-closed-by-skip.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
const E = await import(pathToFileURL(join(dir, 'systems/ending-check.js')).href);

function manager(ids) {
    return { aims: [{ status: 'active', tasks: ids.map((id) => ({ taskId: id, title: id, optional: true, status: 'active' })) }] };
}
const click = (id) => document.getElementById(id).dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const fresh = () => { E._resetEndingCheck(); window.gameState = { globalVariables: {} }; delete window.scenarioTimerUI; };
const clockLine = () => document.querySelector('#ending-check-overlay .ending-check-clock');
const noLine = () => { const l = clockLine(); return !l || (l.hidden && !l.textContent); };

test('clockLineText: none, one and two clocks', () => {
    assert.equal(E.clockLineText([]), '');
    assert.equal(E.clockLineText(undefined), '');
    assert.equal(E.clockLineText(['SEATTLE UPLOAD 03:21']), 'A countdown is running: SEATTLE UPLOAD 03:21.');
    assert.equal(E.clockLineText(['A 01:00', 'B 02:00']), 'Countdowns are running: A 01:00, B 02:00.');
});

test('an early ask with a live clock names it, above the question', async () => {
    fresh();
    window.scenarioTimerUI = { runningClockLines: () => ['SEATTLE UPLOAD 03:21'] };
    const p = E.confirmEnding({ reason: 'early', commit: false }, { manager: manager(['margin_note']) });
    const line = clockLine();
    assert.ok(line, 'clock line shown');
    assert.equal(line.textContent, 'A countdown is running: SEATTLE UPLOAD 03:21.');
    const ask = document.querySelector('#ending-check-overlay .ending-check-ask');
    assert.equal(ask.textContent, E.EARLY_ASK);
    assert.ok(line.compareDocumentPosition(ask) & window.Node.DOCUMENT_POSITION_FOLLOWING, 'line sits before the question');
    click('ending-check-keep');
    assert.equal(await p, false);
});

test('a long list scrolls on its own: the clock, the question and the buttons stay outside the scrolling part', async () => {
    fresh();
    window.scenarioTimerUI = { runningClockLines: () => ['SEATTLE UPLOAD 03:21'] };
    const p = E.confirmEnding({ reason: 'early', commit: false }, { manager: manager(['a', 'b', 'c', 'd', 'e', 'f']) });
    const scroller = document.querySelector('#ending-check-overlay .ending-check-content');
    assert.ok(scroller.querySelector('.ending-check-list'), 'the list scrolls');
    for (const sel of ['.ending-check-clock', '.ending-check-ask', '#ending-check-keep', '#ending-check-end']) {
        assert.ok(document.querySelector(`#ending-check-overlay ${sel}`), `${sel} is there`);
        assert.equal(scroller.querySelector(sel), null, `${sel} is not in the scrolling part`);
    }
    click('ending-check-keep');
    await p;
});

test('no running clock: no line', async () => {
    fresh();
    window.scenarioTimerUI = { runningClockLines: () => [] };
    const p = E.confirmEnding({ reason: 'early', commit: false }, { manager: manager(['margin_note']) });
    assert.ok(noLine(), 'hidden and empty');
    click('ending-check-keep');
    await p;
    fresh();
    const p2 = E.confirmEnding({ reason: 'credits' }, { manager: manager(['margin_note']) });
    assert.ok(noLine(), 'no timer widget at all');
    click('ending-check-keep');
    await p2;
});

test('the final ask names a running clock too', async () => {
    fresh();
    window.scenarioTimerUI = { runningClockLines: () => ['STERLING LEAVING 00:40'] };
    const p = E.confirmEnding({ reason: 'credits' }, { manager: manager(['opt_a']) });
    assert.equal(clockLine()?.textContent, 'A countdown is running: STERLING LEAVING 00:40.');
    click('ending-check-keep');
    await p;
});

test('the line follows the clock while open, and stops once answered', async () => {
    fresh();
    let left = '03:21';
    let calls = 0;
    window.scenarioTimerUI = { runningClockLines: () => { calls++; return left ? [`SEATTLE UPLOAD ${left}`] : []; } };
    const p = E.confirmEnding({ reason: 'early', commit: false }, { manager: manager(['margin_note']) });
    left = '03:20';
    await wait(650);
    assert.equal(clockLine().textContent, 'A countdown is running: SEATTLE UPLOAD 03:20.');
    left = null;   // the timer fired: the line goes
    await wait(650);
    assert.equal(clockLine().hidden, true);
    click('ending-check-keep');
    await p;
    const after = calls;
    await wait(650);
    assert.equal(calls, after, 'no refresh after the question closed');
});

const task = (taskId, title, status = 'active', optional = false) => ({ taskId, title, status, optional });
function blockingManager() {
    const aims = [
        { aimId: 'work', title: 'Work', status: 'active', tasks: [task('req_a', 'Find the router')] },
        { aimId: 'end', title: 'End It', status: 'locked', missionConclusion: true, tasks: [], concludeRequires: { tasksCompleted: ['req_a'] } },
    ];
    return { aims, taskIndex: { req_a: aims[0].tasks[0] } };
}

test('a blocked question (required work open) carries no clock line', async () => {
    fresh();
    window.scenarioTimerUI = { runningClockLines: () => ['SEATTLE UPLOAD 03:21'] };
    window.objectivesManager = blockingManager();
    const p = E.confirmEnding({ reason: 'credits' });
    assert.ok(document.getElementById(E.ENDING_CHECK_ID), 'the blocked question is up');
    assert.equal(clockLine(), null, 'no clock line on the blocked screen');
    click('ending-check-keep');
    assert.equal(await p, false);
    delete window.objectivesManager;
});

test('the Cyber Aware end card (custom copy) carries no clock line', async () => {
    fresh();
    window.scenarioTimerUI = { runningClockLines: () => ['SEATTLE UPLOAD 03:21'] };
    window.breakEscapeConfig = { missionTitleStyle: 'ca' };
    window.gameScenario = { social: { awarenessEpisode: { id: 'ca_t', variant: 'defendOnly', stages: ['brief', 'defend', 'debrief'] } } };
    window.MinigameFramework = { currentMinigame: null };
    const p = E.confirmCaEpisodeEnd({ forceOpen: true });
    assert.ok(document.getElementById(E.ENDING_CHECK_ID), 'the CA card is up');
    assert.equal(clockLine(), null, 'no clock line on the CA card');
    click('ending-check-keep');
    await p;
    delete window.breakEscapeConfig; delete window.gameScenario; delete window.MinigameFramework;
});

test('a throwing timer widget gives a hidden line and the question still works', async () => {
    fresh();
    window.scenarioTimerUI = { runningClockLines: () => { throw new Error('boom'); } };
    const p = E.confirmEnding({ reason: 'early', commit: false }, { manager: manager(['margin_note']) });
    assert.ok(noLine(), 'hidden and empty');
    await wait(650);
    assert.ok(noLine(), 'still hidden after a refresh');
    click('ending-check-keep');
    assert.equal(await p, false);
});

test('closed without a click (overlay removed), the refreshes stop', async () => {
    fresh();
    let calls = 0;
    window.scenarioTimerUI = { runningClockLines: () => { calls++; return ['A 01:00', 'B-SIDE 02:00']; } };
    E.confirmEnding({ reason: 'early', commit: false }, { manager: manager(['margin_note']) });
    assert.equal(clockLine().textContent.startsWith('Countdowns are running: A 01:00, B'), true);
    document.getElementById(E.ENDING_CHECK_ID).remove();
    await wait(650);
    const after = calls;
    await wait(650);
    assert.equal(calls, after, 'no refresh once the overlay is gone');
    E._resetEndingCheck();
});
