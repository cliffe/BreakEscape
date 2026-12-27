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
