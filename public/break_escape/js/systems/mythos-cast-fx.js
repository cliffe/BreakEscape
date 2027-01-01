/**
 * What a cast looks and sounds like: the cry in a 2 px speech bubble over the player, and pixel
 * WiFi rings travelling from the player to the device. Whole-pixel squares only, no smoothing.
 * Bubble and signal together take under 1.5 s.
 */
import { pixelText, pixelTextBox } from '../utils/pixel-text.js';

export const SIGNAL_MS = 800;
export const STILL_MS = 700;
export const BUBBLE_MS = 1200;
export const SOUND = 'card_scan';
const PX = 2;
const DEPTH = 1e6;
const FILL = 0xffffff;
const LINE = 0x1b2a41;
export const SIGNAL_COLOUR = 0xb26bff;

const snap = (v) => Math.round(v / PX) * PX;

/** The 2 px squares of an arc of radius r about (cx, cy), facing `angle`. Pure. */
export function ringPixels(cx, cy, r, angle, spread = 0.9) {
    const out = [];
    const seen = new Set();
    const step = PX / Math.max(r, PX);
    for (let a = angle - spread; a <= angle + spread + 1e-9; a += step) {
        const x = snap(cx + Math.cos(a) * r);
        const y = snap(cy + Math.sin(a) * r);
        const key = `${x},${y}`;
        if (!seen.has(key)) { seen.add(key); out.push({ x, y }); }
    }
    return out;
}

/**
 * The rings at time t (0 to 1). Three arcs, one behind another, growing as they go. With `fail`
 * they stop half way and fade out. Pure.
 */
export function signalRings(from, to, t, { fail = false } = {}) {
    const angle = Math.atan2(to.y - from.y, to.x - from.x);
    const reach = fail ? 0.5 : 1;
    const rings = [];
    for (let i = 0; i < 3; i++) {
        const p = t * 1.4 - i * 0.2;
        if (p < 0 || p > 1) continue;
        rings.push({
            x: from.x + (to.x - from.x) * p * reach,
            y: from.y + (to.y - from.y) * p * reach,
            r: 6 + p * 10, angle, alpha: fail ? 1 - p : 1
        });
    }
    return rings;
}

/** Reduced motion: one still WiFi mark, half way (and faint when it does not get there). Pure. */
export function stillRings(from, to, { fail = false } = {}) {
    const angle = Math.atan2(to.y - from.y, to.x - from.x);
    const at = fail ? 0.25 : 0.5;
    const x = from.x + (to.x - from.x) * at;
    const y = from.y + (to.y - from.y) * at;
    return [6, 12, 18].map(r => ({ x, y, r, angle, alpha: fail ? 0.4 : 1 }));
}

function draw(g, rings) {
    g.clear();
    for (const ring of rings) {
        const pixels = ringPixels(ring.x, ring.y, ring.r, ring.angle);
        g.fillStyle(LINE, ring.alpha);
        for (const p of pixels) g.fillRect(p.x - PX, p.y - PX, PX * 3, PX * 3);
        g.fillStyle(SIGNAL_COLOUR, ring.alpha);
        for (const p of pixels) g.fillRect(p.x, p.y, PX, PX);
    }
}

/** The cry over the player's head. Returns the function that takes it down. */
export function showCry(scene, player, text) {
    const x = Math.round(player.x), y = Math.round(player.y - 44);
    const label = pixelText(scene, x, y, text, { scale: 1, color: LINE, origin: 0.5 });
    const box = pixelTextBox(label);
    const w = snap(box.width + 16), h = snap(box.height + 10);
    const g = scene.add.graphics();
    const left = x - w / 2, top = y - h / 2;
    g.fillStyle(FILL, 1);
    g.fillRect(left + PX, top + PX, w - 2 * PX, h - 2 * PX);
    g.fillStyle(LINE, 1);
    g.fillRect(left + PX, top, w - 2 * PX, PX);
    g.fillRect(left + PX, top + h - PX, w - 2 * PX, PX);
    g.fillRect(left, top + PX, PX, h - 2 * PX);
    g.fillRect(left + w - PX, top + PX, PX, h - 2 * PX);
    g.fillRect(x - PX, top + h, PX * 2, PX * 2);   // the tail
    g.setDepth(DEPTH);
    label.setDepth(DEPTH + 1);
    return () => { g.destroy(); label.destroy(); };
}

/**
 * Play the signal. Resolves true when it has run, false when `abort()` said to stop on the way.
 * `now` and `later` are the clock, for the tests.
 */
export function playSignal(scene, from, to, { fail = false, still = false, abort = () => false,
    now = () => Date.now(), later = (fn, ms) => setTimeout(fn, ms) } = {}) {
    const g = scene.add.graphics();
    g.setDepth(DEPTH);
    const length = still ? STILL_MS : SIGNAL_MS;
    const start = now();
    if (still) draw(g, stillRings(from, to, { fail }));
    return new Promise((resolve) => {
        const finish = (done) => { g.destroy(); resolve(done); };
        const frame = () => {
            if (abort()) return finish(false);
            const t = (now() - start) / length;
            if (t >= 1) return finish(true);
            if (!still) draw(g, signalRings(from, to, t, { fail }));
            later(frame, 33);
        };
        frame();
    });
}
