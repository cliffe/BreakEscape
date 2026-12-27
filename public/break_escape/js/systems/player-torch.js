/**
 * The player's phone light (README_scenario_design.md, "The player's phone light"): in a dark room the phone torch
 * beam (lighting.js stampTorch) leaves a small light the player visibly holds, walking and standing.
 *
 * Shown only while lighting.js stamped the beam on its last redraw (playerTorchOn: the player's room is below
 * full light) and that room has no playerLantern. The hand points come from
 * assets/characters/torch_anchors.json (tools/torch_anchors.py), per look and walk or idle frame: the right
 * hand facing N, NE, E, SE and S, the near (left) hand facing W, SW and NW. A look or frame with no point
 * (unknown looks, sitting, fighting, KO frames) shows no light, and the beam starts where it always did.
 *
 * Standing: after RAISE_MS still, the player holds the phone out in the use pose (player-poses.js torchHold)
 * where gun_anchors.json gives that look and facing a usable hand (the revolver's rules); otherwise the light
 * stays in the lowered hand. Any other pose (use, drink, phone, the revolver), sitting, a fight or a knock-out
 * wins: the held pose drops and the light hides while the hand is busy.
 *
 * Drawn as two images on one script-made texture (made once): a very dark phone under the light map, so it
 * darkens with the player, and the light itself just above the light map (LIGHT_DEPTH + 1), so it stays
 * bright. The light hides when something solid drawn in front of the player covers its pixel (furniture, a
 * wall layer, a person in front); fog, rain, dust, glows, floor shadows and faded walls do not count (covered).
 * During a hop or jump (player-effects.js) the phone and light go with the copy sprite (player.hopCopy).
 * Whole pixels, no scaling. Visual only: the beam's start moves to the light, easing between hand and body
 * over EASE_MS; sight, stealth and NPCs read nothing here. Client only, nothing synced.
 *
 * One static import, utils/constants.js (no imports of its own): a test harness that copies this file must
 * copy that one too. core/game.js imports this module dynamically.
 */

import { LIGHT_DEPTH } from '../utils/constants.js';

export const TORCH_TEXTURE = 'player_phone_light';
export const RAISE_MS = 700;   // still this long before the phone comes up: a short stop never flickers the pose
export const EASE_MS = 120;    // the beam's start moves between hand and body over this long
export const COVER_ALPHA = 0.6;   // thinner than this (object x tile or layer x pixel alpha) hides nothing
const SNAP_PX = 32;            // the player moved further than this in one frame: a teleport, no easing
const BODY_DY = 4;             // the beam's start with no light in the hand (lighting.js stampTorch)
const SHADOW_KEY = 'atmo_shadow_';   // atmosphere/shadows.js textures
const ANCHOR_FRAME = 80;
const LIGHT_RGB = [255, 250, 226];
const PHONE_RGB = [14, 14, 20];

const COMPASS = Object.freeze({
    right: 'east', left: 'west', up: 'north', down: 'south',
    'up-right': 'north-east', 'up-left': 'north-west', 'down-right': 'south-east', 'down-left': 'south-west'
});
const MIRROR = Object.freeze({
    east: 'west', west: 'east', 'south-east': 'south-west', 'south-west': 'south-east',
    'north-east': 'north-west', 'north-west': 'north-east', north: 'north', south: 'south'
});

/**
 * The phone in the hand, per facing: rows of 'P' (phone, dark) and 'L' (the light), and the grip cell put on
 * the hand point. West-side views are mirrors of the east side.
 */
export const LIGHT_SHAPES = Object.freeze({
    east: { rows: ['PL', 'PL'], grip: [0, 0] },
    'south-east': { rows: ['PL', '.L'], grip: [0, 0] },
    south: { rows: ['PP', 'LL'], grip: [0, 0] },
    north: { rows: ['LL', 'PP'], grip: [0, 1] },
    'north-east': { rows: ['.L', 'PL'], grip: [0, 1] }
});
const SIDE_OF = { west: 'east', 'south-west': 'south-east', 'north-west': 'north-east' };

function buildShape(compass) {
    let src = LIGHT_SHAPES[compass], mirrored = false;
    if (!src) { src = LIGHT_SHAPES[SIDE_OF[compass]]; mirrored = true; }
    if (!src) return null;
    const w = src.rows[0].length;
    const rows = mirrored ? src.rows.map(r => [...r].reverse().join('')) : src.rows;
    const grip = mirrored ? [w - 1 - src.grip[0], src.grip[1]] : src.grip;
    // the middle of the light's cells, from the shape's top left (the beam starts here)
    let lx = 0, ly = 0, n = 0;
    rows.forEach((row, ry) => { for (let rx = 0; rx < row.length; rx++) if (row[rx] === 'L') { lx += rx; ly += ry; n++; } });
    return Object.freeze({ rows, grip, cx: n ? lx / n + 0.5 : 0.5, cy: n ? ly / n + 0.5 : 0.5 });
}
const SHAPES = Object.freeze(Object.fromEntries(Object.keys(MIRROR).map(c => [c, buildShape(c)])));

/** { rows, grip, cx, cy } for a compass (west side mirrored from the east side), made once at load. */
export function lightShape(compass) {
    return SHAPES[compass] || null;
}

/** The compass in a walk, idle or pose frame name ('walk_south-west_frame_002' -> 'south-west'), or null. */
export function frameCompass(name) {
    const m = /^(?:walk|breathing-idle|pose_[a-z]+)_([a-z-]+)_frame_\d+$/.exec(String(name || ''));
    return m && MIRROR[m[1]] ? m[1] : null;
}

/** A hand point [x, y] inside the 80 x 80 frame, or null. */
function point(v) {
    return Array.isArray(v) && v.length === 2 && v.every(n => Number.isInteger(n) && n >= 0 && n < ANCHOR_FRAME) ? v : null;
}

const win = () => (typeof window !== 'undefined' ? window : globalThis);
const isWalking = (p) => {
    const v = p.body?.velocity;
    return !!(p.isMoving || (v && (Math.abs(v.x) > 1 || Math.abs(v.y) > 1)));
};

/**
 * What the light does this frame, from plain facts (tests drive this directly). Fills and returns out:
 *   { show: false } or { show: true, hx, hy, compass, held }, with raise: true when the phone should come up.
 * ctx: beamOn, lantern, anchors (this look's frame map or null), frameName, flipX, pose (playerPoses.cur or null),
 *      moving, stillMs, gunEntry (gun_anchors.json entry for the facing, or undefined), blocked (a pose may not start)
 * out is reused by the caller, so a frame with the light on allocates nothing.
 */
export function decideLight(ctx, out = {}) {
    out.show = false; out.held = false; out.raise = false;
    if (!ctx.beamOn || ctx.lantern) return out;
    const pose = ctx.pose;
    if (pose && !pose.torch) return out;   // the hand is busy: use, drink, phone, the revolver
    if (pose?.torch) {
        const hand = point(pose.hand);
        if (!hand || !MIRROR[pose.compass]) return out;
        out.show = true; out.hx = hand[0]; out.hy = hand[1]; out.compass = pose.compass; out.held = true;
        return out;
    }
    let compass = frameCompass(ctx.frameName);
    const hand = point(ctx.anchors?.[ctx.frameName]);
    if (!compass || !hand) return out;
    let hx = hand[0];
    if (ctx.flipX) { hx = ANCHOR_FRAME - 1 - hx; compass = MIRROR[compass]; }
    out.show = true; out.hx = hx; out.hy = hand[1]; out.compass = compass;
    out.raise = !ctx.moving && !ctx.blocked && ctx.stillMs >= RAISE_MS && ctx.gunEntry !== undefined && usableGun(ctx.gunEntry);
    return out;
}

/**
 * Would the revolver's rules give a held-out pose for this entry (a point, or a free pose that borrows a use
 * pose)? "unsuitable", none, and a gun-only atlas entry (which hides the player under its own frame): no.
 */
export function usableGun(entry) {
    if (point(entry)) return true;
    return !!(entry && typeof entry === 'object' && point(entry.hand) && typeof entry.atlas !== 'string');
}

export class PlayerTorch {
    constructor(scene) {
        this.scene = scene;
        this.anchors = null;      // torch_anchors.json
        this.gun = null;          // gun_anchors.json (the held-out pose)
        this.wanted = false;
        this.body = null;         // the dark phone (under the light map)
        this.light = null;        // the light (just above it)
        this.shown = false;
        this.stillSince = null;
        this.origin = { dx: 0, dy: 0, on: false };   // the beam's start, from the player's position (beamOrigin)
        this.handX = 0; this.handY = 0;   // the light's last offset from the player
        this.blend = 0;                   // 0: the beam starts at the body, 1: at the hand
        this.seen = false;                // the last frame's time, place and room are good to ease from
        this.lastTime = 0; this.lastX = 0; this.lastY = 0; this.lastRoom = null;
        this.masks = new Map();   // texture frame -> alpha mask, read once, for the cover test
        this.maskCanvas = null;
        this.dead = false;
        this.ctx = {};            // reused every frame (decideLight's facts)
        this.out = {};            // reused every frame (decideLight's answer)
    }

    /** Fetch the hand points once, the first time a dark room needs them. A failure is silent: the beam as before. */
    load() {
        if (this.wanted) return;
        this.wanted = true;
        const w = win();
        const base = `${w.breakEscapeConfig?.assetsPath || '/break_escape/assets'}/characters`;
        const get = (name) => Promise.resolve().then(() => w.fetch(`${base}/${name}`)).then(r => (r?.ok ? r.json() : null)).catch(() => null);
        get('torch_anchors.json').then((d) => { this.anchors = d && typeof d === 'object' ? d : null; });
        const poses = w.playerPoses;
        if (poses?.anchors) this.gun = poses.anchors;
        else get('gun_anchors.json').then((d) => { this.gun = d && typeof d === 'object' ? d : null; });
    }

    /**
     * The beam's start as an offset from the player, so lighting.js stampTorch adds this frame's position;
     * null for the old start at the player.
     */
    beamOrigin() {
        return this.origin.on ? this.origin : null;
    }

    hide() {
        if (!this.shown) return;
        this.shown = false;
        this.body?.setVisible?.(false);
        this.light?.setVisible?.(false);
    }

    /** No phone and no hand origin, at once (lit room, lantern room, a hop with no copy). */
    reset() {
        this.hide();
        this.origin.on = false;
        this.blend = 0;
        this.seen = false;
    }

    /** Move the beam's start towards the hand or the body; a new start, teleport or room change snaps. */
    ease(p, now, toHand) {
        const room = win().currentPlayerRoom;
        const snap = !this.seen || room !== this.lastRoom
            || Math.abs(p.x - this.lastX) > SNAP_PX || Math.abs(p.y - this.lastY) > SNAP_PX;
        const step = snap ? 1 : Math.max(0, now - this.lastTime) / EASE_MS;
        this.blend = toHand ? Math.min(1, this.blend + step) : Math.max(0, this.blend - step);
        this.seen = true;
        this.lastTime = now; this.lastX = p.x; this.lastY = p.y; this.lastRoom = room;
        const o = this.origin, b = this.blend;
        o.on = b > 0;
        o.dx = this.handX * b;
        o.dy = BODY_DY + (this.handY - BODY_DY) * b;
    }

    /** The texture, made once: one cell a compass for the phone and one for the light. */
    ensureTexture() {
        if (this.body && this.light) return true;
        const textures = this.scene?.textures;
        if (!textures) return false;
        try {
            if (!textures.exists(TORCH_TEXTURE)) {
                const compasses = Object.keys(MIRROR);
                const cell = 4;
                const tex = textures.createCanvas(TORCH_TEXTURE, cell * compasses.length, cell * 2);
                const ctx = tex.getContext();
                compasses.forEach((c, i) => {
                    const { rows } = lightShape(c);
                    rows.forEach((row, y) => [...row].forEach((ch, x) => {
                        if (ch === '.') return;
                        const rgb = ch === 'L' ? LIGHT_RGB : PHONE_RGB;
                        ctx.fillStyle = `rgb(${rgb.join(',')})`;
                        ctx.fillRect(i * cell + x, (ch === 'L' ? cell : 0) + y, 1, 1);
                    }));
                    tex.add(`${c}:phone`, 0, i * cell, 0, cell, cell);
                    tex.add(`${c}:light`, 0, i * cell, cell, cell, cell);
                });
                tex.refresh();
            }
            this.body = this.scene.add.image(0, 0, TORCH_TEXTURE, 'south:phone').setOrigin(0, 0).setVisible(false);
            this.light = this.scene.add.image(0, 0, TORCH_TEXTURE, 'south:light').setOrigin(0, 0).setVisible(false);
            this.light.setDepth(LIGHT_DEPTH + 1);
            return true;
        } catch (e) { return false; }
    }

    /** Per frame (postupdate, after player-poses.js). */
    update() {
        const w = win();
        const ls = w.lightingSystem;
        const p = w.player;
        // Lit rooms, no lighting, no player: nothing to do
        if (this.dead || !ls?.playerTorchOn || !p || p.active === false) {
            if (w.playerPoses?.cur?.torch) w.playerPoses.release();
            this.stillSince = null;
            this.reset();
            return;
        }
        this.load();
        if (!this.anchors) return;
        const now = this.scene?.time?.now ?? Date.now();
        const moving = isWalking(p);
        if (moving) this.stillSince = null;
        else if (this.stillSince === null) this.stillSince = now;
        const poses = w.playerPoses;
        // A hop or jump hides the player and moves a copy sprite (player-effects.js): the hand is the copy's
        let v = p;
        if (p.alpha < 0.5) {
            const copy = p.hopCopy;
            if (!copy || copy.active === false || !copy.frame) { this.reset(); return; }
            v = copy;
        }
        const compass = COMPASS[p.direction] || 'south';
        const look = p.texture?.key;
        const ctx = this.ctx;
        ctx.beamOn = true; ctx.lantern = !!ls.playerTorchLantern;
        ctx.anchors = this.anchors[look] || null; ctx.frameName = v.frame?.name; ctx.flipX = !!v.flipX;
        ctx.pose = poses?.cur || null; ctx.moving = moving; ctx.stillMs = this.stillSince === null ? 0 : now - this.stillSince;
        ctx.gunEntry = this.gun ? this.gun[look]?.[compass] ?? null : undefined;
        ctx.blocked = v !== p || !poses || !!poses.blocked?.() || !!w.MinigameFramework?.currentMinigame;
        let d = decideLight(ctx, this.out);
        if (d.raise && poses.torchHold?.(ctx.gunEntry)) { ctx.pose = poses.cur; d = decideLight(ctx, this.out); }
        if (ctx.lantern) {
            if (poses?.cur?.torch) poses.release();
            this.reset();
            return;
        }
        if (!d.show || (v === p && p.visible === false && !d.held)) {
            this.hide();
            this.ease(p, now, false);
            return;
        }
        if (!this.ensureTexture()) return;
        this.place(p, v, d, ls.playerTorchK ?? 1);
        this.ease(p, now, true);
    }

    /** Draw at v's hand: the player, or the copy sprite of a hop. */
    place(p, v, d, k) {
        const shape = SHAPES[d.compass];
        const sx = v.scaleX ?? 1, sy = v.scaleY ?? 1;
        const x = v.x + (d.hx - shape.grip[0] - (v.displayOriginX ?? ANCHOR_FRAME / 2)) * sx;
        const y = v.y + (d.hy - shape.grip[1] - (v.displayOriginY ?? ANCHOR_FRAME / 2)) * sy;
        this.body.setFrame(`${d.compass}:phone`).setPosition(x, y).setScale(sx, sy).setDepth((v.depth || 0) + 0.4).setVisible(true);
        const ox = x + shape.cx * sx, oy = y + shape.cy * sy;
        this.handX = ox - p.x; this.handY = oy - p.y;
        const covered = this.covered(ox, oy, p.depth || 0, v);
        this.light.setFrame(`${d.compass}:light`).setPosition(x, y).setScale(sx, sy)
            .setAlpha(Math.min(1, 2 * Math.max(0, k))).setVisible(!covered);
        this.shown = true;
    }

    /**
     * Is the world point (x, y) under something solid drawn in front of the player? Atmosphere layers (depth
     * LIGHT_DEPTH - 1 and up), blended sprites, floor shadows and anything under COVER_ALPHA do not count.
     */
    covered(x, y, depth, self) {
        const list = this.scene?.children?.list;
        if (!list) return false;
        for (let i = 0; i < list.length; i++) {
            const o = list[i];
            if (!o || o === this.body || o === this.light || o === self || o.visible === false) continue;
            if (!(o.depth > depth + 0.5) || o.depth >= LIGHT_DEPTH - 1) continue;
            const alpha = o.alpha ?? 1;
            if (alpha < COVER_ALPHA || o.blendMode > 0) continue;   // NORMAL is 0 (SKIP_CHECK, -1, inherits it)
            if (o.scrollFactorX !== undefined && o.scrollFactorX !== 1) continue;   // HUD
            if (o.type === 'TilemapLayer') {
                const t = o.getTileAtWorldXY?.(x, y);
                if (t && t.index > 0 && t.visible !== false && (t.alpha ?? 1) * alpha >= COVER_ALPHA) return true;
                continue;
            }
            const f = o.frame;
            if (!f || !o.texture || typeof o.displayOriginX !== 'number') continue;
            if (o.texture.key?.startsWith(SHADOW_KEY)) continue;
            const sx = o.scaleX || 1, sy = o.scaleY || 1;
            // displayOrigin is measured on the untrimmed size (realWidth), so test against that
            const fw = f.realWidth || f.width, fh = f.realHeight || f.height;
            let lx = Math.floor((x - o.x) / sx + o.displayOriginX);
            let ly = Math.floor((y - o.y) / sy + o.displayOriginY);
            if (lx < 0 || ly < 0 || lx >= fw || ly >= fh) continue;
            if (o.flipX) lx = fw - 1 - lx;
            if (o.flipY) ly = fh - 1 - ly;
            if (this.opaqueAt(o.texture, f, lx, ly, COVER_ALPHA * 255 / alpha)) return true;
        }
        return false;
    }

    /** Is the pixel's alpha at least min? From a mask made the first time this frame is tested. Unreadable: covered by its box. */
    opaqueAt(texture, f, x, y, min = COVER_ALPHA * 255) {
        const id = `${texture.key}\u0000${f.name}`;
        let m = this.masks.get(id);
        if (m === undefined) {
            m = null;
            try {
                const src = f.source?.image;
                const w = f.cutWidth, h = f.cutHeight;
                const c = this.maskCanvas || (this.maskCanvas = document.createElement('canvas'));
                c.width = w; c.height = h;
                const g = c.getContext('2d', { willReadFrequently: true });
                g.clearRect(0, 0, w, h);
                g.drawImage(src, f.cutX, f.cutY, w, h, 0, 0, w, h);
                const data = g.getImageData(0, 0, w, h).data;
                // a trimmed frame's cut sits at spriteSourceSize inside its full size (Phaser keeps the cut
                // position in cutX/cutY, so neither f.x nor cutX is the offset we want)
                const ss = f.data?.trim ? f.data.spriteSourceSize : null;
                m = { w, h, ox: ss?.x || 0, oy: ss?.y || 0, a: new Uint8Array(w * h) };
                for (let i = 0; i < w * h; i++) m.a[i] = data[i * 4 + 3];
            } catch (e) { m = null; }
            this.masks.set(id, m);
        }
        if (!m) return true;
        const ix = x - m.ox, iy = y - m.oy;
        if (ix < 0 || iy < 0 || ix >= m.w || iy >= m.h) return false;
        return m.a[iy * m.w + ix] >= min;
    }

    destroy() {
        this.dead = true;
        this.reset();
        try { this.body?.destroy(); this.light?.destroy(); } catch (e) { /* the scene took them */ }
        this.body = this.light = null;
    }
}

/**
 * Install once per scene (core/game.js, after player-poses.js). Returns the instance. A restart of the same
 * scene revives the instance (one postupdate listener, ever); its images went with the old scene.
 */
export function installPlayerTorch(scene) {
    const w = win();
    const live = (inst) => scene?.events?.once?.('shutdown', () => inst.destroy());
    if (w.playerTorch?.scene === scene) {
        const same = w.playerTorch;
        if (same.dead) {
            same.dead = false;
            same.shown = false;
            same.stillSince = null;
            same.reset();
            same.masks.clear();
            live(same);
        }
        return same;
    }
    w.playerTorch?.destroy?.();
    const inst = new PlayerTorch(scene);
    w.playerTorch = inst;
    live(inst);
    scene?.events?.on?.('postupdate', () => { try { inst.update(); } catch (e) { /* never break a frame */ } });
    return inst;
}
