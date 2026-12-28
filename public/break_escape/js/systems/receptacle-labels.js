/**
 * Floating labels for receptacles (ca16 M-1). While the tray holds a droppable item, a nearby
 * receptacle's `label` is drawn above its sprite, so "Put in <label>" in the tray menu names
 * something the player can see. Every receptacle in reach is labelled, whatever it accepts: the
 * menu offers each one for every droppable item, so neither marks the item that fits (review 1 M3).
 *
 * Two parts. The pure part (receptacleLabelTargets, labelAnchor) decides which receptacles
 * are labelled and where; the DOM part (createReceptacleLabels) keeps one small pixel-font
 * tag per target over the canvas. Pixel UI rule: GNF font, 2px square border, crisp text.
 */
import { receptaclesInRange, receptacleBounds, clientBoxOf, cameraFactsOf } from './receptacle-drop.js';

/** Labels show this many tiles beyond a receptacle's own "Put in" reach. */
export const LABEL_EXTRA_TILES = 3;

/**
 * The receptacles to label: every one within its radius + LABEL_EXTRA_TILES of `feet`, while at
 * least one held item is droppable, one entry per receptacle (nearest first). [] when nothing
 * is held, or none is near. Items are the tray's sprites (scenarioData.needsTag is the tag).
 *
 * @param {object|Array} roomObjects - window.rooms[roomId].objects
 * @param {{x:number,y:number}} feet
 * @param {Array} heldItems - window.inventory.items
 * @returns {Array<{id:string,label:string,distance:number,obj:object}>}
 */
export function receptacleLabelTargets(roomObjects, feet, heldItems, extraTiles = LABEL_EXTRA_TILES) {
    if (!Array.isArray(heldItems) || !heldItems.length || !roomObjects || !feet) return [];
    const tags = new Set();
    for (const it of heldItems) {
        if (it?.scenarioData?.droppable !== true) continue;   // only a droppable item is offered "Put in"
        const t = it?.scenarioData?.needsTag;
        tags.add(typeof t === 'string' ? t : null);
    }
    const byId = new Map();
    for (const tag of tags) {
        for (const r of receptaclesInRange(roomObjects, feet, tag, extraTiles, 0, { anyTag: true })) {
            if (!byId.has(r.id)) byId.set(r.id, r);
        }
    }
    return [...byId.values()].sort((a, b) => (a.distance - b.distance) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** Where a label sits: centred over the top edge of the sprite's client box. */
export function labelAnchor(box, gap = 4) {
    if (!box) return null;
    return { x: Math.round((box.left + box.right) / 2), y: Math.round(box.top - gap) };
}

/**
 * Lifts labels that would overlap an earlier one (left to right) up by a label height, so
 * receptacles standing close together each keep a readable tag. `items` are
 * { id, x, y, w, h } with (x, y) the bottom-centre anchor; returns Map id -> adjusted y.
 */
export function stackLabels(items, gap = 4) {
    const placed = [];
    const out = new Map();
    for (const it of [...items].sort((a, b) => (a.x - b.x) || (a.id < b.id ? -1 : 1))) {
        let y = it.y;
        for (let guard = 0; guard < items.length + 1; guard++) {
            const hit = placed.find(p => Math.abs(p.x - it.x) < (p.w + it.w) / 2 && Math.abs(p.y - y) < Math.max(p.h, it.h));
            if (!hit) break;
            y = hit.y - hit.h - gap;
        }
        placed.push({ x: it.x, y, w: it.w, h: it.h });
        out.set(it.id, y);
    }
    return out;
}

/**
 * True while something owns the screen above the game: a minigame (the lock panels and
 * person-chat share its container), the pick-one / held-item menu, or the game menu.
 * Labels hide then (and sit at z-index 1200, under the 1500 minigame container).
 */
export function labelsBlocked(w) {
    return !!(w?.MinigameFramework?.currentMinigame || w?.isInteractionMenuOpen?.() || w?.gameMenu?.isOpen);
}

const STYLE_ID = 'receptacle-labels-style';
const CSS = `
.receptacle-label-layer { position: fixed; left: 0; top: 0; width: 0; height: 0; z-index: 1200; pointer-events: none; }
/* The scene is paused while the game menu is open, so update() does not run: hide by CSS */
body:has(#game-menu-overlay.visible) .receptacle-label-layer { display: none; }
.receptacle-label { position: fixed; transform: translate(-50%, -100%); white-space: nowrap;
  font-family: 'GNF', monospace; font-size: 16px; line-height: 1; color: #fff; background: #000;
  border: 2px solid #fff; border-radius: 0; padding: 3px 6px; -webkit-font-smoothing: none;
  font-smooth: never; text-rendering: optimizeSpeed; image-rendering: pixelated; }
`;

/**
 * The DOM part. update() is called every frame; it reads window state through `w`, and only
 * touches the DOM when a label's text or position changes.
 */
export function createReceptacleLabels(w = window, doc = (typeof document !== 'undefined' ? document : null)) {
    let layer = null;
    const tags = new Map();   // receptacle id -> { el, text, x, y }
    const ensureLayer = () => {
        if (layer && !layer.isConnected) { layer = null; tags.clear(); }   // removed (scene teardown): fresh layer, fresh tags
        if (layer || !doc) return layer;
        if (!doc.getElementById(STYLE_ID)) {
            const st = doc.createElement('style'); st.id = STYLE_ID; st.textContent = CSS; doc.head.appendChild(st);
        }
        layer = doc.createElement('div'); layer.className = 'receptacle-label-layer'; layer.setAttribute('aria-hidden', 'true');
        doc.body.appendChild(layer);
        return layer;
    };
    const hideAll = () => { for (const t of tags.values()) t.el.remove(); tags.clear(); };
    return {
        update() {
            if (labelsBlocked(w)) { if (tags.size) hideAll(); return; }
            const room = w.currentPlayerRoom ? w.rooms?.[w.currentPlayerRoom] : null;
            const p = w.player;
            let targets = [];
            if (room?.objects && p && w.inventory?.items?.length) {
                const feet = { x: p.body?.center?.x ?? p.x, y: p.body?.center?.y ?? p.y };
                if (Number.isFinite(feet.x) && Number.isFinite(feet.y)) targets = receptacleLabelTargets(room.objects, feet, w.inventory.items);
            }
            const cam = targets.length ? cameraFactsOf(w.game) : null;
            if (!targets.length || !cam || !ensureLayer()) { if (tags.size) hideAll(); return; }
            const seen = new Set();
            const placed = [];
            for (const t of targets) {
                const anchor = labelAnchor(clientBoxOf([receptacleBounds(t)], cam));
                if (!anchor) continue;
                seen.add(t.id);
                let tag = tags.get(t.id);
                if (!tag) {
                    const el = doc.createElement('div'); el.className = 'receptacle-label'; el.dataset.receptacleId = t.id;
                    layer.appendChild(el);
                    tag = { el, text: '', x: NaN, y: NaN }; tags.set(t.id, tag);
                }
                if (tag.text !== t.label) { tag.el.textContent = t.label; tag.text = t.label; tag.w = tag.el.offsetWidth; tag.h = tag.el.offsetHeight; }
                placed.push({ id: t.id, x: anchor.x, y: anchor.y, w: tag.w || 80, h: tag.h || 26, tag });
            }
            const ys = stackLabels(placed);
            for (const p of placed) {
                const y = ys.get(p.id);
                if (p.tag.x !== p.x || p.tag.y !== y) {
                    p.tag.el.style.left = `${p.x}px`; p.tag.el.style.top = `${y}px`; p.tag.x = p.x; p.tag.y = y;
                }
            }
            for (const [id, tag] of tags) if (!seen.has(id)) { tag.el.remove(); tags.delete(id); }
        },
        hide: hideAll,
        /** Hides every label and removes the layer node; the next update() builds a new one. */
        reset() { hideAll(); if (layer) { layer.remove(); layer = null; } }
    };
}

let shared = null;
/** Scene teardown (shutdown/destroy): hide the labels and drop the layer. Safe to call twice. */
export function resetReceptacleLabels() {
    if (shared) { shared.reset(); shared = null; }
}

/** Per-frame tick for core/game.js. */
export function tickReceptacleLabels() {
    if (typeof window === 'undefined') return;
    if (!shared) shared = createReceptacleLabels(window);
    shared.update();
}
