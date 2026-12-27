/**
 * The Cthulhu fight's scenery and its maths (systems/cthulhu-view.js draws with it): the camera framing, the night sky,
 * the sea round the room picture, the two stone gate pillars, foam, mist puffs, the ending's slices, the vault opening
 * and his small re-formed head. Everything is drawn with 2 px rectangles on a Phaser Graphics (fillStyle, fillRect),
 * so an offline harness can replay it. Particles are pure functions of (index, time): nothing is allocated per frame,
 * a reload replays the same frames, and reduced motion can show any moment as a still.
 */

export const SCENERY = Object.freeze({
    // Camera framing (game px). At 844x390 with the player at the wheel, the waterline sits at lineY. Desktop views
    // show as much of him as fits, clamped so the player stays hudClearPx above the bottom HUD.
    framing: Object.freeze({
        lineY: 132,           // waterline on screen on a touch screen (player at y 300, clear of the HUD strip at ~332)
        deckBelowPx: 200,     // at least this much view below the waterline (deck to dodge on)
        eyesTopPx: 40,        // the eyes stay below the call-out strip at the top
        eyeRow: 226,          // the picture row of the top of his eyes
        eyeRowEnd: 238,       // the row below the bottom of his eyes (eye_right ends at row 237)
        headTopRow: 17,       // the picture row of the top of his dome
        headMarginPx: 8,      // desktop: room above the dome when it fits
        hudClearPx: 24,       // desktop: the player stays this far above the bottom HUD (wins over eyesTopPx)
        wheelPlayerY: 192,    // room-local y of the player standing at the wheel (scenario wheel at y 4.0625 tiles)
        easeMs: 400
    }),
    sea: Object.freeze({
        base: 0x1e2e2d,       // sampled from the room picture's open sea
        specks: Object.freeze([0x1f302f, 0x212e2e, 0x223131, 0x253132, 0x192929]),
        crest: 0x2b3b3b, crestLight: 0x6d8181, foam: 0xcddad8, foamDim: 0x8fa3a3,
        // Rows (room-local) where the picture's wake reaches its left and right edges: continued outward.
        wakeLeft: Object.freeze([[192, 204], [254, 280], [294, 305], [310, 315]]),
        wakeRight: Object.freeze([[188, 201], [256, 288], [296, 300]])
    }),
    sky: Object.freeze({ bands: Object.freeze([0x060a0d, 0x091014, 0x0c1519, 0x101c20]), bandRows: Object.freeze([30, 14, 6]), star: 0x7f9396,
        starDim: 0x3c4a4e, cloud: Object.freeze([0x0b1317, 0x0e181c, 0x121f24]) }),
    stone: Object.freeze({ face: 0x22282a, faceAlt: 0x283032, faceDark: 0x1a1f21, shade: 0x131719, top: 0x343d3f, mortar: 0x0b0d0e,
        lit: 0x7d968c, litDim: 0x415048, moss: 0x26331f, wet: 0x6f8a86, dark: 0x030505 }),
    pillar: Object.freeze({ inner: 64, width: 136, height: 440 }),   // inner: picture x the pillar covers to
    // Broken lintel stubs reaching inward from both pillars over his wings' flat top edge (picture row 0, x 39-176 and
    // 506-641) at every fight height (low 250 to recoil 330): rows above the waterline, reach from the inner edge.
    // They stop at picture x 188 / 500; his head is never left of x 212 or right of 474.
    lintel: Object.freeze({ top: 372, full: 220, bottom: 204, reach: 124, taper: 80 }),
    world: Object.freeze({ left: 700, right: 700, up: 760, down: 560 }),   // px drawn round the room
    mist: Object.freeze({ count: 56, ichor: 24, dust: 18, colour: 0x5fae6a, lit: 0x9be08e, dim: 0x2f6a3c,   // 80 clumps and drops at most
        fogDim: 0x2a4640, fog: 0x3a5c50, fogCore: 0x56806a, fogA: Object.freeze([0.75, 0.6, 0.6]) }),   // fog tones near the sea's green
    // The ending. Beat 1: the picture is cut into strips (strip rows each) along a jagged cut (jag px either way) and
    // the two halves part (spread), lean out (shear) and sink (drop). Beat 2: the gateway between the pillars goes black
    // under an arch (archRows above `top` at the middle). Beat 3: he re-forms at `reform` rows; the pillars close on
    // the right eye (picture x eyeX), then sink (sinkPx) under black water; one ring of foam.
    // The halves stay inside the gate: they part a little, lean out and sink there (halfCrop clips them to it).
    ending: Object.freeze({ strip: 16, jag: 30, spread: 64, drop: 400, shear: 76, splitAt: 0.14,
        top: 220, archRows: 44, reform: 246, eyeX: 398, sinkPx: 470,
        stills: Object.freeze([Object.freeze([0.08, 0.5, 0.97]), Object.freeze([0.3, 0.62, 0.97]), Object.freeze([0.26, 0.55, 0.92])]),
        dark: 0x030606, water: 0x060c0c })
});

// ---- small helpers ---------------------------------------------------------------------------------------------------

/** A stable pseudo-random number 0..1 for (a, b). */
export function hash(a, b = 0) {
    let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const even = (v) => Math.round(v / 2) * 2;
const clamp01 = (k) => Math.min(1, Math.max(0, k));
export function smooth(k) { const t = clamp01(k); return t * t * (3 - 2 * t); }

// ---- framing ---------------------------------------------------------------------------------------------------------

/**
 * Where the waterline goes on screen (game px) for a view viewH tall. Touch: lineY, kept between the eye limit and
 * the deck limit. Desktop: as much of him as fits, then clamped so the player at the wheel stays hudClearPx above
 * the HUD (that clamp wins over the eye limit on short desktop views).
 */
export function framingLine({ viewH, hudPx = 80, touch = true, highRows = 310, waterlineY = 24, F = SCENERY.framing }) {
    const eyesMin = highRows - F.eyeRow + F.eyesTopPx;
    const deckMax = viewH - F.deckBelowPx;
    let line = Math.max(eyesMin, Math.min(F.lineY, deckMax));
    if (!touch) {
        const ideal = highRows - F.headTopRow + F.headMarginPx;
        line = Math.max(line, Math.min(ideal, deckMax));
        line = Math.min(line, viewH - hudPx - F.hudClearPx - (F.wheelPlayerY - waterlineY));
    }
    return Math.round(line);
}

/** The camera follow offset (y) that puts the waterline there, and the screen rows it gives. */
export function framingOffset(o) {
    const F = o.F ?? SCENERY.framing;
    const waterlineY = o.waterlineY ?? 24;
    const line = framingLine({ ...o, F, waterlineY });
    const below = F.wheelPlayerY - waterlineY;
    const offsetY = Math.round(line + below - o.viewH / 2);
    return { line, offsetY, playerY: o.viewH / 2 + offsetY };
}

/** The screen rows of his parts with the waterline at `line` and `rows` of him above it. */
export function framingRows(line, rows, F = SCENERY.framing) {
    const top = line - rows;
    return { top, headTop: top + F.headTopRow, eyesTop: top + F.eyeRow, eyesBottom: top + F.eyeRowEnd };
}

/** The recoil's extra look-up (as the controller's): eased up, held, eased back. */
export function recoilLift(t, recoilMs, px, easeMs) {
    if (t <= 0 || t >= recoilMs) return 0;
    const e = Math.max(1, Math.min(easeMs, recoilMs / 2));
    if (t < e) return Math.round(px * smooth(t / e));
    if (t > recoilMs - e) return Math.round(px * smooth((recoilMs - t) / e));
    return px;
}

// ---- static world ----------------------------------------------------------------------------------------------------

/** Night sky from T down to the horizon at lineY, x from L to R: dark bands stepping lighter, dashed joins, stars. */
export function drawSky(g, L, R, T, lineY, s = 1) {
    const K = SCENERY.sky;
    g.fillStyle(K.bands[0], 1); g.fillRect(L, T, R - L, lineY - T);
    let y = lineY;
    K.bandRows.forEach((h, i) => {
        const y0 = lineY - h * s;
        g.fillStyle(K.bands[3 - i], 1); g.fillRect(L, y0, R - L, y - y0);
        g.fillStyle(K.bands[2 - i], 1);
        for (let x = L + (i % 2) * 2 * s; x < R; x += 4 * s) g.fillRect(x, y0, 2 * s, 2 * s);
        y = y0;
    });
    const n = Math.round(150 * (R - L) / 1900), skyH = Math.max(0, lineY - 44 * s - T);
    for (let i = 0; i < n; i++) {
        const sx = even(L + hash(i, 1) * (R - L)), sy = even(T + hash(i, 2) * skyH);
        g.fillStyle(hash(i, 4) > 0.6 ? K.star : K.starDim, 1);
        g.fillRect(sx, sy, 2 * s, 2 * s);
        if (hash(i, 3) > 0.93) { g.fillRect(sx - 2 * s, sy, 6 * s, 2 * s); g.fillRect(sx, sy - 2 * s, 2 * s, 6 * s); }   // a few brighter crosses
    }
    // Long low cloud banks, stepped, thicker towards the horizon (over the stars).
    for (let i = 0; i < Math.round(26 * (R - L) / 1900); i++) {
        const k = hash(i, 5), y0 = even(lineY - 60 * s - k * k * Math.min(skyH, 420 * s));
        const w = even((80 + 220 * hash(i, 6)) * s), x0 = even(L + hash(i, 7) * (R - L) - w / 2);
        const c = K.cloud[Math.min(2, Math.floor((1 - k) * 3))];
        g.fillStyle(c, 1);
        g.fillRect(x0, y0, w, 2 * s);
        g.fillRect(x0 + even(w * 0.15), y0 - 2 * s, even(w * 0.55), 2 * s);
        if (hash(i, 8) > 0.5) g.fillRect(x0 + even(w * 0.3), y0 + 2 * s, even(w * 0.5), 2 * s);
    }
}

/** Short crests and specks on the sea from y0 to B where outside(x, y) holds (the room picture's own sea is left alone). */
export function drawSeaSpecks(g, L, R, y0, B, outside = () => true, s = 1) {
    const S = SCENERY.sea;
    for (let cy = y0, j = 0; cy < B; cy += 12 * s, j++) {
        for (let cxx = L; cxx < R; cxx += 24 * s) {
            const k = hash(cxx, cy);
            if (k > 0.42) continue;
            const x = even(cxx + hash(cy, cxx) * 18 * s), w = (4 + 2 * Math.floor(hash(cxx + 7, cy) * 3)) * s;
            if (!outside(x, cy) || !outside(x + w, cy)) continue;
            g.fillStyle(k < 0.03 ? S.crestLight : k < 0.1 ? S.crest : S.specks[Math.floor(hash(j, cxx) * S.specks.length)], 1);
            g.fillRect(x, cy, w, 2 * s);
        }
    }
}

/**
 * Night sky above the waterline and dark sea below it, round the room picture (rx, ry, rw, rh) and over its pale top
 * band, continuing the wake where it meets the picture's edges. Drawn once per framing; Graphics `g`.
 */
export function drawWorld(g, { cx, lineY, rx, ry, rw, rh }) {
    const W = SCENERY.world, S = SCENERY.sea;
    const L = even(rx - W.left), R = even(rx + rw + W.right), T = even(lineY - W.up), B = even(ry + rh + W.down);
    drawSky(g, L, R, T, lineY);
    // Sea outside the picture: left, right, below.
    g.fillStyle(S.base, 1);
    g.fillRect(L, lineY, rx - L, B - lineY);
    g.fillRect(rx + rw, lineY, R - rx - rw, B - lineY);
    g.fillRect(rx, ry + rh, rw, B - ry - rh);
    g.fillRect(rx, lineY, 2, ry + rh - lineY);            // the picture's darker edge columns
    g.fillRect(rx + rw - 2, lineY, 2, ry + rh - lineY);
    drawSeaSpecks(g, L, R, lineY + 2, B, (x, yy) => x < rx || x >= rx + rw || yy >= ry + rh);
    // The wake runs on past the picture's edges, breaking up as it goes.
    const wake = (bands, x0, dir) => {
        for (const [a, b] of bands) {
            const c = ry + (a + b) / 2;
            for (let k = 0; k < 18; k++) {
                if (hash(k, x0 + a) < k / 20) continue;              // breaks up further out
                const x = x0 + dir * (k * 4 + 2) - (dir < 0 ? 4 : 0);
                const yy = even(c + k * 2 + (hash(k, a) - 0.5) * 4);   // spreading back as it runs out
                g.fillStyle(k < 4 && hash(k, b) > 0.5 ? S.foam : S.foamDim, 1);
                g.fillRect(x, yy, 4, 2);
                if (k < 6 && b - a > 14) g.fillRect(x, yy + 4, 4, 2);
            }
        }
    };
    wake(S.wakeLeft, rx, -1);
    wake(S.wakeRight, rx + rw, 1);
    return { L, R, T, B };
}

/**
 * One gate pillar: big rough blocks in uneven courses, each with a lit top, a shadowed foot and chipped corners, stepping
 * darker away from him; a broken outline; the inner edge (facing him) lit, with weed hanging from some joints, and a
 * wet dark foot in the water. side -1 = left (inner edge on its right), +1 = right. innerX: the x it covers to;
 * baseY: the waterline; s: whole-number scale (the rise). 2 px cells, no gradients.
 */
export function drawPillar(g, { innerX, baseY, side, s = 1, width = SCENERY.pillar.width, height = SCENERY.pillar.height, seed = 0 }) {
    const C = SCENERY.stone, u = 2 * s;
    const faces = [C.faceDark, C.face, C.faceAlt];
    let y = baseY;
    for (let row = 0; y > baseY - height * s; row++) {
        const h = (16 + 2 * Math.floor(hash(row, seed + 5) * 10)) * s;
        const y0 = y - h;
        const top = 1 - (baseY - y0) / (height * s);
        const jagIn = u * Math.floor(hash(row, seed + 1) * 3);
        const jagOut = u * Math.floor(hash(row, seed + 2) * (3 + 8 * (top < 0.3 ? 1 : 0)));
        const cutTop = top < 0.15 ? even(width * s * hash(row, seed + 3) * 0.6) : 0;   // ruined crown
        const wTot = width * s - jagOut - cutTop;
        if (wTot > 8 * s) {
            const xIn = side < 0 ? innerX + jagIn : innerX - jagIn;
            const x0 = side < 0 ? xIn - wTot : xIn;
            g.fillStyle(C.mortar, 1); g.fillRect(x0, y0, wTot, h);
            // Blocks from the inner edge outward, so the lit end is always a whole block.
            let bx = 0, n = 0;
            while (bx < wTot - 4 * s) {
                const bw = Math.min(wTot - bx, (26 + 2 * Math.floor(hash(row * 31 + n, seed) * 12)) * s);
                const pick = hash(n, row + seed * 7);
                const out = bx / wTot;                                   // 0 at the inner edge, 1 outside
                const xL = side < 0 ? xIn - bx - bw : xIn + bx;
                const bwIn = bw - u;                                     // leave a joint
                const xs = side < 0 ? xL + u : xL;
                g.fillStyle(out > 0.7 ? C.shade : faces[Math.min(2, Math.floor(pick * 3 - out * 1.2 + 0.6))] ?? C.faceDark, 1);
                g.fillRect(xs, y0 + u, bwIn, h - u);
                g.fillStyle(out > 0.7 ? C.faceDark : C.top, 1); g.fillRect(xs, y0 + u, bwIn, u);          // lit top
                g.fillStyle(C.shade, 1); g.fillRect(xs, y0 + h - u, bwIn, u);                           // shadowed foot
                g.fillStyle(C.mortar, 1);
                if (pick > 0.55) g.fillRect(xs, y0 + u, 2 * u, 2 * u);                                  // chipped corners
                if (pick < 0.3) g.fillRect(xs + bwIn - 2 * u, y0 + h - 2 * u, 2 * u, u);
                if (pick > 0.7) g.fillRect(xs + bwIn - 2 * u, y0 + u, 2 * u, u);
                // Pitted face: a few darker and lighter cells.
                for (let q = 0; q < 4; q++) {
                    const r = hash(q + n * 5, row + seed * 3);
                    g.fillStyle(r > 0.5 ? C.shade : C.top, 1);
                    g.fillRect(xs + u + even((bwIn - 3 * u) * hash(q, n + row * 13)), y0 + 2 * u + even((h - 4 * u) * r), r > 0.8 ? 2 * u : u, u);
                }
                bx += bw; n++;
            }
            // The inner edge: a bright rim, a dimmer band, and the odd course where the light catches further in.
            const ex = side < 0 ? xIn - u : xIn;
            g.fillStyle(C.litDim, 1); g.fillRect(side < 0 ? ex - 3 * u : ex + u, y0 + u, 3 * u, h - 2 * u);
            g.fillStyle(C.lit, 1); g.fillRect(ex, y0 + u, u, h - 2 * u);
            if (hash(row, seed + 9) > 0.55) g.fillRect(side < 0 ? ex - 5 * u : ex + u, y0 + u, 5 * u, u);
            // Weed hanging from the joint near the inner edge, more of it low down.
            if (hash(row, seed + 11) > 0.45 + top * 0.5) {
                const wx = side < 0 ? ex - u * (2 + Math.floor(hash(row, seed + 12) * 6)) : ex + u * (1 + Math.floor(hash(row, seed + 12) * 6));
                g.fillStyle(C.moss, 1); g.fillRect(wx, y0, u, even(6 * s + hash(row, seed + 13) * 12 * s)); g.fillRect(wx + u, y0, u, 3 * u);
            }
        }
        y = y0;
    }
    // Wet foot: dark stone and a few wet glints where it stands in the water.
    const x0 = side < 0 ? innerX - width * s : innerX;
    g.fillStyle(C.dark, 1); g.fillRect(x0, baseY - 6 * s, width * s, 6 * s);
    g.fillStyle(C.wet, 1);
    for (let x = x0; x < x0 + width * s; x += 8 * s) if (hash(x, seed + 14) > 0.6) g.fillRect(x, baseY - 6 * s, 2 * u, s * 2);
}

/**
 * A broken lintel stub springing inward from a pillar's inner edge (side -1: left pillar, reaching right). Courses of
 * rough blocks from `top` down to `full` rows above the waterline reach their whole length (ragged at the broken end);
 * below that a corbel tapers to `bottom`. The underside and the broken ends catch the light; weed hangs from the foot.
 */
export function drawLintel(g, { innerX, baseY, side, s = 1, seed = 0, L = SCENERY.lintel, reachMax = Infinity }) {
    const C = SCENERY.stone, u = 2 * s, dir = -side;            // dir: inward
    let y = baseY - L.top * s;
    for (let row = 0; y < baseY - L.bottom * s; row++) {
        const h = Math.min((18 + 2 * Math.floor(hash(row, seed + 41) * 6)) * s, baseY - L.bottom * s - y);
        if (h < 4 * s) break;
        const corbel = y + h > baseY - L.full * s;                 // the tapering foot
        const reach = Math.min(reachMax, (corbel ? L.taper : L.reach) * s + u * Math.floor(hash(row, seed + 42) * (corbel ? 3 : 7)) - (corbel ? 0 : 3 * u));
        // Blocks from the pillar inward; the last one broken short and chipped.
        let bx = 0, n = 0;
        while (bx < reach - 2 * u) {
            const bw = Math.min(reach - bx, (30 + 2 * Math.floor(hash(row * 17 + n, seed + 43) * 10)) * s);
            const last = bx + bw >= reach - 2 * u;
            const x0 = dir > 0 ? innerX + bx : innerX - bx - bw;
            const pick = hash(n, row + seed * 5);
            g.fillStyle(C.mortar, 1); g.fillRect(x0, y, bw, h);
            const xs = dir > 0 ? x0 : x0 + u, bwIn = bw - u;
            g.fillStyle([C.faceDark, C.face, C.faceAlt][Math.floor(pick * 3)], 1); g.fillRect(xs, y + u, bwIn, h - 2 * u);
            g.fillStyle(C.top, 1); g.fillRect(xs, y + u, bwIn, u);
            g.fillStyle(C.shade, 1); g.fillRect(xs, y + h - 2 * u, bwIn, u);
            for (let q = 0; q < 3; q++) {
                const r = hash(q + n * 3, row + seed * 9);
                g.fillStyle(r > 0.5 ? C.shade : C.top, 1);
                g.fillRect(xs + u + even((bwIn - 3 * u) * hash(q, n + row * 7 + seed)), y + 2 * u + even(Math.max(0, h - 5 * u) * r), u, u);
            }
            if (last) {
                // The broken end: bites out of its top and foot, a lit face where it snapped.
                const ex = dir > 0 ? xs + bwIn : xs;                  // the broken face
                const b1 = u * (1 + Math.floor(hash(row, seed + 44) * 4)), b2 = u * (1 + Math.floor(hash(row, seed + 45) * 3));
                g.fillStyle(C.litDim, 1); g.fillRect(dir > 0 ? ex - u : ex, y + u + b2, u, h - 3 * u - b2);
                g.fillStyle(C.lit, 1); g.fillRect(dir > 0 ? ex - u : ex, y + u + b2 + even((h - 3 * u - b2) * 0.4), u, 2 * u);
                g.fillStyle(C.mortar, 1); g.fillRect(dir > 0 ? ex - b1 : ex, y + u, b1, b2);   // chipped corner, dark
            }
            bx += bw; n++;
        }
        y += h;
    }
    // The underside of the foot: a dim lit lip and a little weed hanging into the gateway.
    const yb = baseY - L.bottom * s;
    const w = Math.min(reachMax, L.taper * s);
    if (w < 4 * s) return;
    const x0 = dir > 0 ? innerX : innerX - w;
    g.fillStyle(C.litDim, 1); g.fillRect(x0 + (dir > 0 ? 0 : u), yb - u, w - u, u);
    for (let i = 0; i < 5; i++) {
        if (hash(i, seed + 46) < 0.35) continue;
        const wx = dir > 0 ? innerX + even(hash(i, seed + 47) * (w - 2 * u)) : innerX - even(hash(i, seed + 47) * (w - 2 * u)) - u;
        g.fillStyle(C.moss, 1); g.fillRect(wx, yb, u, even((4 + hash(i, seed + 48) * 14) * s));
    }
}

/** The sky's colour dy px above the waterline (the bands of drawSky, without the dashed joins). */
export function skyAt(dy, s = 1) {
    const K = SCENERY.sky;
    return dy <= K.bandRows[2] * s ? K.bands[3] : dy <= K.bandRows[1] * s ? K.bands[2] : dy <= K.bandRows[0] * s ? K.bands[1] : K.bands[0];
}

/**
 * Tears his wings' flat top edge (picture row 0) into a ragged one by painting the sky over its top rows, for heights
 * where the lintel stubs do not cover it (surfacing, sinking). spans: picture [x0, x1) runs; top: the screen row of
 * picture row 0; left: the screen x of picture x 0.
 */
export function maskWingTops(g, { left, top, lineY, spans = [[39, 178], [504, 642]], depth = 14, s = 1 }) {
    for (const [a, b] of spans) {
        for (let x = a - (a % 2); x < b; x += 2) {
            const d = 2 + 2 * Math.floor(hash(x >> 1, 57) * hash(x >> 3, 58) * depth / 2 + (hash(x >> 2, 59) > 0.8 ? 3 : 0));
            for (let yy = 0; yy < d; yy += 2) {
                const y = top + yy * s;
                if (y >= lineY - 4 * s) break;
                g.fillStyle(skyAt(lineY - y, s), 1); g.fillRect(left + x * s, y, 2 * s, 2 * s);
            }
        }
    }
}

// ---- foam ------------------------------------------------------------------------------------------------------------

/**
 * Broken foam along the waterline from x0 to x1: clumps of 2 px cells that shift slowly with time t (ms), thick where
 * he meets the water (round focusX) and thinning to scraps towards x0 and x1. Never more than 4 px above the line.
 */
export function drawFoam(g, x0, x1, lineY, t, { reduced = false, alpha = 0.9, s = 1, focusX = (x0 + x1) / 2, focusHalf = (x1 - x0) * 0.32 } = {}) {
    const S = SCENERY.sea;
    const phase = reduced ? 0 : Math.floor(t / 320);
    for (let x = even(x0), i = 0; x < x1; i++) {
        const near = Math.max(0, 1 - Math.abs(x - focusX) / Math.max(1, focusHalf * 1.6));
        const k = hash(i, phase + (i % 3));
        const step = (6 + 2 * Math.floor(hash(i, 91) * 5)) * s;            // uneven spacing
        if (k < 0.75 - 0.55 * near) { x += step; continue; }
        const w = Math.min(x1 - x, (2 + 2 * Math.floor(k * (2 + 3 * near))) * s);
        g.fillStyle(k > 0.8 ? S.foam : S.foamDim, alpha);
        g.fillRect(x, lineY - 2 * s, w, 2 * s);
        if (k > 0.65 && w > 2 * s) { g.fillStyle(S.foam, alpha); g.fillRect(x + 2 * s, lineY - 4 * s, Math.min(w - 2 * s, 4 * s), 2 * s); }
        if (near > 0.3 && k > 0.5) { g.fillStyle(S.foamDim, alpha * 0.7); g.fillRect(x - 2 * s, lineY, w + 2 * s, 2 * s); }
        x += Math.max(step, w + 2 * s);
    }
}

// ---- mist ------------------------------------------------------------------------------------------------------------

/** One mist puff: a rough disc of 2 px cells, solid inside and checker-dithered at its edge. */
export function drawPuff(g, x, y, r, colour, alpha) {
    if (r < 2 || alpha <= 0) return;
    const R = Math.round(r / 2) * 2, xc = even(x), yc = even(y);
    for (let dy = -R; dy <= R; dy += 2) {
        const span = Math.floor(Math.sqrt(Math.max(0, R * R - dy * dy)) / 2) * 2;
        const inner = span - 4;
        if (inner > 0) { g.fillStyle(colour, alpha); g.fillRect(xc - inner, yc + dy, inner * 2, 2); }
        g.fillStyle(colour, alpha * 0.7);
        for (let dx = Math.max(-span, inner > 0 ? inner : -span); dx <= span; dx += 2) {
            if (inner > 0 && dx < inner && dx >= -inner) continue;
            if (((dx + dy) >> 1) & 1) g.fillRect(xc + dx, yc + dy, 2, 2);
        }
        if (inner > 0) for (let dx = -span; dx < -inner; dx += 2) if (((dx + dy) >> 1) & 1) g.fillRect(xc + dx, yc + dy, 2, 2);
    }
}

/** A Graphics stand-in that drops every cell at or below yMax (the gate sinking under the water). */
export function clipBelow(g, yMax) {
    const c = {
        fillStyle(col, a) { g.fillStyle(col, a); return c; },
        fillRect(x, y, w, h) { const hh = Math.min(h, yMax - y); if (hh > 0) g.fillRect(x, y, w, hh); return c; }
    };
    return c;
}

/** Bayer 4x4 order of 2 px cells: a cell at (x, y) is on at fill level p (0..1) when p beats its rank. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export function dither(x, y, p) { return p > (BAYER[((y >> 1) & 3) * 4 + ((x >> 1) & 3)] + 0.5) / 16; }

/** The time inside beat n under reduced motion: three stills a beat, cut between (no in-betweens). */
export function stillK(n, k, E = SCENERY.ending) {
    const s = E.stills[n - 1];
    return s ? s[Math.min(2, Math.floor(k * 3))] : k;
}

// ---- beat 1: the ship goes through him -------------------------------------------------------------------------------

/** The cut's x (picture px) in strip j: a jagged line down the middle, kinked every strip. */
export function cutX(j, w = 688, E = SCENERY.ending) {
    const a = hash(j, 31), b = hash(j >> 1, 32);
    return w / 2 + 2 * Math.round(((a - 0.5) * 0.6 + (b - 0.5) * 0.4) * E.jag);
}

/**
 * Where half `side` (-1 left, 1 right) of strip j is at k (0..1 of beat 1): { dx, dy }. The halves part, the tops
 * leaning out further (a shear, so the pixels stay whole), and sink, the left a little faster. rows: his height.
 */
export function halfAt(side, j, k, rows, E = SCENERY.ending) {
    const t = clamp01((k - E.splitAt) / (0.92 - E.splitAt));
    if (t <= 0) return { dx: 0, dy: 0 };
    const up = 1 - Math.min(1, (j * E.strip) / Math.max(1, rows));     // 1 at his top, 0 at the water
    const lean = side < 0 ? 1.15 : 0.9, sink = side < 0 ? 1 : 0.86;
    const dx = side * (E.spread * smooth(t) * lean + E.shear * up * t * t);
    return { dx: even(dx), dy: even(E.drop * sink * t * t * t + 6 * Math.sin(t * Math.PI) * side) };   // they part first, then go down
}

/**
 * The picture columns [x0, w] of half `side` of a strip (cut at picture x c) to draw when it is moved dx px: only what
 * lands inside the gate (between the pillars' inner edges, picture x inner..W-inner at rest), so nothing of him ever
 * shows past the pillars. w 0: none of it.
 */
export function halfCrop(side, c, dx, W = 688, inner = SCENERY.pillar.inner) {
    const a = Math.max(side < 0 ? 0 : c, inner - dx), b = Math.min(side < 0 ? c : W, W - inner - dx);
    return b > a ? [a, b - a] : [a, 0];
}

/** Ichor drop i at k (0..1 of beat 1), spurting from the cut: { row, side, dx, dy, size } or null. */
export function ichorAt(i, k, rows, E = SCENERY.ending) {
    const h1 = hash(i, 21), h2 = hash(i, 22), h3 = hash(i, 23);
    const start = E.splitAt * 0.6 + h3 * 0.5, t = (k - start) * 2.6;
    if (t <= 0 || t > 1) return null;
    const row = even(24 + h1 * Math.max(0, rows - 60));
    const side = i % 2 ? 1 : -1;
    return { row, side, dx: even(side * (16 + 70 * h2) * t), dy: even(-(20 + 40 * h2) * t + 190 * t * t), size: h2 > 0.55 ? 4 : 2 };
}

// ---- mist ------------------------------------------------------------------------------------------------------------

/**
 * Where mist clump i is at k (0..1 of beat `beat`), relative to (gate centre x, waterline), or null:
 * { x, y, r, rx, ry, a, ux, uy, tail, taper }. A clump is a wide, low lens of fog (rx by ry px); (ux, uy) is the way it is
 * going, `tail` how far (px) it trails behind and `taper` the tail's width against the head's. Every fifth one is a long thin wisp.
 * Beat 1 wells up out of the cut, falls to the bow and rolls back along the deck, low (a fifth of it hangs in the
 * gateway). Beat 2 streams it back across the water in long tongues that narrow into the foot of the gate. Beat 3
 * wraps it up round his shape as he forms, and it is gone. Each beat starts where the last one ended.
 */
export function mistAt(i, beat, k, rows = 330) {
    const h1 = hash(i, 11), h2 = hash(i, 12), h3 = hash(i, 13), h4 = hash(i, 14), h5 = hash(i, 16);
    const wisp = i % 5 === 0, stays = i % 5 === 3;
    const rx0 = wisp ? 56 + 50 * h2 : 26 + 30 * h5, ry0 = wisp ? 3 + 2 * h3 : 6 + 6 * h3;
    // The deck: it widens away from the bow tip (14 px below the line) to about 180 px either side at the wheel.
    const dy1 = 26 + h2 * 150, half = 175 * Math.sqrt(clamp01((dy1 - 14) / 130));
    const lane = ((i % 4) + 0.5) / 4 - 0.5;                             // four lanes across the deck: beat 2's tongues
    const deck = stays ? { x: (h4 - 0.5) * 240, y: -(6 + h3 * 30) } : { x: (lane * 2 * 0.85 + (h1 - 0.5) * 0.25) * half, y: dy1 };
    const cut = { x: (h1 - 0.5) * 24, y: -(12 + h2 * Math.max(30, rows * 0.28)) };
    const bow = { x: (h1 - 0.5) * 70, y: 6 + 10 * h3 };
    const foot = { x: (h4 - 0.5) * 90 * (0.3 + 0.7 * h2), y: -(2 + h3 * 18) };
    const bez = (a, c, b, e) => ({ x: (1 - e) * (1 - e) * a.x + 2 * e * (1 - e) * c.x + e * e * b.x,
        y: (1 - e) * (1 - e) * a.y + 2 * e * (1 - e) * c.y + e * e * b.y });
    const way = (a, c, b, e) => {                                       // unit direction of travel at e
        const p = bez(a, c, b, Math.max(0, e - 0.03)), q = bez(a, c, b, Math.min(1, e + 0.03));
        const dx = q.x - p.x, dy = q.y - p.y, n = Math.hypot(dx, dy);
        return n < 0.5 ? { ux: 1, uy: 0 } : { ux: dx / n, uy: dy / n };
    };
    const out = (p, u, s, rx, ry, a, taper = 0.6) => ({ x: p.x, y: p.y, r: rx, rx, ry, a: clamp01(a), ux: u.ux, uy: u.uy, tail: s, taper });
    if (beat === 1) {
        const start = 0.1 + h3 * 0.35, t = clamp01((k - start) / (0.95 - start));
        if (t <= 0) return null;
        const e = smooth(t);
        const p = bez(cut, stays ? { x: cut.x, y: -10 } : bow, deck, e), u = way(cut, stays ? { x: cut.x, y: -10 } : bow, deck, e);
        // Rolling, it lies flat along the deck; welling out of the cut it is small and climbs.
        const grow = 0.45 + 0.55 * e;
        return out(p, u, 0.7 * rx0 * grow * Math.sin(t * Math.PI), rx0 * grow, ry0 * (0.7 + 0.3 * e), 0.6 * Math.min(1, t * 4), 0.7);
    }
    if (beat === 2) {
        const delay = h3 * 0.4, t = clamp01((k - delay) / (0.9 - delay));
        const e = t * t * (2 - t);                                      // eases off the deck, speeds in
        const ctrl = { x: deck.x * 0.3, y: Math.min(deck.y, 8) };
        // Off the deck it gathers into its lane first, so the bank breaks into tongues, thin at the head.
        const from = { x: deck.x + (lane * 1.5 * half - deck.x) * smooth(Math.min(1, t * 3)), y: deck.y };
        const p = bez(from, ctrl, foot, e), u = t > 0 && t < 1 ? way(from, ctrl, foot, e) : { ux: 1, uy: 0 };
        const thin = stays ? 1 - 0.4 * e : 1 - 0.75 * smooth(Math.min(1, t * 2.5));
        return out(p, u, (stays ? 20 : 150 + 60 * h5) * Math.sin(Math.min(1, t * 1.15) * Math.PI), rx0 * thin, ry0 * (1 - 0.4 * e),
            0.55 - 0.1 * e, stays ? 1 : 1.5);
    }
    if (beat === 3) {
        // It wraps round him by k 0.2, holds there, and thins away by 0.36 (before the stone has moved far).
        if (k >= 0.36) return null;
        const t = clamp01(k / 0.2), fade = 1 - smooth((k - 0.24) / 0.12);
        // Onto his outline: round the dome of his head and down his sides, wrapping in from the side it starts on.
        const th = Math.PI * (0.08 + 0.84 * h4), side = Math.cos(th) < 0 ? -1 : 1;
        const to = { x: Math.cos(th) * (110 + 40 * h2), y: -(40 + Math.sin(th) * (150 + 40 * h1)) };
        const ctrl = { x: foot.x + side * (120 + 60 * h5), y: -40 - 60 * h3 };
        const e = smooth(t), p = bez(foot, ctrl, to, e), u = way(foot, ctrl, to, e);
        // Kept off his eye (picture x eyeX, about 14 rows above the water at the reform height): thinned near it.
        const E = SCENERY.ending, rx = rx0 * (1 - 0.4 * t), ry = ry0 * (1 - 0.3 * t);
        const ed = Math.hypot((p.x - (E.eyeX - 344)) / (rx + 24), (p.y + (E.reform - 232)) / (ry + 16));
        return out(p, u, 60 * Math.sin(t * Math.PI), rx, ry, 0.55 * (1 - 0.3 * smooth(t)) * fade * Math.min(1, ed * ed), 0.5);
    }
    return null;
}

// The fog field: clumps add density into one reused grid of 2 px cells round the gate's foot, which is then drawn row
// by row as runs of three close tones (dithered between them and out to nothing at the edges), one fillRect a run.
const FOG = { x0: -640, y0: -420, w: 640, h: 340 };   // px offsets of cell (0, 0) from (gate x, waterline); cells
let fogGrid = null, fogLevels = null, fogRuns = null, fogCount = null;

/**
 * Draw mist clumps (from mistAt) as one bank of fog at (cx, lineY). phase (an integer that grows with time, 0 when
 * still) creeps the ragged outlines sideways. Returns the number of fillRect calls it made.
 */
export function drawMist(g, cx, lineY, clumps, { phase = 0, M = SCENERY.mist } = {}) {
    if (!fogGrid) fogGrid = new Float32Array(FOG.w * FOG.h);
    const G = fogGrid;
    let gx0 = FOG.w, gx1 = -1, gy0 = FOG.h, gy1 = -1;
    for (let n = 0; n < clumps.length; n++) {
        const m = clumps[n];
        if (!m || m.a <= 0 || m.rx < 2) continue;
        // A lens rx by ry swept back along its way for `tail` px, its width going to `taper` times at the tail.
        const ux = m.ux ?? 1, uy = m.uy ?? 0, rx = m.rx, ry = Math.max(2, m.ry), S = m.tail ?? 0, tp = m.taper ?? 0.6;
        const big = Math.max(1, tp);
        const hx = rx * big + Math.abs(ux) * S, hy = ry * big + Math.abs(uy) * S;
        const tx = -ux * S, ty = -uy * S;                                // the tail end, from the head
        const cx0 = Math.max(0, Math.floor((m.x + Math.min(0, tx) - rx * big - FOG.x0) / 2)), cx1 = Math.min(FOG.w - 1, Math.ceil((m.x + Math.max(0, tx) + rx * big - FOG.x0) / 2));
        const cy0 = Math.max(0, Math.floor((m.y + Math.min(0, ty) - ry * big - FOG.y0) / 2)), cy1 = Math.min(FOG.h - 1, Math.ceil((m.y + Math.max(0, ty) + ry * big - FOG.y0) / 2));
        if (cx0 > cx1 || cy0 > cy1 || hx <= 0 || hy <= 0) continue;
        // The 4 px steps below can reach a cell either side of the box.
        gx0 = Math.min(gx0, cx0 & ~1); gx1 = Math.max(gx1, Math.min(FOG.w - 1, cx1 + 1)); gy0 = Math.min(gy0, cy0); gy1 = Math.max(gy1, cy1);
        const seed = n * 7 + 3, vx = tx / rx, vy = ty / ry, vv = vx * vx + vy * vy;
        for (let gy = cy0; gy <= cy1; gy++) {
            const Y = (FOG.y0 + gy * 2 - m.y) / ry;
            const rag = 0.65 + 0.55 * hash(gy + (phase >> 1), seed);     // ragged, uneven row ends
            const row = gy * FOG.w;
            // Only the cells this row of the swept lens can reach: the stretch of its trail within ry of the row.
            const yy = FOG.y0 + gy * 2 - m.y, ey = ry * big;
            let lo = 0, hi = 1;
            if (Math.abs(ty) > 1e-6) { const s1 = (yy - ey) / ty, s2 = (yy + ey) / ty; lo = Math.max(0, Math.min(s1, s2)); hi = Math.min(1, Math.max(s1, s2)); }
            if (lo > hi) continue;
            const ex = rx * 1.25 * big;
            const ax = Math.max(cx0, Math.floor((m.x + Math.min(tx * lo, tx * hi) - ex - FOG.x0) / 2));
            const bx = Math.min(cx1, Math.ceil((m.x + Math.max(tx * lo, tx * hi) + ex - FOG.x0) / 2));
            for (let gx = ax & ~1; gx <= bx; gx += 2) {                // density in 4 px steps (levels stay 2 px)
                const X = (FOG.x0 + gx * 2 + 1 - m.x) / (rx * rag);
                const s = vv > 0 ? Math.max(0, Math.min(1, (X * vx + Y * vy) / vv)) : 0;
                const w = 1 + (tp - 1) * s, ox = X - vx * s, oy = Y - vy * s;
                const q = 1 - (ox * ox + oy * oy) / (w * w);
                if (q > 0) { const v = m.a * q * (1 - 0.35 * s); G[row + gx] += v; G[row + gx + 1] += v; }
            }
        }
    }
    if (gx1 < 0) { fogCount = null; return 0; }
    // Levels 0..3 per cell, dithered in 8 px dashes (long runs, so few rects), then three passes, each a fillRect a
    // run of cells at or above its level: thin fog in the dim tone, thicker fog over it, the core over that.
    if (!fogLevels || fogLevels.length !== G.length) fogLevels = new Uint8Array(G.length);
    const Lv = fogLevels, x00 = even(cx + FOG.x0), y00 = even(lineY + FOG.y0);
    for (let gy = gy0; gy <= gy1; gy++) {
        const row = gy * FOG.w;
        let ka = NaN, kb = NaN, ha = 0, hb = 0;
        for (let gx = gx0; gx <= gx1; gx++) {
            const d = G[row + gx];
            G[row + gx] = 0;
            if (d <= 0.04) { Lv[row + gx] = 0; continue; }
            // Streaky lumps that creep with phase (two hashes a 4 or 8 cell dash, not a cell).
            const a = (gx + phase) >> 3, b = (gx - phase) >> 2;
            if (a !== ka) { ka = a; ha = hash(a, gy >> 1); }
            if (b !== kb) { kb = b; hb = hash(b, (gy >> 2) + 77); }
            const lump = ha + hb - 1;
            const v = Math.min(2.999, Math.max(0, (3.6 * d) / (d + 0.75) + 0.9 * lump - 0.25));   // thickens, then saturates
            const lvl = Math.floor(v);
            Lv[row + gx] = lvl + ((v - lvl) * 16 > BAYER[(gy & 3) * 4 + (((gx + (gy >> 2)) >> 2) & 3)] + 0.5 ? 1 : 0);
        }
    }
    // One scan finds the runs at or above each level (x, y, w triples); then a pass a level.
    if (!fogRuns) fogRuns = [new Int32Array(9000), new Int32Array(9000), new Int32Array(9000)];
    const n = [0, 0, 0], at = [-1, -1, -1];
    for (let gy = gy0; gy <= gy1; gy++) {
        const row = gy * FOG.w, y = y00 + gy * 2;
        for (let gx = gx0; gx <= gx1 + 1; gx++) {
            const lv = gx <= gx1 ? Lv[row + gx] : 0;
            for (let L = 0; L < 3; L++) {
                const on = lv > L;
                if (on && at[L] < 0) at[L] = gx;
                else if (!on && at[L] >= 0) {
                    const r = fogRuns[L];
                    if (n[L] < r.length) { r[n[L]] = x00 + at[L] * 2; r[n[L] + 1] = y; r[n[L] + 2] = (gx - at[L]) * 2; n[L] += 3; }
                    at[L] = -1;
                }
            }
        }
    }
    fogCount = n;
    return replayMist(g, M);
}

/** Draw the fog runs found by the last drawMist again (for the frames between updates). Returns the fillRect count. */
export function replayMist(g, M = SCENERY.mist) {
    if (!fogRuns || !fogCount) return 0;
    const tones = [M.fogDim, M.fog, M.fogCore];
    let calls = 0;
    for (let L = 0; L < 3; L++) {
        if (!fogCount[L]) continue;
        g.fillStyle(tones[L], M.fogA[L]);
        const r = fogRuns[L];
        for (let i = 0; i < fogCount[L]; i += 3) { g.fillRect(r[i], r[i + 1], r[i + 2], 2); calls++; }
    }
    return calls;
}

/** Chip or dust grain i falling from the stone at k (0..1 of the shaking): { x, y, size, dust } relative to the gate's inner edges, or null. */
export function dustAt(i, k, E = SCENERY.ending) {
    const h1 = hash(i, 51), h2 = hash(i, 52), h3 = hash(i, 53);
    const start = h3 * 0.6, t = (k - start) * 2.2;
    if (t <= 0 || t > 1) return null;
    const side = i % 2 ? 1 : -1;
    const fromStub = h1 > 0.45;                                         // off a lintel end, or down a pillar's face
    const x0 = fromStub ? side * -(60 + 70 * h2) : side * -(2 + 6 * h2);
    const y0 = fromStub ? -(E.top + 4) : -(80 + 220 * h2);
    const dust = h2 > 0.5;                                              // chips 4-6 px, dust 2-4 px: big enough to see fall
    return { side, x: even(x0 + side * -8 * t), y: even(y0 + 260 * t * t), size: dust ? (h1 > 0.7 ? 4 : 2) : (h1 > 0.8 ? 6 : 4), dust };
}

// ---- beats 2 and 3: the gateway, the ring --------------------------------------------------------------------------

/**
 * The black gateway between the pillars' inner edges x0..x1: black from the waterline up to the lintel ends and an arch
 * between them, filling in from the bottom (p 0..1, dithered), with black water a few rows deep below the line.
 */
export function drawGateway(g, x0, x1, lineY, p, { E = SCENERY.ending, L = SCENERY.lintel, water = p, glow = 0 } = {}) {
    if (p <= 0 && water <= 0) return;
    const reach = L.reach, mid = (x0 + x1) / 2, half = Math.max(1, (x1 - x0) / 2 - reach);
    const M = SCENERY.mist;
    for (let x = even(x0); x < x1; x += 2) {
        const d = Math.abs(x + 1 - mid);
        const arch = d < half ? E.archRows * Math.sqrt(1 - (d / half) ** 2) : 0;
        const H = even(E.top + arch);
        const reachRows = p * (H + 8);                                   // how far up it has filled
        for (let dy = 2; p > 0 && dy <= H; dy += 2) {
            const y = lineY - dy;
            const q = (reachRows - dy) / 24 + (dy > H - 6 ? -0.4 : 0);   // a dithered edge at the fill front and the arch
            if (!(q >= 1 || (q > 0 && dither(x, y, q)))) continue;
            // The deep below is lit green from inside (glow 0..1, strongest at the water), so the hole reads as a hole.
            const lit = glow * (1 - dy / 110);
            g.fillStyle(lit > 0 && dither(x + 2, y, lit) ? (dither(x, y + 2, lit * 0.6) ? M.fog : M.fogDim) : E.dark, 1);
            g.fillRect(x, y, 2, 2);
        }
        // No rim between the lintel stubs: a thin stone curve there floated in the sky. The dark fades out at its top.
        for (let dy = 0; dy < 10; dy += 2) if (dither(x, dy, water * (1 - dy / 12))) { g.fillStyle(E.water, 1); g.fillRect(x, lineY + dy, 2, 2); }
    }
}

/**
 * Foam closing over him where he went down, k 0..1: churned cells over the spot that thin out, and a small broken ring
 * spreading from it (only its near half: the far half is past the horizon). It stays close to the gate's foot, short
 * of the bow, and is gone by k 1.
 */
export function drawFoamRing(g, x, lineY, k, { reduced = false } = {}) {
    if (k <= 0 || k >= 1) return;
    const S = SCENERY.sea, rx = 14 + 100 * smooth(k), ry = Math.max(2, Math.min(8, rx * 0.06)), a = 0.95 * (1 - k) ** 1.5;
    const ph = reduced ? 0 : Math.floor(k * 6);
    // The churn: foam over the spot, closing in as it settles.
    const m = Math.round(28 * (1 - k));
    for (let i = 0; i < m; i++) {
        const f = 0.75 * hash(i, 64 + ph), th = Math.PI * hash(i, 65);
        const px = even(x + Math.cos(th) * rx * f), py = even(lineY - 2 + Math.sin(th) * ry * f);
        g.fillStyle(hash(i, 66) > 0.4 ? S.foam : S.foamDim, a);
        g.fillRect(px, py, 2 + 2 * Math.floor(hash(i, 67) * 3), 2);
    }
    const n = Math.round(rx / 4);
    for (let i = 0; i <= n; i++) {
        if (hash(i, 61 + ph) < 0.35) continue;
        const th = Math.PI * i / n;
        const px = even(x + Math.cos(th) * rx), py = even(lineY + Math.sin(th) * ry);
        g.fillStyle(hash(i, 62) > 0.5 ? S.foam : S.foamDim, a * 0.85);
        g.fillRect(px, py, hash(i, 63) > 0.5 ? 4 : 2, 2);
    }
}
