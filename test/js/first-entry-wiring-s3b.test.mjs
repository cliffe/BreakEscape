// Room preload S3b R2 fix tests: the call-site wiring of firstEntry, using the real source.
//   - interactions.js: handleObjectInteraction and tryInteractWithNPC consult firstEntry.blocksSprite, and the
//     hostile punch in tryInteractWithNPC runs before that block (a pending or failed room never stops combat);
//   - room-state-sync.js: a 403 on update_room calls firstEntry.onRefused with the call's roomId.
//   - room-wake.js: a 403 for a room the player is not in sends nothing and promotes nothing; a failed room
//     stays failed until a re-run is confirmed.
// Run with: node --test test/js/first-entry-wiring-s3b.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createFirstEntry } from '../../public/break_escape/js/systems/room-wake.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js/systems');
const flush = async () => { for (let i = 0; i < 40; i++) await Promise.resolve(); };
for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};

function sliceFn(src, from, to) {
    const a = src.indexOf(from);
    const b = src.indexOf(to, a);
    assert.ok(a >= 0 && b > a, `could not slice ${from}`);
    return src.slice(a, b);
}

// ---- interactions.js ---------------------------------------------------------

const isrc = readFileSync(join(root, 'interactions.js'), 'utf8');
const tryBody = sliceFn(isrc, 'export function tryInteractWithNPC(', '// Simple range check for click-based interactions').replace('export function', 'function');
const handleHead = sliceFn(isrc, 'export function handleObjectInteraction(', 'window.noteInteractionSource?.(sprite);').replace('export function', 'function') + '\n    globalThis.__started = true;\n}';

function npcWorld({ hostile = false, blocked = false } = {}) {
    const log = { punches: [], handled: [], toasts: [] };
    globalThis.window = {
        player: { x: 0, y: 0 },
        firstEntry: { blocksSprite: () => blocked },
        npcHostileSystem: { isNPCHostile: () => hostile },
        playerCombat: { attack: (p) => log.punches.push(p) }
    };
    const fn = new Function('handleObjectInteraction', 'npcReachDistSq', 'getInteractionDistance', 'seatedNpcReachDistSq', 'INTERACTION_RANGE',
        'interactionLineClear', 'showPastTalkingToast',
        `${tryBody}; return tryInteractWithNPC;`)(
        (s) => log.handled.push(s), (p, s, d) => d, () => 0, (p, s, d) => d, 32, () => true, (id) => log.toasts.push(id));
    return { fn, log };
}
const npc = { _isNPC: true, npcId: 'n1', x: 10, y: 10 };

test('wiring: tryInteractWithNPC does not talk in a blocked room, and says so by returning false', () => {
    const { fn, log } = npcWorld({ blocked: true });
    assert.equal(fn(npc), false);
    assert.deepEqual(log.handled, []);
});

test('wiring: tryInteractWithNPC talks when the room is not blocked', () => {
    const { fn, log } = npcWorld({ blocked: false });
    assert.equal(fn(npc), true);
    assert.equal(log.handled.length, 1);
});

test('m1: a hostile NPC in a pending or failed room is still punched', () => {
    const { fn, log } = npcWorld({ hostile: true, blocked: true });
    assert.equal(fn(npc), true);
    assert.equal(log.punches.length, 1, 'the punch is not held up by the handshake');
    assert.deepEqual(log.handled, []);
});

test('wiring: handleObjectInteraction consults blocksSprite before anything else happens', () => {
    for (const blocked of [true, false]) {
        const asked = [];
        globalThis.window = { firstEntry: { blocksSprite: (s) => { asked.push(s); return blocked; } }, noteInteractionSource() {} };
        const fn = new Function(`${handleHead}; return handleObjectInteraction;`)();
        globalThis.__started = false;
        const sprite = { name: 's', objectId: 'o' };
        fn(sprite);
        assert.deepEqual(asked, [sprite], 'blocksSprite was asked about the sprite');
        assert.equal(globalThis.__started, !blocked, blocked ? 'a blocked room stops the interaction' : 'an open room goes on');
    }
});

// ---- room-state-sync.js --------------------------------------------------------

test('wiring: a 403 on update_room calls firstEntry.onRefused with the roomId; a 200 and other statuses do not', async () => {
    const refused = [];
    globalThis.window = { breakEscapeConfig: { gameId: 1 }, firstEntry: { onRefused: (id) => refused.push(id) } };
    globalThis.document = { querySelector: () => null };
    const mod = await import('../../public/break_escape/js/systems/room-state-sync.js');
    let status = 403;
    globalThis.fetch = async () => ({ status, ok: status < 400, json: async () => ({ success: status === 200 }) });
    await mod.updateObjectState('lab', 'o1', { a: 1 });
    assert.deepEqual(refused, ['lab']);
    status = 200;
    await mod.updateObjectState('lab2', 'o1', { a: 1 });
    status = 500;
    await mod.updateObjectState('lab3', 'o1', { a: 1 });
    assert.deepEqual(refused, ['lab'], 'only a 403 asks for the re-run');
});

// ---- room-wake.js: M1 and m2 -------------------------------------------------------

function world({ send, current = 'hall' } = {}) {
    const cleared = [];
    const win = {
        currentPlayerRoom: current,
        rooms: { x: { map: {} }, hall: { map: {} } },
        roomDormancy: { isDormant: () => false, wake() {} },
        roomPreload: { enabled: () => true, isUnpromoted: () => false, clearUnpromoted: (id) => cleared.push(id), noteHandshake() {} }
    };
    const fe = createFirstEntry({ win, send, setT: () => ({}), clearT: () => {}, timeoutMs: 4000 });
    return { fe, win, cleared };
}

test('M1: a 403 for a room the player is not in sends nothing and promotes nothing', async () => {
    const calls = [];
    const { fe, cleared } = world({ send: async (id) => { calls.push(id); return { success: true }; } });
    assert.equal(fe.onRefused('x'), false, 'x is awake (an NPC opened its door) but the player is in hall');
    await flush();
    assert.deepEqual(calls, [], 'no unlock POST');
    assert.deepEqual(cleared, [], 'no promotion');
    assert.deepEqual(fe.pendingRooms(), []);
});

test('M1: the room the player is in still re-runs once', async () => {
    const calls = [];
    const { fe, win } = world({ current: 'x', send: async (id) => { calls.push(id); return { success: true }; } });
    assert.equal(fe.onRefused('x'), true);
    await flush();
    assert.deepEqual(calls, ['x']);
    assert.equal(fe.onRefused('x'), false, 'once per stay');
    win.currentPlayerRoom = 'hall';
    assert.equal(fe.onRefused('x'), false);
});

test('m2: a soft re-run that fails leaves a failed room failed; a confirmed one lifts it', async () => {
    let ok = false;
    const attempts = [];
    const { fe, win } = world({
        current: 'x',
        send: (id) => { attempts.push(id); return Promise.resolve(ok ? { success: true } : null); }
    });
    // Fail the room first through the hard path: three null answers
    win.roomPreload.isUnpromoted = () => true;
    win.rooms.x.unpromoted = true;
    win.currentPlayerRoom = 'hall';
    fe.holdEntry('x');
    await flush();
    // null answers resolve at once, so three attempts have run
    assert.equal(attempts.length, 3);
    assert.deepEqual(fe.failedRooms(), ['x']);
    win.currentPlayerRoom = 'x';
    assert.equal(fe.onRefused('x'), true);
    await flush();
    assert.deepEqual(fe.failedRooms(), ['x'], 'the soft re-run failed: the block stays');
    fe.onLeave('x');   // a fresh stay lifts the mark by design; fail it again, then confirm through a re-run
    win.rooms.x.unpromoted = true;
    fe.holdEntry('x');
    await flush();
    assert.deepEqual(fe.failedRooms(), ['x']);
    ok = true;
    assert.equal(fe.onRefused('x'), true);
    await flush();
    assert.deepEqual(fe.failedRooms(), [], 'a confirmed re-run clears it');
});
