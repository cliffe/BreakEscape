/**
 * NPC speech bubbles in the world.
 *
 * Two sources share one layer:
 *   - Needs chatter (OFFICE_LIFE_PLAN 2.4, slice 8): the one-line chat paired NPCs trade at a
 *     shared object, read from npcNeedsSystem.getState().talking (timed on the needs clock).
 *   - Barks (UX feedback round slice 5): npc-barks.js calls say(npcId, line) for a person NPC in
 *     view, in place of the old pulsing talk icon and toast. A long line shows in pages of at
 *     most PAGE_LINES lines, timed to the voiced audio once its length is known
 *     (setAudioMs on the handle). If the NPC leaves view mid-line (the player changes room, the
 *     room goes dark, a minigame opens), the bubble closes and the rest of the line, from the
 *     page being shown onwards, goes to onRemainder (npc-barks.js shows it as a toast).
 *     A bubble whose voice is still playing when its last line page is due keeps that page up
 *     until the voice ends (say() voiceLive), so a late or unmeasured voice never outlasts it.
 *
 * Rules:
 *   - Only for NPCs in the player's current room (a phone-moment bubble also through an open door
 *     or open join, seenFrom), and not while their room is dark (the action
 *     icons' rule, npc-office-visuals.js iconShown/roomIsDark).
 *   - A bark bubble also needs the NPC's head on camera (cameras.main.worldView, inset by
 *     CAMERA_MARGIN): a bark from an NPC off screen is a toast, and a bark bubble whose NPC
 *     leaves the camera hands the rest of its line to the toast (slice 5 R1 M1).
 *   - Bubbles never cover each other, another speaker's head or the HUD panels (Objectives,
 *     inventory tray, buttons: R2 m2), and keep off the player's head where they can: each is
 *     placed in turn (barks first, nearest first) centred, then slid left or right of its NPC (the
 *     tail stays over the head), then lifted by at most MAX_LIFT with a 2 px stem down to the head
 *     (R1 n4, R2 n3), then beside the head with a short stepped pointer at head height, so the
 *     speaker stays clear (R2 m1). A bubble stays inside the camera's view (R1 M1). A bark with no
 *     such place goes to the toast from the page on screen. A phone-moment picture with no such
 *     place may sit over a HUD panel's area.
 *   - Placed in the camera's preRender, once this frame's view is known (R2 n2).
 *   - A bark whose stillValid() stops holding closes, with no remainder (R1 n5).
 *   - Hidden while any minigame is open (a person-chat, a PC, a lock).
 *   - One bubble per NPC (a bark wins over that NPC's chatter), at most MAX_BUBBLES on screen:
 *     barks first, then the speakers nearest the player.
 *   - While shown, the NPC's action icon and thought bubble are hidden (npc-action-icons.js reads
 *     getState().talking and hasLine()).
 *   - While shown, the press-to-talk icon (interactions.js sprite.interactionIndicator, talk.png) of
 *     the speaker and its partner is hidden too: it sits at overlay depth over the speech bubble and
 *     read as a second, empty bubble. It comes back when the line ends if the player is still in
 *     range. The pass runs on the scene's postupdate, after checkObjectInteractions.
 *
 * Pixel-art rule: GNF from its bitmap sheet at x1 (utils/pixel-text.js, q105), every glyph on the
 * pixel grid; a 2 px frame with stepped corners and a stepped tail, all whole-pixel fillRects; positions
 * rounded; no scale on the container.
 *
 * Picture chat (slice 15, OFFICE_LIFE_PLAN 11.2): when talking.picture is set the bubble holds a
 * 16x16 icon (icons/npc-<name>.png, loaded on first use; a text stand-in until it has arrived)
 * and no text. Pictures are never voiced.
 *
 * Display only: nothing here is synced.
 */
import { iconShown, roomIsDark, npcIconAnchor } from './npc-office-visuals.js';
import { openDoorHearing, joinedByOpenJoin } from './room-hearing.js';
import { loadCanvasFonts } from '../utils/canvas-fonts.js';
import { LIGHT_DEPTH } from '../utils/constants.js';
import { isGone } from '../utils/phaser-alive.js';
import { pixelText, setPixelText, placePixelText, pixelTextBox, pixelFontReady, preloadPixelFont, pixelFontData, setPixelScale,
    measurePixelText, pixelSafe, PIXEL_FONT_SIZE } from '../utils/pixel-text.js';

export const MAX_BUBBLES = 4;
// q105: GNF from its bitmap sheet at x1 (utils/pixel-text.js); before the sheet is cached the
// helper falls back to a canvas Text in the GNF web font at its native 10.24 px
export const SPEECH_FONT = "'GNF', monospace";
export const SPEECH_FONT_SCALE = 1;   // the smallest bubble text scale; bubbleTextScale picks the one in use
export const LINE_CHARS = 24;       // wrap width in characters, before the font sheet is cached
// q105 R1 M2: GNF capitals are CAP_PX font pixels tall; bubble text is scaled up until they are at
// least MIN_CAP_CSS CSS pixels on screen, and the wrap is a pixel width that keeps a line under
// WRAP_VIEW_SHARE of the view
export const CAP_PX = 7;
export const MIN_CAP_CSS = 7;
export const MAX_TEXT_SCALE = 3;
export const WRAP_MAX_PX = 144;     // font px: the 24 characters of the old wrap at GNF's 6 px advance
export const WRAP_VIEW_SHARE = 0.45;
export const PAGE_LINES = 3;        // lines a page shows at most
export const PAGE_MIN_MS = 1200;    // no page shows for less than this
export const AUDIO_TAIL_MS = 800;   // added to the voiced audio's length
// A bark's last line page stays up while its voice still plays (say() voiceLive), for at most
// this long from the start of the line: the release policy's cap on one voice
export const VOICE_HOLD_CAP_MS = 30000;
export const BORDER_PX = 2;
const PAD_X = 4;
const PAD_Y = 2;
// Canvas measureText comes up short of VT323's drawn glyphs: the last glyph's right-hand
// pixels sit past the measured width. Added to the measured width so the gap to the right
// border matches the left one (R1 n1, checked in the 3x zoom shot).
export const TEXT_RIGHT_SLACK = 2;
export const CAMERA_MARGIN = 8;     // px: the head anchor must sit this far inside the view
const STILL_VALID_EVERY_MS = 250;   // how often a bark's stillValid() is asked
const HEAD_HALF_W = 10;             // px: the player's head box, either side of the anchor
const HEAD_H = 22;                  // px: the player's head box, down from the anchor
const TAIL_HALF = 6;                // px: tail half width plus border; the body must cover it
const TAIL = 4;           // px: the stepped pointer under the bubble, towards the head
const HUD_EVERY_MS = 200;          // how often the HUD panels' screen rects are read again
const BAR_CLEAR = 9;                 // px: a hostile health bar's half height (7) and a 2 px gap
const HUD_GAP = 2;                  // px: kept between a bubble and a HUD panel
export const HUD_SELECTORS = ['.objectives-panel', '#inventory-container', '#health-ui-container', '#hud-info-label',
    '#scenario-timer-display', '#music-widget-btn-anchor', '#hud-torch-button', '#toggle-buttons-container', '#combat-buttons',
    '.phone-access-button', '#doom-bar', '#boss-bar', '.tutorial-panel', '#combat-hint',
    // R3 n2: the open music panel, an incoming call, the talk prompt, the VM controls, the
    // scanner panels, and each toast on screen (not the stacks, which can be empty and large)
    '#music-widget-panel', '#phone-ring-layer .incoming-call', '.npc-interaction-prompt', '#vm-controls-overlay',
    '.panel-container', '#bluetooth-panel', '#biometrics-panel',
    '#npc-bark-container .npc-bark', '#notification-container .notification',
    // The speech line in the message lane (review R1 m2): a bubble keeps clear of it too
    '#npc-speech-container .npc-bark'].join(', ');

/**
 * A card or toast that takes no room from a speech bubble: one on its way out (a bark's fade-out,
 * a toast closing or pulled), one held back (waiting over a panel, held short, or stepped aside
 * for a speech line). Only what the player can read keeps a bubble off it (EH1 scene cards).
 */
export function hudElementSpent(el) {
    if (!el) return true;
    if (el._removing || el._laneYielded) return true;
    if (el._toast && (el._toast.pulled || el._toast.closing || el._toast.pending)) return true;
    const cl = el.classList;
    return !!(cl?.contains && (cl.contains('hud-lane-yield') || cl.contains('toast-pending')
        || cl.contains('toast-short-held')));
}
// Above the room lighting (LIGHT_DEPTH, glows at +1 and +2): under it the fill took the
// room's light, a soft ramp with a hard seam at the room's edge (R3 m2). Below the overlay
// markers (overlayDepth: talk icons, health bars, damage numbers at LIGHT_DEPTH + 10 and up).
export const BUBBLE_DEPTH = LIGHT_DEPTH + 3;
// With lighting off (window.lightingSystem null) overlayDepth gives raw depths: the combat
// screen flash (10000) and the proximity ghost (9000) must stay above the bubbles, and the
// action icons (5000, hidden while a bark is up) below them (R4 n2).
export const BUBBLE_DEPTH_UNLIT = 8500;
const FILL = 0xffffff;
const LINE = 0x1b2a41;

const win = () => (typeof window !== 'undefined' ? window : {});

/** D34: opacity of the bubble over a faint ambient line (out of earshot, voiced quietly). */
export const FAINT_ALPHA = 0.6;

/** The bubbles' depth now: above the light map when lighting is on, else under the flash and ghost. */
export function bubbleDepth() {
    return win().lightingSystem ? BUBBLE_DEPTH : BUBBLE_DEPTH_UNLIT;
}

/** Pure: text compared on letters and digits only (the bubble's copy shows authored dashes). */
export function textKey(x) {
    return String(x || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
}

/**
 * Pure: the part of an unread follow-up `left` that `next` (the hint a newer answer carries)
 * does not already show: '' when `next` equals or ends with it; `left` less its tail when it
 * ends with `next` (a follow-up that carried an older hint before this one); else all of
 * `left`. So a hint is never shown twice (R4 m1).
 */
export function followUpBeyond(left, next) {
    const lk = textKey(left);
    if (!lk) return '';
    const nk = textKey(next);
    if (!nk) return pagesText([left]);
    if (nk.endsWith(lk)) return '';
    if (lk.endsWith(nk)) {
        const words = pagesText([left]).split(' ');
        let acc = '';
        for (let i = words.length - 1; i >= 0; i--) {
            acc = textKey(words[i]) + acc;
            if (acc === nk) return pagesText(words.slice(0, i));
            if (acc.length > nk.length) break;
        }
    }
    return pagesText([left]);
}

/**
 * Pure: the hints a newer answer should still carry from an older bubble: every unread hint of
 * `hints` (a list, one entry a gate) whose text is not `next`'s. So "H G" plus a new H gives
 * "G H", never H twice (R5 n1).
 */
export function hintsBeyond(hints, next) {
    const nk = textKey(next);
    const seen = new Set(nk ? [nk] : []);
    const out = [];
    for (const h of Array.isArray(hints) ? hints : []) {
        const k = textKey(h);
        if (!k || seen.has(k)) continue;
        seen.add(k);
        out.push(pagesText([h]));
    }
    return out;
}

/**
 * Is a minigame open now? One whose `_ending` is set is closing: person-chat drains the barks it
 * held from its own cleanup() while the framework still holds it, and holdsBarks() already counts
 * it as closed (R5 m1).
 */
export function minigameOpenNow() {
    const m = win().MinigameFramework?.currentMinigame;
    return !!(m && !m._ending) || successOverlayUp();
}

/**
 * The success overlay (#scenario-success-screen) covers the room: a bubble under it is unseen, so
 * it counts like an open panel. The bubble then hands its line on as a remainder toast, which the
 * bark hold (npc-barks.js, dialogLayerOpen) keeps until the overlay closes.
 */
export function successOverlayUp(doc = (typeof document !== 'undefined' ? document : null)) {
    const el = doc?.getElementById?.('scenario-success-screen');
    if (!el) return false;
    return !(el.style && el.style.display === 'none');
}

// ---- pure helpers ----

/** Pure: may this NPC's bubble show at all? */
export function speechShown({ npcRoom, playerRoom, dark = false, minigameOpen = false }) {
    return !minigameOpen && iconShown({ npcRoom, playerRoom, dark });
}

/** Is this room the player's, or joined to it through an open door or open join? */
export function seenFrom(npcRoom, playerRoom) {
    if (!npcRoom || !playerRoom) return false;
    const w = win();
    return openDoorHearing(npcRoom, playerRoom, w.rooms, w.gameScenario?.rooms?.[playerRoom]?.connections) > 0
        || joinedByOpenJoin(playerRoom, npcRoom);
}

/**
 * Pure: which of the candidate speakers get a bubble, in the order they are placed: at most
 * `max`; barks (`bark: true`) before chatter; barks already on screen (`held: true`) before new
 * ones, so a newcomer nearer the player cannot take the only free spot and send a line already
 * being read to the toast (R3 n5); then nearest the player first, ties by id.
 * `list` items are { npcId, distance, bark, held }.
 */
export function pickShown(list, max = MAX_BUBBLES) {
    return [...list]
        .sort((a, b) => (b.bark ? 1 : 0) - (a.bark ? 1 : 0)
            || (b.held ? 1 : 0) - (a.held ? 1 : 0)
            || (a.distance ?? Infinity) - (b.distance ?? Infinity)
            || (a.npcId < b.npcId ? -1 : a.npcId > b.npcId ? 1 : 0))
        .slice(0, max)
        .map(x => x.npcId);
}

/** Pure: the bubble container's position (its bottom-centre at the tail tip) for a head anchor. */
export function speechPosition(at) {
    return { x: Math.round(at.x), y: Math.round(at.y) };
}

/** The point the tail ends at, raised over the speaker's health bar (`barY`, its centre) when one is shown. */
export function clearOfHealthBar(pos, barY) {
    return Number.isFinite(barY) && barY - BAR_CLEAR < pos.y ? { x: pos.x, y: Math.round(barY - BAR_CLEAR) } : pos;
}

/**
 * Pure: is this head anchor on camera? `view` is the camera's worldView ({ x, y, width, height });
 * with no view (no camera yet, tests) the answer is yes. The anchor must be `margin` inside.
 */
export function onCamera(at, view, margin = CAMERA_MARGIN) {
    if (!at || !view || !(view.width > 0) || !(view.height > 0)) return true;
    return at.x >= view.x + margin && at.x <= view.x + view.width - margin
        && at.y >= view.y + margin && at.y <= view.y + view.height - margin;
}

const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/**
 * Pure: where a bubble of `w` by `h` (body, not counting the tail) sits for the head anchor `at`
 * so it covers none of `taken` and stays inside `view` (the camera's world view, when given).
 * `taken` items are rects { x, y, w, h }: bubbles already placed, other speakers' heads and HUD
 * panels are hard (never covered); ones with `soft: true` (the player's head) are kept clear when
 * possible and covered only when nothing else fits.
 * Order tried:
 *   1. Above the head: centred, slid left, slid right (the tail stays over the head), then
 *      lifted clear of the lowest thing in the way, but by MAX_LIFT at most (R2 n3: a long stem
 *      ran past the player's shoulder; a sideways move reads better than a tall lift).
 *   2. Beside the head, either side, with a short stepped pointer at head height, so the speaker
 *      stays clear when bubbles sit close (R2 m1). The body may move up or down while it still
 *      spans the pointer, to clear what is in the way.
 *   3. The same places again, now allowed over a soft rect.
 * Nothing that avoids every hard rect: null (the caller hands a bark to the toast).
 * `prefer` (last frame's choice) is tried first, so a bubble does not flip from frame to frame.
 * Returns { dx, lift, rect, beside, side, pointY }: dx shifts the body sideways, lift raises body
 * and tail (the body's top is at at.y - lift - tail - h); beside: side is -1 (body left of the
 * head) or 1, and pointY the pointer's centre row, relative to the anchor.
 */
/** A place from `placeBubble` at `from`, moved with its anchor to `to` (EH1 quiet keep). */
export function keepPlace(place, from, to) {
    if (!place?.rect) return null;
    const dx = (to?.x ?? 0) - (from?.x ?? to?.x ?? 0), dy = (to?.y ?? 0) - (from?.y ?? to?.y ?? 0);
    return { ...place, rect: { ...place.rect, x: place.rect.x + dx, y: place.rect.y + dy } };
}

/** ms left of a scenario quiet moment (scenario-timer-dispatcher), 0 when none or unknown. */
export function quietLeftMs() {
    try { return Math.max(0, Number(win().scenarioQuietLeftMs?.()) || 0); } catch (e) { return 0; }
}

/** ms bark cards are held for (scenario-timer-dispatcher): the quiet moment or a card hold. */
export function cardsHeldMs() {
    try {
        const w = win();
        if (typeof w.scenarioCardsHeldMs === 'function') return Math.max(0, Number(w.scenarioCardsHeldMs()) || 0);
    } catch (e) { return 0; }
    return quietLeftMs();
}

export const MAX_LIFT = 16;
export const HEAD_POINT_DY = 10;    // px: the beside pointer's row, below the anchor (mid head)
export function placeBubble(at, w, h, taken, { prefer = null, view = null, tail = TAIL, maxLift = MAX_LIFT } = {}) {
    const slide = Math.max(0, Math.floor(w / 2) - TAIL_HALF);
    let order = [0, -slide, slide];
    if (prefer && !prefer.beside && order.includes(prefer.dx)) order = [prefer.dx, ...order.filter(d => d !== prefer.dx)];
    const rectFor = (dx, lift) => ({ x: at.x + dx - w / 2, y: at.y - lift - tail - h, w, h: h + tail });
    const inside = (r) => !view || (r.x >= view.x && r.x + r.w <= view.x + view.width
        && r.y >= view.y && r.y + r.h <= view.y + view.height);
    const hard = taken.filter(t => !t.soft);
    const free = (r) => !taken.some(t => overlaps(r, t));
    const hardFree = (r) => !hard.some(t => overlaps(r, t));
    const cands = [];
    // 1. above, lifting at most maxLift
    let lift = 0;
    for (let i = 0; i < 6 && lift <= maxLift; i++) {
        let lowestTop = null;
        for (const dx of order) {
            const rect = rectFor(dx, lift);
            if (!inside(rect)) continue;
            cands.push({ dx, lift, rect, beside: false, side: 0, pointY: 0 });
            for (const t of taken) if (overlaps(rect, t)) lowestTop = lowestTop === null ? t.y : Math.max(lowestTop, t.y);
        }
        if (lowestTop === null) break;
        // Lift so the bottom (tail tip) clears the top of the lowest thing hit
        let next = Math.max(lift + 2, at.y - lowestTop + 2);
        if (next % 2) next += 1;
        lift = next;
    }
    // 2. beside the head, with a pointer at head height
    const gap = HEAD_HALF_W + 2 + tail;   // body edge to head centre; the pointer's tip stops 12 px short
    let sides = view && (at.x - view.x) < (view.x + view.width - at.x) ? [1, -1] : [-1, 1];
    if (prefer?.beside && prefer.side === sides[1]) sides = [sides[1], sides[0]];
    const py = at.y + HEAD_POINT_DY;
    // The body must span the pointer (its 8 px plus the stepped corners): top in [py - h + 8, py - 8]
    const topMin = py - h + 2 * BORDER_PX + 6, topMax = py - 2 * BORDER_PX - 6;
    const viewTop = view ? Math.ceil(view.y) + 2 : -Infinity;
    const viewBottom = view ? Math.floor(view.y + view.height) - 2 : Infinity;
    for (const side of sides) {
        const dx = side * (Math.floor(w / 2) + gap);
        const bodyX = at.x + dx - w / 2;
        // Tops to try: centred on the pointer, last frame's, then clear of each rect in the way
        const tops = [];
        if (prefer?.beside && prefer.side === side) tops.push(at.y - prefer.lift - tail - h);
        tops.push(Math.round(py - h / 2));
        for (const t of taken) { tops.push(t.y + t.h + 2); tops.push(t.y - h - 2); }
        const seen = new Set();
        for (let top of tops) {
            top = Math.max(topMin, Math.min(topMax, top));
            top = Math.max(top, viewTop);
            if (top + h > viewBottom) top = viewBottom - h;
            if (top < topMin || top > topMax) continue;   // the view leaves no room that spans the head
            if (seen.has(top)) continue;
            seen.add(top);
            const body = { x: bodyX, y: top, w, h };
            if (!inside(body)) continue;
            // The pointer reaches TAIL px towards the head: count it in the rect
            const rect = side < 0 ? { ...body, w: w + TAIL } : { ...body, x: bodyX - TAIL, w: w + TAIL };
            if (!inside(rect)) continue;
            cands.push({ dx, lift: at.y - tail - h - top, rect, beside: true, side, pointY: HEAD_POINT_DY });
        }
    }
    return cands.find(c => free(c.rect)) || cands.find(c => hardFree(c.rect)) || null;
}

/**
 * Make a Phaser Text's glyphs hard-edged: canvas fillText smooths glyph edges, which shows as
 * grey fringes once the canvas is scaled up. Every pixel of the Text's own canvas becomes either
 * clear or solid `colour` (alpha threshold at half), and the texture is uploaded again as
 * Text.updateText does. Returns the ink's bounds { left, right, top, bottom } in canvas pixels,
 * or null (no canvas, as in node tests, or no ink), so the frame can pad from the glyphs
 * themselves rather than the font's measured advance (main-19, R1 n1).
 */
export function crispText(t, colour = LINE) {
    const c = t?.canvas;
    if (!c || !(c.width > 0) || !(c.height > 0) || typeof c.getContext !== 'function') return null;
    let ctx, img;
    try { ctx = c.getContext('2d'); img = ctx.getImageData(0, 0, c.width, c.height); } catch (e) { return null; }
    const d = img.data, w = c.width, h = c.height;
    const R = (colour >> 16) & 255, G = (colour >> 8) & 255, B = colour & 255;
    let left = w, right = -1, top = h, bottom = -1;
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const i = (y * w + x) * 4;
            if (d[i + 3] >= 128) {
                d[i] = R; d[i + 1] = G; d[i + 2] = B; d[i + 3] = 255;
                if (x < left) left = x; if (x > right) right = x;
                if (y < top) top = y; if (y > bottom) bottom = y;
            } else {
                d[i] = 0; d[i + 1] = 0; d[i + 2] = 0; d[i + 3] = 0;
            }
        }
    }
    ctx.putImageData(img, 0, 0);
    try {
        if (t.renderer?.gl && t.frame?.source) {
            t.frame.source.glTexture = t.renderer.canvasToTexture(c, t.frame.source.glTexture, true);
            t.frame.glTexture = t.frame.source.glTexture;
        }
    } catch (e) { /* the canvas renderer draws from the canvas itself */ }
    t.dirty = true;
    return right < 0 ? null : { left, right, top, bottom };
}

/**
 * Pure: a world coordinate moved so it lands on a whole screen pixel for this camera scroll and
 * zoom. The main camera has roundPixels off (Phaser 3.60 builds it from the scene's camera config,
 * whose default is false, whatever the game config says), so a BitmapText under a camera that
 * scrolled by a fraction (lerped follow) drew each glyph quad at half a pixel, and nearest sampling
 * of the glyph sheet then dropped the top row of the glyphs (letters-bug.png: "nu deuent muy").
 * The bubble is placed in the camera's preRender, after this frame's scroll is known, so snapping
 * here puts every glyph on the pixel grid. With no camera the value is only rounded.
 */
export function snapToScreen(v, scroll = 0, zoom = 1) {
    const s = Number.isFinite(scroll) ? scroll : 0;
    const z = Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
    return s + Math.round((v - s) * z) / z;
}

/**
 * Pure: the texture key and path of a picture-chat icon. A bare name is a built-in need picture
 * (icons/npc-<name>.png); "icon:<name>" (icons/<name>.png) and "sprite:<name>" (objects/<name>.png)
 * come from a scenario's actionIcons for its own needs (npc-needs.js needPicture), with the same
 * texture keys npc-action-icons.js resolveIcon uses, so a picture already loaded as an icon is reused.
 */
export function pictureTexture(name) {
    const s = String(name);
    if (s.startsWith('icon:') && s.length > 5) return { key: s, path: `icons/${s.slice(5)}.png` };
    if (s.startsWith('sprite:') && s.length > 7) return { key: s.slice(7), path: `objects/${s.slice(7)}.png` };
    return { key: `icon:npc-${s}`, path: `icons/npc-${s}.png` };
}

export const PICTURE_PX = 16;

/**
 * Pure (q105 R1 M2): the bubble text's whole-number scale for a game scale (device px per game
 * px), the device pixel ratio and the Display page's HUD size step. Capitals of at least
 * MIN_CAP_CSS CSS px, plus the HUD step, between 1 and MAX_TEXT_SCALE. 1400x1000 at dpr 1
 * (scale 2) and 390x844 at dpr 1 (scale 1) give 1; a phone at dpr 3 (scale 2) or dpr 2
 * (scale 1) gives 2.
 */
export function bubbleTextScale({ scale = 1, dpr = 1, hudStep = 0 } = {}) {
    const s = Math.max(1, Number(scale) || 1), d = Math.max(0.1, Number(dpr) || 1);
    const need = Math.ceil(MIN_CAP_CSS * d / (CAP_PX * s) - 1e-9) + Math.max(0, Math.round(Number(hudStep) || 0));
    return Math.min(MAX_TEXT_SCALE, Math.max(1, need));
}

/** Pure: the wrap width in font pixels for a view `viewWidth` game px wide at text scale `textScale`. */
export function bubbleWrapPx({ viewWidth = null, textScale = 1 } = {}) {
    const s = Math.max(1, Math.round(textScale) || 1);
    if (!(viewWidth > 0)) return WRAP_MAX_PX;
    return Math.max(PIXEL_FONT_SIZE, Math.min(WRAP_MAX_PX, Math.floor(WRAP_VIEW_SHARE * viewWidth / s)));
}

/**
 * Pure: word-wrap by drawn width: no line's ink (with the glyphs the font lacks swapped, as they
 * are drawn) wider than `limit` font px; a word wider than that gets a line of its own. `chars`
 * is the font's chars map.
 */
export function wrapBubbleLines(text, { chars, limit = WRAP_MAX_PX }) {
    const words = String(text ?? '').trim().split(/\s+/).filter(Boolean);
    const width = (t) => { const m = measurePixelText(chars, pixelSafe(t, chars)); return m.right - m.left; };
    const lines = [];
    let cur = '';
    for (const w of words) {
        const next = cur ? `${cur} ${w}` : w;
        if (!cur || width(next) <= limit) cur = next;
        else { lines.push(cur); cur = w; }
    }
    if (cur) lines.push(cur);
    return lines;
}

/** Pure: wrap a bubble line: by pixel width when `wrap` has the font's chars, else by characters. */
export function bubbleLines(text, wrap = null, width = LINE_CHARS) {
    return wrap?.chars ? wrapBubbleLines(text, wrap) : wrapLines(text, width);
}

/** Pure: word-wrap at `width` characters; a word longer than the width gets a line of its own. */
export function wrapLines(text, width = LINE_CHARS) {
    const words = String(text ?? '').trim().split(/\s+/).filter(Boolean);
    const lines = [];
    let cur = '';
    for (const w of words) {
        if (!cur) cur = w;
        else if (cur.length + 1 + w.length <= width) cur += ' ' + w;
        else { lines.push(cur); cur = w; }
    }
    if (cur) lines.push(cur);
    return lines;
}

/**
 * Pure: the line in pages of at most `perPage` wrapped lines; each page is its lines joined by
 * "\n", wrapped as the bubble draws them (`wrap`: { chars, limit } in font px; without it, at
 * `width` characters). When the last page would be short (under half a page's share of the words, such as one
 * word), the words are spread evenly over the same number of pages instead, if each still fits
 * (R3 n3).
 */
export function pageLine(text, { width = LINE_CHARS, perPage = PAGE_LINES, wrap = null } = {}) {
    const lines = bubbleLines(text, wrap, width);
    const pages = [];
    for (let i = 0; i < lines.length; i += perPage) pages.push(lines.slice(i, i + perPage).join('\n'));
    if (pages.length < 2) return pages;
    const words = String(text ?? '').trim().split(/\s+/).filter(Boolean);
    const n = pages.length;
    if (wordsIn(pages[n - 1]) * 2 >= words.length / n) return pages;
    const even = [];
    for (let i = 0; i < n; i++) {
        const chunk = bubbleLines(words.slice(Math.round(i * words.length / n), Math.round((i + 1) * words.length / n)).join(' '), wrap, width);
        if (chunk.length === 0 || chunk.length > perPage) return pages;
        even.push(chunk.join('\n'));
    }
    return even;
}

/** Pure: a page (or pages) as plain one-line text: the words joined by single spaces. */
export function pagesText(pages) {
    return pages.join(' ').split(/\s+/).filter(Boolean).join(' ');
}

/**
 * Pure: a bark state's follow-up, as one-line text, while any of it is still unread (the page on
 * screen counts as unread); '' when it has none or the bubble has finished. Always the whole
 * follow-up, never a part cut at a page break mid-sentence (R3 m1, R4 n1).
 */
export function followUpLeft(st) {
    if (!st || !Array.isArray(st.pages)) return '';
    const from = st.linePages ?? st.pages.length;
    if (from >= st.pages.length || (st.page || 0) >= st.pages.length) return '';
    return pagesText(st.pages.slice(from));
}

/**
 * Pure: a bark state's hints (st.hints, one entry a gate) while any of its follow-up is unread,
 * else []. A state with no list (made before R5) gives its follow-up text as one entry.
 */
export function hintsLeft(st) {
    const left = followUpLeft(st);
    if (!left) return [];
    return Array.isArray(st.hints) && st.hints.length ? [...st.hints] : [left];
}

const wordsIn = (s) => String(s).split(/\s+/).filter(Boolean).length;

// E1: a page on screen this long, a word at a time, has had a fair read (200 words a minute, the
// toast's own pace, without its 3 s notice allowance: the bubble is over the speaker's head).
export const PAGE_READ_MS_PER_WORD = 300;

/**
 * Pure: has the page on screen had its reading time? Then a cut-short bubble does not hand it on
 * as a toast, which would show the player the same line twice. A page counts from the frame it
 * was first drawn (st.shownAt, for page st.shownPage), so a bubble that never got a place shows
 * nothing and its line still goes to the toast. Only line pages count: a follow-up (a gate's
 * hint) is always handed on whole.
 */
export function pageWasRead(st, nowMs) {
    if (!st || !Array.isArray(st.pages)) return false;
    const n = st.linePages ?? st.pages.length;
    const page = st.page || 0;
    if (page >= n || !st.pages[page] || st.shownPage !== page || !(st.shownAt >= 0)) return false;
    // Never under PAGE_MIN_MS: a one-word page still needs a moment to notice (E1 R1 m2)
    return nowMs - st.shownAt >= Math.max(PAGE_MIN_MS, wordsIn(st.pages[page]) * PAGE_READ_MS_PER_WORD);
}

/** Pure: each page's share of `totalMs` by word count, at least `minMs` a page. */
export function pageTimes(pages, totalMs, minMs = PAGE_MIN_MS) {
    const counts = pages.map(wordsIn);
    const all = counts.reduce((s, n) => s + n, 0) || 1;
    return counts.map(n => Math.max(minMs, Math.round(totalMs * n / all)));
}

/** Pure: follow-up pages (not voiced): each its own reading time, at least PAGE_MIN_MS. */
export function followUpTimes(pages) {
    return pages.map(p => Math.max(PAGE_MIN_MS, Math.min(8000, 1500 + wordsIn(p) * 300)));
}

/** Pure: the whole line's time: the audio's length plus AUDIO_TAIL_MS, else the reading time. */
export function lineTotalMs({ audioMs = null, readingMs }) {
    return audioMs > 0 ? audioMs + AUDIO_TAIL_MS : readingMs;
}

// The toast's reading time (bark-lifetime.js barkLifetimeMs), kept here so this module needs no
// further import: 3 s + 300 ms a word, 5 to 20 s.
export function readingMs(text) {
    return Math.min(20000, Math.max(5000, 3000 + wordsIn(text) * 300));
}

/**
 * Pure: may a new bark bubble open, given the bark bubbles already up?
 * Returns { ok: true, evict: npcId|null } or { ok: false } (farther than all of a full set).
 * `others` items are { npcId, distance }.
 */
export function barkCapacity(others, distance, max = MAX_BUBBLES) {
    if (others.length < max) return { ok: true, evict: null };
    const far = [...others].sort((a, b) => (b.distance ?? Infinity) - (a.distance ?? Infinity))[0];
    if ((distance ?? Infinity) >= (far.distance ?? Infinity)) return { ok: false };
    return { ok: true, evict: far.npcId };
}

// ---- the layer ----

export class NpcWorldBubbles {
    constructor({ now = () => Date.now(), fontsReady = false } = {}) {
        this.bubbles = new Map(); this.sceneHooked = null; this.textures = new Map(); this.talkHidden = new Set();
        this.says = new Map();   // npcId -> bark state (say())
        this.now = now;
        this.fontsReady = fontsReady;
        this._fontsAsked = false;
        this.log = [];           // [{ t, npcId, event, page, text }] for live checks (bounded)
        // Chatter voice (R4 n4), each at most one entry per NPC: a voice waiting for this
        // frame's placement, the chatter line on screen last frame, a line skipped (no room)
        this.chatterVoice = new Map();    // npcId -> { line, speak }
        this.chatterShown = new Map();    // npcId -> line
        this.chatterSkipped = new Map();  // npcId -> line
        this.chatterMust = new Map();     // npcId -> an exchange or call line: never skipped (R5 m2)
        this._updatedAt = null;
        // Hidden for a game snapshot (holdHidden): holds in force, and the boxes to show again
        this._holds = 0;
        this._unseen = new Set();
        // Bubble text scale and wrap (q105 R1 M2): set by setDisplayScale from main.js's
        // applyPixelPerfectScale, on every resize and Display page change
        this.textScale = SPEECH_FONT_SCALE;
        this.viewWidth = null;
        this.fontChars = null;
    }

    /**
     * The display changed (main.js applyPixelPerfectScale): pick the bubble text scale and the
     * view width the wrap follows; live bubbles take the new scale and are measured again.
     * Returns the text scale.
     */
    setDisplayScale({ scale = 1, dpr = 1, hudStep = 0, viewWidth = null } = {}) {
        const s = bubbleTextScale({ scale, dpr, hudStep });
        const changed = s !== this.textScale || (viewWidth || null) !== this.viewWidth;
        this.textScale = s;
        this.viewWidth = viewWidth || null;
        if (changed) {
            for (const bb of this.bubbles.values()) {
                try { setPixelScale(bb.text, s); } catch (e) { /* a destroyed text is remade */ }
                bb.line = null;
            }
        }
        return s;
    }

    /** The wrap rule now: { chars, limit } in font px once the sheet is cached, else null. */
    _wrap(scene = null) {
        if (!this.fontChars && scene) this.fontChars = pixelFontData(scene)?.chars || null;
        if (!this.fontChars) return null;
        return { chars: this.fontChars, limit: bubbleWrapPx({ viewWidth: this.viewWidth, textScale: this.textScale }) };
    }

    /**
     * An exchange or call line (npc-needs.js world.speak: info.knot or info.call). It is voiced at
     * once, not deferred, and is never skipped for want of room: with no bubble to fit it goes to
     * a silent toast, once. The exchange counts as heard (heard_<knot>) once the player overhears
     * any one of its lines (E9, NPC_NEEDS_SYSTEM.md 5.6a), so the player must get every line (R5 m2).
     * At most one entry per NPC, dropped when the line ends.
     */
    mustShowChatter(npcId, line) {
        if (!npcId || !line) return;
        this.chatterMust.set(npcId, line);
    }

    /** A must-show line with no bubble: as a toast of its own, silent (its voice is playing). */
    _toastChatter(npcId, line, why) {
        this.chatterMust.delete(npcId);
        this.chatterShown.delete(npcId);
        this.chatterSkipped.set(npcId, line);   // not placed in a bubble later in the line
        this._note(npcId, 'chatter-toast', { text: line, why });
        const npc = win().npcManager?.getNPC?.(npcId) || null;
        try {
            win().barkSystem?.showBark?.({
                npcId, npcName: npc?.displayName || npcId, avatar: npc?.avatar, message: line,
                playSound: false, useTTS: false, forceToast: true, openPhone: false
            });
        } catch (e) { /* never break a frame */ }
    }

    /**
     * Needs chatter asks before it voices a line (npc-needs.js world.speak): the voice starts when
     * this frame's update() places the line's bubble, and never when it finds no room (the line
     * is skipped: no voice, no bubble, and it expires on the needs clock as before). Returns false
     * when the layer is not running (no update for 500 ms): the caller speaks at once.
     */
    deferChatterVoice(npcId, line, speak) {
        if (!npcId || !line || typeof speak !== 'function') return false;
        if (this._updatedAt === null || this.now() - this._updatedAt > 500) return false;
        this.chatterVoice.set(npcId, { line, speak });
        return true;
    }

    _voiceChatter(npcId) {
        const v = this.chatterVoice.get(npcId);
        this.chatterVoice.delete(npcId);
        if (v) { try { v.speak(); } catch (e) { /* audio never breaks a frame */ } }
    }

    /**
     * A chatter line with no room: skipped; a voice waiting for it is dropped, one playing stopped.
     * An exchange or call line is toasted instead (mustShowChatter).
     */
    _skipChatter(npcId, line, why) {
        if (this.chatterMust.get(npcId) === line) { this._toastChatter(npcId, line, why); return; }
        const waiting = this.chatterVoice.get(npcId);
        if (waiting && waiting.line === line) this.chatterVoice.delete(npcId);
        const wasShown = this.chatterShown.get(npcId) === line;
        this.chatterShown.delete(npcId);
        this.chatterSkipped.set(npcId, line);
        if (wasShown) { try { win().npcChatterVoice?.cancel?.(npcId); } catch (e) { /* already stopped */ } }
        this._note(npcId, wasShown ? 'chatter-dropped' : 'chatter-skipped', { text: line, why });
    }

    _note(npcId, event, extra = {}) {
        this.log.push({ t: this.now(), npcId, event, ...extra });
        if (this.log.length > 60) this.log.shift();
    }

    /**
     * The GNF sheet (preloaded with the game) draws the text; with no sheet cached yet, ask for it
     * and wait for the canvas fonts as before (the fallback Text needs a web font).
     */
    _ensureFonts(scene = null) {
        if (this.fontsReady) return true;
        if (scene && pixelFontReady(scene)) { this.fontsReady = true; return true; }
        if (scene) preloadPixelFont(scene, { start: true });
        if (!this._fontsAsked) {
            this._fontsAsked = true;
            const p = win().canvasFontsReady || loadCanvasFonts();
            Promise.resolve(p).then(() => { this.fontsReady = true; }, () => { this.fontsReady = true; });
        }
        return false;
    }

    /**
     * Keep every bubble off the canvas until the returned function is called (the play companion's
     * picture: a bubble may say a code). Bubbles are still placed and timed as usual, only unseen.
     */
    holdHidden() {
        this._holds++;
        this._hideShown();
        let released = false;
        return () => {
            if (released) return;
            released = true;
            if (--this._holds === 0) this._showUnseen();
        };
    }

    _hideShown() {
        for (const bb of this.bubbles.values()) {
            if (bb.box.visible) { this._unseen.add(bb.box); bb.box.setVisible(false); }
        }
    }

    _showUnseen() {
        for (const box of this._unseen) if (!isGone(box)) box.setVisible(true);
        this._unseen.clear();
    }

    /** A scene to ask about the font: the first speaker's. */
    _anyScene(order, info) {
        for (const id of order) { const sc = info.get(id)?.sprite?.scene; if (sc) return sc; }
        return null;
    }

    _make(scene) {
        const g = scene.add.graphics();
        const text = pixelText(scene, 0, 0, '', { scale: this.textScale, color: LINE });
        const img = scene.add.image(0, 0, '__DEFAULT').setOrigin(0, 0).setVisible(false);
        const box = scene.add.container(0, 0, [g, text, img]).setDepth(bubbleDepth());
        return { box, g, text, img, line: null };
    }

    /** Is a picture's texture ready? Starts a one-off load the first time. */
    _textureReady(scene, r) {
        if (scene.textures?.exists?.(r.key)) return true;
        if (this.textures.get(r.key)) return false;
        this.textures.set(r.key, 'loading');
        try {
            scene.load.image(r.key, r.path);
            scene.load.once(`filecomplete-image-${r.key}`, () => this.textures.delete(r.key));
            if (!scene.load.isLoading?.()) scene.load.start();
        } catch (e) { this.textures.set(r.key, 'failed'); }
        return false;
    }

    /**
     * Draw the frame: 2 px border, stepped corners, stepped tail; whole pixels only. `dx` slides
     * the body sideways (the tail stays at x 0, over the head); `lift` raises body and tail, with a
     * 2 px stem down to the head. Beside the head (`side` -1: body on the left) the tail is a
     * short stepped pointer out of the body's near edge at `pointY` (R2 m1).
     */
    _drawFrame(g, w, h, dx = 0, lift = 0, beside = false, side = 0, pointY = 0) {
        const x = dx - w / 2, y = -lift - TAIL - h, b = BORDER_PX;
        g.clear();
        // Fill, inset so the corner notches stay clear
        g.fillStyle(FILL, 1);
        g.fillRect(x + b, y + b, w - 2 * b, h - 2 * b);
        // Border: four edges, each stopping short of the corner by one step
        g.fillStyle(LINE, 1);
        g.fillRect(x + b, y, w - 2 * b, b);              // top
        g.fillRect(x + b, y + h - b, w - 2 * b, b);      // bottom
        g.fillRect(x, y + b, b, h - 2 * b);              // left
        g.fillRect(x + w - b, y + b, b, h - 2 * b);      // right
        if (beside) {
            // The bottom tail turned on its side: u runs out of the edge towards the head, v
            // across it, centred on the pointer row
            const edge = side < 0 ? x + w : x;           // the body's edge on the head side
            const py = Math.round(pointY);
            const r = (u0, u1, v0, v1) => (side < 0
                ? g.fillRect(edge + u0, py + v0, u1 - u0, v1 - v0)
                : g.fillRect(edge - u1, py + v0, u1 - u0, v1 - v0));
            g.fillStyle(FILL, 1);
            r(-b, 0, -2, 2);                             // gap in the edge
            g.fillStyle(LINE, 1);
            r(-b, 0, -4, -2); r(-b, 0, 2, 4);
            r(0, 2, -4, -2); r(0, 2, 2, 4);
            g.fillStyle(FILL, 1);
            r(0, 2, -2, 2);
            g.fillStyle(LINE, 1);
            r(2, 4, -2, 2);                              // tip
            return;
        }
        // Tail: two 2 px steps narrowing to the tip, opened into the box
        const by = -lift - TAIL;                         // box bottom edge
        g.fillStyle(FILL, 1);
        g.fillRect(-2, by - b, 4, b);                    // gap in the bottom edge
        g.fillStyle(LINE, 1);
        g.fillRect(-4, by - b, 2, b);
        g.fillRect(2, by - b, 2, b);
        g.fillRect(-4, by, 2, 2);
        g.fillRect(2, by, 2, 2);
        g.fillStyle(FILL, 1);
        g.fillRect(-2, by, 4, 2);
        g.fillStyle(LINE, 1);
        g.fillRect(-2, by + 2, 4, 2);                    // tip
        if (lift > 0) g.fillRect(-1, by + 4, 2, lift);   // stem down to the head
    }

    /** Set the text (or picture) and measure the bubble; only when the line changes. */
    _render(bb, line, picture = null) {
        const tex = picture ? pictureTexture(picture) : null;
        const ready = !!(tex && bb.box.scene && this._textureReady(bb.box.scene, tex));
        const sig = picture ? `pic:${picture}:${ready}` : line;
        if (bb.line === sig) return;
        bb.line = sig;
        // A text made before the sheet was cached is a canvas Text: once the sheet is in, swap it
        // for a bitmap text, or the bubble stays on the blurred path for the session (R1 m5)
        const scene = bb.box.scene;
        if (bb.text.pixelFallback && scene && pixelFontReady(scene)) {
            const fresh = pixelText(scene, 0, 0, '', { scale: this.textScale, color: LINE });
            const at = bb.box.getIndex ? bb.box.getIndex(bb.text) : -1;
            bb.box.remove?.(bb.text);
            bb.text.destroy?.();
            if (at >= 0 && bb.box.addAt) bb.box.addAt(fresh, at); else bb.box.add?.(fresh);
            bb.text = fresh;
            bb.layout = null;
        }
        bb.picture = picture;
        bb.ready = ready;
        bb.img.setVisible(ready);
        if (ready) bb.img.setTexture(tex.key);
        const shown = picture ? (ready ? '' : '…') : String(line ?? '');
        // Chatter lines and bark pages wrap at the rule in force now. A bark page was cut into
        // lines at the scale it was paged at, so its own words are wrapped again here: after a
        // scale change mid-bark the page keeps its words (pages, times and voice untouched) but
        // takes the new wrap, and may run a line over PAGE_LINES until the next page (R2 m1)
        setPixelText(bb.text, bubbleLines(shown.replace(/\n/g, ' '), this._wrap(scene)).join('\n'));
        let cw, ch;
        if (ready) { cw = PICTURE_PX; ch = PICTURE_PX; bb.inkLeft = 0; }
        else if (!bb.text.pixelFallback) {
            // The bitmap sheet: the glyphs' own ink box, already whole pixels
            const box = pixelTextBox(bb.text);
            cw = box.width; ch = box.height; bb.inkLeft = 0;
        } else {
            // Fallback canvas Text: hard-edged glyphs; pad from the ink when it can be read, else
            // from the measured width
            const ink = crispText(bb.text);
            bb.inkLeft = ink ? ink.left : 0;
            cw = ink ? ink.right - ink.left + 1 : Math.ceil(bb.text.width) + TEXT_RIGHT_SLACK;
            ch = Math.ceil(bb.text.height);
        }
        let w = cw + PAD_X * 2 + BORDER_PX * 2;
        if (w % 2) w += 1;                               // even, so -w/2 is a whole pixel
        const h = ch + PAD_Y * 2 + BORDER_PX * 2;
        bb.w = w; bb.h = h;
        bb.layout = null;                                // redraw at the next _layout
    }

    /** Draw the frame and place the text for this layout ({ dx, lift }); only when it changes. */
    _layout(bb, { dx = 0, lift = 0, beside = false, side = 0, pointY = 0 } = {}) {
        const l = bb.layout;
        if (l && l.dx === dx && l.lift === lift && l.beside === beside && l.side === side && l.pointY === pointY) return;
        bb.layout = { dx, lift, beside, side, pointY };
        const { w, h } = bb;
        const left = dx - w / 2 + BORDER_PX + PAD_X - (bb.inkLeft || 0);
        const top = -lift - TAIL - h + BORDER_PX + PAD_Y;
        placePixelText(bb.text, left, top);
        bb.img.setPosition(Math.round(dx - PICTURE_PX / 2), top);
        this._drawFrame(bb.g, w, h, dx, lift, beside, side, pointY);
    }

    /** The player's head as a rect bubbles keep off. */
    _playerHead() {
        const pl = win().player;
        if (!pl) return null;
        let at;
        try { at = npcIconAnchor(pl); } catch (e) { return null; }
        return { x: at.x - HEAD_HALF_W, y: at.y, w: HEAD_HALF_W * 2, h: HEAD_H };
    }

    // ---- where an NPC is ----

    _spriteAndRoom(npcId) {
        const b = win().npcBehaviorManager?.getBehavior?.(npcId);
        if (b?.sprite) return { sprite: b.sprite, roomId: b.roomId };
        const rooms = win().rooms;
        if (rooms) {
            for (const [roomId, room] of Object.entries(rooms)) {
                const s = room?.npcSprites?.find?.(x => x.npcId === npcId);
                if (s) return { sprite: s, roomId };
            }
        }
        return { sprite: null, roomId: null };
    }

    _distance(sprite) {
        const pl = win().player;
        if (!pl || !sprite) return null;
        const pp = pl.body?.center || { x: pl.x, y: pl.y };
        return Math.hypot(pp.x - sprite.x, pp.y - sprite.y);
    }

    /** Is this sprite's head on the main camera? Yes when there is no camera to ask. */
    _onCamera(sprite) {
        if (!sprite) return false;
        const cam = sprite.scene?.cameras?.main || win().game?.cameras?.main;
        const view = cam?.worldView;
        if (!view) return true;
        let at;
        try { at = npcIconAnchor(sprite); } catch (e) { at = { x: sprite.x, y: sprite.y }; }
        return onCamera(at, view);
    }

    /** The facts npc-barks.js routeBark() needs for this NPC, read now. */
    viewFacts(npcId) {
        const { sprite, roomId } = this._spriteAndRoom(npcId);
        const live = !!(sprite && sprite.active !== false && sprite.visible !== false && !isGone(sprite));
        return {
            hasSprite: live,
            npcRoom: roomId,
            playerRoom: win().currentPlayerRoom,
            dark: roomId ? roomIsDark(roomId) : false,
            minigameOpen: minigameOpenNow(),
            onCamera: live ? this._onCamera(sprite) : false
        };
    }

    _inView(npcId) {
        const f = this.viewFacts(npcId);
        return f.hasSprite && f.onCamera && speechShown(f);
    }

    /** Is a bark bubble up for this NPC now? (npc-action-icons.js hides its icons meanwhile.) */
    hasLine(npcId) { return this.says.has(npcId); }

    /** Is a speech bubble (chatter, a picture or a bark) showing over this NPC now? (SIMS-5 design R2 m8) */
    showsBubble(npcId) { return !!this.bubbles.get(npcId)?.box?.visible; }

    /**
     * Close every bark bubble answering `tag` (an event pattern), with no remainder: a newer
     * answer (the door's own notification for a refusal in the guard's cooldown) replaces it
     * (R2 n1). `followUp` is the hint the new answer carries: a bubble whose unread follow-up is
     * that same hint closes quietly; one with another hint hands it on (onFollowUpLost, R3 m1).
     * Returns the NPCs closed.
     */
    closeTagged(tag, { followUp = null } = {}) {
        const closed = [];
        if (!tag) return closed;
        for (const st of [...this.says.values()]) {
            if (st.tag !== tag) continue;
            // Only the hints the new answer does not already show (R4 m1, R5 n1)
            const rest = hintsBeyond(hintsLeft(st), followUp).join(' ');
            this._end(st.npcId, 'superseded', { handOn: !!rest, rest });
            closed.push(st.npcId);
        }
        return closed;
    }

    // ---- barks ----

    /**
     * Show a bark line over the NPC. Returns a handle { setAudioMs(ms), close() }, or null when
     * the bubble cannot take it (out of view, or farther than all of a full set of bark bubbles):
     * the caller then shows a toast.
     * @param {object} o
     * @param {number|null} [o.audioMs]   the voiced audio's length, when already known
     * @param {(rest:string, info:{why:string, page:number})=>void} [o.onRemainder]  the rest of
     *   the line, when it leaves view; `why` is 'left-view', 'no-room' or 'pushed'
     * @param {()=>boolean} [o.voiceLive]  true while the line's voice is still to come or playing:
     *   the last line page stays up until it ends (at most VOICE_HOLD_CAP_MS from the start)
     * @param {()=>void} [o.onDone]
     * @param {()=>boolean} [o.stillValid]  the bark's conditions; false closes it, no remainder
     * @param {string|null} [o.followUp]  pages shown after the line, timed for reading (not to the
     *   voice): a gate's lockedHint after the guard's refusal (R2 m3)
     * @param {string|null} [o.tag]  what the line answers (the event pattern), for closeTagged()
     * @param {(text:string)=>void} [o.onFollowUpLost]  follow-up pages not yet read when the
     *   bubble ends early (stillValid, close(), closeTagged with another hint): npc-barks.js shows
     *   them as a toast of their own, so a lockedHint is never lost (R3 m1)
     */
    say(npcId, line, { audioMs = null, onRemainder = null, onDone = null, stillValid = null, followUp = null, tag = null, onFollowUpLost = null, voiceLive = null } = {}) {
        const wrap = npcId ? this._wrap(this._spriteAndRoom(npcId)?.sprite?.scene) : null;
        const linePages = pageLine(line, { wrap });
        if (!npcId || linePages.length === 0) return null;
        if (!this._inView(npcId)) return null;
        const { sprite } = this._spriteAndRoom(npcId);
        const distance = this._distance(sprite);
        // A new line from the same NPC replaces its old one (its voice was cut too). Follow-up
        // pages of the old line not yet read go after the new line, once (R3 m1)
        const old = this.says.get(npcId) || null;
        const next = followUp ? pagesText([followUp]) : '';
        // Every unread hint the old bubble carries, less the new one: kept as a list, so a hint
        // is never shown twice however the gates alternate (R4 m1, R5 n1)
        const carriedHints = old ? hintsBeyond(hintsLeft(old), next) : [];
        const carried = carriedHints.join(' ');
        if (old) this._end(npcId, 'replaced', { handOn: false });
        const lost = typeof onFollowUpLost === 'function' ? onFollowUpLost : (old?.onFollowUpLost || null);
        const hints = [...carriedHints, ...(next ? [next] : [])];
        const allFollow = hints.join(' ');
        const extra = allFollow ? pageLine(allFollow, { wrap }) : [];
        const pages = [...linePages, ...extra];
        const others = [...this.says.keys()].map(id => ({ npcId: id, distance: this._distance(this._spriteAndRoom(id).sprite) }));
        const cap = barkCapacity(others, distance);
        if (!cap.ok) {
            this._note(npcId, 'full');
            // The caller toasts the new line with its own follow-up; a carried one goes on its own
            if (carried) { try { lost?.(carried); } catch (e) { /* never break a frame */ } }
            return null;
        }
        if (cap.evict) this._leave(cap.evict, 'pushed');
        const reading = readingMs(line);
        const st = {
            npcId, line, pages, hints, linePages: linePages.length, page: 0, started: this.now(), pageStarted: this.now(),
            times: [...pageTimes(linePages, lineTotalMs({ audioMs, readingMs: reading })), ...followUpTimes(extra)],
            audioMs: audioMs > 0 ? audioMs : null, onRemainder, onDone, tag: tag || null, onFollowUpLost: lost,
            stillValid: typeof stillValid === 'function' ? stillValid : null, validAt: this.now(),
            voiceLive: typeof voiceLive === 'function' ? voiceLive : null
        };
        this.says.set(npcId, st);
        this._note(npcId, 'say', { page: 0, text: pages[0], pages: pages.length });
        const handle = {
            setAudioMs: (ms) => this._retime(st, ms),
            close: () => { if (this.says.get(npcId) === st) this._end(npcId, 'closed'); },
            state: st
        };
        return handle;
    }

    /** The audio's length arrived: re-time the pages still to come to it. */
    _retime(st, ms) {
        if (!(ms > 0) || this.says.get(st.npcId) !== st) return;
        st.audioMs = ms;
        // The voice covers the line's own pages; follow-up pages keep their reading time
        const n = st.linePages ?? st.pages.length;
        const times = pageTimes(st.pages.slice(0, n), lineTotalMs({ audioMs: ms, readingMs: 0 }));
        for (let i = st.page + 1; i < n; i++) st.times[i] = times[i];
        this._note(st.npcId, 'audio', { ms });
    }

    /**
     * Close a bark bubble. Ended for any reason but 'done', its follow-up pages not yet read go
     * to onFollowUpLost (R3 m1), unless `handOn` is false: the remainder paths already carry
     * them, a replacing line takes them on, and a notification with the same hint shows it.
     */
    _end(npcId, why, { handOn = true, rest: restGiven = null } = {}) {
        const st = this.says.get(npcId);
        if (!st) return;
        this.says.delete(npcId);
        const bb = this.bubbles.get(npcId);
        if (bb) { bb.box.setVisible(false); bb.line = null; }
        this._note(npcId, why, { page: st.page });
        if (why === 'done') { try { st.onDone?.(); } catch (e) { /* never break a frame */ } }
        else if (handOn) {
            const rest = restGiven ?? followUpLeft(st);
            if (rest) {
                this._note(npcId, 'follow-up-lost', { page: st.page, text: rest });
                try { st.onFollowUpLost?.(rest); } catch (e) { /* never break a frame */ }
            }
        }
    }

    /** Left view (or pushed out): close, and hand the rest of the line, this page onwards, on. */
    _leave(npcId, why) {
        const st = this.says.get(npcId);
        if (!st) return;
        // On a follow-up page: the whole follow-up, not its tail from a mid-sentence break (R4 n1)
        const n = st.linePages ?? st.pages.length;
        // E1: the page on screen, if it has had its reading time, is not shown again as a toast
        const read = pageWasRead(st, this.now());
        const from = st.page < n ? (read ? st.page + 1 : st.page) : n;
        // The line's own pages and the follow-up (hints) apart: the bark system drops a line it has
        // heard but always hands on a hint (R1 m1)
        const lineRest = pagesText(st.pages.slice(from, n));
        const followRest = pagesText(st.pages.slice(Math.max(from, n)));
        const rest = pagesText(st.pages.slice(from));
        this._end(npcId, why, { handOn: false });
        this._note(npcId, 'remainder', { page: st.page, text: rest });
        // Always told, even with nothing left: a voice still playing under a panel must stop (R1 M1)
        try { st.onRemainder?.(rest, { why, page: st.page, read, lineRest, followRest }); } catch (e) { /* never break a frame */ }
    }

    /**
     * Is this bark's last line page due to end while its voice is still to come or playing?
     * Then it stays up (follow-up pages wait too), at most VOICE_HOLD_CAP_MS from the start.
     */
    _voiceHolds(st, t) {
        if (!st.voiceLive) return false;
        const n = st.linePages ?? st.pages.length;
        if (st.page !== n - 1 || t - st.started >= VOICE_HOLD_CAP_MS) return false;
        let live = false;
        try { live = st.voiceLive() === true; } catch (e) { live = false; }
        if (live && !st.voiceHeld) { st.voiceHeld = true; this._note(st.npcId, 'voice-hold', { page: st.page }); }
        return live;
    }

    /** Advance pages, close finished lines and ones out of view. */
    _tickSays() {
        const t = this.now();
        for (const st of [...this.says.values()]) {
            if (st.stillValid && !st.stale && t - st.validAt >= STILL_VALID_EVERY_MS) {
                st.validAt = t;
                let ok = true;
                try { ok = st.stillValid() !== false; } catch (e) { ok = true; }
                if (!ok) {
                    // D254 M-C: a line already being read is finished, never cut mid-sentence (its
                    // own beat often flips the condition, e.g. ca14's `done` 5 s after `moved`).
                    // The follow-up (a gate's hint) is not wanted any more as a bubble page: it goes
                    // to its toast now, and the bubble ends with the line's last page.
                    const n = st.linePages ?? st.pages.length;
                    if (st.page < n) {
                        const rest = followUpLeft(st);
                        st.stale = true;
                        st.pages = st.pages.slice(0, n);
                        st.hints = [];
                        this._note(st.npcId, 'stale-finish', { page: st.page });
                        if (rest) {
                            this._note(st.npcId, 'follow-up-lost', { page: st.page, text: rest });
                            try { st.onFollowUpLost?.(rest); } catch (e) { /* never break a frame */ }
                        }
                    } else { this._end(st.npcId, 'stale'); continue; }
                }
            }
            if (!this._inView(st.npcId)) { this._leave(st.npcId, 'left-view'); continue; }
            while (st.page < st.pages.length && t - st.pageStarted >= st.times[st.page]) {
                // The voice outlasts the line's pages (it started late, or its length is
                // unknown): the last line page waits for it, so the bubble never ends mid-voice
                if (this._voiceHolds(st, t)) break;
                st.pageStarted += st.times[st.page];
                st.page++;
                if (st.page < st.pages.length) this._note(st.npcId, 'page', { page: st.page, text: st.pages[st.page] });
            }
            if (st.page >= st.pages.length) this._end(st.npcId, 'done');
        }
    }

    /** Per-frame: one bubble per NPC that is saying a line now. */
    update() {
        if (!this._holds) { this._pass(); return; }
        // Held: the pass sees the bubbles as it left them, then they go unseen again
        this._showUnseen();
        try { this._pass(); } finally { this._hideShown(); }
    }

    _pass() {
        this._updatedAt = this.now();
        this._tickSays();
        const sys = win().npcNeedsSystem;
        const mgr = win().npcBehaviorManager;
        const playerRoom = win().currentPlayerRoom;
        const minigameOpen = minigameOpenNow();
        const cands = [];
        const info = new Map();
        for (const st of this.says.values()) {
            const { sprite } = this._spriteAndRoom(st.npcId);
            const bb = this.bubbles.get(st.npcId);
            const held = !!(bb && bb.box?.visible && bb.sayState === st);
            cands.push({ npcId: st.npcId, distance: this._distance(sprite), bark: true, held });
            info.set(st.npcId, { sprite, line: st.pages[st.page], picture: null, partnerId: null, bark: true });
        }
        const chatterNow = new Map();   // npcId -> the chatter line it is saying now
        if (sys && mgr) {
            for (const id of sys.states.keys()) {
                const st = sys.getState(id);
                if (st?.talking?.line) chatterNow.set(id, st.talking.line);
                if (this.chatterSkipped.has(id) && this.chatterSkipped.get(id) !== st?.talking?.line) this.chatterSkipped.delete(id);
                if (info.has(id)) {
                    // A bark wins over the same NPC's chatter: that line is skipped (R4 n4)
                    const l = st?.talking?.line;
                    if (l && this.chatterSkipped.get(id) !== l) this._skipChatter(id, l, 'own-bark');
                    continue;
                }
                if (!st?.talking) continue;
                if (st.talking.line && this.chatterSkipped.get(id) === st.talking.line) continue;   // skipped: not shown later
                const b = mgr.getBehavior?.(id);
                const sprite = b?.sprite;
                if (!sprite || !sprite.active || !sprite.visible || isGone(sprite)) continue;
                if (!speechShown({ npcRoom: b.roomId, playerRoom, dark: roomIsDark(b.roomId), minigameOpen })) continue;
                // Off camera: no bubble to place, so no candidate; its voice plays from the end
                // loop below, as for another room (R5 n2)
                if (!this._onCamera(sprite)) continue;
                cands.push({ npcId: id, distance: this._distance(sprite) });
                info.set(id, { sprite, line: st.talking.line, picture: st.talking.picture || null, partnerId: st.talking.partnerId, bark: false, faint: !!st.talking.faint });
            }
        }
        // Phone moments and buzzes (npc-phone-moment.js), needs NPC or not. A bark still wins; the
        // moment replaces that person's chatter picture. A minigame that leaves the room in view
        // (roomVisible) does not hide these.
        for (const m of win().npcPhoneMoment?.bubbles?.() || []) {
            if (info.get(m.npcId)?.bark) continue;
            const b = mgr?.getBehavior?.(m.npcId);
            const sprite = b?.sprite;
            const at = cands.findIndex(c => c.npcId === m.npcId);
            if (at >= 0) { cands.splice(at, 1); info.delete(m.npcId); }
            if (!sprite || !sprite.active || !sprite.visible || isGone(sprite) || !this._onCamera(sprite)) continue;
            const covered = minigameOpen && !win().MinigameFramework?.currentMinigame?.roomVisible;
            const from = seenFrom(b.roomId, playerRoom) ? b.roomId : playerRoom;   // a doorway counts
            if (!speechShown({ npcRoom: b.roomId, playerRoom: from, dark: roomIsDark(b.roomId), minigameOpen: covered })) continue;
            cands.push({ npcId: m.npcId, distance: this._distance(sprite), held: true });
            info.set(m.npcId, { sprite, line: null, picture: m.picture, partnerId: null, bark: false, faint: false, moment: true });
        }
        const order = pickShown(cands);
        const shown = new Set(order);
        const muteTalk = new Set();
        for (const id of shown) {
            muteTalk.add(info.get(id).sprite);
            const partner = info.get(id).partnerId;
            const ps = partner ? mgr?.getBehavior?.(partner)?.sprite : null;
            if (ps) muteTalk.add(ps);
        }
        this._muteTalkIcons(muteTalk);
        for (const [id, bb] of this.bubbles) {
            if (!shown.has(id)) bb.box.setVisible(false);
        }
        // Chatter candidates left out by the bubble cap found no room (R4 n4)
        for (const c of cands) {
            if (c.bark || shown.has(c.npcId)) continue;
            const line = info.get(c.npcId).line;
            if (line) this._skipChatter(c.npcId, line, 'full');
        }
        // First frames only: VT323 still loading. A chatter voice waiting stays for the next
        // frame's placement (at most one per NPC; the font promise settles either way)
        if (shown.size && !this._ensureFonts(this._anyScene(order, info))) return;
        // What bubbles keep off: the HUD panels, every other speaker's head (a bubble over it hid
        // who was talking: R2 m1 retake) and each bubble as it is placed (hard); the player's
        // head (soft)
        const first = order.length ? info.get(order[0]).sprite : null;
        const cam = first?.scene?.cameras?.main || null;
        const view = cam?.worldView || null;
        const head = this._playerHead();
        const heads = new Map();
        for (const id of order) {
            try {
                const a = npcIconAnchor(info.get(id).sprite);
                heads.set(id, { x: a.x - HEAD_HALF_W, y: a.y, w: HEAD_HALF_W * 2, h: HEAD_H, head: id });
            } catch (e) { /* no anchor: nothing to keep clear */ }
        }
        const taken = [...this._hudRects(view, first?.scene), ...(head ? [{ ...head, soft: true }] : [])];
        for (const id of order) {
            const { sprite, line, picture, partnerId, bark, faint, moment } = info.get(id);
            let bb = this.bubbles.get(id);
            if (!bb || !bb.box.scene) { bb = this._make(sprite.scene); this.bubbles.set(id, bb); }
            this._render(bb, line, picture);
            const bar = win().npcHealthBars?.healthBars?.get(id)?.graphics;   // drawn over the bubbles
            const pos = clearOfHealthBar(speechPosition(npcIconAnchor(sprite)), bar?.visible ? bar.y : null);
            const others = [...heads].filter(([k]) => k !== id).map(([, r]) => r);
            const placeView = sprite.scene?.cameras?.main?.worldView || view;
            let place = placeBubble(pos, bb.w, bb.h, [...taken, ...others],
                { prefer: bb.layout, view: placeView });
            // EH1 scene cards: in a scenario's quiet moment a bark already on screen keeps its
            // bubble. With no room it may now sit over a HUD panel, or else stays where it was:
            // it never turns into a card over the scene being watched.
            // Also under a card hold, when the card would only wait for the fight to end.
            if (!place && bark && cardsHeldMs() > 0) place = this._keepQuietBark(id, bb, pos, taken, others, placeView);
            // Somebody on the phone low on the screen, in the next room say: the inventory tray's
            // empty middle counts as covered, and the picture is how the player sees them pick up
            if (!place && moment) {
                place = placeBubble(pos, bb.w, bb.h, [...taken.filter(r => !r.hud), ...others],
                    { prefer: bb.layout, view: placeView });
            }
            if (!place) {
                // No place that covers no other bubble or HUD panel: a bark goes to the toast
                // (from the page on screen), chatter waits for room (R2 m1, m2)
                bb.box.setVisible(false);
                if (bark) this._leave(id, 'no-room');
                else if (line) this._skipChatter(id, line, 'no-room');   // skipped, not waiting (R4 n4)
                continue;
            }
            taken.push(place.rect);
            bb.rect = place.rect;
            bb.lastPlace = place;
            bb.lastPos = { x: pos.x, y: pos.y };
            this._layout(bb, place);
            const depth = bubbleDepth();   // follows lighting on or off (R4 n2)
            if (bb.box.depth !== depth) bb.box.setDepth(depth);
            const cam2 = sprite.scene?.cameras?.main || cam;
            bb.box.setPosition(snapToScreen(pos.x, cam2?.scrollX, cam2?.zoom), snapToScreen(pos.y, cam2?.scrollY, cam2?.zoom)).setVisible(true);
            // E1: when this page was first drawn, for pageWasRead
            const drawn = bark ? this.says.get(id) : null;
            if (drawn && drawn.shownPage !== drawn.page) { drawn.shownPage = drawn.page; drawn.shownAt = this.now(); }
            bb.box.setAlpha(faint ? FAINT_ALPHA : 1);   // D34: a faint line reads as background
            // m8: the speaker's action icon and thought bubble go in the same frame as the bubble
            // shows (the icon layer updates before this pass)
            try { win().npcActionIcons?.hideFor?.(id); } catch (e) { /* icons never break a frame */ }
            if (!bark && line) {
                this.chatterShown.set(id, line);
                const v = this.chatterVoice.get(id);
                if (v && v.line === line) this._voiceChatter(id);
            }
            bb.box.setData('line', line);
            bb.box.setData('picture', picture);
            bb.box.setData('partner', partnerId);
            bb.box.setData('bark', bark);
            bb.sayState = bark ? this.says.get(id) || null : null;
        }
        for (const [id, line] of [...this.chatterShown]) {
            if (!shown.has(id) || chatterNow.get(id) !== line) this.chatterShown.delete(id);
        }
        for (const [id, line] of [...this.chatterMust]) {
            if (chatterNow.get(id) !== line) this.chatterMust.delete(id);
        }
        // A voice still waiting was for a line with no bubble to place (off camera, a dark room,
        // a minigame open): it speaks as before. One whose NPC has a bark up, or whose line has
        // ended or been skipped, is dropped.
        for (const [id, v] of [...this.chatterVoice]) {
            const over = !!(sys && mgr) && chatterNow.get(id) !== v.line;
            if (over || this.says.has(id) || this.chatterSkipped.get(id) === v.line) this.chatterVoice.delete(id);
            else this._voiceChatter(id);
        }
    }

    /**
     * EH1: a bark bubble with no room during a scenario quiet moment. Only one already drawn for
     * this same line (bb.sayState) is kept: placed again ignoring the HUD panels, or failing
     * that at its last place, moved with the speaker. null for a bark not yet shown.
     */
    _keepQuietBark(id, bb, pos, taken, others, view) {
        const st = this.says.get(id);
        if (!st || bb.sayState !== st || !bb.rect || !bb.lastPlace) return null;
        const place = placeBubble(pos, bb.w, bb.h, [...taken.filter(r => !r.hud), ...others],
            { prefer: bb.layout, view });
        if (place) return place;
        return keepPlace(bb.lastPlace, bb.lastPos, pos);
    }

    /** Forget the HUD rects, so the next pass reads them again (window or canvas resize, R3 n1). */
    clearHudCache() { this._hud = null; }

    /**
     * The fixed HUD panels on screen, as world rects (hard, for placeBubble): the Objectives
     * panel, the inventory tray, the health and info labels, the music and toggle buttons, the
     * combat buttons, the phone button, the tutorial panel. Read from the DOM at most every
     * HUD_EVERY_MS (getBoundingClientRect forces layout) and mapped through the canvas and the
     * camera's view each frame. Anything hidden, empty or covering most of the screen (a full
     * screen layer) is left out. None without a DOM, a canvas or a view (node tests). R2 m2.
     */

    _hudRects(view, scene = null) {
        if (!view || typeof document === 'undefined') return [];
        // window.game is the main scene; the canvas hangs off its game
        const g = win().game;
        const canvas = scene?.sys?.game?.canvas || g?.sys?.game?.canvas || g?.canvas;
        if (!canvas?.getBoundingClientRect) return [];
        const t = this.now();
        if (!this._hud || t - this._hud.at >= HUD_EVERY_MS || t < this._hud.at) {
            const rects = [];
            const c = canvas.getBoundingClientRect();
            for (const el of document.querySelectorAll(HUD_SELECTORS)) {
                if (hudElementSpent(el)) continue;
                const r = el.getBoundingClientRect?.();
                if (!r || !(r.width > 0) || !(r.height > 0)) continue;
                let cs = null;
                try { cs = win().getComputedStyle?.(el); } catch (e) { cs = null; }
                if (cs && (cs.display === 'none' || cs.visibility === 'hidden' || (cs.opacity !== '' && Number(cs.opacity) === 0))) continue;
                if (r.width * r.height > 0.5 * c.width * c.height) continue;
                rects.push({ left: r.left - c.left, top: r.top - c.top, width: r.width, height: r.height });
            }
            this._hud = { at: t, rects, cw: c.width, ch: c.height };
        }
        const { rects, cw, ch } = this._hud;
        if (!(cw > 0) || !(ch > 0)) return [];
        const kx = view.width / cw, ky = view.height / ch;
        return rects.map(r => ({ x: view.x + r.left * kx - HUD_GAP, y: view.y + r.top * ky - HUD_GAP,
            w: r.width * kx + 2 * HUD_GAP, h: r.height * ky + 2 * HUD_GAP, hud: true }));
    }

    /**
     * Hide the press-to-talk icon of these sprites; show again the ones hidden last frame that
     * interactions.js still holds as visible (player in range).
     */
    _muteTalkIcons(sprites) {
        for (const s of this.talkHidden) {
            if (sprites.has(s)) continue;
            if (s.talkIconVisible && s.interactionIndicator?.scene) s.interactionIndicator.setVisible(true);
        }
        for (const s of sprites) if (s.interactionIndicator?.visible) s.interactionIndicator.setVisible(false);
        this.talkHidden = sprites;
    }
}

/**
 * Run the layer once a frame, after the camera has moved (R2 n2). The bubbles are clamped to the
 * camera's worldView, which the camera only works out in its preRender (follow, lerp, bounds),
 * after postupdate: placed on postupdate, a bubble at an edge sat against last frame's view and
 * showed a few pixels outside it during a pan. So postupdate marks the frame due, and the main
 * camera's preRender runs the pass straight after its own work, before anything is drawn. A
 * paused scene has no postupdate, so its bubbles hold still as before. With no camera to wrap
 * (tests), postupdate runs the pass itself.
 */
export function hookCameraPass(inst, cam) {
    if (!cam || typeof cam.preRender !== 'function') return false;
    if (cam.__bubblePass === inst) return true;
    const orig = cam.__bubbleOrigPreRender || cam.preRender;
    cam.__bubbleOrigPreRender = orig;
    cam.__bubblePass = inst;
    cam.preRender = function (...args) {
        const out = orig.apply(this, args);
        if (inst._due) {
            inst._due = false;
            try { inst.update(); } catch (e) { /* never break a frame */ }
        }
        return out;
    };
    return true;
}

export function installNpcWorldBubbles(scene) {
    const w = win();
    if (!w.npcWorldBubbles) w.npcWorldBubbles = new NpcWorldBubbles();
    const inst = w.npcWorldBubbles;
    // main.js keeps the last display scale here; it calls setDisplayScale itself on later changes
    if (w.pixelDisplay) { try { inst.setDisplayScale(w.pixelDisplay); } catch (e) { /* keep x1 */ } }
    // A resize moves the HUD panels: read them again on the next pass, not up to HUD_EVERY_MS
    // later, when a bubble could sit over one for a few frames (R3 n1)
    if (!inst._resizeHooked && typeof w.addEventListener === 'function') {
        inst._resizeHooked = true;
        w.addEventListener('resize', () => inst.clearHudCache());
    }
    if (scene?.scale?.on && inst._scaleHooked !== scene.scale) {
        inst._scaleHooked = scene.scale;
        try { scene.scale.on('resize', () => inst.clearHudCache()); } catch (e) { /* no scale manager */ }
    }
    if (scene?.events && inst.sceneHooked !== scene) {
        inst.sceneHooked = scene;
        // postupdate: after the scene's update() (checkObjectInteractions shows the talk icon
        // there); the pass itself runs in the camera's preRender, once the view is known
        scene.events.on('postupdate', () => {
            let hooked = false;
            try { hooked = hookCameraPass(inst, scene.cameras?.main); } catch (e) { hooked = false; }
            if (hooked) { inst._due = true; return; }
            try { inst.update(); } catch (e) { /* never break a frame */ }
        });
    }
    return inst;
}
