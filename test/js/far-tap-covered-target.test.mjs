// A far tap on an object an NPC covers (m02 bed 2 pump dock, cov1): when the walk stops short,
// retry once onto a reachable stand and use on arrival. Also the test-bridge pinNpc hold.
// Harness: source cuts of game.js (as overlap-handover-stopped-short) and of the bridge methods
// (as tap-pick-handler's lastTapPick cut). Geometry is the live cov1 numbers.
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { objectOverNpcs } from '../../public/break_escape/js/systems/tap-pick.js';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const game = readFileSync(join(js, 'core/game.js'), 'utf8');
const bridgeSrc = readFileSync(join(js, 'systems/test-bridge/index.js'), 'utf8');

test('cov1 geometry: dock centre sits in the nurse frame, and objectOverNpcs still gives the dock', () => {
    const dock = { id: 'bed2_pump_dock', depth: 10 };
    const nurse = { id: 'roaming_ward_nurse', _isNPC: true, depth: 80 };
    assert.equal(objectOverNpcs([nurse, dock]), dock);
    // Live cov1: dock rect 276,28 22x70 (centre 287,63); nurse frame 214,61 80x80
    const dockRect = { left: 276, top: 28, right: 298, bottom: 98 };
    const nurseFrame = { left: 214, top: 61, right: 294, bottom: 141 };
    assert.ok(287 >= nurseFrame.left && 287 <= nurseFrame.right && 63 >= nurseFrame.top && 63 <= nurseFrame.bottom);
    assert.ok(dockRect.left < nurseFrame.right && dockRect.right > nurseFrame.left);
});

test('game.js: pendingTapUse stopped-short retries a covered target; doors and the hand-over still toast', () => {
    const tap = game.slice(game.indexOf('const pendingTapUse = createPendingTapUse({'));
    assert.match(tap, /onBlocked: \(obj\) => tapWalkBlocked\(obj, \{ coveredRetry: true \}\)/);
    assert.match(tap, /onStoppedShort: \(obj\) => tapWalkStoppedShort\(obj, \{ coveredRetry: true \}\)/);
    const handover = game.slice(game.indexOf('const pendingHandoverWalk = createPendingTapUse({'));
    assert.match(handover.slice(0, handover.indexOf('});')), /onStoppedShort: \(\) => tapWalkStoppedShort\(\)/);
    const door = game.slice(game.indexOf('const pendingDoorUse = createPendingTapUse({'));
    assert.match(door.slice(0, door.indexOf('\n});')), /onStoppedShort: \(\) => tapWalkStoppedShort\(\)/);
    assert.match(game, /function retryCoveredFarTap\(obj\)/);
    assert.match(game, /overlapStandPoint\(hits, click, player, jointDeps\)/);
    assert.match(game, /nearestObjectStandClearOfNpcs\(obj, player\)/);
    assert.match(game, /lineClearFromFeet\(c\) \|\| pathExistsFromFeet\(c\)/);
    assert.match(game, /function pathExistsFromFeet\(p\)/);
    assert.match(game, /pfm\.findWorldPath\(f\.x, f\.y, p\.x, p\.y, \(wp\) => \{ called = true; path = wp; \}, true\)/);
    assert.match(game, /if \(roomHasActiveHostile\(\)\) return refuseCoveredRetry\('hostile'\);/);
    assert.match(game, /coveredTapRetried = false;/);
    assert.match(game, /pendingTapUse\.arm\(obj, Date\.now\(\)\);/);
});

test('game.js: retryCoveredFarTap keeps the toast path for a wall, another room, and a spent retry', () => {
    const fn = game.slice(game.indexOf('function retryCoveredFarTap('));
    const body = fn.slice(0, fn.indexOf('\nfunction npcWalkBlocked'));
    assert.match(body, /if \(coveredTapRetried\) return refuseCoveredRetry\('spent'\);/);
    assert.match(body, /if \(!feet \|\| !sameRoomFrom\(feet, obj\)\) return refuseCoveredRetry\('other-room'\);/);
    assert.match(body, /if \(!wallClearFrom\(feet, obj\)\) return refuseCoveredRetry\('wall'\);/);
    assert.match(body, /if \(!covers\.length\) return refuseCoveredRetry\('not-covered'\);/);
    assert.match(body, /coveredTapRetried = true;/);
    const near = game.slice(game.indexOf('function nearestObjectStandClearOfNpcs('));
    assert.match(near.slice(0, near.indexOf('\nfunction refuseCoveredRetry')), /accept: \(c\) => !standsInsideNpc\(c\) && \(lineClearFromFeet\(c\) \|\| pathExistsFromFeet\(c\)\)/);
});

function blockEnd(text, open) {
    let depth = 0;
    for (let i = open; i < text.length; i++) {
        const c = text[i];
        if (c === '{') depth++;
        if (c === '}') { depth--; if (depth === 0) return i + 1; }
    }
    throw new Error('unbalanced block');
}
function bridgeFn(name) {
    const at = bridgeSrc.indexOf(`\nfunction ${name}(`);
    assert.ok(at >= 0, `the bridge defines ${name}`);
    return bridgeSrc.slice(at + 1, blockEnd(bridgeSrc, bridgeSrc.indexOf('{', at)));
}
function bridgeMethod(name) {
    const at = bridgeSrc.indexOf(`\n    ${name}(`);
    assert.ok(at >= 0, `the bridge defines ${name}`);
    return bridgeSrc.slice(at + 1, blockEnd(bridgeSrc, bridgeSrc.indexOf('{', at)));
}

test('bridge: pinNpc holds the body at the given feet and unpinNpc releases it', () => {
    const sprite = {
        npcId: 'roaming_ward_nurse', x: 200, y: 80,
        body: {
            center: { x: 200, y: 111 }, enable: true,
            reset(sx, sy) { sprite.x = sx; sprite.y = sy; this.center = { x: sx, y: sy + 31 }; },
            setVelocity() {},
            updateFromGameObject() {}
        }
    };
    const resumed = [];
    const win = {
        rooms: { hospital_ward: { npcSprites: [sprite] } },
        npcBehaviorManager: {
            cancelMove() {},
            resumePatrol(id) { resumed.push(id); return true; },
            getBehavior: (id) => (id === 'roaming_ward_nurse' ? { sprite } : null),
            update() {}
        }
    };
    const isGone = () => false;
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
    const bridge = factory(win, isGone, () => 0);
    const bad = bridge.pinNpc('', 254, 132);
    assert.equal(bad.ok, false);
    const miss = bridge.pinNpc('nobody', 254, 132);
    assert.equal(miss.reason, 'no-npc');
    const pinned = bridge.pinNpc('roaming_ward_nurse', 254, 132);
    assert.equal(pinned.ok, true);
    assert.equal(sprite.body.center.x, 254);
    assert.equal(sprite.body.center.y, 132);
    assert.deepEqual(bridge.npcPin('roaming_ward_nurse'), { id: 'roaming_ward_nurse', x: 254, y: 132 });
    sprite.body.reset(100, 80);
    win.npcBehaviorManager.update();
    assert.equal(sprite.body.center.x, 254, 'the behaviour tick puts her back on the pin');
    assert.equal(sprite.body.center.y, 132);
    const released = bridge.unpinNpc('roaming_ward_nurse');
    assert.equal(released.released, true);
    assert.equal(bridge.npcPin('roaming_ward_nurse'), null);
    assert.deepEqual(resumed, ['roaming_ward_nurse'], 'unpin hands the authored patrol back');
    const again = bridge.pinNpc('roaming_ward_nurse', 254, 132);
    assert.equal(again.ok, true);
    const all = bridge.unpinNpc();
    assert.equal(all.released, 1);
    assert.deepEqual(resumed, ['roaming_ward_nurse', 'roaming_ward_nurse']);
});

test('bridge source: pinNpc and unpinNpc sit on window.__test', () => {
    assert.match(bridgeSrc, /\n    pinNpc\(id, x, y\) \{/);
    assert.match(bridgeSrc, /\n    unpinNpc\(id\) \{/);
});
