// The refusal memo is cleared when a room is unlocked: on both ApiClient.unlock success paths
// (plain and second-step), and when roomDataCache.set receives the room (core/rooms.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, mkdtempSync, rmSync, readFileSync, copyFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { createRefusalMemo } from '../../public/break_escape/js/systems/room-load-refusals.js';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'refusal-clear-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
writeFileSync(join(dir, 'config.js'), 'export const getApiBase = () => "/api";\nexport const getCsrfToken = () => "t";\n');
copyFileSync(join(js, 'api-client.js'), join(dir, 'api-client.js'));
const memo = createRefusalMemo();
const cleared = [];
globalThis.window = { clearRoomRefusal: (id) => { cleared.push(id); memo.clear(id); } };
const { ApiClient } = await import(pathToFileURL(join(dir, 'api-client.js')));
const reply = (body, status = 200) => { globalThis.fetch = async () => ({ ok: status < 400, status, json: async () => body }); };

test('ApiClient.unlock: a successful door unlock clears the room\'s refusal', async () => {
    cleared.length = 0; memo.note('porch');
    reply({ success: true });
    await ApiClient.unlock('door', 'porch', 'k', 'key');
    assert.deepEqual(cleared, ['porch']);
    assert.equal(memo.has('porch'), false);
});

test('ApiClient.unlock: a failed door unlock, or an object unlock, clears nothing', async () => {
    cleared.length = 0; memo.note('porch');
    reply({ success: false });
    await ApiClient.unlock('door', 'porch', 'k', 'key');
    reply({ success: true });
    await ApiClient.unlock('object', 'porch', 'k', 'key');
    assert.deepEqual(cleared, []);
    assert.equal(memo.has('porch'), true);
});

test('ApiClient.unlock: the second-step success path clears it too', async () => {
    cleared.length = 0; memo.note('porch');
    reply({ success: false, secondStep: true });
    window.lockStep = { run: async () => ({ success: true }) };
    const out = await ApiClient.unlock('door', 'porch', 'k', 'key');
    assert.equal(out.success, true);
    assert.deepEqual(cleared, ['porch']);
    assert.equal(memo.has('porch'), false);
});

test('ApiClient.unlock: a second step the player fails or cancels clears nothing', async () => {
    cleared.length = 0; memo.note('porch');
    reply({ success: false, secondStep: true });
    window.lockStep = { run: async () => ({ success: false }) };
    await ApiClient.unlock('door', 'porch', 'k', 'key');
    assert.deepEqual(cleared, []);
});

test('core/rooms.js: roomDataCache.set (the unlock answer carrying the room) clears the refusal', () => {
    const src = readFileSync(join(js, 'core/rooms.js'), 'utf8');
    const start = src.indexOf('const roomDataCache = new Map();');
    const end = src.indexOf('// ===== ITEM POOL MANAGEMENT');
    assert.ok(start > 0 && end > start);
    const win = {};
    const run = new Function('window', 'createRefusalMemo', `${src.slice(start, end)}; return { roomDataCache, roomRefusals };`);
    const { roomDataCache, roomRefusals } = run(win, createRefusalMemo);
    roomRefusals.note('porch');
    assert.equal(win.roomDataCache, roomDataCache);
    roomDataCache.set('porch', { type: 'room_office' });
    assert.equal(roomRefusals.has('porch'), false);
    assert.deepEqual(roomDataCache.get('porch'), { type: 'room_office' }, 'the cache still stores the data');
    roomRefusals.note('annex');
    win.clearRoomRefusal('annex');
    assert.equal(roomRefusals.has('annex'), false);
});
