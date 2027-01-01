/**
 * The Cthulhu fight's scenery and its maths (systems/cthulhu-view.js draws with it): the camera framing, the night sky,
 * the sea round the room picture, the two stone gate pillars, foam, mist puffs, the ending's slices, the vault opening
 * and his small re-formed head. Everything is drawn with 2 px rectangles on a Phaser Graphics (fillStyle, fillRect),
 * so an offline harness can replay it. Particles are pure functions of (index, time): nothing is allocated per frame,
 * a reload replays the same frames, and reduced motion can show any moment as a still.
 */
import { MARK_STAMPS, MARK_CHAINS } from './atmosphere/sea-marks.js';

/** Beat 3 of the ending, in ms from its start: the pillars shut (2100), the shut gate stands (to 2600), it sinks (to
 * 4100), then the settle to the beat's end (5000). The controller's ending_shut callout keys off `shut`. */
export const BEAT3 = Object.freeze({ ms: 5000, shut: 2100, sink: 2600, gone: 4100 });

export const SCENERY = Object.freeze({
    // The run deck's port rail, room-local [y, x] (measured off the room picture: the rail is 8 px outside the yellow
    // line); starboard mirrors it. A slam's limb comes over the rail here.
    rail: Object.freeze([[48, 238], [64, 179], [80, 140], [96, 108], [112, 90], [128, 74], [144, 67], [160, 60]]),
    // The outer edge of the room picture's own painted bow spray and wake, port side, room-local [y, x] (measured off
    // main's room_eh04k_run_deck.png, a few px loose); starboard mirrors it. With no hull sheet the sea's marks stay
    // outside it, so the painted foam down the ship's sides shows whole. From row 196 down the wake fills to the edge.
    wake: Object.freeze([[24, 216], [36, 132], [56, 106], [72, 88], [92, 66], [100, 52], [120, 46], [140, 40], [160, 30],
        [176, 18], [188, 6], [196, 0]]),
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
        feetClearPx: 12,      // walking: the player's feet stay this far above the bottom HUD (the view follows then)
        feetBelowPx: 36,      // the feet below the player's y when it has no body (80x80 sprite, body bottom at 76)
        easeMs: 400,
        // Short views (a phone held sideways): the bottom HUD is over a quarter of the view, so the HUD rule would push
        // his eyes off the top. On a short window the fight moves the item tray out of the centre column (cthulhu-fight-ui.js) and
        // the player's feet may go down to shortFeetBottomPx from the bottom edge instead.
        shortViewH: 500,
        shortFeetBottomPx: 40,
        // The ending: no walk cap and no HUD (it fades out); the gate is framed large. Short views put the waterline at
        // endLineShort, taller ones show endTopRows above it; the player at the wheel stays at most endPlayerBottomPx
        // above the bottom edge (walking down from there they may slide partly off: they cannot act or be hurt).
        endLineShort: 180,
        endTopRows: 340,
        endPlayerBottomPx: 16,
        endEaseMs: 1200,
        // The lost ram (the player held, the bottom HUD faded): the held player's feet may go to heldEdgePx from the
        // bottom edge. When his eyes and the whole player cannot both fit, the player's head and shoulders win: the
        // sprite down to heldShouldersPx below the player's y stays heldEdgePx above the bottom edge, and his eyes go as
        // high as that leaves them. Measured on the 193 character atlases' north idle frames (80 px, centre at row 40):
        // rows 0 to 11-16 are empty, the head runs to about row 29, the shoulders are full width by rows 38-40.
        heldEdgePx: 4,
        heldShouldersPx: 0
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
    // The night city on the horizon (SEA10): room key + '_city', 1281x184, its top-left at (cx + dx, waterline - h),
    // so its last row sits just above the waterline. Over the sky, under the sea, wake, hull, gateway, stone and him.
    city: Object.freeze({ dx: -284, w: 1281, h: 184, depth: -0.00398 }),
    // Broken lintel stubs reaching inward from both pillars over his wings' flat top edge (picture row 0, x 39-176 and
    // 506-641) at every fight height (low 250 to recoil 330): rows above the waterline, reach from the inner edge.
    // They stop at picture x 188 / 500; his head is never left of x 212 or right of 474.
    lintel: Object.freeze({ top: 372, full: 220, bottom: 204, reach: 124, taper: 80 }),
    world: Object.freeze({ left: 700, right: 700, up: 760, down: 560, margin: 64 }),   // least px drawn round the room
    mist: Object.freeze({ count: 56, ichor: 24, dust: 18, colour: 0x5fae6a, lit: 0x9be08e, dim: 0x2f6a3c,   // 80 clumps and drops at most
        fogDim: 0x2a4640, fog: 0x3a5c50, fogCore: 0x56806a, fogA: Object.freeze([0.75, 0.6, 0.6]) }),   // fog tones near the sea's green
    // The ending. Beat 1: the picture is cut into strips (strip rows each) along a jagged cut (jag px either way) and
    // the two halves part (spread), lean out (shear) and sink (drop). Beat 2: the gateway between the pillars goes black
    // under an arch (archRows above `top` at the middle). Beat 3: he re-forms at `reform` rows; the pillars close on
    // the right eye (picture x eyeX), the shut gate holds, then sinks under black water that wells up over it; foam,
    // a few green bubbles, calm. Beat 3 runs 5 s; its stills (reduced motion) are formed, closing, shut, half sunk, settled.
    // The halves stay inside the gate: they part a little, lean out and sink there (halfCrop clips them to it).
    ending: Object.freeze({ strip: 16, jag: 30, spread: 64, drop: 400, shear: 76, splitAt: 0.14,
        top: 220, archRows: 44, reform: 246, eyeX: 398, crownPx: 40,
        stills: Object.freeze([Object.freeze([0.08, 0.5, 0.97]), Object.freeze([0.3, 0.62, 0.97]), Object.freeze([0.182, 0.385, 0.47, 0.68, 0.92])]),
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

/** A short view (a phone held sideways): see SCENERY.framing.shortViewH. */
export function isShortView(viewH, F = SCENERY.framing) { return viewH > 0 && viewH < F.shortViewH; }

/**
 * Where the waterline goes on screen (game px) for a view viewH tall. Touch, and every short view: lineY, kept between
 * the eye limit and the deck limit; on a short view the player's feet at the wheel also stay shortFeetBottomPx above
 * the bottom edge (the HUD is not in their column then). Taller desktop views: as much of him as fits, then clamped so
 * the player at the wheel stays hudClearPx above the HUD.
 */
export function framingLine({ viewH, hudPx = 80, touch = true, highRows = 310, waterlineY = 24, F = SCENERY.framing }) {
    const eyesMin = highRows - F.eyeRow + F.eyesTopPx;
    const deckMax = viewH - F.deckBelowPx;
    let line = Math.max(eyesMin, Math.min(F.lineY, deckMax));
    if (isShortView(viewH, F)) {
        line = Math.min(line, viewH - F.shortFeetBottomPx - F.feetBelowPx - (F.wheelPlayerY - waterlineY));
    } else if (!touch) {
        const ideal = highRows - F.headTopRow + F.headMarginPx;
        line = Math.max(line, Math.min(ideal, deckMax));
        line = Math.min(line, viewH - hudPx - F.hudClearPx - (F.wheelPlayerY - waterlineY));
    }
    return Math.round(line);
}

/**
 * The ending's waterline on screen: the gate as large as sensible, never smaller than the fight's framing. Short
 * views: endLineShort; taller: endTopRows of him above the line. Either way the player at the wheel stays at most
 * endPlayerBottomPx above the bottom edge.
 */
export function endingLine(o) {
    const F = o.F ?? SCENERY.framing;
    const waterlineY = o.waterlineY ?? 24;
    const fight = framingLine({ ...o, F, waterlineY });
    const want = isShortView(o.viewH, F) ? F.endLineShort : F.endTopRows;
    const most = o.viewH - F.endPlayerBottomPx - (F.wheelPlayerY - waterlineY);
    return Math.round(Math.max(fight, Math.min(want, most)));
}

/** The camera follow offset (y) that puts the waterline there (the ending's line with o.ending), and the screen rows it gives. */
export function framingOffset(o) {
    const F = o.F ?? SCENERY.framing;
    const waterlineY = o.waterlineY ?? 24;
    const line = o.ending ? endingLine({ ...o, F, waterlineY }) : framingLine({ ...o, F, waterlineY });
    const below = F.wheelPlayerY - waterlineY;
    const offsetY = Math.round(line + below - o.viewH / 2);
    return { line, offsetY, playerY: o.viewH / 2 + offsetY };
}

/**
 * The lost ram's follow offset (y) with the player held dy px below the wheel and `rows` of him above the water: `want`
 * (the at-the-wheel target) kept between his eyes' top at eyesTopPx and the player's feet (`feet` below his y)
 * heldEdgePx from the bottom edge. Too short for both: the player's head and shoulders stay in view and his eyes go
 * higher, off the top only where nothing else fits (a 360 px view, held far below the wheel, in the recoil). Whole pixels.
 */
export function heldFramingY({ viewH, dy, feet, rows, want, waterlineY = 24, F = SCENERY.framing }) {
    const half = viewH / 2, below = F.wheelPlayerY - waterlineY;
    const eyes = Math.ceil(F.eyesTopPx - half + dy + below + rows - F.eyeRow);   // his eyes' top at eyesTopPx (under the call-out strip)
    const feetY = Math.floor(half - F.heldEdgePx - feet);                         // the player's feet at the bottom edge
    if (eyes <= feetY) return Math.min(Math.max(Math.round(want), eyes), feetY);
    return Math.min(eyes, Math.floor(half - F.heldEdgePx - F.heldShouldersPx));   // too short: the player's head and shoulders first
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
 * How far the painted world reaches for a camera view viewW x viewH (game px): SCENERY.world, or further where the
 * view (the player anywhere in the room) could see past that. Sizes it already covers give the same edges.
 */
export function worldEdges({ lineY, rx, ry, rw, rh, viewW = 0, viewH = 0 }) {
    const W = SCENERY.world, m = W.margin;
    const side = viewW / 2 + m;
    return { L: even(rx - Math.max(W.left, side)), R: even(rx + rw + Math.max(W.right, side)),
        T: even(lineY - Math.max(W.up, viewH / 2 + m)), B: even(ry + rh + Math.max(W.down, viewH - SCENERY.framing.deckBelowPx + m)) };
}

/** c mixed toward d by f (0..1), per channel. */
const mix = (c, d, f) => {
    let out = 0;
    for (const sh of [16, 8, 0]) { const a = (c >> sh) & 255, b = (d >> sh) & 255; out |= Math.round(a + (b - a) * f) << sh; }
    return out;
};

/**
 * The deck below the room picture's last row (the picture is cut mid-deck): its last row's columns (rail, yellow
 * line, plates and seams, as picture x and colour) carried on down, stepping darker every DECK.band rows to DECK.dark
 * by DECK.fadePx, then dark to the end. Picture x runs from rx; y0 the picture's bottom, y1 where it stops.
 */
export const DECK = Object.freeze({
    runs: Object.freeze([[58, 59, 0x2e3234], [59, 62, 0x696a6b], [62, 64, 0x2e3234], [64, 65, 0x3d4542], [65, 68, 0x535f59],
        [68, 71, 0xbc9b33], [71, 442, 0x545f5a], [442, 445, 0xbc9b33], [445, 448, 0x515c56], [448, 449, 0x3d4542],
        [449, 451, 0x292d2f], [451, 454, 0x696a6b], [454, 456, 0x292d2f]]),
    seams: Object.freeze([128, 192, 256, 320, 384]), seam: 0x3d4542, rust: 0x93593e, post: 0xb7bab8,
    plate: 48, firstSeam: 31, postEvery: 32, band: 8, fadePx: 224, dark: 0x0b1110, x0: 58, x1: 456, far: 0.86
});

export function drawDeckEdge(g, rx, y0, y1) {
    const D = DECK;
    const bands = Math.ceil(D.fadePx / D.band);
    for (let i = 0; i <= bands; i++) {
        const a = y0 + i * D.band, b = i === bands ? y1 : Math.min(y1, a + D.band);
        if (b <= a) break;
        const f = Math.min(1, (i + 0.5) / bands) ** 0.8 * D.far;
        for (const [x0, x1, c] of D.runs) { g.fillStyle(mix(c, D.dark, f), 1); g.fillRect(rx + x0, a, x1 - x0, b - a); }
        g.fillStyle(mix(D.seam, D.dark, f), 1);
        for (const x of D.seams) g.fillRect(rx + x, a, 1, b - a);
    }
    // Plate seams across, rust at the crossings, and the rail's posts, all fading with the deck; past the fade the
    // seams carry on faintly to the end, so the dark reads as more deck, not a block.
    for (let y = y0 + D.firstSeam; y < y1; y += D.plate) {
        const f = Math.min(1, (y - y0) / D.fadePx) ** 0.8 * D.far;
        g.fillStyle(mix(D.seam, D.dark, f), 1); g.fillRect(rx + 71, y, 442 - 71, 1);
        g.fillStyle(mix(D.rust, D.dark, f), 1);
        for (const x of D.seams) { g.fillRect(rx + x - 2, y, 5, 1); g.fillRect(rx + x, y - 2, 1, 5); }
    }
    for (let y = y0 + 2; y < Math.min(y1 - 3, y0 + D.fadePx); y += D.postEvery) {
        g.fillStyle(mix(D.post, D.dark, Math.min(1, (y - y0) / D.fadePx) ** 0.8 * D.far), 1);
        g.fillRect(rx + 59, y, 4, 3); g.fillRect(rx + 451, y, 4, 3);
    }
}

/**
 * Thin ripples in the open sea next to the picture, as dense as the picture's own sea at its edge and thinning out
 * over blendPx, so no rectangle shows where the picture's sea meets the painted one.
 */
export function drawSeaBlend(g, rx, rw, top, bottom, blendPx = 96, free = () => true) {
    const S = SCENERY.sea;
    for (let y = top + 2, r = 0; y < bottom; y += 3, r++) {
        for (const dir of [-1, 1]) {
            for (let d = 0; d < blendPx; d += 10) {
                const p = 0.75 * (1 - d / blendPx) ** 1.6;
                if (hash(r * 7 + d, dir + 5) > p) continue;
                const w = 4 + 2 * Math.floor(hash(d + 3, r) * 6);
                const x = dir < 0 ? rx - d - w - Math.floor(hash(r, d) * 6) : rx + rw + d + Math.floor(hash(r, d) * 6);
                if (!free(x, y) || !free(x + w, y)) continue;
                g.fillStyle(S.specks[Math.floor(hash(d, r + 9) * S.specks.length)], 1);
                g.fillRect(x, y, w, 1);
            }
        }
    }
}

/**
 * Night sky above the waterline and dark sea below it, round the room picture (rx, ry, rw, rh) and over its pale top
 * band, and the deck below the picture's last row. Nothing is painted over a real room below the picture (rooms:
 * other rooms' { x, y, w, h }), so the next room shows there. Drawn once per framing and view size; Graphics `g`.
 * The wake beyond the picture's edges and below it runs with the water, so it is on the stepped sea's layer
 * (drawSeaMarks' lace, SEA12), not here.
 */
export function drawWorld(g, { cx, lineY, rx, ry, rw, rh, viewW, viewH, rooms = [], hull = false }) {
    const { L, R, T, B } = worldEdges({ lineY, rx, ry, rw, rh, viewW, viewH });
    const bot = ry + rh;
    const below = rooms.filter((o) => o.y >= bot - 2 && o.x < R && o.x + o.w > L && o.w > 0 && o.h > 0);
    const free = (x, y) => !below.some((o) => x >= o.x && x < o.x + o.w && y >= o.y && y < o.y + o.h);
    /** How far down the painting goes over x0..x1: B, or the top of a real room below. */
    const stopAt = (x0, x1) => below.reduce((m, o) => (o.x < x1 && o.x + o.w > x0 ? Math.min(m, o.y) : m), B);
    // Column spans below the picture, split where a room below starts or ends.
    const cuts = [...new Set([L, R, rx, rx + rw, rx + DECK.x0, rx + DECK.x1, ...below.flatMap((o) => [o.x, o.x + o.w])])]
        .filter((x) => x >= L && x <= R).sort((a, b) => a - b);
    const spans = cuts.slice(1).map((x1, i) => [cuts[i], x1, stopAt(cuts[i], x1)]).filter(([a, b]) => b > a);
    drawSky(g, L, R, T, lineY);
    // Sea outside the picture in flat bands (SEA_TONES): left, right (to its bottom), then everything below it, column
    // span by column span. Its marks and foam are on their own layer (drawSeaMarks), stepping with the water.
    const tones = seaTones(hull), fill = (x, y, w, h) => drawSeaBands(g, x, y, w, h, ry, tones);
    fill(L, lineY, rx - L, bot - lineY);
    fill(rx + rw, lineY, R - rx - rw, bot - lineY);
    for (const [a, b, y1] of spans) if (y1 > bot) fill(a, bot, b - a, y1 - bot);
    if (hull) {
        // The ship's cut-out sheet (room key + '_hull') lies over this layer: the sea runs under the whole picture.
        fill(rx, lineY, rw, bot - lineY);
    } else {
        fill(rx, lineY, 2, bot - lineY);            // the picture's darker edge columns
        // The room picture's own first sea row is paler (a seam that showed as a faint line across the calm sea): sea
        // over it, either side of the bow tip (picture x 240-272).
        fill(rx, lineY, 240, 2); fill(rx + 272, lineY, rw - 272, 2);
        fill(rx + rw - 2, lineY, 2, bot - lineY);
    }
    // The deck carries on below the picture, to the next real room or into the dark.
    const deckStop = stopAt(rx + DECK.x0, rx + DECK.x1);
    if (deckStop > bot) drawDeckEdge(g, rx, bot, deckStop);
    return { L, R, T, B };
}

/**
 * The ship's speed through the run (cthulhu-view.js seaSpeed): vmax px/s at the ram (the end of the run-up, eased in
 * with smooth()); hitMs / missMs: the ease to a stop after a hit / a miss. The wake picture's fade and the sea's
 * marks and foam (SEA_RUN) follow it.
 */
export const FLOW = Object.freeze({ vmax: 280, hitMs: 200, missMs: 500 });

// ---- the sea in the lodge water's style (SEA7; tmp/handover/be0-sea-style/STYLE.md) ----------------------------------

/**
 * The sea's tones, one ladder each: bands (flat base, lightest towards the horizon first), marks (the lodge sheet's tone
 * codes 1-5: shadow, body, body light, top, glint) and foam (dim, body, lit, highlight). 'slate' is the lodge's own;
 * 'green' is the same ladder moved in OKLab so its base is the run deck picture's side water (#2b3d3f), every step kept
 * (foam keeps the lodge's lightness, only its hue moves). SEA_PICK chooses: the one line to change.
 */
export const SEA_LADDERS = Object.freeze({
    green: Object.freeze({ bands: Object.freeze([0x2d4143, 0x2b3d3f, 0x28383a, 0x253435, 0x222f30]),
        marks: Object.freeze([0x222f30, 0x30484d, 0x3d6269, 0x4a6f76, 0x5c8991]),
        foam: Object.freeze([0x305858, 0x6a9594, 0x88b3b1, 0xb2d5cf]) }),
    slate: Object.freeze({ bands: Object.freeze([0x13202a, 0x111c26, 0x0e1821, 0x0c141d, 0x091018]),
        marks: Object.freeze([0x091018, 0x152633, 0x213e4d, 0x2d4a5a, 0x3e6274]),
        foam: Object.freeze([0x35565f, 0x6f939c, 0x8cb0ba, 0xb6d2d8]) }),
    // 'picture': the green ladder moved down (13, 15, 18) so its base is main's room picture's own sea (#1e2e2d), for a
    // deck with no hull sheet: the picture's sea shows, and the drawn sea round it meets it with no tone step. The
    // horizon band is the base too (the picture's sea is flat up to the line). Foam as green.
    picture: Object.freeze({ bands: Object.freeze([0x1e2e2d, 0x1e2e2d, 0x1b2928, 0x182523, 0x15201e]),
        marks: Object.freeze([0x15201e, 0x23393b, 0x305357, 0x3d6064, 0x4f7a7f]),
        foam: Object.freeze([0x305858, 0x6a9594, 0x88b3b1, 0xb2d5cf]) })
});
export const SEA_PICK = 'green';
export const SEA_TONES = SEA_LADDERS[SEA_PICK];
/** The tones for a deck with (hull) or without the ship's cut-out sheet over the sea. */
export function seaTones(hull) { return hull ? SEA_TONES : SEA_LADDERS.picture; }

/**
 * How the sea moves. Steps: the water holds still, then moves; rest steps a second at rest, rising with the ship's
 * speed to run at full speed (eased with it), drift px a second aft at rest (1 px a step). Marks: one per cellW x cellH
 * cell (rows staggered by half a cell), each living one of the lodge's chains once every life steps. While running,
 * every second row's marks (28 px apart) always show and the odd rows go once a step passes thin1 px, each cell at
 * its own point in [px, px + span), so a full-speed step (18 px) is about two thirds of the gap. Crests (crest): past
 * from px a step, wide flat wave tops across the water come in over fade px of step (drawSeaCrests).
 * Foam (SEA15): flat pieces 1-2 rows deep, piece px long, one per rowH rows down (moved by up to rowJ), in lanes lane px
 * apart outward: on the painted wake's outer edge from picture row vFrom down, and beside the hull from row foam.from
 * down; zone: the strip beside the hull they stay inside. Lace (SEA12): the painted wake's foam
 * carried on past the picture's edges (SCENERY.sea.wakeLeft/Right rows) and below its last row, in pieces that live in
 * the water's rows, so they run aft with it, spreading out and fading over lace.zone px. Margins keep the marks off the
 * waterline and the hull.
 */
export const SEA_RUN = Object.freeze({ rest: 8, run: 16, drift: 8, cellW: 24, cellH: 14, life: 16,
    thin1: Object.freeze([3.5, 1.5]),
    crest: Object.freeze({ from: 4, fade: 6, rowH: 16, rowJ: 5, slots: 4, slotW: 44, w: Object.freeze([18, 40]), show: 1,
        thin: 1, foamW: 22, foam: 0.75 }),
    foam: Object.freeze({ lanes: 3, lane: 4, rowH: 12, rowJ: 6, piece: Object.freeze([4, 9]), vFrom: 36, from: 150, zone: 14 }),
    lace: Object.freeze({ zone: 64, below: 120 }),
    hullMargin: 4, lineMargin: 2, strip: 8 });

/** The band (index into tones.bands) for room-local row yl: lighter towards the horizon, darker below the picture. */
export function seaBandAt(yl) { return yl < 100 ? 0 : yl < 352 ? 1 : yl < 400 ? 2 : yl < 464 ? 3 : 4; }
const BAND_JOINS = Object.freeze([100, 352, 400, 464]);

/** Sea base over x, y, w, h in flat bands by room-local row (ry: the picture's top), a dashed row at each join. */
export function drawSeaBands(g, x, y, w, h, ry, tones = SEA_TONES) {
    if (w <= 0 || h <= 0) return;
    let a = y;
    while (a < y + h) {
        const i = seaBandAt(a - ry), next = i < BAND_JOINS.length ? ry + BAND_JOINS[i] : Infinity, b = Math.min(y + h, next);
        g.fillStyle(tones.bands[i], 1); g.fillRect(x, a, w, b - a);
        if (i > 0 && a === ry + BAND_JOINS[i - 1]) {   // one row of the band above, in 2 px dashes
            g.fillStyle(tones.bands[i - 1], 1);
            for (let xx = x + (((x >> 1) & 1) ? 2 : 0) - (x & 1); xx < x + w; xx += 4) { const l = Math.max(x, xx); if (xx + 2 > l) g.fillRect(l, a, Math.min(xx + 2, x + w) - l, 1); }
        }
        a = b;
    }
}

/** The port rail's x (picture px) at picture row y; P: another [y, x] outline (SCENERY.wake). */
function railAt(y, P = SCENERY.rail) {
    if (y <= P[0][0]) return P[0][1];
    for (let i = 1; i < P.length; i++) if (y <= P[i][0]) { const [y0, x0] = P[i - 1], [y1, x1] = P[i]; return x0 + (x1 - x0) * (y - y0) / (y1 - y0); }
    return P[P.length - 1][1];
}

/**
 * Where the sea's marks and foam may show, as whole-pixel rects [x, y, w, h], top to bottom: the open sea below the
 * waterline, including the picture's own sea beside the bow and the deck (clear of the hull by `margin`: 0 under the
 * ship's cut-out sheet, which hides the overlap), and below the picture outside the deck, down to the world's edge or
 * a real room below.
 */
export function seaRects({ lineY, rx, ry, rw, rh, viewW = 0, viewH = 0, rooms = [], margin = SEA_RUN.hullMargin, wake = false }) {
    const F = SEA_RUN, m = margin, out = [];
    const { L, R, B } = worldEdges({ lineY, rx, ry, rw, rh, viewW, viewH });
    const bot = ry + rh, railEnd = SCENERY.rail[SCENERY.rail.length - 1][0];
    const below = rooms.filter((o) => o.y >= bot - 2 && o.x < R && o.x + o.w > L && o.w > 0 && o.h > 0);
    const push = (x0, y, x1, h) => { x0 = Math.max(L, Math.floor(x0)); x1 = Math.min(R, Math.ceil(x1)); if (x1 > x0 && h > 0) out.push([x0, y, x1 - x0, h]); };
    // Beside the bow and the rail: strips each clear of the hull at its widest (the strip's bottom row).
    // wake (no hull sheet): clear of the picture's own painted spray and wake too (SCENERY.wake), down to its last row.
    const top = lineY + F.lineMargin, turn = Math.min(bot, wake ? bot : ry + railEnd);
    for (let y = top; y < turn; y += F.strip) {
        const h = Math.min(F.strip, turn - y), yl = y + h - ry;
        const x = Math.floor(wake ? Math.min(railAt(yl), railAt(yl, SCENERY.wake)) : railAt(yl)) - m;
        push(L, y, rx + x, h); push(rx + rw - x, y, R, h);
    }
    const y0 = Math.max(top, turn);   // beside the deck, down to the picture's last row
    if (bot > y0) { push(L, y0, rx + DECK.x0 - m, bot - y0); push(rx + DECK.x1 + m, y0, R, bot - y0); }
    // Below the picture: column spans outside the deck, each down to B or the top of a real room below.
    const stopAt = (a, b) => below.reduce((v, o) => (o.x < b && o.x + o.w > a ? Math.min(v, o.y) : v), B);
    const cuts = [...new Set([L, R, rx + DECK.x0 - m, rx + DECK.x1 + m, ...below.flatMap((o) => [o.x, o.x + o.w])])]
        .filter((x) => x >= L && x <= R).sort((a, b) => a - b);
    for (let i = 1; i < cuts.length; i++) {
        const a = cuts[i - 1], b = cuts[i];
        if (a < rx + DECK.x1 + m && b > rx + DECK.x0 - m) continue;   // the deck carries on below the picture
        const y1 = stopAt(a, b);
        if (y1 > bot) push(a, bot, b, y1 - bot);
    }
    return out.sort((a, b) => a[1] - b[1]);
}

/**
 * With no hull sheet: the strips beside the straight hull where the foam may show over the picture's own painted wake
 * (seaRects keeps the marks off it), picture row foam.from down to the picture's last row, foam.zone px out from margin.
 */
export function seaFoamRects({ rx, ry, rh, margin = SEA_RUN.hullMargin }) {
    const F = SEA_RUN.foam, y = ry + F.from, h = rh - F.from;
    return h > 0 ? [[rx + DECK.x0 - margin - F.zone, y, F.zone, h], [rx + DECK.x1 + margin, y, F.zone, h]] : [];
}

/**
 * The strips just outside the picture's side edges, from the painted wake's first row there down to its last row, where
 * the lace (drawSeaMarks) carries the painted wake on: lace.zone px wide, for the sea layer's mask only (seaRects keeps a
 * hullMargin gap from the picture's edge there; the lace starts at the edge).
 */
export function seaWakeRects({ rx, ry, rw, rh }) {
    const Z = SEA_RUN.lace.zone, S = SCENERY.sea, top = Math.min(S.wakeLeft[0][0], S.wakeRight[0][0]) - 2, h = rh - top;
    return h > 0 ? [[rx - Z, ry + top, Z, h], [rx + rw, ry + top, Z, h]] : [];
}

/** Steps a second at ship's speed v (px/s), and the px the water moves aft in one such step. */
export function seaStepRate(v) { const R = SEA_RUN; return R.rest + (R.run - R.rest) * clamp01(v / FLOW.vmax); }
export function seaStepPx(v) { return (SEA_RUN.drift + Math.max(0, v)) / seaStepRate(v); }

/**
 * One step of the water at ship's speed v: st { n, off, acc, d, k } (step count, whole px moved aft, the fraction
 * carried, this step's px, speed share) is updated in place. Returns the ms until the next step.
 */
export function seaAdvance(st, v) {
    const d = seaStepPx(v);
    st.acc += d;
    const px = Math.floor(st.acc + 1e-9);
    st.acc -= px; st.off += px; st.n += 1; st.d = d; st.k = clamp01(v / FLOW.vmax);
    return 1000 / seaStepRate(v);
}

/**
 * The lodge's stamps as flat rects [dx, dy, w, h, tone index 0-4], made once: tones painted most common first, each
 * rect grown right then down over pixels of its own tone or of a tone painted after it, so later rects paint the rest.
 * The stamp comes out pixel for pixel as the sheet's, in about 15% fewer fillRects than one run per row and tone.
 */
export const MARK_RECTS = MARK_STAMPS.map(([w, h, s]) => {
    const px = (x, y) => +s[y * w + x], cnt = [0, 0, 0, 0, 0, 0];
    for (let q = 0; q < w * h; q++) cnt[+s[q]]++;
    const order = [1, 2, 3, 4, 5].filter((t) => cnt[t]).sort((a, b) => cnt[b] - cnt[a] || a - b);
    const rank = []; order.forEach((t, q) => { rank[t] = q; });
    const done = new Uint8Array(w * h), out = [];
    for (const t of order) {
        const can = (x, y) => { const c = px(x, y); return c !== 0 && rank[c] >= rank[t]; };
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                if (px(x, y) !== t || done[y * w + x]) continue;
                let e = x;
                while (e + 1 < w && can(e + 1, y)) e++;
                let b = y;
                grow: while (b + 1 < h) { for (let xx = x; xx <= e; xx++) if (!can(xx, b + 1)) break grow; b++; }
                for (let yy = y; yy <= b; yy++) for (let xx = x; xx <= e; xx++) if (px(xx, yy) === t) done[yy * w + xx] = 1;
                out.push(x, y, e - x + 1, b - y + 1, t - 1);
            }
        }
    }
    return Int16Array.from(out);
});

/**
 * Each chain's row offsets, eased so that no step lifts a mark more than 1 px: the lodge's chains are drawn for a field
 * moving 2 px a step, and a few lift a mark 2 px in one step (it holds still there). Moving 1 px a step at rest, those
 * would run a mark 1 px forwards; eased, it holds still instead (1 px off the sheet for the rest of that rise).
 */
const MARK_FY = MARK_CHAINS.map((ch) => { let p = ch.s[0][1] + 1; return Int8Array.from(ch.s.map((f) => (p = Math.max(f[1], p - 1)))); });

/** The mark one cell shows at step n, or null: { x, y, stamp } relative to the water (y before the move aft). */
export function seaMarkAt(ix, iy, n, R = SEA_RUN) {
    const st = n + ((hash(ix, iy * 5 + 1) * R.life) | 0), cyc = Math.floor(st / R.life), age = st - cyc * R.life;
    const cs = cyc * 1013 + ix * 7;
    const c = (hash(cs, iy * 5 + 2) * MARK_CHAINS.length) | 0, ch = MARK_CHAINS[c];
    if (age >= ch.s.length) return null;
    const f = ch.s[age];
    return { x: ix * R.cellW + (iy & 1) * (R.cellW >> 1) + ((hash(cs, iy * 5 + 4) * (R.cellW - 4)) | 0) - (ch.w >> 1) + f[0],
        y: iy * R.cellH + ((hash(cs, iy * 5 + 6) * 4) | 0) + MARK_FY[c][age], stamp: f[2] };
}

/** Whether a cell's mark shows while a step is d px: every fourth row always (56 px apart), the other even rows going
 * as the crests come in (SEA15: none at full speed), the odd rows thinned past thin1 px. */
export function seaRowShows(ix, iy, d, R = SEA_RUN) {
    if ((iy & 3) === 0) return true;
    if ((iy & 1) === 0) return hash(ix, iy * 5 + 17) >= R.crest.thin * seaCrestShare(d, R);
    const [px, span] = R.thin1;
    return d < px + hash(ix, iy * 5 + 3) * span;
}

/** How far in the running crests are at a step of d px (0 at rest, 1 from crest.from + crest.fade px). */
export function seaCrestShare(d, R = SEA_RUN) { return clamp01((d - R.crest.from) / R.crest.fade); }

/** The slot (0 to crest.slots - 1) row r of the crests uses, and whether it shows: never the slot of either row above. */
function crestSlot(r, C) { return (hash(r, 902) * C.slots) | 0; }
function crestRowOn(r, C) { const s = crestSlot(r, C); return s !== crestSlot(r - 1, C) && s !== crestSlot(r - 2, C); }

/**
 * The running sea's crests (SEA15): broad flat wedges in the lodge's wave shape (a 1-row top, a body narrowing under it,
 * a dark sliver under some), on rows of the water rowH px apart (+ 0..rowJ px), sweeping aft with it. Each row puts its
 * crests in one of `slots` slots slotW px wide (repeating every slots x slotW px), never the slot of either row above,
 * so crests that share a column are at least three rows apart (over two full-speed steps): nothing stacks into a bar,
 * and an 18 px step never reads as standing still or going forwards. Each crest shows with chance show x the ramp
 * (seaCrestShare), the widest ones capped with the foam's body tone and a lit middle. Returns the fillRects drawn.
 */
export function drawSeaCrests(g, d, off, x0, y0, x1, y1, rects, whole, tones, R) {
    const C = R.crest, ramp = seaCrestShare(d, R);
    if (ramp <= 0) return 0;
    const pal = tones.marks, fm = tones.foam, P = C.slots * C.slotW;
    let count = 0;
    const r0 = Math.floor((y0 - off - C.rowJ - 4) / C.rowH), r1 = Math.ceil((y1 - off) / C.rowH);
    const c0 = Math.floor((x0 - P) / P), c1 = Math.ceil(x1 / P);
    for (let r = r0; r <= r1; r++) {
        if (!crestRowOn(r, C)) continue;
        const y = r * C.rowH + ((hash(r, 901) * (C.rowJ + 1)) | 0) + off, sx = crestSlot(r, C) * C.slotW;
        if (y + 4 <= y0 || y >= y1) continue;
        for (let c = c0; c <= c1; c++) {
            if (hash(c * 31 + r, 903) >= ramp * C.show) continue;
            const hw = hash(c, r * 7 + 904), w = C.w[0] + ((hw * (C.w[1] - C.w[0] + 1)) | 0);
            const x = c * P + sx + 1 + ((hash(c, r * 7 + 905) * (C.slotW - 2 - w + 1)) | 0);
            if (x + w <= x0 || x >= x1 || (rects && !inRects(rects, x, y, w, 4, whole))) continue;
            // The wedge: top row full width, then 1-3 px in from the left and 2-5 from the right, then narrower again.
            const h1 = hash(c, r * 7 + 906), a1 = 1 + ((h1 * 3) | 0), b1 = 2 + ((h1 * 13 | 0) & 3), a2 = a1 + 2 + ((h1 * 29 | 0) & 3), b2 = b1 + 3 + ((h1 * 53 | 0) & 3);
            g.fillStyle(pal[3], 1); g.fillRect(x, y, w, 1); count++;
            if (w >= 24) { g.fillStyle(pal[4], 1); g.fillRect(x + a1 + 2, y, w - a1 - b1 - 6, 1); count++; }   // the lit middle
            g.fillStyle(pal[2], 1); g.fillRect(x + a1, y + 1, w - a1 - b1, 1); count++;
            if (w - a2 - b2 >= 3) {
                g.fillStyle(pal[1], 1); g.fillRect(x + a2, y + 2, w - a2 - b2, 1); count++;
                if (h1 > 0.5 && w - a2 - b2 >= 7) { g.fillStyle(pal[0], 1); g.fillRect(x + a2 + 2, y + 3, w - a2 - b2 - 4, 1); count++; }
            }
            // Foam on the broad crests as the ship nears full speed: a body-tone piece with a lit middle on the top row.
            if (w >= C.foamW && hash(c, r * 7 + 907) < C.foam * ramp) {
                const fw = Math.max(4, w >> 1), fx = x + ((hash(c, r * 7 + 908) * (w - fw + 1)) | 0);
                g.fillStyle(fm[1], 1); g.fillRect(fx, y, fw, 1); count++;
                if (fw >= 10) { g.fillStyle(fm[2], 1); g.fillRect(fx + 3, y, fw - 6, 1); count++; }
            }
        }
    }
    return count;
}

/** Whether box x, y, w, h meets (or with whole, lies inside) one of rects (seaRects: sorted by y). */
function inRects(rects, x, y, w, h, whole) {
    for (let q = 0; q < rects.length; q++) {
        const r = rects[q];
        if (r[1] >= y + h) return false;
        if (whole ? x >= r[0] && y >= r[1] && x + w <= r[0] + r[2] && y + h <= r[1] + r[3]
            : x < r[0] + r[2] && x + w > r[0] && y < r[1] + r[3] && y + h > r[1]) return true;
    }
    return false;
}

/**
 * One lane of lace (SEA12): 2-row pieces on the water's even rows, from row yS for len rows, at x edge + dir * (u0 +
 * row * slope) (dir -1: leftward), so a piece slides outward as the water carries it aft. The water's rows go in groups
 * of 8 that show with chance p * (1 - f)^1.2 (f: how far down the lane), 2-6 px wide (wider near its start), in the
 * painted wake's own tones (SCENERY.sea), dimmer further out. Returns the fillRects drawn.
 */
function laceLane(g, edge, dir, yS, len, u0, slope, off, p, y0, y1, seed) {
    const S = SCENERY.sea, a = Math.max(yS, y0 - 2), b = Math.min(yS + len, y1);
    let count = 0;
    for (let y = a + ((a - off) & 1); y < b; y += 2) {
        const grp = (y - off) >> 3, f = (y - yS) / len;
        if (hash(grp, seed) > p * (1 - f) ** 1.2) continue;
        const w = 2 + 2 * ((hash(grp, seed + 1) * (f < 0.3 ? 3 : 2)) | 0);
        // Each group a short stroke of its own (a px further out a piece), set off a px either way.
        const u = Math.round(u0 + (y - yS) * slope) + (((y - off) & 7) >> 1) + ((hash(grp, seed + 3) * 3) | 0) - 2;
        g.fillStyle(f < 0.35 && hash(grp, seed + 2) > 0.5 ? S.foamDim : f < 0.7 ? S.crestLight : S.crest, 1);
        g.fillRect(dir < 0 ? edge - Math.max(0, u) - w : edge + Math.max(0, u), y, w, 2); count++;
    }
    return count;
}

/**
 * The sea's marks and foam at one step on Graphics `g`, over x0..x1, y0..y1 (the camera's view and a margin): the
 * water has moved off px aft (down the screen); d: this step's px; k: the ship's speed share (foam only while > 0).
 * rects (seaRects): marks whose box misses them all are skipped (the layer is also masked to them);
 * whole: a mark must lie wholly inside one (for a layer with no mask). margin: the foam's gap from the hull (seaRects'
 * margin). rw, rh: the picture's size; lace: how strong the lace past its edges is at rest (1 with no hull sheet: the
 * picture's painted wake reaches its edges; 0: lace only while the ship moves). Returns the fillRects drawn. Nothing
 * is allocated here.
 */
export function drawSeaMarks(g, { n, off, d = 0, k = 0, x0, y0, x1, y1, rx, ry, rw = 512, rh = 320, rects = null, whole = false,
    margin = SEA_RUN.hullMargin, lace = 0, tones = SEA_TONES, R = SEA_RUN }) {
    const CW = R.cellW, CH = R.cellH, pal = tones.marks;
    let count = 0;
    const iy0 = Math.floor((y0 - off - 12) / CH), iy1 = Math.ceil((y1 - off) / CH);
    const ix0 = Math.floor((x0 - 32) / CW), ix1 = Math.ceil((x1 + 16) / CW);
    for (let iy = iy0; iy <= iy1; iy++) {
        for (let ix = ix0; ix <= ix1; ix++) {
            if (!seaRowShows(ix, iy, d, R)) continue;
            const st = n + ((hash(ix, iy * 5 + 1) * R.life) | 0), cyc = Math.floor(st / R.life), age = st - cyc * R.life;
            const cs = cyc * 1013 + ix * 7;
            const c = (hash(cs, iy * 5 + 2) * MARK_CHAINS.length) | 0, ch = MARK_CHAINS[c];
            if (age >= ch.s.length) continue;
            const f = ch.s[age], r = MARK_RECTS[f[2]];
            const x = ix * CW + (iy & 1) * (CW >> 1) + ((hash(cs, iy * 5 + 4) * (CW - 4)) | 0) - (ch.w >> 1) + f[0];
            const y = iy * CH + ((hash(cs, iy * 5 + 6) * 4) | 0) + MARK_FY[c][age] + off;
            const sw = MARK_STAMPS[f[2]][0], sh = MARK_STAMPS[f[2]][1];
            if (x + sw <= x0 || x >= x1 || y + sh <= y0 || y >= y1) continue;   // off the area asked for
            if (rects && !inRects(rects, x, y, sw, sh, whole)) continue;
            for (let j = 0; j < r.length; j += 5) { g.fillStyle(pal[r[j + 4]], 1); g.fillRect(x + r[j], y + r[j + 1], r[j + 2], r[j + 3]); count++; }
        }
    }
    count += drawSeaCrests(g, d, off, x0, y0, x1, y1, rects, whole, tones, R);
    // Lace: the painted wake carried on past the picture's edges and below its last row, running aft with the water.
    const ls = Math.min(1, Math.max(lace * (0.8 + 0.2 * k), k));
    if (ls > 0) {
        const S = SCENERY.sea, Lc = R.lace;
        for (let side = -1; side <= 1; side += 2) {
            const bands = side < 0 ? S.wakeLeft : S.wakeRight, edge = side < 0 ? rx : rx + rw;
            for (let q = 0; q < bands.length; q++) {
                const [a, b] = bands[q], sd = 60 + q * 8 + side * 4;
                count += laceLane(g, edge, side, ry + a, 48 + b - a, 0, 1, off, ls * 0.9, y0, y1, sd);
                count += laceLane(g, edge, side, ry + ((a + b) >> 1), 40, 2, 0.75, off, ls * 0.7, y0, y1, sd + 100);
            }
            const hull = side < 0 ? rx + DECK.x0 : rx + DECK.x1;
            for (let j = 0; j < 4; j++) count += laceLane(g, hull, side, ry + rh, Lc.below, 4 + 12 * j, 0.45 + 0.2 * j, off, ls * (1 - 0.1 * j), y0, y1, 300 + j * 8 + side * 4);
        }
    }
    if (!(k > 0)) return count;
    // Foam along the wake's V and the straight hull (SEA15): flat pieces 1-2 rows deep, in the water's rows, so they run
    // aft with it; along the V each sits on the painted wake's outer edge, so it slides outward as it goes aft.
    const F = R.foam, fm = tones.foam, vEnd = SCENERY.wake[SCENERY.wake.length - 1][0], top = ry + F.vFrom;
    const q0 = Math.floor((Math.max(y0, top) - off - F.rowJ - 2) / F.rowH), q1 = Math.ceil((y1 - off) / F.rowH);
    for (let side = -1; side <= 1; side += 2) {
        for (let q = q0; q <= q1; q++) {
            const sd = side + 60, j = (hash(q, sd) * F.lanes) | 0;
            if (j === ((hash(q - 1, sd) * F.lanes) | 0) || j === ((hash(q - 2, sd) * F.lanes) | 0)) continue;   // never a lane's last two
            if (hash(q, sd + 1) >= k * (1.15 - j / F.lanes)) continue;
            const y = q * F.rowH + ((hash(q, sd + 2) * (F.rowJ + 1)) | 0) + off, yl = y - ry;
            if (y < top || y + 2 <= y0 || y >= y1 || yl >= rh) continue;
            const hq = hash(q, sd + 3), u = j * F.lane + ((hash(q, sd + 4) * 2) | 0);   // u: px out from the V or the hull
            // Above the V's end: on its outer edge; from foam.from down: beside the hull, inside its zone (whichever is
            // nearer the ship).
            const ex = yl < vEnd ? Math.round(railAt(yl, SCENERY.wake)) : -1, hull = yl >= F.from && DECK.x0 >= ex;
            if (ex < 0 && !hull) continue;
            const w = Math.min(hull ? F.zone - 1 - u : 99, F.piece[0] + ((hq * (F.piece[1] - F.piece[0] + 1)) | 0)), dp = j === 0 && hq > 0.4 ? 2 : 1;
            const x = side < 0 ? (hull ? rx + DECK.x0 : rx + ex) - margin - 1 - u - w : (hull ? rx + DECK.x1 : rx + rw - ex) + margin + 1 + u;
            g.fillStyle(fm[j === 0 ? 2 : j === 1 ? 1 : 0], 1); g.fillRect(x, y, w, 1); count++;
            if (dp === 2) { g.fillStyle(fm[1], 1); g.fillRect(x + 1, y + 1, w - 2, 1); count++; }
        }
    }
    return count;
}

/**
 * One gate pillar: big rough blocks in uneven courses, each with a lit top, a shadowed foot and chipped corners, stepping
 * darker away from him; a broken outline; the inner edge (facing him) lit, with weed hanging from some joints, and a
 * wet dark foot in the water. side -1 = left (inner edge on its right), +1 = right. innerX: the x it covers to;
 * baseY: the waterline; s: whole-number scale (the rise). 2 px cells, no gradients.
 */
export function drawPillar(g, { innerX, baseY, side, s = 1, width = SCENERY.pillar.width, height = SCENERY.pillar.height, seed = 0,
    look = height, crownPx = SCENERY.ending.crownPx, fadeW = width }) {
    // fadeW: the width the shading and the ruined crown are measured on; past it the stone stays in shadow (a pillar
    // drawn wider than the gate's, out to the view's edge, looks the same near the gate).
    const C = SCENERY.stone, u = 2 * s;
    const faces = [C.faceDark, C.face, C.faceAlt];
    let y = baseY;
    for (let row = 0; y > baseY - height * s; row++) {
        const h = (16 + 2 * Math.floor(hash(row, seed + 5) * 10)) * s;
        const y0 = y - h;
        // look: the height whose courses these are. A pillar cut short of it (the sinking gate: only the rows on screen
        // and a little more) keeps the same courses and gets a ruined crown in its top crownPx.
        const fromTop = y0 - (baseY - height * s);
        const top = height < look && fromTop < crownPx * s ? 0.3 * Math.max(0, fromTop) / (crownPx * s) : 1 - (baseY - y0) / (look * s);
        const jagIn = u * Math.floor(hash(row, seed + 1) * 3);
        const jagOut = u * Math.floor(hash(row, seed + 2) * (3 + 8 * (top < 0.3 ? 1 : 0)));
        const cutTop = top < 0.15 ? even(Math.min(width, fadeW) * s * hash(row, seed + 3) * 0.6) : 0;   // ruined crown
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
                const out = Math.min(1, bx / Math.min(wTot, fadeW * s)); // 0 at the inner edge, 1 outside
                const xL = side < 0 ? xIn - bx - bw : xIn + bx;
                const bwIn = bw - u;                                     // leave a joint
                const xs = side < 0 ? xL + u : xL;
                // Past fadeW: plain dark blocks (one rect each), cheap enough to redraw a frame while the gate closes.
                if (bx >= fadeW * s) { g.fillStyle(C.shade, 1); g.fillRect(xs, y0 + u, bwIn, h - u); bx += bw; n++; continue; }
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
export function maskWingTops(g, { left, top, lineY, spans = [[39, 178], [504, 642]], depth = 14, s = 1, torn = false, cover = [] }) {
    // torn: a smooth torn edge (noise every 16 px, eased between, +-2 px) instead of the deck's short comb; used where
    // the picture is large (the rise). cover: [x0, x1, rows] runs masked at least that deep (the claws that hang from
    // the cut edge, which would float once the edge above them is gone).
    const tornAt = (x) => {
        const i = Math.floor(x / 16), f = (x % 16) / 16, e = f * f * (3 - 2 * f);
        const n = hash(i, 57) * (1 - e) + hash(i + 1, 57) * e;
        let d = 2 + 2 * Math.floor((depth * (0.3 + 0.7 * n)) / 2 + (hash(x >> 1, 59) > 0.7 ? 1 : 0));
        for (const [c0, c1, rows] of cover) if (x >= c0 && x < c1) d = Math.max(d, rows);
        return d;
    };
    for (const [a, b] of spans) {
        for (let x = a - (a % 2); x < b; x += 2) {
            const d = torn ? tornAt(x) : 2 + 2 * Math.floor(hash(x >> 1, 57) * hash(x >> 3, 58) * depth / 2 + (hash(x >> 2, 59) > 0.8 ? 3 : 0));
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
 * Broken foam along the waterline from x0 to x1 (SEA13, style rule 6): solid uneven streaks 1-2 rows deep sitting on the
 * line (bottom row lineY - 1), 3-16 px long with uneven gaps, the dim tone at each end of a long one; thick where he meets the water
 * (round focusX), stacked into a short crest there, and thinning to dark scraps far apart towards x0 and x1. Shifts slowly with time
 * t (ms). up (0..1): how far he stands out of the water; at 0 nothing breaks it, so the whole line is dark scraps. The
 * sea's foam tones (SEA_TONES.foam), the highlight on a few px only. Never more than 4 px above the line.
 */
export function drawFoam(g, x0, x1, lineY, t, { reduced = false, alpha = 0.9, s = 1, focusX = (x0 + x1) / 2, focusHalf = (x1 - x0) * 0.32, up = 1 } = {}) {
    const [dim, body, lit, hi] = SEA_TONES.foam;
    const phase = reduced ? 0 : Math.floor(t / 320);
    for (let x = Math.round(x0), i = 0; x < x1; i++) {
        const near = up * Math.max(0, 1 - Math.abs(x - focusX) / Math.max(1, focusHalf * 1.6));
        const k = hash(i, phase + (i % 3)), k2 = hash(i, 57 + phase + (i % 2));
        const far = near < 0.25;                                                 // open horizon: darker, sparser, no even row of dashes
        const gap = Math.round((2 + hash(i, 91) * (far ? 22 : 8 - 5 * near)) * s); // uneven gaps, tighter by him
        if (k < 0.5 - 0.45 * near) { x += gap + 3 * s; continue; }               // a piece missing: scraps at the ends
        const len = Math.min(x1 - x, Math.round((3 + k2 * (6 + 7 * near)) * s)); // 3-16 px
        if (len < s) break;
        const deep = (k > 0.62 ? 2 : 1) * s, y = lineY - deep;
        const ends = len >= 5 * s ? s : 0;                                        // the ends dim; a scrap is solid
        if (ends) { g.fillStyle(dim, alpha); g.fillRect(x, y, len, deep); }
        g.fillStyle(far ? (k > 0.8 ? body : dim) : k > 0.4 ? lit : body, alpha); g.fillRect(x + ends, y, len - 2 * ends, deep);
        // A crest by him: a shorter streak on top, 1 row, never above lineY - 4 (a glint of the highlight now and then).
        if (near > 0.25 && k > 0.72 && len > 6 * s) {
            const w2 = Math.round(len * (0.4 + 0.3 * k2)), x2 = x + Math.round((len - w2) * k2);
            g.fillStyle(k > 0.95 && w2 <= 5 * s ? hi : lit, alpha); g.fillRect(x2, y - s, w2, s);
        }
        // The lap just under the line by him: a dim streak a row deep.
        if (near > 0.3 && k > 0.5) { g.fillStyle(dim, alpha * 0.7); g.fillRect(x - s, lineY, len + 2 * s, s); }
        x += len + gap;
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

/** Bayer 4x4 order of 2 px cells: a cell at (x, y) is on at fill level p (0..1) when p beats its rank. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export function dither(x, y, p) { return p > (BAYER[((y >> 1) & 3) * 4 + ((x >> 1) & 3)] + 0.5) / 16; }

/** The time inside beat n under reduced motion: the beat's stills, equal shares of it, cut between (no in-betweens). */
export function stillK(n, k, E = SCENERY.ending) {
    const s = E.stills[n - 1];
    return s ? s[Math.max(0, Math.min(s.length - 1, Math.floor(k * s.length)))] : k;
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
 * between them, filling in from the bottom (p 0..1, dithered), lit green from inside (glow), with black water a few
 * rows deep below the line. The picture is kept on several Graphics and only what changes is drawn again:
 *  - body: the solid black as large rects; the fill front, the arch edge and any glow in rows still filling as runs.
 *  - glow lattices: in a filled row the glow repeats every 4 cells, so each (row, cell of 4, tone) is one dotted line,
 *    drawn the first time it shows and then only shown or hidden.
 *  - water: one Graphics a row, for the water inside the gate and for the wider pool (the gate sinking).
 * make(layer) returns a new Graphics: layer 0 body and water, 1 glow (over the body).
 */
export function createGateway(make, { E = SCENERY.ending, L = SCENERY.lintel, M = SCENERY.mist } = {}) {
    const GLOW_TOP = 110, ROWS = GLOW_TOP / 2 - 1, WATER_ROWS = 5, MAX = 1024;
    const heights = new Int16Array(MAX), solid = new Int16Array(MAX);
    const runs = [new Int32Array(24000), new Int32Array(24000), new Int32Array(24000)], count = [0, 0, 0];   // dark, dim, fog
    const tones = [E.dark, M.fogDim, M.fog];
    let body = null, bx0 = 0, bx1 = 0, bLine = 0, bp = -1, bGlow = -1, bodyOn = false, cols = 0, filled = 0, held = false;
    const lattice = new Array(ROWS * 4 * 2).fill(null), shown = new Uint8Array(ROWS * 4);   // shown: 0 none, 1 dim, 2 fog
    const want = new Uint8Array(ROWS * 4);
    const pool = () => ({ rows: new Array(WATER_ROWS).fill(null), key: new Int32Array(WATER_ROWS).fill(-1), on: false, x0: 0, x1: 0, line: 0 });
    const inner = pool(), wide = pool();

    const push = (c, x, y, w) => { const r = runs[c], n = count[c]; if (n + 3 > r.length) return; r[n] = x; r[n + 1] = y; r[n + 2] = w; count[c] = n + 3; };

    const measure = (x0, x1) => {
        const mid = (x0 + x1) / 2, half = Math.max(1, (x1 - x0) / 2 - L.reach);
        cols = 0;
        for (let x = even(x0); x < x1 && cols < MAX; x += 2) {
            const d = Math.abs(x + 1 - mid);
            heights[cols++] = even(E.top + (d < half ? E.archRows * Math.sqrt(1 - (d / half) ** 2) : 0));
        }
    };

    const drawBody = (x0, lineY, p, glow) => {
        body.clear();
        count[0] = count[1] = count[2] = 0;
        const left = even(x0);
        let least = 1e9, most = 0;
        for (let i = 0; i < cols; i++) {
            const H = heights[i], reach = p * (H + 8);
            const s = p > 0 ? Math.max(0, Math.floor(Math.min(H - 6, reach - 24) / 2) * 2) : 0;   // solid up to here
            solid[i] = s; least = Math.min(least, s); most = Math.max(most, Math.min(H, Math.ceil(reach)));
        }
        filled = cols ? least : 0;
        body.fillStyle(E.dark, 1);
        if (filled > 0) body.fillRect(left, lineY - filled, cols * 2, filled);
        for (let i = 0; i < cols;) {
            const s = solid[i];
            let j = i + 1;
            while (j < cols && solid[j] === s) j++;
            if (s > filled) body.fillRect(left + i * 2, lineY - s, (j - i) * 2, s - filled);
            i = j;
        }
        // Above the rows filled everywhere: the dithered front and arch edge, and the glow of rows not yet full.
        for (let dy = filled + 2; p > 0 && dy <= most; dy += 2) {
            const y = lineY - dy, lit = glow * (1 - dy / GLOW_TOP);
            let c = -1, from = 0;
            for (let i = 0; i <= cols; i++) {
                let now = -1;
                if (i < cols && dy <= heights[i]) {
                    const x = left + i * 2, H = heights[i];
                    const q = (p * (H + 8) - dy) / 24 + (dy > H - 6 ? -0.4 : 0);
                    if (q >= 1 || (q > 0 && dither(x, y, q))) {
                        if (lit > 0 && dither(x + 2, y, lit)) now = dither(x, y + 2, lit * 0.6) ? 2 : 1;
                        else if (dy > solid[i]) now = 0;
                    }
                }
                if (now !== c) {
                    if (c >= 0) push(c, left + from * 2, y, (i - from) * 2);
                    c = now; from = i;
                }
            }
        }
        for (let c = 0; c < 3; c++) {
            if (!count[c]) continue;
            body.fillStyle(tones[c], 1);
            const r = runs[c];
            for (let i = 0; i < count[c]; i += 3) body.fillRect(r[i], r[i + 1], r[i + 2], 2);
        }
    };

    const dropLattice = () => {
        for (let i = 0; i < lattice.length; i++) if (lattice[i]) { lattice[i].destroy(); lattice[i] = null; }
        shown.fill(0);
    };

    const glowRows = (glow) => {
        want.fill(0);
        if (glow <= 0 || !bodyOn) { for (let i = 0; i < shown.length; i++) if (shown[i]) show(i, 0); return; }
        const left = even(bx0);
        for (let r = 0; r < ROWS; r++) {
            const dy = 2 + r * 2;
            if (dy > filled) continue;                  // still filling: the body draws it
            const lit = glow * (1 - dy / GLOW_TOP), y = bLine - dy;
            for (let c = 0; c < 4 && c < cols; c++) {
                const x = left + c * 2;
                if (dither(x + 2, y, lit)) want[r * 4 + c] = dither(x, y + 2, lit * 0.6) ? 2 : 1;
            }
        }
        for (let i = 0; i < shown.length; i++) if (want[i] !== shown[i]) show(i, want[i]);
    };
    function show(i, tone) {
        if (shown[i]) lattice[i * 2 + shown[i] - 1].setVisible(false);
        shown[i] = tone;
        if (!tone) return;
        let g = lattice[i * 2 + tone - 1];
        if (!g) {
            g = lattice[i * 2 + tone - 1] = make(1);
            const c = i % 4, y = bLine - 2 - ((i - c) / 4) * 2, left = even(bx0);
            g.fillStyle(tones[tone], 1);
            for (let col = c; col < cols; col += 4) g.fillRect(left + col * 2, y, 2, 2);
        }
        g.setVisible(true);
    }

    const water = (P, x0, x1, lineY, level) => {
        const moved = x0 !== P.x0 || x1 !== P.x1 || lineY !== P.line;
        P.x0 = x0; P.x1 = x1; P.line = lineY;
        const on = level > 0;
        for (let r = 0; r < WATER_ROWS; r++) {
            if (moved) P.key[r] = -1;
            if (!on) { if (P.on) P.rows[r]?.setVisible(false); continue; }
            const dy = r * 2, lv = level * (1 - dy / 12);
            const rank = Math.max(0, Math.min(16, Math.ceil(lv * 16 - 0.5)));   // how many of the 16 Bayer ranks are on
            let g = P.rows[r];
            if (!g) g = P.rows[r] = make(0);
            g.setVisible(true);
            if (P.key[r] === rank) continue;
            P.key[r] = rank; g.clear(); g.fillStyle(E.water, 1);
            let from = null;
            for (let x = even(x0); x < x1; x += 2) {
                if (dither(x, dy, lv)) { if (from === null) from = x; }
                else if (from !== null) { g.fillRect(from, lineY + dy, x - from, 2); from = null; }
                if (from !== null && x + 2 >= x1) { g.fillRect(from, lineY + dy, x + 2 - from, 2); from = null; }
            }
        }
        P.on = on;
    };

    return {
        /**
         * The black between x0 and x1 at fill p with its glow and the water under it; p <= 0 and water 0 hides it.
         * hold: this frame is already busy, so the moving fill front may wait for the next (never two frames running).
         */
        gate(x0, x1, lineY, p, { glow = 0, level = p, hold = false } = {}) {
            const on = p > 0;
            if (on) {
                const g6 = glow > 0 ? glow : 0;
                if (!body) body = make(0);
                if (x0 !== bx0 || x1 !== bx1 || lineY !== bLine) { bx0 = x0; bx1 = x1; bLine = lineY; bp = -1; measure(x0, x1); dropLattice(); }
                // The body depends on the glow only in the rows still filling.
                if (p !== bp || (g6 !== bGlow && filled < GLOW_TOP - 2)) {
                    if (hold && !held && bp >= 0 && bodyOn) held = true;   // a hidden body is drawn at once when it shows
                    else { held = false; bp = p; bGlow = g6; drawBody(x0, lineY, p, g6); }
                }
            }
            if (body && on !== bodyOn) body.setVisible(on);
            bodyOn = on;
            glowRows(on ? glow : 0);
            water(inner, x0, x1, lineY, level);
        },
        /** The wider black pool along the line (no gateway), at level 0..1. */
        pool(x0, x1, lineY, level) { water(wide, x0, x1, lineY, level); },
        hide() {
            if (body && bodyOn) body.setVisible(false);
            bodyOn = false;
            glowRows(0);
            water(inner, inner.x0, inner.x1, inner.line, 0);
            water(wide, wide.x0, wide.x1, wide.line, 0);
        },
        destroy() {
            body?.destroy(); body = null;
            dropLattice();
            for (const P of [inner, wide]) for (const g of P.rows) g?.destroy();
        }
    };
}

/**
 * Near-black water welling up over the sinking gate between x0 and x1, s 0..1 through the sink: a ragged mound whose
 * crest is hw * sin(pi s)^0.7 above the line (highest over the middle, low at the ends), foam along its edge, a few wet
 * glints. Under it, the slick: solid near-black rows on the sea, `slick` 0..1 of its width (no dither: nothing hatched).
 */
export function drawSinkWater(g, x0, x1, lineY, s, hw, t, { reduced = false, slick = 1, mid = (x0 + x1) / 2 } = {}) {
    const S = SCENERY.sea, E = SCENERY.ending, ph = reduced ? 0 : Math.floor(t / 110);
    if (slick > 0) {
        const half = Math.max(0, (x1 - x0) / 2 * slick);
        g.fillStyle(E.water, 1);
        for (let r = 0; r < 3; r++) {   // three 2-px rows, a little shorter each, ragged ends
            const cut = 2 * Math.floor(hash(r, 70) * 6) + 6 * r;
            const a = even(mid - half + cut), b = even(mid + half - cut - 2 * Math.floor(hash(r, 71) * 6));
            if (b > a) g.fillRect(a, lineY + 2 * r, b - a, 2);
        }
    }
    const crest = hw * Math.sin(Math.PI * Math.max(0, Math.min(1, s))) ** 0.7;
    if (crest < 2) return;
    // A swell over the gate: its top rolls (two slow waves), foam breaks along it, spray is thrown off the crest.
    const half = (x1 - x0) / 2, c = (x0 + x1) / 2, w = reduced ? 0 : t / 260;
    for (let x = even(x0); x < x1; x += 4) {
        const d = Math.min(1, Math.abs(x + 2 - c) / half);
        const roll = 2.5 * Math.sin(x / 23 + w) + 1.5 * Math.sin(x / 9 - w * 1.7);
        const h = even(crest * (1 - d * d) ** 1.3 + roll * Math.min(1, crest / 16));
        if (h < 2) continue;
        g.fillStyle(E.water, 1); g.fillRect(x, lineY - h, 4, h);
        // A dim crest line inside the swell now and then, so it reads as water.
        if (h > 12 && hash(x >> 3, 73) > 0.7) { g.fillStyle(S.crest, 1); g.fillRect(x, lineY - h + 4 + even(hash(x >> 3, 79) * (h - 10)), 4, 2); }
        // The foam along its edge: nearly unbroken, lit where it curls over.
        const f = hash(x >> 2, 74 + (reduced ? 0 : Math.floor(t / 160) & 3));
        if (f > 0.12) { g.fillStyle(f > 0.6 ? S.foam : S.foamDim, 1); g.fillRect(x, lineY - h - 2, 4, 2); }
        if (f > 0.8) { g.fillStyle(S.foamDim, 1); g.fillRect(x + 2 * (f > 0.9 ? 1 : 0), lineY - h, 2, 2); }
        if (s < 0.75 && hash(x >> 2, 75) > 0.86) {   // spray off the crest while the stone is going down
            const up = 4 + 2 * Math.floor(hash(x >> 2, 76 + (reduced ? 0 : Math.floor(t / 90) & 3)) * 5);
            g.fillStyle(S.foam, 0.9); g.fillRect(x + 2 * (hash(x, 77) > 0.5 ? 1 : 0), lineY - h - 2 - up, 2, 2);
        }
    }
}

/**
 * A few green bubbles coming up where he went down, q 0..1 through the settle: each shows as a small cell on the
 * water, swells, then pops to a broken ring and is gone.
 */
export function drawBubbles(g, x, lineY, q, { reduced = false, n = 7, M = SCENERY.mist } = {}) {
    if (q <= 0 || q >= 1) return;
    for (let i = 0; i < n; i++) {
        const at = 0.7 * hash(i, 80), life = 0.3, u = (q - at) / life;
        if (u < 0 || u >= 1) continue;
        const bx = even(x + (hash(i, 81) - 0.5) * 200), by = even(lineY + 2 * Math.floor(hash(i, 82) * 3));
        if (u < 0.7 || reduced) {   // under reduced motion a bubble is never caught popping
            const r = u < 0.3 ? 4 : 6;
            g.fillStyle(M.dim, 1); g.fillRect(bx - r / 2, by - r, r, r);
            g.fillStyle(M.colour, 1); g.fillRect(bx - r / 2 + 2, by - r, r - 2, r - 2);
            g.fillStyle(M.lit, 1); g.fillRect(bx - r / 2 + 2, by - r, 2, 2);
        } else {   // the pop: a broken ring of lit drops
            g.fillStyle(M.lit, 0.9);
            g.fillRect(bx - 6, by - 4, 2, 2); g.fillRect(bx + 4, by - 4, 2, 2); g.fillRect(bx - 2, by - 8, 2, 2); g.fillRect(bx, by, 2, 2);
        }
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

// ---- The Door Steps (eh04 RY36) ----------------------------------------------------------------------------------
// The great Door's opening is the threat meter. On a phone the HUD hides most of the leaves, so passing into a wider
// band while the player is in the Door's room also gives a short camera shake (none under reduced motion); the green
// on the forecourt is the room's own lighting (scenario glows on doom_level). bands: the leaves' doom_level steps
// (ajar, opening, gaping); shakes: [strength, ms] for arriving in each, as screen_shake takes them.
export const DOOR_FEEL = Object.freeze({
    room: 'door_steps',
    bands: Object.freeze([35, 55, 80]),
    shakes: Object.freeze([Object.freeze([2, 300]), Object.freeze([3, 350]), Object.freeze([4, 400])])
});

/** How many of the bands' steps a doom level has passed: 0 shut, 1 ajar, 2 opening, 3 gaping. */
export function doorBand(level, bands = DOOR_FEEL.bands) {
    const v = Number(level);
    if (!Number.isFinite(v)) return 0;
    let b = 0;
    for (const at of bands) if (v >= at) b++;
    return b;
}

/**
 * The Door Steps' shake. tick() each frame: outside the room it only notes that the player is away (one string
 * compare); on entering, or after a reload into the room, it takes the band as it stands and shakes for nothing.
 * In the room, a step up shakes once (a jump of two steps shakes once, at the higher step's strength), a step down
 * shakes nothing and is remembered, so the next step up shakes again. Under reduced motion the band is followed and
 * nothing shakes. env: { room(), level(), reduced(), shake(strength, ms) }. Returns 'shake' when it shook.
 */
export function createDoorFeel(env, D = DOOR_FEEL) {
    let inRoom = false, band = 0, shakes = 0;
    return {
        tick() {
            if (env.room() !== D.room) { inRoom = false; return null; }
            const b = doorBand(env.level(), D.bands);
            if (!inRoom) { inRoom = true; band = b; return null; }
            if (b === band) return null;
            const up = b > band;
            band = b;
            if (!up || env.reduced()) return null;
            const [strength, ms] = D.shakes[Math.min(b, D.shakes.length) - 1];
            try { env.shake(strength, ms); } catch (e) { /* the shake only */ }
            shakes++;
            return 'shake';
        },
        state: () => ({ inRoom, band, shakes })
    };
}
