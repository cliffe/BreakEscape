// lostWhenGlobal: an optional task the story has put out of reach shows as lost ("Too late", or the
// mission's own short phrase) while its global is truthy and the task is still active. The panel row
// is struck through like a skipped task, the pill and its count treat it as not to do, and the ending
// warning leaves it out. Display only: the status stays active (so the final summary counts it as not
// done), nothing is posted, and a completed task shows its tick whether it was done before or after.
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
