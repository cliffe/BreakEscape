// The room-load refusal memo (systems/room-load-refusals.js) is cleared by every path that opens a
// room, through the one helper ApiClient.clearRoomRefusal: the unlock_door action
// (systems/apply-actions.js), an NPC unlock (systems/npc-game-bridge.js), a propped door
// (systems/npc-workarounds.js). Door unlocks are covered in room-load-refusal-clear.test.mjs.
// Run with: node test/js/room-refusal-clear-paths.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, mkdtempSync, rmSync, readFileSync, copyFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { createRefusalMemo } from '../../public/break_escape/js/systems/room-load-refusals.js';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'refusal-paths-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const put = (name, text) => writeFileSync(join(dir, name), text);
put('package.json', '{"type":"module"}\n');
put('config.js', 'export const getApiBase = () => "/api";\nexport const getCsrfToken = () => "t";\n');
copyFileSync(join(js, 'api-client.js'), join(dir, 'api-client.js'));
put('display-dashes.mjs', 'export const displayDashes = s => s;\n');
put('author-html.mjs', 'export const authorHtml = s => s;\n');
put('conditional-text.mjs', 'export const resolveObjectField = (o, k) => o && o[k];\n');
put('global-writer.mjs', 'export function writeGlobal() { return { changed: true }; }\n');
put('social-intel.mjs', 'export const grantFact = () => ({}); export const readyToastText = () => ""; export const readyToastTitle = () => "";\n');
put('apply-actions.mjs', readFileSync(join(js, 'systems/apply-actions.js'), 'utf8')
    .replace("'../utils/display-dashes.js'", "'./display-dashes.mjs'")
    .replace("'../utils/author-html.js'", "'./author-html.mjs'")
    .replace("'../utils/conditional-text.js'", "'./conditional-text.mjs'")
    .replace("'./global-writer.js'", "'./global-writer.mjs'")
    .replace("'./social-intel.js'", "'./social-intel.mjs'"));
writeFileSync(join(dir, 'npc-game-bridge.mjs'), readFileSync(join(js, 'systems/npc-game-bridge.js'), 'utf8'));
copyFileSync(join(js, 'systems/npc-workarounds.js'), join(dir, 'npc-workarounds.mjs'));

const memo = createRefusalMemo();
const memoClearer = id => memo.clear(id);
globalThis.window = { clearRoomRefusal: memoClearer, gameState: { globalVariables: {} } };
const { ApiClient } = await import(pathToFileURL(join(dir, 'api-client.js')));
const { applyActions } = await import(pathToFileURL(join(dir, 'apply-actions.mjs')));
const { NPCGameBridge } = await import(pathToFileURL(join(dir, 'npc-game-bridge.mjs')));
const { openProppedDoor } = await import(pathToFileURL(join(dir, 'npc-workarounds.mjs')));

// A speculative load as core/rooms.js makes it: skipped while the memo holds a refusal, else a request
let requests;
function speculativeLoad(roomId) {
    if (memo.has(roomId)) return 'skipped';
    requests.push(roomId);
    memo.note(roomId);   // the server refuses again (403)
    return 'requested';
}
function setup() {
    requests = [];
    for (const r of ['vault', 'annex']) memo.clear(r);
    assert.equal(speculativeLoad('vault'), 'requested');
    assert.equal(speculativeLoad('annex'), 'requested');
    assert.equal(speculativeLoad('vault'), 'skipped', 'the refusal holds before the unlock');
    requests = [];
    window.ApiClient = ApiClient;
    window.clearRoomRefusal = memoClearer;   // importing doors.js pulls in the real rooms module, which replaces it
}

test('unlock_door action (server-sent): clears the room, a later speculative load asks again, others stay refused', () => {
    setup();
    applyActions([{ type: 'unlock_door', room_id: 'vault' }], { source: 'flag_reward' });
    assert.equal(memo.has('vault'), false);
    assert.equal(speculativeLoad('vault'), 'requested');
    assert.deepEqual(requests, ['vault']);
    assert.equal(memo.has('annex'), true, 'an unrelated room is untouched');
    assert.equal(speculativeLoad('annex'), 'skipped');
});

test('unlock_door action from a deduction server effect clears it too', () => {
    setup();
    applyActions([{ type: 'unlock_door', room_id: 'annex' }], { source: 'deduction_server' });
    assert.equal(speculativeLoad('annex'), 'requested');
    assert.equal(speculativeLoad('vault'), 'skipped');
});

test('NPC unlock (NPCGameBridge.unlockDoor): the real ApiClient.unlock clears the room, and only that room', async () => {
    setup();
    // Real ApiClient.unlock and clearRoomRefusal; only the network post is stubbed
    const realPost = ApiClient.post;
    ApiClient.post = async () => ({ success: true });
    try {
        window.breakEscapeConfig = { gameId: 7 };
        window.rooms = {}; window.gameScenario = { rooms: { vault: { locked: true } } };
        const out = await new NPCGameBridge().unlockDoor('vault', 'guard');
        assert.equal(out.success, true);
        assert.equal(speculativeLoad('vault'), 'requested');
        assert.equal(speculativeLoad('annex'), 'skipped');
    } finally { ApiClient.post = realPost; }
});

test('NPC unlock the server denies leaves the refusal in place', async () => {
    setup();
    const realPost = ApiClient.post;
    ApiClient.post = async () => ({ success: false });
    try {
        window.breakEscapeConfig = { gameId: 7 };
        const out = await new NPCGameBridge().unlockDoor('vault', 'guard');
        assert.equal(out.success, false);
        assert.equal(speculativeLoad('vault'), 'skipped');
    } finally { ApiClient.post = realPost; }
});

test('unlock_door action from a client-only source leaves the refusal in place', () => {
    setup();
    applyActions([{ type: 'unlock_door', room_id: 'vault' }], { source: 'client' });
    assert.equal(speculativeLoad('vault'), 'skipped');
});

test('doors.js unlockDoor clears the door\'s connected room, and a throwing clearer cannot escape', async () => {
    setup();
    const { unlockDoor } = await import(pathToFileURL(join(js, 'systems/doors.js')));
    window.clearRoomRefusal = memoClearer;
    Object.assign(window, { eventDispatcher: { emit() {} }, game: { scene: { isActive: () => true } },
        rooms: { lobby: { doorSprites: [] }, vault: { doorSprites: [] } }, roomPositions: {}, gameScenario: { rooms: {} }, pathfindingManager: null });
    const sprite = () => ({ x: 1, y: 1, body: { enable: true }, scene: null, setActive() {}, destroy() {},
        doorProperties: { roomId: 'lobby', connectedRoom: 'vault', direction: 'north', worldX: 1, worldY: 1, locked: true } });
    unlockDoor(sprite(), null);
    assert.equal(speculativeLoad('vault'), 'requested');
    assert.equal(speculativeLoad('annex'), 'skipped');
    const keep = window.ApiClient;
    window.ApiClient = { clearRoomRefusal() { throw new Error('boom'); } };
    const s = sprite();
    assert.doesNotThrow(() => unlockDoor(s, null));
    assert.equal(s.doorProperties.locked, false);
    window.ApiClient = keep;
});

test('propped door (openProppedDoor) clears the room even with no room data to cache', () => {
    setup();
    const w = { ApiClient, rooms: {}, gameScenario: { rooms: {} } };
    openProppedDoor('vault', null, w);
    assert.equal(speculativeLoad('vault'), 'requested');
    assert.equal(speculativeLoad('annex'), 'skipped');
});

test('ApiClient.clearRoomRefusal ignores empty ids and survives a throwing clearer', () => {
    setup();
    ApiClient.clearRoomRefusal(null, '', undefined);
    assert.equal(memo.has('vault'), true);
    const keep = window.clearRoomRefusal;
    window.clearRoomRefusal = () => { throw new Error('boom'); };
    assert.doesNotThrow(() => ApiClient.clearRoomRefusal('vault'));
    window.clearRoomRefusal = keep;
});
