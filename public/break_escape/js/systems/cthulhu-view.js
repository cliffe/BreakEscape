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
 * at a moving waterline behind the bow; water, foam, the two stone pillars of the sea gate, ichor, mist, the slam
 * shadow and the tentacle tip at the rail are drawn in code. Whole-number scale only (1 on the deck; the rise picks
 * the largest whole number that fits). Missing textures fall back to flat shapes.
 */
import { glimpseDepth } from './glimpse.js';
import { SCENERY, framingOffset, recoilLift, smooth } from './cthulhu-scenery.js';

export const PICTURE = Object.freeze({
    w: 688, h: 384,
    layers: ['base', 'tentacle_left', 'tentacle_right', 'eye_left', 'eye_right'],
    texturePrefix: 'eh04_cthulhu_',
    pillarInner: [56, 632],     // picture x of the pillars' inner edges (centre +-288)
    pillarReach: 2000,          // px out from the centre each side
    pillarHeight: 1200,         // px up from the waterline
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

    const drawPillars = (cx, lineY, closeK) => {
        stone.clear();
        if (!visible) return;
        const left = cx - PICTURE.w / 2;
        const innerL = left + PICTURE.pillarInner[0], innerR = left + PICTURE.pillarInner[1];
        const top = lineY - PICTURE.pillarHeight;
        // Beat 3 closes the gate: the inner edges slide together over him.
        const shut = (innerR - innerL) / 2 * closeK;
        const iL = Math.round(innerL + shut), iR = Math.round(innerR - shut);
        stone.fillStyle(C.stone, 1);
        stone.fillRect(cx - PICTURE.pillarReach, top, iL - (cx - PICTURE.pillarReach), PICTURE.pillarHeight);
        stone.fillRect(iR, top, cx + PICTURE.pillarReach - iR, PICTURE.pillarHeight);
        stone.fillStyle(C.stoneLine, 1);
        for (let y = lineY - 32; y > top; y -= 32) {
            stone.fillRect(cx - PICTURE.pillarReach, y, iL - (cx - PICTURE.pillarReach), 2);
            stone.fillRect(iR, y, cx + PICTURE.pillarReach - iR, 2);
        }
        stone.fillRect(iL - 2, top, 2, PICTURE.pillarHeight);
        stone.fillRect(iR, top, 2, PICTURE.pillarHeight);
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
            // Foam at the waterline; a bulge as he sinks; a torrent off him in the recoil.
            g.fillStyle(C.foam, 0.8);
            const half = state === 'sinking' ? 190 : 150;
            for (let x = cx - half; x < cx + half; x += 6) g.fillRect(x, lineY - 1 - ((x >> 3) & 1), 4, 2);
            if (!reduced && state === 'recoil' && t - recoilAt < 2500) {
                g.fillStyle(C.foam, 0.55);
                for (let x = cx - 130; x < cx + 130; x += 14) { const len = 20 + ((x * 7 + Math.floor(t / 60)) % 30); g.fillRect(x, lineY - len - 40, 2, len); }
            }
        }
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

        drawPillars(cx, lineY, beatN === 3 ? Math.min(1, (t - beatAt) / 2500) * 0.92 : 0);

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
                const bg = scene.add.graphics();
                bg.fillStyle(C.water, 1); bg.fillRect(0, 0, vw, vh);
                riseLayer.add(bg);
                riseLayer.imgs = [];
                const sc = wholeScale(vw, vh * 0.8);
                riseLayer.sc = sc;
                for (const k of PICTURE.layers) {
                    if (!layers[k]) continue;
                    const img = scene.add.image(0, 0, PICTURE.texturePrefix + k).setOrigin(0, 0).setScale(sc);
                    riseLayer.add(img); riseLayer.imgs.push(img);
                }
                riseLayer.fg = scene.add.graphics(); riseLayer.add(riseLayer.fg);
            }
            const sc = riseLayer.sc, lineY = Math.round(vh * 0.85), left = Math.round(vw / 2 - PICTURE.w * sc / 2);
            const r = cropRows(PICTURE.h * riseShare(p, reduced));
            for (const img of riseLayer.imgs) { img.setPosition(left, lineY - r * sc); img.setCrop(0, 0, PICTURE.w, r); img.setVisible(r > 0); }
            const fg = riseLayer.fg; fg.clear();
            if (riseLayer.imgs.length === 0 && r > 0) { fg.fillStyle(C.silhouette, 1); fg.fillEllipse(vw / 2, lineY - r * sc / 2, 260 * sc, r * sc); }
            fg.fillStyle(C.foam, 0.8);
            for (let x = 0; x < vw; x += 8) fg.fillRect(x, lineY - ((x >> 4) & 1), 5, 2);
        },
        destroy() {
            frameOff();
            destroyed = true;
            scene.events?.off?.('update', onUpdate);
            closeRise();
            for (const img of Object.values(layers)) img.destroy();
            g.destroy(); stone.destroy(); deck.destroy();
        }
    };
}
