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
for (const rel of ['systems/ending-check.js', 'utils/display-dashes.js']) {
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
