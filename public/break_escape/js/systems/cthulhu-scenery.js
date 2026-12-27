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
        lineY: 168,           // waterline on screen on a touch screen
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
    sky: Object.freeze({ bands: Object.freeze([0x060a0d, 0x091014, 0x0c1519, 0x101c20]), bandRows: Object.freeze([30, 14, 6]), star: 0x7f9396 }),
    stone: Object.freeze({ face: 0x191c1e, faceAlt: 0x1d2123, faceDark: 0x131617, mortar: 0x0a0c0d, lit: 0x52625e, litDim: 0x323d3b, wet: 0x6f8a86, dark: 0x030505 }),
    pillar: Object.freeze({ inner: 64, width: 136, height: 560 }),   // inner: picture x the pillar covers to
    world: Object.freeze({ left: 700, right: 700, up: 760, down: 560 }),   // px drawn round the room
    vault: Object.freeze({ w: 128, h: 22, lip: 4, rise: 8 }),       // the opening at the waterline
    mist: Object.freeze({ count: 44, ichor: 30 }),                  // 74 particles at most
    slice: Object.freeze({ count: 2, strip: 16, jag: 10, spread: 230, drop: 270 })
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
    g.fillStyle(K.star, 1);
    const n = Math.round(70 * (R - L) / 1900);
    for (let i = 0; i < n; i++) {
        const sx = even(L + hash(i, 1) * (R - L)), sy = even(T + hash(i, 2) * Math.max(0, lineY - 44 * s - T));
        g.fillRect(sx, sy, 2 * s, 2 * s);
        if (hash(i, 3) > 0.9) { g.fillRect(sx - 2 * s, sy, 6 * s, 2 * s); g.fillRect(sx, sy - 2 * s, 2 * s, 6 * s); }   // a few brighter crosses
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
            for (let yy = even(ry + a); yy < ry + b; yy += 2) {
                for (let s = 0; s < 22; s++) {
                    const k = hash(yy * 3 + s, x0);
                    if (k < s / 26) continue;   // thinner further out
                    const x = x0 + dir * (s * 4 + 2) - (dir < 0 ? 4 : 0);
                    g.fillStyle(k > 0.8 ? S.foam : S.foamDim, 1);
                    g.fillRect(x, yy + even(s * 0.6), 4, 2);
                }
            }
        }
    };
    wake(S.wakeLeft, rx, -1);
    wake(S.wakeRight, rx + rw, 1);
    return { L, R, T, B };
}

/**
 * One gate pillar: rough masonry courses, a broken outline, the inner edge lit. side -1 = left (inner edge on its
 * right), +1 = right. innerX: the x it covers to; baseY: the waterline; s: whole-number scale (the rise).
 */
export function drawPillar(g, { innerX, baseY, side, s = 1, width = SCENERY.pillar.width, height = SCENERY.pillar.height, seed = 0 }) {
    const C = SCENERY.stone;
    const course = 18 * s;
    let y = baseY;
    for (let row = 0; y > baseY - height * s; row++) {
        const h = course - 2 * s * Math.floor(hash(row, seed + 5) * 3);
        const y0 = y - h;
        // The inner edge steps in and out by course (broken outline); the outer edge too, more so near the top.
        const top = 1 - (baseY - y0) / (height * s);
        const jagIn = 2 * s * Math.floor(hash(row, seed + 1) * 4);
        const jagOut = 2 * s * Math.floor(hash(row, seed + 2) * (4 + 10 * (top < 0.3 ? 1 : 0)));
        const cutTop = top < 0.18 ? Math.floor(width * s * hash(row, seed + 3) * 0.7) : 0;   // ruined crown
        const wTot = width * s - jagOut - cutTop;
        if (wTot > 8 * s) {
            const xIn = side < 0 ? innerX + jagIn : innerX - jagIn;
            const x0 = side < 0 ? xIn - wTot : xIn;
            // Blocks along the course.
            let bx = 0, n = 0;
            while (bx < wTot) {
                const bw = Math.min(wTot - bx, (18 + 2 * Math.floor(hash(row * 31 + n, seed) * 8)) * s);
                const pick = hash(n, row + seed * 7);
                g.fillStyle(pick < 0.2 ? C.faceDark : pick < 0.6 ? C.face : C.faceAlt, 1);
                g.fillRect(x0 + bx, y0, bw, h);
                g.fillStyle(C.mortar, 1);
                g.fillRect(x0 + bx, y0, 2 * s, h);                // joint
                if (pick > 0.85) { g.fillStyle(C.faceDark, 1); g.fillRect(x0 + bx + 4 * s, y0 + h - 6 * s, 6 * s, 2 * s); }   // a crack
                bx += bw; n++;
            }
            g.fillStyle(C.mortar, 1); g.fillRect(x0, y0, wTot, 2 * s);   // bed joint
            // Lit inner edge: a bright line and a dimmer band, broken course by course.
            const ex = side < 0 ? xIn - 2 * s : xIn;
            g.fillStyle(C.lit, 1); g.fillRect(ex, y0 + 2 * s, 2 * s, h - 4 * s);
            g.fillStyle(C.litDim, 1); g.fillRect(side < 0 ? ex - 4 * s : ex + 2 * s, y0 + 2 * s, 4 * s, h - 6 * s);
            if (hash(row, seed + 9) > 0.5) { g.fillStyle(C.lit, 1); g.fillRect(side < 0 ? ex - 8 * s : ex + 2 * s, y0 + 2 * s, 6 * s, 2 * s); }
        }
        y = y0;
    }
    // Wet foot: a dark band and broken foam where it meets the water.
    const x0 = side < 0 ? innerX - width * s : innerX;
    g.fillStyle(C.dark, 1); g.fillRect(x0, baseY - 4 * s, width * s, 4 * s);
    g.fillStyle(SCENERY.sea.foamDim, 1);
    for (let x = x0; x < x0 + width * s; x += 6 * s) if (hash(x, seed) > 0.35) g.fillRect(x, baseY - 2 * s, 4 * s, 2 * s);
}

// ---- foam ------------------------------------------------------------------------------------------------------------

/** Broken foam along the waterline from x0 to x1: clumps of 2 px cells that shift slowly with time t (ms). */
export function drawFoam(g, x0, x1, lineY, t, { reduced = false, alpha = 0.9, s = 1 } = {}) {
    const S = SCENERY.sea;
    const phase = reduced ? 0 : Math.floor(t / 280);
    for (let x = even(x0), i = 0; x < x1; x += 8 * s, i++) {
        const k = hash(i, phase + (i % 3));
        if (k < 0.25) continue;
        const w = (2 + 2 * Math.floor(k * 3)) * s;
        g.fillStyle(k > 0.75 ? S.foam : S.foamDim, alpha);
        g.fillRect(x, lineY - 2 * s, w, 2 * s);
        if (k > 0.6) g.fillRect(x + 2 * s, lineY - 4 * s, 2 * s, 2 * s);
        if (k > 0.5) { g.fillStyle(S.foamDim, alpha * 0.8); g.fillRect(x - 2 * s, lineY, w, 2 * s); }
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

/**
 * Where mist puff i is at time k (0..1 through its beat). Beat 1: it boils off the cut and rolls back over the deck.
 * Beat 2: it streams forward and down into the opening. Beat 3: what is left gathers into the head. Returns
 * { x, y, r, a } in room-local px relative to (cx, lineY), or null when not shown.
 */
export function mistAt(i, beat, k) {
    const h1 = hash(i, 11), h2 = hash(i, 12), h3 = hash(i, 13);
    const deckX = (h1 - 0.5) * 300, deckY = 40 + h2 * 150;           // where it settles over the deck
    if (beat === 1) {
        const start = h3 * 0.35;
        const t = clamp01((k - start) / (1 - start));
        if (t <= 0) return null;
        const sx = (h1 - 0.5) * 60, sy = -40 - h2 * 160;               // off the cut, above the water
        const e = smooth(t);
        return { x: sx + (deckX - sx) * e, y: sy + (deckY - sy) * e, r: 6 + 6 * h3 + 4 * t, a: 0.55 * Math.min(1, t * 4) };
    }
    if (beat === 2) {
        const delay = h3 * 0.4;
        const t = clamp01((k - delay) / 0.6);
        const e = t * t;                                                // it accelerates into the hole
        const tx = (h1 - 0.5) * 40, ty = 2;
        return { x: deckX + (tx - deckX) * e, y: deckY + (ty - deckY) * e, r: (8 + 4 * h3) * (1 - 0.7 * e), a: 0.55 * (1 - 0.6 * t) };
    }
    if (beat === 3) {
        if (i % 3) return null;                                         // a third of it gathers into the head
        const t = clamp01(k / 0.3);
        const ang = h1 * Math.PI * 2, rad = 40 * (1 - t);
        return { x: Math.cos(ang) * rad, y: -16 + Math.sin(ang) * rad * 0.5, r: 6 * (1 - t) + 2, a: 0.5 * (1 - t) };
    }
    return null;
}

/** Ichor drop i at time k (0..1 of beat 1) from a cut at x = cutX(row): spurts out and falls. */
export function ichorAt(i, k, rows) {
    const h1 = hash(i, 21), h2 = hash(i, 22), h3 = hash(i, 23);
    const start = h3 * 0.5, t = (k - start) * 2.5;
    if (t <= 0 || t > 1) return null;
    const row = 30 + h1 * (rows - 40);
    const dir = i % 2 ? 1 : -1;
    return { row, dx: dir * (20 + 60 * h2) * t, dy: -30 * h2 * t + 160 * t * t, size: h2 > 0.6 ? 4 : 2 };
}

// ---- the ending's slices ---------------------------------------------------------------------------------------------

/** The cut's x (picture px) at picture row y: a jagged line down the middle, stepping every strip. */
export function cutX(y, w = 688) {
    const S = SCENERY.slice;
    const step = Math.floor(y / S.strip);
    return w / 2 + 2 * Math.round((hash(step, 31) - 0.5) * S.jag);
}

/** How far the slices have moved at k (0..1 of beat 1): apart and down, slow then falling. */
export function sliceOffset(k) {
    const S = SCENERY.slice;
    const t = clamp01((k - 0.12) / 0.88);
    return { dx: even(S.spread * smooth(t)), dy: even(S.drop * t * t), a: t < 0.6 ? 1 : Math.max(0, 1 - (t - 0.6) / 0.4) };
}

// ---- the vault, the head, the slabs ------------------------------------------------------------------------------------

/**
 * Beat 2 and 3's opening ahead of the bow: a dark square shaft in the water with wet stone lips. open 0..1 grows it.
 */
export function drawVault(g, cx, lineY, open) {
    const V = SCENERY.vault, C = SCENERY.stone;
    if (open <= 0) return null;
    const w = even(V.w * smooth(open)), h = even(V.h * smooth(open));
    const x0 = cx - w / 2, y0 = lineY - h + 6;
    g.fillStyle(C.face, 1); g.fillRect(x0 - V.lip, y0 - V.lip, w + 2 * V.lip, h + 2 * V.lip);
    g.fillStyle(C.dark, 1); g.fillRect(x0, y0, w, h);
    g.fillStyle(C.wet, 1);
    for (let x = x0 - V.lip; x < x0 + w + V.lip; x += 6) if (hash(x, 3) > 0.4) g.fillRect(x, y0 - V.lip, 4, 2);
    g.fillStyle(C.litDim, 1); g.fillRect(x0 - V.lip, y0 + h + V.lip - 2, w + 2 * V.lip, 2);
    g.fillStyle(SCENERY.sea.foamDim, 0.9);
    for (let x = x0 - V.lip - 4; x < x0 + w + V.lip + 4; x += 6) if (hash(x, 4) > 0.5) g.fillRect(x, y0 + h + V.lip, 4, 2);
    return { x0, y0, w, h };
}

/** His small re-formed head, dark, in the opening: a stepped dome, a fringe of tentacles, one or two eyes. */
export function drawSmallHead(g, cx, baseY, rise, { eyes = 2, glow = 1 } = {}) {
    const C = SCENERY.stone;
    const H = Math.round(34 * rise / 2) * 2;
    if (H <= 0) return;
    const shape = [10, 14, 16, 18, 18, 20, 20, 20, 20, 20, 18, 18, 16, 16, 14, 14, 12];   // half widths, 2 px rows
    for (let r = 0; r < H / 2 && r < shape.length; r++) {
        const y = baseY - H + r * 2, hw = shape[r];
        g.fillStyle(r < 3 ? 0x1b2a24 : 0x0f1a16, 1);
        g.fillRect(cx - hw, y, hw * 2, 2);
    }
    // Tentacle fringe below the eyes.
    g.fillStyle(0x0a1310, 1);
    for (let i = -4; i <= 4; i++) g.fillRect(cx + i * 4 - 1, baseY - H + 22, 2, Math.max(0, H - 22));
    if (H >= 18 && glow > 0) {
        g.fillStyle(SCENERY_EYE, glow);
        if (eyes >= 2) g.fillRect(cx - 8, baseY - H + 16, 4, 2);
        g.fillRect(cx + 4, baseY - H + 16, 4, 2);
        g.fillStyle(SCENERY_EYE, glow * 0.35);
        if (eyes >= 2) g.fillRect(cx - 10, baseY - H + 14, 8, 6);
        g.fillRect(cx + 2, baseY - H + 14, 8, 6);
    }
    void C;
}
const SCENERY_EYE = 0xd8f070;

/** Two stone slabs grinding shut over the opening: close 0..1 (they meet at 1). Covers from topY to baseY. */
export function drawSlabs(g, cx, topY, baseY, halfW, close) {
    const C = SCENERY.stone;
    const gap = even(halfW * (1 - smooth(close)));
    const h = baseY - topY;
    const slab = (x0, w, seed) => {
        if (w <= 0) return;
        g.fillStyle(C.face, 1); g.fillRect(x0, topY, w, h);
        g.fillStyle(C.mortar, 1);
        for (let y = topY + 10; y < baseY; y += 12) g.fillRect(x0, y, w, 2);
        g.fillStyle(C.faceDark, 1);
        for (let i = 0; i < 6; i++) g.fillRect(x0 + even(hash(i, seed) * Math.max(2, w - 6)), topY + even(hash(i, seed + 1) * (h - 4)), 4, 2);
        g.fillStyle(C.wet, 1); g.fillRect(x0, topY, w, 2);
    };
    slab(cx - halfW - 6, halfW + 6 - gap, 41);
    slab(cx + gap, halfW + 6 - gap, 42);
    g.fillStyle(C.lit, 1);
    if (gap > 0) { g.fillRect(cx - gap - 2, topY, 2, h); g.fillRect(cx + gap, topY, 2, h); }
    return gap;
}
