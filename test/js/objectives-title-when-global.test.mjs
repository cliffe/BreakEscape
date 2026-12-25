// Objectives panel: a task with titleWhenGlobal reads a replacement title while that global is
// truthy (sis01: a reinfected restore reads "Restore failed"; its cross is failedWhenGlobal), and the panel
// redraws when the global changes. A task without it is unchanged.
// Run with: node --test test/js/objectives-title-when-global.test.mjs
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
const panelSrc = shimAim(readFileSync(join(js, 'ui/objectives-panel.js'), 'utf8'))
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'./modal-stack.js'").join(`'${dataUrl('export const openModalCount = () => 0;')}'`)
    .split("'./hud-lanes.js'").join(`'${dataUrl(readFileSync(join(js, 'ui/hud-lanes.js'), 'utf8'))}'`);
const { ObjectivesPanel } = await import(dataUrl(panelSrc));

const aims = () => [{ aimId: 'a', title: 'Restore', status: 'active', order: 0, tasks: [
    { taskId: 'backup', title: 'Choose a restore source', status: 'completed', type: 'manual',
      titleWhenGlobal: { backup_reinfected: 'Restore failed: reinfected (outage +5 days)' } },
    { taskId: 'plain', title: 'Another task', status: 'active', type: 'manual' }
] }];

function setup() {
    const handlers = {};
    window.gameState = { globalVariables: {} };
    window.eventDispatcher = { on: (n, f) => { (handlers[n] ||= []).push(f); } };
    const panel = Object.create(ObjectivesPanel.prototype);
    Object.assign(panel, { content: { innerHTML: '', querySelector: () => null }, aimCollapsed: {}, aimStatus: {},
        manager: { getActiveAims: () => aims() } });
    panel.escapeHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    return { panel, handlers };
}

test('without the global the task keeps its title', () => {
    const { panel } = setup();
    panel.render(aims());
    assert.match(panel.content.innerHTML, /Choose a restore source/);
    assert.doesNotMatch(panel.content.innerHTML, /Restore failed/);
});

test('with the global the row reads the new title, still completed, and another task is unchanged', () => {
    const { panel } = setup();
    window.gameState.globalVariables.backup_reinfected = true;
    panel.render(aims());
    const html = panel.content.innerHTML;
    assert.match(html, /Restore failed: reinfected \(outage \+5 days\)/);
    assert.doesNotMatch(html, /Choose a restore source/);
    assert.match(html, /task-completed/);
    assert.match(html, /Another task/);
});

test('the panel redraws when the named global changes', () => {
    const { panel, handlers } = setup();
    panel.render(aims());
    assert.equal(handlers['global_variable_changed:backup_reinfected']?.length, 1);
    window.gameState.globalVariables.backup_reinfected = true;
    handlers['global_variable_changed:backup_reinfected'][0]();
    assert.match(panel.content.innerHTML, /Restore failed/);
    panel.render(aims());
    assert.equal(handlers['global_variable_changed:backup_reinfected'].length, 1, 'subscribed once');
});

test('a malformed map is ignored', () => {
    const { panel } = setup();
    const a = aims(); a[0].tasks[0].titleWhenGlobal = 'nope';
    panel.render(a);
    assert.match(panel.content.innerHTML, /Choose a restore source/);
});

test('destroy() removes the title listeners', () => {
    const { panel, handlers } = setup();
    const off = [];
    window.eventDispatcher.off = (n, f) => off.push([n, f]);
    Object.assign(panel, { container: null, manager: { getActiveAims: () => aims(), removeListener: () => {} } });
    panel.render(aims());
    const fn = handlers['global_variable_changed:backup_reinfected'][0];
    panel.destroy();
    assert.deepEqual(off, [['global_variable_changed:backup_reinfected', fn]]);
    assert.equal(panel._titleWatched, null);
});

test('a render before the dispatcher exists subscribes on a later render', () => {
    const { panel, handlers } = setup();
    const real = window.eventDispatcher;
    window.eventDispatcher = undefined;
    panel.render(aims());
    window.eventDispatcher = real;
    panel.render(aims());
    assert.equal(handlers['global_variable_changed:backup_reinfected']?.length, 1);
});
