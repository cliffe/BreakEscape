// __test.pinNpc must hold her at the pin on every frame (eh1 pin-race). Live cause: a stationary NPC
// pinned away from her spawn is judged "pushed" by NPCBehavior.checkAndHandleHomePush; the finished
// walk home calls body.reset(home), which moves the sprite but leaves body.center stale, so the
// pin's own placeNpcBodyAt computed its offset from the old centre and put her ~50 px off the pin
// (185,163 instead of 155,97) until the next tick. Harness: source cuts of the bridge functions.
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const bridgeSrc = readFileSync(join(js, 'systems/test-bridge/index.js'), 'utf8');

function blockEnd(text, open) {
    let depth = 0;
    for (let i = open; i < text.length; i++) {
        if (text[i] === '{') depth++;
        if (text[i] === '}') { depth--; if (depth === 0) return i + 1; }
    }
    throw new Error('unbalanced block');
}
const bridgeFn = (name) => {
    const at = bridgeSrc.indexOf(`\nfunction ${name}(`);
    assert.ok(at >= 0, `the bridge defines ${name}`);
    return bridgeSrc.slice(at + 1, blockEnd(bridgeSrc, bridgeSrc.indexOf('{', at)));
};
const bridgeMethod = (name) => {
    const at = bridgeSrc.indexOf(`\n    ${name}(`);
    assert.ok(at >= 0, `the bridge defines ${name}`);
    return bridgeSrc.slice(at + 1, blockEnd(bridgeSrc, bridgeSrc.indexOf('{', at)));
};

// Phaser-like body: reset() moves the sprite but body.center stays stale until updateFromGameObject
// (the live behaviour that bit). Feet = sprite + (30, 31) here.
function makeNpc(homeFeet) {
    const sprite = { npcId: 'line_ruth', x: homeFeet.x - 30, y: homeFeet.y - 31 };
    sprite.body = {
        center: { x: homeFeet.x, y: homeFeet.y }, enable: true,
        reset(sx, sy) { sprite.x = sx; sprite.y = sy; },
        setVelocity() {},
        updateFromGameObject() { this.center = { x: sprite.x + 30, y: sprite.y + 31 }; }
    };
    return sprite;
}

function rig(homeFeet) {
    const sprite = makeNpc(homeFeet);
    const behavior = {
        sprite, homePosition: { ...homeFeet }, returningHome: false,
        // the authored routine: judged pushed once she is more than 20 px from home, then "arrives"
        // home with a body.reset exactly as checkAndHandleHomePush does
        update() {
            const dx = sprite.body.center.x - this.homePosition.x;
            const dy = sprite.body.center.y - this.homePosition.y;
            if (Math.hypot(dx, dy) > 20) this.returningHome = true;
            if (this.returningHome) {
                sprite.body.reset(sprite.x + (this.homePosition.x - sprite.body.center.x), sprite.y + (this.homePosition.y - sprite.body.center.y));
                this.returningHome = false;
            }
        }
    };
    const resumed = [];
    const win = {
        rooms: { r: { npcSprites: [sprite] } },
        npcBehaviorManager: {
            cancelMove() {},
            resumePatrol(id) { resumed.push(id); return true; },
            getBehavior: (id) => (id === 'line_ruth' ? behavior : null),
            update(t, d) { behavior.update(t, d); }
        }
    };
    const factory = new Function('window', 'isGone', 'requestAnimationFrame', `
        const npcPins = new Map();
        let npcPinRaf = 0;
        ${bridgeFn('npcSpriteById')}
        ${bridgeFn('placeNpcBodyAt')}
        ${bridgeFn('holdNpcHome')}
        ${bridgeFn('releaseNpcPin')}
        ${bridgeFn('applyNpcPins')}
        ${bridgeFn('hookNpcPinUpdates')}
        ${bridgeFn('tickNpcPins')}
        ${bridgeFn('startNpcPinLoop')}
        return { ${bridgeMethod('pinNpc')}, ${bridgeMethod('unpinNpc')}, ${bridgeMethod('npcPin')} };
    `);
    return { sprite, behavior, win, resumed, bridge: factory(win, () => false, () => 0) };
}

test('placeNpcBodyAt lands on the pin even when body.center is stale after a reset', () => {
    const { sprite, bridge } = rig({ x: 185, y: 163 });
    sprite.body.reset(sprite.x + 50, sprite.y + 40); // a mid-update reset: centre now stale
    const r = bridge.pinNpc('line_ruth', 155, 128);
    assert.equal(r.ok, true);
    assert.deepEqual([sprite.body.center.x, sprite.body.center.y], [155, 128]);
    assert.deepEqual([sprite.x, sprite.y], [125, 97]);
});

test('a pinned NPC stays on the pin on every behaviour tick (home push cannot move her)', () => {
    const { sprite, behavior, win, bridge } = rig({ x: 185, y: 163 });
    bridge.pinNpc('line_ruth', 155, 128);
    for (let i = 0; i < 20; i++) {
        win.npcBehaviorManager.update(i * 16, 16);
        // the state a render (or a tap) would see right after the update
        assert.deepEqual([sprite.x, sprite.y], [125, 97], `frame ${i}: sprite on the pin`);
    }
    assert.deepEqual(behavior.homePosition, { x: 155, y: 128 }, 'her home is the pin while pinned');
});

test('the home push is blocked at the source: no walk home is begun while pinned', () => {
    const { behavior, win, bridge } = rig({ x: 185, y: 163 });
    bridge.pinNpc('line_ruth', 155, 128);
    behavior.returningHome = true; // a stale walk home
    win.npcBehaviorManager.update(0, 16);
    assert.equal(behavior.returningHome, false);
});

test('unpin gives her spawn back as home and hands the patrol back', () => {
    const { behavior, resumed, bridge } = rig({ x: 185, y: 163 });
    bridge.pinNpc('line_ruth', 155, 128);
    bridge.pinNpc('line_ruth', 160, 130); // re-pin keeps the first home
    bridge.unpinNpc('line_ruth');
    assert.deepEqual(behavior.homePosition, { x: 185, y: 163 });
    assert.deepEqual(resumed, ['line_ruth']);
});

test('unpin of every pin restores every home', () => {
    const { behavior, resumed, bridge } = rig({ x: 185, y: 163 });
    bridge.pinNpc('line_ruth', 155, 128);
    const out = bridge.unpinNpc();
    assert.equal(out.released, 1);
    assert.deepEqual(behavior.homePosition, { x: 185, y: 163 });
    assert.deepEqual(resumed, ['line_ruth']);
});
