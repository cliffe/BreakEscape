/**
 * screenLight: in a dim room, a person close to a lit screen and facing it (or standing in front of it) is
 * gently lit in the screen's colour, cooled towards blue. It fades when they walk away, the screen goes off or the room's lights
 * come up. Someone behind a screen and facing away, or across the room, gets nothing.
 *
 * Config: `screenLight: true | { strength, reach }`
 *   strength  0.05..0.6, default 0.45: the tint at its strongest (right at the screen, room fully dark)
 *   reach     tiles from the screen's glow centre to the person's feet, 1..3, default 2
 *
 * Drawn on the person only, never the wall behind them: a copy of their sprite (same frame, flip, origin, scale),
 * cropped to the head and body (UPPER of the frame), tinted the screen colour and added (ADD) just above
 * them in depth (above the breathing image, sprite-breath.js). While a seated or posed figure's head and
 * shoulders are down 1px, the rows above the cut are drawn by a second image moved down with them. A seated
 * player is copied from the seat sprite (people.js playerFigure). It sits under the light map, so the room's light dims it too: someone in the screen's own pool
 * shows it clearly, someone further back in the dark much less. One copy per person, at most MAX_PEOPLE, made at
 * build and tracked by the room (no textures are made; the copy shows the person's own texture). It has no input,
 * so taps are unaffected, and names, labels and the HUD above the light map are untouched. A room without the
 * lighting system shows nothing.
 * Screens are lighting.js's own emitters (effect 'screen', not indicators or LED racks), so a screen switched
 * off by a variant (intensity 0) or hidden stops lighting faces. "Dim" is read from the room's current ambient:
 * full tint at or below luma 0.35, none from 0.6 up (a lit office is about 0.79), so lights coming up fade it.
 * Who is near which screen is worked out every 200 ms (skipped while the room is lit and nobody is still
 * glowing). The tint eases by elapsed time in update, so it never jumps and fades at the same speed at any
 * frame rate. The copies are placed on the scene's postupdate, after physics and seating.js have moved the
 * sprites, so they don't trail a walker.
 */
import { registerEffect } from './registry.js';
import { npcsIn, playerFigure } from './people.js';

const RESCAN_MS = 200;
const MAX_PEOPLE = 6;
const MAX_SCREENS = 24;
const UPPER = 0.62;                        // share of the frame lit, from the top: head and body, not the legs
export const GLOW_GAIN = 0.8;              // the copy's alpha at full weight, times strength and dimness
export const BEHIND = 1.5;                 // behind the screen, distance counts this much more (the glow faces the camera)
export const NEAR = 24;                    // px: full weight within this of the glow centre, then it falls off
const EASE = 0.12;                         // per EASE_MS of elapsed time: about half a second in or out
const EASE_MS = 1000 / 30;
const FRONT_SLACK = 4;                     // px: level with the screen still counts as in front
export const FACING_ONLY = 0.85;           // in front or facing it, not both
export const DEFAULT_STRENGTH = 0.45;
const TILE = 32;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const D = Math.SQRT1_2;
export const DIRS = {
    down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0],
    'down-left': [-D, D], 'down-right': [D, D], 'up-left': [-D, -D], 'up-right': [D, -D],
};

export function screenLightOptions(cfg) {
    const c = isObj(cfg) ? cfg : {};
    const num = (v, d, lo, hi) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? clamp(Number(v), lo, hi) : d);
    return { strength: num(c.strength, DEFAULT_STRENGTH, 0.05, 0.6), reach: num(c.reach, 2, 1, 3) * TILE };
}

/** How dim the room is, 0 (lit) .. 1 (dark), from its ambient colour (0xrrggbb). */
export function dimFactor(ambient) {
    if (!Number.isFinite(ambient)) return 0;
    const r = ((ambient >> 16) & 255) / 255, g = ((ambient >> 8) & 255) / 255, b = (ambient & 255) / 255;
    return 1 - smooth(0.35, 0.6, 0.2126 * r + 0.7152 * g + 0.0722 * b);
}

/**
 * How much a screen at (sx, sy) lights a person standing at (px, py) (bodyPoint: their feet) who faces `dir`,
 * 0..1. The feet, not the face: a player standing against the desk has their face (and their sprite's centre)
 * north of the screen's glow centre while their feet are in front of it. Zero beyond `reach` or when the person is behind the
 * screen (north of it; screens face the camera) and not turned towards it. In front and facing it: full; one of
 * the two: FACING_ONLY. Full within NEAR, then falls off smoothly to nothing at `reach`, so someone two tiles
 * back gets clearly less than someone at the desk. Behind the screen the distance counts BEHIND times over.
 */
export function faceWeight(sx, sy, px, py, dir, reach) {
    const dx = px - sx, dy = py - sy;
    const inFront = dy > -FRONT_SLACK;
    const d = Math.hypot(dx, dy) * (inFront ? 1 : BEHIND);
    if (!(reach > 0) || d >= reach) return 0;
    const f = DIRS[dir];
    const facing = !!f && (d < 1 || -(dx * f[0] + dy * f[1]) / d > 0.5);
    if (!inFront && !facing) return 0;
    return (1 - smooth(Math.min(NEAR, reach / 2), reach, d)) * (inFront && facing ? 1 : FACING_ONLY);
}

const centre = { x: 0, y: 0 };

/** Lit screens in a lighting room state, as { x, y, color, k } (k = brightness share, 0..1). */
export function litScreens(lightState, out = []) {
    out.length = 0;
    const em = lightState?.emitters;
    if (!Array.isArray(em)) return out;
    for (let i = 0; i < em.length && out.length < MAX_SCREENS; i++) {
        const e = em[i];
        const def = e?.def, obj = e?.obj;
        if (!def || e.indicator || e.leds?.length || def.effect !== 'screen') continue;
        if (!((def.intensity ?? 0) > 0.01) || !obj || obj.active === false || obj.visible === false) continue;
        const c = obj.getCenter ? obj.getCenter(centre) : obj;
        out.push({ x: c.x, y: c.y + (def.offsetY || 0), color: def.color ?? 0x9fd4ff, k: clamp(def.intensity / 0.65, 0, 1) });
    }
    return out;
}

/** Where a figure stands: the middle of its physics body (the feet), else the sprite's centre. */
export function bodyPoint(spr) {
    const b = spr?.body;
    if (b && Number.isFinite(b.y) && Number.isFinite(b.height)) return { x: b.x + (b.width || 0) / 2, y: b.y + b.height / 2 };
    return { x: spr.x, y: spr.y };
}

function playerHidden(p) {
    if (!p || p.active === false || playerFigure(p).visible === false) return true;
    try { return !!(window.playerHealth?.isKO?.() || window.playerIsKnockedOut?.()); } catch (e) { return false; }
}

function directionOf(spr, isPlayer) {
    if (isPlayer) return spr.direction;
    return window.npcBehaviorManager?.getBehavior?.(spr.npcId)?.direction ?? spr.direction ?? 'down';
}

const npcScratch = [];

/** The people in a room now (people.js), and the player when they are in it. */
function peopleIn(roomId, out) {
    out.length = 0;
    for (const s of npcsIn(roomId, npcScratch)) out.push([s, false]);
    const p = window.player;
    if (window.currentPlayerRoom === roomId && !playerHidden(p)) out.push([p, true]);
    return out;
}

/** One room's rescan: set each person's target weight and colour from the best screen near them. */
export function rescan(state, lightState, people) {
    const screens = litScreens(lightState, state.screens);
    for (const rec of state.recs) rec.target = 0;
    if (screens.length) {
        for (const [spr, isPlayer] of people) {
            const dir = directionOf(spr, isPlayer);
            const at = bodyPoint(spr);
            let best = 0, color = 0;
            for (const s of screens) {
                const w = faceWeight(s.x, s.y, at.x, at.y, dir, state.opts.reach) * s.k;
                if (w > best) { best = w; color = s.color; }
            }
            if (best <= 0) continue;
            let rec = state.recs.find(r => r.spr === spr);
            if (!rec) {
                if (state.recs.length >= MAX_PEOPLE) continue;
                rec = { spr, isPlayer, cur: 0, target: 0, color };
                state.recs.push(rec);
            }
            rec.target = best; rec.color = color;
        }
    }
    return state;
}

const scratchPeople = [];

/** The screen colour cooled towards blue (less red, a little less green), so warm hair or skin does not turn yellow. */
export function coolColor(c) {
    const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
    return (Math.round(r * 0.45) << 16) | (Math.round(g * 0.8) << 8) | Math.max(b, 200);
}

/** Make the hidden copies a room can use (a body and a head image each), tracked by the room. */
function makeGlows(ctx, n) {
    const out = [];
    const add = ctx?.scene?.add;
    if (!add?.image) return out;
    const make = () => {
        const img = add.image(0, 0, '__WHITE').setVisible(false).setAlpha(0);
        img.setBlendMode?.(1);                          // Phaser.BlendModes.ADD
        return ctx.track(img) ? img : null;
    };
    for (let i = 0; i < n; i++) {
        const img = make(), head = img && make();
        if (!head) break;
        out.push({ img, head, rec: null, key: null, frame: null, cut: null, color: -1 });
    }
    return out;
}

function hide(img) { if (img.visible) img.setVisible(false); }

/** Lay one of a person's images over their sprite, `dy` px lower. */
function place(img, spr, dy, alpha) {
    img.setOrigin(spr.originX ?? 0.5, spr.originY ?? 0.5).setScale(spr.scaleX ?? 1, spr.scaleY ?? 1)
        .setFlipX?.(!!spr.flipX);
    img.setFlipY?.(!!spr.flipY);
    img.setRotation?.(spr.rotation || 0);
    img.setPosition(spr.x, spr.y + dy).setDepth((spr.depth ?? spr.y) + 0.002).setAlpha(alpha).setVisible(true);
}

/** Place each record's copy over its person (every frame), and hide copies with nobody to light. */
export function placeGlows(state, dim) {
    const glows = state.glows;
    if (!glows?.length) return;
    for (const g of glows) if (g.rec && !state.recs.includes(g.rec)) g.rec = null;
    for (const r of state.recs) {
        if (r.glow && r.glow.rec === r) continue;
        r.glow = glows.find(g => !g.rec) || null;
        if (r.glow) r.glow.rec = r;
    }
    for (const g of glows) {
        const r = g.rec, img = g.img, head = g.head;
        const spr = r?.isPlayer ? playerFigure(r.spr) : r?.spr;
        const a = r ? state.opts.strength * dim * r.cur * GLOW_GAIN : 0;
        if (!spr || !(a > 0.004) || spr.active === false || spr.visible === false || !spr.texture || !spr.frame) {
            hide(img); hide(head);
            continue;
        }
        const key = spr.texture.key, fr = spr.frame.name, cut = spr.breathCut ?? null;
        const fresh = g.key !== key || g.frame !== fr;
        if (fresh) {
            img.setTexture(key, fr); head.setTexture(key, fr);
            g.key = key; g.frame = fr;
        }
        if (fresh || g.cut !== cut) {
            const w = spr.frame.width, upper = Math.round(spr.frame.height * UPPER);
            // breathing out: the head image covers screen rows 1..cut, so the body starts at the row after
            if (cut === null) img.setCrop?.(0, 0, w, upper);
            else {
                img.setCrop?.(0, cut + 1, w, Math.max(0, upper - cut - 1));
                head.setCrop?.(0, 0, w, Math.min(cut, upper));
            }
            g.cut = cut;
        }
        const col = coolColor(r.color);
        if (g.color !== col) { img.setTint?.(col); head.setTint?.(col); g.color = col; }
        const alpha = Math.min(1, a) * (spr.alpha ?? 1);
        place(img, spr, 0, alpha);
        if (cut === null) hide(head);
        else place(head, spr, spr.scaleY ?? 1, alpha);
    }
}

/** Move each tint towards its target by `dt` ms, and drop those that have faded out. */
function ease(recs, dt) {
    const k = 1 - (1 - EASE) ** (dt / EASE_MS);
    for (let i = recs.length - 1; i >= 0; i--) {
        const r = recs[i];
        const target = r.spr?.active === false ? 0 : r.target;
        r.cur += (target - r.cur) * k;
        if (target === 0 && r.cur < 0.01) recs.splice(i, 1);
    }
}

export const screenLightEffect = {
    label: 'Screen light on faces',
    cheap: true,
    build(roomId, cfg, ctx) {
        const state = { opts: screenLightOptions(cfg), recs: [], screens: [], acc: RESCAN_MS, dim: 0, place: null,
            glows: makeGlows(ctx, MAX_PEOPLE) };
        const events = ctx?.scene?.events;
        if (events?.on) {
            state.place = () => placeGlows(state, state.dim);
            events.on('postupdate', state.place);
        }
        return state;
    },

    destroy(roomId, state, ctx) {
        if (state?.place) ctx?.scene?.events?.off?.('postupdate', state.place);
    },

    update(time, dt, rooms) {
        for (const { state, ctx } of rooms.values()) {
            if (!state) continue;
            ease(state.recs, dt);
            const ls = window.lightingSystem?.rooms?.get?.(ctx.roomId);
            state.acc += dt;
            if (state.acc >= RESCAN_MS) {
                state.acc = 0;
                if (!ls) state.recs.length = 0;
                else if (dimFactor(ls.drawAmbient) > 0 || state.recs.length) rescan(state, ls, peopleIn(ctx.roomId, scratchPeople));
            }
            state.dim = ls ? dimFactor(ls.drawAmbient) : 0;
            if (!state.place) placeGlows(state, state.dim);      // no scene events: place now
        }
    },
};

registerEffect('screenLight', screenLightEffect);
