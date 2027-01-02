/**
 * The boss fight tip (hostile.fightTip, npc-behavior.js _maybeShowFightTip), placed so it does not cover the
 * fight: centred just above the item tray at desktop sizes, directly under the boss's health bar at phone
 * sizes (body.hud-compact), no wider than its words. If every spot covers the boss, the ring or the player as
 * the fight starts, it takes the spot that hides least and is see-through. The spot at the top starts below the objective
 * banner, the top buttons and a tide bar lying across the screen. Speech panels and notices draw over the tip, so a
 * spot under one is the last choice, and the tip moves if one opens over it. Looks: #fight-tip in css/hud.css.
 */

export const FIGHT_TIP_MS = 6000;
export const FIGHT_TIP_SEE_THROUGH = 0.75;
const GAP = 8;
const MARK_WEIGHT = 50;
const MARK_ROOM = 45; // world px over a hostile's frame that a guard's shield or the "!" takes

const overlaps = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/**
 * Pure: the top for a box (left, top, width, height) moved down until it is clear of every rect in `bars`.
 */
export function topClearOf(box, bars, gap = 4) {
    let top = box.top;
    for (const b of [...bars].sort((p, q) => p.top - q.top)) {
        if (overlaps({ left: box.left, right: box.left + box.width, top, bottom: top + box.height }, b)) top = b.bottom + gap;
    }
    return top;
}

/**
 * Where the tip goes, in screen px. Rects are {left, top, right, bottom}. `covered` is the fight, which the tip should
 * not hide; `marks` are
 * where the shields and "!"s go, which it should hide least of all; `over` is what would hide the tip.
 * @returns {{left:number,top:number,seeThrough:boolean}}
 */
export function placeFightTip({ viewport, phone, size, itemBar = null, bossBar = null, topBars = [], covered = [], marks = [], over = [], punchHint = null }) {
    const { width: w, height: h } = size;
    const centre = (viewport.width - w) / 2;
    const underBar = bossBar
        ? { left: (bossBar.left + bossBar.right - w) / 2, top: bossBar.bottom + 4 }
        : { left: centre, top: GAP };
    underBar.top = topClearOf({ ...underBar, width: w, height: h }, topBars);
    const overTray = { left: centre, top: (itemBar ? itemBar.top : viewport.height) - GAP - h };
    // The "Tap Punch" callout stands to the right of this spot: slide left of it when there is room
    if (punchHint && overlaps({ ...overTray, right: overTray.left + w, bottom: overTray.top + h }, punchHint) && punchHint.left - GAP - w >= 0) {
        overTray.left = punchHint.left - GAP - w;
    }
    const clamp = (v, max) => Math.round(Math.max(0, Math.min(v, Math.max(0, max))));
    // A phone held sideways has room to the left and right of the fight
    const beside = [GAP, viewport.width - GAP - w].map(left => ({ left, top: topClearOf({ left, top: underBar.top, width: w, height: h }, topBars) }));
    const spots = (phone ? [underBar, ...beside, overTray] : [overTray, underBar])
        .map(s => ({ left: clamp(s.left, viewport.width - w), top: clamp(s.top, viewport.height - h) }));
    const free = (s, rects) => !rects.some(r => overlaps({ ...s, right: s.left + w, bottom: s.top + h }, r));
    const readable = spots.filter(s => free(s, over));
    const clear = readable.find(s => free(s, [...covered, ...marks]));
    // No spot is clear: the one that hides least of the fight
    const area = (s, rects) => rects.reduce((sum, r) => sum + Math.max(0, Math.min(s.left + w, r.right) - Math.max(s.left, r.left)) *
        Math.max(0, Math.min(s.top + h, r.bottom) - Math.max(s.top, r.top)), 0);
    const hides = (s) => area(s, covered) + MARK_WEIGHT * area(s, marks);
    const least = (list) => list.reduce((best, s) => (best && hides(best) <= hides(s) ? best : s), null);
    return { ...(clear || least(readable) || least(spots)), seeThrough: !clear };
}

function shownRect(id) {
    const el = document.getElementById(id);
    if (!el) return null;
    const cs = window.getComputedStyle?.(el);
    if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) return null;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 ? r : null;
}

const TOP_BARS = ['objectives-panel', 'toggle-buttons-container', 'hud-menu-button', 'doom-bar', 'boss-bar'];

/** Screen boxes of what lies across the top of the screen. A bar standing on end down the side is not one of them. */
function topBarRects() {
    return TOP_BARS.map(shownRect).filter(r => r && r.height < window.innerHeight * 0.3);
}

/** Screen boxes of the speech panels and notices that are up: they draw over the tip. */
function overTipRects() {
    return Array.from(document.querySelectorAll?.('.npc-bark, .notification') || [])
        .map(el => el.getBoundingClientRect()).filter(r => r.width > 0 && r.height > 0);
}

const BARS_FRESH_MS = 250; // the bars are measured at most this often while a mark is up
let bars = { at: -Infinity, rects: [] };

/**
 * The y for a fight mark (world px: its centre x, its top y and its size) that keeps it out from under the bars at
 * the top of the screen. The same y when no bar covers it, and for a fighter who is off the top of the screen.
 */
export function fightMarkTop(scene, x, y, width, height, fighterY) {
    try {
        const view = scene.cameras.main.worldView;
        if (!(view.height > 0) || fighterY < view.y) return y;
        const now = performance.now();
        if (now - bars.at > BARS_FRESH_MS) bars = { at: now, rects: topBarRects() };
        if (!bars.rects.length) return y;
        const c = scene.game.canvas.getBoundingClientRect();
        const kx = c.width / view.width, ky = c.height / view.height;
        const box = { left: c.left + (x - width / 2 - view.x) * kx, top: c.top + (y - view.y) * ky, width: width * kx, height: height * ky };
        const top = topClearOf(box, bars.rects);
        return top === box.top ? y : Math.round(view.y + (top - c.top) / ky);
    } catch (e) { return y; }
}

/** Screen boxes of the player, the hostiles that are up and each one's area-attack ring; and of the hostiles' marks. */
function fightBoxes() {
    const boxes = [], marks = [];
    try {
        // window.game is the main scene (core/game.js), so the canvas comes from the Phaser game
        const c = window.player.scene.game.canvas.getBoundingClientRect();
        const view = window.player.scene.cameras.main.worldView;
        const kx = c.width / view.width, ky = c.height / view.height;
        const box = (x, y, w, h) => ({ left: c.left + (x - view.x) * kx, top: c.top + (y - view.y) * ky,
            right: c.left + (x + w - view.x) * kx, bottom: c.top + (y + h - view.y) * ky });
        const figure = (s) => {
            const b = s.getBounds();
            boxes.push(box(b.x + b.width * 0.2, b.y, b.width * 0.6, b.height)); // the frame's sides are empty
        };
        figure(window.player);
        const hs = window.npcHostileSystem;
        for (const s of Object.values(window.rooms || {}).flatMap(r => r.npcSprites || [])) {
            if (s.visible === false || !hs?.isNPCHostile?.(s.npcId) || hs.isNPCKO?.(s.npcId)) continue;
            figure(s);
            const f = s.getBounds();
            const scene = window.player.scene;
            marks.push(box(s.x - 18, fightMarkTop(scene, s.x, f.y - MARK_ROOM, 36, MARK_ROOM, s.y), 36, MARK_ROOM));
            const radius = window.npcBehaviorManager?.getBehavior?.(s.npcId)?.config?.hostile?.areaAttack?.radius * 32;
            const at = s.body?.center;
            if (radius > 0 && at) boxes.push(box(at.x - radius, at.y - radius, radius * 2, radius * 2));
        }
    } catch (e) { /* placed without them */ }
    return { boxes, marks };
}

const RECHECK_MS = 300; // a notice or a speech panel can open over the tip while it is up
let current = null;
let timer = null;

export function showFightTip(text, ms = FIGHT_TIP_MS) {
    if (timer) clearTimeout(timer);
    current?.remove();
    const el = document.createElement('div');
    el.id = 'fight-tip';
    el.setAttribute('role', 'status');
    const words = document.createElement('span');
    words.textContent = text;
    const progress = document.createElement('div');
    progress.className = 'fight-tip-progress';
    progress.style.animationDuration = `${ms}ms`;
    el.append(words, progress);
    el.style.visibility = 'hidden';
    document.body.appendChild(el);
    current = el;
    timer = setTimeout(() => { el.remove(); current = null; timer = null; }, ms);

    const place = () => {
        const zoom = parseFloat(window.getComputedStyle?.(el)?.zoom) || 1;
        const size = el.getBoundingClientRect();
        const over = overTipRects();
        const punchHint = shownRect('combat-hint');
        if (el.style.visibility === 'visible' && ![...over, punchHint].some(r => r && overlaps(size, r))) return;
        const fight = fightBoxes();
        const pos = placeFightTip({
            viewport: { width: window.innerWidth, height: window.innerHeight },
            phone: document.body.classList.contains('hud-compact'),
            size: { width: size.width, height: size.height },
            itemBar: shownRect('inventory-container'),
            bossBar: shownRect('boss-bar'),
            topBars: topBarRects(),
            covered: [...fight.boxes, shownRect('combat-buttons'), shownRect('health-ui-container')].filter(Boolean),
            marks: fight.marks,
            over,
            punchHint
        });
        // left/top are multiplied by the element's zoom
        el.style.left = `${Math.round(pos.left / zoom)}px`;
        el.style.top = `${Math.round(pos.top / zoom)}px`;
        if (pos.seeThrough) el.style.opacity = String(FIGHT_TIP_SEE_THROUGH);
        else if (el.style.opacity) el.style.opacity = '';
        el.style.visibility = 'visible';
    };
    // A moment later, so the boss's health bar is up to be measured
    setTimeout(() => {
        if (current !== el) return;
        const zoom = parseFloat(window.getComputedStyle?.(el)?.zoom) || 1;
        // Shrink to the longest wrapped line
        const lines = Array.from(words.getClientRects());
        if (lines.length > 1) el.style.width = `${Math.ceil(Math.max(...lines.map(r => r.width)) / zoom) + 24}px`;
        place();
        const recheck = setInterval(() => { if (current === el) place(); else clearInterval(recheck); }, RECHECK_MS);
    }, 100);
}

if (typeof window !== 'undefined') {
    window.showFightTip = showFightTip;
    window.fightMarkTop = fightMarkTop; // npc-guard-look.js and attack-telegraph.js
}
