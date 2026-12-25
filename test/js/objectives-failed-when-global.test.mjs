// failedWhenGlobal (sis01's reinfected restore): a completed task whose named global is truthy shows a
// cross, not a tick, in the objectives panel; its finished aim does too and stays open; the toasts lose
// the tick, trophy and chime. Display only: the task and aim keep their status.
// Run with: node test/js/objectives-failed-when-global.test.mjs
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { shimAim } from './helpers/aim-shim.mjs';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
globalThis.window = { gameState: { globalVariables: {} } };
globalThis.document = { querySelector: () => null };
const dashes = dataUrl('export const displayDashes = (s) => s;');
const { ObjectivesPanel } = await import(dataUrl(shimAim(readFileSync(join(js, 'ui/objectives-panel.js'), 'utf8'))
    .split("'../utils/display-dashes.js'").join(`'${dashes}'`)
    .split("'./modal-stack.js'").join(`'${dataUrl('export const openModalCount = () => 0;')}'`)
    .split("'./hud-lanes.js'").join(`'${dataUrl(readFileSync(join(js, 'ui/hud-lanes.js'), 'utf8'))}'`)));
const { ObjectivesManager } = await import(dataUrl(shimAim(readFileSync(join(js, 'systems/objectives-manager.js'), 'utf8'))
    .split("'../utils/display-dashes.js'").join(`'${dashes}'`)));

const FAILED = 'Restore failed: reinfected (outage +5 days)';
const aims = (aimStatus = 'completed', taskStatus = 'completed') => [{ aimId: 'a', title: 'Restore Safe Operations', status: aimStatus, order: 0, tasks: [
    { taskId: 'backup', title: 'Choose a restore source', status: taskStatus, type: 'manual',
      titleWhenGlobal: { reinfected: FAILED }, failedWhenGlobal: 'reinfected' },
    { taskId: 'pump', title: 'Set the pump', status: 'completed', type: 'manual' }
] }];

function panelFor() {
    const handlers = {};
    window.gameState = { globalVariables: {} };
    window.eventDispatcher = { on: (n, f) => { (handlers[n] ||= []).push(f); } };
    const panel = Object.create(ObjectivesPanel.prototype);
    Object.assign(panel, { content: { innerHTML: '', querySelector: () => null }, aimCollapsed: {}, aimStatus: {},
        manager: { getActiveAims: () => aims() } });
    panel.escapeHtml = (s) => String(s);
    return { panel, handlers };
}
const row = (html, id) => html.split(`data-task-id="${id}"`)[1].split('</div>')[0];
const rowClass = (html, id) => html.match(new RegExp(`class="objective-task ([^"]*)" data-task-id="${id}"`))[1];

test('without the global the task and aim are ticked as before', () => {
    const { panel } = panelFor();
    panel.render(aims());
    assert.match(panel.content.innerHTML, /aim-completed aim-collapsed/);
    assert.match(row(panel.content.innerHTML, 'backup'), /✓/);
    assert.doesNotMatch(panel.content.innerHTML, /failed|✗/i);
});

test('with the global: a cross on the task and its aim, the aim open, the other task still ticked', () => {
    const { panel } = panelFor();
    window.gameState.globalVariables.reinfected = true;
    panel.render(aims());
    const html = panel.content.innerHTML;
    assert.match(html, /class="objective-aim aim-failed" /);
    assert.match(html, /<span class="aim-icon">✗<\/span>/);
    assert.match(rowClass(html, 'backup'), /^task-failed/);
    assert.doesNotMatch(row(html, 'backup'), /✓/);
    assert.match(row(html, 'backup'), /✗[\s\S]*Restore failed/);
    assert.match(row(html, 'pump'), /✓/);
});

test('a failure that lands after the aim folded away opens it once, and the player can fold it again', () => {
    const { panel, handlers } = panelFor();
    panel.render(aims());
    assert.equal(panel.aimCollapsed.a, true);
    window.gameState.globalVariables.reinfected = true;
    handlers['global_variable_changed:reinfected'][0]();
    assert.equal(panel.aimCollapsed.a, false);
    panel.aimCollapsed.a = true;
    panel.render(aims());
    assert.match(panel.content.innerHTML, /aim-failed aim-collapsed/);
});

test('an unfinished task is never shown failed, and an aim still open keeps its own mark', () => {
    const { panel } = panelFor();
    window.gameState.globalVariables.reinfected = true;
    panel.render(aims('active', 'active'));
    assert.doesNotMatch(panel.content.innerHTML, /task-failed|aim-failed|✗/);
    panel.render(aims('active', 'completed'));
    assert.match(panel.content.innerHTML, /aim-active/);
    assert.match(panel.content.innerHTML, /task-failed/);
});

function toastsFor(call, globals) {
    const shown = []; const sounds = [];
    window.gameState = { globalVariables: globals };
    window.objectivesPanel = null;
    window.playUISound = (s) => sounds.push(s);
    window.gameAlert = (text, type, title) => { shown.push({ text, type, title }); };
    const self = Object.create(ObjectivesManager.prototype);
    self._batchToast = () => false;
    const batch = ObjectivesManager.prototype._batchToast; const desk = ObjectivesManager.prototype.showDesktopToast;
    ObjectivesManager.prototype._batchToast = () => false;
    ObjectivesManager.prototype.showDesktopToast = (show) => show();
    try { call(self); } finally {
        ObjectivesManager.prototype._batchToast = batch; ObjectivesManager.prototype.showDesktopToast = desk;
    }
    return { shown, sounds };
}

test('toasts: the failed restore reads as failed, with no tick, green, trophy or chime', () => {
    const [aim] = aims();
    const t = toastsFor((m) => m.showTaskCompleteNotification(aim.tasks[0]), { reinfected: true });
    assert.deepEqual(t.shown, [{ text: `✗ ${FAILED}`, type: 'info', title: 'Task Failed' }]);
    assert.deepEqual(t.sounds, []);
    const a = toastsFor((m) => m.showAimCompleteNotification(aim), { reinfected: true });
    assert.deepEqual(a.shown, [{ text: aim.title, type: 'info', title: 'Objective Closed' }]);
    assert.deepEqual(a.sounds, []);
});

test('toasts without the global are unchanged', () => {
    const [aim] = aims();
    const t = toastsFor((m) => m.showTaskCompleteNotification(aim.tasks[0]), {});
    assert.deepEqual(t.shown, [{ text: '✓ Choose a restore source', type: 'success', title: 'Task Complete' }]);
    assert.deepEqual(t.sounds, ['objective_complete']);
});

test('showing a failure changes nothing on the task or aim', () => {
    const { panel } = panelFor();
    window.gameState.globalVariables.reinfected = true;
    const list = aims(); const before = JSON.stringify(list);
    panel.render(list);
    assert.equal(JSON.stringify(list), before);
});

test('a failure that lands after the tick is announced once; one already there on load is not', () => {
    const { panel, handlers } = panelFor();
    const told = [];
    panel.manager.showTaskCompleteNotification = (t) => told.push(t.taskId);
    const fail = () => { window.gameState.globalVariables.reinfected = true; handlers['global_variable_changed:reinfected'][0](); };
    panel.render(aims('active', 'active'));
    panel.render(aims());
    assert.deepEqual(told, []);
    fail(); fail();
    assert.deepEqual(told, ['backup']);

    const again = panelFor();   // a reload: the task is drawn done from the start
    again.panel.manager.showTaskCompleteNotification = (t) => told.push(t.taskId);
    again.panel.render(aims());
    window.gameState.globalVariables.reinfected = true;
    again.panel.render(aims());
    assert.deepEqual(told, ['backup']);
});

test('a task that fails as it finishes gets no second toast', () => {
    const { panel } = panelFor();
    const told = [];
    panel.manager.showTaskCompleteNotification = (t) => told.push(t.taskId);
    panel.render(aims('active', 'active'));
    window.gameState.globalVariables.reinfected = true;
    panel.render(aims());
    assert.deepEqual(told, []);
});

test('without titleWhenGlobal the panel still watches the global and keeps the plain title', () => {
    const { panel, handlers } = panelFor();
    const plain = () => { const l = aims(); delete l[0].tasks[0].titleWhenGlobal; return l; };
    panel.manager.getActiveAims = plain;
    panel.render(plain());
    window.gameState.globalVariables.reinfected = true;
    handlers['global_variable_changed:reinfected'][0]();
    assert.match(row(panel.content.innerHTML, 'backup'), /✗[\s\S]*Choose a restore source/);
});

test('a failure inside the 800 ms fold delay leaves the aim open', () => {
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        const { panel, handlers } = panelFor();
        const added = [];
        panel.content.querySelector = () => ({ classList: { add: (c) => added.push(c) }, querySelector: () => null });
        panel.render(aims('active', 'active'));
        panel.render(aims());
        window.gameState.globalVariables.reinfected = true;
        handlers['global_variable_changed:reinfected'][0]();
        mock.timers.tick(1000);
        assert.ok(!added.includes('aim-collapsed'), added.join());
        assert.equal(panel.aimCollapsed.a, false);
    } finally { mock.timers.reset(); }
});
