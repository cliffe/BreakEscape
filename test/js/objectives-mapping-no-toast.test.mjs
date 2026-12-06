// An eventMapping with "toast": false completes its task with no task toast, no aim toast and no
// chime (ca04 failed send: the aim closes on a send that did not land, and must not read as a win).
// The next ordinary completion still toasts. Nothing is synced.
// Run with: node test/js/objectives-mapping-no-toast.test.mjs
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

function manager(episode = false) {
    window.gameState = { globalVariables: {}, objectives: null };
    window.breakEscapeConfig = {};
    window.gameScenario = episode ? { social: { awarenessEpisode: {} } } : {};
    toasts.length = 0;
    chimes = 0;
    const m = new ObjectivesManager({ on() {}, emit() {} });
    m.initialize([
        { aimId: 'one', title: 'AimOne', status: 'active', order: 0, tasks: [task('t_one')] },
        { aimId: 'two', title: 'AimTwo', status: 'active', order: 1, tasks: [task('t_two')] }
    ]);
    return m;
}

for (const episode of [false, true]) {
    const label = episode ? 'episode toast queue' : 'plain path';
    test(`${label}: toast false raises nothing, task and aim complete`, async () => {
        const m = manager(episode);
        await m.completeTask('t_one', { toast: false });
        await new Promise((r) => setTimeout(r, 5));
        assert.deepEqual(toasts, []);
        assert.equal(chimes, 0, 'no chime');
        assert.equal(m.taskIndex.t_one.status, 'completed');
        assert.equal(m.aimIndex.one.status, 'completed');
        assert.equal(m.taskIndex.t_one._noToast, undefined, 'the mark is spent');
        assert.equal(m.aimIndex.one._noToast, undefined);
    });
    test(`${label}: the next ordinary completion still toasts`, async () => {
        const m = manager(episode);
        await m.completeTask('t_one', { toast: false });
        await m.completeTask('t_two');
        await new Promise((r) => setTimeout(r, 5));
        assert.ok(toasts.some((t) => t.includes('AimTwo')), toasts.join('|'));
        assert.ok(chimes >= 1, 'an ordinary completion chimes');
        assert.ok(!toasts.some((t) => t.includes('AimOne') || t.includes('t_one')));
    });
    test(`${label}: default and toast true still toast`, async () => {
        const m = manager(episode);
        await m.completeTask('t_one', { toast: true });
        await new Promise((r) => setTimeout(r, 5));
        assert.ok(toasts.some((t) => t.includes('AimOne')));
    });
}

test('a refused completion drops the no-toast mark; a retry-queued one keeps it', async () => {
    for (const [label, answer, kept] of [
        ['plain refusal', { success: false, error: 'no' }, false],
        ['needs reload', { success: false, needsReload: true }, false],
        ['transient (retry queued)', { success: false, transient: true }, true]
    ]) {
        const m = manager(false);
        m.serverCompleteTask = async () => answer;
        m.enqueueRetry = () => {};
        await m.completeTask('t_one', { toast: false });
        assert.equal(m.taskIndex.t_one._noToast === true, kept, label);
        assert.equal(m.taskIndex.t_one.status, 'active', label);
    }
});

test('npc-manager passes the mapping flag to completeTask and the schema knows the key', () => {
    const npc = readFileSync(join(js, 'systems/npc-manager.js'), 'utf8');
    assert.match(npc, /toast: mapping\.toast/);
    assert.match(npc, /completeTask\(taskId, config\.toast === false \? \{ toast: false \} : \{\}\)/);
    const schema = JSON.parse(readFileSync(join(here, '../../scripts/scenario-schema.json'), 'utf8'));
    assert.ok(JSON.stringify(schema).includes('"toast"'));
});
