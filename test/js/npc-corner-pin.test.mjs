// Hostile NPCs in a wall corner must not pin the player: a step away from both
// still moves, and a KO'd NPC no longer blocks. Harness as npc-player-push.test.mjs
// (createNPCCollision process callback on a fake scene).
// Run with: node --test test/js/npc-corner-pin.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'npc-corner-pin-'));
writeFileSync(join(dir, 'constants.mjs'), readFileSync(join(js, 'utils/constants.js'), 'utf8'));
writeFileSync(join(dir, 'npc-direction.mjs'), readFileSync(join(js, 'systems/npc-direction.js'), 'utf8'));
writeFileSync(join(dir, 'npc-sprite-style.mjs'), readFileSync(join(js, 'systems/npc-sprite-style.js'), 'utf8'));
writeFileSync(join(dir, 'npc-sprites.mjs'), readFileSync(join(js, 'systems/npc-sprites.js'), 'utf8')
    .replace("'../utils/constants.js'", "'./constants.mjs'")
    .replace("'./npc-direction.js'", "'./npc-direction.mjs'")
    .replace("'./npc-sprite-style.js'", "'./npc-sprite-style.mjs'"));

globalThis.window = { rooms: {} };
globalThis.Phaser = { AUTO: 0, Scale: { NONE: 0, CENTER_BOTH: 0, FIT: 0 }, Geom: { Rectangle: class { constructor(x, y, w, h) { Object.assign(this, { x, y, width: w, height: h }); } static Overlaps(a, b) { return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y; } } } };
const quiet = console.log;
console.log = () => {};
const mod = await import(pathToFileURL(join(dir, 'npc-sprites.mjs')).href);
console.log = quiet;
const { createNPCCollision, createNPCSprite, blockPlayerIntoNpc, keepsRouteAgainstPlayer } = mod;

const fakeBody = (x, y, extra = {}) => {
    const position = { x, y };
    return {
        get x() { return position.x; },
        get y() { return position.y; },
        width: 16, height: 10, position, ...extra,
    };
};
const overlapRectOver = (statics) => (x, y, w, h, dyn, stat) => !stat ? [] :
    statics.filter(b => x < b.x + b.width && x + w > b.x && y < b.y + b.height && y + h > b.y);

// North wall y 0..8, west rack as a static. Player feet 16x10 sit ~11 px below the wall
// (within PLAYER_WALL_MARGIN_PX) and beside the rack, as in the live m10 report.
const WALL = { body: { left: 0, top: 0, right: 320, bottom: 8 } };
const RACK = { x: 0, y: 8, width: 16, height: 80, enable: true };

function cornerHarness({ ko = false, holdsGround = true, npcMoving = true } = {}) {
    const processes = [];
    const handlers = {};
    const scene = {
        physics: {
            add: { collider: (a, b, c, p) => { processes.push({ npc: a, process: p }); } },
            world: { on: (ev, fn) => { handlers[ev] = fn; } },
            overlapRect: overlapRectOver([RACK]),
        },
    };
    const player = {
        currentRoom: 'server_hall',
        body: fakeBody(20, 19, { prev: { x: 20, y: 19 }, velocity: { x: 0, y: 0 } }),
    };
    const mkNpc = (id, x, y) => ({
        npcId: id,
        _holdsGround: holdsGround,
        body: {
            x, y, width: 16, height: 10,
            pushable: holdsGround ? false : true,
            enable: true,
            checkCollision: { none: false },
            velocity: { x: 0, y: npcMoving ? -40 : 0 },
        },
    });
    // South and east of the player: both overlap the feet box, boxing the player into the corner.
    const npcA = mkNpc('hall_guard_a', 20, 25);
    const npcB = mkNpc('hall_guard_b', 32, 19);
    window.rooms = {
        server_hall: {
            wallCollisionBoxes: [WALL],
            doorSprites: [],
            npcSprites: [npcA, npcB],
        },
    };
    window.player = player;
    window.npcBehaviorManager = {
        getBehavior: (id) => ({
            roomId: 'server_hall',
            isMoving: npcMoving,
            config: { patrol: { enabled: true } },
        }),
    };
    window.npcHostileSystem = {
        isNPCHostile: () => true,
        isNPCKO: () => ko,
    };
    console.log = () => {};
    createNPCCollision(scene, npcA, player);
    createNPCCollision(scene, npcB, player);
    console.log = quiet;
    const runProcesses = () => {
        for (const { npc, process } of processes) process(npc, player);
    };
    return { player, npcA, npcB, runProcesses, step: () => handlers.worldstep?.() };
}

function applyStep(player, x, y, vx, vy) {
    player.body.prev = { x: player.body.position.x, y: player.body.position.y };
    player.body.position.x = x;
    player.body.position.y = y;
    player.body.velocity.x = vx;
    player.body.velocity.y = vy;
}

test('holdsGround hostile counts as routed until KO; a plain hostile patroller does not', () => {
    window.npcHostileSystem = { isNPCHostile: () => true, isNPCKO: (id) => id === 'k' };
    const patrol = { config: { patrol: { enabled: true } } };
    assert.equal(keepsRouteAgainstPlayer(patrol, 'g', true), true, 'pushable:false hostile is routed');
    assert.equal(keepsRouteAgainstPlayer(patrol, 'k', true), false, 'KO ends the hold');
    assert.equal(keepsRouteAgainstPlayer(patrol, 'h', false), false, 'hostile without holdsGround is not routed');
    delete window.npcHostileSystem;
});

test('two holdsGround hostiles in a wall corner: a step away from both still moves the player', () => {
    const h = cornerHarness({ holdsGround: true, npcMoving: true });
    const startX = h.player.body.position.x;
    const startY = h.player.body.position.y;
    // Away from the south NPC (lower y) and the east NPC (lower x): north-west, still overlapping.
    applyStep(h.player, 18, 17, -80, -150);
    h.runProcesses();
    const x = h.player.body.position.x;
    const y = h.player.body.position.y;
    assert.notEqual(x === startX && y === startY, true,
        `away step was cancelled: still at (${x}, ${y})`);
    assert.ok(x <= startX && y <= startY, `moved toward the NPCs instead: (${x}, ${y})`);
    assert.ok(x < startX || y < startY, `no displacement after away step: (${x}, ${y})`);
});

test('two holdsGround hostiles: sequential blockPlayerIntoNpc does not undo a step away from both', () => {
    const npcA = { x: 20, y: 25, width: 16, height: 10 };
    const npcB = { x: 32, y: 19, width: 16, height: 10 };
    const body = fakeBody(16, 15, { prev: { x: 20, y: 19 }, velocity: { x: -80, y: -150 } });
    blockPlayerIntoNpc(body, npcA);
    blockPlayerIntoNpc(body, npcB);
    assert.equal(body.position.x, 16);
    assert.equal(body.position.y, 15);
    assert.equal(body.velocity.x, -80);
    assert.equal(body.velocity.y, -150);
});

test('a KO\'d holdsGround NPC no longer blocks a step into its rect', () => {
    const h = cornerHarness({ ko: true, holdsGround: true, npcMoving: false });
    const startX = h.player.body.position.x;
    const startY = h.player.body.position.y;
    // Step south into NPC A, which would be undone if the KO body still blocked.
    applyStep(h.player, 20, 23, 0, 80);
    h.runProcesses();
    assert.equal(h.player.body.position.x, 20);
    assert.equal(h.player.body.position.y, 23, 'KO body undid or reversed the step');
    assert.notEqual(h.player.body.position.y, startY);
    assert.equal(startX, 20);
});

test('restored KO sprite disables the physics body so it cannot keep blocking', () => {
    const body = {
        offset: { x: 0, y: 0 }, halfWidth: 9, halfHeight: 5, pushable: true, immovable: false,
        enable: true, checkCollision: { none: false },
        setSize() {}, setOffset() {}, setDrag() {}, setBounce() {}, setMaxVelocity() {},
        setImmovable(v) { this.immovable = v; },
        setVelocity() {},
    };
    const sprite = {
        x: 0, y: 0, displayWidth: 64, displayHeight: 64, originX: 0.5, originY: 0.5, body,
        setDepth() {}, setVisible() {}, play() {}, setOrigin() {},
        anims: { isPlaying: false },
    };
    const scene = {
        textures: { exists: () => true, get: () => ({ getFrameNames: () => [] }) },
        add: { sprite: () => sprite },
        physics: { add: { existing() {} } },
        anims: { exists: () => false, get: () => null, create() {}, generateFrameNumbers: () => [] },
    };
    window.npcHostileSystem = { isNPCKO: () => true, getKOFacing: () => 'down' };
    window.gameState = window.gameState || { globalVariables: {} };
    const l = console.log, w = console.warn;
    console.log = () => {}; console.warn = () => {};
    try {
        createNPCSprite(scene, {
            id: 'hall_guard_a', spriteSheet: 'guard', position: { x: 1, y: 1 },
            behavior: { pushable: false, hostile: { startHostile: true } },
        }, { position: { x: 0, y: 0 } });
    } finally {
        console.log = l; console.warn = w;
        delete window.npcHostileSystem;
    }
    assert.equal(sprite.body.enable, false, 'KO restore leaves the body enabled');
    assert.equal(sprite.body.checkCollision.none, true, 'KO restore leaves collisions on');
});
