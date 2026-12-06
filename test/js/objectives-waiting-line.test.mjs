// Objectives: a collect task waiting for its listener shows ticked-pending with the scenario's own
// waitingLine under it (collect 3b, owner pick Q4a (ii)). No line, no change to the row.
// Run with: node --test test/js/objectives-waiting-line.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { shimAim } from './helpers/aim-shim.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

globalThis.window = { gameState: { globalVariables: {} } };
globalThis.document = { querySelector: () => null };
const alerts = [];
window.gameAlert = (msg, kind, title) => alerts.push(`${title}: ${msg}`);

const { ObjectivesManager } = await import(dataUrl(shimAim(readFileSync(join(js, 'systems/objectives-manager.js'), 'utf8'))));
const panelSrc = shimAim(readFileSync(join(js, 'ui/objectives-panel.js'), 'utf8'))
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'./modal-stack.js'").join(`'${dataUrl('export const openModalCount = () => 0;')}'`)
    .split("'./hud-lanes.js'").join(`'${dataUrl(readFileSync(join(js, 'ui/hud-lanes.js'), 'utf8'))}'`);
const { ObjectivesPanel } = await import(dataUrl(panelSrc));

function dispatcher() {
    const emitted = [];
    return { on() {}, emit(name) { emitted.push(name); }, emitted };
}

const task = (taskId, extra = {}) => ({ taskId, title: taskId, type: 'manual', status: 'active', ...extra });

// Shaped like sis01's isolation aim and the aim it opens
function scenario() {
    return [
        { aimId: 'isolate', title: 'Authorise Network Isolation', status: 'active', order: 0,
          tasks: [task('ravi_signoff'), task('david_signoff'), task('confirm_panel')] },
        { aimId: 'restore', title: 'Restore', status: 'locked', order: 1,
          unlockCondition: { aimCompleted: 'isolate' },
          tasks: [task('backup')] }
    ];
}


const col = (extra = {}) => ({ taskId: 'collect_two', title: 'Find both notes', type: 'collect_items', status: 'active',
  targetCount: 2, currentCount: 2, showProgress: true, ...extra });

function manager(tasks) {
    window.gameState = { globalVariables: {}, objectives: null };
    window.breakEscapeConfig = {};
    const m = new ObjectivesManager(dispatcher());
    m._retryDelaysMs = [];
    m.initialize([{ aimId: 'a', title: 'A', status: 'active', order: 0, tasks }]);
    return m;
}

function render(m) {
    const panel = Object.create(ObjectivesPanel.prototype);
    Object.assign(panel, { content: { innerHTML: '', querySelector: () => null },
                           aimCollapsed: {}, aimStatus: {}, manager: m });
    panel.escapeHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    panel.render(m.getActiveAims());
    return panel.content.innerHTML;
}

test('a waiting task with a waitingLine shows ticked-pending and the line', () => {
    const m = manager([col({ waitingLine: 'Go and tell the locksmith.' }), col({ taskId: 'other', title: 'Other' })]);
    m._loadCompletions.set('collect_two', ['locksmith']);
    const html = render(m);
    const row = html.slice(html.indexOf('data-task-id="collect_two"'));
    const one = row.slice(0, row.indexOf('</div>'));
    assert.match(one, /task-waiting/);
    assert.match(one, /task-icon">~</);
    assert.match(one, /task-waiting-line">Go and tell the locksmith\./);
    assert.match(one, /\(2\/2\)/);
    assert.doesNotMatch(one, /task-completed|✓/);
});

test('the line is escaped', () => {
    const m = manager([col({ waitingLine: '<b>x</b>' })]);
    m._loadCompletions.set('collect_two', ['locksmith']);
    assert.match(render(m), /&lt;b>x&lt;\/b>/);
});

test('no line, or not waiting: an ordinary open task', () => {
    const noLine = manager([col()]);
    noLine._loadCompletions.set('collect_two', ['locksmith']);
    assert.doesNotMatch(render(noLine), /task-waiting/);
    const notWaiting = manager([col({ waitingLine: 'Go and tell the locksmith.', currentCount: 0 })]);
    const html = render(notWaiting);
    assert.doesNotMatch(html, /task-waiting|tell the locksmith/);
    assert.match(html, /task-icon">○</);
});

test('the line goes when the task completes', async () => {
    const m = manager([col({ waitingLine: 'Go and tell the locksmith.' })]);
    m._loadCompletions.set('collect_two', ['locksmith']);
    assert.equal(m.isWaitingForListener('collect_two'), true);
    m._loadCompletions.delete('collect_two');
    assert.equal(m.isWaitingForListener('collect_two'), false);
    await m.completeTask('collect_two');
    const html = render(m);
    assert.doesNotMatch(html, /tell the locksmith/);
    assert.match(html, /task-completed/);
});

test('a skipped task never shows the waiting line, even with a stale entry', () => {
    const m = manager([col({ waitingLine: 'Go and tell the locksmith.', status: 'skipped' })]);
    m._loadCompletions.set('collect_two', ['locksmith']);
    assert.equal(m.isWaitingForListener('collect_two'), false);
    const html = render(m);
    assert.doesNotMatch(html, /task-waiting|tell the locksmith/);
    assert.match(html, /task-skipped/);
});

test('a completing task keeps the waiting style and line', () => {
    const m = manager([col({ waitingLine: 'Go and tell the locksmith.', status: 'completing' })]);
    const html = render(m);
    assert.match(html, /task-waiting/);
    assert.match(html, /task-icon">~</);
    assert.match(html, /tell the locksmith/);
});

test('an entry with an empty waitFor is not waiting for a listener', () => {
    const m = manager([col({ waitingLine: 'Go and tell the locksmith.' })]);
    m._loadCompletions.set('collect_two', []);
    assert.equal(m.isWaitingForListener('collect_two'), false);
    const html = render(m);
    assert.doesNotMatch(html, /task-waiting|tell the locksmith/);
    assert.match(html, /task-icon">○</);
});
