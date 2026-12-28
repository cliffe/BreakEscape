// The Cthulhu fight's scenery maths (systems/cthulhu-scenery.js): the camera framing as a pure function, and the
// particle helpers' bounds. Run: node test/js/cthulhu-scenery.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { SCENERY, framingLine, framingOffset, framingRows, recoilLift, hash, mistAt, drawMist, replayMist, ichorAt, halfAt, halfCrop, cutX, stillK, dustAt, drawPillar } from '../../public/break_escape/js/systems/cthulhu-scenery.js';
import { FIGHT_DEFAULTS } from '../../public/break_escape/js/systems/cthulhu-fight.js';

const H = FIGHT_DEFAULTS.heights;
const W = FIGHT_DEFAULTS.waterlineY;

test('phone 844x390: waterline at 132, player at 300 above the HUD strip, eyes inside the view at every height', () => {
    const f = framingOffset({ viewH: 390, hudPx: 58, touch: true, highRows: H.high, waterlineY: W });
    assert.deepEqual(f, { line: 132, offsetY: 105, playerY: 300 });
    assert.ok(f.playerY + 24 <= 332, 'the player stands clear of the HUD strip (~y 332)');
    assert.ok(390 - f.line >= SCENERY.framing.deckBelowPx, 'deck to dodge on');
    for (const rows of [H.high, H.low, H.lowAfterHit2]) {
        const r = framingRows(f.line, rows);
        assert.ok(r.eyesTop >= SCENERY.framing.eyesTopPx, `eyes below the call-out at ${rows}`);
        assert.ok(r.eyesBottom <= f.line - 4 - 8, `eyes 8 px clear of the foam at ${rows}`);
    }
    assert.deepEqual([framingRows(f.line, H.high).eyesTop, framingRows(f.line, H.high).eyesBottom], [48, 60]);
    assert.deepEqual([framingRows(f.line, H.low).eyesTop, framingRows(f.line, H.low).eyesBottom], [108, 120]);
    assert.ok(H.high - H.low >= 60);
});

test('desktop 1280x720 (640x360 game px) is a short view: feet 40 px from the bottom, eyes at y 32 when high', () => {
    const F = SCENERY.framing;
    const f = framingOffset({ viewH: 360, hudPx: 45, touch: false, highRows: H.high, waterlineY: W });
    assert.deepEqual(f, { line: 116, offsetY: 104, playerY: 284 });
    assert.equal(f.playerY + F.feetBelowPx, 360 - F.shortFeetBottomPx, 'the feet cap, not the HUD clamp');
    assert.equal(framingRows(f.line, H.high).eyesTop, 32);
    assert.ok(framingRows(f.line, H.low).eyesBottom <= f.line - 12, 'eyes clear of the foam when low');
});

test('desktop 1920x1080 (960x540 game px): the whole head with a margin', () => {
    const f = framingOffset({ viewH: 540, hudPx: 45, touch: false, highRows: H.high, waterlineY: W });
    assert.deepEqual(f, { line: 301, offsetY: 199, playerY: 469 });
    assert.equal(framingRows(f.line, H.high).headTop, 8);
});

test('a short view keeps the feet 40 px from the bottom before the eye or deck limits; never a fraction', () => {
    assert.equal(framingLine({ viewH: 300, touch: true, highRows: 310 }), 300 - 40 - 36 - (192 - 24));
    assert.equal(framingLine({ viewH: 300, touch: false, highRows: 310 }), 56, 'desktop too');
    for (const viewH of [301, 333, 777]) assert.equal(Number.isInteger(framingOffset({ viewH, touch: false }).offsetY), true);
});

test('recoil lift: eased up, held, eased back', () => {
    assert.equal(recoilLift(0, 3000, 60, 600), 0);
    assert.equal(recoilLift(1500, 3000, 60, 600), 60);
    assert.equal(recoilLift(3000, 3000, 60, 600), 0);
    const mid = recoilLift(300, 3000, 60, 600);
    assert.ok(mid > 0 && mid < 60);
});

test('particles are pure, bounded and repeatable', () => {
    assert.equal(hash(3, 4), hash(3, 4));
    for (let i = 0; i < SCENERY.mist.count; i++) for (const b of [1, 2, 3]) for (const k of [0, 0.5, 1]) {
        const m = mistAt(i, b, k);
        if (m) assert.ok(Number.isFinite(m.x + m.y + m.r + m.a) && m.a >= 0 && m.a <= 1);
    }
    for (let i = 0; i < SCENERY.mist.ichor; i++) { const d = ichorAt(i, 0.4, 330); if (d) assert.ok(d.row >= 0 && d.row <= 330); }
    for (let i = 0; i < SCENERY.mist.dust; i++) { const d = dustAt(i, 0.5); if (d) assert.ok(Number.isFinite(d.x + d.y)); }
    assert.ok(SCENERY.mist.count + SCENERY.mist.ichor <= 80, 'about 80 puffs and drops at most');
    assert.deepEqual(halfAt(-1, 3, 0, 330), { dx: 0, dy: 0 });
    const far = halfAt(-1, 0, 0.95, 330), farR = halfAt(1, 0, 0.95, 330);
    assert.ok(far.dx < -60 && farR.dx > 60 && far.dy > 330 * 0.9 && farR.dy > 330 * 0.85, 'both halves parted and under by the end');
    const mid = halfAt(-1, 0, 0.7, 330);
    assert.ok(mid.dy < 330 - 120, 'at 70 % the halves still stand well above the water (a phone sees them)');
    for (let j = 0; j < 24; j++) assert.ok(Math.abs(cutX(j) - 344) <= SCENERY.ending.jag);
    assert.equal(stillK(1, 0.1), SCENERY.ending.stills[0][0]);
    assert.equal(stillK(3, 0.99), SCENERY.ending.stills[2].at(-1));
    assert.deepEqual([0.1, 0.3, 0.5, 0.7, 0.9].map((k) => stillK(3, k)), SCENERY.ending.stills[2], "beat 3: five stills, a fifth of the beat each");
});

test('beat 1: no part of either half is drawn outside the pillars', () => {
    const W = 688, inner = SCENERY.pillar.inner;
    let shown = 0;
    for (const side of [-1, 1]) for (let j = 0; j < 24; j++) for (let k = 0; k <= 1.0001; k += 0.01) {
        const c = cutX(j), d = halfAt(side, j, k, 330), [x0, w] = halfCrop(side, c, d.dx, W);
        if (w <= 0) continue;
        shown++;
        assert.ok(x0 + d.dx >= inner && x0 + w + d.dx <= W - inner, `side ${side} strip ${j} k ${k.toFixed(2)}: ${x0 + d.dx}..${x0 + w + d.dx}`);
        assert.ok(side < 0 ? x0 + w <= c : x0 >= c, 'each half keeps to its own side of the cut');
    }
    assert.ok(shown > 1000, 'the halves are drawn');
    // The torn wing-top mask goes only where the half is drawn.
    assert.deepEqual(halfCrop(-1, 300, -100, W), [164, 136]);
    assert.deepEqual(halfCrop(1, 300, 400, W), [300, 0]);
});

test('the fog bank: few rects, three tones, repeatable, and its grid clears between frames', () => {
    const rec = () => { const r = { rects: [], styles: [] }; r.g = { fillStyle: (c, a) => r.styles.push([c, a]), fillRect: (...a) => r.rects.push(a) }; return r; };
    let most = 0;
    for (const b of [1, 2, 3]) for (const k of [0.3, 0.6, 0.9]) {
        const c = []; for (let i = 0; i < SCENERY.mist.count; i++) { const m = mistAt(i, b, k); if (m) c.push(m); }
        const a = rec(), b2 = rec();
        const n = drawMist(a.g, 480, 300, c, { phase: 3 });
        drawMist(b2.g, 480, 300, c, { phase: 3 });
        assert.equal(n, a.rects.length);
        assert.deepEqual(a.rects, b2.rects, 'same clumps, same fog');
        assert.ok(a.styles.length <= 3, 'one fillStyle a tone');
        for (const [x, y, w, h] of a.rects) assert.ok(x % 2 === 0 && y % 2 === 0 && w % 2 === 0 && h === 2);
        const r = rec(); assert.equal(replayMist(r.g), n);
        most = Math.max(most, n);
    }
    assert.ok(most < 3000, `fog rects a frame ${most}`);
    const e = rec(); assert.equal(drawMist(e.g, 480, 300, []), 0, 'nothing left in the grid');
});

test('pillar: fadeW left out draws exactly as before; a wider pillar keeps the gate-width part and runs dark to its outer edge', () => {
    const rec = () => { const out = []; let c = 0; return { out, fillStyle(col) { c = col; }, fillRect(x, y, w, h) { out.push([c, x, y, w, h]); } }; };
    const Wp = SCENERY.pillar.width;
    for (const side of [-1, 1]) {
        const a = rec(), b = rec();
        drawPillar(a, { innerX: 400, baseY: 200, side, seed: 3 });
        drawPillar(b, { innerX: 400, baseY: 200, side, seed: 3, fadeW: Wp });
        assert.deepEqual(b.out, a.out, 'fadeW = width changes nothing');
        const wide = rec();
        drawPillar(wide, { innerX: 400, baseY: 200, side, seed: 3, width: Wp + 600, fadeW: Wp });
        const reach = side < 0 ? Math.min(...wide.out.map(r => r[1])) : Math.max(...wide.out.map(r => r[1] + r[3]));
        assert.ok(side < 0 ? reach <= 400 - Wp - 500 : reach >= 400 + Wp + 500, `stone reaches out (${reach})`);
        const far = wide.out.filter(r => (side < 0 ? r[1] + r[3] < 400 - Wp - 60 : r[1] > 400 + Wp + 60));
        assert.ok(far.length > 0 && far.every(r => [SCENERY.stone.shade, SCENERY.stone.mortar, SCENERY.stone.dark, SCENERY.stone.wet].includes(r[0])), 'past the gate width: shade, mortar and the wet foot only');
    }
});
