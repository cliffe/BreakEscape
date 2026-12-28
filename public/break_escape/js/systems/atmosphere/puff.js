/**
 * Small pixel clouds shared by steam and coldBreath: one small texture for every room, a fixed pool of images per
 * room, and the pure maths of one puff's life (where it is, which frame, how faint). Nothing is created per frame.
 *
 * The texture is drawn once, in code: SHAPES lumpy cloud shapes, each in STAGES frames that grow, widen and break
 * up (stage 0 a few pixels, the last stage ragged with holes and loose pixels). Every pixel is either white (the
 * body) or RIM grey (the edge and loose bits), at one alpha each, so a puff stays crisp at the game's own pixel
 * scale: images are never scaled, a puff grows by stepping through its shape's frames. A puff picks one shape at
 * random when it starts. The texture is shared, so no room tracks it; it stays in the game's texture manager.
 *
 * Puffs sit just above their source in depth and below the light map (LIGHT_DEPTH), so the room's light
 * multiplies them: in a dark room they are dim grey, never a glow. They are plain images with no input, so they
 * never catch a tap, and names, labels and the HUD all draw above the light map.
 */
export const PUFF_KEY = 'atmo-cloud';
export const CELL = 16;                  // px per frame, square
export const SHAPES = 4;
export const STAGES = 4;
export const RIM = [196, 204, 218];
/** Alpha of the body and of the rim and loose pixels, per stage (the last stage is thinner). */
export const BODY_ALPHA = [1, 1, 0.9, 0.7];
export const RIM_ALPHA = [0.7, 0.65, 0.6, 0.5];
/** Each shape's lumps: [x, y, radius] in units of the stage's size, from the cell's centre. */
export const LUMPS = [
    [[-0.45, 0.1, 0.55], [0.1, -0.2, 0.65], [0.5, 0.15, 0.5]],
    [[-0.3, -0.1, 0.6], [0.35, 0.05, 0.55], [0, 0.3, 0.45], [-0.62, 0.25, 0.35]],
    [[0, -0.15, 0.6], [-0.42, 0.2, 0.45], [0.45, 0.25, 0.45]],
    [[-0.2, 0, 0.55], [0.35, -0.25, 0.45], [0.52, 0.2, 0.35], [-0.58, -0.2, 0.3]],
];
const SIZE = [2.8, 3.8, 4.8, 5.8];       // px: half-width of a stage before widening
const WIDEN = [1, 1.1, 1.2, 1.35];      // the cloud widens more than it grows taller
const TALL = [1, 0.95, 0.85, 0.8];
const HOLES = [0, 0, 0.06, 0.3];         // share of body pixels dropped: the last stage breaks up
const LOOSE = [0, 1, 2, 4];              // loose pixels just outside the edge

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** A small seeded random source (mulberry32), so the shapes are the same every load. */
export function seeded(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** Frame name for a shape and stage. */
export const frameName = (shape, stage) => `c${shape}_${stage}`;

/**
 * One cloud frame as RGBA bytes (cell x cell): pixels inside any of the shape's lumps are filled, the outer band
 * is RIM grey and the rest white; edge pixels are randomly dropped or added (lumpy), later stages lose some body
 * pixels (break up) and gain loose pixels round the edge. Deterministic for a shape and stage.
 */
export function cloudPixels(shape, stage, cell = CELL) {
    const out = new Uint8ClampedArray(cell * cell * 4);
    const lumps = LUMPS[((shape % SHAPES) + SHAPES) % SHAPES];
    const k = clamp(stage | 0, 0, STAGES - 1);
    const rnd = seeded(1000 + shape * 37 + k * 11);
    const c = (cell - 1) / 2, sx = SIZE[k] * WIDEN[k], sy = SIZE[k] * TALL[k];
    const field = (x, y) => {
        const u = (x - c) / sx, v = (y - c) / sy;
        let f = -Infinity;
        for (const [lx, ly, r] of lumps) f = Math.max(f, 1 - Math.hypot(u - lx, v - ly) / r);
        return f;
    };
    const put = (x, y, rgb, a) => {
        const i = (y * cell + x) * 4;
        out[i] = rgb[0]; out[i + 1] = rgb[1]; out[i + 2] = rgb[2]; out[i + 3] = Math.round(a * 255);
    };
    const WHITE = [255, 255, 255];
    const edge = [];
    for (let y = 0; y < cell; y++) {
        for (let x = 0; x < cell; x++) {
            const f = field(x, y);
            let inside = f > 0;
            if (f > 0 && f < 0.18 && rnd() < 0.35) inside = false;          // lumpy edge: a bite
            if (f <= 0 && f > -0.15 && rnd() < 0.25) inside = true;         // lumpy edge: a bump
            if (!inside) { if (f > -0.6 && f <= -0.15) edge.push([x, y]); continue; }
            if (rnd() < HOLES[k] * (f < 0.35 ? 1.6 : 0.6)) continue;        // breaking up, more at the edge
            const rim = f < 0.38 - 0.05 * k;
            put(x, y, rim ? RIM : WHITE, rim ? RIM_ALPHA[k] : BODY_ALPHA[k]);
        }
    }
    for (let n = 0; n < LOOSE[k] && edge.length; n++) {
        const [x, y] = edge.splice(Math.floor(rnd() * edge.length), 1)[0];
        put(x, y, RIM, RIM_ALPHA[k]);
    }
    return out;
}

/** Make the shared cloud texture once (a later call is a no-op): SHAPES rows of STAGES frames. Returns the key, or null with no scene. */
export function ensurePuffTexture(scene) {
    const tm = scene?.textures;
    if (!tm?.createCanvas) return null;
    if (tm.exists?.(PUFF_KEY)) return PUFF_KEY;
    const tex = tm.createCanvas(PUFF_KEY, CELL * STAGES, CELL * SHAPES);
    if (!tex) return null;
    const ctx2d = tex.getContext();
    for (let s = 0; s < SHAPES; s++) {
        for (let k = 0; k < STAGES; k++) {
            const img = ctx2d.createImageData(CELL, CELL);
            img.data.set(cloudPixels(s, k));
            ctx2d.putImageData(img, k * CELL, s * CELL);
            tex.add?.(frameName(s, k), 0, k * CELL, s * CELL, CELL, CELL);
        }
    }
    tex.refresh();
    tex.setFilter?.(1);               // NEAREST: crisp pixels
    return PUFF_KEY;
}

/**
 * Make a pool of `n` hidden puff images, each handed to ctx.track (the registry destroys them with the room and
 * enforces its sprite cap). Returns the puff records actually made.
 */
export function makePool(scene, ctx, n) {
    const out = [];
    const key = ensurePuffTexture(scene);
    if (!key || !scene.add?.image) return out;
    for (let i = 0; i < n; i++) {
        const spr = scene.add.image(0, 0, key, frameName(0, 0)).setOrigin(0.5, 0.5).setVisible(false).setAlpha(0);
        if (!ctx.track(spr)) break;
        out.push({ spr, live: false, age: 0, life: 1, x0: 0, y0: 0, vx: 0, vy: 0, sway: 0, peak: 0.2, phase: 0, fadeIn: 0.25,
            shape: 0, from: 0, to: STAGES - 1, shown: '', tail: 1 });
    }
    return out;
}

/** A free puff from the pool, or null (the cap holds: the caller just skips this puff). */
export function freePuff(pool) {
    for (const p of pool) if (!p.live) return p;
    return null;
}

/** Start a puff: world position, velocity (px/s), sideways sway (px), life (ms), peak alpha, the share of its
 * life it takes to fade in (fadeIn, default 0.25), how long it holds before fading out (tail: under 1 holds
 * longer, default 1), its cloud shape (default: one at random) and the stages it
 * grows through (from..to, default 0..STAGES-1). */
export function startPuff(p, o) {
    p.live = true; p.age = 0;
    p.x0 = o.x; p.y0 = o.y; p.vx = o.vx || 0; p.vy = o.vy || 0;
    p.sway = o.sway || 0; p.phase = o.phase || 0;
    p.life = Math.max(100, o.life || 1000);
    p.peak = o.peak ?? 0.2; p.fadeIn = clamp(o.fadeIn ?? 0.25, 0.05, 0.9); p.tail = clamp(o.tail ?? 1, 0.2, 2);
    p.shape = Number.isInteger(o.shape) ? ((o.shape % SHAPES) + SHAPES) % SHAPES : Math.floor(Math.random() * SHAPES);
    p.from = clamp(o.from ?? 0, 0, STAGES - 1); p.to = clamp(o.to ?? STAGES - 1, p.from, STAGES - 1);
    return p;
}

/**
 * Where a puff is at its age, written into `out` ({ x, y, stage, frame, alpha }): it fades in over the first
 * `fadeIn` share of its life (a quarter by default) and out over the rest (smooth both ways), steps through its
 * stages (grows, widens, breaks up) in equal shares of its life, drifts, and sways more the further it has gone.
 * `light` (0..1) dims it.
 */
export function puffFrame(p, out = {}, light = 1) {
    const t = clamp(p.age / p.life, 0, 1);
    const fi = p.fadeIn ?? 0.25;
    const up = t < fi ? t / fi : ((1 - t) / (1 - fi)) ** (p.tail ?? 1);
    const a = up * up * (3 - 2 * up);
    const sec = p.age / 1000;
    out.x = p.x0 + p.vx * sec + p.sway * Math.min(1, t * 2) * Math.sin(p.phase + t * Math.PI * 2);
    out.y = p.y0 + p.vy * sec;
    out.stage = Math.min(p.to, p.from + Math.floor(t * (p.to - p.from + 1)));
    out.frame = frameName(p.shape, out.stage);
    out.alpha = p.peak * a * (0.55 + 0.45 * clamp(light, 0, 1));
    return out;
}

const frame = { x: 0, y: 0, stage: 0, frame: '', alpha: 0 };

/** Advance every live puff in a pool by dtMs and place its image; a finished puff hides and goes back to the pool. */
export function stepPool(pool, dtMs, light = 1) {
    for (const p of pool) {
        if (!p.live) continue;
        p.age += dtMs;
        if (p.age >= p.life) { p.live = false; p.spr.setVisible(false).setAlpha(0); continue; }
        puffFrame(p, frame, light);
        if (p.shown !== frame.frame) { p.shown = frame.frame; p.spr.setFrame?.(frame.frame); }
        p.spr.setPosition(Math.round(frame.x), Math.round(frame.y)).setAlpha(frame.alpha).setVisible(true);
    }
}

/** The room's light share 0..1 from the lighting system (read only), 1 without one. */
export function roomLight(roomId) {
    const st = window.lightingSystem?.rooms?.get?.(roomId);
    const lv = st?.drawLevel ?? st?.level;
    return Number.isFinite(lv) ? clamp(lv, 0, 1) : 1;
}
