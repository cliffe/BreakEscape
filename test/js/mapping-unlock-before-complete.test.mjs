// An event mapping that both unlocks and completes the same locked task (or unlocks an aim whose first
// task it completes) must unlock first: completeTask starts synchronously and would otherwise leave the
// task not-locked, so unlockTask returned early with no reveal toast and no persistUnlock. A _reconcile
// re-announce still stops before every one of them.
// NPC_MANAGER_FILE points the tests at another copy of npc-manager.js (used to prove they fail on the old code).
// Run with: node test/js/mapping-unlock-before-complete.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';
import { shimAim } from './helpers/aim-shim.mjs';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.requestAnimationFrame = (f) => setTimeout(f, 0);
window.requestAnimationFrame = globalThis.requestAnimationFrame;
window.__hudLanesDisabled = true;

// A copy of npc-manager.js from another place (the saved old one) cannot resolve its relative imports,
// so point them at the real systems folder before loading it from a temp file.
async function loadManager() {
    const file = process.env.NPC_MANAGER_FILE;
    if (!file) return (await import(pathToFileURL(join(js, 'systems/npc-manager.js')).href)).default;
    const sysUrl = pathToFileURL(join(js, 'systems')).href + '/';
    const src = readFileSync(file, 'utf8').replace(/(from\s+|import\(\s*)(['"])(\.\.?\/[^'"]+)\2/g,
        (_, pre, q, rel) => `${pre}${q}${new URL(rel, sysUrl).href}${q}`);
    const dir = mkdtempSync(join(tmpdir(), 'npc-manager-old-'));
    const out = join(dir, 'npc-manager.mjs');
    writeFileSync(out, src);
    return (await import(pathToFileURL(out).href)).default;
}
const NPCManager = await loadManager();

const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const { ObjectivesManager } = await import(dataUrl(shimAim(readFileSync(join(js, 'systems/objectives-manager.js'), 'utf8'))));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const dispatcher = { on() {}, off() {}, emit() {} };

// A fake ObjectivesManager that keeps the real rules that matter here: unlockTask / unlockAim do nothing
// unless the target is still locked (then reveal + persistUnlock); completeTask marks the task done at once.
function fakeObjectives({ taskId, aimId }) {
    const calls = [];
    const status = { [taskId]: 'locked', [aimId]: 'locked' };
    const o = {
        calls, status, revealed: [], persisted: [],
        unlockTask(id) {
            calls.push(`unlockTask:${id}`);
            if (status[id] !== 'locked') return;
            status[id] = 'active';
            o.revealed.push(id);
            o.persisted.push(`task:${id}`);
        },
        unlockAim(id) {
            calls.push(`unlockAim:${id}`);
            if (status[id] !== 'locked') return;
            status[id] = 'active';
            o.revealed.push(id);
            o.persisted.push(`aim:${id}`);
            if (status[taskId] === 'locked') { status[taskId] = 'active'; o.persisted.push(`task:${taskId}`); }
        },
        async completeTask(id) {
            calls.push(`completeTask:${id}`);
            status[id] = 'completed';
        }
    };
    return o;
}

function run(config, eventData = {}) {
    window.gameState = { globalVariables: {} };
    window.currentPlayerRoom = 'hall';
    window.rooms = {};
    window.gameScenario = { rooms: {} };
    const obj = fakeObjectives({ taskId: 'T', aimId: 'A' });
    window.objectivesManager = obj;
    const m = new NPCManager(dispatcher, null);
    m.npcs.set('guard', { id: 'guard', npcType: 'person', displayName: 'Guard', roomId: 'hall', storyPath: 'guard.json', eventMappings: [config] });
    m._handleEventMapping('guard', config.eventPattern, config, eventData);
    return obj;
}

test('(a) unlockTask T before completeTask T: the task is revealed and the unlock saved', async () => {
    const obj = run({ eventPattern: 'evt_a', completeTask: 'T', unlockTask: 'T' });
    await sleep(10);
    assert.ok(obj.calls.indexOf('unlockTask:T') < obj.calls.indexOf('completeTask:T'), `order was ${obj.calls}`);
    assert.deepEqual(obj.revealed, ['T']);
    assert.deepEqual(obj.persisted, ['task:T']);
    assert.equal(obj.status.T, 'completed');
});

test('(b) unlockAim A (first task T) before completeTask T: the first task\'s unlock is saved too', async () => {
    const obj = run({ eventPattern: 'evt_b', completeTask: 'T', unlockAim: 'A' });
    await sleep(10);
    assert.ok(obj.calls.indexOf('unlockAim:A') < obj.calls.indexOf('completeTask:T'), `order was ${obj.calls}`);
    assert.deepEqual(obj.revealed, ['A']);
    assert.deepEqual(obj.persisted, ['aim:A', 'task:T']);
    assert.equal(obj.status.T, 'completed');
});

test('(c) a _reconcile re-announce runs none of unlockTask, unlockAim or completeTask', async () => {
    const obj = run({ eventPattern: 'evt_c', completeTask: 'T', unlockTask: 'T', unlockAim: 'A' }, { _reconcile: true });
    await sleep(10);
    assert.deepEqual(obj.calls, []);
    assert.equal(obj.status.T, 'locked');
});

// The real ObjectivesManager behind the real handler, fetch stubbed: the reveal toast is raised and both
// saves happen. (In the game that toast is then dropped by its staleIf, as the task completes at once.)
test('(d) real manager: unlockTask T + completeTask T posts the unlock, toasts it, then posts the completion', async () => {
    const posts = [];
    globalThis.fetch = async (url, init) => {
        posts.push(String(url));
        return { ok: true, status: 200, headers: { get: () => null }, json: async () => ({ success: true }), text: async () => '{"success":true}' };
    };
    const alerts = [];
    window.gameState = { globalVariables: {}, objectives: null };
    window.breakEscapeConfig = { gameId: 7 };
    window.gameAlert = (msg, kind, title) => alerts.push(`${title}: ${msg}`);
    window.currentPlayerRoom = 'hall';
    window.rooms = {};
    window.gameScenario = { rooms: {} };
    const om = new ObjectivesManager({ on() {}, off() {}, emit() {} });
    om.initialize([{ aimId: 'A', title: 'Aim A', status: 'active', order: 0,
        tasks: [{ taskId: 'T', title: 'Task T', type: 'custom', status: 'locked' }] }]);
    window.objectivesManager = om;
    const config = { eventPattern: 'evt_d', completeTask: 'T', unlockTask: 'T' };
    const m = new NPCManager(dispatcher, null);
    m.npcs.set('guard', { id: 'guard', npcType: 'person', displayName: 'Guard', roomId: 'hall', storyPath: 'guard.json', eventMappings: [config] });
    m._handleEventMapping('guard', 'evt_d', config, {});
    await sleep(50);
    const unlockAt = posts.findIndex((u) => u.endsWith('/games/7/objectives/unlock'));
    const doneAt = posts.findIndex((u) => u.endsWith('/games/7/objectives/tasks/T'));
    assert.ok(unlockAt >= 0, `no unlock POST: ${posts}`);
    assert.ok(alerts.some((a) => /Task T/.test(a) && /unlock|New|Task/i.test(a)), `no unlock toast: ${alerts}`);
    assert.ok(doneAt > unlockAt, `completion POST not after the unlock: ${posts}`);
    assert.equal(om.taskIndex.T.status, 'completed');
});
