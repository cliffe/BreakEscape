/**
 * The Cthulhu fight's drawing layer (systems/cthulhu-fight.js drives it). The controller only calls this interface,
 * so ART1's moving layers can replace the inside without touching the controller:
 *
 *   setVisible(bool)   setState(state)    setHeight(rows above the water)   damage(0|1|2)
 *   rise(progress 0..1 | null to close)   recoil()   hit(n)   miss()   runUp(bool)
 *   slamWarn(slam)   slam(slam)   slamCancel(slam)   horn(slam)          slam: { x, y, side } world px
 *   beat(1|2|3|4: calm at once)   destroy()          reducedMotion (read-only)
 *
 * Now: ART1's close picture (688x384, five layers: base, tentacle_left, tentacle_right, eye_left, eye_right), cropped
 * at a moving waterline behind the bow; the night sky and sea round the deck (cthulhu-scenery.js), broken foam, the
 * two rough stone pillars of the sea gate over his picture's cut edges, ichor, mist, the slam
 * shadow and the tentacle tip at the rail are drawn in code. Whole-number scale only (1 on the deck; the rise picks
 * the largest whole number that fits). Missing textures fall back to flat shapes.
 */
import { glimpseDepth } from './glimpse.js';
import { BEAT3, SCENERY, framingLine, framingOffset, recoilLift, smooth, hash, drawWorld, drawPillar, drawLintel, maskWingTops, drawFoam, drawSky, drawSeaSpecks,
    stillK, cutX, halfAt, halfCrop, ichorAt, mistAt, drawMist, dustAt, createGateway, drawFoamRing, drawSinkWater, drawBubbles, worldEdges, endingLine, isShortView } from './cthulhu-scenery.js';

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
 */
export function riseShare(p, reduced = false) {
    const k = Math.min(1, Math.max(0, p));
    if (reduced) return k < 0.25 ? 0.15 : k < 0.58 ? 0.6 : k < 0.83 ? 1 : 0;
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

export function createCthulhuView(scene, cfg, opts = {}) {
    const reduced = opts.reducedMotion ?? reducedMotionNow();
    const C = PICTURE.colours;
    const room = () => window.rooms?.[cfg.room];
    const origin = () => { const r = room(); return r?.position ? { x: r.position.x, y: r.position.y } : { x: 0, y: 0 }; };
    const depth = () => { const r = room(); return glimpseDepth(r?.map?.width ?? 16, r?.position ?? { x: 0, y: 0 }); };
    const tex = (k) => scene.textures?.exists?.(PICTURE.texturePrefix + k);

    let visible = false, rows = 0, dmg = 0, state = 'idle', destroyed = false;
    let recoilAt = -1, hitFlashAt = -1, runningUp = false, beatN = 0, beatAt = 0, endAt = -1;
    const slams = new Map();   // slam -> { at, g }
    let horns = [];            // { x, y, at }
    let impacts = [];          // { s, at }: a landed slam's limb, drawn for IMPACT.goneMs
    let riseLayer = null;

    const d0 = depth();
    const layers = {};
    for (const k of PICTURE.layers) {
        if (!tex(k)) continue;
        layers[k] = scene.add.image(0, 0, PICTURE.texturePrefix + k).setOrigin(0, 0).setDepth(d0).setVisible(false);
    }
    const flat = Object.keys(layers).length === 0;           // no art: flat shapes
    // Hit 1's torn-off piece, floating at the waterline in front of him (a crop of the tentacle layer).
    const chunk = tex('tentacle_left')
        ? scene.add.image(0, 0, PICTURE.texturePrefix + 'tentacle_left').setOrigin(0, 0).setDepth(d0 + 0.00015).setVisible(false) : null;   // over its slick (g)
    // Sky and sea to every edge, under him and over the room's own top band and the rooms round it (hidden, so
    // everything shows again, as soon as the fight is not on screen). Redrawn only when the room moves.
    const world = scene.add.graphics().setDepth(d0 - 0.004).setVisible(false);
    // The ending's black gateway and water, under him (made when first drawn).
    const vault = createGateway((layer) => scene.add.graphics().setDepth(d0 - (layer ? 0.0009 : 0.001)));
    const g = scene.add.graphics().setDepth(d0 + 0.0001);
    const bits = scene.add.graphics().setDepth(d0 + 0.00018);   // over the floating chunk: its wet rim and torn end     // ichor, eyes (flat), foam, torrent, spray, mist
    // The pillars, over the picture's cut wing edges: a Graphics a half, moved as the gate closes and sinks.
    // From the shut on, a half is drawn short (`short` px: the rows on screen and a ruined crown) so it sinks out of
    // sight in that distance; short 0 is the whole pillar.
    const stone = [-1, 1].map((side) => ({ side, g: scene.add.graphics().setDepth(d0 + 0.0002), inner: null, reach: 0, short: 0 }));
    // Cuts the sinking gate off at the waterline (only while it sinks, and only while shown).
    const sinkShape = scene.make?.graphics?.({ add: false }) ?? null;
    const sinkMask = sinkShape?.createGeometryMask?.() ?? null;
    let sunk = false, turn = 0;
    const deck = scene.add.graphics().setDepth(d0 + 0.0003);  // shadows and tips on the deck (under people)
    const limb = scene.add.graphics().setDepth(d0 + 0.0004);  // a landed slam's limb, put over the player as drawn
    const fog = scene.add.graphics().setDepth(d0 + 0.00029);  // the ending's fog, under them; kept between updates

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
    const lift = () => (state === 'recoil' && !reduced
        ? recoilLift(now() - recoilAt, cfg.ms?.recoil ?? 3000, cfg.camera?.recoilLookUpPx ?? 60, cfg.camera?.recoilEaseMs ?? 600) : 0);
    const setOffset = (x, y) => { try { cam()?.setFollowOffset?.(x, y); } catch (e) { /* none */ } };
    /** The player (opts.player): y from the wheel and feet below y (world px), or null (no player: no clamp). */
    const walker = () => {
        let p = null;
        try { p = opts.player?.(); } catch (e) { /* none */ }
        if (!p || !Number.isFinite(p.y)) return null;
        const feet = Number.isFinite(p.body?.bottom) ? p.body.bottom - p.y : F.feetBelowPx;
        return { dy: p.y - (origin().y + F.wheelPlayerY), feet };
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
        if (w && mode === 'fight') {
            const bottom = isShortView(m.viewH) ? F.shortFeetBottomPx : m.hudPx + F.feetClearPx;
            const cap = Math.floor(m.viewH / 2 - bottom - w.feet);
            y = Math.min(Math.min(camBase, cap) + w.dy + lift(), cap);   // + dy: the view itself stays put
        } else if (w && mode === 'end') {
            y = Math.min(camBase + w.dy, Math.floor(m.viewH / 2 - F.endPlayerBottomPx));
        }
        if (y !== camLast) { camLast = y; setOffset(saved.x, y); }
    };
    const frameOn = () => {
        if (saved) return;
        const fo = cam()?.followOffset;
        saved = { x: fo?.x ?? 0, y: fo?.y ?? 0 };
        camTo = null; camBase = null; camLast = null; camModeLast = null;
        frame();
    };
    const frameOff = () => {
        if (!saved) return;
        setOffset(saved.x, saved.y);
        saved = null; camTo = null; camBase = null; camLast = null; camModeLast = null;
    };

    /** The gate pillars' inner edges (world px): they cover his picture's cut edges. */
    const gate = (cx) => { const left = cx - PICTURE.w / 2; return [left + SCENERY.pillar.inner, left + PICTURE.w - SCENERY.pillar.inner]; };
    let worldKey = '', stoneKey = '';
    /** The camera's view in game px (all of it has to be painted). */
    const viewSize = () => {
        const c = cam(), zoom = c?.zoom > 0 ? c.zoom : 1;
        return { viewW: c?.worldView?.width || (c?.width ?? 844) / zoom, viewH: c?.worldView?.height || (c?.height ?? 390) / zoom };
    };
    /** One half of the gate, drawn at rest height with its inner edge at `inner`: pillar and lintel stub. */
    const drawHalf = (h, inner, reach, cx, lineY, short = 0) => {
        const [gL, gR] = gate(cx), left = h.side < 0;
        h.inner = inner; h.reach = reach; h.short = short;
        h.g.clear();
        drawPillar(h.g, { innerX: inner, baseY: lineY, side: h.side, width: SCENERY.pillar.width + (left ? inner - gL : gR - inner), seed: left ? 0 : 17,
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
            drawWorld(world, { cx, lineY, rx: o.x, ry: o.y, rw, rh, viewW, viewH, rooms });
        }
        if (gone) return;
        const sk = `${cx},${lineY}`;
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
                drawHalf(h, inner, reach, cx, lineY, short);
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
                    const img = scene.add.image(0, 0, PICTURE.texturePrefix + k).setOrigin(0, 0).setDepth(d0).setVisible(false);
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
            // He goes to sleep: the lid comes down over his eye as the stone closes, shut just before the gate is.
            const lid = smooth((ck - 0.7) / 0.28);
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

        for (const [s, rec] of slams) drawSlamWarn(s, Math.min(1, (t - rec.at) / (cfg.ms?.slamWarn ?? 1500)), o);
        impacts = impacts.filter((im) => t - im.at < IMPACT.goneMs);
        limb.clear();
        if (impacts.length) limb.setDepth((window.player?.depth ?? d0 + 0.0004) + 1);   // over the player it lands on
        for (const im of impacts) drawImpact(im.s, t - im.at, o);
        horns = horns.filter((h) => t - h.at < 500);
        if (!reduced) for (const h of horns) { deck.lineStyle(2, C.foam, 1 - (t - h.at) / 500); deck.strokeCircle(h.x, h.y, 10 + (t - h.at) / 10); }
    };

    // ---- the slam: a limb's shadow reaching in from the nearer rail, then the limb itself ------------------------
    // Hit area: the fight's square, slam.size px, centred on the mark. The club (an ellipse along the arm, CLUB.a x
    // CLUB.b times half) covers all of it at the end of the warning and on impact: (1/1.6)^2 + (1/1.3)^2 < 1. The
    // arm's shadow from the rail is paler: the arm is high over the deck there and nothing lands under it.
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

    /** Translucent rows with dithered 2 px ends (a soft edge) for the club's shadow: [y, x0, x1] spans. */
    const ditherRows = (gr, spans, colour, a) => {
        gr.fillStyle(colour, a);
        for (const [y, x0, x1] of spans) if (x1 > x0) gr.fillRect(x0, y, x1 - x0, 2);
        gr.fillStyle(colour, a * 0.45);
        for (const [y, x0, x1] of spans) {
            if (x1 <= x0) continue;
            const off = (y / 2) & 1 ? 0 : 2;
            gr.fillRect(x0 - 2 - off, y, 2, 2); gr.fillRect(x1 + off, y, 2, 2);
        }
        if (spans.length) {   // dotted top and bottom rows
            for (const [y, x0, x1, d] of [[...spans[0], -2], [...spans[spans.length - 1], 2]]) for (let x = x0 + ((y / 2) & 1) * 2; x < x1; x += 4) gr.fillRect(x, y + d, 2, 2);
        }
    };

    /** The warning, kk 0..1: the shadow on the deck (club on the mark, arm from the rail) and the limb over the rail. */
    const drawSlamWarn = (s, kk, o) => {
        const h = half(), rx = railX(s, o), dir = s.side === 'port' ? 1 : -1;
        const x0 = even(s.x), y0 = even(s.y);
        const sz = 0.55 + 0.45 * kk, ca = h * CLUB.a * sz, cb = h * CLUB.b * sz;
        const reach = reduced ? 1 : Math.min(1, kk / 0.45);          // the arm's shadow reaches in from the rail
        const xEnd = rx + (x0 - rx) * reach;
        const aArm = 0.16 + 0.16 * kk, aClub = 0.3 + 0.34 * kk;
        if ((x0 - rx) * dir > 0) {
            deck.fillStyle(C.shadow, aArm);
            const cols = [];
            for (let x = rx; (xEnd - x) * dir > 0 && (x0 - x) * dir > ca; x += 2 * dir) {
                const f = (x - rx) / (x0 - rx), th = even(24 - 8 * f) / 2, cy = armY(s, x);
                cols.push([Math.min(x, x + 2 * dir), cy - th, cy + th]);
            }
            for (const [x, a, b] of cols) deck.fillRect(x, a, 2, b - a);
            deck.fillStyle(C.shadow, aArm * 0.45);
            for (const [x, a, b] of cols) { const off = (x / 2) & 1 ? 0 : 2; deck.fillRect(x, a - 2 - off, 2, 2); deck.fillRect(x, b + off, 2, 2); }
        }
        ditherRows(deck, clubSpans(x0, y0, ca, cb), C.shadow, aClub);
        drawRailTip(s, kk, o);
    };

    /** The limb's tip curling up over the rail as the warning runs: lighter than the sea, with pale suckers. */
    const drawRailTip = (s, kk, o) => {
        const rx = railX(s, o), dir = s.side === 'port' ? 1 : -1;
        const tipH = reduced ? 72 : even(28 + 44 * kk);
        const base = even(s.y) + 12;
        for (let i = 0; i < tipH; i += 2) {
            const f = i / tipH, y = base - i;
            const hw = Math.max(2, even(14 * (1 - f) + 2));
            const cx = rx - dir * 6 + even(dir * 14 * f * f);          // from just outside the rail, curling in at the top
            deck.fillStyle(T.outline, 1); deck.fillRect(cx - hw - 2, y, hw * 2 + 4, 2);
            deck.fillStyle(T.lit, 1); deck.fillRect(cx - hw, y, hw * 2, 2);
            deck.fillStyle(T.shine, 1); deck.fillRect(dir > 0 ? cx - hw : cx + hw - Math.min(4, hw), y, Math.min(4, hw), 2);   // lit outer edge
            deck.fillStyle(T.dark, 1); deck.fillRect(dir > 0 ? cx + hw - 2 : cx - hw, y, 2, 2);
            if (hw >= 6 && (i / 2) % 3 === 1) { deck.fillStyle(T.sucker, 1); deck.fillRect(dir > 0 ? cx + hw - 6 : cx - hw + 2, y, 4, 2); }
        }
        deck.fillStyle(T.outline, 1); deck.fillRect(rx - dir * 6 + even(dir * 14) - 2, base - tipH - 2, 4, 2);
    };

    /**
     * The impact, el ms after the slam: the limb drops onto the mark from over the rail (IMPACT.dropMs), lies there
     * with water and deck spray (to lieTo), then drags back over the rail (to dragTo). Reduced motion: it lies there,
     * whole, to dragTo and goes, without sliding; no spray.
     */
    const drawImpact = (s, el, o) => {
        const h = half(), rx = railX(s, o), dir = s.side === 'port' ? 1 : -1;
        const x0 = even(s.x), y0 = even(s.y);
        if (reduced && el > IMPACT.dragTo) return;
        const lift = reduced ? 0 : even(44 * Math.max(0, 1 - el / IMPACT.dropMs));
        const back = reduced ? 0 : smooth(Math.max(0, Math.min(1, (el - IMPACT.lieTo) / (IMPACT.dragTo - IMPACT.lieTo))));
        const out = rx - dir * 40;                                    // the limb comes in from the sea over the rail
        const cxClub = even(x0 + (out - x0) * back);
        const shrink = 1 - 0.6 * back, ca = h * CLUB.a * shrink, cb = h * CLUB.b * shrink;
        if (lift > 0) ditherRows(deck, clubSpans(x0, y0, h * CLUB.a, h * CLUB.b), C.shadow, 0.64);   // its shadow as it drops
        if (back > 0) { const a = Math.min(x0, cxClub), b = Math.max(x0, cxClub); deck.fillStyle(C.wet, 0.35 * (1 - back)); deck.fillRect(a, y0 - 10, b - a, 20); }
        // the arm: 2 px strips from the sea to the club: outline, dark underside, body, lit top, suckers underneath
        const y = (x) => armY(s, x) - lift;
        for (let x = even(out); (cxClub - x) * dir > 0; x += 2 * dir) {
            const f = Math.min(1, Math.max(0, (x - out) / (x0 - out || 1)));
            const th = even(30 - 10 * f) / 2, cy = y(x), xx = Math.min(x, x + 2 * dir);
            limb.fillStyle(T.outline, 1); limb.fillRect(xx, cy - th - 2, 2, th * 2 + 4);
            limb.fillStyle(T.dark, 1); limb.fillRect(xx, cy - th, 2, th * 2);
            limb.fillStyle(T.body, 1); limb.fillRect(xx, cy - th, 2, th * 2 - 6);
            limb.fillStyle(T.lit, 1); limb.fillRect(xx, cy - th, 2, 4);
            limb.fillStyle(T.shine, 1); limb.fillRect(xx, cy - th + 2, 2, 2);
            if (((x / 2) & 3) === 0) { limb.fillStyle(T.sucker, 1); limb.fillRect(xx, cy + th - 6, 2, 4); }
        }
        // white water where it comes up out of the sea
        if (!reduced) { limb.fillStyle(C.foam, 0.85); for (let i = 0; i < 8; i++) limb.fillRect(even(out - dir * 2 + (hash(i + s.y, 75) - 0.5) * 10), even(y(out) - 18 + i * 5), 4, 2); }
        // the club over the mark: the tip coiled flat, dark on its lower side
        const cy = y0 - lift, spans = clubSpans(cxClub, cy, ca, cb);
        limb.fillStyle(T.outline, 1);
        for (const [yy, a, b] of spans) limb.fillRect(a - 2, yy, b - a + 4, 2);
        if (spans.length) { const f = spans[0], z = spans[spans.length - 1]; limb.fillRect(f[1], f[0] - 2, f[2] - f[1], 2); limb.fillRect(z[1], z[0] + 2, z[2] - z[1], 2); }
        for (const [yy, a, b] of spans) {
            const v = (yy - even(cy)) / cb;
            limb.fillStyle(v > 0.55 ? T.dark : T.body, 1); limb.fillRect(a, yy, b - a, 2);
        }
        // the tip coiled flat on the deck: a spiral groove from where the arm comes in, lit inside, suckers outside
        const turns = 2.1, th0 = dir > 0 ? Math.PI : 0, spin = dir > 0 ? 1 : -1;
        for (let u = 0; u < 1; u += 0.012) {
            const th = th0 + spin * u * turns * Math.PI * 2, rr = 1 - u * 0.92;
            const gx = cxClub + even(Math.cos(th) * ca * 0.86 * rr), gy = even(cy + Math.sin(th) * cb * 0.86 * rr);
            limb.fillStyle(T.outline, 1); limb.fillRect(gx, gy, 2, 2);
            const ix = cxClub + even(Math.cos(th) * ca * 0.86 * (rr - 0.07)), iy = even(cy + Math.sin(th) * cb * 0.86 * (rr - 0.07));
            limb.fillStyle(Math.sin(th) < 0 ? T.shine : T.lit, 1); limb.fillRect(ix, iy, 2, 2);
            if (Math.round(u * 1000) % 48 === 0 && rr > 0.3) {
                const sx = cxClub + even(Math.cos(th) * ca * 0.86 * (rr + 0.08)), sy = even(cy + Math.sin(th) * cb * 0.86 * (rr + 0.08));
                limb.fillStyle(T.sucker, 1); limb.fillRect(sx - 1, sy, 4, 2);
            }
        }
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
        if (visible) { const [fL, fR] = gate(cx); drawFoam(g, fL, fR, lineY, t, { reduced }); }
        if (runningUp && !reduced) {   // spray at the bow
            g.fillStyle(C.foam, 0.9);
            const bx = o.x + 256, by = o.y + 38;
            for (let i = 0; i < 10; i++) { const a = (t / 40 + i * 37) % 40; g.fillRect(bx - 20 + ((i * 13) % 40), by - a / 2, 2, 2); }
        }
    };

    const onUpdate = () => draw();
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
            if (visible) frameOn(); else { frameOff(); slams.clear(); impacts = []; limb.clear(); closeRise(); }
            draw();
        },
        setState(s) { state = s; },
        setHeight(r) { rows = r; },
        damage(n) { dmg = Math.max(0, Math.min(2, n | 0)); },
        recoil() { recoilAt = now(); },
        hit() {
            hitFlashAt = now();
            if (!reduced) { try { scene.cameras.main.flash(120, 255, 255, 255); } catch (e) { /* none */ } }
        },
        miss() {},
        runUp(on) { runningUp = !!on; },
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
        rise(p) {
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
                bg.fillStyle(SCENERY.sea.base, 1); bg.fillRect(0, line, vw, vh - line);
                drawSeaSpecks(bg, 0, vw, line + 2 * sc, vh, undefined, sc);
                riseLayer.add(bg);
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
            const r = cropRows(PICTURE.h * riseShare(p, reduced));
            for (const img of riseLayer.imgs) { img.setPosition(left, lineY - r * sc); img.setCrop(0, 0, PICTURE.w, r); img.setVisible(r > 0); }
            const fg = riseLayer.fg; fg.clear();
            if (riseLayer.imgs.length === 0 && r > 0) { fg.fillStyle(C.silhouette, 1); fg.fillEllipse(vw / 2, lineY - r * sc / 2, 260 * sc, r * sc); }
            // His wings' flat top edge (picture row 0), torn by sky painted over it: no stone over his head here.
            if (riseLayer.imgs.length > 0 && r > 0) maskWingTops(fg, { left, top: lineY - r * sc, lineY, s: sc, depth: 40, torn: true, spans: RISE_WING_SPANS, cover: RISE_CLAWS });
            const inner = SCENERY.pillar.inner * sc;
            drawFoam(fg, left + inner, left + PICTURE.w * sc - inner, lineY, now(), { reduced, s: sc });
        },
        destroy() {
            frameOff();
            destroyed = true;
            scene.events?.off?.('update', onUpdate);
            closeRise();
            for (const img of Object.values(layers)) img.destroy();
            chunk?.destroy();
            world.destroy(); vault.destroy(); if (strips) for (const st of strips) st.img.destroy(); bits.destroy(); g.destroy(); deck.destroy(); limb.destroy(); fog.destroy();
            for (const h of stone) h.g.destroy();
            sinkMask?.destroy(); sinkShape?.destroy();
        }
    };
}
