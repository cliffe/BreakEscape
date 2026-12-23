// The concluding beat after a failed save (backlog m1, 2026-11-13; docs/achitechture/CONCLUDE_RACE_REVIEW_R1.md).
//
// The last task completes on the beat that sets the mission's gate global. If the state sync carrying
// that global fails (a moment's drop) while the completion POST gets through, the server warns "not yet".
// On the old code the task then finished locally, a "Not Yet" toast showed, and nothing posted it
// again once the connection came back: the player sat there until a reload. Now one re-check is armed,
// the next successful sync (which carries the global as a delta) runs it, and the server's idempotent
// re-completion concludes through the ordinary path.
//
// The real ObjectivesManager and the real StateSync run; only fetch is a fake server that holds the
// globals it was sent and applies the gate. OM_SRC=<file> runs another objectives-manager.js (the
// main-branch check: the first test fails there).
//
// Run with: node test/js/conclude-after-failed-save.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { shimAim } from './helpers/aim-shim.mjs';

console.log = () => {};
console.info = () => {};
console.warn = () => {};
console.error = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'conclude-failed-save-'));
const toMjs = (s) => s.replace(/'\.\/(api-client|config)\.js'/g, "'./$1.mjs'");
const copy = (src, name, fix = (s) => s) => writeFileSync(join(dir, name), fix(readFileSync(join(js, src), 'utf8')));
copy('config.js', 'config.mjs');
copy('api-client.js', 'api-client.mjs', toMjs);
copy('state-sync.js', 'state-sync.mjs', toMjs);

globalThis.window = { gameState: { globalVariables: {} }, breakEscapeConfig: {} };
globalThis.document = { querySelector: () => null, addEventListener() {}, removeEventListener() {} };

const omSrc = readFileSync(process.env.OM_SRC || join(js, 'systems/objectives-manager.js'), 'utf8');
const { ObjectivesManager } = await import('data:text/javascript;base64,' + Buffer.from(shimAim(omSrc)).toString('base64'));
const { StateSync } = await import(pathToFileURL(join(dir, 'state-sync.mjs')).href);

const settle = async () => { for (let i = 0; i < 30; i++) await new Promise((r) => setImmediate(r)); };
const WARNING = 'Complete required objectives first to conclude the mission.';

function aims() {
    return [{
        aimId: 'finish', title: 'Finish', status: 'active', order: 0,
        missionConclusion: true,
        concludeRequires: { globals: ['gate_global'] },
        tasks: [{ taskId: 'final_task', title: 'Final', type: 'custom', status: 'active' }]
    }];
}

/**
 * A page and a fake server. server.online false: every request throws (offline). dropSyncs n: the next
 * n PUT /sync_state throw while completion POSTs still get through (the moment's drop at the last beat).
 */
function boot({ server = null, taskStatus = 'active' } = {}) {
    const srv = server || { globals: { other: 'same' }, taskDone: false, concludedAt: null, online: true, dropSyncs: 0, puts: [], posts: 0 };
    const listeners = new Map();
    const alerts = [];
    const emitted = [];
    globalThis.window = {
        gameState: { globalVariables: { other: 'same' } },
        breakEscapeConfig: { gameId: 1, apiBasePath: '/games/1', csrfToken: 't' },
        currentRoom: { name: 'lobby' },
        gameAlert: (msg, kind, title) => alerts.push({ msg, title }),
        addEventListener(type, fn) { if (!listeners.has(type)) listeners.set(type, []); listeners.get(type).push(fn); },
        removeEventListener(type, fn) { listeners.set(type, (listeners.get(type) || []).filter((f) => f !== fn)); },
        dispatchEvent(ev) { for (const fn of listeners.get(ev.type) || []) fn(ev); return true; }
    };
    globalThis.document = { querySelector: () => null, addEventListener() {}, removeEventListener() {} };
    globalThis.fetch = async (url, init = {}) => {
        if (!srv.online) throw new TypeError('Failed to fetch');
        const u = String(url);
        if (u.includes('sync_state')) {
            if (srv.dropSyncs > 0) { srv.dropSyncs -= 1; throw new TypeError('Failed to fetch'); }
            const body = JSON.parse(init.body);
            srv.puts.push(body);
            Object.assign(srv.globals, body.globalVariables || {});
            return { ok: true, status: 200, statusText: '', json: async () => ({ success: true }) };
        }
        srv.posts += 1;
        const gateMet = srv.globals.gate_global === true;
        let answer;
        if (srv.taskDone) {
            answer = { success: true, taskId: 'final_task', message: 'Already completed', missionConcluded: false };
            if (!srv.concludedAt && gateMet) { srv.concludedAt = 'now'; answer.missionConcluded = true; }
            if (srv.concludedAt && !answer.missionConcluded) answer.missionConcludedAt = '2026-12-22T10:00:00Z';
            if (!srv.concludedAt) answer.warning = WARNING;
        } else {
            srv.taskDone = true;
            if (gateMet) { srv.concludedAt = 'now'; answer = { success: true, taskId: 'final_task', missionConcluded: true }; }
            else answer = { success: true, taskId: 'final_task', warning: WARNING };
        }
        return { ok: true, status: 200, redirected: false, json: async () => answer };
    };
    const s = new StateSync();
    s.seedFromBootstrap({ savedGlobalVariables: { ...srv.globals } });
    window.gameState.globalVariables = { ...srv.globals };
    window.stateSync = s;
    const m = new ObjectivesManager({ on() {}, emit(name, payload) { emitted.push(name); } });
    m._retryDelaysMs = [];
    const data = aims();
    data[0].tasks[0].status = taskStatus;
    if (taskStatus === 'completed') data[0].status = 'completed';
    m.initialize(data);
    const online = async () => { srv.online = true; window.dispatchEvent({ type: 'online' }); await settle(); };
    const concluded = () => emitted.filter((n) => n === 'mission_concluded').length;
    return { srv, s, m, alerts, emitted, online, concluded, titles: () => alerts.map((a) => a.title) };
}

test('a save that drops at the concluding beat concludes once the connection is back, with no reload', async () => {
    const { srv, s, m, online, concluded, titles } = boot();
    srv.dropSyncs = 3; // the pre-flush and both flushes of the warning branch
    window.gameState.globalVariables.gate_global = true; // the beat sets the gate global
    await m.completeTask('final_task');
    assert.equal(concluded(), 0, 'the server has not got the global, so no ending yet');
    assert.ok(!titles().includes('Not Yet…'), 'no "Not Yet" over a save that merely failed');
    assert.ok(titles().includes('Connection Lost'), 'the toast says the connection dropped');
    const postsBefore = srv.posts;

    srv.online = false; // still a moment of nothing
    await online(); // back: online asks for a sync, the sync lands, the re-check runs
    assert.equal(concluded(), 1, 'the mission concluded through the ordinary path');
    assert.equal(srv.posts, postsBefore + 1, 'one re-post of the task');
    assert.equal(srv.concludedAt, 'now');
    const carried = srv.puts.find((p) => p.globalVariables && 'gate_global' in p.globalVariables);
    assert.ok(carried, 'the sync carried the gate global');
    assert.ok(!('other' in carried.globalVariables), 'as a delta: unchanged globals are not re-sent');

    await s.sync(); window.dispatchEvent({ type: 'break-escape:sync-ok' }); await settle();
    assert.equal(srv.posts, postsBefore + 1, 'no further re-post after the conclusion');
    assert.equal(concluded(), 1, 'never concluded twice');
});

test('never offline: concludes on the first POST, and later syncs post nothing more', async () => {
    const { srv, m, concluded, titles } = boot();
    window.gameState.globalVariables.gate_global = true;
    await m.completeTask('final_task');
    assert.equal(concluded(), 1);
    assert.equal(srv.posts, 1);
    assert.ok(!titles().includes('Connection Lost'));
    window.dispatchEvent({ type: 'break-escape:sync-ok' }); await settle();
    assert.equal(srv.posts, 1, 'no re-check was armed');
});

test('still offline: nothing posts and nothing concludes until a sync lands', async () => {
    const { srv, s, m, concluded, titles } = boot();
    srv.dropSyncs = 3;
    window.gameState.globalVariables.gate_global = true;
    await m.completeTask('final_task');
    const postsBefore = srv.posts;
    srv.online = false;
    window.dispatchEvent({ type: 'online' }); // a false 'online' (the network is still down)
    await settle();
    assert.equal(await s.sync(), false, 'the sync fails');
    await settle();
    assert.equal(srv.posts, postsBefore, 'no re-post while the save cannot land');
    assert.equal(concluded(), 0);
    assert.ok(titles().includes('Connection Lost'));
    srv.online = true;
    assert.equal(await s.sync(), true);
    await settle();
    assert.equal(concluded(), 1, 'the first sync that lands concludes it');
});

test('refused for a genuine reason: the server keeps the "Not Yet", and only once', async () => {
    // (a) the save landed, the gate global is simply not set: the ordinary Not Yet, nothing armed.
    const a = boot();
    await a.m.completeTask('final_task');
    assert.ok(a.titles().includes('Not Yet…'));
    assert.ok(!a.titles().includes('Connection Lost'));
    const p = a.srv.posts;
    window.dispatchEvent({ type: 'break-escape:sync-ok' }); await settle();
    assert.equal(a.srv.posts, p, 'a genuine refusal arms nothing');

    // (b) the save failed and the gate is genuinely unmet too: the re-check gets the server's Not Yet.
    const b = boot();
    b.srv.dropSyncs = 3;
    window.gameState.globalVariables.unrelated = 1; // something to sync, but not the gate global
    await b.m.completeTask('final_task');
    assert.ok(b.titles().includes('Connection Lost'));
    await b.s.sync(); await settle();
    assert.equal(b.concluded(), 0, 'the server stays the judge');
    assert.equal(b.titles().filter((t) => t === 'Not Yet…').length, 1, 'the real refusal shows once');
    const q = b.srv.posts;
    window.gameState.globalVariables.unrelated = 2;
    await b.s.sync(); await settle();
    assert.equal(b.srv.posts, q, 'one-shot: no re-post on the following sync');
});

test('reload in between: the new page arms nothing, posts nothing and concludes nothing by itself', async () => {
    const first = boot();
    first.srv.dropSyncs = 3;
    window.gameState.globalVariables.gate_global = true;
    await first.m.completeTask('final_task');
    first.srv.online = true;
    // Reload: the pagehide flush got the global through; the server holds the task as completed.
    Object.assign(first.srv.globals, { gate_global: true });
    const second = boot({ server: first.srv, taskStatus: 'completed' });
    const p = second.srv.posts;
    window.gameState.globalVariables.something = true;
    await second.s.sync(); await settle();
    assert.equal(second.srv.posts, p, 'the reloaded page has no re-check armed');
    assert.equal(second.concluded(), 0, 'and does not conclude on its own');
});

test('two quick syncs: one re-post, one conclusion', async () => {
    const { srv, s, m, concluded } = boot();
    srv.dropSyncs = 3;
    window.gameState.globalVariables.gate_global = true;
    await m.completeTask('final_task');
    const p = srv.posts;
    const [r1, r2] = await Promise.all([s.sync(), s.sync()]);
    window.dispatchEvent({ type: 'break-escape:sync-ok' }); // and a stray second event at once
    await settle();
    assert.ok(r1 && r2);
    assert.equal(srv.posts, p + 1, 'exactly one re-post');
    assert.equal(concluded(), 1, 'exactly one conclusion');
});

test('a re-post whose answer is lost waits for the next sync, then concludes once', async () => {
    const { srv, s, m, concluded } = boot();
    srv.dropSyncs = 3;
    window.gameState.globalVariables.gate_global = true;
    await m.completeTask('final_task');
    const realFetch = globalThis.fetch;
    let dropPost = true;
    globalThis.fetch = async (url, init) => {
        if (dropPost && !String(url).includes('sync_state')) { dropPost = false; throw new TypeError('Failed to fetch'); }
        return realFetch(url, init);
    };
    await s.sync(); await settle();
    assert.equal(concluded(), 0, 'the re-post got no answer');
    window.gameState.globalVariables.tick = 1;
    await s.sync(); await settle();
    assert.equal(concluded(), 1, 'the next landed sync re-posts and concludes');
    window.gameState.globalVariables.tick = 2;
    await s.sync(); await settle();
    assert.equal(concluded(), 1);
});
