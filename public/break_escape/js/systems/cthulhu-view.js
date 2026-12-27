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
import { SCENERY, framingOffset, recoilLift, smooth, hash, drawWorld, drawPillar, drawFoam, drawSky, drawSeaSpecks } from './cthulhu-scenery.js';

export const PICTURE = Object.freeze({
    w: 688, h: 384,
    layers: ['base', 'tentacle_left', 'tentacle_right', 'eye_left', 'eye_right'],
    texturePrefix: 'eh04_cthulhu_',
    eyeLeft: { x: 278, y: 227, w: 15, h: 11 },
    eyeRight: { x: 390, y: 226, w: 16, h: 13 },
    ichor: { x0: 280, x1: 291, y0: 238, y1: 300 },
    colours: { silhouette: 0x0d1a16, eye: 0xd8f070, stone: 0x15181b, stoneLine: 0x22272b, foam: 0xcfe3ea, water: 0x0b1e26,
        shadow: 0x050708, tentacle: 0x1c2d22, ichor: 0x2f6b2a, mist: 0x5fae6a, flash: 0xffffff }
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
    let recoilAt = -1, hitFlashAt = -1, runningUp = false, beatN = 0, beatAt = 0;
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
    // Sky and sea to every edge, under him and over the room's own top band and the rooms round it (hidden, so
    // everything shows again, as soon as the fight is not on screen). Redrawn only when the room moves.
    const world = scene.add.graphics().setDepth(d0 - 0.004).setVisible(false);
    const g = scene.add.graphics().setDepth(d0 + 0.0001);     // ichor, eyes (flat), foam, torrent, spray, mist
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
    const endMs = () => (cfg.ms?.beats ?? [0]).at(-1) ?? 0;
    const endingOver = () => state === 'down' && (beatN !== 3 || now() - beatAt >= endMs());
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
    const drawScenery = (o, cx, lineY, closeK) => {
        world.setVisible(visible); stone.setVisible(visible);
        if (!visible) return;
        const wk = `${o.x},${o.y},${cx},${lineY}`;
        if (wk !== worldKey) {
            worldKey = wk; world.clear();
            const m = room()?.map;
            drawWorld(world, { cx, lineY, rx: o.x, ry: o.y, rw: m?.widthInPixels ?? 512, rh: m?.heightInPixels ?? 320 });
        }
        // Beat 3 (until the ending is rebuilt): the pillars grow inward and close the gate over him.
        const [iL, iR] = gate(cx);
        const shut = Math.round((iR - iL) / 2 * closeK / 2) * 2;
        const sk = `${wk},${shut}`;
        if (sk === stoneKey) return;
        stoneKey = sk; stone.clear();
        const w = SCENERY.pillar.width + shut;
        drawPillar(stone, { innerX: iL + shut, baseY: lineY, side: -1, width: w, seed: 0 });
        drawPillar(stone, { innerX: iR - shut, baseY: lineY, side: 1, width: w, seed: 17 });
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
            if (dmg >= 2) {   // ichor from the dark eye, so hit 2 reads at a glance
                const i = PICTURE.ichor, y0 = top + i.y0, y1 = clipY(top + i.y1);
                if (y1 > y0) { g.fillStyle(C.ichor, 0.9); g.fillRect(left + i.x0, y0, i.x1 - i.x0, y1 - y0); g.fillRect(left + i.x0 + 3, y0, 4, Math.min(y1 - y0 + 6, lineY - y0)); }
                if (t - recoilAt < 900) { const e = PICTURE.eyeRight; g.fillStyle(C.eye, 0.6); g.fillRect(left + e.x - 3, top + e.y - 3, e.w + 6, e.h + 6); }   // the other eye flares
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

        drawScenery(o, cx, lineY, beatN === 3 ? Math.min(1, (t - beatAt) / 2500) * 0.92 : 0);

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
        beat(n) { if (n !== beatN) { beatN = n; beatAt = now(); } },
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
            world.destroy(); g.destroy(); stone.destroy(); deck.destroy();
        }
    };
}
