/**
 * The Cthulhu fight's drawing layer (systems/cthulhu-fight.js drives it). The controller only calls this interface,
 * so ART1's moving layers can replace the inside without touching the controller:
 *
 *   setVisible(bool)   setState(state)    setHeight(rows above the water)   damage(0|1|2)
 *   rise(progress 0..1 | null to close)   recoil()   hit(n)   miss()   runUp(bool)
 *   slamWarn(slam)   slam(slam)   slamCancel(slam)   horn(slam)          slam: { x, y, side } world px
 *   beat(1|2|3)        destroy()          reducedMotion (read-only)
 *
 * Now: ART1's close picture (688x384, five layers: base, tentacle_left, tentacle_right, eye_left, eye_right), cropped
 * at a moving waterline behind the bow; the night sky and sea round the deck (cthulhu-scenery.js), broken foam, the
 * two rough stone pillars of the sea gate over his picture's cut edges, ichor, mist, the slam
 * shadow and the tentacle tip at the rail are drawn in code. Whole-number scale only (1 on the deck; the rise picks
 * the largest whole number that fits). Missing textures fall back to flat shapes.
 */
import { glimpseDepth } from './glimpse.js';
import { SCENERY, framingOffset, recoilLift, smooth, hash, drawWorld, drawPillar, drawLintel, maskWingTops, clipBelow, drawFoam, drawSky, drawSeaSpecks } from './cthulhu-scenery.js';

export const PICTURE = Object.freeze({
    w: 688, h: 384,
    layers: ['base', 'tentacle_left', 'tentacle_right', 'eye_left', 'eye_right'],
    texturePrefix: 'eh04_cthulhu_',
    eyeLeft: { x: 278, y: 227, w: 15, h: 11 },
    eyeRight: { x: 390, y: 226, w: 16, h: 13 },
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
    const g = scene.add.graphics().setDepth(d0 + 0.0001);
    const bits = scene.add.graphics().setDepth(d0 + 0.00018);   // over the floating chunk: its wet rim and torn end     // ichor, eyes (flat), foam, torrent, spray, mist
    const stone = scene.add.graphics().setDepth(d0 + 0.0002); // the pillars, over the picture's cut wing edges
    const deck = scene.add.graphics().setDepth(d0 + 0.0003);  // shadows and tips on the deck (under people)

    const now = () => (typeof opts.now === 'function' ? opts.now() : scene.time?.now ?? Date.now());
    const touch = opts.touch ?? touchNow();

    // ---- camera framing: the only place the fight sets the follow offset ----------------------------------------
    // Saved at setVisible(true), eased to the framing over easeMs on the fight clock, put back exactly on
    // setVisible(false), destroy(), and (eased) once the ending's last beat is over.
    const F = SCENERY.framing;
    let saved = null;                    // { x, y } the follow offset before the fight
    let camFrom = 0, camAt = 0, camTo = null, camBase = null, camLast = null;
    const cam = () => scene.cameras?.main;
    const metrics = () => {
        try { const m = opts.viewMetrics?.(); if (m?.viewH > 0) return m; } catch (e) { /* the camera's own */ }
        const c = cam();
        return { viewH: c?.worldView?.height || c?.height || 390, hudPx: 80 };
    };
    // The ending's own clock: beats 1-3 run from endAt. The controller's beat() calls keep it in step; a first beat(3)
    // with no beat before it (a reload in or after the ending) replays all three from the start.
    const beatsMs = () => cfg.ms?.beats ?? [2500, 3000, 3500];
    /** { n: 1|2|3, k: 0..1 } inside the ending, { n: 4 } once it is over (calm), null before it. */
    const ending = () => {
        if (beatN === 0 || endAt < 0) return state === 'down' ? { n: 4, k: 1 } : null;
        let el = now() - endAt;
        const b = beatsMs();
        for (let i = 0; i < b.length; i++) { if (el < b[i]) return { n: i + 1, k: Math.max(0, el) / b[i] }; el -= b[i]; }
        return { n: 4, k: 1 };
    };
    const endingOver = () => state === 'down' && ending()?.n === 4;
    const baseTarget = () => {
        if (endingOver()) return saved.y;
        const m = metrics();
        return framingOffset({ viewH: m.viewH, hudPx: m.hudPx, touch, highRows: cfg.heights?.high ?? 310, waterlineY: cfg.waterlineY ?? 24 }).offsetY;
    };
    const lift = () => (state === 'recoil' && !reduced
        ? recoilLift(now() - recoilAt, cfg.ms?.recoil ?? 3000, cfg.camera?.recoilLookUpPx ?? 60, cfg.camera?.recoilEaseMs ?? 600) : 0);
    const setOffset = (x, y) => { try { cam()?.setFollowOffset?.(x, y); } catch (e) { /* none */ } };
    /** Called every frame while shown: eases to a new resting offset, adds the recoil's look-up (eased already). */
    const frame = () => {
        if (!saved) return;
        const base = baseTarget();
        if (base !== camTo) { camFrom = camBase ?? saved.y; camAt = now(); camTo = base; }
        const k = F.easeMs > 0 ? smooth((now() - camAt) / F.easeMs) : 1;
        camBase = Math.round(camFrom + (camTo - camFrom) * k);
        const y = camBase + lift();
        if (y !== camLast) { camLast = y; setOffset(saved.x, y); }
    };
    const frameOn = () => {
        if (saved) return;
        const fo = cam()?.followOffset;
        saved = { x: fo?.x ?? 0, y: fo?.y ?? 0 };
        camTo = null; camBase = null; camLast = null;
        frame();
    };
    const frameOff = () => {
        if (!saved) return;
        setOffset(saved.x, saved.y);
        saved = null; camTo = null; camBase = null; camLast = null;
    };

    /** The gate pillars' inner edges (world px): they cover his picture's cut edges. */
    const gate = (cx) => { const left = cx - PICTURE.w / 2; return [left + SCENERY.pillar.inner, left + PICTURE.w - SCENERY.pillar.inner]; };
    let worldKey = '', stoneKey = '';
    /**
     * Sky and sea (redrawn only when the room moves), and the gate: pillars and lintel stubs with inner edges at
     * iL/iR (they close in beat 3), sunk by `sink` px and cut off at the waterline, or nothing once the gate is gone.
     */
    const drawScenery = (o, cx, lineY, { iL, iR, sink = 0, gone = false }) => {
        world.setVisible(visible); stone.setVisible(visible && !gone);
        if (!visible) return;
        const wk = `${o.x},${o.y},${cx},${lineY}`;
        if (wk !== worldKey) {
            worldKey = wk; world.clear();
            const m = room()?.map;
            drawWorld(world, { cx, lineY, rx: o.x, ry: o.y, rw: m?.widthInPixels ?? 512, rh: m?.heightInPixels ?? 320 });
        }
        if (gone) return;
        const [gL, gR] = gate(cx);
        const sk = `${wk},${iL},${iR},${sink}`;
        if (sk === stoneKey) return;
        stoneKey = sk; stone.clear();
        const sg = sink > 0 ? clipBelow(stone, lineY) : stone;
        const base = lineY + sink, gap = iR - iL;
        drawPillar(sg, { innerX: iL, baseY: base, side: -1, width: SCENERY.pillar.width + (iL - gL), seed: 0 });
        drawPillar(sg, { innerX: iR, baseY: base, side: 1, width: SCENERY.pillar.width + (gR - iR), seed: 17 });
        drawLintel(sg, { innerX: iL, baseY: base, side: -1, seed: 3, reachMax: gap / 2 });
        drawLintel(sg, { innerX: iR, baseY: base, side: 1, seed: 29, reachMax: gap / 2 });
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

    const draw = () => {
        if (destroyed) return;
        if (visible) frame();
        const o = origin();
        const cx = Math.round(o.x + cfg.pictureX), lineY = Math.round(o.y + cfg.waterlineY);
        const left = cx - PICTURE.w / 2;
        const t = now();
        let r = cropRows(rows);
        // Beat 1/2: he splits in mist and the mist is dragged under; beat 3: re-formed low, the stone closes.
        const fade = beatN === 1 ? Math.max(0.15, 1 - (t - beatAt) / 2000) : beatN === 2 ? 0.1 : 1;
        if (beatN >= 2) r = cropRows(beatN === 2 ? rows * Math.max(0, 1 - (t - beatAt) / 3000) : Math.min(rows, cfg.heights?.low ?? 250));
        const top = lineY - r;
        for (const [k, img] of Object.entries(layers)) {
            let show = visible && r > 0;
            if (k === 'tentacle_left' && dmg >= 1) show = false;   // hit 1 tears it away
            if (k === 'eye_left' && dmg >= 2) show = false;        // hit 2 puts it out
            img.setVisible(show);
            if (!show) continue;
            img.setPosition(left, top);
            img.setCrop(0, 0, PICTURE.w, r);
            img.setAlpha(beatN === 1 || beatN === 2 ? fade : 1);
            if (k === 'eye_right') img.setAlpha(state === 'sinking' ? 0.5 : (t - recoilAt < 600 ? 1 : 0.9));
        }
        g.clear();
        if (visible && r > 0) {
            const clipY = (y) => Math.min(lineY, y);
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
                    const P = 700 + 400 * hash(i, 62), k = ((el + hash(i, 63) * P) % P) / P;
                    const h0 = 30 + hash(i, 64) * reach;
                    const x = Math.round((cx + (hash(i, 61) - 0.5) * 340) / 2) * 2;
                    const y = Math.round((lineY - h0 + h0 * k * k) / 2) * 2;
                    g.fillStyle(hash(i, 65) > 0.6 ? S.foam : S.foamDim, 0.85);
                    g.fillRect(x, y, 2, hash(i, 66) > 0.5 ? 4 : 2);
                }
            }
        }
        // Broken foam along the water between the pillars, never more than 4 px tall (the low eyes sit 8 px above it).
        if (visible) { const [fL, fR] = gate(cx); drawFoam(g, fL, fR, lineY, t, { reduced }); }
        drawChunk(cx, lineY, t);
        if (runningUp && !reduced) {   // spray at the bow
            g.fillStyle(C.foam, 0.9);
            const bx = o.x + 256, by = o.y + 38;
            for (let i = 0; i < 10; i++) { const a = (t / 40 + i * 37) % 40; g.fillRect(bx - 20 + ((i * 13) % 40), by - a / 2, 2, 2); }
        }
        if (beatN === 1 || beatN === 2) {   // green mist, dragged down in beat 2
            const k = beatN === 2 ? Math.min(1, (t - beatAt) / 3000) : 0;
            g.fillStyle(C.mist, 0.35 * (1 - k * 0.6));
            for (let i = 0; i < 7; i++) g.fillEllipse(cx - 180 + i * 60, lineY - 150 + k * 140 + ((i * 29) % 40), 90, 50);
        }
        if (!reduced && hitFlashAt >= 0 && t - hitFlashAt < 120) { g.fillStyle(C.flash, 0.7); g.fillRect(cx - 400, lineY - 400, 800, 400); }

        // Interim (V3b part 2 not built yet): the gate stands open through the old beats and is gone once the ending is over.
        { const [gL, gR] = gate(cx); drawScenery(o, cx, lineY, { iL: gL, iR: gR, gone: ending()?.n === 4 }); }

        deck.clear();
        for (const [s, rec] of slams) {
            const k = Math.min(1, (t - rec.at) / (cfg.ms?.slamWarn ?? 1500));
            const size = Math.round(32 + 32 * k);
            deck.fillStyle(C.shadow, 0.25 + 0.35 * k);
            for (let yy = -size / 2; yy < size / 2; yy += 2) for (let xx = -size / 2; xx < size / 2; xx += 2) if (((xx + yy) >> 1) & 1) deck.fillRect(s.x + xx, s.y + yy, 2, 2);
            const tipH = reduced ? 40 : Math.round(40 * k);   // the tip at the rail, held still under reduced motion
            const rx = s.side === 'port' ? o.x + 24 : o.x + (room()?.map?.widthInPixels ?? 512) - 24;
            deck.fillStyle(C.tentacle, 1);
            deck.fillTriangle(rx - 8, s.y + 6, rx + 8, s.y + 6, rx, s.y - tipH);
        }
        horns = horns.filter((h) => t - h.at < 500);
        for (const h of horns) { deck.lineStyle(2, C.foam, 1 - (t - h.at) / 500); deck.strokeCircle(h.x, h.y, 10 + (t - h.at) / 10); }
    };

    const onUpdate = () => draw();
    scene.events?.on?.('update', onUpdate);

    const closeRise = () => { if (riseLayer) { riseLayer.destroy(true); riseLayer = null; } };

    return {
        reducedMotion: reduced,
        setVisible(v) {
            visible = !!v;
            if (visible) frameOn(); else { frameOff(); slams.clear(); closeRise(); }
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
            horns.push({ x: s.x, y: s.y, at: now() });
            if (!reduced) { try { scene.cameras.main.shake(120, 0.004); } catch (e) { /* none */ } }
        },
        slamCancel(s) { slams.delete(s); },
        horn(s) { horns.push({ x: s.x, y: s.y, at: now() }); },
        beat(n) {
            if (n === beatN) return;
            const b = beatsMs();
            endAt = beatN === 0 && n === 3 ? now() : now() - b.slice(0, n - 1).reduce((a, v) => a + v, 0);
            beatN = n; beatAt = now();
        },
        rise(p) {
            if (p === null) { closeRise(); return; }
            const cam = scene.cameras?.main;
            const vw = cam?.width ?? 844, vh = cam?.height ?? 390;
            if (!riseLayer) {
                riseLayer = scene.add.container(0, 0).setScrollFactor(0).setDepth(100000);
                // The same place full screen: sky, sea, and the gate pillars over his cut edges, at his whole-number scale.
                const sc = wholeScale(vw, vh * 0.8);
                const line = Math.round(Math.min(vh * 0.78, vh - (metrics().hudPx ?? 0) - 12) / 2) * 2;
                const left = Math.round(vw / 2 - PICTURE.w * sc / 2);
                Object.assign(riseLayer, { sc, line, left, imgs: [] });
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
            world.destroy(); bits.destroy(); g.destroy(); stone.destroy(); deck.destroy();
        }
    };
}
