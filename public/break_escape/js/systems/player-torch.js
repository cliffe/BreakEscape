/**
 * The player's phone light (docs/LIGHTING.md, "The player's phone light"): in a dark room the phone torch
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
 * bright. The light hides when something drawn in front of the player covers its pixel (furniture, a wall
 * layer, a person in front). Whole pixels, no scaling. Visual only: the beam's start moves to the light;
 * sight, stealth and NPCs read nothing here. Client only, nothing synced.
 *
 * One static import, utils/constants.js (no imports of its own): a test harness that copies this file must
 * copy that one too. core/game.js imports this module dynamically.
 */

import { LIGHT_DEPTH } from '../utils/constants.js';

export const TORCH_TEXTURE = 'player_phone_light';
export const RAISE_MS = 700;   // still this long before the phone comes up: a short stop never flickers the pose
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

/** { rows, grip } for a compass, mirrored for the west side. */
export function lightShape(compass) {
    const own = LIGHT_SHAPES[compass];
    if (own) return own;
    const src = LIGHT_SHAPES[SIDE_OF[compass]];
    if (!src) return null;
    const w = src.rows[0].length;
    return { rows: src.rows.map(r => [...r].reverse().join('')), grip: [w - 1 - src.grip[0], src.grip[1]] };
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
 * What the light does this frame, from plain facts (tests drive this directly):
 *   { show: false } | { show: true, hand: [x, y], compass, held }   and raise: true when the phone should come up.
 * ctx: beamOn, lantern, anchors (this look's frame map or null), frameName, flipX, pose (playerPoses.cur or null),
 *      moving, stillMs, gunEntry (gun_anchors.json entry for the facing, or undefined), blocked (a pose may not start)
 */
export function decideLight(ctx) {
    if (!ctx.beamOn || ctx.lantern) return { show: false };
    const pose = ctx.pose;
    if (pose && !pose.torch) return { show: false };   // the hand is busy: use, drink, phone, the revolver
    if (pose?.torch) {
        const hand = point(pose.hand);
        return hand && MIRROR[pose.compass] ? { show: true, hand, compass: pose.compass, held: true } : { show: false };
    }
    let compass = frameCompass(ctx.frameName);
    let hand = point(ctx.anchors?.[ctx.frameName]);
    if (!compass || !hand) return { show: false };
    if (ctx.flipX) { hand = [ANCHOR_FRAME - 1 - hand[0], hand[1]]; compass = MIRROR[compass]; }
    const raise = !ctx.moving && !ctx.blocked && ctx.stillMs >= RAISE_MS && ctx.gunEntry !== undefined && usableGun(ctx.gunEntry);
    return { show: true, hand, compass, held: false, raise };
}

/** Would the revolver's rules give a pose for this entry (a point or a free pose)? "unsuitable" and none: no. */
export function usableGun(entry) {
    if (point(entry)) return true;
    return !!(entry && typeof entry === 'object' && point(entry.hand));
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
        this.origin = { x: 0, y: 0, on: false };   // the beam's start, world px (beamOrigin)
        this.masks = new Map();   // texture frame -> alpha mask, read once, for the cover test
        this.maskCanvas = null;
        this.dead = false;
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

    /** The beam's start (lighting.js stampTorch), or null for the old start at the player. */
    beamOrigin() {
        return this.shown && this.origin.on ? this.origin : null;
    }

    hide() {
        if (!this.shown) return;
        this.shown = false;
        this.origin.on = false;
        this.body?.setVisible?.(false);
        this.light?.setVisible?.(false);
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
            this.hide();
            return;
        }
        this.load();
        if (!this.anchors) return;
        const now = this.scene?.time?.now ?? Date.now();
        const moving = isWalking(p);
        if (moving) this.stillSince = null;
        else if (this.stillSince === null) this.stillSince = now;
        const poses = w.playerPoses;
        const compass = COMPASS[p.direction] || 'south';
        const look = p.texture?.key;
        const ctx = {
            beamOn: true, lantern: !!ls.playerTorchLantern,
            anchors: this.anchors[look] || null, frameName: p.frame?.name, flipX: !!p.flipX,
            pose: poses?.cur || null, moving, stillMs: this.stillSince === null ? 0 : now - this.stillSince,
            gunEntry: this.gun ? this.gun[look]?.[compass] ?? null : undefined,
            blocked: !poses || !!poses.blocked?.() || !!w.MinigameFramework?.currentMinigame
        };
        let d = decideLight(ctx);
        if (d.raise && poses.torchHold?.(ctx.gunEntry)) d = decideLight({ ...ctx, pose: poses.cur });
        if (!d.show || (p.visible === false && !d.held)) {
            if (ctx.lantern && poses?.cur?.torch) poses.release();
            this.hide();
            return;
        }
        if (!this.ensureTexture()) return;
        this.place(p, d, ls.playerTorchK ?? 1);
    }

    place(p, d, k) {
        const { rows, grip } = lightShape(d.compass);
        const sx = p.scaleX ?? 1, sy = p.scaleY ?? 1;
        const x = p.x + (d.hand[0] - grip[0] - (p.displayOriginX ?? ANCHOR_FRAME / 2)) * sx;
        const y = p.y + (d.hand[1] - grip[1] - (p.displayOriginY ?? ANCHOR_FRAME / 2)) * sy;
        const depth = p.depth || 0;
        this.body.setFrame(`${d.compass}:phone`).setPosition(x, y).setScale(sx, sy).setDepth(depth + 0.4).setVisible(true);
        // the beam starts at the middle of the light's cells
        let lx = 0, ly = 0, n = 0;
        rows.forEach((row, ry) => { for (let rx = 0; rx < row.length; rx++) if (row[rx] === 'L') { lx += rx; ly += ry; n++; } });
        const ox = x + (lx / n + 0.5) * sx, oy = y + (ly / n + 0.5) * sy;
        this.origin.x = ox; this.origin.y = oy; this.origin.on = true;
        const covered = this.covered(ox, oy, depth);
        this.light.setFrame(`${d.compass}:light`).setPosition(x, y).setScale(sx, sy)
            .setAlpha(Math.min(1, 2 * Math.max(0, k))).setVisible(!covered);
        this.shown = true;
    }

    /** Is the world point (x, y) under something drawn in front of the player (depth above it, below the light map)? */
    covered(x, y, depth) {
        const list = this.scene?.children?.list;
        if (!list) return false;
        for (let i = 0; i < list.length; i++) {
            const o = list[i];
            if (!o || o === this.body || o === this.light || o.visible === false || o.alpha === 0) continue;
            if (!(o.depth > depth + 0.5) || o.depth >= LIGHT_DEPTH) continue;
            if (o.scrollFactorX !== undefined && o.scrollFactorX !== 1) continue;   // HUD
            if (o.type === 'TilemapLayer') {
                const t = o.getTileAtWorldXY?.(x, y);
                if (t && t.index > 0) return true;
                continue;
            }
            const f = o.frame;
            if (!f || !o.texture || typeof o.displayOriginX !== 'number') continue;
            const sx = o.scaleX || 1, sy = o.scaleY || 1;
            let lx = Math.floor((x - o.x) / sx + o.displayOriginX);
            const ly = Math.floor((y - o.y) / sy + o.displayOriginY);
            if (lx < 0 || ly < 0 || lx >= f.width || ly >= f.height) continue;
            if (o.flipX) lx = f.width - 1 - lx;
            if (this.opaqueAt(o.texture, f, lx, ly)) return true;
        }
        return false;
    }

    /** One alpha read, from a mask made the first time this frame is tested. Unreadable: covered by its box. */
    opaqueAt(texture, f, x, y) {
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
                m = { w, ox: f.x || 0, oy: f.y || 0, a: new Uint8Array(w * h) };
                for (let i = 0; i < w * h; i++) m.a[i] = data[i * 4 + 3];
            } catch (e) { m = null; }
            this.masks.set(id, m);
        }
        if (!m) return true;
        const ix = x - m.ox, iy = y - m.oy;   // a trimmed frame's cut sits inside its full size
        if (ix < 0 || iy < 0 || ix >= m.w || iy * m.w + ix >= m.a.length) return false;
        return m.a[iy * m.w + ix] > 0;
    }

    destroy() {
        this.dead = true;
        this.hide();
        try { this.body?.destroy(); this.light?.destroy(); } catch (e) { /* the scene took them */ }
        this.body = this.light = null;
    }
}

/** Install once per scene (core/game.js, after player-poses.js). Returns the instance. */
export function installPlayerTorch(scene) {
    const w = win();
    w.playerTorch?.destroy?.();
    const inst = new PlayerTorch(scene);
    w.playerTorch = inst;
    scene?.events?.once?.('shutdown', () => inst.destroy());
    scene?.events?.on?.('postupdate', () => { try { inst.update(); } catch (e) { /* never break a frame */ } });
    return inst;
}
