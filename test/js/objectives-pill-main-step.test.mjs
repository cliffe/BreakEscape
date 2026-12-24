// The folded objectives pill names the main next step: a required task the player can do now, before any
// optional one, whatever the aims' order. In m07 an all-optional aim held it through the Mercer scene.
// Run with: node test/js/objectives-pill-main-step.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { shimAim } from './helpers/aim-shim.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
globalThis.window = { gameState: { globalVariables: {} } };
globalThis.document = { querySelector: () => null };
const { ObjectivesPanel } = await import(dataUrl(shimAim(readFileSync(join(js, 'ui/objectives-panel.js'), 'utf8'))
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'./modal-stack.js'").join(`'${dataUrl('export const openModalCount = () => 0;')}'`)
    .split("'./hud-lanes.js'").join(`'${dataUrl(readFileSync(join(js, 'ui/hud-lanes.js'), 'utf8'))}'`)));

const task = (title, status = 'active', optional) => ({ taskId: title, title, status, ...(optional ? { optional: true } : {}) });
const aim = (aimId, tasks, over = {}) => ({ aimId, title: `Aim ${aimId}`, status: 'active', tasks, ...over });
const pill = (aims, ctx = null) => ObjectivesPanel.nextTaskTitle(aims, ctx) || ObjectivesPanel.pillSummary(aims, ctx)?.title;

test('an earlier aim with only optional tasks does not hold the pill', () => {
    const list = [aim('side', [task('Side job', 'active', true)]), aim('main', [task('Main job'), task('Done', 'completed')])];
    assert.equal(pill(list), 'Main job');
    assert.deepEqual(ObjectivesPanel.pillSummary(list), { title: 'Aim main', done: 1, total: 2 }, 'the count is of the aim named');
    assert.deepEqual(list.map(a => a.aimId), ['side', 'main'], 'the list keeps its order');
});

test('an aim whose required tasks are locked, done or skipped is passed over', () => {
    for (const status of ['locked', 'completed', 'skipped']) {
        const list = [aim('first', [task('Not now', status), task('Extra', 'active', true)]), aim('second', [task('Do this')])];
        assert.equal(pill(list), 'Do this', status);
    }
});

test('every task of an aim marked optional counts as optional', () => {
    const list = [aim('bonus', [task('Bonus')], { optional: true }), aim('main', [task('Main job')])];
    assert.equal(pill(list), 'Main job');
});

test('with no required task open, the first aim with an optional one; with none, the first active aim', () => {
    const locked = aim('locked', [task('Later', 'locked')]);
    const extra = aim('extra', [task('Extra', 'active', true)]);
    assert.equal(pill([locked, extra]), 'Extra');
    assert.equal(pill([locked, aim('bonus', [task('Bonus')], { optional: true })]), 'Bonus');
    assert.equal(pill([locked, aim('empty', [])]), 'Aim locked');
    assert.equal(pill([{ ...extra, status: 'completed' }, { ...locked, status: 'locked' }]), undefined);
});

test('the first of several open required tasks wins, by the list order', () => {
    assert.equal(pill([aim('a', [task('One')]), aim('b', [task('Two')])]), 'One');
    assert.equal(pill([aim('a', [task('One')], { status: 'locked' }), aim('b', [task('Two')])]), 'Two');
});

test('the ending is not named while another active aim still has required work, even locked', () => {
    const end = (over = {}, tasks = [task('Report to HaX')]) => aim('end', tasks, { missionConclusion: true, ...over });
    const gap = (...more) => aim('story', [task('Wait for the call', 'locked'), ...more]);
    assert.equal(pill([gap(task('Extra', 'active', true)), end()]), 'Extra');
    assert.equal(pill([gap(), end()]), 'Aim story', 'nothing else to do: the aim itself, not the way out');
    // Work left in the ending aim itself is safe to name: doing it does not end the mission
    assert.equal(pill([gap(), end({}, [task('Get the drive'), task('Report', 'locked')])]), 'Get the drive');
    // Settled, optional or not yet opened aims do not hold it back
    assert.equal(pill([aim('story', [task('Call', 'completed')], { status: 'completed' }), end()]), 'Report to HaX');
    assert.equal(pill([aim('bonus', [task('Bonus', 'locked')], { optional: true }), end()]), 'Report to HaX');
    assert.equal(pill([aim('later', [task('Later')], { status: 'locked' }), end()]), 'Report to HaX');
    // The mission's own rule for ending decides when it has one
    const needs = { concludeRequires: { tasksCompleted: ['Key work'] } };
    assert.equal(pill([gap(task('Key work', 'completed')), end(needs)]), 'Report to HaX');
    assert.equal(pill([gap(task('Key work', 'locked')), end(needs)]), 'Aim story');
    // The ending aim listed first is held back just the same
    assert.equal(pill([end(), gap()]), 'Aim story');
    // An ending aim of optional tasks only ends the mission on its last one
    assert.equal(pill([gap(), end({}, [task('One', 'active', true), task('Two', 'active', true)])]), 'One');
    assert.equal(pill([gap(), end({}, [task('One', 'completed', true), task('Two', 'active', true)])]), 'Aim story');
    // Waiting results are named rather than an ending that is held back
    assert.equal(ObjectivesPanel.showResultsWaiting([end(), gap()], true, false), true);
    assert.equal(ObjectivesPanel.showResultsWaiting([end()], true, false), false);
});

test('a task being sent is not the next step', () => {
    const list = [aim('a', [task('Sent', 'completing')]), aim('b', [task('Next')])];
    assert.equal(pill(list), 'Next');
    assert.equal(ObjectivesPanel.nextTaskTitle([aim('a', [task('Sent', 'completing'), task('Then')])]), 'Then');
});

test('opening the list does not scroll to a task the pill does not name', () => {
    let asked = 0;
    const panel = (ctx) => ({ content: { querySelector: () => { asked++; return null; } }, _lastAims: [aim('main', [task('Main job')])], _pillCtx: () => ctx });
    ObjectivesPanel.prototype.revealOpenTask.call(panel({ resultsWaiting: true }));
    ObjectivesPanel.prototype.revealOpenTask.call(panel({ focus: { title: 'Get to Bed 4' } }));
    assert.equal(asked, 0);
    globalThis.CSS = { escape: String };
    ObjectivesPanel.prototype.revealOpenTask.call(panel({}));
    assert.equal(asked, 1);
});

test('a focus rule, waiting results and a live Cyber Aware beat still come first', () => {
    const list = [aim('main', [task('Main job')]), aim('side', [task('Side job', 'active', true)])];
    assert.equal(pill(list, { focus: { aimId: 'side' } }), 'Side job');
    assert.equal(pill(list, { focus: { title: 'Get to Bed 4' } }), 'Get to Bed 4');
    assert.equal(pill(list, { resultsWaiting: true }), ObjectivesPanel.RESULTS_WAITING_TEXT);
    assert.equal(pill(list, { ca: true, beatLive: true }), 'Side job');
    assert.equal(pill(list, { ca: true, beatLive: false }), 'Main job');
});

test('short windows: the lock title makes way for the countdown, and "+N more" is never cut', () => {
    const css = (f) => readFileSync(join(root, 'public/break_escape/css', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const lock = css('lockpicking.css');
    const at = lock.lastIndexOf('@media (max-height: 560px)');
    assert.match(lock.slice(at), /body:has\(#scenario-timer-display:not\(\.hidden\):not\(\[style\*="display: none"\]\)\) \.minigame-container:has\(#phaser-game-container\.lockpicking-fit\) \.minigame-header \{\s*text-align: left;/);
    const notes = css('notifications.css');
    const more = /@media \(max-height: 450px\) \{[\s\S]*?:has\(\.ending-check-foot\) \.ending-check-more \{([^}]*)\}/.exec(notes)?.[1] || '';
    assert.match(more, /position: sticky/);
    assert.match(more, /bottom: 0/);
    assert.match(more, /margin: 0/);
});
