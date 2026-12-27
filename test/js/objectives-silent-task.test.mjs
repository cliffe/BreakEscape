// A scenario task with "silent": true completes with no task toast, no aim toast and no chime, by
// every path (a local completion, the episode toast queue, a server-confirmed flag task). A tide
// event's hidden fix task uses it: its aim is never shown, so a "Task complete" would give the
// deal away. Tasks without the key toast as before, including a task in a story-gated hidden aim
// (normal missions rely on that toast, which is why this is opt-in and not tied to the aim).
// Run with: node test/js/objectives-silent-task.test.mjs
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
const toasts = [];
let chimes = 0;
window.playUISound = () => { chimes += 1; };
window.gameAlert = (message, type, title) => { toasts.push(`${title}: ${message}`); };

const { ObjectivesManager } = await import(dataUrl(shimAim(readFileSync(join(js, 'systems/objectives-manager.js'), 'utf8'))));

const task = (taskId, extra = {}) => ({ taskId, title: taskId, type: 'manual', status: 'active', ...extra });
const settle = () => new Promise((r) => setTimeout(r, 5));

function manager(episode = false) {
    window.gameState = { globalVariables: {}, objectives: null };
    window.breakEscapeConfig = {};
    window.gameScenario = episode ? { social: { awarenessEpisode: {} } } : {};
    toasts.length = 0;
    chimes = 0;
    const m = new ObjectivesManager({ on() {}, emit() {} });
    m.initialize([
        { aimId: 'open', title: 'OpenAim', status: 'active', order: 0, tasks: [task('t_silent', { silent: true }), task('t_loud')] },
        { aimId: 'quiet', title: 'QuietAim', status: 'active', order: 1, tasks: [task('t_only', { silent: true })] },
        // The tide shape: locked, story-gated on a global nothing sets, every task scored false
        { aimId: 'hidden', title: 'HiddenAim', status: 'locked', order: 2, scored: false,
          unlockCondition: { globalVariable: 'tide_hidden_never_set' },
          tasks: [task('t_fix', { status: 'locked', silent: true, scored: false }),
                  task('t_plain', { status: 'locked', scored: false })] }
    ]);
    return m;
}

for (const episode of [false, true]) {
    const label = episode ? 'episode toast queue' : 'plain path';

    test(`${label}: a silent task completes with no toast and no chime`, async () => {
        const m = manager(episode);
        await m.completeTask('t_silent');
        await settle();
        assert.deepEqual(toasts, []);
        assert.equal(chimes, 0);
        assert.equal(m.taskIndex.t_silent.status, 'completed');
    });

    test(`${label}: a silent task that closes its aim raises no aim toast either`, async () => {
        const m = manager(episode);
        await m.completeTask('t_only');
        await settle();
        assert.deepEqual(toasts, []);
        assert.equal(chimes, 0);
        assert.equal(m.aimIndex.quiet.status, 'completed');
        assert.equal(m.aimIndex.quiet._noToast, undefined, 'no mark left on the aim');
    });

    test(`${label}: the other task of the aim still toasts`, async () => {
        const m = manager(episode);
        await m.completeTask('t_silent');
        await m.completeTask('t_loud');
        await settle();
        assert.ok(toasts.some((t) => t.includes('t_loud') || t.includes('OpenAim')), toasts.join('|'));
        assert.ok(!toasts.some((t) => t.includes('t_silent')), toasts.join('|'));
        assert.ok(chimes >= 1);
    });

    test(`${label}: the hidden tide aim stays hidden and silent`, async () => {
        const m = manager(episode);
        await m.completeTask('t_fix');
        await settle();
        assert.deepEqual(toasts, []);
        assert.equal(chimes, 0);
        assert.equal(m.taskIndex.t_fix.status, 'completed');
        assert.equal(m.aimIndex.hidden.status, 'locked', 'the aim is never shown');
    });

    test(`${label}: without the key a task in a story-gated hidden aim still toasts (normal missions unchanged)`, async () => {
        const m = manager(episode);
        await m.completeTask('t_plain');
        await settle();
        assert.ok(toasts.some((t) => t.includes('t_plain')), toasts.join('|'));
        assert.ok(chimes >= 1);
        assert.equal(m.aimIndex.hidden.status, 'locked');
    });
}

test('a server-confirmed flag task with silent raises nothing; without it, it toasts', async () => {
    const m = manager(false);
    m.handleFlagTasksUpdated({ completedTasks: ['t_silent'] });
    await settle();
    assert.deepEqual(toasts, []);
    assert.equal(chimes, 0);
    assert.equal(m.taskIndex.t_silent.status, 'completed');
    m.handleFlagTasksUpdated({ completedTasks: ['t_loud'] });
    await settle();
    assert.ok(toasts.length >= 1, 'the plain one toasts');
});

test('a server-confirmed silent flag task that closes its aim raises no aim toast either', async () => {
    const m = manager(false);
    m.handleFlagTasksUpdated({ completedTasks: ['t_only'] });
    await settle();
    assert.deepEqual(toasts, []);
    assert.equal(chimes, 0);
    assert.equal(m.aimIndex.quiet.status, 'completed');
    assert.equal(m.aimIndex.quiet._noToast, undefined, 'no mark left on the aim');
});

test('the schema knows the task key', () => {
    const schema = readFileSync(join(here, '../../scripts/scenario-schema.json'), 'utf8');
    assert.match(schema, /"silent": \{ "type": "boolean"/);
});
