// Objectives: a task can be marked skipped (2026-10-04, sis01 tidy round F2).
// After a SEVER without sign-offs, sis01's two sign-off tasks could never be
// done and stayed open for the rest of the game. They must not be ticked
// (Hacktivity scores on completeness), so they are "skipped": greyed, struck,
// labelled, not counted as completed, and no longer blocking their aim, which
// completes with a gap. Triggered by a scenario `skipTask` eventMapping field
// or a `#skip_task:<id>` ink tag. The server agrees (Game#skip_task!,
// test/controllers/break_escape/reload_persistence_test.rb).
// Run with: node --test test/js/objectives-skip.test.mjs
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

function manager(saved = null, config = {}) {
    window.gameState = { globalVariables: {}, objectives: saved };
    window.breakEscapeConfig = config;
    alerts.length = 0;
    const m = new ObjectivesManager(dispatcher());
    m._doneToastGapMs = 0; // task toasts queue one at a time; no wait in tests
    m._retryDelaysMs = []; // no backoff or scene timer outlives a test (objective retry)
    m.initialize(scenario());
    return m;
}

function render(m) {
    const panel = Object.create(ObjectivesPanel.prototype);
    Object.assign(panel, { content: { innerHTML: '', querySelector: () => null },
                           aimCollapsed: {}, aimStatus: {}, manager: m });
    panel.escapeHtml = (s) => String(s);
    panel.render(m.getActiveAims());
    return panel.content.innerHTML;
}

test('a skipped task no longer blocks its aim, which completes and opens the next', async () => {
    const m = manager();
    await m.completeTask('confirm_panel');
    assert.equal(m.getAim('isolate').status, 'active', 'two sign-offs still open');

    await m.skipTask('ravi_signoff');
    await m.skipTask('david_signoff');

    assert.equal(m.getTask('ravi_signoff').status, 'skipped');
    assert.equal(m.getAim('isolate').status, 'completed', 'completes with a gap');
    assert.equal(m.getAim('restore').status, 'active', 'aimCompleted opens the next aim');
});

test('a skipped task is never shown as done; the panel greys, strikes and labels it', async () => {
    const m = manager();
    await m.completeTask('ravi_signoff');
    await m.skipTask('david_signoff');

    const html = render(m);
    assert.match(html, /task-completed" data-task-id="ravi_signoff"/);
    assert.match(html, /task-skipped" data-task-id="david_signoff"/);
    const row = html.slice(html.indexOf('data-task-id="david_signoff"'));
    assert.match(row.slice(0, row.indexOf('</div>')), /task-skipped-label">skipped</);
    assert.doesNotMatch(row.slice(0, row.indexOf('</div>')), /✓/);
});

test('a task skippedLabel replaces the default word; without it the word stays "skipped"', async () => {
    const m = manager();
    m.initialize([{ aimId: 'a', title: 'A', status: 'active', order: 0,
        tasks: [task('lost_one', { skippedLabel: 'lost' }), task('plain')] }]);
    await m.skipTask('lost_one');
    await m.skipTask('plain');
    const html = render(m);
    const row = (id) => { const r = html.slice(html.indexOf(`data-task-id="${id}"`)); return r.slice(0, r.indexOf('</div>')); };
    assert.match(row('lost_one'), /task-skipped-label">lost</);
    assert.match(row('plain'), /task-skipped-label">skipped</);
});

test('skipping leaves a completed task alone, and a second skip does nothing', async () => {
    const m = manager();
    await m.completeTask('ravi_signoff');
    await m.skipTask('ravi_signoff');
    assert.equal(m.getTask('ravi_signoff').status, 'completed');

    await m.skipTask('david_signoff');
    const at = m.getTask('david_signoff').skippedAt;
    await m.skipTask('david_signoff');
    assert.equal(m.getTask('david_signoff').skippedAt, at);
    assert.equal(m.getTask('nope'), null);
    await m.skipTask('nope'); // unknown id is ignored
});

test('a skipped task can still be completed later', async () => {
    const m = manager();
    await m.skipTask('ravi_signoff');
    await m.completeTask('ravi_signoff');
    assert.equal(m.getTask('ravi_signoff').status, 'completed');
});

test('reload: a skipped task comes back skipped and still lets the aim complete', async () => {
    const m = manager({
        aims: {},
        tasks: { ravi_signoff: { status: 'skipped', skippedAt: '2026-10-04T09:00:00Z' },
                 david_signoff: { status: 'skipped' } }
    });
    assert.equal(m.getTask('ravi_signoff').status, 'skipped');
    assert.equal(m.getTask('ravi_signoff').skippedAt, '2026-10-04T09:00:00Z');

    await m.completeTask('confirm_panel');
    assert.equal(m.getAim('isolate').status, 'completed');
});

test('the server records the skip; a refusal leaves the task open', async () => {
    const calls = [];
    globalThis.fetch = async (url, opts) => {
        calls.push([url, opts.method]);
        return { ok: true, json: async () => ({ success: true, status: 'skipped', missionConcluded: false }) };
    };
    const m = manager(null, { gameId: 42 });
    await m.skipTask('ravi_signoff');
    assert.deepEqual(calls, [['/break_escape/games/42/objectives/tasks/ravi_signoff/skip', 'POST']]);
    assert.equal(m.getTask('ravi_signoff').status, 'skipped');

    globalThis.fetch = async () => ({ ok: false, status: 422, json: async () => ({ success: false, error: 'Task not found' }) });
    await m.skipTask('david_signoff');
    assert.equal(m.getTask('david_signoff').status, 'active', 'not shown as skipped if the server did not record it');
    delete globalThis.fetch;
});

// Toast wording: the "closed" toast is an opt-in (scenario closedToastOnSkip, CA episodes) and
// only a skipped REQUIRED task triggers it. Everything else keeps the trophy toast and sound.
const sounds = [];
const alertCalls = [];
function withToastSpies(fn) {
    return async () => {
        sounds.length = 0; alertCalls.length = 0;
        window.playUISound = (n) => { if (n === 'objective_complete') sounds.push(n); };
        const orig = window.gameAlert;
        window.gameAlert = (msg, kind, title, ms, opts) => { alerts.push(`${title}: ${msg}`); alertCalls.push({ msg, kind, title, opts }); };
        try { await fn(); } finally {
            window.gameAlert = orig; delete window.playUISound; delete window.gameScenario; delete window.objectivesPanel;
        }
    };
}
// A lone toast, or one line of a batch: objective updates raised in one run show as one toast
// (P plan section 2), with one chime for the batch.
const closedShown = (aim) => alertCalls.some((c) => (c.title === 'Objective Closed' && c.msg === aim)
    || String(c.msg).split('\n').includes(`Objective Closed: ${aim}`));
const trophyShown = () => alertCalls.some((c) => c.title === 'Objective Complete!' || /^🏆 /m.test(String(c.msg)));
async function closeIsolateWithSkip(m) {
    await m.completeTask('ravi_signoff');
    await m.completeTask('confirm_panel');
    await m.skipTask('david_signoff');
    for (let i = 0; i < 8; i++) await new Promise((r) => setTimeout(r, 0));   // the queued task toasts
    assert.equal(m.getAim('isolate').status, 'completed', 'the aim still closes, with a gap');
}

test('(a) opted-in scenario, required task skipped: "Objective Closed", no trophy, no sound', withToastSpies(async () => {
    window.gameScenario = { closedToastOnSkip: true };
    await closeIsolateWithSkip(manager());
    assert.ok(!alerts.some((a) => /Objective Complete!/.test(a)), `no complete toast: ${JSON.stringify(alerts)}`);
    assert.ok(closedShown('Authorise Network Isolation'), JSON.stringify(alerts));
    assert.equal(sounds.length, 2, 'only the two task completions chime, the aim adds none');
    assert.ok(alertCalls.every((c) => !/🏆/.test(c.msg)), 'no trophy line');
}));

test('(a2) opted-in scenario, every task completed: still the trophy toast and sound', withToastSpies(async () => {
    window.gameScenario = { closedToastOnSkip: true };
    const m = manager();
    await m.completeTask('ravi_signoff');
    await m.completeTask('david_signoff');
    await m.completeTask('confirm_panel');
    for (let i = 0; i < 8; i++) await new Promise((r) => setTimeout(r, 0));   // the queued task toasts
    assert.ok(trophyShown(), JSON.stringify(alerts));
    assert.equal(sounds.length, 3, 'two task chimes, then one for the last task batched with its aim');
}));

test('(b) opted-in scenario, only an OPTIONAL task skipped: "Objective Complete!"', withToastSpies(async () => {
    window.gameScenario = { closedToastOnSkip: true };
    window.gameState = { globalVariables: {}, objectives: null };
    window.breakEscapeConfig = {};
    alerts.length = 0;
    const m = new ObjectivesManager(dispatcher());
    m._retryDelaysMs = []; // no backoff or scene timer outlives a test (objective retry)
    m.initialize([{ aimId: 'opt', title: 'Optional Console', status: 'active', order: 0,
                    tasks: [task('main_a'), task('side_b', { optional: true })] }]);
    await m.completeTask('main_a');
    await m.skipTask('side_b');
    for (let i = 0; i < 8; i++) await new Promise((r) => setTimeout(r, 0));   // the queued task toasts
    assert.equal(m.getAim('opt').status, 'completed');
    assert.ok(trophyShown(), JSON.stringify(alerts));
    assert.ok(!alerts.some((a) => /Objective Closed/.test(a)), JSON.stringify(alerts));
    assert.equal(sounds.length, 1, 'the task and its aim are one batch: one chime');
}));

test('(b2) opted-in scenario, an aim whose tasks are ALL optional closes with a skip: "Objective Closed"', withToastSpies(async () => {
    window.gameScenario = { closedToastOnSkip: true };
    window.gameState = { globalVariables: {}, objectives: null };
    window.breakEscapeConfig = {};
    alerts.length = 0;
    const m = new ObjectivesManager(dispatcher());
    m._retryDelaysMs = []; // no backoff or scene timer outlives a test (objective retry)
    m.initialize([{ aimId: 'photo', title: 'Team photo', status: 'active', order: 0,
                    tasks: [task('look', { optional: true })] }]);
    await m.skipTask('look');
    for (let i = 0; i < 8; i++) await new Promise((r) => setTimeout(r, 0));   // the queued task toasts
    assert.equal(m.getAim('photo').status, 'completed');
    assert.ok(alerts.some((a) => /^Objective Closed: Team photo$/.test(a)), JSON.stringify(alerts));
    assert.equal(sounds.length, 0);
}));

test('(c) scenario without the opt-in, required task skipped: "Objective Complete!"', withToastSpies(async () => {
    window.gameScenario = {};
    await closeIsolateWithSkip(manager());
    assert.ok(trophyShown(), JSON.stringify(alerts));
    assert.ok(!alerts.some((a) => /Objective Closed/.test(a)), JSON.stringify(alerts));
    assert.equal(sounds.length, 3, 'two task chimes plus the aim chime');
}));

test('(c2) scenario without the opt-in, aim closed purely by skip: "Objective Closed", no trophy, no sound', withToastSpies(async () => {
    window.gameScenario = {};
    window.gameState = { globalVariables: {}, objectives: null };
    window.breakEscapeConfig = {};
    alerts.length = 0;
    const m = new ObjectivesManager(dispatcher());
    m._retryDelaysMs = []; // no backoff or scene timer outlives a test (objective retry)
    m.initialize([{ aimId: 'esd', title: 'Shut Down Hall 1', status: 'active', order: 0,
                    tasks: [task('press_esd')] }]);
    await m.skipTask('press_esd');
    for (let i = 0; i < 8; i++) await new Promise((r) => setTimeout(r, 0));   // the queued task toasts
    assert.equal(m.getAim('esd').status, 'completed');
    assert.ok(alerts.some((a) => /^Objective Closed: Shut Down Hall 1$/.test(a)), JSON.stringify(alerts));
    assert.ok(!alerts.some((a) => /Objective Complete!/.test(a)), JSON.stringify(alerts));
    assert.ok(alertCalls.every((c) => !/🏆/.test(c.msg)), 'no trophy line');
    assert.equal(sounds.length, 0, 'no completion sound');
}));

test('(d) phone path: opted-in skip shows "Aim closed: <title>", info style, no sound', withToastSpies(async () => {
    window.gameScenario = { closedToastOnSkip: true };
    const folded = [];
    window.objectivesPanel = { foldToast: (t, msg) => { folded.push([t, msg]); return true; } };
    await closeIsolateWithSkip(manager());
    assert.ok(folded.some(([t]) => t === 'Aim closed'), JSON.stringify(folded));
    const line = alertCalls.find((c) => /Aim closed: Authorise Network Isolation/.test(c.msg));
    assert.ok(line, JSON.stringify(alertCalls));
    assert.equal(line.kind, 'info');
    assert.ok(alertCalls.every((c) => !/🏆/.test(c.msg)), 'no trophy line');
    assert.equal(sounds.length, 2, 'task chimes only');
}));
