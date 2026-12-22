/**
 * companion/picture.js - a picture of the game canvas for a feedback item.
 *
 * Phaser's renderer.snapshot() of the main canvas only: DOM overlays (minigames, this
 * panel, typed fields) are not in it. No tab capture in slice 1. PNG first; if that is
 * over the server's 1.5 MB cap, JPEG; if still over, no picture. Resolves null on any
 * failure or after a timeout, so a missing picture never blocks a save.
 */
export const PICTURE_MAX = 1.5 * 1024 * 1024;

/** Decoded size of a data URL's base64 payload, in bytes. */
export function dataUrlBytes(url) {
    if (typeof url !== 'string') return Infinity;
    const i = url.indexOf(',');
    const b64 = i >= 0 ? url.slice(i + 1) : url;
    const pad = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
    return Math.floor(b64.length * 3 / 4) - pad;
}

function snap(renderer, type, quality, timeoutMs) {
    return new Promise((resolve) => {
        let done = false;
        const finish = (v) => { if (!done) { done = true; resolve(v); } };
        const timer = setTimeout(() => finish(null), timeoutMs);
        try {
            renderer.snapshot((img) => {
                clearTimeout(timer);
                const src = img?.src;
                finish(typeof src === 'string' && src.startsWith('data:image/') ? src : null);
            }, type, quality);
        } catch (e) {
            clearTimeout(timer);
            finish(null);
        }
    });
}

export async function takePicture(win = globalThis, { maxBytes = PICTURE_MAX, timeoutMs = 1500 } = {}) {
    const renderer = win?.game?.renderer;
    if (!renderer || typeof renderer.snapshot !== 'function') return null;
    const png = await snap(renderer, 'image/png', undefined, timeoutMs);
    if (png && dataUrlBytes(png) <= maxBytes) return png;
    const jpg = await snap(renderer, 'image/jpeg', 0.8, timeoutMs);
    if (jpg && dataUrlBytes(jpg) <= maxBytes) return jpg;
    return null;
}
