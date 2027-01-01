// The ending check must never say "still work to finish" with nothing listed (m10 live run, PR #379):
// every open required task is named, by its own title when the player has seen it, by its aim's title
// when only the aim is on the panel, or by a plain line when neither is revealed yet. And while the
// question is up, the person chat's held choices still report their labels to the test bridge
// (they read as blank "1. ", "2. " because innerText skips visibility:hidden text).
// Run with: node test/js/ending-check-blank-list.test.mjs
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
globalThis.MouseEvent = dom.window.MouseEvent;
globalThis.requestAnimationFrame = (fn) => setTimeout(fn, 0);
window.requestAnimationFrame = globalThis.requestAnimationFrame;
['log', 'info', 'warn', 'debug'].forEach((k) => { console[k] = () => {}; });

// ending-check.js in a temp dir with its one import (copy list: keep in step with its import lines)
const dir = mkdtempSync(join(tmpdir(), 'ending-check-blank-list-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['systems/ending-check.js', 'utils/display-dashes.js', 'utils/aim-closed-by-skip.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
const E = await import(pathToFileURL(join(dir, 'systems/ending-check.js')).href);
const H = await import(pathToFileURL(join(js, 'minigames/helpers/chat-helpers.js')).href);

const task = (taskId, title, status = 'active', optional = false) => ({ taskId, title, status, optional });
/** aims: [{ aimId, title, status, tasks }]; the conclusion aim requires `required`. */
function mgr(aims, required) {
    const all = [...aims, { aimId: 'end', title: 'End It', status: 'locked', missionConclusion: true, tasks: [], concludeRequires: { tasksCompleted: required } }];
    const taskIndex = {};
    all.forEach((a) => a.tasks.forEach((t) => { taskIndex[t.taskId] = t; }));
    return { aims: all, taskIndex };
}
const fresh = (m) => { E._resetEndingCheck(); window.gameState = { globalVariables: {} }; window.breakEscapeConfig = {}; window.objectivesManager = m; };
const overlay = () => document.getElementById(E.ENDING_CHECK_ID);
const items = () => [...document.querySelectorAll('.ending-check-list li, .ending-check-plain')].map((li) => li.textContent);
const visibleItems = () => [...document.querySelectorAll('.ending-check-list li, .ending-check-plain')].filter((li) => !li.hidden).map((li) => li.textContent);
const intro = () => document.querySelector('.ending-check-intro').textContent;
const tick = () => new Promise((r) => setTimeout(r, 0));
const keep = () => document.getElementById('ending-check-keep').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));

async function ask(m, opts = { reason: 'choice' }) {
    fresh(m);
    const p = E.confirmEnding(opts);
    await tick();
    assert.ok(overlay(), 'the question is up');
    const out = { items: items(), visible: visibleItems(), intro: intro(), text: overlay().textContent };
    keep();
    assert.equal(await p, false);
    return out;
}

test('m10 shape: required flag tasks in aims not yet open still name something the player can act on', async () => {
    // Flags seeded as globals, tasks never completed; the aims that hold them are still locked
    const m = mgr([
        { aimId: 'breach', title: 'Breach The Perimeter', status: 'completed', tasks: [task('submit_flag_1', 'Submit the flag at the gate terminal')] },
        { aimId: 'release', title: 'Find The Release', status: 'locked', tasks: [task('submit_flag_2', 'Submit the flag at the release console'), task('submit_flag_3', 'Submit the flag at the hatch')] },
        { aimId: 'core', title: 'Reach The Core', status: 'active', tasks: [task('submit_flag_4', 'Submit the flag at the core terminal', 'locked'), task('hear_him_out', 'Hear him out')] },
    ], ['submit_flag_1', 'submit_flag_2', 'submit_flag_3', 'submit_flag_4']);
    const q = await ask(m, { reason: 'choice-early', commit: false });
    assert.ok(q.items.length > 0, 'the list is never empty');
    assert.doesNotMatch(q.text, /There is still work to finish\./, 'no bare "work to finish" line');
    assert.match(q.intro, /4 required objectives are still open:/, 'the count names every blocker');
    assert.ok(q.items.includes('Submit the flag at the gate terminal'), 'an open task in a revealed aim is named');
    assert.ok(q.items.includes('Reach The Core (1 step still to come)'), 'a locked task in an active aim is named by its aim, with its count');
    assert.ok(q.items.some((t) => /2 more required objectives/.test(t)), 'tasks in an unrevealed aim get a plain line with their count');
    assert.ok(!q.items.some((t) => /Find The Release|release console|hatch/.test(t)), 'nothing from an unrevealed aim is named');
});

test('a required task in a locked aim alone: one plain line, never an empty list', async () => {
    const m = mgr([
        { aimId: 'work', title: 'Work', status: 'active', tasks: [task('req_a', 'A', 'completed')] },
        { aimId: 'later', title: 'Secret Aim', status: 'locked', tasks: [task('req_b', 'Secret task')] },
    ], ['req_a', 'req_b']);
    const q = await ask(m);
    assert.equal(q.items.length, 1);
    assert.match(q.intro, /1 required objective is still open:/);
    assert.match(q.items[0], /^1 more required objective/);
    assert.doesNotMatch(q.text, /Secret/);
});

test('a locked required task in an active aim is named by the aim (once for several)', async () => {
    const m = mgr([
        { aimId: 'work', title: 'Get Below Ground', status: 'active', tasks: [task('req_a', 'A', 'locked'), task('req_b', 'B', 'locked')] },
    ], ['req_a', 'req_b']);
    const q = await ask(m);
    assert.deepEqual(q.items, ['Get Below Ground (2 steps still to come)']);
    assert.match(q.intro, /2 required objectives are still open:/);
});

test('blockingRequired keeps open and hidden as before and adds the listed lines', () => {
    fresh(mgr([
        { aimId: 'work', title: 'Work', status: 'active', tasks: [task('req_a', 'Find the router'), task('req_b', 'B', 'locked')] },
    ], ['req_a', 'req_b']));
    const r = E.blockingRequired();
    assert.equal(r.blocked, true);
    assert.deepEqual(r.open.map((o) => o.title), ['Find the router']);
    assert.equal(r.hidden, 1);
    assert.deepEqual(r.listed.map((o) => o.title), ['Find the router', 'Work (1 step still to come)']);
});

test('exceptTaskId leaves out the task that is about to conclude the mission', () => {
    fresh(mgr([
        { aimId: 'work', title: 'Work', status: 'active', tasks: [task('req_a', 'A'), task('req_b', 'B')] },
    ], ['req_a', 'req_b']));
    const r = E.blockingRequired({ exceptTaskId: 'req_a' });
    assert.deepEqual(r.open.map((o) => o.taskId), ['req_b']);
    assert.equal(r.hidden, 0);
});

test('a required id missing from the task index gives the plain line', () => {
    fresh(mgr([{ aimId: 'work', title: 'Work', status: 'active', tasks: [] }], ['ghost']));
    const r = E.blockingRequired();
    assert.equal(r.blocked, true);
    assert.deepEqual(r.listed.map((o) => o.title), [E.unrevealedRequiredLine(1)]);
});

test('a completed aim holding a locked task gives the aim line with its count', () => {
    fresh(mgr([{ aimId: 'done', title: 'Done Aim', status: 'completed', tasks: [task('req_a', 'A', 'locked')] }], ['req_a']));
    assert.deepEqual(E.blockingRequired().listed.map((o) => o.title), ['Done Aim (1 step still to come)']);
});

test('folded aim lines say 1 step for one task and N steps for N', () => {
    fresh(mgr([
        { aimId: 'one', title: 'One Aim', status: 'active', tasks: [task('a1', 'A1', 'locked')] },
        { aimId: 'two', title: 'Two Aim', status: 'active', tasks: [task('b1', 'B1', 'locked'), task('b2', 'B2', 'locked')] },
    ], ['a1', 'b1', 'b2']));
    const r = E.blockingRequired();
    assert.deepEqual(r.listed.map((o) => o.title), ['One Aim (1 step still to come)', 'Two Aim (2 steps still to come)']);
    assert.equal(r.hidden, 3, 'the total still counts every blocking task');
});

test('the not-reached line stays visible when the list folds behind "+N more"', async () => {
    const tasks = [1, 2, 3, 4, 5, 6, 7].map((n) => task(`r${n}`, `Task ${n}`));
    const m = mgr([
        { aimId: 'work', title: 'Work', status: 'active', tasks },
        { aimId: 'later', title: 'Secret Aim', status: 'locked', tasks: [task('s1', 'Secret task')] },
    ], [...tasks.map((t) => t.taskId), 's1']);
    const q = await ask(m);
    assert.ok(q.items.length > E.LIST_VISIBLE + 1, 'the list is long enough to fold');
    assert.ok(q.visible.some((t) => /^1 more required objective/.test(t)), 'the not-reached line is not hidden');
    assert.ok(q.visible.length < q.items.length, 'the fold still hides some tasks');
});

// ---- the person chat's choices while the question holds them ----

// A browser's innerText leaves out text under visibility:hidden; jsdom has no innerText, so give it that rule.
Object.defineProperty(window.HTMLElement.prototype, 'innerText', {
    configurable: true,
    get() {
        for (let el = this; el; el = el.parentElement) {
            if (el.style && el.style.visibility === 'hidden') return '';
        }
        return this.textContent;
    }
});

// The real getTestState, lifted from its source (super.getTestState() stands in as {}).
const pc = readFileSync(join(js, 'minigames/person-chat/person-chat-minigame.js'), 'utf8');
const m = pc.match(/\n    getTestState\(\) \{\n([\s\S]*?)\n    \}\n/);
assert.ok(m, 'person chat getTestState found');
const getTestState = new Function(`return function () {\n${m[1].replace('super.getTestState()', '({})')}\n};`)();

test('held choices still report their labels, and say they are held', () => {
    const box = document.createElement('div');
    document.body.appendChild(box);
    ['Go on, then.', 'Step away.', 'Wait.'].forEach((t, i) => {
        const b = document.createElement('button');
        b.className = 'person-chat-choice-button';
        b.textContent = `${i + 1}. ${t}`;
        box.appendChild(b);
    });
    const chat = {
        ui: { elements: { choicesContainer: box }, getChoiceButtons: () => [...box.querySelectorAll('.person-chat-choice-button')] },
        conversation: { currentChoices: [] },
        lastResult: null,
    };
    let s = getTestState.call(chat);
    assert.deepEqual(s.dialogue.choices.map((c) => c.text), ['Go on, then.', 'Step away.', 'Wait.']);
    assert.ok(!s.dialogue.choicesHeld, 'not held before the question');
    H.holdChoicesWhileAsking(box, true);
    s = getTestState.call(chat);
    assert.deepEqual(s.dialogue.choices.map((c) => c.text), ['Go on, then.', 'Step away.', 'Wait.'], 'labels survive the hold');
    assert.equal(s.dialogue.choicesHeld, true, 'the bridge says the choices are held by the question');
    H.holdChoicesWhileAsking(box, false);
    assert.equal(getTestState.call(chat).dialogue.choicesHeld, false);
    box.remove();
});
