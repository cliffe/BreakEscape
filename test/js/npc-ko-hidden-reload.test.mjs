// A knocked-out NPC that a setVisible mapping then cleared away stays gone after a reload. createNPCSprite used to
// look at "knocked out" before "hidden" and drew the body again (eh_lodge, the cloakroom). Real npc-sprites.js on a
// fake scene. Run with: node test/js/npc-ko-hidden-reload.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis.window || {};
window.gameState = window.gameState || { globalVariables: {} };
const { createNPCSprite } = await import('../../public/break_escape/js/systems/npc-sprites.js');

function make(npc, { ko }) {
    const body = {
        offset: { x: 0, y: 0 }, halfWidth: 9, halfHeight: 5, enable: true, checkCollision: { none: false },
        setSize() {}, setOffset() {}, setDrag() {}, setBounce() {}, setMaxVelocity() {}, setImmovable() {}, setVelocity() {}
    };
    const sprite = {
        x: 0, y: 0, displayWidth: 80, displayHeight: 80, originX: 0.5, originY: 0.5, body, visible: true, played: [],
        setDepth() {}, setVisible(v) { this.visible = v; }, play(k) { this.played.push(k); },
        setOrigin(x, y) { this.originX = x; this.originY = y; },
        anims: { isPlaying: false, stop() {}, setProgress() {} }
    };
    const scene = {
        textures: { exists: () => true, get: () => ({ getFrameNames: () => [] }) },
        add: { sprite: () => sprite },
        physics: { add: { existing() {} } },
        anims: { exists: (k) => k === 'npc-x-death-down', get: () => ({ frames: [{}] }), create() {}, generateFrameNumbers: () => [] }
    };
    window.npcHostileSystem = { isNPCKO: () => ko, getKOFacing: () => 'down', isNPCHostile: () => ko };
    const { log, warn } = console;
    console.log = console.warn = () => {};
    try {
        createNPCSprite(scene, { id: 'x', spriteSheet: 'dagon', position: { x: 1, y: 1 }, ...npc }, { position: { x: 0, y: 0 } });
    } finally { Object.assign(console, { log, warn }); delete window.npcHostileSystem; }
    return sprite;
}

test('knocked out, then hidden: the body is not drawn and cannot be bumped', () => {
    const s = make({ isVisible: false }, { ko: true });
    assert.equal(s.visible, false);
    assert.equal(s.body.enable, false);
});

test('knocked out and not hidden: the body lies in its death pose, as before', () => {
    for (const npc of [{}, { isVisible: true }, { isVisible: true, behavior: { initiallyHidden: true } }]) {
        const s = make(npc, { ko: true });
        assert.equal(s.visible, true, JSON.stringify(npc));
        assert.deepEqual(s.played, ['npc-x-death-down']);
        assert.equal(s.body.enable, false);
    }
});

test('standing NPCs: hidden and starting hidden as before', () => {
    assert.equal(make({ isVisible: false }, { ko: false }).visible, false);
    assert.equal(make({ behavior: { initiallyHidden: true } }, { ko: false }).visible, false);
    assert.equal(make({}, { ko: false }).visible, true);
});
