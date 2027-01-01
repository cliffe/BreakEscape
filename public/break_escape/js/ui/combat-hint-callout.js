/**
 * The first-fight hint ("Tap Punch (bottom right) to fight.") as a small callout by the
 * Punch and Block buttons, so it does not land on the enemy at the top of the screen.
 * systems/combat-input.js decides when it is shown; this only places and draws it.
 * Looks: #combat-hint in css/hud.css.
 */

const MARGIN = 8;       // px kept from the screen edges and the item bar
const PIP_CLEAR = 38;   // px above the buttons: the strain pips sit 30 px up, plus a gap
const SIDE_GAP = 16;    // px left of the buttons: their ring reaches 11 px out

function overlapArea(a, b) {
    const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
    const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    return w > 0 && h > 0 ? w * h : 0;
}

/**
 * Where the callout goes, in screen px. Rects are {left, top, right, bottom}.
 * The first candidate that covers nobody wins, else the one covering least.
 * @param {object} o
 * @param {{width:number,height:number}} o.viewport
 * @param {object|null} o.buttons - #combat-buttons, null when absent or hidden
 * @param {{width:number,height:number}} o.size - the callout
 * @param {object|null} [o.player] - the player's screen box
 * @param {object[]} [o.hostiles] - boxes of nearby hostiles
 * @param {object|null} [o.itemBar] - #inventory-container, used when there are no buttons
 * @param {number} [o.zoom] - --hud-zoom, which scales the pips and ring
 * @returns {{left:number,top:number}}
 */
export function placeCombatHint({ viewport, buttons, size, player = null, hostiles = [], itemBar = null, zoom = 1 }) {
    const { width: w, height: h } = size;
    const rightX = viewport.width - MARGIN - w;
    const centreX = (viewport.width - w) / 2;
    let spots;
    if (buttons) {
        const above = buttons.top - PIP_CLEAR * zoom - h;
        spots = [
            { left: buttons.right - w, top: above },
            { left: buttons.left - SIDE_GAP * zoom - w, top: buttons.bottom - h },
            // only reached when both of those cover someone
            { left: centreX, top: above },
            { left: MARGIN, top: above }
        ];
    } else {
        const low = (itemBar ? itemBar.top : viewport.height) - MARGIN - h;
        // the last is a row up, for a narrow screen where the whole bottom row covers someone
        spots = [{ left: centreX, top: low }, { left: rightX, top: low }, { left: MARGIN, top: low },
            { left: centreX, top: low - 2 * h }];
    }
    const taken = [player, ...hostiles, buttons].filter(Boolean);
    const clamp = (v, max) => Math.max(0, Math.min(v, Math.max(0, max)));
    let best = null;
    for (const spot of spots) {
        const left = clamp(spot.left, viewport.width - w);
        const top = clamp(spot.top, viewport.height - h);
        const box = { left, top, right: left + w, bottom: top + h };
        const cost = taken.reduce((sum, r) => sum + overlapArea(box, r), 0);
        if (!best || cost < best.cost) best = { left, top, cost };
        if (cost === 0) break;
    }
    return { left: best.left, top: best.top };
}

function shownRect(el) {
    if (!el) return null;
    const cs = window.getComputedStyle?.(el);
    if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) return null;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 ? r : null;
}

/** Screen boxes of the player and the hostiles that are up, from the camera's view. */
function fighterBoxes() {
    const none = { player: null, hostiles: [] };
    try {
        const canvas = window.game?.canvas;
        const view = window.player?.scene?.cameras?.main?.worldView;
        if (!canvas || !view?.width || !view?.height) return none;
        const c = canvas.getBoundingClientRect();
        const kx = c.width / view.width, ky = c.height / view.height;
        const boxOf = (sprite) => {
            if (!sprite?.getBounds || sprite.visible === false) return null;
            const b = sprite.getBounds();
            const side = b.width * 0.2; // the frame's sides are empty
            return {
                left: c.left + (b.x + side - view.x) * kx, right: c.left + (b.x + b.width - side - view.x) * kx,
                top: c.top + (b.y - view.y) * ky, bottom: c.top + (b.y + b.height - view.y) * ky
            };
        };
        const hs = window.npcHostileSystem;
        const hostiles = Object.values(window.rooms || {})
            .flatMap((room) => room.npcSprites || [])
            .filter((s) => hs?.isNPCHostile?.(s.npcId) === true && hs.isNPCKO?.(s.npcId) !== true)
            .map(boxOf).filter(Boolean);
        return { player: boxOf(window.player), hostiles };
    } catch (e) {
        return none; // the hint still shows, placed by the buttons alone
    }
}

let current = null;
let timer = null;

function remove() {
    if (timer) clearTimeout(timer);
    current?.remove();
    current = null;
    timer = null;
}

/** The player has punched: the hint has nothing left to teach, so it goes and is not raised again. */
export function notePlayerPunched() {
    window.playerHasPunched = true;
    remove();
}

/** Show the hint for `ms` milliseconds, replacing one already up. */
export function showCombatHint(text, ms = 3500) {
    remove();
    const el = document.createElement('div');
    el.id = 'combat-hint';
    el.setAttribute('role', 'status');
    el.textContent = text;
    document.body.appendChild(el);
    current = el;
    timer = setTimeout(remove, ms);

    const zoom = parseFloat(window.getComputedStyle?.(el)?.zoom) || 1;
    const size = el.getBoundingClientRect();
    const pos = placeCombatHint({
        viewport: { width: window.innerWidth, height: window.innerHeight },
        buttons: shownRect(document.getElementById('combat-buttons')),
        itemBar: shownRect(document.getElementById('inventory-container')),
        size: { width: size.width, height: size.height },
        zoom,
        ...fighterBoxes()
    });
    // left/top are multiplied by the element's zoom
    el.style.left = `${Math.round(pos.left / zoom)}px`;
    el.style.top = `${Math.round(pos.top / zoom)}px`;
}

if (typeof window !== 'undefined') {
    window.showCombatHint = showCombatHint;
    window.notePlayerPunched = notePlayerPunched;
}
