/**
 * dropShadows (EH2 slice A2): a soft ellipse under props with a floor footprint, under NPCs and under the player.
 *
 * World sprites at the owner's depth minus 0.01 (never over LIGHT_DEPTH), so the light map darkens them with the
 * rest of the room; nothing is stamped into the light map. Alpha is a base value times the owner's behindWallK
 * (behind-wall-fade.js), so a shadow fades with a character behind the back wall. Textures are generated at native
 * size in a few widths (no scaling), three dither steps plus clear. At most 48 sprites a room; props are made once
 * at build (and follow an owner that moves), characters are made as they show up in the shared 30 Hz update and
 * move only while on screen.
 *
 * Config (atmosphere.dropShadows): true | { alpha: 0..0.6 (0.35), props: false, npcs: false }.
 *
 * Skipped on purpose (so a shadow never lies about what is on the floor):
 *   - wall-hung items: anything on the back wall (sprite.elevation > 0) or named like a poster, painting, clock,
 *     window, sign, mirror, board or shelf-unit; rugs, mats, carpets and floor decals (stains, puddles, splats);
 *   - small things resting on a table (they belong to the table's footprint) and anything under 12 px wide;
 *   - a seated player or NPC (the chair carries the shadow; an NPC counts as seated only once its behaviour has
 *     taken the chair or sofa place, not while a reserved chair is still being walked to) and a knocked-out NPC or
 *     player (the body is lying down);
 *   - a prop whose ellipse would reach above floor row y 64 (room-local), i.e. one flush against the back wall.
 *
 * Accepted: props are read once at build, so items added to the room afterwards (drops, spawned items) get no shadow.
 * A character shadow that is destroyed is given back to the registry (ctx.untrack) so churning NPCs never fill the cap.
 */
import { registerEffect } from './registry.js';
import { LIGHT_DEPTH, spritePaddingBottom } from '../../utils/constants.js';

export const SHADOW_CAP = 48;            // sprites a room may hold
export const PROP_CAP = 40;              // of those, the most props may take (8 stay free for people)
export const DEFAULT_ALPHA = 0.35;
export const ALPHA_RANGE = [0, 0.6];
export const WIDTHS = [16, 24, 32, 48, 64, 96];
export const MIN_PROP_WIDTH = 12;
export const MIN_PROP_HEIGHT = 10;
export const CHAR_WIDTH = 32;
const VIEW_MARGIN = 64;
const FLOOR_TOP = 64;                    // room-local y where the floor starts (two wall rows above it)
const NEAREST = 1;                       // Phaser FilterMode.NEAREST

const WALL_HUNG = /poster|painting|picture|frame|clock|window|sign|mirror|notice|board|plaque|curtain|banner|map\b/i;
const FLAT = /rug|carpet|\bmat\b|mat\d|doormat|decal|stain|puddle|splat|blood|scorch|chalk|ritual|circle|rune/i;

const clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v));

/** The width bucket (a generated texture size) nearest to a footprint width. */
export function bucketFor(width) {
    let best = WIDTHS[0];
    for (const w of WIDTHS) if (Math.abs(w - width) < Math.abs(best - width)) best = w;
    return best;
}

export const shadowHeight = (w) => Math.max(6, Math.round(w * 0.375));   // 32 wide gives 12 high

/**
 * The dither mask of one shadow texture: 1 where a pixel is drawn. Centre solid, then a checkerboard band, then a
 * sparse band (every other pixel of every other row), then clear. Pure; length w * h.
 */
export function shadowMask(w, h) {
    const out = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const dx = (x + 0.5 - w / 2) / (w / 2);
            const dy = (y + 0.5 - h / 2) / (h / 2);
            const r = Math.sqrt(dx * dx + dy * dy);
            let on = 0;
            if (r < 0.55) on = 1;
            else if (r < 0.8) on = (x + y) % 2 === 0 ? 1 : 0;
            else if (r < 1) on = (x % 2 === 0 && y % 2 === 0) ? 1 : 0;
            out[y * w + x] = on;
        }
    }
    return out;
}

/** Where a prop's shadow goes: centre and bucket width, from the sprite's drawn rectangle. Pure. */
export function propFootprint(s) {
    const w = s.displayWidth ?? s.width ?? 0;
    const h = s.displayHeight ?? s.height ?? 0;
    const left = s.x - w * (s.originX ?? 0);
    const bottom = s.y + h * (1 - (s.originY ?? 0));
    return { cx: Math.round(left + w / 2), cy: Math.round(bottom - 1), w: bucketFor(w) };
}

/**
 * A character's bottom padding for its shadow. NPCs carry it (_paddingBottom, or isAtlas true or false), so
 * spritePaddingBottom answers. The live player carries neither: player.js gives its 80px atlas frame an 18x10 body
 * at (31, 66) and never sets isAtlas, so spritePaddingBottom fell back to the legacy 4 and the shadow sat 2px low.
 * For it the padding is read from the body, as atlasBodyMetrics places one: the feet row 3px into the body, the
 * depth line 5px under the feet (80 - 66 - 8 = 6, the atlas value). Pure.
 */
export function charPaddingBottom(s) {
    if (Number.isFinite(s?._paddingBottom) || typeof s?.isAtlas === 'boolean') return spritePaddingBottom(s);
    const frameH = s?.height ?? s?.displayHeight;
    // From the body's centre, which seating keeps fixed while it shrinks the body to mount a seat
    // (seating.js): the standing body's centre is 3px above its feet-row value.
    const pad = frameH - (s?.body?.offset?.y + s?.body?.height / 2) - 3;
    return Number.isFinite(pad) && pad >= 0 ? pad : spritePaddingBottom(s);
}

/** Where a character's shadow goes (feet row + 1 under its sprite). Pure. */
export function charFootprint(s) {
    const h = s.displayHeight ?? s.height ?? 0;
    const bottom = s.y + h * (1 - (s.originY ?? 0.5));
    const feet = bottom - charPaddingBottom(s) - 5;
    return { cx: Math.round(s.x), cy: Math.round(feet + 1), w: CHAR_WIDTH };
}

/** The shadow's alpha: the base times the owner's back-wall fade (1 when it has none). */
export const shadowAlpha = (base, owner) => base * Math.min(1, Math.max(0, owner?.behindWallK ?? 1));

/** The shadow's depth: just under its owner, and always under the light map. */
export const shadowDepth = (owner) => Math.min((owner?.depth ?? 0) - 0.01, LIGHT_DEPTH - 1);

const nameOf = (s) => `${s.texture?.key ?? ''} ${s.scenarioData?.type ?? ''} ${s.name ?? ''}`;

/** Does this prop get a shadow? false for the skipped kinds listed in the header. Pure. */
export function propWantsShadow(s, onTable = false) {
    if (!s || s._isNPC || s.doorProperties || s.isDoor) return false;
    if ((s.elevation ?? 0) > 0) return false;
    const w = s.displayWidth ?? s.width ?? 0;
    const h = s.displayHeight ?? s.height ?? 0;
    if (w < MIN_PROP_WIDTH || h < MIN_PROP_HEIGHT) return false;
    if (onTable) return false;
    const n = nameOf(s);
    return !(WALL_HUNG.test(n) || FLAT.test(n));
}

function alphaOf(cfg) {
    const a = Number(cfg?.alpha);
    return Number.isFinite(a) ? clamp(a, ALPHA_RANGE) : DEFAULT_ALPHA;
}

function textureFor(ctx, roomId, w) {
    const h = shadowHeight(w);
    const key = `atmo_shadow_${roomId}_${w}`;
    const scene = ctx.scene;
    if (scene.textures.exists(key)) return key;
    ctx.trackTexture(key);
    const tex = scene.textures.createCanvas(key, w, h);
    const g = tex.getContext();
    const mask = shadowMask(w, h);
    g.fillStyle = '#000000';
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (mask[y * w + x]) g.fillRect(x, y, 1, 1);
    tex.refresh();
    tex.setFilter?.(NEAREST);
    return key;
}

function makeShadow(ctx, state, w, cx, cy, owner) {
    const key = textureFor(ctx, state.roomId, w);
    const img = ctx.scene.add.image(cx, cy, key).setOrigin(0.5, 0.5).setDepth(shadowDepth(owner)).setAlpha(0).setVisible(false);
    if (!ctx.track(img)) return null;
    state.count++;
    return img;
}

/** Table-top things: every sprite listed in a table's _tableItems, collected once. */
function tableTopSet(objects) {
    const set = new Set();
    for (const id in objects) {
        const items = objects[id]?._tableItems;
        if (items instanceof Set) for (const m of items) set.add(m);
    }
    return set;
}

function onScreen(view, x, y) {
    return !view || (x > view.x - VIEW_MARGIN && x < view.right + VIEW_MARGIN && y > view.y - VIEW_MARGIN && y < view.bottom + VIEW_MARGIN);
}

function alive(s) { return !!s && !!s.scene && s.active !== false; }

/** Does this seat hold `id`: a one-place chair by seatedBy, a sofa or bench in one of its _places. */
function holds(seat, id) {
    if (seat.seatedBy === id) return true;
    const places = seat._places;
    if (places) for (const k in places) if (places[k] === id) return true;
    return false;
}

/**
 * Is the NPC really sitting? Its behaviour has taken the seat (behavior._seat) and the seat lists it. A chair only
 * reserved for an NPC that is still walking over (seatedBy set early) does not count.
 */
function seatedNpc(sprite) {
    const id = sprite.npcId;
    if (!id) return false;
    const chair = window.npcBehaviorManager?.getBehavior?.(id)?._seat?.chair;
    return !!chair && holds(chair, id);
}

function npcDown(sprite) {
    try { return !!sprite.npcId && window.npcHostileSystem?.isNPCKO?.(sprite.npcId) === true; } catch (e) { return false; }
}

function playerHidden() {
    const p = window.player;
    if (!p) return true;
    if (p.isSeated) return true;
    try { return !!(window.playerHealth?.isKO?.() || window.playerIsKnockedOut?.()); } catch (e) { return false; }
}

function placeChar(rec, owner, view, alpha) {
    const f = charFootprint(owner);
    const show = onScreen(view, f.cx, f.cy);
    rec.img.setVisible(show);
    if (!show) return;
    rec.img.setPosition(f.cx, f.cy).setDepth(shadowDepth(owner)).setAlpha(shadowAlpha(alpha, owner));
}

export const dropShadowsEffect = {
    label: 'Drop shadows',
    cheap: true,
    build(roomId, cfg, ctx) {
        const room = window.rooms?.[roomId];
        const state = { roomId, room, alpha: alphaOf(cfg), npcs: cfg?.npcs !== false, props: [], chars: [], player: null, count: 0 };
        if (!ctx.scene || !room) return state;
        const objects = room.objects || {};
        const tops = tableTopSet(objects);
        if (cfg?.props === false) return state;
        const roomTop = room.position?.y || 0;
        for (const id in objects) {
            const s = objects[id];
            if (!alive(s) || state.props.length >= PROP_CAP) continue;
            if (!propWantsShadow(s, tops.has(s))) continue;
            const f = propFootprint(s);
            if (f.cy - roomTop - Math.floor(shadowHeight(f.w) / 2) < FLOOR_TOP) continue;   // flush with the back wall: the ellipse would climb the wall
            const img = makeShadow(ctx, state, f.w, f.cx, f.cy, s);
            if (img) state.props.push({ owner: s, img, x: s.x, y: s.y, depth: s.depth });
        }
        return state;
    },
    update(time, dt, rooms) {
        for (const { state, ctx } of rooms.values()) {
            if (!state?.room) continue;
            const view = ctx.scene?.cameras?.main?.worldView || null;
            const base = state.alpha;
            const props = state.props;
            for (let i = 0; i < props.length; i++) {
                const p = props[i];
                const o = p.owner;
                const show = alive(o) && o.visible !== false && o.alpha > 0.01;
                p.img.setVisible(show);
                if (!show) continue;
                if (o.x !== p.x || o.y !== p.y || o.depth !== p.depth) {
                    const f = propFootprint(o);
                    p.img.setPosition(f.cx, f.cy).setDepth(shadowDepth(o));
                    p.x = o.x; p.y = o.y; p.depth = o.depth;
                }
                p.img.setAlpha(shadowAlpha(base, o));
            }
            if (!state.npcs) continue;
            const chars = state.chars;
            for (let i = chars.length - 1; i >= 0; i--) {   // drop shadows whose sprite was destroyed or left the room list
                if (alive(chars[i].owner) && state.room.npcSprites?.includes(chars[i].owner)) continue;
                ctx.untrack(chars[i].img);   // frees its slot under SPRITE_CAP
                chars[i].img.destroy();
                chars.splice(i, 1);
                state.count--;
            }
            const list = state.room.npcSprites;
            if (list) {
                for (let i = 0; i < list.length; i++) {
                    const s = list[i];
                    if (!alive(s) || state.count >= SHADOW_CAP) continue;
                    let rec = null;
                    for (let j = 0; j < chars.length; j++) if (chars[j].owner === s) { rec = chars[j]; break; }
                    if (!rec) {
                        const f = charFootprint(s);
                        const img = makeShadow(ctx, state, f.w, f.cx, f.cy, s);
                        if (!img) continue;
                        rec = { owner: s, img };
                        chars.push(rec);
                    }
                    if (!s.visible || s.alpha <= 0.01 || seatedNpc(s) || npcDown(s)) rec.img.setVisible(false);
                    else placeChar(rec, s, view, base);
                }
            }
            // The player's shadow lives in the room the player is in
            const p = window.player;
            const here = window.currentPlayerRoom === state.roomId;
            if (here && alive(p) && state.count < SHADOW_CAP && !state.player) {
                const f = charFootprint(p);
                const img = makeShadow(ctx, state, f.w, f.cx, f.cy, p);
                if (img) state.player = { owner: p, img };
            }
            if (state.player) {
                if (!here || !alive(p) || (p.visible === false && !p.hiddenForPose) || playerHidden()) state.player.img.setVisible(false);
                else placeChar(state.player, p, view, base);
            }
        }
    },
};

registerEffect('dropShadows', dropShadowsEffect);
