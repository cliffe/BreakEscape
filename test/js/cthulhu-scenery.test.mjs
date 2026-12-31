// The Cthulhu fight's scenery maths (systems/cthulhu-scenery.js): the camera framing as a pure function, and the
// particle helpers' bounds. Run: node test/js/cthulhu-scenery.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { SCENERY, framingLine, framingOffset, framingRows, heldFramingY, recoilLift, hash, mistAt, drawMist, replayMist, ichorAt, halfAt, halfCrop, cutX, stillK, dustAt, drawPillar, drawWorld, seaRects, seaFoamRects, seaTones, SEA_TONES, SEA_RUN, DECK } from '../../public/break_escape/js/systems/cthulhu-scenery.js';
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

// SEA4 M1: the lost ram's held framing (the player held below the wheel by dy, his rows above the water).
test('held framing: his eyes under the call-out strip and the held player\'s feet at the bottom edge when both fit; else his eyes, then the player\'s head and shoulders', () => {
    const F = SCENERY.framing;
    // Screen rows (game px) with follow offset y: the player's centre, the top of his eyes, the player's sprite top (80 px frame).
    const at = (viewH, dy, rows, y) => { const py = viewH / 2 + y; return { py, eyes: py - (F.wheelPlayerY - W) - dy - rows + F.eyeRow, top: py - 40 }; };
    // 640x360 (1280x720 at zoom 2), held 98 px below the wheel (a reload, or the wheel spot taken): too short for
    // both. The player's head and shoulders win (sprite rows down to 40, the player's y: the frame's top 12-17 rows
    // are empty), then his eyes as high as that leaves them.
    let y = heldFramingY({ viewH: 360, dy: 98, feet: 36, rows: H.high, want: 164 + 98 });
    assert.equal(y, 176);
    assert.equal(at(360, 98, H.high, y).py, 360 - F.heldEdgePx, '640x360 high: the player\'s head and shoulders in view');
    assert.equal(at(360, 98, H.high, y).eyes, 6, '640x360 high: his eyes in view, near the top');
    y = heldFramingY({ viewH: 360, dy: 98, feet: 36, rows: 330, want: 262 });
    assert.equal(y, 176, 'the recoil keeps the player\'s head and shoulders (his eyes go above the top for it)');
    // 844x390, held 98 px below: his eyes at 36, the player down to the shoulders.
    y = heldFramingY({ viewH: 390, dy: 98, feet: 36, rows: H.high, want: 263 });
    assert.deepEqual([at(390, 98, H.high, y).eyes, at(390, 98, H.high, y).py], [36, 390 - F.heldEdgePx]);
    // 844x390 at the wheel: both fit, the look-up stops with the feet 4 px off the bottom edge.
    y = heldFramingY({ viewH: 390, dy: 0, feet: 36, rows: H.high, want: 165 });
    assert.equal(y, 155);
    assert.equal(at(390, 0, H.high, y).py + 36, 390 - F.heldEdgePx);
    // A tall view: the old target where it fits, rounded; below the eye limit it is raised to it.
    assert.equal(heldFramingY({ viewH: 1080, dy: 98, feet: 36, rows: H.high, want: 120.4 }), 120);
    assert.equal(heldFramingY({ viewH: 540, dy: 98, feet: 36, rows: H.high, want: 50 }), 120);
    for (const viewH of [333, 360, 375, 390, 540, 1080]) for (const dy of [0, 51, 98]) {
        assert.ok(Number.isInteger(heldFramingY({ viewH, dy, feet: 36, rows: H.high, want: 100.5 })), `${viewH}/${dy}: whole pixels`);
    }
});

// SEA5: every beat at the sizes that matter. At the wheel (the held player is stood there under the rise picture)
// the whole player and both his eyes fit; held anywhere else the player's head and shoulders never leave the view.
test('held framing, every beat: at the wheel the player\'s feet and his eyes in view; held below it, the player\'s head and shoulders always', () => {
    const F = SCENERY.framing;
    const at = (viewH, dy, rows, y) => { const py = viewH / 2 + y; return { py, eyes: py - (F.wheelPlayerY - W) - dy - rows + F.eyeRow }; };
    // run-up and standing: rows high, no look-up; hit and recoil: up to the recoil height, the look-up 0 to 60 px
    const beats = [['runup', H.high, 0], ['hit', H.recoil, 0], ['recoil', H.recoil, 60], ['recoil end', H.high, 60], ['standing', H.high, 0]];
    for (const viewH of [360, 390, 540, 1080]) for (const touch of [true, false]) for (const [beat, rows, up] of beats) {
        const base = framingOffset({ viewH, hudPx: 80, touch, highRows: H.high, waterlineY: W }).offsetY;
        const name = `${viewH} ${touch ? 'touch' : 'desktop'} ${beat}`;
        // At the wheel (dy 0): feet 4 px or more off the bottom edge, the top of his eyes on screen.
        let y = heldFramingY({ viewH, dy: 0, feet: 36, rows, want: base + up, waterlineY: W });
        let s = at(viewH, 0, rows, y);
        assert.ok(s.py + 36 <= viewH - F.heldEdgePx, `${name}: the player's feet in view (${s.py + 36})`);
        assert.ok(s.eyes >= 0 && s.eyes + (F.eyeRowEnd - F.eyeRow) <= viewH, `${name}: his eyes in view (${s.eyes})`);
        // Held below the wheel (a reload, or the spot taken): head and shoulders (down to the player's y) in view.
        for (const dy of [51, 98, 140]) {
            y = heldFramingY({ viewH, dy, feet: 36, rows, want: base + dy + up, waterlineY: W });
            s = at(viewH, dy, rows, y);
            assert.ok(s.py <= viewH - F.heldEdgePx, `${name} dy ${dy}: the player's head and shoulders in view (${s.py})`);
            if (s.py + 36 > viewH) assert.ok(s.eyes <= F.eyesTopPx, `${name} dy ${dy}: the feet go only when his eyes need it`);
        }
    }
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

// ---- SEA2: where the streaming sea may run --------------------------------------------------------------------------

// SEA4 put the wake streaks beside the picture on their own Graphics; SEA12 moved them to the stepped sea (they ran
// still while the water ran past). drawWorld takes no wakeG now: the same world either way, and no wake in it.
test('drawWorld: the same world with or without a wakeG, and no wake streaks in it (they run on the sea layer)', () => {
    const rec = () => { const r = []; let c = null; return { r, fillStyle(col, a) { c = [col, a]; return this; }, fillRect(x, y, w, h) { r.push([...c, x, y, w, h]); return this; },
        fillPoints() { return this; }, fillTriangle() { return this; }, fillEllipse() { return this; }, lineStyle() { return this; }, strokeRect() { return this; } }; };
    const o = { cx: 256, lineY: 24, rx: 0, ry: 0, rw: 512, rh: 320, viewW: 844, viewH: 390, rooms: [] };
    const all = rec(); drawWorld(all, o);
    const w = rec(), wake = rec(); drawWorld(w, { ...o, wakeG: wake });
    assert.equal(wake.r.length, 0, 'nothing on a wakeG');
    assert.deepEqual(w.r, all.r);
    const S = SCENERY.sea, foam = new Set([S.foam, S.foamDim, S.crestLight]);
    assert.ok(!all.r.some((r) => foam.has(r[0])), 'no wake streaks');
});

// SEA11: no hull sheet on this branch: main's room picture shows its own sea, bow spray and wake.
test('no hull sheet: the drawn sea meets the picture\'s own sea in its tone, and the marks keep off its painted spray and wake', () => {
    const rec = () => { const r = []; let c = null; return { r, fillStyle(col, a) { c = [col, a]; return this; }, fillRect(x, y, w, h) { r.push([...c, x, y, w, h]); return this; } }; };
    const o = { cx: 256, lineY: 24, rx: 0, ry: 0, rw: 512, rh: 320, viewW: 844, viewH: 390, rooms: [] };
    // The picture's own open sea is #1e2e2d at both edges, rows 24-190 (measured): the band beside it is that tone.
    assert.equal(seaTones(false).bands[0], 0x1e2e2d);
    assert.equal(seaTones(false).bands[1], 0x1e2e2d);
    assert.equal(seaTones(true), SEA_TONES, 'the hull sheet keeps its ladder');
    const g = rec(); drawWorld(g, { ...o, hull: false });
    const beside = g.r.filter(([, , x, y, w, h]) => x + w === 0 && y <= 100 && y + h > 100);
    assert.ok(beside.length && beside.every(([c]) => c === 0x1e2e2d), 'the sea left of the picture, at row 100, is the picture\'s tone');
    assert.ok(!g.r.some(([, , x, y, w, h]) => x >= 2 && x + w <= 510 && y >= 26 && y < o.rh && h > 2), 'nothing painted over the picture but its edge columns and first rows');
    // Marks: never inside the painted wake (SCENERY.wake, port; starboard mirrored), nor over the deck.
    const at = (y) => { const P = SCENERY.wake; if (y <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (y <= P[i][0]) { const [y0, x0] = P[i - 1], [y1, x1] = P[i]; return x0 + (x1 - x0) * (y - y0) / (y1 - y0); } return P.at(-1)[1]; };
    const rects = seaRects({ ...o, wake: true });
    for (const [x, y, w, h] of rects) {
        if (y >= o.rh || x + w <= 0 || x >= o.rw) continue;   // outside the picture
        for (let yy = y; yy < y + h; yy++) {
            const e = at(yy);
            assert.ok(x + w <= e || x >= o.rw - e, `rect ${[x, y, w, h]} reaches into the painted wake at row ${yy} (edge ${e})`);
        }
    }
    const area = (rs) => rs.reduce((a, r) => a + r[2] * r[3], 0);
    assert.ok(area(rects) < area(seaRects(o)), 'less sea for marks than with the sheet\'s outline');
    // The foam by the hull may still show over the painted wake: two strips hugging the straight hull, in the picture.
    const F = seaFoamRects({ rx: 0, ry: 0, rh: 320 });
    assert.deepEqual(F.map((r) => [r[1], r[1] + r[3]]), [[SEA_RUN.foam.from, 320], [SEA_RUN.foam.from, 320]]);
    assert.equal(F[0][0] + F[0][2], DECK.x0 - SEA_RUN.hullMargin);
    assert.equal(F[1][0], DECK.x1 + SEA_RUN.hullMargin);
});

// ---- SEA12: the run rushes past (tmp/SEA12_HANDOVER.md has the numbers) ---------------------------------------------

/** The stepped sea over an 844x390 view framed on the picture (at 0,0, waterline row 24, no hull sheet), `count` steps
 * at ship's speed v from step 200: each step's rects and its pixels inside the sea's mask (raw: before the mask). */
async function seaSteps(v, { count = 5, H = 390, lace = 1, R } = {}) {
    const S = await import('../../public/break_escape/js/systems/cthulhu-scenery.js');
    const o = { lineY: 24, rx: 0, ry: 0, rw: 512, rh: 320, viewW: 844, viewH: H, rooms: [] }, W = 844;
    const x0 = 256 - W / 2, y0 = 24 - S.SCENERY.framing.lineY, margin = S.SEA_RUN.hullMargin;
    const rects = S.seaRects({ ...o, margin, wake: true });
    const fill = (buf, x, y, w, h) => {
        for (let yy = Math.max(0, y - y0); yy < Math.min(H, y - y0 + h); yy++) for (let xx = Math.max(0, x - x0); xx < Math.min(W, x - x0 + w); xx++) buf[yy * W + xx] = 1;
    };
    const mask = new Uint8Array(W * H);
    for (const r of [...rects, ...S.seaFoamRects({ rx: 0, ry: 0, rh: 320, margin }), ...(S.seaWakeRects?.(o) ?? [])]) fill(mask, r[0], r[1], r[2], r[3]);
    const st = { n: 200, off: 0, acc: 0, d: 0, k: 0 }, out = [];
    for (let i = 0; i < count; i++) {
        S.seaAdvance(st, v);
        const drawn = []; let c = 0;
        const g = { fillStyle(col) { c = col; }, fillRect(x, y, w, h) { drawn.push([x, y, w, h, c]); } };
        S.drawSeaMarks(g, { n: st.n, off: st.off, d: st.d, k: st.k, x0: x0 - 16, y0: y0 - 16, x1: x0 + W + 16, y1: y0 + H + 16,
            rx: 0, ry: 0, rw: 512, rh: 320, rects, margin, tones: S.seaTones(false), lace, ...(R ? { R } : {}) });
        const raw = new Uint8Array(W * H); for (const r of drawn) fill(raw, r[0], r[1], r[2], r[3]);
        const px = raw.map((p, q) => p & mask[q]);
        out.push({ n: st.n, off: st.off, d: st.d, k: st.k, drawn, raw, px, sum: px.reduce((a, b) => a + b, 0) });
    }
    return { S, out, W, H, x0, y0 };
}

// SEA15 replaced SEA12B's tails (foam clumps stacked up the screen behind the marks: live they read as rain or bars)
// with flat crests on the water's rows, so these pin the new rule: nothing stacks into a column at full speed, the
// field travels one way, solid pieces only. Old against new (tmp/SEA15_HANDOVER.md): 342 shapes, 77% with another
// within two steps below, 45 over 8 rows tall; now 91, 35%, 10 (the lace's stair-step strokes are most of the tall ones).
test('SEA15: at full speed the sea runs in flat crests: nothing stacks into columns, it travels one way, no lone pixels; still the fastest moment', async () => {
    const { S, out: rest, W, H } = await seaSteps(0);
    const { out: full } = await seaSteps(S.FLOW.vmax);
    // The fastest moment: the step and the rate both rise with the speed.
    const d = S.seaStepPx(S.FLOW.vmax);
    for (const f of [0, 0.25, 0.5, 0.75]) assert.ok(S.seaStepPx(S.FLOW.vmax * f) < d, `slower at ${f}`);
    assert.ok(S.seaStepRate(S.FLOW.vmax) >= 12 && S.seaStepRate(S.FLOW.vmax) <= 16, 'run steps 12-16 a second');
    // The marks that always show are rows 4 x cellH apart: a step is well under half of that.
    assert.ok(d <= 4 * S.SEA_RUN.cellH / 3, `step ${d} px against rows ${4 * S.SEA_RUN.cellH} px apart`);
    // The crests on their own, over a wide area: wide and flat, and any two sharing a column at least 2.2 steps apart
    // (never two in a row of the water, and an 18 px step never reads as standing still or going forwards).
    const C = S.SEA_RUN.crest, top = S.seaTones(false).marks[3], tops = [];
    let c = 0;
    S.drawSeaCrests({ fillStyle(col) { c = col; }, fillRect(x, y, w, h) { if (c === top) tops.push([x, y, w, h]); } },
        d, 0, -2000, -1000, 2000, 1000, null, false, S.seaTones(false), S.SEA_RUN);
    assert.ok(tops.length > 300, `${tops.length} crests`);
    let close = Infinity;
    for (const a of tops) {
        assert.ok(a[3] === 1 && a[2] >= C.w[0] && a[2] <= C.w[1], `crest top ${a[2]}x${a[3]}`);
        for (const b of tops) if (b !== a && b[1] >= a[1] && b[0] < a[0] + a[2] && a[0] < b[0] + b[2]) close = Math.min(close, b[1] - a[1]);
    }
    assert.ok(close >= 2.2 * d, `crests sharing a column ${close} px apart against a ${d} px step`);
    // The whole drawing, masked: shapes (pixels joined across gaps of a row) seldom tall, seldom with another within
    // two steps below in the same columns.
    const px = full[2].px, lab = new Int32Array(W * H).fill(-1), boxes = [], stack = [];
    for (let q0 = 0; q0 < W * H; q0++) {
        if (!px[q0] || lab[q0] >= 0) continue;
        const b = [W, H, -1, -1]; stack.push(q0); lab[q0] = boxes.length;
        while (stack.length) {
            const q = stack.pop(), x = q % W, y = (q / W) | 0;
            b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y);
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0, 2], [0, -2]]) {
                const xx = x + dx, yy = y + dy;
                if (xx < 0 || xx >= W || yy < 0 || yy >= H) continue;
                const r = yy * W + xx; if (px[r] && lab[r] < 0) { lab[r] = boxes.length; stack.push(r); }
            }
        }
        boxes.push(b);
    }
    const tall = boxes.filter((a) => a[3] - a[1] + 1 > 8).length;
    const stacked = boxes.filter((a) => boxes.some((b) => b !== a && b[1] > a[1] && b[1] - a[1] < 2 * d && Math.min(a[2], b[2]) - Math.max(a[0], b[0]) >= 1)).length;
    assert.ok(boxes.length > 40, `${boxes.length} shapes`);
    assert.ok(tall <= 10 && stacked <= 0.45 * boxes.length, `${tall} shapes over 8 rows, ${stacked} of ${boxes.length} stacked`);
    // One way: from each step to the next the drawing matches itself best moved by the water's own step, not standing
    // still and not moved up, over shifts of two steps either way.
    for (const q of [1, 2, 3]) {
        const A = full[q].px, B = full[q + 1].px, want = full[q + 1].off - full[q].off;
        let bs = 0, bv = -1;
        for (let sh = -2 * Math.ceil(d); sh <= 2 * Math.ceil(d); sh++) {
            let n = 0;
            for (let y = Math.max(0, sh); y < Math.min(H, H + sh); y++) for (let x = 0; x < W; x++) if (B[y * W + x] && A[(y - sh) * W + x]) n++;
            if (n > bv) { bv = n; bs = sh; }
        }
        assert.equal(bs, want, `step ${q}: best match moved ${bs} px, the water ${want}`);
    }
    // Still a sea at speed: the crests and foam keep at least a third of rest's marks (SEA15: 4035 px against 9257).
    const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
    assert.ok(mean(full.map((s) => s.sum)) >= mean(rest.map((s) => s.sum)) / 3, 'enough water marks at speed');
    // No lone pixels in what is drawn (before the mask), at rest and at full speed.
    for (const s of [rest[2], full[2]]) {
        let lone = 0;
        for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
            const q = y * W + x;
            if (s.raw[q] && !s.raw[q - 1] && !s.raw[q + 1] && !s.raw[q - W] && !s.raw[q + W]) lone++;
        }
        assert.equal(lone, 0, `lone pixels at k ${s.k}`);
    }
});

test('SEA15: the hull and V foam is flat pieces 1-2 rows deep, along the wake\'s V and hugging the straight hull, only while the ship moves', async () => {
    const S0 = await import('../../public/break_escape/js/systems/cthulhu-scenery.js');
    const R = { ...S0.SEA_RUN, crest: { ...S0.SEA_RUN.crest, foam: 0 } };   // no foam caps on the crests: the hull's only
    const { S, out: full } = await seaSteps(S_VMAX(), { R, lace: 0 });
    const foam = new Set(S.seaTones(false).foam), F = S.SEA_RUN.foam, m = S.SEA_RUN.hullMargin, wake = S.SCENERY.wake;
    let pieces = 0, vee = 0;
    for (const s of full) {
        for (const [x, y, w, h, c] of s.drawn) {
            if (!foam.has(c)) continue;
            pieces++;
            assert.ok(h === 1 && w >= 2 && w <= F.piece[1], `piece ${w}x${h}`);
            assert.ok(y >= F.vFrom && y < 320, `piece at row ${y}`);
            const left = x < 256, inner = left ? S.DECK.x0 - m - (x + w) : x - (S.DECK.x1 + m);
            if (inner >= 0 && inner + w <= F.zone && y >= F.from) continue;   // hugging the straight hull
            vee++;
            assert.ok(y < wake[wake.length - 1][0], `piece ${x},${y} beside the V above its end`);
            // On the V's outer edge (a lane or two out), not over the painted wake.
            const e = left ? x + w : 512 - x, i = wake.findIndex(([wy]) => wy >= y), [ya, xa] = wake[Math.max(0, i - 1)], [yb, xb] = wake[i];
            const edge = Math.round(yb === ya ? xb : xa + (xb - xa) * (y - ya) / (yb - ya));
            assert.ok(e <= edge - m - 1 && e >= edge - m - 1 - F.lanes * F.lane, `piece ${x},${y} (${e}) on the V's edge (${edge})`);
        }
    }
    assert.ok(pieces > 20 && vee > 5, `${pieces} pieces, ${vee} along the V`);
    const { out: rest } = await seaSteps(0);
    for (const s of rest) assert.ok(!s.drawn.some((r) => foam.has(r[4])), 'no hull foam at rest');
});
function S_VMAX() { return 280; }

test('SEA12: nothing static beside the picture: drawWorld paints no wake; the sea layer\'s lace runs aft past both edges and fades out', async () => {
    const { S, out: rest } = await seaSteps(0);
    const lace = new Set([S.SCENERY.sea.foam, S.SCENERY.sea.foamDim, S.SCENERY.sea.crestLight, S.SCENERY.sea.crest]);
    const w = []; let c = 0;
    S.drawWorld({ fillStyle(col) { c = col; }, fillRect(x, y, ww, h) { w.push([x, y, ww, h, c]); } },
        { cx: 256, lineY: 24, rx: 0, ry: 0, rw: 512, rh: 320, viewW: 844, viewH: 900, rooms: [], hull: false });
    assert.ok(!w.some((r) => lace.has(r[4])), 'no static wake streaks in the world layer');
    const { out: full } = await seaSteps(S.FLOW.vmax);
    for (const [name, run] of [['rest', rest], ['full', full]]) {
        const side = (s, left) => s.drawn.filter((r) => lace.has(r[4]) && r[1] < 320 && (left ? r[0] + r[2] <= 0 : r[0] >= 512));
        for (const left of [true, false]) {
            const bands = left ? S.SCENERY.sea.wakeLeft : S.SCENERY.sea.wakeRight;
            let moved = 0, total = 0;
            for (let q = 0; q + 1 < run.length; q++) {
                const a = side(run[q], left), b = side(run[q + 1], left);
                assert.ok(a.length > 4, `${name}: lace beside the ${left ? 'left' : 'right'} edge`);
                for (const r of a) {
                    assert.ok(r[1] >= bands[0][0] - 2, `${name}: lace from the painted wake's rows down (${r[1]})`);
                    assert.ok(left ? r[0] >= -64 : r[0] + r[2] <= 512 + 64, `${name}: within 64 px of the edge`);
                    assert.ok(r[2] >= 2 && r[3] >= 2, 'no lone pixels');
                }
                // Nothing stays put: no piece of one step is in the same place the next.
                const key = (r) => r.slice(0, 4).join(',');
                const before = new Set(a.map(key));
                total += b.length; moved += b.filter((r) => !before.has(key(r))).length;
                // Pieces live in the water's rows: most of the next step's water rows were there the step before.
                const rows = new Set(a.map((r) => r[1] - run[q].off));
                const kept = b.filter((r) => rows.has(r[1] - run[q + 1].off)).length / Math.max(1, b.length);
                assert.ok(kept >= 0.4, `${name}: ${kept.toFixed(2)} of the lace runs on in the water`);
            }
            // A piece of other water may land where one was a step before (same row, x and width): rare, never most.
            assert.ok(moved >= total * 0.97, `${name}: ${total - moved} of ${total} lace pieces where one was the step before`);
            // Fading out: more within 16 px of the edge than 32-64 px out.
            const dist = (r) => (left ? -(r[0] + r[2]) : r[0] - 512);
            const all = run.flatMap((s) => side(s, left));
            assert.ok(all.filter((r) => dist(r) < 16).length > all.filter((r) => dist(r) >= 32).length, `${name}: fades out`);
        }
    }
    // No lace at all with none asked for at rest; at speed the lace shows even under a hull sheet.
    const { out: none } = await seaSteps(0, { lace: 0 });
    for (const s of none) assert.ok(!s.drawn.some((r) => lace.has(r[4])), 'no lace');
    const { out: hullRun } = await seaSteps(S.FLOW.vmax, { lace: 0 });
    assert.ok(hullRun.some((s) => s.drawn.some((r) => lace.has(r[4]))), 'lace at speed');
    // A tall view: the wake below the picture runs aft too (nothing static there either).
    const { out: tall } = await seaSteps(0, { H: 900 });
    const below = (s) => s.drawn.filter((r) => lace.has(r[4]) && r[1] >= 320);
    assert.ok(below(tall[0]).length > 10, 'wake below the picture');
    const keys = new Set(below(tall[0]).map((r) => r.slice(0, 4).join(',')));
    assert.ok(below(tall[1]).every((r) => !keys.has(r.slice(0, 4).join(','))), 'below the picture: every piece moved');
});

test('SEA13: the waterline foam is solid uneven streaks 1-2 rows deep on the line, in the sea\'s foam tones; never over 4 px up; covers the line at least as much as the old cells', async () => {
    const S = await import('../../public/break_escape/js/systems/cthulhu-scenery.js');
    const tones = new Set(S.SEA_TONES.foam), [, , , hi] = S.SEA_TONES.foam;
    const fL = 64, fR = 624, line = 100;
    let covered = 0, hiPx = 0, lens = new Set();
    for (let p = 0; p < 40; p++) {
        const out = []; let col = 0;
        const g = { fillStyle(c) { col = c; }, fillRect(x, y, w, h) { out.push([x, y, w, h, col]); } };
        S.drawFoam(g, fL, fR, line, p * 320, {});
        const row = new Uint8Array(fR - fL);
        for (const [x, y, w, h, c] of out) {
            assert.ok(tones.has(c), `a foam tone (${c.toString(16)})`);
            assert.ok(y >= line - 4 && y + h <= line + 1, 'never over 4 px up, at most a row under the line');
            assert.ok(h >= 1 && h <= 2, '1-2 rows deep');
            assert.equal(Math.round(x), x); assert.equal(Math.round(w), w);
            if (c === hi) hiPx += w * h;
            if (y + h === line) lens.add(w);
            if (y <= line - 1 && y + h > line - 1) for (let i = Math.max(fL, x); i < Math.min(fR, x + w); i++) row[i - fL] = 1;
        }
        covered += row.reduce((a, b) => a + b, 0) / row.length;
    }
    assert.ok(covered / 40 >= 0.31, `the line marked at least as much as before (${(covered / 40).toFixed(2)} of it)`);
    assert.ok(hiPx / 40 <= 12, 'the highlight on a few px only');
    assert.ok(lens.size >= 8, 'uneven lengths');
    // Nothing in the water yet (up 0): a dark, broken line, never the bright tones, with gaps of many sizes (no even row).
    const [dim, body] = S.SEA_TONES.foam;
    for (let p = 0; p < 40; p++) {
        const out = []; let col = 0;
        S.drawFoam({ fillStyle(c) { col = c; }, fillRect(x, y, w, h) { out.push([x, w, col]); } }, fL, fR, line, p * 320, { up: 0 });
        assert.ok(out.length > 5 && out.every((r) => r[2] === dim || r[2] === body), 'dark tones only with nothing there');
        const runs = out.filter((r, i) => !i || r[0] > out[i - 1][0] + out[i - 1][1]).map((r) => r[0]);
        assert.ok(new Set(runs.slice(1).map((x, i) => x - runs[i])).size >= Math.min(6, runs.length / 2), 'uneven spacing');
        assert.ok(out.filter((r) => r[2] === dim).reduce((n, r) => n + r[1], 0) < (fR - fL) * 0.45, 'sparse');
    }
    // Same with time under reduced motion: it never moves.
    const draw = (t) => { const o = []; S.drawFoam({ fillStyle() {}, fillRect: (...a) => o.push(a.join()) }, fL, fR, line, t, { reduced: true }); return o.join(';'); };
    assert.equal(draw(0), draw(5000));
});
