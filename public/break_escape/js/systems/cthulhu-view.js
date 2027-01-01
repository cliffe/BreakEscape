/**
 * The Cthulhu fight's drawing layer (systems/cthulhu-fight.js drives it). The controller only calls this interface,
 * so ART1's moving layers can replace the inside without touching the controller:
 *
 *   setVisible(bool)   setState(state)    setHeight(rows above the water)   damage(0|1|2)
 *   rise(progress 0..1 | null to close, stay: the lost ram's rise ends up, not sunk)   recoil()   hit(n)   miss()   runUp(bool, { at, ms } on the fight clock)
 *   seaSpeed(): the ship's speed through the run, px/s (fades the wake picture, steps the sea; for tests)
 *   seaState(): the stepped sea's clock and last draw (for tests)
 *   slamWarn(slam)   slam(slam)   slamCancel(slam)   horn(slam)          slam: { x, y, side } world px
 *   beat(1|2|3|4: calm at once)   destroy()          reducedMotion (read-only)
 *   wheelFraming(bool): the lost ram's camera, framed as at the wheel wherever the held player stands (eased)
 *
 * Now: ART1's close picture (688x384, five layers: base, tentacle_left, tentacle_right, eye_left, eye_right), cropped
 * at a moving waterline behind the bow; the night sky and sea round the deck (cthulhu-scenery.js), broken foam, the
 * two rough stone pillars of the sea gate over his picture's cut edges, ichor, mist, the slam
 * shadow and the tentacle tip at the rail are drawn in code. Whole-number scale only (1 on the deck; the rise picks
 * the largest whole number that fits). Missing textures fall back to flat shapes.
 */
import { glimpseDepth } from './glimpse.js';
import { BEAT3, SCENERY, framingLine, framingOffset, heldFramingY, recoilLift, smooth, hash, drawWorld, drawPillar, drawLintel, maskWingTops, drawFoam, drawSky,
    drawSeaMarks, seaRects, seaFoamRects, seaWakeRects, seaAdvance, seaTones, SEA_RUN, stillK, cutX, halfAt, halfCrop, ichorAt, mistAt, drawMist, dustAt, createGateway, drawFoamRing, drawSinkWater, drawBubbles, worldEdges, endingLine, isShortView, FLOW } from './cthulhu-scenery.js';

// The rise: picture x runs of his wings' flat top edge, and the two claws hanging from it (x 140-184, 496-542, rows
// 0-27), masked whole so nothing floats once the edge is torn.
const RISE_WING_SPANS = [[0, 186], [494, 688]];
const RISE_CLAWS = [[138, 186, 30], [494, 544, 30]];

export const PICTURE = Object.freeze({
    w: 688, h: 384,
    layers: ['base', 'tentacle_left', 'tentacle_right', 'eye_left', 'eye_right'],
    texturePrefix: 'eh04_cthulhu_',
    eyeLeft: { x: 278, y: 227, w: 15, h: 11 },
    eyeRight: { x: 390, y: 226, w: 16, h: 13 },
    // Each layer's pixels (x0, y0, x1, y1): the ending's strips are made only where a layer has any.
    bbox: { base: [0, 0, 688, 384], tentacle_left: [219, 282, 311, 384], tentacle_right: [380, 282, 468, 384], eye_left: [278, 227, 292, 237], eye_right: [390, 226, 405, 238] },
    // Hit 2: tears of ichor from the dark left eye (picture x, first row, length in rows).
    tears: [[281, 237, 20], [285, 238, 52], [289, 237, 30]],
    // Hit 1: the torn tentacle's stump in the base picture (its pink cut), and the piece of tentacle_left that floats.
    stump: { x0: 279, x1: 306, y: 303 },
    chunk: { x: 266, y: 282, w: 46, h: 22, at: -142, below: 14,
        rim: [[294, 283, 8], [292, 284, 2], [290, 286, 2], [288, 288, 2], [286, 290, 2], [284, 292, 2], [302, 284, 4], [306, 286, 2]] },   // its lit top edge: picture x, y, w   // crop of tentacle_left; at: left edge from the centre; below: its waterline under the horizon (nearer, on open sea)
    colours: { silhouette: 0x0d1a16, eye: 0xd8f070, foam: 0xcfe3ea, water: 0x0b1e26,
        shadow: 0x050708, tentacle: 0x1c2d22, wet: 0x9fb4ac, flesh: 0xc0707a, fleshDark: 0x7a3a48, ichor: 0x3f8a2a, ichorLit: 0x9ad84e, ichorDark: 0x1f4a1c, mist: 0x5fae6a, flash: 0xffffff }
});

/** The rows of the picture drawn above the water: never one below it, never more than it has. */
export function cropRows(rows, h = PICTURE.h) { return Math.max(0, Math.min(h, Math.floor(rows))); }

/** The largest whole-number scale at which the picture fits the view (at least 1). */
export function wholeScale(viewW, viewH, w = PICTURE.w, h = PICTURE.h) { return Math.max(1, Math.floor(Math.min(viewW / w, viewH / h))); }

/**
 * The rise at progress 0..1 (12 s): rows above the water, as a share of the picture. 0-0.25 tips break the surface,
 * 0.25-0.58 dome and eyes, 0.58-0.83 shoulders and wings, then he sinks right under. Reduced motion: three stills.
 * stay (the lost ram): he stays up from 0.83 to the end, and the cut finds him already up on the deck.
 */
export function riseShare(p, reduced = false, stay = false) {
    const k = Math.min(1, Math.max(0, p));
    if (reduced) return k < 0.25 ? 0.15 : k < 0.58 ? 0.6 : k < 0.83 || stay ? 1 : 0;
    if (stay && k >= 0.83) return 1;
    const s = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    if (k < 0.25) return 0.15 * s(0, 0.25, k);
    if (k < 0.58) return 0.15 + 0.45 * s(0.25, 0.58, k);
    if (k < 0.83) return 0.6 + 0.4 * s(0.58, 0.83, k);
    return 1 - s(0.83, 1, k);
}

function touchNow() {
    try { return window.matchMedia?.('(pointer: coarse)')?.matches === true; } catch (e) { return false; }
}

function reducedMotionNow() {
    try { return window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches === true; } catch (e) { return false; }
}

/** A landed slam's limb (ms after the slam): down by dropMs, lies to lieTo, dragged back over the rail by dragTo. */
const IMPACT = Object.freeze({ dropMs: 90, lieTo: 400, dragTo: 700, goneMs: 700 });

// ---- the slam's limb: one tentacle, drawn on the 2 px grid -----------------------------------------------------------
// Poses are control points in the slam's own frame: u along the arm (rail -> mark, inboard is +), v down the screen,
// the mark at 0,0. A Catmull-Rom spline through them, resampled every 2 px, gives the centre line; the half-width
// tapers from the base (in the sea) to the tip. Later parts of the limb lie over earlier ones (the curled tip over the
// arm), and the inner edge of the curl carries the suckers.

/** The tentacle's control points lying on the deck: base in the sea, over the rail, a lazy S, a hook round the mark. */
export function lyingPose(L) {
    const span = Math.max(0, L - 30), a = Math.min(1, span / 90);
    return [[-L - 44, 20], [-L - 18, 12], [-L + 4, 6], [-L + 6 + span * 0.3, -10 * a], [-L + 6 + span * 0.68, 18 * a], [-30, 14],
        [-6, 14], [12, 11], [21, -1], [13, -14], [-4, -16], [-16, -14], [-24, -19], [-24, -27], [-18, -29]];
}

/** Reared up over the rail, h px high (the tip curling over towards the deck); same number of points as lyingPose. */
export function raisedPose(L, h) {
    const k = h / 96, x = -L;
    return [[x - 40, 18], [x - 22, 12], [x - 10, 0], [x - 6, -20 * k], [x - 2, -42 * k], [x + 4, -62 * k],
        [x + 12, -80 * k], [x + 24, -92 * k], [x + 38, -94 * k], [x + 46, -86 * k], [x + 44, -74 * k], [x + 36, -70 * k], [x + 32, -76 * k], [x + 36, -80 * k], [x + 38, -76 * k]];
}

export function lerpPose(a, b, p) { return a.map(([u, v], i) => [u + (b[i][0] - u) * p, v + (b[i][1] - v) * p]); }

/**
 * Samples every ~2 px along the spline: { u, v, tu, tv, r, s } (unit tangent, half-width, arc from the base).
 * retract 0..1 pulls the tip back along its own path (the limb slides back into the sea), re-tapering the new end.
 */
export function tentacleSamples(pts, { rBase = 22, rTip = 2, taper = 150, retract = 0, widthK = 1 } = {}) {
    const poly = [];
    const P = (i) => pts[Math.max(0, Math.min(pts.length - 1, i))];
    for (let i = 0; i < pts.length - 1; i++) {
        const [p0, p1, p2, p3] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
        for (let j = 0; j < 12; j++) {
            const t = j / 12, t2 = t * t, t3 = t2 * t;
            const f = (k) => 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3);
            poly.push([f(0), f(1)]);
        }
    }
    poly.push(pts[pts.length - 1]);
    const out = [];
    let s = 0, next = 0;
    for (let i = 1; i < poly.length; i++) {
        const [a, b] = [poly[i - 1], poly[i]], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (len < 1e-6) continue;
        while (next <= s + len) {
            const t = (next - s) / len;
            out.push({ u: a[0] + (b[0] - a[0]) * t, v: a[1] + (b[1] - a[1]) * t, tu: (b[0] - a[0]) / len, tv: (b[1] - a[1]) / len, s: next });
            next += 2;
        }
        s += len;
    }
    const total = s * (1 - Math.max(0, Math.min(1, retract)));
    const kept = out.filter((p) => p.s <= total);
    for (const p of kept) {
        const dTip = total - p.s;
        p.r = widthK * (rTip + (rBase - rTip) * Math.pow(Math.min(1, dTip / taper), 0.8) * (1 - 0.18 * Math.min(1, p.s / Math.max(1, s * 0.5))));
    }
    return kept;
}

/**
 * Rasterises samples onto the 2 px grid. Returns { u0, v0, cols, rows, owner, inner, side } (typed arrays per cell):
 * owner the top sample's index (-1 none), inner 1 inside the body (0 the 2 px outline), side the cell's offset across
 * the limb, -1 (outer, the back) .. 1 (the curl's inner edge, the suckers).
 */
export function rasterTentacle(samples, { window: K = 8, outline = 2 } = {}) {
    if (!samples.length) return null;
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    for (const p of samples) { a = Math.min(a, p.u - p.r); b = Math.min(b, p.v - p.r); c = Math.max(c, p.u + p.r); d = Math.max(d, p.v + p.r); }
    const u0 = Math.floor((a - outline) / 2) * 2 - 2, v0 = Math.floor((b - outline) / 2) * 2 - 2;
    const cols = Math.ceil((c + outline - u0) / 2) + 2, rows = Math.ceil((d + outline - v0) / 2) + 2;
    const n = cols * rows, topO = new Int32Array(n).fill(-1), topI = new Int32Array(n).fill(-1);
    samples.forEach((p, i) => {
        const ro = p.r + outline;
        const ca = Math.max(0, Math.floor((p.u - ro - u0) / 2)), cb = Math.min(cols - 1, Math.ceil((p.u + ro - u0) / 2));
        const ra = Math.max(0, Math.floor((p.v - ro - v0) / 2)), rb = Math.min(rows - 1, Math.ceil((p.v + ro - v0) / 2));
        for (let y = ra; y <= rb; y++) for (let x = ca; x <= cb; x++) {
            const du = u0 + x * 2 + 1 - p.u, dv = v0 + y * 2 + 1 - p.v, q = du * du + dv * dv;
            if (q < ro * ro) topO[y * cols + x] = i;
            if (q < p.r * p.r) topI[y * cols + x] = i;
        }
    });
    const owner = new Int32Array(n).fill(-1), inner = new Uint8Array(n), side = new Float32Array(n);
    for (let j = 0; j < n; j++) {
        if (topO[j] < 0) continue;
        const i = topI[j] >= 0 && topO[j] - topI[j] <= K ? topI[j] : topO[j];
        owner[j] = i; inner[j] = topI[j] === i ? 1 : 0;
        const p = samples[i], du = u0 + (j % cols) * 2 + 1 - p.u, dv = v0 + Math.floor(j / cols) * 2 + 1 - p.v;
        side[j] = Math.max(-1, Math.min(1, (du * p.tv - dv * p.tu) / Math.max(1, p.r)));   // + to the left of travel
    }
    return { u0, v0, cols, rows, owner, inner, side };
}

/** Row runs of one colour per cell: [v, u, width, key] in the slam's frame; colourOf(j) gives a key or null. */
export function rasterRuns(R, colourOf) {
    const out = [];
    if (!R) return out;
    for (let y = 0; y < R.rows; y++) {
        let start = -1, key = null;
        for (let x = 0; x <= R.cols; x++) {
            const k = x < R.cols ? colourOf(y * R.cols + x) : null;
            if (k !== key) {
                if (key !== null) out.push([R.v0 + y * 2, R.u0 + start * 2, (x - start) * 2, key]);
                start = x; key = k;
            }
        }
    }
    return out;
}

export function createCthulhuView(scene, cfg, opts = {}) {
    const reduced = opts.reducedMotion ?? reducedMotionNow();
    const C = PICTURE.colours;
    const room = () => window.rooms?.[cfg.room];
    const origin = () => { const r = room(); return r?.position ? { x: r.position.x, y: r.position.y } : { x: 0, y: 0 }; };
    // The room's depth band. The view is made at scene create, usually before the deck room is loaded, so the room's
    // planned position (window.roomPositions) stands in until it loads; null while neither is known. Every object is
    // made through put() and moved by rebase() whenever the band changes, so none keeps a depth from {0, 0} (INV1:
    // everyone on the deck drawn under the sky and hull until a reload).
    const depth = () => {
        const r = room(), pos = r?.position ?? window.roomPositions?.[cfg.room];
        if (!pos) return null;
        return glimpseDepth(r?.map?.width ?? window.roomDimensions?.[cfg.room]?.widthTiles ?? 16, pos);
    };
    const tex = (k) => scene.textures?.exists?.(PICTURE.texturePrefix + k);

    let visible = false, rows = 0, dmg = 0, state = 'idle', destroyed = false;
    let recoilAt = -1, hitFlashAt = -1, runningUp = false, beatN = 0, beatAt = 0, endAt = -1;
    const slams = new Map();   // slam -> { at, g }
    let horns = [];            // { x, y, at }
    let impacts = [];          // { s, at }: a landed slam's limb, drawn for IMPACT.goneMs
    let riseLayer = null;

    let d0 = depth() ?? glimpseDepth(16, { x: 0, y: 0 });
    const placed = [];   // [object, offset from d0]
    const put = (o, off = 0) => { placed.push([o, off]); return o.setDepth(d0 + off); };
    const rebase = () => {
        const d = depth();
        if (d === null || d === d0) return;
        d0 = d;
        for (const [o, off] of placed) { try { o.setDepth(d0 + off); } catch (e) { /* destroyed */ } }
    };
    const layers = {};
    for (const k of PICTURE.layers) {
        if (!tex(k)) continue;
        layers[k] = put(scene.add.image(0, 0, PICTURE.texturePrefix + k).setOrigin(0, 0)).setVisible(false);
    }
    const flat = Object.keys(layers).length === 0;           // no art: flat shapes
    // Hit 1's torn-off piece, floating at the waterline in front of him (a crop of the tentacle layer).
    const chunk = tex('tentacle_left')
        ? put(scene.add.image(0, 0, PICTURE.texturePrefix + 'tentacle_left').setOrigin(0, 0), 0.00015).setVisible(false) : null;   // over its slick (g)
    // Sky and sea to every edge, under him and over the room's own top band and the rooms round it (hidden, so
    // everything shows again, as soon as the fight is not on screen). Redrawn only when the room moves.
    const world = put(scene.add.graphics(), -0.004).setVisible(false);
    // The ending's black gateway and water, under him (made when first drawn).
    const vault = createGateway((layer) => put(scene.add.graphics(), layer ? -0.0009 : -0.001));
    const g = put(scene.add.graphics(), 0.0001);
    const bits = put(scene.add.graphics(), 0.00018);   // over the floating chunk: its wet rim and torn end     // ichor, eyes (flat), foam, torrent, spray, mist
    // The pillars, over the picture's cut wing edges: a Graphics a half, moved as the gate closes and sinks.
    // From the shut on, a half is drawn short (`short` px: the rows on screen and a ruined crown) so it sinks out of
    // sight in that distance; short 0 is the whole pillar.
    const stone = [-1, 1].map((side) => ({ side, g: put(scene.add.graphics(), 0.0002), inner: null, reach: 0, short: 0 }));
    // Cuts the sinking gate off at the waterline (only while it sinks, and only while shown).
    const sinkShape = scene.make?.graphics?.({ add: false }) ?? null;
    const sinkMask = sinkShape?.createGeometryMask?.() ?? null;
    let sunk = false, turn = 0;
    const deck = put(scene.add.graphics(), 0.0003);  // shadows and tips on the deck (under people)
    const limb = put(scene.add.graphics(), 0.0004);  // a landed slam's limb, put over the player as drawn
    const fog = put(scene.add.graphics(), 0.00029);  // the ending's fog, under them; kept between updates

    const now = () => (typeof opts.now === 'function' ? opts.now() : scene.time?.now ?? Date.now());
    const touch = opts.touch ?? touchNow();

    // ---- camera framing: the only place the fight sets the follow offset ----------------------------------------
    // Saved at setVisible(true), eased to the framing over easeMs on the fight clock, put back exactly on
    // setVisible(false), destroy(), and (eased) once the ending's last beat is over.
    const F = SCENERY.framing;
    let saved = null;                    // { x, y } the follow offset before the fight
    let camFrom = 0, camAt = 0, camTo = null, camBase = null, camLast = null, camModeLast = null, camEaseMs = F.easeMs;
    const cam = () => scene.cameras?.main;
    const metrics = () => {
        try { const m = opts.viewMetrics?.(); if (m?.viewH > 0) return m; } catch (e) { /* the camera's own */ }
        const c = cam();
        return { viewH: c?.worldView?.height || c?.height || 390, hudPx: 80 };
    };
    // The ending's own clock: beats 1-3 run from endAt. The controller's beat() calls keep it in step; a first beat(3)
    // with no beat before it (a reload in or after the ending) replays all three from the start.
    const beatsMs = () => cfg.ms?.beats ?? [2500, 3000, 5000];
    /** { n: 1|2|3, k: 0..1 } inside the ending, { n: 4 } once it is over (calm), null before it. */
    const ending = () => {
        if (beatN === 0 || endAt < 0) return state === 'down' ? { n: 4, k: 1 } : null;
        let el = now() - endAt;
        const b = beatsMs();
        for (let i = 0; i < b.length; i++) { if (el < b[i]) return { n: i + 1, k: Math.max(0, el) / b[i] }; el -= b[i]; }
        return { n: 4, k: 1 };
    };
    const endingOver = () => state === 'down' && ending()?.n === 4;
    /** 'fight', 'end' (the ending's beats, and its last frame until the controller says down) or 'calm' (over). */
    const camMode = () => (endingOver() ? 'calm' : (ending()?.n ?? 0) >= 1 ? 'end' : 'fight');
    const framingOpts = (m, end) => ({ viewH: m.viewH, hudPx: m.hudPx, touch, highRows: cfg.heights?.high ?? 310, waterlineY: cfg.waterlineY ?? 24, ending: end });
    const baseTarget = (mode) => {
        if (mode === 'calm') return saved.y;
        return framingOffset(framingOpts(metrics(), mode === 'end')).offsetY;
    };
    const lookUpPx = () => cfg.camera?.recoilLookUpPx ?? 60;
    const lift = () => (state === 'recoil' && !reduced
        ? recoilLift(now() - recoilAt, cfg.ms?.recoil ?? 3000, lookUpPx(), cfg.camera?.recoilEaseMs ?? 600) : 0);
    const setOffset = (x, y) => { try { cam()?.setFollowOffset?.(x, y); } catch (e) { /* none */ } };
    /** The player (opts.player): x and y from the wheel and feet below y (world px), or null (no player: no clamp). */
    const walker = () => {
        let p = null;
        try { p = opts.player?.(); } catch (e) { /* none */ }
        if (!p || !Number.isFinite(p.y)) return null;
        const feet = Number.isFinite(p.body?.bottom) ? p.body.bottom - p.y : F.feetBelowPx;
        const dx = Number.isFinite(p.x) ? p.x - (origin().x + (cfg.pictureX ?? 256)) : 0;   // the wheel is on his centre line
        return { dx, dy: p.y - (origin().y + F.wheelPlayerY), feet };
    };
    // Lost ram only (wheelFraming): the at-the-wheel view wherever the held player stands, look-up uncapped; a short
    // view holds the hit's whole look-up throughout, to keep the face in view. Blended in and out over easeMs.
    let lockOn = false, lockAt = 0, lockFrom = 0;
    const lockK = () => lockFrom + ((lockOn ? 1 : 0) - lockFrom) * (F.easeMs > 0 ? smooth((now() - lockAt) / F.easeMs) : 1);
    const setLock = (on) => {
        if (!!on === lockOn) return;
        lockFrom = saved ? lockK() : 0; lockAt = now(); lockOn = !!on;
    };
    /**
     * Called every frame while shown: eases to a new resting offset (the framing at the wheel), adds the recoil's
     * look-up (eased already). Then the walk rule: the view never scrolls higher than it does at the wheel (walking
     * toward the bow moves the player up the screen, the view stays), and walking down it stays put until the
     * player's feet would come within feetClearPx of the bottom HUD (on a short view: shortFeetBottomPx of the bottom
     * edge, as the tray is moved out of their column), then follows; the player is never under the HUD (that also
     * caps the look-up). The ending eases (endEaseMs) to its own larger framing with no HUD cap: the view stays put
     * as the player walks, and follows only once the player would go below the bottom edge. The calm view eases back
     * to the old offset. A change of mode eases from where the view is now, walk offset and look-up included, so
     * nothing snaps. Phaser's follow: player's screen y = viewH / 2 + offset y.
     */
    const frame = () => {
        if (!saved) return;
        const mode = camMode();
        const w = mode === 'calm' ? null : walker();
        const base = baseTarget(mode);
        if (base !== camTo || mode !== camModeLast) {
            camFrom = mode !== camModeLast && camLast !== null ? camLast - (mode === 'end' && w ? w.dy : 0) : camBase ?? saved.y;
            camAt = now(); camTo = base; camEaseMs = mode === 'fight' ? F.easeMs : F.endEaseMs; camModeLast = mode;
        }
        const k = camEaseMs > 0 ? smooth((now() - camAt) / camEaseMs) : 1;
        camBase = Math.round(camFrom + (camTo - camFrom) * k);
        let y = camBase + lift();
        const m = w ? metrics() : null;
        let cap = Infinity;
        if (w && mode === 'fight') {
            const bottom = isShortView(m.viewH) ? F.shortFeetBottomPx : m.hudPx + F.feetClearPx;
            cap = Math.floor(m.viewH / 2 - bottom - w.feet);
            y = Math.min(Math.min(camBase, cap) + w.dy + lift(), cap);   // + dy: the view itself stays put
        } else if (w && mode === 'end') {
            y = Math.min(camBase + w.dy, Math.floor(m.viewH / 2 - F.endPlayerBottomPx));
        }
        let x = saved.x;
        const lk = w && mode === 'fight' ? lockK() : 0;
        if (lk > 0) {
            x = Math.round(saved.x + w.dx * lk);
            const up = isShortView(m.viewH) ? lookUpPx() : lift();   // lift() never exceeds lookUpPx()
            const want = Math.min(camBase, cap) + w.dy + up;   // the look-up is not capped by the walk rule here
            // His eyes and the held player's head stay in view (the bottom HUD is faded): follows the recoil, still otherwise.
            const held = heldFramingY({ viewH: m.viewH, dy: w.dy, feet: w.feet, rows: Math.max(cfg.heights?.high ?? 310, rows), want, waterlineY: cfg.waterlineY ?? 24 });
            y = Math.round(y + (held - y) * lk);
        }
        if (y !== camLast || x !== camLastX) { camLast = y; camLastX = x; setOffset(x, y); }
    };
    let camLastX = null;
    // A room's camera look (systems/camera-look.js, through window: no import) puts its offset back and waits while
    // the fight holds the camera, so the offset saved here is never the look's.
    const lookHook = (fn) => { try { const l = typeof window !== 'undefined' ? window.cameraLook : null; l?.[fn]?.('cthulhu'); } catch (e) { /* none */ } };
    const frameOn = () => {
        if (saved) return;
        lookHook('take');
        const fo = cam()?.followOffset;
        saved = { x: fo?.x ?? 0, y: fo?.y ?? 0 };
        camTo = null; camBase = null; camLast = null; camLastX = null; camModeLast = null;
        frame();
    };
    const frameOff = () => {
        lockOn = false; lockFrom = 0;   // back in the room the normal framing, unless told again
        if (!saved) return;
        setOffset(saved.x, saved.y);
        lookHook('release');
        saved = null; camTo = null; camBase = null; camLast = null; camLastX = null; camModeLast = null;
    };

    /** The gate pillars' inner edges (world px): they cover his picture's cut edges. */
    const gate = (cx) => { const left = cx - PICTURE.w / 2; return [left + SCENERY.pillar.inner, left + PICTURE.w - SCENERY.pillar.inner]; };
    let worldKey = '', stoneKey = '';
    // ---- the ship's speed: from the controller's real run-up, on the fight clock ------------------------------------
    // run: the run-up as told ({ at, ms }); stopAt/stopV: when runUp(false) came and the speed then; tail: the ease to a
    // stop after a hit or a miss on that same clock time. Numbers only: nothing is made a frame.
    let runAt = -1, runMs = 0, stopAt = -1, stopV = 0, tailAt = -1, tailV = 0, tailMs = 0;
    const seaSpeed = (t) => {
        if (reduced || !visible) return 0;
        if (runAt >= 0) return FLOW.vmax * smooth(runMs > 0 ? (t - runAt) / runMs : 1);
        if (tailAt >= 0) { const k = (t - tailAt) / tailMs; if (k < 1) { const q = 1 - Math.max(0, k); return tailV * q * q; } tailAt = -1; }
        return 0;
    };
    const flowTail = (ms) => { if (stopAt >= 0 && stopAt === now() && stopV > 0) { tailAt = stopAt; tailV = stopV; tailMs = ms; } };
    const flowReset = () => { runAt = -1; stopAt = -1; tailAt = -1; };
    // ---- the wake picture (SEA4): the room picture's own texture key + '_wake', if the art set loaded one ---------
    // Made once, the first time the world is drawn: an image at the room's origin just over the room picture, and the
    // world's wake streaks on their own Graphics; both faded with the ship's speed (hidden still, and so under
    // reduced motion). Not loaded: nothing is made and the world draws its wake as before.
    let wakeTried = false, wakeImg = null, wakeG = null, wakeA = -1;
    /** The room picture's own texture key + suffix, if the art set loaded it (else null). */
    const pictureKey = (suffix) => {
        const sets = room()?.map?.tilesets;
        if (!Array.isArray(sets)) return null;
        for (const ts of sets) {
            if (!(ts?.columns > 0)) continue;
            for (const k of [ts.image?.key, ts.name]) if (k && scene.textures?.exists?.(`${k}${suffix}`)) return `${k}${suffix}`;
        }
        return null;
    };
    const ensureWake = () => {
        if (wakeTried || destroyed) return;
        wakeTried = true;
        const k = pictureKey('_wake');
        if (k) {
            wakeG = put(scene.add.graphics(), -0.0039).setVisible(false);
            wakeImg = put(scene.add.image(0, 0, k).setOrigin(0, 0), -0.0038).setVisible(false);
        }
        // The ship's cut-out sheet (room key + '_hull': the ship only, hard alpha, the picture's size and origin), just
        // over the sea, its marks and the wake: with it the sea runs under the whole picture and the marks up to the
        // hull. Shown only with the world. Not loaded: the sea stops at the picture's edges, clear of the hull.
        const h = pictureKey('_hull');
        if (h) hullImg = put(scene.add.image(0, 0, h).setOrigin(0, 0), -0.0037).setVisible(false);
        // The night city (room key + '_city'): on the horizon over the sky (the world, d0 - 0.004) and under the sea's
        // marks (d0 - 0.00395), so under the wake, hull, gateway, stone (d0 + 0.0002) and him. Not loaded: none made.
        const c = pictureKey('_city');
        // It takes the room's light by a tint to the room's ambient now (cityLight), not the lit area: a lit box above
        // the line would light him and the stone in its rows only. Its rows inside the room's own rect (its foot, over
        // the picture's top) are darkened by the room's fill already, so a second, untinted copy cropped to that rect
        // lies over them: each pixel darkened once.
        if (c) {
            cityImg = put(scene.add.image(0, 0, c).setOrigin(0, 0), SCENERY.city.depth).setVisible(false);
            cityFoot = put(scene.add.image(0, 0, c).setOrigin(0, 0), SCENERY.city.depth + 0.000005).setVisible(false);
        }
        // The sea's marks and foam (drawSeaMarks), over the painted world and under the wake, masked to seaRects.
        seaG = put(scene.add.graphics(), -0.00395).setVisible(false);
        seaShape = scene.make?.graphics?.({ add: false }) ?? null;
        seaMask = seaShape?.createGeometryMask?.() ?? null;
        if (seaMask) seaG.setMask(seaMask);
    };
    // ---- the stepped sea (SEA7/SEA8): still between steps, steps on the fight clock at seaSpeed() ----------------
    // st: the water's step state (seaAdvance); next: the clock time of the next step (-1: start on the next frame);
    // drawn: the area last drawn [x0, y0, x1, y1]; args: drawSeaMarks' one argument object, reused.
    let hullImg = null, cityImg = null, cityFoot = null, cityFootOn = false, cityTint = 0xffffff, seaG = null, seaShape = null, seaMask = null, seaR = [], seaMargin = 0;
    const sea = { st: { n: 0, off: 0, acc: 0, d: 0, k: 0 }, next: -1, last: -1, drawn: [0, 0, 0, 0], dirty: true, draws: 0, rects: 0 };
    const seaArgs = { n: 0, off: 0, d: 0, k: 0, x0: 0, y0: 0, x1: 0, y1: 0, rx: 0, ry: 0, rw: 512, rh: 320, rects: seaR, margin: 0, lace: 0, tones: seaTones(false) };
    const SEA_MARGIN = 16;   // px drawn past the view's edges, so a small camera move needs no redraw
    const seaFrame = (t, o, lineY) => {
        if (!seaG) return;
        const on = visible;
        seaG.setVisible(on); hullImg?.setVisible(on); cityImg?.setVisible(on); cityFoot?.setVisible(on && cityFootOn);
        if (!on) { sea.next = -1; return; }
        if (cityImg) cityLight();
        let stepped = false;
        if (!reduced) {
            if (sea.next < 0 || t < sea.last || t - sea.last > 1000) sea.next = t;   // a start, a clock jump or a stall
            sea.last = t;
            for (let c = 0; c < 32 && t >= sea.next; c++) { sea.next += seaAdvance(sea.st, seaSpeed(sea.next)); stepped = true; }
            if (t >= sea.next) sea.next = t;
        }
        const wv = cam()?.worldView, D = sea.drawn;
        let x0, y0, x1, y1;
        if (wv && wv.width > 0) { x0 = wv.x; y0 = wv.y; x1 = wv.x + wv.width; y1 = wv.y + wv.height; }
        else {   // no camera view (tests): the fight's framing round the picture
            const { viewW, viewH } = viewSize(), cx = o.x + (cfg.pictureX ?? 256);
            x0 = cx - viewW / 2; x1 = cx + viewW / 2; y0 = lineY - SCENERY.framing.lineY; y1 = y0 + viewH;
        }
        const out = x0 < D[0] || y0 < D[1] || x1 > D[2] || y1 > D[3];
        if (!stepped && !out && !sea.dirty) return;
        sea.dirty = false;
        D[0] = Math.floor(x0) - SEA_MARGIN; D[1] = Math.floor(y0) - SEA_MARGIN; D[2] = Math.ceil(x1) + SEA_MARGIN; D[3] = Math.ceil(y1) + SEA_MARGIN;
        const A = seaArgs, S = sea.st;
        A.n = S.n; A.off = S.off; A.d = S.d; A.k = S.k; A.x0 = D[0]; A.y0 = D[1]; A.x1 = D[2]; A.y1 = D[3];
        A.rx = o.x; A.ry = o.y; A.rects = seaR; A.margin = seaMargin; A.tones = seaTones(!!hullImg);
        // The lace past the picture's edges: always with no hull sheet (main's picture paints its wake to the edges).
        A.lace = hullImg ? 0 : 1;
        seaG.clear();
        sea.rects = drawSeaMarks(seaG, A);
        sea.draws++;
    };
    const wakeFrame = (t) => {
        if (!wakeImg) return;
        const a = visible ? Math.round(20 * seaSpeed(t) / FLOW.vmax) / 20 : 0;
        if (a === wakeA) return;
        wakeA = a;
        for (const n of [wakeImg, wakeG]) { n.setVisible(a > 0); if (a > 0) n.setAlpha(a); }
    };
    /** The city's tint: the room's ambient as the lighting system last drew it (white with no lighting), set on change. */
    const cityLight = () => {
        let a = 0xffffff;
        try { const d = window.lightingSystem?.rooms?.get?.(cfg.room)?.drawAmbient; if (Number.isFinite(d)) a = d; } catch (e) { /* none */ }
        if (a === cityTint) return;
        cityTint = a; cityImg.setTint(a);
    };
    /** The room's lit extension in the lighting system (none in a room without lighting); null clears it. */
    const lightExt = (ext) => { try { window.lightingSystem?.setRoomExtension?.(cfg.room, ext); } catch (e) { /* none */ } };
    /** The camera's view in game px (all of it has to be painted). */
    const viewSize = () => {
        const c = cam(), zoom = c?.zoom > 0 ? c.zoom : 1;
        return { viewW: c?.worldView?.width || (c?.width ?? 844) / zoom, viewH: c?.worldView?.height || (c?.height ?? 390) / zoom };
    };
    /** One half of the gate, drawn at rest height with its inner edge at `inner`: pillar and lintel stub. */
    const drawHalf = (h, inner, reach, cx, lineY, short = 0, edges = null) => {
        const [gL, gR] = gate(cx), left = h.side < 0;
        h.inner = inner; h.reach = reach; h.short = short;
        h.g.clear();
        // The stone runs on to the view's edge (+96: a half may wait two frames of the gate closing before a redraw),
        // shaded on the gate's own width, so it goes into the dark instead of stopping at a hard edge.
        const fadeW = SCENERY.pillar.width + (left ? inner - gL : gR - inner);
        const width = edges ? Math.max(fadeW, (left ? inner - edges.L : edges.R - inner) + 96) : fadeW;
        drawPillar(h.g, { innerX: inner, baseY: lineY, side: h.side, width, fadeW, seed: left ? 0 : 17,
            ...(short ? { height: short, look: SCENERY.pillar.height } : {}) });
        drawLintel(h.g, { innerX: inner, baseY: lineY, side: h.side, seed: left ? 3 : 29, reachMax: reach });
    };
    /**
     * Sky and sea (redrawn only when the room moves or the view outgrows them), and the gate: pillars and lintel stubs
     * with inner edges at iL/iR (they close in beat 3), sunk by `sink` px and cut off at the waterline, or nothing once
     * the gate is gone. While the gate closes one half a frame is redrawn (its blocks change at the outer end); the
     * other is moved to its inner edge and redrawn the next frame.
     */
    const drawScenery = (o, cx, lineY, { iL, iR, sink = 0, gone = false, short = 0 }) => {
        world.setVisible(visible);
        for (const h of stone) h.g.setVisible(visible && !gone);
        // The mask is on only while the shown gate is part sunk: hidden, gone or whole, nothing is left masked.
        const masked = visible && !gone && sink > 0;
        if (sinkMask && masked !== sunk) {
            sunk = masked;
            for (const h of stone) { if (sunk) h.g.setMask(sinkMask); else h.g.clearMask(); }
        }
        if (gone) {   // under: nothing kept, so a replay or a return draws the gate whole and in place
            for (const h of stone) if (h.inner !== null) { h.g.clear(); h.g.setPosition(0, 0); h.inner = null; h.short = 0; }
        }
        if (!visible) return;
        const m = room()?.map, rw = m?.widthInPixels ?? 512, rh = m?.heightInPixels ?? 320;
        const { viewW, viewH } = viewSize();
        const edges = worldEdges({ lineY, rx: o.x, ry: o.y, rw, rh, viewW, viewH });
        // The other rooms as they are now (a room loads when it is near): the world is never painted over one below.
        const rooms = Object.entries(window.rooms || {}).filter(([id, r]) => id !== cfg.room && r?.position && r?.map?.widthInPixels > 0)
            .map(([, r]) => ({ x: r.position.x, y: r.position.y, w: r.map.widthInPixels, h: r.map.heightInPixels || 0 }));
        const wk = `${o.x},${o.y},${cx},${lineY},${edges.L},${edges.R},${edges.T},${edges.B},${rooms.map((r) => `${r.x}:${r.y}:${r.w}:${r.h}`).join(';')}`;
        if (wk !== worldKey) {
            worldKey = wk; world.clear();
            ensureWake();
            if (wakeG) { wakeG.clear(); wakeImg.setPosition(o.x, o.y); }
            hullImg?.setPosition(o.x, o.y);
            cityImg?.setPosition(cx + SCENERY.city.dx, lineY - SCENERY.city.h);
            if (cityFoot) {   // the city's px inside the room's rect
                const ux = cx + SCENERY.city.dx, uy = lineY - SCENERY.city.h;
                const x0 = Math.max(0, o.x - ux), y0 = Math.max(0, o.y - uy);
                const x1 = Math.min(SCENERY.city.w, o.x + rw - ux), y1 = Math.min(SCENERY.city.h, o.y + rh - uy);
                cityFootOn = x1 > x0 && y1 > y0;
                cityFoot.setPosition(ux, uy);
                if (cityFootOn) cityFoot.setCrop(x0, y0, x1 - x0, y1 - y0);
                cityFoot.setVisible(cityFootOn);
            }
            drawWorld(world, { cx, lineY, rx: o.x, ry: o.y, rw, rh, viewW, viewH, rooms, hull: !!hullImg });
            seaArgs.rw = rw; seaArgs.rh = rh;
            // Where the sea's marks may show (also their mask): up to the hull under the sheet, else clear of it.
            seaMargin = hullImg ? 0 : SEA_RUN.hullMargin;
            // With no sheet the marks also keep off the picture's own painted spray and wake (SCENERY.wake); the foam
            // by the hull may still show over that painted wake (seaFoamRects, in the mask only).
            seaR = seaRects({ lineY, rx: o.x, ry: o.y, rw, rh, viewW, viewH, rooms, margin: seaMargin, wake: !hullImg });
            if (seaShape) {
                seaShape.clear(); seaShape.fillStyle(0xffffff, 1);
                for (const r of seaR) seaShape.fillRect(r[0], r[1], r[2], r[3]);
                if (!hullImg) for (const r of seaFoamRects({ rx: o.x, ry: o.y, rh, margin: seaMargin })) seaShape.fillRect(r[0], r[1], r[2], r[3]);
                // The lace starts at the picture's edges (seaRects keeps a margin there).
                for (const r of seaWakeRects({ rx: o.x, ry: o.y, rw, rh })) seaShape.fillRect(r[0], r[1], r[2], r[3]);
            }
            sea.dirty = true;
            // The painted sea and deck take the room's light (from the waterline down), and the room's south, east
            // and west lose their wall bands, so the picture meets the painted world with no seam or band.
            // Nothing above the line: the city is tinted to the same ambient instead (cityLight), so its foot meets
            // the lit sea with no step at the horizon and no light step crosses him or the stone.
            const lit = [{ x: edges.L, y: lineY, w: edges.R - edges.L, h: edges.B - lineY }];
            lightExt({ rects: lit, open: ['south', 'east', 'west'] });
        }
        if (gone) return;
        const sk = `${cx},${lineY},${edges.L},${edges.R}`;
        if (sk !== stoneKey) {
            stoneKey = sk;
            for (const h of stone) h.inner = null;
            if (sinkShape) { sinkShape.clear(); sinkShape.fillStyle(0xffffff, 1); sinkShape.fillRect(cx - 4000, lineY - 4000, 8000, 4000); }
        }
        const reach = Math.min(200, (iR - iL) / 2);   // 200: past the longest course, so it only matters near shut
        let spent = false;
        for (let j = 0; j < 2; j++) {
            const i = (turn + j) % 2, h = stone[i], inner = i ? iR : iL;
            // A half never drawn, or far from where it was drawn (a cut, or the ending starting over), can't wait.
            // The short pillar shows the same rows on screen, so it may wait a frame, but not once the gate sinks.
            const must = h.inner === null || Math.abs(inner - h.inner) > 96 || (sink > 0 && h.short !== short);   // 96: past two frames of closing, even at 20 fps
            if ((h.inner !== inner || h.reach !== reach || h.short !== short) && (must || !spent)) {
                drawHalf(h, inner, reach, cx, lineY, short, edges);
                if (!must) { spent = true; turn = 1 - i; }
            }
            h.g.setPosition(inner - h.inner, sink);
        }
    };
    /** A thin stream of ichor from (x, y0) to y1 that wanders a pixel pair, breaks up near its end, with a lit drop crawling down. */
    const drip = (x, y0, y1, t, i) => {
        const h = Math.round((y1 - y0) / 2) * 2;
        if (h <= 0) return;
        let xx = x;
        for (let y = 0; y < h; y += 2) {
            if (y % 8 === 0 && y > 0) xx = x + 2 * (hash(i, y) > 0.72 ? 1 : 0);
            if (y > h * 0.7 && hash(i * 7 + y, 72) > 0.5) continue;    // breaks up into drops near the end
            g.fillStyle(y < 4 ? C.ichorLit : C.ichor, 1); g.fillRect(xx, y0 + y, 2, 2);
        }
        if (!reduced) { const k = (t / 1300 + hash(i, 71)) % 1; g.fillStyle(C.ichorLit, 1); g.fillRect(x, y0 + Math.round(k * h / 2) * 2, 2, 2); }
    };
    /** Hit 1: ichor runs from the stump's cut while it is above the water. */
    const drawStump = (left, top, lineY, t) => {
        const st = PICTURE.stump, y = top + st.y;
        if (y >= lineY - 2) return;
        g.fillStyle(C.ichorLit, 1); g.fillRect(left + st.x0 + 8, y - 2, 6, 2); g.fillRect(left + st.x0 + 18, y - 2, 2, 2);
        drip(left + st.x0 + 10, y, lineY - 2, t, 10);
        g.fillStyle(C.ichor, 1);   // spatter beside the stream
        for (let i = 0; i < 6; i++) { const yy = y + 4 + 2 * Math.floor(hash(i, 74) * (lineY - y - 6) / 2); if (yy < lineY - 2) g.fillRect(left + st.x0 + 4 + 2 * Math.floor(hash(i, 75) * 8), yy, 2, 2); }
    };
    /** Hit 1, from then on: the torn piece bobs at the waterline left of the bow in a slick of ichor. */
    const drawChunk = (cx, lineY, t) => {
        const on = visible && dmg >= 1 && beatN === 0 && state !== 'idle';
        chunk?.setVisible(on);
        bits.clear();
        if (!on) return;
        const P = PICTURE.chunk, x = cx + P.at, wl = lineY + P.below;   // its own waterline, on the open sea
        const bob = reduced ? 0 : Math.round(Math.sin(t / 260) + 1);   // 0..2 px
        const above = Math.max(0, Math.min(P.h, 14 + bob));
        // The slick first: dithered ichor spreading behind it on the water.
        for (let i = 0; i < 24; i++) {
            const dx = Math.round(((hash(i, 81) - 0.75) * 70) / 2) * 2, dy = 2 * Math.floor(hash(i, 82) * 5) - 4;
            g.fillStyle(hash(i, 83) > 0.75 ? C.ichorLit : C.ichor, 0.85);
            g.fillRect(x + 24 + dx, wl + dy, 2 + 2 * Math.floor(hash(i, 84) * 3), 2);
        }
        if (chunk) { chunk.setPosition(x - P.x, wl - above - P.y); chunk.setCrop(P.x, P.y, P.w, above); }
        else { g.fillStyle(C.tentacle, 1); g.fillRect(x + 18, wl - above, 26, above); }
        // Wet light along its top, the torn end red and weeping at the water, broken foam round it.
        const ox = x - P.x, oy = wl - above - P.y;
        bits.fillStyle(C.wet, 1);
        for (const [rx, ry, w] of P.rim) if (ry < P.y + above - 2) bits.fillRect(ox + rx, oy + ry, w, 2);
        bits.fillStyle(C.flesh, 1); bits.fillRect(x + 14, wl - 6, 4, 4); bits.fillRect(x + 16, wl - 8, 4, 2);
        bits.fillStyle(C.fleshDark, 1); bits.fillRect(x + 18, wl - 4, 2, 2);
        bits.fillStyle(C.ichorLit, 1); bits.fillRect(x + 12, wl - 2, 8, 2);
        g.fillStyle(C.foam, 0.8);
        for (let k = 0; k < 7; k++) if (hash(k, 85 + (reduced ? 0 : Math.floor(t / 400) % 3)) > 0.35) g.fillRect(x + 18 + k * 4, wl, 2, 2);
    };

    // ---- the ending ------------------------------------------------------------------------------------------------
    // Beat 1 cuts his picture into strips of E.strip rows, each in two halves either side of a jagged cut. Made the
    // first time beat 1 is drawn, one image per layer, strip and half that has any of the layer's pixels, then reused.
    const E = SCENERY.ending, M = SCENERY.mist;
    let strips = null;
    const makeStrips = () => {
        strips = [];
        for (const k of PICTURE.layers) {
            if (!layers[k]) continue;
            const [bx0, by0, bx1, by1] = PICTURE.bbox[k];
            for (let j = 0; j * E.strip < PICTURE.h; j++) {
                const y0 = j * E.strip, c = cutX(j);
                if (y0 >= by1 || y0 + E.strip <= by0) continue;
                for (const side of [-1, 1]) {
                    if (side < 0 ? bx0 >= c : bx1 <= c) continue;
                    const img = put(scene.add.image(0, 0, PICTURE.texturePrefix + k).setOrigin(0, 0)).setVisible(false);
                    strips.push({ img, k, j, side, y0, c });
                }
            }
        }
    };
    const hideStrips = () => { if (strips) for (const s of strips) s.img.setVisible(false); };
    // Shakes, once each at their point in a beat (none under reduced motion): [beat, k, ms, intensity].
    // Beat 3 (5 s): the pillars start to grind (1120 ms), shut (2100 ms), start to sink (2600 ms).
    const CUES = [[1, 0.1, 260, 0.006], [2, 0.05, 700, 0.003], [3, 0.224, 500, 0.004], [3, 0.42, 300, 0.006], [3, 0.52, 900, 0.003]];
    let cuesFor = -1, cuesDone = new Set();
    const cues = (n, k) => {
        if (endAt !== cuesFor) { cuesFor = endAt; cuesDone = new Set(); }
        if (reduced || !visible) return;
        CUES.forEach(([b, at, ms, i], ix) => {
            if (cuesDone.has(ix) || (n < b) || (n === b && k < at)) return;
            cuesDone.add(ix);
            if (n === b) { try { scene.cameras.main.shake(ms, i); } catch (e) { /* none */ } }   // skipped beats do not shake late
        });
    };
    const fogClumps = [];
    let mistTick = 0, mistAt0 = null;
    // The fog is worked out every other frame and left as it is between (it creeps slowly); a new beat or a moved view
    // works it out at once. True when this frame drew it.
    const puffs = (n, k, cx, lineY, rows, count = M.count) => {
        const key = `${n}:${cx}:${lineY}`;
        if ((mistTick++ & 1) && key === mistAt0) return false;
        mistAt0 = key;
        fogClumps.length = 0;
        for (let i = 0; i < count; i++) { const p = mistAt(i, n, k, rows); if (p) fogClumps.push(p); }
        fog.clear();
        drawMist(fog, cx, lineY, fogClumps, { phase: reduced ? 0 : Math.floor(now() / 140) });
        return true;
    };
    const clearFog = () => { if (mistAt0 !== null) { mistAt0 = null; fog.clear(); } };
    const chips = (k, gL, gR, lineY) => {
        const S = SCENERY.stone;
        for (let i = 0; i < M.dust; i++) {
            const d = dustAt(i, k);
            if (!d || lineY + d.y >= lineY) continue;
            deck.fillStyle(d.dust ? S.wet : S.lit, d.dust ? 0.8 : 1);   // light against the dark stone and the black
            deck.fillRect((d.side < 0 ? gL : gR) + d.x, lineY + d.y, d.size, d.size);
        }
    };
    /** Beat 1: the bow drives through him; he splits down a jagged cut and the halves part, lean out and sink. */
    const drawBeat1 = (k, cx, lineY, left, sr, t, o) => {
        if (!strips) makeStrips();
        const top = lineY - sr;
        const cutUp = smooth(k / E.splitAt) * sr;                      // the cut's glow climbs from the water first
        for (const s of strips) {
            const hide = (s.k === 'tentacle_left' && dmg >= 1) || (s.k === 'eye_left' && dmg >= 2);
            const h = Math.min(E.strip, sr - s.y0);
            const d = halfAt(s.side, s.j, k, sr);
            const sy = top + s.y0 + d.dy, vis = Math.min(h, lineY - sy);
            if (hide || !visible || vis <= 0) { s.img.setVisible(false); continue; }
            const [x0, w] = halfCrop(s.side, s.c, d.dx, PICTURE.w);   // clipped to the gate: never past the pillars
            if (w <= 0) { s.img.setVisible(false); continue; }
            s.img.setVisible(true).setAlpha(1);
            s.img.setPosition(left + d.dx, top + d.dy);
            s.img.setCrop(x0, s.y0, w, vis);
        }
        if (!visible) return;
        // The wings' flat top, torn, on each half as it moves out from under the lintel stubs.
        for (const side of [-1, 1]) {
            const d = halfAt(side, 0, k, sr);
            const [a, w] = halfCrop(side, side < 0 ? 178 : 504, d.dx, PICTURE.w), span = side < 0 ? [Math.max(39, a), 178] : [504, Math.min(642, a + w)];
            if (d.dx !== 0 && span[1] > span[0]) maskWingTops(g, { left: left + d.dx, top: top + d.dy, lineY, spans: [span] });
        }
        // The cut: a seam of lit ichor up the middle, then raw edges on both halves, weeping.
        for (let j = 0; j * E.strip < sr; j++) {
            const y0 = j * E.strip, h = Math.min(E.strip, sr - y0), c = left + cutX(j);
            if (k < E.splitAt) {
                const from = Math.max(y0, sr - cutUp);
                for (let y = from; y < y0 + h; y += 2) { g.fillStyle(hash(j, y) > 0.4 ? C.ichorLit : C.flash, 1); g.fillRect(c - 2, top + y, 4, 2); }
                continue;
            }
            for (const side of [-1, 1]) {
                const d = halfAt(side, j, k, sr), x = c + d.dx + (side < 0 ? -2 : 0);
                for (let y = 0; y < h; y += 2) {
                    const yy = top + y0 + y + d.dy;
                    if (yy >= lineY - 2) break;
                    g.fillStyle(hash(j * 16 + y, side + 40) > 0.7 ? C.ichorLit : C.ichor, 1); g.fillRect(x, yy, 2, 2);
                    if (hash(j * 16 + y, side + 44) > 0.8) { g.fillStyle(C.fleshDark, 1); g.fillRect(x - 2 * side, yy, 2, 2); }
                }
            }
        }
        // Spurts of ichor off the cut, falling back.
        for (let i = 0; i < M.ichor; i++) {
            const p = ichorAt(i, k, sr);
            if (!p) continue;
            const j = Math.min(Math.floor(p.row / E.strip), Math.floor((sr - 1) / E.strip)), d = halfAt(p.side, j, k, sr);
            const y = top + p.row + d.dy + p.dy;
            if (y >= lineY - 2) continue;
            g.fillStyle(p.size > 2 ? C.ichorLit : C.ichor, 1); g.fillRect(left + cutX(j) + d.dx + p.dx, y, p.size, p.size);
        }
        // Heavy foam where he was, and the bow's spray thrown up as it goes through.
        const [gL, gR] = gate(cx);
        drawFoam(g, gL - 40, gR + 40, lineY, t, { reduced, alpha: 1, focusHalf: 220 });
        if (k < 0.7) {
            const bx = o.x + 256, by = o.y + 38, kk = k / 0.7;
            for (let i = 0; i < 34; i++) {
                const vy = 40 + 90 * hash(i, 91), vx = (hash(i, 92) - 0.5) * 220;
                const x = Math.round((bx + vx * kk) / 2) * 2, y = Math.round((by - vy * kk * 2 + 160 * kk * kk) / 2) * 2;
                if (y > by + 4) continue;
                g.fillStyle(hash(i, 93) > 0.5 ? SCENERY.sea.foam : SCENERY.sea.foamDim, 0.9 * (1 - kk * 0.5));
                g.fillRect(x, y, hash(i, 94) > 0.7 ? 4 : 2, 2);
            }
        }
        puffs(1, k, cx, lineY, sr);
    };
    /** Beat 2: the gateway goes black from the water up and the mist is dragged off the deck into it; dust falls. */
    const drawBeat2 = (k, cx, lineY, sr, t) => {
        if (!visible) { vault.hide(); return; }
        const [gL, gR] = gate(cx);
        const busy = puffs(2, k, cx, lineY, sr);
        vault.gate(gL, gR, lineY, smooth(k / 0.45), { glow: 0.15 + 0.6 * smooth((k - 0.3) / 0.6), hold: busy });   // brighter as the mist goes in
        vault.pool(gL, gR, lineY, 0);
        drawFoam(g, gL, gR, lineY, t, { reduced, alpha: 0.6 });
        chips(k, gL, gR, lineY);
    };
    /** Rows of the view above the waterline: the short gate is these, a shake's worth, and its crown. */
    const rowsAbove = (lineY) => {
        const m = metrics();
        let r = endingLine(framingOpts(m, true));
        const wv = cam()?.worldView;
        if (wv?.height > 0) r = Math.max(r, lineY - wv.y);
        return r;
    };
    let shortH = 0, waterH = 0;   // fixed at the shut for the rest of the beat
    /**
     * Beat 3 (5 s): he re-forms in the gateway out of the mist, low, the eye first; the pillars grind shut on the eye
     * (by 2100 ms); the shut gate stands (to 2600); it sinks (to 4100) while near-black water wells up over it; then the
     * settle: foam closing, a few green bubbles, the slick shrinking, calm. Returns the gate for drawScenery.
     */
    const drawBeat3 = (k, cx, lineY, left, sr, t) => {
        const [gL, gR] = gate(cx);
        const mx = left + E.eyeX;
        const T = k * BEAT3.ms, ko = T / 3500;   // up to the shut, the times the 3.5 s beat had (ko)
        const ck = smooth((ko - 0.3) / 0.3);   // he holds, formed, for a moment first
        const iL = Math.round((gL + (mx - gL) * ck) / 2) * 2, iR = Math.max(iL, Math.round((gR - (gR - mx) * ck) / 2) * 2);
        const shut = iR - iL <= 0;
        if (!shut) { shortH = 0; waterH = 0; }
        else if (!shortH) {
            const r = rowsAbove(lineY), h = Math.round((r + 8) / 2) * 2 + E.crownPx;
            shortH = h < SCENERY.pillar.height ? h : -1;
            waterH = Math.round(Math.min(56, 0.35 * r) / 2) * 2;
        }
        const short = shortH > 0 ? shortH : 0;
        const sp = Math.max(0, Math.min(1, (T - BEAT3.sink) / (BEAT3.gone - BEAT3.sink)));
        const sink = Math.round((short || SCENERY.pillar.height) * sp ** 1.4 / 2) * 2;   // the crown goes under at 4100
        const gone = T >= BEAT3.gone;
        // He is drawn with the main layers, cropped at the reform height; the stone (over him) closes across him.
        const top = lineY - E.reform;
        const aEye = smooth(ko / 0.06), aBody = smooth((ko - 0.1) / 0.16);
        for (const [key, img] of Object.entries(layers)) {
            const on = visible && !shut && (key === 'base' || key === 'eye_right');
            img.setVisible(on);
            if (!on) continue;
            img.setPosition(left, top); img.setCrop(0, 0, PICTURE.w, E.reform);
            img.setAlpha(key === 'eye_right' ? aEye : aBody);
        }
        if (!visible) { vault.hide(); return { iL, iR, sink, gone, short }; }
        if (shut) vault.gate(gL, gR, lineY, 0, { level: 0 });
        else {
            vault.gate(gL, gR, lineY, 1, { glow: 0.75 * (1 - smooth(ko / 0.3)) });
            if (aEye > 0) {   // his own eye (the eye_right layer) shows first in the black, with a small dim glow round it
                const e = PICTURE.eyeRight, x0 = left + e.x - 4, y0 = top + e.y - 4, x1 = left + e.x + e.w + 4, y1 = top + e.y + e.h + 4;
                g.fillStyle(C.eye, 0.16 * aEye * (1 - 0.5 * aBody));
                for (let y = y0 - (y0 & 1); y < y1; y += 2) for (let x = x0 - (x0 & 1); x < x1; x += 2) {
                    const edge = x < x0 + 4 || x >= x1 - 4 || y < y0 + 4 || y >= y1 - 4;
                    if (edge && ((x + y) >> 1) & 1 && y < lineY - 2) g.fillRect(x, y, 2, 2);
                }
            }
            // He goes to sleep: the lid comes slowly down over his eye (700 ms), shut just before the gate is.
            const lid = smooth(Math.max(0, Math.min(1, (T - (BEAT3.shut - 850)) / 700)));
            if (lid > 0 && aEye > 0) {
                const e = PICTURE.eyeRight, ecx = left + e.x + e.w / 2, ey = top + e.y - 2, eh = e.h + 4, rx = e.w / 2 + 2;
                const hwAt = (y) => { const v = (y + 1 - eh / 2) / (eh / 2); return Math.round(rx * Math.sqrt(Math.max(0, 1 - v * v)) / 2) * 2 + 2; };
                const rowsDown = Math.round(eh * lid / 2) * 2;
                for (let y = 0; y < rowsDown && ey + y < lineY - 2; y += 2) {
                    const hw = hwAt(y);
                    g.fillStyle(y < 4 ? 0x323e39 : 0x232b29, aEye); g.fillRect(Math.round(ecx - hw), ey + y, hw * 2, 2);
                }
                if (rowsDown > 0 && rowsDown < eh && ey + rowsDown < lineY - 2) { const hw = hwAt(rowsDown); g.fillStyle(0x13110f, aEye); g.fillRect(Math.round(ecx - hw), ey + rowsDown, hw * 2, 2); }   // the lid's edge
                else if (rowsDown >= eh) { g.fillStyle(0x13110f, aEye); g.fillRect(Math.round(ecx - rx), ey + Math.round(eh / 2 / 2) * 2, rx * 2, 2); }   // shut: a dark line where it closed
            }
            drawFoam(g, iL, iR, lineY, t, { reduced, alpha: 0.8 });
        }
        // Near-black water wells up over the stone as it sinks, and lies on the sea as a slick that shrinks to where he
        // went down; the old dithered pool stays off (nothing hatched under the line).
        const W = SCENERY.pillar.width, wx0 = gL - W - 24, wx1 = gR + W + 24, q = Math.max(0, (T - BEAT3.gone) / (BEAT3.ms - BEAT3.gone));
        vault.pool(gL - W, gR + W, lineY, 0);
        if (sp > 0 && q < 1) {
            const sq = smooth(q), mid = (wx0 + wx1) / 2 + (mx - (wx0 + wx1) / 2) * sq;
            drawSinkWater(deck, wx0, wx1, lineY, sp, waterH, t, { reduced, slick: 1 - sq, mid });
        }
        drawFoamRing(deck, mx, lineY, (T - 3900) / 1100, { reduced });
        drawBubbles(deck, mx, lineY, q, { reduced });
        puffs(3, Math.min(1, ko), cx, lineY, sr);
        if (ko > 0.3 && ko < 0.7) chips((ko - 0.3) / 0.4, iL, iR, lineY);
        return { iL, iR, sink, gone, short };
    };

    const draw = () => {
        if (destroyed) return;
        rebase();
        if (visible) frame();
        const o = origin();
        const cx = Math.round(o.x + cfg.pictureX), lineY = Math.round(o.y + cfg.waterlineY);
        const left = cx - PICTURE.w / 2;
        const t = now();
        const e = ending(), n = e?.n ?? 0;
        const k = n >= 1 && n <= 3 ? (reduced ? stillK(n, e.k) : e.k) : 0;
        cues(n, k);
        g.clear(); deck.clear();
        if (n !== 2 && n !== 3) vault.hide();
        if (!visible || n < 1 || n > 3) clearFog();
        const [gL, gR] = gate(cx);
        // His height when the ship hit him (a reload into the ending has none: the high pose).
        const sr = cropRows(rows >= 200 ? rows : cfg.heights?.high ?? 310);
        if (n === 1) { for (const img of Object.values(layers)) img.setVisible(false); drawBeat1(k, cx, lineY, left, sr, t, o); }
        else hideStrips();
        if (n === 2) { for (const img of Object.values(layers)) img.setVisible(false); drawBeat2(k, cx, lineY, sr, t); }
        let gateNow = { iL: gL, iR: gR };
        if (n === 3) gateNow = drawBeat3(k, cx, lineY, left, sr, t);
        if (n === 4) for (const img of Object.values(layers)) img.setVisible(false);   // calm: sky and sea only
        if (n === 0) drawFight(cx, lineY, left, t, o);
        drawChunk(cx, lineY, t);
        if (!reduced && hitFlashAt >= 0 && t - hitFlashAt < 120) { g.fillStyle(C.flash, 0.7); g.fillRect(cx - 400, lineY - 400, 800, 400); }
        drawScenery(o, cx, lineY, { ...gateNow, gone: n === 4 || gateNow.gone });
        seaFrame(t, o, lineY);
        wakeFrame(t);

        limb.clear();
        impacts = impacts.filter((im) => t - im.at < IMPACT.goneMs);
        if (impacts.length || slams.size) limb.setDepth((window.player?.depth ?? d0 + 0.0004) + 1);   // over the player it lands on
        for (const [s, rec] of slams) drawSlamWarn(s, Math.min(1, (t - rec.at) / (cfg.ms?.slamWarn ?? 1500)), o);
        for (const im of impacts) drawImpact(im.s, t - im.at, o);
        horns = horns.filter((h) => t - h.at < 500);
        if (!reduced) for (const h of horns) { deck.lineStyle(2, C.foam, 1 - (t - h.at) / 500); deck.strokeCircle(h.x, h.y, 10 + (t - h.at) / 10); }
    };

    // ---- the slam: a limb's shadow reaching in from the nearer rail, then the limb itself ------------------------
    // Hit area: the fight's square, slam.size px, centred on the mark. The mark itself is always covered; at the end of
    // the warning and on impact the limb and its shadow cover about three quarters of the square, its corners stay bare.
    // The arm's shadow from the rail is paler: the arm is high over the deck there and nothing lands under it.
    const CLUB = { a: 1.6, b: 1.3 };
    const half = () => (cfg.slam?.size ?? 64) / 2;
    const even = (v) => Math.round(v / 2) * 2;
    const railX = (s, o) => {
        const P = SCENERY.rail, W = room()?.map?.widthInPixels ?? 512, y = s.y - o.y;
        let x = P[P.length - 1][1];
        if (y <= P[0][0]) x = P[0][1];
        else for (let i = 1; i < P.length; i++) if (y <= P[i][0]) { const [y0, x0] = P[i - 1], [y1, x1] = P[i]; x = x0 + (x1 - x0) * (y - y0) / (y1 - y0); break; }
        return even(s.side === 'port' ? o.x + x : o.x + W - x);
    };
    const ellHw = (a, b, yy) => { const v = Math.abs(yy) / b; return v >= 1 ? 0 : a * Math.sqrt(1 - v * v); };
    const armY = (s, x) => s.y + even(6 * Math.sin((x - s.x) / 30 + (s.x % 7)));   // a slow wave along the arm
    const T = { outline: 0x13110f, dark: 0x2b3534, body: 0x445046, lit: 0x697664, shine: 0x7a8370, sucker: 0xafb6a0 };
    const clubSpans = (cx, cy, a, b) => {
        const out = [];
        cy = even(cy);
        for (let yy = -Math.ceil(b / 2) * 2; yy < b; yy += 2) { const hw = even(ellHw(a, b, yy + 1)); if (hw > 0) out.push([cy + yy, cx - hw, cx + hw]); }
        return out;
    };

    /** The rail-to-mark distance along the arm (at least 30: a mark right by the rail still gets an arm). */
    const armLen = (s, o) => Math.max(30, (even(s.x) - railX(s, o)) * (s.side === 'port' ? 1 : -1));
    const warnMs = () => cfg.ms?.slamWarn ?? 1500;
    /**
     * The limb's pose, ms from the start of the warning (negative: not yet; past warnMs: the impact): the tip curls up
     * over the rail and grows, rears up over the rail in the last REAR ms, then comes down onto the mark in four held
     * steps (two before the hit, two after it, down by IMPACT.dropMs). { pts, sucker } or null.
     */
    const REAR = { from: 300, top: 160, down: 100 };
    const poseAt = (s, o, ms) => {
        const L = armLen(s, o), W = warnMs(), lie = lyingPose(L);
        if (reduced) return ms < W ? { pts: raisedPose(L, 60), sucker: -1 } : { pts: lie, sucker: 1 };
        if (ms < W - REAR.from) return { pts: raisedPose(L, 30 + 22 * Math.max(0, ms) / (W - REAR.from)), sucker: -1 };
        if (ms < W - REAR.top) return { pts: raisedPose(L, 52 + 48 * smooth((ms - (W - REAR.from)) / (REAR.from - REAR.top))), sucker: -1 };
        if (ms < W - REAR.down) return { pts: raisedPose(L, 100), sucker: -1 };
        const steps = [W - REAR.down, W - REAR.down / 2, W, W + IMPACT.dropMs / 2, W + IMPACT.dropMs];
        const p = [0.22, 0.48, 0.74, 0.92, 1][steps.filter((x) => ms >= x).length - 1];
        return { pts: p >= 1 ? lie : lerpPose(raisedPose(L, 100), lie, p), sucker: p >= 0.48 ? 1 : -1 };
    };
    const TK = { o: T.outline, d: T.dark, b: T.body, l: T.lit, h: T.shine, s: T.sucker };
    /** Paints a rasterised limb on gr at the slam's mark (mirrored on starboard), suckers along one edge. */
    const paintLimb = (gr, s, samples, sucker, alpha = 1) => {
        const R = rasterTentacle(samples);
        if (!R) return null;
        const dir = s.side === 'port' ? 1 : -1, x0 = even(s.x), y0 = even(s.y);
        const extra = new Map();   // sucker cells: pale rim, dark centre
        let next = 6;
        samples.forEach((p, i) => {
            if (p.s < next || p.r < 4) return;
            next = p.s + Math.max(6, p.r * 0.85);
            const rs = Math.max(2, p.r * 0.3), k = sucker * p.r * 0.58;
            const cu = p.u + p.tv * k, cv = p.v - p.tu * k;
            for (let y = Math.floor((cv - rs - R.v0) / 2); y <= Math.ceil((cv + rs - R.v0) / 2); y++) for (let x = Math.floor((cu - rs - R.u0) / 2); x <= Math.ceil((cu + rs - R.u0) / 2); x++) {
                if (x < 0 || y < 0 || x >= R.cols || y >= R.rows) continue;
                const j = y * R.cols + x;
                if (!R.inner[j] || Math.abs(R.owner[j] - i) > 8) continue;
                const q = Math.hypot(R.u0 + x * 2 + 1 - cu, R.v0 + y * 2 + 1 - cv);
                if (q <= rs + 0.5) extra.set(j, q < 1.5 && rs >= 3 ? 'b' : 's');
            }
        });
        const runs = rasterRuns(R, (j) => {
            if (R.owner[j] < 0) return null;
            if (!R.inner[j]) return 'o';
            if (extra.has(j)) return extra.get(j);
            const q = R.side[j] * sucker;
            return q > 0.55 ? 'd' : q > 0.18 ? 'b' : q > -0.2 ? 'l' : q > -0.55 ? 'h' : q > -0.85 ? 'l' : 'b';
        });
        for (const [v, u, w, key] of runs) { gr.fillStyle(TK[key], alpha); gr.fillRect(dir > 0 ? x0 + u : x0 - u - w, y0 + v, w, 2); }
        return R;
    };
    /** The limb's silhouette as translucent rows (its shadow on the deck); alphaOf(sample, u, v) per cell. */
    const paintShadow = (gr, s, samples, alphaOf, dy = 0) => {
        const R = rasterTentacle(samples);
        if (!R) return;
        const dir = s.side === 'port' ? 1 : -1, x0 = even(s.x), y0 = even(s.y) + dy;
        const runs = rasterRuns(R, (j) => (R.owner[j] < 0 ? null : alphaOf(samples[R.owner[j]], R.u0 + (j % R.cols) * 2 + 1, R.v0 + Math.floor(j / R.cols) * 2 + 1)));
        for (const [v, u, w, a] of runs) { if (a <= 0) continue; gr.fillStyle(C.shadow, a); gr.fillRect(dir > 0 ? x0 + u : x0 - u - w, y0 + v, w, 2); }
    };
    /** Where the limb will land: its shadow, the lying shape, darkest round the mark (END.u x END.v half-size). */
    const END = { u: 36, v: 34 };
    const landShadow = (s, o, sz, aArm, aEnd, reach = 1) => {
        const L = armLen(s, o), sm = tentacleSamples(lyingPose(L), { widthK: sz });
        const sRail = sm.find((p) => p.u >= -L)?.s ?? 0, sMark = sm.find((p) => p.u >= -END.u)?.s ?? 0;
        paintShadow(deck, s, sm, (p, u, v) => ((u / END.u) ** 4 + (v / END.v) ** 4 <= 1 ? aEnd
            : p.s < sRail ? 0 : p.s <= sRail + (sMark - sRail) * reach ? aArm : 0));
    };

    /** The warning, kk 0..1: the limb's shadow where it will land, and the limb itself curling up over the rail. */
    const drawSlamWarn = (s, kk, o) => {
        const sz = 0.55 + 0.45 * kk;
        landShadow(s, o, sz, 0.12 + 0.14 * kk, 0.3 + 0.34 * kk, reduced ? 1 : Math.min(1, kk / 0.45));
        const pose = poseAt(s, o, kk * warnMs());
        if (pose) paintLimb(limb, s, tentacleSamples(pose.pts), pose.sucker);
    };

    /**
     * The impact, el ms after the slam: the limb comes down onto the mark (IMPACT.dropMs), lies there with water and
     * deck spray (to lieTo), then slides back over the rail along its own length (to dragTo). Reduced motion: it lies
     * there, whole, to dragTo and goes, without sliding; no spray.
     */
    const drawImpact = (s, el, o) => {
        const h = half(), rx = railX(s, o);
        const x0 = even(s.x), y0 = even(s.y);
        if (reduced && el > IMPACT.dragTo) return;
        const lift = reduced || el >= IMPACT.dropMs ? 0 : 1;
        const back = reduced ? 0 : smooth(Math.max(0, Math.min(1, (el - IMPACT.lieTo) / (IMPACT.dragTo - IMPACT.lieTo))));
        const ca = h * CLUB.a;
        if (lift > 0) landShadow(s, o, 1, 0.26, 0.64);   // its shadow as it comes down
        else paintShadow(deck, s, tentacleSamples(lyingPose(armLen(s, o)), { retract: back }), () => 0.35, 4);   // lying: a contact shadow
        if (back > 0) {   // the wet deck where it lay
            const sm = tentacleSamples(lyingPose(armLen(s, o)));
            const R = rasterTentacle(sm, { outline: 0 }), dir = s.side === 'port' ? 1 : -1;
            deck.fillStyle(C.wet, 0.22 * (1 - back));
            for (const [v, u, w] of rasterRuns(R, (j) => (R.owner[j] < 0 ? null : 1))) deck.fillRect(dir > 0 ? x0 + u : x0 - u - w, y0 + v, w, 2);
        }
        const pose = poseAt(s, o, warnMs() + el);
        paintLimb(limb, s, tentacleSamples(pose.pts, { retract: back * 0.9 }), pose.sucker);
        // white water where it comes up out of the sea
        if (!reduced) { const dir = s.side === 'port' ? 1 : -1; limb.fillStyle(C.foam, 0.85); for (let i = 0; i < 8; i++) limb.fillRect(even(rx - dir * 30 + (hash(i + s.y, 75) - 0.5) * 14), even(y0 + 4 + (hash(i + s.x, 76) - 0.5) * 24), 4, 2); }
        // spray: water thrown out from under the club and at the rail where the arm crosses, arcing out as it fades
        if (reduced || lift > 0) return;
        const se = el - IMPACT.dropMs, life = 560;
        if (se > life) return;
        const k = se / life;
        for (let i = 0; i < 40; i++) {
            const an = hash(i + s.x, 71) * Math.PI * 2, sp = 0.4 + hash(i + s.y, 72);
            const atRail = i >= 30;
            const bx = atRail ? rx : x0, by = atRail ? armY(s, rx) : y0;
            const dist = (atRail ? 12 : ca * 0.85) + 56 * sp * Math.sqrt(k);
            const px = even(bx + Math.cos(an) * dist * (atRail ? 0.6 : 1)), py = even(by + Math.sin(an) * dist * 0.7 - 80 * sp * k * (1 - k));
            limb.fillStyle(hash(i, 73) > 0.4 ? C.foam : C.wet, 0.95 * (1 - k * k));
            const big = hash(i, 74) > 0.6;
            limb.fillRect(px, py, big ? 4 : 2, big ? 4 : 2);
        }
        if (k < 0.5) { deck.fillStyle(C.foam, 0.5 * (1 - 2 * k)); for (const [yy, a, b] of clubSpans(x0, y0, h * CLUB.a + 6, h * CLUB.b + 6)) { deck.fillRect(a, yy, 4, 2); deck.fillRect(b - 4, yy, 4, 2); } }
    };

    /** The fight itself: his picture at its height, damage, recoil drops, foam, the bow spray. */
    const drawFight = (cx, lineY, left, t, o) => {
        const r = cropRows(rows);
        const top = lineY - r;
        for (const [k, img] of Object.entries(layers)) {
            let show = visible && r > 0;
            if (k === 'tentacle_left' && dmg >= 1) show = false;   // hit 1 tears it away
            if (k === 'eye_left' && dmg >= 2) show = false;        // hit 2 puts it out
            img.setVisible(show);
            if (!show) continue;
            img.setPosition(left, top);
            img.setCrop(0, 0, PICTURE.w, r);
            img.setAlpha(1);
            if (k === 'eye_right') img.setAlpha(state === 'sinking' ? 0.5 : (t - recoilAt < 600 ? 1 : 0.9));
        }
        if (visible && r > 0) {
            if (flat) {
                g.fillStyle(C.silhouette, 1);
                g.fillEllipse(cx, top + 140, 260, 280);
                g.fillRect(cx - 344, Math.max(top + 120, lineY - r), 688, Math.max(0, lineY - Math.max(top + 120, lineY - r)));
                const eye = (e, on) => { if (!on) return; const y = top + e.y; if (y + e.h < lineY) { g.fillStyle(C.eye, 1); g.fillRect(left + e.x, y, e.w, e.h); } };
                eye(PICTURE.eyeLeft, dmg < 2);
                eye(PICTURE.eyeRight, true);
            }
            maskWingTops(g, { left, top, lineY });
            if (dmg >= 1) drawStump(left, top, lineY, t);
            if (dmg >= 2) {   // the left eye is dark (the base picture's socket) and weeps ichor; the right one flares
                for (const [i, [x, y0, len]] of PICTURE.tears.entries()) drip(left + x, top + y0, Math.min(top + y0 + len, lineY - 2), t, i);
                if (t - recoilAt < 900) { const e = PICTURE.eyeRight; g.fillStyle(C.eye, 0.6); g.fillRect(left + e.x - 3, top + e.y - 3, e.w + 6, e.h + 6); }
            }
            // In the recoil, water runs off him in drops that fall back to the sea.
            if (!reduced && state === 'recoil' && t - recoilAt < 2500) {
                const S = SCENERY.sea, el = t - recoilAt, reach = Math.max(0, Math.min(220, r - 40));
                for (let i = 0; i < 28; i++) {
                    const P = 700 + 400 * hash(i, 62), kk = ((el + hash(i, 63) * P) % P) / P;
                    const h0 = 30 + hash(i, 64) * reach;
                    const x = Math.round((cx + (hash(i, 61) - 0.5) * 340) / 2) * 2;
                    const y = Math.round((lineY - h0 + h0 * kk * kk) / 2) * 2;
                    g.fillStyle(hash(i, 65) > 0.6 ? S.foam : S.foamDim, 0.85);
                    g.fillRect(x, y, 2, hash(i, 66) > 0.5 ? 4 : 2);
                }
            }
        }
        // Broken foam along the water between the pillars, never more than 4 px tall (the low eyes sit 8 px above it).
        if (visible) { const [fL, fR] = gate(cx); drawFoam(g, fL, fR, lineY, t, { reduced, up: Math.min(1, r / 40) }); }
        if (runningUp && !reduced) {   // spray at the bow
            g.fillStyle(C.foam, 0.9);
            const bx = o.x + 256, by = o.y + 38;
            for (let i = 0; i < 10; i++) { const a = (t / 40 + i * 37) % 40; g.fillRect(bx - 20 + ((i * 13) % 40), by - a / 2, 2, 2); }
        }
    };

    const onUpdate = () => { try { draw(); } catch (e) { console.warn('[cthulhu-view] draw failed:', e); } };
    scene.events?.on?.('update', onUpdate);

    const closeRise = () => { if (riseLayer) { riseLayer.destroy(true); riseLayer = null; } };

    return {
        reducedMotion: reduced,
        /** The waterline's y on screen (game px from the top of the view), or null while hidden. */
        screenLine() {
            const wv = cam()?.worldView;
            if (!visible || !wv) return null;
            return Math.round(origin().y + (cfg.waterlineY ?? 24) - wv.y);
        },
        setVisible(v) {
            visible = !!v;
            if (visible) frameOn(); else { frameOff(); slams.clear(); impacts = []; limb.clear(); closeRise(); lightExt(null); worldKey = ''; flowReset(); }
            draw();
        },
        setState(s) { state = s; },
        wheelFraming(on) { setLock(on); },
        setHeight(r) { rows = r; },
        damage(n) { dmg = Math.max(0, Math.min(2, n | 0)); },
        recoil() { recoilAt = now(); },
        hit() {
            hitFlashAt = now();
            flowTail(FLOW.hitMs);   // she has struck: the sea stops with her
            if (!reduced) { try { scene.cameras.main.flash(120, 255, 255, 255); } catch (e) { /* none */ } }
        },
        miss() { flowTail(FLOW.missMs); },   // she runs on past him: the sea eases off
        runUp(on, run) {
            runningUp = !!on;
            const t = now();
            if (on) {
                runAt = Number.isFinite(run?.at) ? run.at : t; runMs = Number.isFinite(run?.ms) ? run.ms : cfg.ms?.runUp ?? 2000;
                stopAt = -1; tailAt = -1;
            } else {
                stopV = runAt >= 0 ? seaSpeed(t) : 0; stopAt = runAt >= 0 ? t : -1; runAt = -1; tailAt = -1;
            }
        },
        seaSpeed() { return seaSpeed(now()); },
        seaState() { const S = sea.st; return { n: S.n, off: S.off, d: S.d, k: S.k, next: sea.next, draws: sea.draws, rects: sea.rects, hull: !!hullImg }; },
        slamWarn(s) { slams.set(s, { at: now() }); },
        slam(s) {
            slams.delete(s);
            impacts.push({ s, at: now() });
            if (!reduced) { try { scene.cameras.main.shake(120, 0.004); } catch (e) { /* none */ } }
        },
        slamCancel(s) { slams.delete(s); },
        horn(s) { horns.push({ x: s.x, y: s.y, at: now() }); },
        beat(n) {
            if (n === beatN && n !== 1) return;   // a beat 1 again (back in the room, or a reload) starts the ending over
            // beat(4): the ending had finished before this load: the calm sea at once.
            const b = beatsMs();
            endAt = beatN === 0 && n === 3 ? now() : now() - b.slice(0, n - 1).reduce((a, v) => a + v, 0);
            beatN = n; beatAt = now();
        },
        rise(p, stay = false) {
            if (p === null) { closeRise(); return; }
            const cam = scene.cameras?.main;
            const vw = cam?.width ?? 844, vh = cam?.height ?? 390;
            if (riseLayer && (riseLayer.vw !== vw || riseLayer.vh !== vh)) closeRise();   // the game was resized or turned
            if (!riseLayer) {
                riseLayer = scene.add.container(0, 0).setScrollFactor(0).setDepth(100000);
                // The same place full screen: sky, sea, and the gate pillars over his cut edges, at his whole-number scale.
                const sc = wholeScale(vw, vh * 0.8);
                const line = Math.round(Math.min(vh * 0.78, vh - (metrics().hudPx ?? 0) - 12) / 2) * 2;
                const left = Math.round(vw / 2 - PICTURE.w * sc / 2);
                Object.assign(riseLayer, { sc, line, left, vw, vh, imgs: [] });
                const bg = scene.add.graphics();
                drawSky(bg, 0, vw, 0, line, sc);
                // The fight's sea at rest: its side-water band and the lodge's marks, at his scale, wholly below the line.
                const tones = seaTones(!!hullImg);
                bg.fillStyle(tones.bands[1], 1); bg.fillRect(0, line, vw, vh - line);
                riseLayer.add(bg);
                const marks = scene.add.graphics().setScale(sc), top = Math.ceil(line / sc) + 2;
                drawSeaMarks(marks, { n: 0, off: 0, x0: 0, y0: top, x1: Math.ceil(vw / sc), y1: Math.ceil(vh / sc), rx: 0, ry: 0,
                    rects: [[0, top, Math.ceil(vw / sc), Math.ceil(vh / sc) - top]], whole: true, tones });
                riseLayer.add(marks);
                for (const k of PICTURE.layers) {
                    if (!layers[k]) continue;
                    const img = scene.add.image(0, 0, PICTURE.texturePrefix + k).setOrigin(0, 0).setScale(sc);
                    riseLayer.add(img); riseLayer.imgs.push(img);
                }
                riseLayer.fg = scene.add.graphics(); riseLayer.add(riseLayer.fg);
                const pillars = scene.add.graphics(); riseLayer.add(pillars);
                const inner = SCENERY.pillar.inner * sc;
                drawPillar(pillars, { innerX: left + inner, baseY: line, side: -1, s: sc, seed: 0 });
                drawPillar(pillars, { innerX: left + PICTURE.w * sc - inner, baseY: line, side: 1, s: sc, seed: 17 });
            }
            const { sc, line: lineY, left } = riseLayer;
            const r = cropRows(PICTURE.h * riseShare(p, reduced, stay));
            for (const img of riseLayer.imgs) { img.setPosition(left, lineY - r * sc); img.setCrop(0, 0, PICTURE.w, r); img.setVisible(r > 0); }
            const fg = riseLayer.fg; fg.clear();
            if (riseLayer.imgs.length === 0 && r > 0) { fg.fillStyle(C.silhouette, 1); fg.fillEllipse(vw / 2, lineY - r * sc / 2, 260 * sc, r * sc); }
            // His wings' flat top edge (picture row 0), torn by sky painted over it: no stone over his head here.
            if (riseLayer.imgs.length > 0 && r > 0) maskWingTops(fg, { left, top: lineY - r * sc, lineY, s: sc, depth: 40, torn: true, spans: RISE_WING_SPANS, cover: RISE_CLAWS });
            const inner = SCENERY.pillar.inner * sc;
            drawFoam(fg, left + inner, left + PICTURE.w * sc - inner, lineY, now(), { reduced, s: sc });
            return true;   // the full-screen picture is up (the lost ram stands the held player at the wheel under it)
        },
        destroy() {
            frameOff();
            lightExt(null);
            destroyed = true;
            scene.events?.off?.('update', onUpdate);
            closeRise();
            for (const img of Object.values(layers)) img.destroy();
            chunk?.destroy();
            world.destroy(); vault.destroy(); if (strips) for (const st of strips) st.img.destroy(); bits.destroy(); g.destroy(); deck.destroy(); limb.destroy(); fog.destroy();
            for (const h of stone) h.g.destroy();
            sinkMask?.destroy(); sinkShape?.destroy();
            wakeImg?.destroy(); wakeG?.destroy();
            hullImg?.destroy(); cityImg?.destroy(); cityFoot?.destroy(); seaG?.destroy(); seaMask?.destroy(); seaShape?.destroy();
        }
    };
}
