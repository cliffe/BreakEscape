// The armed tap through game.js's own pointerdown code: the block between its two markers is run
// against the real tap-pick.js slop and mythos-cast.js, with the room and walk stubbed.
// Run with: node test/js/mythos-tap-path.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { mythosTmp, thing } from './mythos-harness.mjs';

const { imp, root } = await mythosTmp();
const C = await imp('systems/mythos-cast.js');
const game = readFileSync(`${root}/core/game.js`, 'utf8');
const from = game.indexOf("// --- the tap's target");
const block = game.slice(from, game.indexOf('// --- end of the armed tap ---'));

function setup({ snapTo = null, mounting = false } = {}) {
    const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/' });
    const w = dom.window;
    const s = { walks: [], stood: 0 };
    const printer = thing('printer', { networkHost: 'ops-printer' });
    w.rooms = { office: { objects: { printer } } };
    w.player = { x: 300, y: 100 };
    w.setInterval = () => 1; w.clearInterval = () => {};
    w.seating = { isMounting: () => mounting, currentSeat: () => null, standUp: () => { s.stood++; mounting = false; } };
    const cast = C.installMythosCast({ api: { mythosConfig: () => ({ name: 'Mythos', cry: 'Mythos!' }), mythosReach: () => new Promise(() => {}) }, w, doc: w.document,
        fx: { showCry: () => () => {}, later: () => {} } });
    // the finger is just off the printer's art at (118, 100); the slop gives the nearest pixel
    const art = (o, x) => o === printer && x <= 116;
    const names = ['window', 'tapAlphaAt', 'findObjectsAtPosition', 'findNPCsAtPosition', 'findDoorAtPosition', 'opaqueAt',
        'opaqueNear', 'isSeatOrSwivel', 'sameRoomFrom', 'playerFeet', 'smallObjectSlopPoint', 'isObjectInInteractionRange',
        'walkToObjectThenUse', 'worldX', 'worldY'];
    const run = new Function(...names, block);
    const tap = (x = 118, y = 100) => run.call({}, w, () => () => 1, (px) => (px <= 116 ? [printer] : []), () => [], () => null,
        art, () => false, () => false, () => true, () => ({}), () => snapTo, () => false,
        (o) => { s.walks.push(o); return true; }, x, y);
    return { w, s, cast, tap, printer };
}

test('armed, a tap just off a small device is for that device', () => {
    const t = setup({ snapTo: { x: 115, y: 100 } });
    t.cast.arm();
    t.cast.newTap();
    t.tap();
    assert.deepEqual(t.s.walks, [t.printer]);
});

test('armed, a tap while still getting on a seat drops the sit first', () => {
    const t = setup({ mounting: true });
    t.cast.arm();
    t.cast.newTap();
    t.tap(100, 100);
    assert.equal(t.s.stood, 1);
    assert.deepEqual(t.s.walks, [t.printer]);
});

test('an armed tap that reaches the ordinary use casts instead; a walk tapped before arming does not', async () => {
    const t = setup();
    t.cast.newTap();   // tapped by hand, then armed on the way
    t.cast.arm();
    assert.equal(t.cast.takeUse(t.printer), false);
    t.cast.newTap();
    assert.equal(t.cast.takeUse(t.printer), true);
    assert.match(game.slice(game.indexOf('function useObjectInReach(obj)')).slice(0, 400), /mythosCast\?\.takeUse\?\.\(obj\)\) return;/);
});

test('in reach while still getting on a seat: the sit is dropped before the cast', () => {
    const t = setup({ mounting: true });
    t.cast.arm();
    t.cast.handleTap({ objects: [t.printer], inReach: () => true, walk: () => true });
    assert.equal(t.s.stood, 1);
});

test('a walk that cannot start says so', () => {
    const t = setup();
    const lines = [];
    t.w.gameAlert = (text) => lines.push(text);
    t.cast.arm();
    t.cast.handleTap({ objects: [t.printer], inReach: () => false, walk: () => false });
    assert.deepEqual(lines, ["I can't get to it from here."]);
});
