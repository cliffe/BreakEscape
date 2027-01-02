// lostWhenGlobal: an optional task the story has put out of reach shows as lost ("Too late", or the
// mission's own short phrase) while its global is truthy and the task is still active. The panel row
// is struck through like a skipped task, the pill and its count treat it as not to do, and the ending
// warning leaves it out. The status stays active (so the final summary counts it as not done), nothing
// is posted, and a completed task shows its tick whether it was done before or after. A task lost during
// play raises one toast, and a finished aim holding one stays open.
// Run with: node test/js/objectives-lost-when-global.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';
import { shimAim } from './helpers/aim-shim.mjs';
import { makeHarness, task as harnessTask, aimOf, tick } from './helpers/objectives-retry-harness.mjs';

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
const { taskLostPhrase, LOST_DEFAULT_PHRASE } = await import(pathToFileURL(join(js, 'utils/aim-closed-by-skip.js')).href);
const E = await import(pathToFileURL(join(js, 'systems/ending-check.js')).href);
const { ObjectivesManager } = await import(dataUrl(shimAim(readFileSync(join(js, 'systems/objectives-manager.js'), 'utf8'))
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)));

// One aim: a required task, an optional task that can be lost, and a second optional task with its own phrase
const aims = (over = {}) => [{ aimId: 'a', title: 'Stop the leak', status: 'active', order: 0, tasks: [
    { taskId: 'main', title: 'Find the leak', status: 'active', type: 'manual' },
    { taskId: 'side', title: 'Warn the night guard', status: 'active', type: 'manual', optional: true,
      lostWhenGlobal: { guard_gone: '' }, ...(over.side || {}) },
    { taskId: 'own', title: 'Save the backup tape', status: 'active', type: 'manual', optional: true,
      lostWhenGlobal: { tape_burnt: 'Burnt' }, ...(over.own || {}) },
] }];

function setup(globals = {}) {
    const handlers = {};
    window.gameState = { globalVariables: { ...globals } };
    window.eventDispatcher = { on: (n, f) => { (handlers[n] ||= []).push(f); } };
    const panel = Object.create(ObjectivesPanel.prototype);
    Object.assign(panel, { content: { innerHTML: '', querySelector: () => null }, aimCollapsed: {}, aimStatus: {},
        manager: { getActiveAims: () => aims() } });
    panel.escapeHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    return { panel, handlers };
}
const row = (html, id) => (html.match(new RegExp(`<div class="objective-task[^"]*" data-task-id="${id}">[\\s\\S]*?</div>`)) || [''])[0];

test('without the global the optional task is an ordinary open row', () => {
    const { panel } = setup();
    panel.render(aims());
    const r = row(panel.content.innerHTML, 'side');
    assert.match(r, /task-active/);
    assert.doesNotMatch(r, /task-lost|Too late/);
});

test('global turns true with the task open: struck through, "Too late", status unchanged', () => {
    const { panel, handlers } = setup();
    const list = aims();
    panel.manager.getActiveAims = () => list;
    panel.render(list);
    assert.equal(handlers['global_variable_changed:guard_gone']?.length, 1, 'the panel watches the global');
    window.gameState.globalVariables.guard_gone = true;
    handlers['global_variable_changed:guard_gone'][0]();
    const r = row(panel.content.innerHTML, 'side');
    assert.match(r, /task-skipped task-lost/);
    assert.match(r, /task-icon">–</);
    assert.match(r, /<span class="task-skipped-label">Too late<\/span>/);
    assert.equal(list[0].tasks[1].status, 'active', 'display only: the status is not changed');
    assert.equal(LOST_DEFAULT_PHRASE, 'Too late');
});

test('a mission can give its own short phrase', () => {
    const { panel } = setup({ tape_burnt: true });
    panel.render(aims());
    assert.match(row(panel.content.innerHTML, 'own'), /<span class="task-skipped-label">Burnt<\/span>/);
    assert.match(row(panel.content.innerHTML, 'side'), /task-active/, 'the other task has its own global');
});

test('already done before the global turns true: the tick wins', () => {
    const { panel } = setup({ guard_gone: true });
    panel.render(aims({ side: { status: 'completed' } }));
    const r = row(panel.content.innerHTML, 'side');
    assert.match(r, /task-completed/);
    assert.doesNotMatch(r, /task-lost|Too late/);
});

test('done after the mark showed: the tick replaces it', () => {
    const { panel } = setup({ guard_gone: true });
    panel.render(aims());
    assert.match(row(panel.content.innerHTML, 'side'), /Too late/);
    panel.render(aims({ side: { status: 'completed' } }));
    const r = row(panel.content.innerHTML, 'side');
    assert.match(r, /task-completed/);
    assert.doesNotMatch(r, /Too late/);
    // a task being sent is not lost either
    panel.render(aims({ side: { status: 'completing' } }));
    assert.doesNotMatch(row(panel.content.innerHTML, 'side'), /Too late/);
});

test('after a resume: a fresh panel with the saved global draws the mark at once, and a done task its tick', () => {
    const { panel } = setup({ guard_gone: true, tape_burnt: true });
    panel.render(aims({ own: { status: 'completed' } }));
    const html = panel.content.innerHTML;
    assert.match(row(html, 'side'), /Too late/);
    assert.match(row(html, 'own'), /task-completed/);
    assert.doesNotMatch(row(html, 'own'), /Burnt/);
});

test('the pill leaves a lost task out of both numbers and never names it as the next step', () => {
    window.gameState = { globalVariables: { guard_gone: true } };
    const list = aims({ own: { status: 'completed' } });
    list[0].tasks[0].status = 'completed';   // the required task is done: only the lost one is left open
    assert.deepEqual(ObjectivesPanel.pillSummary(list), { title: 'Stop the leak', done: 2, total: 2 });
    assert.equal(ObjectivesPanel.nextTaskTitle(list), '');
    window.gameState = { globalVariables: {} };
    assert.deepEqual(ObjectivesPanel.pillSummary(list), { title: 'Stop the leak', done: 2, total: 3 });
    assert.equal(ObjectivesPanel.nextTaskTitle(list), 'Warn the night guard');
});

test('the pill passes over an aim whose only open task is lost', () => {
    window.gameState = { globalVariables: { guard_gone: true } };
    const list = [
        { aimId: 'side_aim', title: 'Side errand', status: 'active', order: 0, optional: true, tasks: [
            { taskId: 's', title: 'Warn the night guard', status: 'active', type: 'manual', lostWhenGlobal: { guard_gone: '' } }] },
        { aimId: 'main_aim', title: 'Main', status: 'active', order: 1, tasks: [
            { taskId: 'm', title: 'Optional extra', status: 'active', type: 'manual', optional: true }] },
    ];
    assert.equal(ObjectivesPanel.pillAim(list).aimId, 'main_aim');
});

test('an aim with every task left lost has no count in the pill or the header', () => {
    window.gameState = { globalVariables: { guard_gone: true, tape_burnt: true } };
    const list = aims();
    list[0].tasks.shift();   // only the two losable tasks are left
    assert.deepEqual(ObjectivesPanel.pillSummary(list), { title: 'Stop the leak', done: 0, total: 0 });

    const el = () => ({ textContent: '', hidden: false });
    const count = el(), text = el(), header = { title: '' };
    const summary = { querySelector: (s) => (s === '.objectives-pill-count' ? count : text), setAttribute() {} };
    const panel = Object.assign(Object.create(ObjectivesPanel.prototype), {
        _ensureBeatSub() {},
        container: { querySelector: (s) => (s === '.objectives-header' ? header : summary) },
    });
    panel.updatePill(list);
    assert.equal(count.textContent, '');
    assert.equal(count.hidden, true);
    assert.equal(header.title, 'Stop the leak');
});

// Two aims with nothing to do now: the first all done or lost, the second still has a locked task
const spentAim = (status = 'active') => ({ aimId: 'spent', title: 'Side errand', status: 'active', order: 0, tasks: [
    { taskId: 'd', title: 'Done', status: 'completed', type: 'manual', optional: true },
    { taskId: 's', title: 'Warn the night guard', status, type: 'manual', optional: true, lostWhenGlobal: { guard_gone: '' } }] });
const waitingAim = { aimId: 'wait', title: 'Wait for the call', status: 'active', order: 1, tasks: [
    { taskId: 'l', title: 'Later', status: 'locked', type: 'manual' }] };

test('the last fallback passes over an aim whose tasks are all done or lost', () => {
    window.gameState = { globalVariables: { guard_gone: true } };
    assert.equal(ObjectivesPanel.pillAim([spentAim(), waitingAim]).aimId, 'wait');
    assert.equal(ObjectivesPanel.pillAim([spentAim('skipped'), waitingAim]).aimId, 'wait');
});

test('a spent aim is still named when it is the only active one', () => {
    window.gameState = { globalVariables: { guard_gone: true } };
    assert.equal(ObjectivesPanel.pillAim([spentAim(), { ...waitingAim, status: 'locked' }]).aimId, 'spent');
});

test('an HTML phrase is drawn as text by the real escapeHtml', () => {
    const phrase = '<img src=x onerror=alert(1)> & "gone"';
    const { panel } = setup({ guard_gone: true });
    delete panel.escapeHtml;   // the prototype's own, over a real DOM
    const before = globalThis.document;
    const dom = new JSDOM('');
    globalThis.document = dom.window.document;
    try {
        panel.render(aims({ side: { lostWhenGlobal: { guard_gone: phrase } } }));
    } finally {
        globalThis.document = before;
    }
    const drawn = new JSDOM(panel.content.innerHTML).window.document;
    assert.equal(drawn.querySelector('img'), null);
    assert.equal(drawn.querySelector('[data-task-id="side"] .task-skipped-label').textContent, phrase);
});

test('a required task carrying the field is never marked (the validator errors on it too)', () => {
    window.gameState = { globalVariables: { guard_gone: true } };
    const t = { taskId: 'r', title: 'R', status: 'active', lostWhenGlobal: { guard_gone: '' } };
    assert.equal(taskLostPhrase(t, { optional: false }), '');
    assert.equal(taskLostPhrase(t, { optional: true }), 'Too late', 'a task of an optional aim counts as optional');
});

test('the ending warning leaves a lost task out; the panel and the warning agree on every case', () => {
    const cases = [
        [{ guard_gone: true }, aims()],
        [{}, aims()],
        [{ guard_gone: true, tape_burnt: true }, aims({ own: { status: 'completed' } })],
        [{ tape_burnt: 1 }, aims({ own: { lostWhenGlobal: { tape_burnt: '  ' } } })],
        [{ guard_gone: true }, aims({ side: { lostWhenGlobal: 'guard_gone' } })],
        [{ guard_gone: true }, aims({ side: { optional: false } })],
    ];
    for (const [globals, list] of cases) {
        window.gameState = { globalVariables: globals };
        for (const t of list[0].tasks) assert.equal(E.lostTaskPhrase(t, list[0]), taskLostPhrase(t, list[0]), `${t.taskId} ${JSON.stringify(globals)}`);
    }
    window.gameState = { globalVariables: { guard_gone: true } };
    const ids = E.openOptionalObjectives({ getActiveAims: () => aims() }).map((o) => o.taskId);
    assert.deepEqual(ids, ['own'], 'the lost task is left out, the other open optional one stays');
    window.gameState = { globalVariables: {} };
    assert.deepEqual(E.openOptionalObjectives({ getActiveAims: () => aims() }).map((o) => o.taskId), ['side', 'own']);
});

test('the score is the same with and without the mark: nothing posted, statuses unchanged', async () => {
    const tasks = () => [
        harnessTask('custom', 'main'),
        harnessTask('custom', 'side', { optional: true, lostWhenGlobal: { guard_gone: '' } }),
    ];
    const snapshot = async (globals) => {
        const h = makeHarness(() => ({ success: true }), { aims: [aimOf(tasks())], globals });
        h.emit('global_variable_changed:guard_gone', { name: 'guard_gone', value: true });
        h.emit('global_variable_changed', { name: 'guard_gone', value: true });
        await tick(30);
        const state = h.m.getActiveAims().map((a) => ({ aim: a.aimId, status: a.status,
            tasks: a.tasks.map((t) => [t.taskId, t.status]) }));
        const out = { posts: h.posts.slice(), state };
        h.stop();
        return out;
    };
    const marked = await snapshot({ guard_gone: true });
    const plain = await snapshot({});
    assert.deepEqual(marked.posts, [], 'no request to the server');
    assert.deepEqual(marked, plain, 'the same task and aim statuses, so the server counts the same score');
    assert.deepEqual(marked.state[0].tasks, [['main', 'active'], ['side', 'active']],
        'the lost task stays active, so the final summary shows it as not done');
});

// ---- The player is told: toast, and a finished aim that stays open ----

const PLAYING = () => Date.now() - 60000;   // game_loaded long ago

// A panel over a live list, its manager recording the lost toasts
function live(globals = {}, list = aims(), loadedAt = PLAYING()) {
    const s = setup(globals);
    const said = [];
    window.gameLoadedAt = loadedAt;
    s.panel.manager = { getActiveAims: () => list, showTaskLostNotification: (t, p) => said.push([t.taskId, p]) };
    const flip = (name) => {
        window.gameState.globalVariables[name] = true;
        (s.handlers[`global_variable_changed:${name}`] || []).forEach((f) => f());
    };
    s.panel.render(list);
    return { ...s, list, said, flip, draw: () => s.panel.render(list) };
}

test('lost during play: said once, however often the panel redraws', () => {
    const l = live();
    l.flip('guard_gone');
    l.draw();
    l.flip('guard_gone');
    assert.deepEqual(l.said, [['side', 'Too late']]);
});

test('no toast on a first draw: a reload or resume with the global saved', () => {
    const l = live({ guard_gone: true, tape_burnt: true });
    l.draw();
    assert.deepEqual(l.said, []);
});

test('no toast for a global that arrives by event just after load, or before game_loaded', () => {
    for (const at of [Date.now(), null]) {   // null: not emitted yet
        const l = live({}, aims(), at);
        l.flip('guard_gone');
        window.gameLoadedAt = PLAYING();
        l.draw();
        assert.deepEqual(l.said, [], String(at));
    }
});

test('no toast for a task completed, locked or required; none when a locked one unlocks already lost', () => {
    for (const side of [{ status: 'completed' }, { status: 'locked' }, { optional: false }]) {
        const l = live({}, aims({ side }));
        l.flip('guard_gone');
        assert.deepEqual(l.said, [], JSON.stringify(side));
    }
    const l = live({ guard_gone: true }, aims({ side: { status: 'locked' } }));
    l.list[0].tasks[1].status = 'active';
    l.draw();
    assert.deepEqual(l.said, []);
});

const doneAim = () => {
    const list = aims();
    list[0].status = 'completed';
    list[0].tasks[0].status = 'completed';
    return list;
};

test('a finished aim holding a lost task is not folded on a first draw, and keeps its tick', () => {
    const l = live({ guard_gone: true }, doneAim());
    assert.equal(l.panel.aimCollapsed.a, false);
    assert.match(l.panel.content.innerHTML, /class="objective-aim aim-completed" /);
    assert.match(l.panel.content.innerHTML, /<span class="aim-icon">✓<\/span>/);
});

test('an aim that completes with a lost task is not folded', () => {
    const l = live();
    l.flip('guard_gone');
    l.list[0].status = 'completed';
    l.draw();
    assert.equal(l.panel.aimCollapsed.a, false);
});

test('a folded finished aim opens once when a task in it is lost, then stays as the player leaves it', () => {
    const l = live({}, doneAim());
    assert.equal(l.panel.aimCollapsed.a, true);
    l.flip('guard_gone');
    assert.equal(l.panel.aimCollapsed.a, false);
    l.panel.aimCollapsed.a = true;   // folded by hand
    l.draw();
    assert.equal(l.panel.aimCollapsed.a, true);
    assert.match(l.panel.content.innerHTML, /aim-completed aim-collapsed/);
});

test('an active aim folded by hand stays folded through the loss and the completion', () => {
    const l = live();
    l.panel.aimCollapsed.a = true;
    l.flip('guard_gone');
    l.list[0].status = 'completed';
    l.draw();
    assert.equal(l.panel.aimCollapsed.a, true);
});

// A real manager over recorded alerts and chimes
function toasts(foldToast = null) {
    const alerts = [], chimes = [];
    window.gameScenario = {};
    window.gameState = { globalVariables: { guard_gone: true, tape_burnt: true } };
    window.gameAlert = (...a) => { alerts.push(a); };
    window.playUISound = (n) => chimes.push(n);
    window.objectivesPanel = foldToast ? { foldToast } : null;
    const m = new ObjectivesManager({ on() {}, off() {}, emit() {} });
    const list = aims();
    m.aimIndex.a = list[0];
    list[0].tasks.forEach((t) => { t.aimId = 'a'; });
    return { m, alerts, chimes, tasks: list[0].tasks, aim: list[0] };
}

test('desktop: one plain info toast, the phrase over the task title, no chime, once', async () => {
    const t = toasts();
    t.m.showTaskLostNotification(t.tasks[1], 'Too late');
    await tick();
    t.m.showTaskLostNotification(t.tasks[1], 'Too late');
    await tick();
    assert.equal(t.alerts.length, 1);
    assert.deepEqual(t.alerts[0].slice(0, 3), ['Warn the night guard', 'info', 'Too late']);
    assert.deepEqual(t.chimes, []);
});

test('two lost together make one toast naming both', async () => {
    const t = toasts();
    t.m.showTaskLostNotification(t.tasks[1], 'Too late');
    t.m.showTaskLostNotification(t.tasks[2], 'Burnt');
    await tick();
    assert.equal(t.alerts.length, 1);
    assert.equal(t.alerts[0][0], 'Too late: Warn the night guard\nBurnt: Save the backup tape');
    assert.deepEqual(t.alerts[0].slice(1, 3), ['info', '2 updates']);
    assert.deepEqual(t.chimes, []);
});

test('two lost together with the same phrase say it once, as the title', async () => {
    const t = toasts();
    t.m.showTaskLostNotification(t.tasks[1], 'Too late');
    t.m.showTaskLostNotification(t.tasks[2], 'Too late');
    await tick();
    assert.equal(t.alerts.length, 1);
    assert.deepEqual(t.alerts[0].slice(0, 3), ['Warn the night guard\nSave the backup tape', 'info', 'Too late']);
});

test('a lost task and a finished aim make one toast, in the order raised', async () => {
    const t = toasts();
    t.m.showTaskLostNotification(t.tasks[1], 'Too late');
    t.m.showAimCompleteNotification(t.aim);
    await tick();
    assert.equal(t.alerts.length, 1);
    assert.equal(t.alerts[0][0], 'Too late: Warn the night guard\n🏆 Stop the leak');
});

test('completed in the same run as the loss: nothing is said', async () => {
    const t = toasts();
    t.m.showTaskLostNotification(t.tasks[1], 'Too late');
    t.tasks[1].status = 'completing';
    await tick();
    assert.deepEqual(t.alerts, []);
});

test('phone: the pill blinks and a brief line reads "Too late: <title>"', async () => {
    const folds = [];
    const t = toasts((title, text) => { folds.push([title, text]); return true; });
    t.m.showTaskLostNotification(t.tasks[1], 'Too late');
    await tick();
    assert.deepEqual(folds, [['Too late', 'Warn the night guard']]);
    assert.deepEqual(t.alerts, [['Too late: Warn the night guard', 'info', '', 5000, { brief: true, overEpisode: true }]]);
    assert.deepEqual(t.chimes, []);
});

// ---- Real manager and real panel together ----

function wired({ phone = false } = {}) {
    const h = makeHarness(() => ({ success: true }), { aims: aims() });
    const chimes = [], folds = [];
    window.gameLoadedAt = PLAYING();
    window.playUISound = (n) => chimes.push(n);
    const panel = Object.create(ObjectivesPanel.prototype);
    Object.assign(panel, { content: { innerHTML: '', querySelector: () => null }, aimCollapsed: {}, aimStatus: {}, manager: h.m });
    panel.escapeHtml = (s) => String(s);
    panel.foldToast = (title) => { folds.push(title); return phone; };
    window.objectivesPanel = panel;
    h.m.addListener((list) => panel.render(list));
    panel.render(h.m.getActiveAims());
    const set = (name, value) => {
        window.gameState.globalVariables[name] = value;
        h.emit(`global_variable_changed:${name}`, { name, value });
    };
    const lostLines = () => h.alerts.filter((a) => /Too late/.test(`${a[0]} ${a[2]}`));
    return { ...h, panel, chimes, set, lostLines };
}

test('real manager and panel: lost, then the aim completes at once: told, and the aim stays open', async () => {
    for (const phone of [false, true]) {
        const w = wired({ phone });
        w.set('guard_gone', true);
        await w.m.completeTask('main');
        await tick(30);
        assert.equal(w.m.aimIndex.a.status, 'completed');
        assert.equal(w.panel.aimCollapsed.a, false);
        assert.match(row(w.panel.content.innerHTML, 'side'), /Too late/);
        assert.equal(w.lostLines().length, 1, `phone ${phone}`);
        assert.ok(w.alerts.indexOf(w.lostLines()[0]) === 0, 'raised first, shown first');
        w.stop();
    }
});

test('real manager and panel: a global going false then true again stays silent', async () => {
    for (const phone of [false, true]) {
        const w = wired({ phone });
        for (const value of [true, false, true]) {
            w.set('guard_gone', value);
            await tick(10);
        }
        assert.equal(w.lostLines().length, 1, `phone ${phone}`);
        w.stop();
    }
});

test('real manager and panel: the event that loses a task also completes it: no "Too late"', async () => {
    for (const phone of [false, true]) {
        const w = wired({ phone });
        // Registered after the panel's own listener, as a mapping may be: the panel sees the loss first
        w.dispatcher.on('global_variable_changed:guard_gone', () => { w.m.completeTask('side'); });
        w.set('guard_gone', true);
        await tick(30);
        assert.equal(w.m.taskIndex.side.status, 'completed');
        assert.deepEqual(w.lostLines(), [], `phone ${phone}`);
        w.stop();
    }
});

test('phone: a toast raised straight after the loss shows after the "Too late" line', () => {
    const t = toasts(() => true);
    t.m.showTaskLostNotification(t.tasks[1], 'Too late');
    t.m.showAimCompleteNotification(t.aim);
    assert.deepEqual(t.alerts.map((a) => a[0]), ['Too late: Warn the night guard', '🏆 Stop the leak']);
});
