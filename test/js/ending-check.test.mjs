// The ending warning (systems/ending-check.js): before a story's ending fires, the player is
// told which optional objectives are still open and can end now or keep going.
// Covers: which objectives count (visible, optional, open); the opt-out and the replay skip;
// the modal's words and buttons; the answer being remembered; a held ending (panel button,
// ending by itself); the ink tag `# ending_check`; the aim route in the objectives manager;
// the credits route in scenario-music-events.js.
// Real sources run in jsdom. Run with: node --test test/js/ending-check.test.mjs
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
    'ui/objectives-panel.js', 'ui/modal-stack.js', 'ui/hud-lanes.js', 'utils/room-display-name.js', 'utils/global-condition.js', 'utils/parse-literal.js', 'utils/portrait-variants.js',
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
const { ObjectivesPanel } = await imp('ui/objectives-panel.js');
const { processGameActionTags } = await imp('minigames/helpers/chat-helpers.js');

const task = (taskId, title, extra = {}) => ({ taskId, title, type: 'custom', status: 'active', ...extra });
const aim = (aimId, tasks, extra = {}) => ({ aimId, title: aimId, status: 'active', order: 0, tasks, ...extra });

function manager(aims) {
    const m = new ObjectivesManager({ on() {}, emit() {} });
    m.initialize(JSON.parse(JSON.stringify(aims)));
    return m;
}

const SCENARIO = [
    aim('main', [task('a', 'Do the work'), task('opt1', 'Find the spare key', { optional: true }),
        task('opt2', 'Read the notice', { optional: true }), task('opt_locked', 'A hidden extra', { optional: true, status: 'locked' })]),
    aim('later', [task('opt_hidden', 'Not unlocked yet', { optional: true })], { status: 'locked' }),
    aim('end', [task('final', 'File your debrief')], { missionConclusion: true })
];

const overlay = () => document.getElementById(E.ENDING_CHECK_ID);
const click = (id) => document.getElementById(id).click();
const key = (k) => window.dispatchEvent(new window.KeyboardEvent('keydown', { key: k, bubbles: true }));
const tick = () => new Promise((r) => setTimeout(r, 0));

test.beforeEach(() => {
    E._resetEndingCheck();
    window.breakEscapeConfig = {};
    window.player = { disableMovement: false };
    window.objectivesManager = manager(SCENARIO);
});

test('openOptionalObjectives counts the open tasks of an optional aim, required-looking or not', () => {
    window.objectivesManager = manager([
        aim('main', [task('a', 'Do the work')]),
        aim('extra', [task('wifi', 'Harvest something with the rogue AP')], { optional: true })
    ]);
    assert.deepEqual(E.openOptionalObjectives(window.objectivesManager).map((o) => o.taskId), ['wifi']);
    window.objectivesManager.taskIndex.wifi.status = 'completed';
    assert.deepEqual(E.openOptionalObjectives(window.objectivesManager), []);
});

test('openOptionalObjectives lists visible, open, optional tasks only', () => {
    const open = E.openOptionalObjectives(window.objectivesManager);
    assert.deepEqual(open.map((o) => o.taskId), ['opt1', 'opt2']);
    assert.deepEqual(open.map((o) => o.title), ['Find the spare key', 'Read the notice']);
    window.objectivesManager.taskIndex.opt1.status = 'completed';
    window.objectivesManager.taskIndex.opt2.status = 'skipped';
    assert.deepEqual(E.openOptionalObjectives(window.objectivesManager), []);
});

test('openOptionalObjectives honours titleWhenGlobal so the warning matches the panel', () => {
    window.objectivesManager = manager([
        aim('main', [task('talk_to_dr_halloran', 'Interview Dr Halloran (Chief Scientist)', {
            optional: true,
            titleWhenGlobal: { halloran_accused: 'Apologise to Dr Halloran' }
        })])
    ]);
    window.gameState.globalVariables = {};
    assert.deepEqual(E.openOptionalObjectives(window.objectivesManager).map((o) => o.title),
        ['Interview Dr Halloran (Chief Scientist)']);
    window.gameState.globalVariables = { halloran_accused: true };
    assert.deepEqual(E.openOptionalObjectives(window.objectivesManager).map((o) => o.title),
        ['Apologise to Dr Halloran']);
});

test('the warning is off with endingCheck false or on a replayed ending', async () => {
    assert.equal(E.endingCheckEnabled({}), true);
    assert.equal(E.endingCheckEnabled({ endingCheck: false }), false);
    assert.equal(E.endingCheckEnabled({ missionConcludedAt: '2026-10-31T10:00:00Z' }), false);
    window.breakEscapeConfig = { endingCheck: false };
    assert.equal(await E.confirmEnding({ reason: 'credits' }), true);
    assert.equal(overlay(), null);
    window.breakEscapeConfig = { missionConcludedAt: '2026-10-31T10:00:00Z' };
    assert.equal(await E.confirmEnding({ reason: 'credits' }), true);
    assert.equal(overlay(), null);
});

test('no modal when nothing optional is open', async () => {
    window.objectivesManager = manager([aim('main', [task('a', 'Do the work')])]);
    assert.equal(E.endingNeedsAnswer(), false);
    assert.equal(await E.confirmEnding(), true);
    assert.equal(overlay(), null);
});

test('the modal is a framed dialog: title inside the frame, an X that keeps going, focus inside, no inline styling', async () => {
    const answer = E.confirmEnding({ reason: 'credits' });
    const o = overlay();
    const dialog = o.querySelector('.game-confirm-dialog');
    assert.ok(dialog, 'uses the shared confirm/display dialog frame');
    assert.equal(o.getAttribute('style'), null, 'overlay has no inline style');
    assert.ok(dialog.contains(o.querySelector('#ending-check-title')), 'title is inside the frame');
    assert.ok(dialog.contains(o.querySelector('#ending-check-keep')) && dialog.contains(o.querySelector('#ending-check-end')));
    const x = o.querySelector('#ending-check-close');
    assert.ok(x && x.classList.contains('game-modal-close') && dialog.contains(x), 'X in the frame');
    assert.equal(x.getAttribute('aria-label'), 'Keep going');
    assert.ok(dialog.contains(document.activeElement), 'focus is inside the dialog');
    x.click();
    assert.equal(await answer, false);
    assert.equal(overlay(), null);
    assert.equal(window.player.disableMovement, false);
});

test('the modal names what is open, and Keep going resolves false', async () => {
    const answer = E.confirmEnding({ reason: 'credits' });
    assert.ok(overlay());
    assert.match(overlay().querySelector('.ending-check-intro').textContent, /^The mission can end now\. 2 optional objectives are still open:$/);
    assert.deepEqual([...overlay().querySelectorAll('li')].map((li) => li.textContent), ['Find the spare key', 'Read the notice']);
    assert.deepEqual([...overlay().querySelectorAll('.ending-check-buttons button')].map((b) => b.textContent), ['Keep going', 'End the mission now']);
    assert.equal(window.player.disableMovement, true);
    click('ending-check-keep');
    assert.equal(await answer, false);
    assert.equal(overlay(), null);
    assert.equal(window.player.disableMovement, false);
});

test('opening a long list brings the first new line to the top of the scrolling part', async () => {
    const tasks = [task('a', 'Do the work')];
    for (let i = 0; i < 8; i++) tasks.push(task(`o${i}`, `Extra ${i}`, { optional: true }));
    window.objectivesManager = manager([aim('main', tasks)]);
    const answer = E.confirmEnding({ reason: 'credits' });
    const content = overlay().querySelector('.ending-check-content');
    const firstNew = overlay().querySelectorAll('li')[E.LIST_VISIBLE];
    content.getBoundingClientRect = () => ({ top: 40 });
    firstNew.getBoundingClientRect = () => ({ top: 190 });
    const more = document.getElementById('ending-check-more');
    more.click();
    assert.equal(content.scrollTop, 150);
    more.click();
    assert.equal(content.scrollTop, 150, 'folding the list does not scroll it');
    click('ending-check-keep');
    assert.equal(await answer, false);
});

test('a long list shows the first few, folds the rest behind a +N more toggle, and drops "Optional:" leads', async () => {
    const tasks = [task('a', 'Do the work')];
    tasks.push(task('o0', 'harvest the key page', { optional: true }));   // no lead-in (optional aim style)
    for (let i = 1; i < 24; i++) tasks.push(task(`o${i}`, `Optional: extra ${i}`, { optional: true }));
    window.objectivesManager = manager([aim('main', tasks)]);
    const answer = E.confirmEnding({ reason: 'credits' });
    const items = [...overlay().querySelectorAll('li')];
    assert.equal(items.length, 24);
    assert.ok(items.every((li) => !/^Optional/i.test(li.textContent)), 'no item carries the lead-in, so none differs');
    assert.equal(items[0].textContent, 'Harvest the key page');
    assert.equal(items.filter((li) => !li.hidden).length, E.LIST_VISIBLE);
    assert.match(overlay().querySelector('.ending-check-intro').textContent, /24 optional objectives are still open/);
    const more = document.getElementById('ending-check-more');
    assert.equal(more.textContent, '+19 more');
    assert.equal(more.getAttribute('aria-expanded'), 'false');
    more.click();
    assert.equal(items.filter((li) => !li.hidden).length, 24);
    assert.equal(more.getAttribute('aria-expanded'), 'true');
    assert.equal(more.textContent, 'Show fewer');
    more.click();
    assert.equal(items.filter((li) => !li.hidden).length, E.LIST_VISIBLE);
    // Keep going still has the focus; Tab reaches the toggle; Esc keeps going.
    assert.equal(document.activeElement.id, 'ending-check-keep');
    key('Tab');
    assert.equal(document.activeElement.id, 'ending-check-end');
    key('Tab');
    assert.equal(document.activeElement.id, 'ending-check-close');
    key('Tab');
    assert.equal(document.activeElement.id, 'ending-check-more');
    key('Escape');
    assert.equal(await answer, false);
});

test('a short list has no toggle', async () => {
    const answer = E.confirmEnding();
    assert.equal(document.getElementById('ending-check-more'), null);
    click('ending-check-keep');
    await answer;
});

test('one open objective reads in the singular', async () => {
    window.objectivesManager.taskIndex.opt2.status = 'completed';
    const answer = E.confirmEnding();
    assert.match(overlay().querySelector('.ending-check-intro').textContent, /1 optional objective is still open:/);
    click('ending-check-end');
    await answer;
});

test('player copy has no em dash', () => {
    for (const text of [E.HEADING, E.END_LABEL, E.KEEP_LABEL, E.PANEL_BUTTON_LABEL, E.introText(1), E.introText(3)]) {
        assert.doesNotMatch(text, /[—–]/);
    }
});

test('Escape means keep going, and End the mission now resolves true and is remembered', async () => {
    const first = E.confirmEnding();
    key('Escape');
    assert.equal(await first, false);

    const second = E.confirmEnding();
    click('ending-check-end');
    assert.equal(await second, true);
    // Asked again for the same objectives (the credits after the tag): no second modal
    assert.equal(E.endingNeedsAnswer(), false);
    assert.equal(await E.confirmEnding(), true);
    assert.equal(overlay(), null);
});

test('a new optional objective opening after End now is asked about', async () => {
    const first = E.confirmEnding();
    click('ending-check-end');
    await first;
    window.objectivesManager.taskIndex.opt_locked.status = 'active';
    assert.equal(E.endingNeedsAnswer(), true);
    const again = E.confirmEnding();
    assert.ok(overlay());
    click('ending-check-keep');
    assert.equal(await again, false);
});

test('two askers share one modal', async () => {
    const a = E.confirmEnding();
    const b = E.confirmEnding();
    assert.equal(document.querySelectorAll(`#${E.ENDING_CHECK_ID}`).length, 1);
    click('ending-check-end');
    assert.deepEqual([await a, await b], [true, true]);
});

test('a held ending: the panel offers End the mission, asks "End the mission now?", and End now ends it without asking again', async () => {
    let ended = 0;
    E.holdEnding(() => { ended += 1; });
    assert.equal(E.hasHeldEnding(), true);
    const panel = new ObjectivesPanel(window.objectivesManager);
    window.endingCheck = { hasHeld: E.hasHeldEnding, endHeld: E.endHeldEnding, askEndHeld: E.askEndHeldEnding };
    try {
        panel.render(window.objectivesManager.getActiveAims());
        const button = panel.container.querySelector('.objectives-end-button');
        assert.ok(button);
        assert.equal(button.textContent, E.PANEL_BUTTON_LABEL);
        button.click();
        assert.equal(ended, 0, 'the tap asks first');
        assert.ok(overlay(), 'the ending question is up');
        assert.equal(document.getElementById('ending-check-title').textContent, E.ASK_HELD_HEADING);
        assert.ok(overlay().querySelector('.ending-check-dialog'), 'the ending question\'s own dialog');
        assert.deepEqual([...overlay().querySelectorAll('.ending-check-list li')].map((li) => li.textContent), ['Find the spare key', 'Read the notice'],
            'it lists the open optional tasks');
        click('ending-check-end');
        assert.equal(overlay(), null);
        assert.equal(ended, 1);
        assert.equal(E.hasHeldEnding(), false);
        assert.equal(E.endingNeedsAnswer(), false, 'the open objectives were agreed to');
    } finally {
        panel.container.remove();
        delete window.endingCheck;
    }
});

test('a held ending ends by itself once nothing optional is open', () => {
    let ended = 0;
    E.holdEnding(() => { ended += 1; }, {}, { manager: window.objectivesManager });
    window.objectivesManager.taskIndex.opt1.status = 'completed';
    window.objectivesManager.notifyListeners();
    assert.equal(ended, 0, 'one objective is still open');
    window.objectivesManager.taskIndex.opt2.status = 'completed';
    window.objectivesManager.notifyListeners();
    assert.equal(ended, 1);
    assert.equal(E.hasHeldEnding(), false);
});

// --- the panel button asks first (BE0, 24 Dec: warn before the debrief) -------------------------

function heldPanel(proceed, persist = null) {
    E.holdEnding(proceed, { reason: 'mapping', persist }, { manager: window.objectivesManager });
    const panel = new ObjectivesPanel(window.objectivesManager);
    window.endingCheck = { hasHeld: E.hasHeldEnding, endHeld: E.endHeldEnding, askEndHeld: E.askEndHeldEnding,
        heldLabel: E.heldEndingLabel, heldReason: () => null, isCa: () => false };
    panel.render(window.objectivesManager.getActiveAims());
    const button = () => panel.container.querySelector('.objectives-end-button');
    return { panel, button, done: () => { panel.container.remove(); delete window.endingCheck; } };
}

for (const [how, answer] of [['Keep going', () => click('ending-check-keep')], ['the X', () => click('ending-check-close')], ['Esc', () => key('Escape')]]) {
    test(`the panel question: ${how} leaves the ending held, its saved record and the button in place`, () => {
        let ended = 0;
        const p = heldPanel(() => { ended += 1; }, { reason: 'mapping', id: 'm1' });
        try {
            p.button().click();
            assert.ok(overlay());
            answer();
            assert.equal(overlay(), null);
            assert.equal(ended, 0);
            assert.equal(E.hasHeldEnding(), true);
            assert.deepEqual(window.gameState.globalVariables.__ending_held, { reason: 'mapping', id: 'm1' });
            p.panel.render(window.objectivesManager.getActiveAims());
            assert.ok(p.button(), 'the button is still offered');
            assert.equal(E.endingIsAsking(), false);
        } finally { p.done(); }
    });
}

test('the panel question: focus starts on Keep going (Enter keeps going), and Tab stays inside it', () => {
    const p = heldPanel(() => {});
    try {
        p.button().click();
        assert.equal(document.activeElement?.id, 'ending-check-keep');
        key('Tab');
        assert.equal(document.activeElement?.id, 'ending-check-end');
        key('Tab');
        assert.equal(document.activeElement?.id, 'ending-check-close');
        assert.equal(window.player.disableMovement, true, 'the room behind takes no input');
        click('ending-check-keep');
        assert.equal(window.player.disableMovement, false);
    } finally { p.done(); }
});

test('the panel question: a second tap while it is up opens no second one', () => {
    let ended = 0;
    const p = heldPanel(() => { ended += 1; });
    try {
        p.button().click();
        p.button().click();
        assert.equal(document.querySelectorAll(`#${E.ENDING_CHECK_ID}`).length, 1);
        click('ending-check-end');
        assert.equal(ended, 1);
        assert.equal(overlay(), null);
    } finally { p.done(); }
});

test('the panel question: the last optional task done under it closes it and the ending runs once; a trigger under it stands down at once', async () => {
    let ended = 0;
    let sibling = 'unsettled';
    const record = { reason: 'mapping', id: 'm1' };
    const p = heldPanel(() => { ended += 1; }, record);
    try {
        p.button().click();
        // Another trigger under it is not left waiting on it (review R1 majors): false at once, as after Keep going
        E.confirmEnding({ reason: 'mapping', persist: { reason: 'mapping', id: 'm2' } }).then((v) => { sibling = v; });
        await tick();
        assert.equal(sibling, false, 'the other trigger is answered at once');
        E.holdEnding(() => { ended += 10; }, { reason: 'mapping', persist: { reason: 'mapping', id: 'm2' } });
        assert.deepEqual(window.gameState.globalVariables.__ending_held, record, 'its hold leaves the held ending\'s record alone');
        assert.ok(overlay(), 'the panel question is still up');
        window.objectivesManager.taskIndex.opt1.status = 'completed';
        window.objectivesManager.taskIndex.opt2.status = 'completed';
        window.objectivesManager.notifyListeners();
        assert.equal(overlay(), null, 'the question closed');
        assert.equal(ended, 1, 'the held ending ran, once');
        assert.equal(E.hasHeldEnding(), false);
        assert.equal(window.gameState.globalVariables.__ending_held, undefined);
        assert.equal(E.endingIsAsking(), false);
    } finally { p.done(); }
});

test('the panel question on a compact screen with a keyboard: Esc closes the question only, the sheet stays open', () => {
    const was = { w: window.innerWidth, h: window.innerHeight };
    Object.defineProperty(window, 'innerWidth', { value: 844, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: 390, configurable: true });
    let ended = 0;
    const p = heldPanel(() => { ended += 1; });
    try {
        assert.equal(ObjectivesPanel.compactNow(), true, 'a sideways phone');
        p.panel.setCollapsed(false);
        p.panel.container.classList.add('objectives-sheet');
        assert.equal(p.panel.isCollapsed, false);
        p.button().click();
        assert.ok(overlay());
        key('Escape');
        assert.equal(overlay(), null, 'Esc answered the question (Keep going)');
        assert.equal(p.panel.isCollapsed, false, 'the sheet did not fold under it');
        assert.equal(ended, 0);
        assert.equal(E.hasHeldEnding(), true);
        key('Escape');
        assert.equal(p.panel.isCollapsed, true, 'with no question up, Esc folds the sheet as before');
    } finally {
        p.panel.destroy?.();
        p.done();
        Object.defineProperty(window, 'innerWidth', { value: was.w, configurable: true });
        Object.defineProperty(window, 'innerHeight', { value: was.h, configurable: true });
    }
});

test('the panel question: required work still open gets "Not yet" and no question', () => {
    window.objectivesManager = manager([
        aim('main', [task('a', 'Do the work'), task('opt1', 'Find the spare key', { optional: true })]),
        aim('end', [task('final', 'File your debrief')], { missionConclusion: true, concludeRequires: { tasksCompleted: ['a'] } })
    ]);
    const alerts = [];
    window.gameAlert = (...args) => alerts.push(args);
    let ended = 0;
    const p = heldPanel(() => { ended += 1; });
    try {
        p.button().click();
        assert.equal(overlay(), null);
        assert.equal(ended, 0);
        assert.equal(alerts.length, 1);
        assert.equal(alerts[0][2], 'Not yet');
        assert.equal(E.hasHeldEnding(), true);
    } finally { p.done(); delete window.gameAlert; }
});

test('the panel question: a Cyber Aware held ending is not asked here (it has its own question)', () => {
    let ended = 0;
    E.holdEnding(() => { ended += 1; }, { reason: E.CA_REASON });
    assert.equal(E.askEndHeldEnding(), false);
    assert.equal(overlay(), null);
    assert.equal(ended, 1);
});

test('the panel question: nothing optional left to list, it still asks, with a plain line', () => {
    let ended = 0;
    E.holdEnding(() => { ended += 1; });   // no manager: the watcher is not running
    window.objectivesManager.taskIndex.opt1.status = 'completed';
    window.objectivesManager.taskIndex.opt2.status = 'completed';
    assert.equal(E.askEndHeldEnding(), true);
    assert.equal(document.getElementById('ending-check-title').textContent, E.ASK_HELD_HEADING);
    assert.match(overlay().textContent, new RegExp(E.ASK_HELD_BODY));
    assert.equal(overlay().querySelector('.ending-check-list'), null);
    click('ending-check-end');
    assert.equal(ended, 1);
});

test('the panel question: the watcher and endHeld itself still end at once, with no question', () => {
    let ended = 0;
    E.holdEnding(() => { ended += 1; });
    assert.equal(E.endHeldEnding(), true);
    assert.equal(overlay(), null);
    assert.equal(ended, 1);
});

test('the panel question: a reload with it up keeps the hold (the record is cleared only on End now)', () => {
    let ended = 0;
    const record = { reason: 'mapping', id: 'm1' };
    E.registerHoldRebuilder('mapping', () => () => { ended += 1; });
    const p = heldPanel(() => { ended += 1; }, record);
    try {
        p.button().click();
        assert.deepEqual(window.gameState.globalVariables.__ending_held, record, 'nothing saved changes while it is up');
        const saved = { ...window.gameState.globalVariables };
        // The page reloads: memory is gone, the saved globals come back
        E._resetEndingCheck();
        Object.assign(window.gameState.globalVariables, saved);
        assert.equal(E.restoreHeldEnding({ manager: window.objectivesManager }), true);
        assert.equal(E.hasHeldEnding(), true);
        assert.equal(ended, 0);
    } finally { p.done(); }
});

// --- the ink tag -------------------------------------------------------------------------------

test('# ending_check: Keep going skips the rest of the line\'s tags', async () => {
    window.endingCheck = { confirm: E.confirmEnding };
    const events = [];
    window.eventDispatcher = { emit: (name) => events.push(name) };
    try {
        const run = processGameActionTags(['ending_check', 'complete_task:final'], {});
        await tick();
        assert.ok(overlay());
        click('ending-check-keep');
        const results = await run;
        assert.deepEqual(results.map((r) => r.action), ['ending_check']);
        assert.deepEqual(events, [], 'complete_task never ran');
    } finally {
        delete window.endingCheck;
        delete window.eventDispatcher;
    }
});

test('# ending_check: End the mission now lets the rest of the tags run', async () => {
    window.endingCheck = { confirm: E.confirmEnding };
    const events = [];
    window.eventDispatcher = { emit: (name, data) => events.push([name, data.taskId]) };
    try {
        const run = processGameActionTags(['ending_check', 'complete_task:final'], {});
        await tick();
        click('ending-check-end');
        const results = await run;
        assert.deepEqual(results.map((r) => r.action), ['ending_check', 'complete_task']);
        assert.deepEqual(events, [['task_completed_by_npc', 'final']]);
    } finally {
        delete window.endingCheck;
        delete window.eventDispatcher;
    }
});

test('# ending_check with nothing open (or the opt-out) runs straight through', async () => {
    window.endingCheck = { confirm: E.confirmEnding };
    const events = [];
    window.eventDispatcher = { emit: (name) => events.push(name) };
    window.breakEscapeConfig = { endingCheck: false };
    try {
        const results = await processGameActionTags(['ending_check', 'complete_task:final'], {});
        assert.equal(results.length, 2);
        assert.equal(overlay(), null);
        assert.deepEqual(events, ['task_completed_by_npc']);
    } finally {
        delete window.endingCheck;
        delete window.eventDispatcher;
    }
});

test('# ending_check with no module loaded is a no-op', async () => {
    delete window.endingCheck;
    const results = await processGameActionTags(['ending_check'], {});
    assert.equal(results[0].success, true);
});

// --- the aim route -----------------------------------------------------------------------------

test('wouldConcludeMission: the last required task of a conclusion aim, with concludeRequires done', () => {
    const m = manager([
        aim('work', [task('gate', 'Gate')]),
        aim('end', [task('final', 'Debrief'), task('extra', 'Extra', { optional: true })],
            { missionConclusion: true, concludeRequires: { tasksCompleted: ['gate'] } })
    ]);
    assert.equal(m.wouldConcludeMission(m.taskIndex.final), false, 'gate task not done');
    m.taskIndex.gate.status = 'completed';
    assert.equal(m.wouldConcludeMission(m.taskIndex.final), true);
    assert.equal(m.wouldConcludeMission(m.taskIndex.extra), false, 'not a conclusion aim task of the last required kind');
    assert.equal(m.wouldConcludeMission(m.taskIndex.gate), false, 'not in a conclusion aim');
});

test('completeTask on the concluding task waits for the answer; Keep going holds it, the button finishes it', async () => {
    const m = manager(SCENARIO);
    window.objectivesManager = m;
    window.endingCheck = {
        needsAnswer: E.endingNeedsAnswer, confirm: E.confirmEnding, hold: E.holdEnding,
        hasHeld: E.hasHeldEnding, endHeld: E.endHeldEnding
    };
    const posted = [];
    m.serverCompleteTaskWithRetry = async (id) => { posted.push(id); return { success: true, missionConcluded: true }; };
    m.handleMissionConcluded = () => {};
    m.showTaskCompleteNotification = () => {};
    try {
        m.taskIndex.a.status = 'completed';
        const run = m.completeTask('final');
        await tick();
        assert.ok(overlay(), 'asked before posting');
        assert.deepEqual(posted, []);
        click('ending-check-keep');
        await run;
        assert.deepEqual(posted, [], 'the task was not posted');
        assert.equal(m.taskIndex.final.status, 'active');
        assert.equal(E.hasHeldEnding(), true);

        E.endHeldEnding();
        await tick();
        await tick();
        assert.deepEqual(posted, ['final'], 'End the mission posts the task, without a second question');
        assert.equal(overlay(), null);
    } finally {
        delete window.endingCheck;
    }
});

test('completeTask on an ordinary task never asks', async () => {
    const m = manager(SCENARIO);
    window.objectivesManager = m;
    window.endingCheck = { needsAnswer: E.endingNeedsAnswer, confirm: E.confirmEnding, hold: E.holdEnding };
    const posted = [];
    m.serverCompleteTaskWithRetry = async (id) => { posted.push(id); return { success: true }; };
    m.showTaskCompleteNotification = () => {};
    try {
        await m.completeTask('a');
        assert.deepEqual(posted, ['a']);
        assert.equal(overlay(), null);
    } finally {
        delete window.endingCheck;
    }
});

// ---- A2c, phone calls plan 2.3 row 28: the ending closes the ringer ----------------------------

test('A2c row 28 (R2 m1): "End the mission now" never closes the phone ringer, whatever the ending: only an agreed conclude does', async () => {
    let closed = 0;
    window.phoneRinger = { close: () => { closed++; } };
    try {
        for (const reason of ['aim', 'mapping', 'tag', 'credits']) {
            E._resetEndingCheck();
            const keep = E.confirmEnding({ reason });
            click('ending-check-keep');
            assert.equal(await keep, false);
            E._resetEndingCheck();
            const end = E.confirmEnding({ reason });
            click('ending-check-end');
            assert.equal(await end, true);
            E._resetEndingCheck();
            E.holdEnding(() => {}, { reason });
            E.endHeldEnding();
        }
        assert.equal(closed, 0, 'the server can still refuse the conclude (an aim or a mapping debrief ends in the same /conclude), so only a concluded answer closes the ringer');
    } finally {
        delete window.phoneRinger;
    }
});

test('A2c row 28 (R1 M1): the credits path closes the phone ringer only in the ending branches (live, offline, a 4xx refusal), never on a "not yet" answer', () => {
    const src = readFileSync(join(js, 'music/scenario-music-events.js'), 'utf8');
    const entry = src.slice(src.indexOf('function playEntry'), src.indexOf(': concludeMission()).then((result) =>'));
    assert.doesNotMatch(entry.slice(entry.indexOf('const closeRinger') + 20), /closeRinger\(\)/, 'not called before the server answers');
    const afterConclude = src.slice(src.indexOf(': concludeMission()).then((result) =>'), src.indexOf('Ask the server to conclude the mission'));
    const refusedAt = afterConclude.indexOf('Conclusion refused');
    assert.ok(refusedAt > 0);
    const concluded = afterConclude.slice(0, refusedAt);
    assert.equal((concluded.match(/closeRinger\(\);\s*\n\s*openCredits\(/g) || []).length, 3, 'the three ending branches (live, offline, and a 4xx refusal that ends the mission) close it just before the credits open');
    assert.doesNotMatch(afterConclude.slice(refusedAt), /closeRinger|phoneRinger/, 'a "not yet" conclude leaves the ringer open');
    assert.doesNotMatch(src.slice(src.indexOf('function playEntry'), src.indexOf('const closeRinger')), /phoneRinger/);
});

test('A2c row 28 (R2 m2): the aim conclusion screen closes the phone ringer, live and on a reload replay', () => {
    const m = manager(SCENARIO);
    for (const replay of [false, true]) {
        let closed = 0;
        window.phoneRinger = { close: () => { closed++; } };
        window.BondVisualiser = { open: () => {} };
        try {
            m.handleMissionConcluded({ aimId: 'x', conclusionScreen: { type: 'bond_visualiser' } }, { replay });
            assert.equal(closed, 1, `replay=${replay}: credits are up, nothing rings over them`);
        } finally {
            delete window.phoneRinger; delete window.BondVisualiser;
        }
    }
});
