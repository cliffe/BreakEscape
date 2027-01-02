/**
 * The boss fight tip (hostile.fightTip, npc-behavior.js _maybeShowFightTip), placed so it does not cover the
 * fight: centred just above the item tray at desktop sizes, directly under the boss's health bar at phone
 * sizes (body.hud-compact), no wider than its words. If every spot covers the boss, the ring or the player as
 * the fight starts, it takes the usual spot and is see-through. Looks: #fight-tip in css/hud.css.
 */

export const FIGHT_TIP_MS = 6000;
export const FIGHT_TIP_SEE_THROUGH = 0.75;
const GAP = 8;

const overlaps = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/**
 * Where the tip goes, in screen px. Rects are {left, top, right, bottom}.
 * @returns {{left:number,top:number,seeThrough:boolean}}
 */
export function placeFightTip({ viewport, phone, size, itemBar = null, bossBar = null, covered = [] }) {
    const { width: w, height: h } = size;
    const centre = (viewport.width - w) / 2;
    const underBar = bossBar
        ? { left: (bossBar.left + bossBar.right - w) / 2, top: bossBar.bottom + 4 }
        : { left: centre, top: GAP };
    const overTray = { left: centre, top: (itemBar ? itemBar.top : viewport.height) - GAP - h };
    const clamp = (v, max) => Math.round(Math.max(0, Math.min(v, Math.max(0, max))));
    const spots = (phone ? [underBar, overTray] : [overTray, underBar])
        .map(s => ({ left: clamp(s.left, viewport.width - w), top: clamp(s.top, viewport.height - h) }));
    const clear = spots.find(s => !covered.some(r => overlaps({ ...s, right: s.left + w, bottom: s.top + h }, r)));
    return { ...(clear || spots[0]), seeThrough: !clear };
}

function shownRect(id) {
    const el = document.getElementById(id);
    if (!el) return null;
    const cs = window.getComputedStyle?.(el);
    if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) return null;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 ? r : null;
}

/** Screen boxes of the player, the hostiles that are up, and each one's area-attack ring. */
function fightBoxes() {
    const boxes = [];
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
            const radius = window.npcBehaviorManager?.getBehavior?.(s.npcId)?.config?.hostile?.areaAttack?.radius * 32;
            const at = s.body?.center;
            if (radius > 0 && at) boxes.push(box(at.x - radius, at.y - radius, radius * 2, radius * 2));
        }
    } catch (e) { /* placed without them */ }
    return boxes;
}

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

    // A moment later, so the boss's health bar is up to be measured
    setTimeout(() => {
        if (current !== el) return;
        const zoom = parseFloat(window.getComputedStyle?.(el)?.zoom) || 1;
        // Shrink to the longest wrapped line
        const lines = Array.from(words.getClientRects());
        if (lines.length > 1) el.style.width = `${Math.ceil(Math.max(...lines.map(r => r.width)) / zoom) + 24}px`;
        const size = el.getBoundingClientRect();
        const pos = placeFightTip({
            viewport: { width: window.innerWidth, height: window.innerHeight },
            phone: document.body.classList.contains('hud-compact'),
            size: { width: size.width, height: size.height },
            itemBar: shownRect('inventory-container'),
            bossBar: shownRect('boss-bar'),
            covered: [...fightBoxes(), shownRect('combat-buttons'), shownRect('health-ui-container')].filter(Boolean)
        });
        // left/top are multiplied by the element's zoom
        el.style.left = `${Math.round(pos.left / zoom)}px`;
        el.style.top = `${Math.round(pos.top / zoom)}px`;
        if (pos.seeThrough) el.style.opacity = String(FIGHT_TIP_SEE_THROUGH);
        el.style.visibility = 'visible';
    }, 100);

    // Takes this tip down early; a later tip is left alone
    return () => {
        if (current !== el) return;
        clearTimeout(timer);
        el.remove();
        current = null;
        timer = null;
    };
}

if (typeof window !== 'undefined') window.showFightTip = showFightTip;
