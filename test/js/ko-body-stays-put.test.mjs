// A knocked-out body stays where it fell, even with furniture drawn over it.
// Run with: node test/js/ko-body-stays-put.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initNPCHostileSystem } from '../../public/break_escape/js/systems/npc-hostile.js';

import { standsAsideForBody } from '../../public/break_escape/js/systems/tap-pick.js';

for (const k of ['log', 'warn']) console[k] = () => {};

test('knocked out with a desk drawn over them: x, y and the saved fall position stay', () => {
    // An 80 px NPC with its feet at (148, 141), inside a desk drawn well above it; clear floor all round
    const sprite = {
        x: 148, y: 110, depth: 150.5, displayWidth: 80, displayHeight: 80, displayOriginX: 40, displayOriginY: 40,
        body: { offset: { x: 30, y: 66 }, width: 20, height: 10, checkCollision: {}, setVelocity() {}, reset() {} },
        anims: {}, once() {},
        setPosition(x, y) { this.x = x; this.y = y; },
        setDepth(d) { this.depth = d; }
    };
    globalThis.window = {
        eventDispatcher: { emit: () => {} }, gameState: { globalVariables: {} },
        npcManager: { getNPC: () => ({ _sprite: sprite, roomId: 'lab' }) },
        rooms: { lab: { position: { x: 0, y: 0 }, map: { width: 10, height: 10, widthInPixels: 320, heightInPixels: 320 },
            objects: { desk: { x: 100, y: 120, width: 96, height: 64, originX: 0, originY: 0, depth: 184.5 } } } },
        pathfindingManager: { worldGrid: Array.from({ length: 40 }, () => Array(40).fill(0)),
            worldGridBounds: { minX: 0, minY: 0, cols: 40, rows: 40, step: 8 } },
        player: { x: 40, y: 280 }
    };
    const order = [];
    window.npcBehaviorManager = { getBehavior: () => ({ _seat: {}, updateDepth: () => order.push('depth') }) };
    window.seating = { unseatNPC: () => order.push('unseat') };
    const sys = initNPCHostileSystem();
    window.npcHostileSystem = sys;
    sys.setNPCHostile('under_desk', true);
    sys.damageNPC('under_desk', 10_000);
    assert.deepEqual([sprite.x, sprite.y], [148, 110]);
    assert.deepEqual(order, ['unseat', 'depth'], 'off the chair, then drawn as standing before the items drop');
    const rec = sys.exportHostility().under_desk;
    assert.deepEqual([rec.koX, rec.koY, rec.koRoom], [148, 141, 'lab']);
    delete globalThis.window;
});

test('a tap on a body keeps out a neighbour who is only near it', () => {
    const marek = { npcId: 'marek' };
    assert.equal(standsAsideForBody(marek, true, () => false), true);
    assert.equal(standsAsideForBody(marek, true, () => true), false);
    assert.equal(standsAsideForBody(marek, false, () => false), false);
    const game = readFileSync(new URL('../../public/break_escape/js/core/game.js', import.meta.url), 'utf8');
    assert.match(game, /if \(standsAsideForBody\(sprite, bodyOnPixels, npcOnFigure\)\) return;/);
    assert.equal(game.match(/bodyOnPixels: bodyTapped\(/g).length, 2);
});
