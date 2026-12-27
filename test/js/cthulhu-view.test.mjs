// The Cthulhu fight's drawing layer (systems/cthulhu-view.js): its pure maths, and that the interface runs on a fake
// scene with and without ART1's layers (no Phaser). Run: node test/js/cthulhu-view.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { PICTURE, cropRows, wholeScale, riseShare, createCthulhuView } from '../../public/break_escape/js/systems/cthulhu-view.js';
import { resolveFightConfig } from '../../public/break_escape/js/systems/cthulhu-fight.js';

test('crop rows never below the water or past the picture', () => {
    assert.equal(cropRows(-5), 0);
    assert.equal(cropRows(250.7), 250);
    assert.equal(cropRows(999), PICTURE.h);
});

test('whole-number scale: 1 on phones, 2 on a 1920x1080 view at zoom 1', () => {
    assert.equal(wholeScale(844, 390), 1);
    assert.equal(wholeScale(932, 430), 1);
    assert.equal(wholeScale(1920, 1080), 2);
    assert.equal(wholeScale(300, 200), 1);
});

test('rise: tips, dome, full, under; three stills under reduced motion', () => {
    assert.equal(riseShare(0), 0);
    assert.ok(Math.abs(riseShare(0.25) - 0.15) < 1e-9);
    assert.ok(Math.abs(riseShare(0.58) - 0.6) < 1e-9);
    assert.equal(riseShare(0.83), 1);
    assert.equal(riseShare(1), 0);
    assert.deepEqual([0.1, 0.4, 0.7, 0.9].map((p) => riseShare(p, true)), [0.15, 0.6, 1, 0]);
});

function fakeScene(withArt) {
    const made = [];
    const node = () => {
        const n = new Proxy({ destroyed: false }, { get: (t, k) => (k in t ? t[k] : (...a) => { if (k === 'destroy') t.destroyed = true; return p; }) });
        const p = n; made.push(n); return n;
    };
    const handlers = {};
    return {
        made, handlers,
        textures: { exists: () => withArt },
        add: { image: node, graphics: node, container: node },
        events: { on: (e, f) => { handlers[e] = f; }, off: (e) => { delete handlers[e]; } },
        cameras: { main: { width: 844, height: 390, flash() {}, shake() {} } },
        time: { now: 0 }
    };
}

for (const withArt of [true, false]) {
    test(`the interface runs end to end (${withArt ? 'ART1 layers' : 'flat shapes'})`, () => {
        globalThis.window = { rooms: { run_deck: { position: { x: 0, y: 0 }, map: { width: 16, widthInPixels: 512 } } } };
        const sc = fakeScene(withArt);
        const v = createCthulhuView(sc, resolveFightConfig({ room: 'run_deck' }), { reducedMotion: false });
        v.setVisible(true);
        for (const s of ['high', 'sinking', 'low', 'rising', 'recoil']) { v.setState(s); v.setHeight(280); sc.handlers.update(); }
        const slam = { x: 100, y: 200, side: 'port' };
        v.slamWarn(slam); sc.handlers.update(); v.slam(slam); v.horn(slam); v.slamCancel(slam);
        v.runUp(true); v.hit(1); v.damage(2); v.recoil(); sc.handlers.update();
        v.rise(0.5); v.rise(1); v.rise(null);
        for (const b of [1, 2, 3]) { v.beat(b); sc.handlers.update(); }
        v.destroy();
        assert.equal(sc.handlers.update, undefined);
        assert.ok(sc.made.length > 0);
    });
}

test('camera: eases to the framing on the fight clock, adds the recoil look-up, puts the old offset back exactly', () => {
    globalThis.window = { rooms: { run_deck: { position: { x: 0, y: 0 }, map: { width: 16, widthInPixels: 512 } } } };
    const sc = fakeScene(true);
    const offs = [];
    sc.cameras.main.followOffset = { x: 3, y: -7 };
    sc.cameras.main.setFollowOffset = (x, y) => offs.push([x, y]);
    let t = 1000;
    const cfg = resolveFightConfig({ room: 'run_deck' });
    const v = createCthulhuView(sc, cfg, { reducedMotion: false, touch: true, now: () => t, viewMetrics: () => ({ viewH: 390, hudPx: 80 }) });
    v.setVisible(true);
    assert.deepEqual(offs.at(-1), [3, -7], 'starts from the old offset');
    t += 200; sc.handlers.update();
    assert.ok(offs.at(-1)[1] > -7 && offs.at(-1)[1] < 105, 'half way');
    t += 250; sc.handlers.update();
    assert.deepEqual(offs.at(-1), [3, 105]);
    v.setState('recoil'); v.recoil(); t += 1500; sc.handlers.update();
    assert.deepEqual(offs.at(-1), [3, 105 + 60]);
    v.setState('high'); sc.handlers.update();
    assert.deepEqual(offs.at(-1), [3, 105]);
    v.setVisible(false);
    assert.deepEqual(offs.at(-1), [3, -7], 'leaving the room');
    v.setVisible(true); t += 500; sc.handlers.update();
    v.setState('ending'); v.beat(1);
    for (const [n, ms] of [[1, 2500], [2, 3000], [3, 3400]]) {
        if (n > 1) v.beat(n);
        for (let e = 0; e < ms; e += 500) { t += Math.min(500, ms - e); sc.handlers.update(); assert.deepEqual(offs.at(-1), [3, 105], `held in beat ${n}`); }
    }
    t += 100; v.setState('down'); v.beat(3); sc.handlers.update();
    assert.deepEqual(offs.at(-1), [3, 105], 'held as the down state takes over');
    t += 200; sc.handlers.update(); t += 450; sc.handlers.update();
    assert.deepEqual(offs.at(-1), [3, -7], 'eased back once the ending is over');
    v.setState('high'); t += 500; sc.handlers.update();
    v.destroy();
    assert.deepEqual(offs.at(-1), [3, -7], 'destroy');
});

test('camera: reduced motion has no recoil look-up', () => {
    globalThis.window = { rooms: { run_deck: { position: { x: 0, y: 0 }, map: { width: 16, widthInPixels: 512 } } } };
    const sc = fakeScene(true);
    const offs = [];
    sc.cameras.main.setFollowOffset = (x, y) => offs.push(y);
    let t = 0;
    const v = createCthulhuView(sc, resolveFightConfig({ room: 'run_deck' }), { reducedMotion: true, touch: true, now: () => t, viewMetrics: () => ({ viewH: 390, hudPx: 80 }) });
    v.setVisible(true); t += 500; sc.handlers.update();
    v.setState('recoil'); v.recoil(); t += 1500; sc.handlers.update();
    assert.equal(Math.max(...offs), 105);
    v.destroy();
});

test('ending on load: beat(4) is the calm sea at once (camera stays put); beat(1) again starts the ending over', () => {
    globalThis.window = { rooms: { run_deck: { position: { x: 0, y: 0 }, map: { width: 16, widthInPixels: 512 } } } };
    const mk = () => {
        const sc = fakeScene(true), offs = [];
        sc.cameras.main.followOffset = { x: 3, y: -7 };
        sc.cameras.main.setFollowOffset = (x, y) => offs.push([x, y]);
        return { sc, offs };
    };
    let t = 1000;
    const opts = { reducedMotion: false, touch: true, now: () => t, viewMetrics: () => ({ viewH: 390, hudPx: 80 }) };
    const cfg = resolveFightConfig({ room: 'run_deck' });
    // Seen before: calm, the camera never moves to the fight framing.
    const a = mk(), va = createCthulhuView(a.sc, cfg, opts);
    va.setState('down'); va.beat(4); va.setVisible(true);
    for (let i = 0; i < 6; i++) { t += 300; a.sc.handlers.update(); }
    assert.deepEqual(a.offs.at(-1), [3, -7], 'calm: no framing, no replay');
    va.destroy();
    // Not seen: beats 1, 2, then 1 again (back in the room): the framing holds for a whole ending from there.
    const b = mk(), vb = createCthulhuView(b.sc, cfg, opts);
    vb.setVisible(true); t += 500; b.sc.handlers.update();
    vb.setState('ending'); vb.beat(1); t += 2500; vb.beat(2); t += 2000;
    vb.beat(1); vb.setState('down');
    for (let e = 0; e < 8800; e += 400) { t += 400; b.sc.handlers.update(); assert.deepEqual(b.offs.at(-1), [3, 105], 'held: the ending runs again'); }
    vb.destroy();
});
