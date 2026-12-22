/**
 * vignette (EH2 slice A3): one camera-fixed radial darkening, four steps (clear, then three dithered bands).
 *
 * The registry builds an effect per visible room, but a vignette belongs to the camera. So there is ONE sprite for
 * the whole scene, shared by every room instance (reference counted: made by the first build, destroyed by the last
 * destroy), and its strength follows the player's current room: that room's `vignette.strength`, or 0 when the room
 * has no vignette. The sprite is therefore not handed to ctx.track (the registry would destroy it with whichever
 * room's instance came first).
 *
 * Generated white texture drawn at half the view size and shown at scale 2 (nearest filter, integer scale), tinted
 * with the configured colour. Depth LIGHT_DEPTH + 2.5: over the light map and the glows, under speech bubbles and
 * the overlay markers (talk icons, health bars), so it never dims a prompt. Strength is capped at 0.6.
 *
 * Config (atmosphere.vignette): true | { strength: 0..0.6 (0.35), color: '#05080c' }.
 */
import { registerEffect } from './registry.js';
import { LIGHT_DEPTH } from '../../utils/constants.js';

export const STRENGTH_RANGE = [0, 0.6];
export const DEFAULT_STRENGTH = 0.35;
export const DEFAULT_COLOR = 0x05080c;
export const VIGNETTE_DEPTH = LIGHT_DEPTH + 2.5;
export const PIXEL = 2;                          // texture pixels are shown at this integer scale
export const BAND_EDGES = [0.55, 0.7, 0.85];     // radius (corner = 1) where each band starts
export const BAND_ALPHA = [0, 0.4, 0.7, 1];      // texture alpha of each band
const DITHER = 0.04;                             // each edge blends over this radius with a checkerboard
const EASE_MS = 250;                             // strength follows the room over about this long
const NEAREST = 1;                               // Phaser FilterMode.NEAREST

const clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v));

export function strengthOf(cfg) {
    const s = Number(cfg?.strength);
    return Number.isFinite(s) ? clamp(s, STRENGTH_RANGE) : DEFAULT_STRENGTH;
}

/** '#rrggbb' to a number, or the default for anything else. */
export function colorOf(cfg) {
    const c = cfg?.color;
    return typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c) ? parseInt(c.slice(1), 16) : DEFAULT_COLOR;
}

/** The band (0..3) of a texture pixel: radius from the centre (corner = 1), with a checkerboard blend at each edge. Pure. */
export function bandAt(x, y, w, h) {
    const dx = (x + 0.5 - w / 2) / (w / 2);
    const dy = (y + 0.5 - h / 2) / (h / 2);
    const r = Math.sqrt(dx * dx + dy * dy) / Math.SQRT2;
    let band = 0;
    for (let i = 0; i < BAND_EDGES.length; i++) {
        if (r >= BAND_EDGES[i] + DITHER) band = i + 1;
        else if (r >= BAND_EDGES[i] - DITHER) { band = (x + y) % 2 === 0 ? i + 1 : i; break; }
        else break;
    }
    return band;
}

/** Texture size for a camera view (width, height in world px): half size, rounded up. */
export const textureSize = (viewW, viewH) => ({ w: Math.max(2, Math.ceil(viewW / PIXEL)), h: Math.max(2, Math.ceil(viewH / PIXEL)) });

/** Move the shown strength toward the target by dt ms. Pure. */
export function easeStrength(cur, target, dt) {
    const k = Math.min(1, Math.max(0, dt) / EASE_MS);
    const next = cur + (target - cur) * k;
    return Math.abs(next - target) < 0.002 ? target : next;
}

// The one shared sprite
let shared = null;      // { scene, key, img, refs, sig, alpha, tint }

function viewOf(scene) {
    const cam = scene.cameras?.main;
    const z = cam?.zoom || 1;
    return { w: Math.round((cam?.width || 640) / z), h: Math.round((cam?.height || 480) / z), sig: `${cam?.width}x${cam?.height}x${z}` };
}

function paintTexture(scene, key, w, h) {
    if (scene.textures.exists(key)) scene.textures.remove(key);
    const tex = scene.textures.createCanvas(key, w, h);
    const g = tex.getContext();
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const a = BAND_ALPHA[bandAt(x, y, w, h)];
            if (!a) continue;
            g.fillStyle = `rgba(255,255,255,${a})`;
            g.fillRect(x, y, 1, 1);
        }
    }
    tex.refresh();
    tex.setFilter?.(NEAREST);
}

function layout(scene, s) {
    const v = viewOf(scene);
    const size = textureSize(v.w, v.h);
    paintTexture(scene, s.key, size.w, size.h);
    s.img.setTexture?.(s.key);
    s.img.setPosition(Math.round((scene.cameras.main.width || v.w) / 2), Math.round((scene.cameras.main.height || v.h) / 2));
    s.sig = v.sig;
}

function create(scene) {
    const key = 'atmo_vignette';
    const v = viewOf(scene);
    const size = textureSize(v.w, v.h);
    paintTexture(scene, key, size.w, size.h);
    const cam = scene.cameras.main;
    const img = scene.add.image(Math.round((cam.width || v.w) / 2), Math.round((cam.height || v.h) / 2), key)
        .setOrigin(0.5, 0.5).setScrollFactor(0).setScale(PIXEL).setDepth(VIGNETTE_DEPTH).setAlpha(0).setVisible(false);
    return { scene, key, img, refs: 0, sig: v.sig, alpha: 0, tint: null };
}

function release(s) {
    try { s.img.destroy(); } catch (e) { /* scene gone */ }
    try { if (s.scene?.textures?.exists?.(s.key)) s.scene.textures.remove(s.key); } catch (e) { /* gone */ }
}

export const vignetteEffect = {
    label: 'Screen vignette',
    cheap: true,
    build(roomId, cfg, ctx) {
        const scene = ctx.scene;
        if (!scene) return null;
        if (shared && shared.scene !== scene) { release(shared); shared = null; }   // a new scene: the old sprite is gone
        if (!shared) shared = create(scene);
        shared.refs++;
        return { owner: shared };
    },
    update(time, dt, rooms) {
        const s = shared;
        if (!s) return;
        const here = window.currentPlayerRoom;
        const entry = rooms.get(here);
        const target = entry ? strengthOf(entry.ctx.cfg) : 0;
        if (entry) {
            const tint = colorOf(entry.ctx.cfg);
            if (tint !== s.tint) { s.tint = tint; s.img.setTint(tint); }
        }
        if (viewOf(s.scene).sig !== s.sig) layout(s.scene, s);   // the camera was resized
        const next = easeStrength(s.alpha, target, dt);
        if (next === s.alpha && s.img.visible === (next > 0)) return;
        s.alpha = next;
        s.img.setAlpha(next).setVisible(next > 0);
    },
    destroy(roomId, state) {
        const s = state?.owner;
        if (!s || s !== shared) return;
        if (--s.refs > 0) return;
        release(s);
        shared = null;
    },
};

registerEffect('vignette', vignetteEffect);

/** Test and proof hook: the live shared sprite record (or null). */
export const sharedVignette = () => shared;
