/**
 * credits-stills.js — still pictures over the eldritch credits sea (scenario key "creditsStills").
 * bond-visualiser.js loads it with a dynamic import only when a mission lists stills.
 *
 * The credits start on the sea; the first still comes after the first credits item (8 s at most),
 * the others are spread evenly over what is left, and the last one stays. Timing is read from the
 * roll's own clock, so PAUSE and skip move the stills with the text. Whole-number scale in device
 * pixels, sitting on the bottom of the credits band so the text plates (top of the band) cover
 * little of it; the screen edge crops a still that is larger. A window taller than it is wide takes
 * a still at least as wide as itself. The sea is dimmed behind a still that is up.
 */
export const STILL_W = 480;
export const STILL_H = 270;
export const MAX_STILLS = 6;
export const FADE_MS = 1500;
export const TICK_MS = 250;
export const FIRST_STILL_MAX_MS = 8000;
export const DIM_OPACITY = 0.88;

// Folders and a .png name of plain characters: no "..", scheme, leading slash, query or markup
const SAFE_NAME = /^(?:[A-Za-z0-9_-][A-Za-z0-9_.-]*\/)*[A-Za-z0-9_-][A-Za-z0-9_.-]*\.png$/;

export function safeStillName(name) {
    return typeof name === 'string' && !name.includes('..') && SAFE_NAME.test(name);
}

/**
 * Scale and top-left (CSS px) of a still in a W x H window at devicePixelRatio dpr. Each still pixel
 * is `scale` whole device pixels, on whole device pixels, as eldritch-sea-view.js sceneSize does.
 * band: the credits band as { top, bottom } margins (CSS px). The still's bottom edge goes on the
 * band's, or its top on the band's top when the band is too short. Without a band, or when the
 * still is as tall as the window, it is centred.
 *
 * Taller than wide: the smallest scale that covers the width. The bottom edge never passes the
 * band's (the buttons are under it); with band.card (the bottom of the closing card, CSS px) the
 * still is centred between the card and there.
 */
export function stillRect(W, H, dpr = 1, band = null) {
    const r = dpr > 0 ? dpr : 1;
    const dw = Math.round((W > 0 ? W : 0) * r), dh = Math.round((H > 0 ? H : 0) * r);
    const upright = dh > dw;
    const scale = Math.max(1, upright ? Math.ceil(dw / STILL_W) : Math.floor(Math.min(dw / STILL_W, dh / STILL_H)));
    const sw = STILL_W * scale, sh = STILL_H * scale;
    let top = Math.floor((dh - sh) / 2);
    if (band && sh < dh) {
        const onBottom = Math.floor((H - band.bottom) * r) - sh;
        if (!upright) top = Math.min(dh - sh, Math.max(0, Math.ceil(band.top * r), onBottom));
        else {
            const between = band.card > 0 ? Math.floor((band.card * r + onBottom) / 2) : onBottom;
            top = Math.max(0, Math.min(between, onBottom));
        }
    }
    return { scale, width: sw / r, height: sh / r, left: Math.floor((dw - sw) / 2) / r, top: top / r };
}

/**
 * How many of `count` stills are up at `elapsed` of `total` ms: 0 is the bare sea. The first comes
 * at `firstAt` (FIRST_STILL_MAX_MS at most), the others at even steps over the rest of the roll.
 * A roll that has ended shows them all.
 */
export function stillsShown(elapsed, total, count, firstAt = FIRST_STILL_MAX_MS) {
    if (!(count > 0) || !(total > 0) || !(elapsed > 0)) return 0;
    if (elapsed >= total) return count;
    const first = Math.min(FIRST_STILL_MAX_MS, Math.max(0, firstAt));
    if (elapsed < first) return 0;
    return Math.min(count, 1 + Math.floor(((elapsed - first) * count) / (total - first)));
}

/**
 * The layer on `host` (#bond-vis-overlay, above the sea and under its controls).
 * files: names under `base`. clock() gives { elapsed, total, firstAt } in ms; band() the credits
 * band for stillRect. Returns { update, destroy }, or null when no name is usable.
 */
export function createCreditsStills({ host, files, base, clock, band = () => null, win = globalThis.window }) {
    const names = (Array.isArray(files) ? files : []).filter(safeStillName).slice(0, MAX_STILLS);
    if (!names.length) return null;
    const doc = win.document;
    const layer = doc.createElement('div');
    layer.className = 'bv-stills';
    layer.setAttribute('aria-hidden', 'true');
    const dim = doc.createElement('div');   // under the stills, over the sea
    dim.className = 'bv-stills-dim';
    dim.style.opacity = '0';
    layer.appendChild(dim);

    let stills = names.map((name) => {
        const img = doc.createElement('img');
        const still = { img, loaded: false, up: false };
        img.className = 'bv-still';
        img.alt = '';
        img.style.opacity = '0';
        img.onload = () => { still.loaded = true; update(); };
        img.onerror = () => {   // left out: the others share the time
            img.remove();
            stills = stills.filter((s) => s !== still);
            update();
        };
        img.src = `${base}/${name}`;
        layer.appendChild(img);
        return still;
    });

    function place() {
        const r = stillRect(win.innerWidth, win.innerHeight, win.devicePixelRatio || 1, band());
        for (const { img } of stills) {
            Object.assign(img.style, { width: `${r.width}px`, height: `${r.height}px`, left: `${r.left}px`, top: `${r.top}px` });
        }
    }

    // Earlier stills stay up under the next one, so the sea does not show through mid-fade
    // and one that is up stays up when a later failure changes the steps. Placed again here too: a
    // change of pixel ratio or of the band need not fire a resize.
    function update() {
        place();
        const { elapsed, total, firstAt } = clock();
        const shown = stillsShown(elapsed, total, stills.length, firstAt);
        const cut = !!win.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
        const transition = cut ? 'none' : `opacity ${FADE_MS}ms linear`;
        stills.forEach((still, i) => {
            still.up ||= still.loaded && i < shown;
            still.img.style.transition = transition;
            still.img.style.opacity = still.up ? '1' : '0';
        });
        dim.style.transition = transition;
        dim.style.opacity = stills.some((s) => s.up) ? String(DIM_OPACITY) : '0';
    }

    host.appendChild(layer);
    update();
    win.addEventListener('resize', place);
    win.addEventListener('orientationchange', place);
    const timer = win.setInterval(update, TICK_MS);

    return {
        update,
        destroy() {
            win.clearInterval(timer);
            win.removeEventListener('resize', place);
            win.removeEventListener('orientationchange', place);
            for (const { img } of stills) {
                img.onload = img.onerror = null;
                img.removeAttribute('src');   // stops a download still running
            }
            stills = [];
            layer.remove();
        },
    };
}
