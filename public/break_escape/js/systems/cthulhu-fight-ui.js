/**
 * The Cthulhu fight's page parts (systems/cthulhu-fight.js uses them): the Full ahead button, the call-out line, the
 * tap-to-skip layer over the rise, hiding Block and Punch (ui/hud.js reads window.__combatButtonsHiddenBy), and the
 * view measures the controller needs (the view height and the HUD strip, in game px; whether a rect is on screen).
 *
 * Words: the call-out text and both button labels come from the scenario's cthulhuFight block, never from here.
 * Pixel-art UI: 2px borders, pixel fonts, no radius. The button sits where Punch does (hud.css
 * #combat-buttons: the same offsets and zoom), and is never under 72 px on screen.
 */
import { glimpseVisibleBand, glimpseOnScreen } from './glimpse.js';
import { COMPACT_MAX_HEIGHT } from '../ui/hud-lanes.js';

/**
 * A short PAGE (a phone held sideways), by the window in CSS px: the tray, the bar, Full ahead and the call-out lay
 * out by this. Not the game height: a large window draws a scaled canvas with a short game view (2560x1440 is 480).
 * How he is framed in the picture stays on the game height (cthulhu-scenery.js isShortView).
 */
export const SHORT_PAGE_QUERY = `(orientation: landscape) and (max-height: ${COMPACT_MAX_HEIGHT}px)`;
/** The top row of the HUD (and the phone button): the call-out at the top goes below whichever would cover it. */
const TOP_ROW = ['.objectives-panel:not(.objectives-sheet)', '#toggle-buttons-container', '#hud-menu-button', '#hud-torch-button',
    '#music-widget-btn-anchor', '#scenario-timer-display', '#doom-bar:not(.doom-bar--rail)', '.phone-access-button'];
/** CSS px between the top row and the call-out. */
export const CALLOUT_GAP_PX = 4;

const STYLE_ID = 'cthulhu-fight-style';
const CSS = `
#cthulhu-full-ahead { --fa-size: max(80px, calc(72px / var(--hud-zoom, 1))); position: fixed; right: 24px;
  bottom: calc(116px + var(--tray-scrollbar, 0px)); width: var(--fa-size); height: var(--fa-size); z-index: 1100;
  box-sizing: border-box; border: var(--ui-square-px, 8px) solid #e8e0c8; border-radius: 0; color: #fff4dc;
  border-image: var(--ui-square-image, none) var(--ui-square-slice, 4) / var(--ui-square-px, 8px) stretch;
  background: #8c1220; background-clip: padding-box; box-shadow: inset 0 0 0 2px #e0483c; image-rendering: pixelated;
  font-family: 'Press Start 2P', monospace; font-size: 10px; line-height: 14px; padding: 0; text-align: center; text-shadow: 2px 2px 0 #2a0408;
  touch-action: manipulation; user-select: none; -webkit-user-select: none; cursor: pointer; zoom: var(--hud-zoom, 1); }
@media (min-width: 900px), ${SHORT_PAGE_QUERY} {
  #cthulhu-full-ahead { bottom: max(0px, calc((var(--combat-strip-height, 108px) - var(--fa-size)) / 2 + 8px)); }
}
[data-ui-theme] #cthulhu-full-ahead { --combat-strip-height: calc(108px + var(--tray-scrollbar, 0px)); }
#cthulhu-full-ahead:active:not([disabled]) { background-color: #d02a28; box-shadow: inset 0 0 0 4px #ffd27a; }
#cthulhu-full-ahead[disabled] { background-color: #251d2f; color: #a4b39c; box-shadow: none; text-shadow: none; filter: grayscale(1); cursor: default; }
#cthulhu-callout { position: fixed; left: 50%; transform: translateX(-50%); top: 8px; z-index: 1100; max-width: min(80vw, 560px);
  box-sizing: border-box; border: 2px solid #e8e0c8; border-radius: 0; background: rgba(10, 14, 16, 0.88); color: #f4ecd8;
  font-family: 'VT323', monospace; font-size: 22px; line-height: 24px; padding: 4px 10px; pointer-events: none; }
body.has-doom-top #cthulhu-callout { top: calc(var(--doom-top-clear, 46px) + 4px); }
#cthulhu-callout .speaker { color: #e8c86a; margin-right: 8px; }
#cthulhu-rise-skip { position: fixed; inset: 0; z-index: 1150; background: transparent; }
/* Short pages (a phone held sideways), fight and ending on: the item tray moves out of the player's column. The
   portrait group grows (min-width measured in JS) so the slots start right of the player, and the strip ends short of
   Full ahead; a wider tray scrolls as it always does. inventory.js reads the group's width, so the pinned Notepad and
   the row band follow. No shade across the middle: the player walks there. */
body.cthulhu-tray-aside #inventory-container { right: calc(32px + max(80px, calc(72px / var(--hud-zoom, 1)))) !important;
  background: none !important; }
body.cthulhu-tray-aside #inventory-container > #player-hud-buttons { min-width: var(--cthulhu-tray-group, auto); flex-shrink: 0; }
/* A full tray gives the group a solid backing (ui-themes.css, [data-ui-theme] ... .tray-overflows); widened, that panel
   would hide the player and a slam, so it goes (slots under the group are hidden by tray-under-hud anyway). The group's
   empty part lets taps through to the deck: only its buttons take them, and the slot-row band behind it (a full tray's
   band spans the whole visible width) is cut back to start at the group's right edge. */
body.cthulhu-tray-aside #inventory-container.tray-overflows > #player-hud-buttons { background: none !important; }
body.cthulhu-tray-aside #inventory-container > #player-hud-buttons { pointer-events: none; }
body.cthulhu-tray-aside #inventory-container > #player-hud-buttons .hud-button,
body.cthulhu-tray-aside #inventory-container > #player-hud-buttons::before { pointer-events: auto; }
body.cthulhu-tray-aside #inventory-container.tray-overflows::before { clip-path: inset(0 0 0 var(--cthulhu-tray-group, 0px)); }
/* The ending: the bottom HUD and its buttons fade out (the player can neither act nor be hurt) and come back with the
   calm view. Faded, nothing in them takes a tap. */
body.cthulhu-hud-faded #inventory-container, body.cthulhu-hud-faded #health-ui-container, body.cthulhu-hud-faded #bag-toast,
body.cthulhu-hud-faded #inventory-gutter { opacity: 0 !important; transition: opacity 600ms ease; }
body.cthulhu-hud-faded #inventory-container, body.cthulhu-hud-faded #inventory-container *, body.cthulhu-hud-faded #health-ui-container,
body.cthulhu-hud-faded #health-ui-container *, body.cthulhu-hud-faded #bag-toast, body.cthulhu-hud-faded #inventory-gutter { pointer-events: none !important; }
body.cthulhu-hud-fadein #inventory-container, body.cthulhu-hud-fadein #health-ui-container, body.cthulhu-hud-fadein #bag-toast,
body.cthulhu-hud-fadein #inventory-gutter { transition: opacity 600ms ease; }
/* The lost ram: the objectives bar fades out with the bottom HUD (its row is over his face on a phone held sideways)
   and comes back the same way. Faded, it takes no tap. */
body.cthulhu-objectives-faded .objectives-panel:not(.objectives-sheet) { opacity: 0 !important; transition: opacity 600ms ease; }
body.cthulhu-objectives-faded .objectives-panel:not(.objectives-sheet), body.cthulhu-objectives-faded .objectives-panel:not(.objectives-sheet) * { pointer-events: none !important; }
body.cthulhu-objectives-fadein .objectives-panel:not(.objectives-sheet) { transition: opacity 600ms ease; }
/* Wide views: the strip ends short of the combat buttons (hud.css), which the fight hides; the filler carries the
   strip's own background on to the right edge, under Full ahead, taking no taps, and fades with the HUD. */
#cthulhu-strip-fill { position: fixed; right: 0; z-index: 999; pointer-events: none; }
body.cthulhu-hud-faded #cthulhu-strip-fill { opacity: 0 !important; transition: opacity 600ms ease; }
body.cthulhu-hud-fadein #cthulhu-strip-fill { transition: opacity 600ms ease; }
@media (prefers-reduced-motion: reduce) {
  body.cthulhu-hud-faded #cthulhu-strip-fill, body.cthulhu-hud-fadein #cthulhu-strip-fill { transition: none; }
  body.cthulhu-objectives-faded .objectives-panel:not(.objectives-sheet), body.cthulhu-objectives-fadein .objectives-panel:not(.objectives-sheet) { transition: none; }
  body.cthulhu-hud-faded #inventory-container, body.cthulhu-hud-faded #health-ui-container, body.cthulhu-hud-faded #bag-toast,
  body.cthulhu-hud-faded #inventory-gutter, body.cthulhu-hud-fadein #inventory-container, body.cthulhu-hud-fadein #health-ui-container,
  body.cthulhu-hud-fadein #bag-toast, body.cthulhu-hud-fadein #inventory-gutter { transition: none; }
}
`;

export const TRAY_CLASS = 'cthulhu-tray-aside';
/** Game px right of the view's centre where the item slots may start on a short view (clear of the player at the wheel). */
export const TRAY_CLEAR_PX = 64;
/** How often (ms of the fight clock) the tray checks whether its measure is stale while aside. */
export const TRAY_RECHECK_MS = 500;
export const HUD_FADED_CLASS = 'cthulhu-hud-faded';
export const HUD_FADEIN_CLASS = 'cthulhu-hud-fadein';
/** The lost ram only: the objectives bar fades with the bottom HUD (the same switch, the same timing). */
export const OBJECTIVES_FADED_CLASS = 'cthulhu-objectives-faded';
export const OBJECTIVES_FADEIN_CLASS = 'cthulhu-objectives-fadein';
/** How long the fade-in class stays after the ending (the 600 ms transition and a little). */
export const HUD_FADEIN_MS = 700;

/**
 * scene: the game scene (its camera and canvas give the view's size); view: () => the fight view. Both optional: without
 * them the tray never moves and the call-out stays at the top.
 */
export function createFightUi({ onFullAhead, onSkip, doc = (typeof document !== 'undefined' ? document : null), calloutMs = 2800, now = () => 0, scene = null, view = null } = {}) {
    let button = null, callout = null, skip = null, calloutUntil = 0, lastBtn = '';
    let trayOn = false, trayKey = '', trayCheckedAt = 0, calloutAside = false, hudFaded = false, objFaded = false, fadeInTimer = null;

    const ensureStyle = () => {
        if (!doc || doc.getElementById(STYLE_ID)) return;
        const s = doc.createElement('style');
        s.id = STYLE_ID;
        s.textContent = CSS;
        doc.head.appendChild(s);
    };

    const showButton = ({ enabled, label }) => {
        if (!doc) return;
        ensureStyle();
        if (!button) {
            button = doc.createElement('button');
            button.id = 'cthulhu-full-ahead';
            button.type = 'button';
            // pointerdown, so a held thumb and a quick tap both count once; stop it reaching the canvas (no walk)
            button.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (!button.disabled) onFullAhead?.(); });
            // a click with detail 0 is Enter or Space on the focused button (no pointerdown came first)
            button.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); if (e.detail === 0 && !button.disabled) onFullAhead?.(); });
            doc.body.appendChild(button);
        }
        const key = `${enabled}|${label}`;
        if (key !== lastBtn) {
            lastBtn = key;
            button.textContent = label;
            button.disabled = !enabled;
            button.setAttribute('aria-disabled', String(!enabled));
        }
        button.style.display = '';
    };

    const hideButton = () => { if (button && button.style.display !== 'none') button.style.display = 'none'; };

    const showCallout = ({ speaker, text }) => {
        if (!doc) return;
        ensureStyle();
        if (!callout) {
            callout = doc.createElement('div');
            callout.id = 'cthulhu-callout';
            callout.setAttribute('role', 'status');
            callout.setAttribute('aria-live', 'polite');
            doc.body.appendChild(callout);
        }
        callout.textContent = '';
        if (speaker) { const s = doc.createElement('span'); s.className = 'speaker'; s.textContent = speaker; callout.appendChild(s); }
        callout.appendChild(doc.createTextNode(text));
        callout.style.display = '';
        calloutUntil = now() + calloutMs;   // fight time, so a line stays up while a menu covers it
        placeCallout();
    };

    /**
     * Short pages: the call-out goes in the column right of the player (from the view's centre + TRAY_CLEAR_PX game px
     * to 8 px from the right edge), just under the waterline and above the bottom HUD (or the screen's bottom while the
     * HUD is faded). Nothing of him is below the waterline, so it never covers his eyes at any height, nor the player
     * or the wheel. Taller pages: at the top, below the HUD's top row where that would cover it.
     */
    const placeCallout = () => {
        if (!callout || callout.style.display === 'none') return;
        const box = short() ? canvasBox() : null;
        let line = null;
        try { line = box ? view?.()?.screenLine?.() : null; } catch (e) { /* none */ }
        if (!box || !Number.isFinite(line)) {
            if (calloutAside) { calloutAside = false; for (const k of ['left', 'top', 'transform', 'maxWidth']) callout.style[k] = ''; }
            clearTopRow();
            return;
        }
        const win = doc.defaultView;
        const left = Math.round(box.r.left + box.r.width / 2 + TRAY_CLEAR_PX * box.s);
        const right = Math.round(Math.min(win?.innerWidth || box.r.right, box.r.right) - 8);
        let hudTop = NaN;
        if (!hudFaded) { try { const r = doc.getElementById('inventory-container')?.getBoundingClientRect(); if (r?.height > 0) hudTop = r.top; } catch (e) { /* none */ } }
        const bottom = (Number.isFinite(hudTop) ? hudTop : Math.min(win?.innerHeight || box.r.bottom, box.r.bottom)) - 8;
        calloutAside = true;
        callout.style.transform = 'none';
        callout.style.left = `${left}px`;
        callout.style.maxWidth = `${Math.max(0, right - left)}px`;
        const want = Math.round(box.r.top + line * box.s + 8);
        const h = callout.getBoundingClientRect?.().height || 0;
        callout.style.top = `${Math.max(Math.round(box.r.top + 8), Math.min(want, Math.round(bottom - h)))}px`;
    };

    /** Moves the call-out at the top down, clear of the top row's elements as they are on the page now. */
    const clearTopRow = () => {
        callout.style.top = '';   // the stylesheet's place first
        const win = doc.defaultView;
        const own = win && callout.getBoundingClientRect?.();
        if (!(own?.height > 0)) return;
        const row = [];
        for (const sel of TOP_ROW) {
            const el = doc.querySelector(sel);
            const r = el?.getBoundingClientRect();
            if (!r || !(r.width > 0 && r.height > 0) || r.top > win.innerHeight / 2) continue;
            const cs = win.getComputedStyle(el);
            if (cs.display === 'none' || cs.visibility === 'hidden') continue;
            if (r.left < own.right && r.right > own.left) row.push(r);
        }
        let top = own.top;
        for (;;) {   // each pass moves it further down, so it ends
            const hit = row.filter(r => r.top < top + own.height && r.bottom > top);
            if (!hit.length) break;
            top = Math.max(...hit.map(r => r.bottom)) + CALLOUT_GAP_PX;
        }
        if (top > own.top) callout.style.top = `${Math.ceil(top)}px`;
    };

    const hideCallout = () => {
        if (callout && callout.style.display !== 'none') callout.style.display = 'none';
        calloutUntil = 0;
    };

    const tick = () => {
        if (callout && now() >= calloutUntil) callout.style.display = 'none';
        placeCallout();   // the camera eases, so the waterline moves
    };

    const riseOverlay = (on) => {
        if (!doc) return;
        if (on && !skip) {
            ensureStyle();
            skip = doc.createElement('div');
            skip.id = 'cthulhu-rise-skip';
            skip.setAttribute('data-blocks-ring', '');
            skip.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); onSkip?.(); });
            doc.body.appendChild(skip);
        } else if (!on && skip) { skip.remove(); skip = null; }
    };

    const hideCombatButtons = (on) => {
        if (typeof window === 'undefined') return;
        window.__combatButtonsHiddenBy = on ? 'cthulhu-fight' : null;
    };

    /** The view height and the HUD strip over the canvas, both in game px. */
    const viewMetrics = (scene) => {
        const cam = scene?.cameras?.main;
        const wv = cam?.worldView;
        const viewH = wv?.height || cam?.height || 390;
        let hudPx = 80;
        try {
            const canvas = scene.game.canvas.getBoundingClientRect();
            const hud = doc?.getElementById('inventory-container')?.getBoundingClientRect();
            if (canvas.height > 0 && hud && hud.height > 0) hudPx = Math.max(0, (canvas.bottom - hud.top) * (viewH / canvas.height));
        } catch (e) { /* the 80 px strip */ }
        return { viewH, hudPx };
    };

    /** A short page: the tray and the call-out make room for him (SHORT_PAGE_QUERY). */
    const short = () => {
        const win = doc?.defaultView;
        if (!scene || !win) return false;
        try { if (win.matchMedia) return !!win.matchMedia(SHORT_PAGE_QUERY).matches; } catch (e) { /* by size */ }
        return win.innerHeight <= COMPACT_MAX_HEIGHT && win.innerWidth > win.innerHeight;
    };
    /** The canvas on screen and CSS px per game px, or null. */
    const canvasBox = () => {
        try {
            const r = scene.game.canvas.getBoundingClientRect();
            const wv = scene.cameras.main.worldView;
            const gw = wv?.width || scene.cameras.main.width;
            if (r.width > 0 && gw > 0) return { r, s: r.width / gw };
        } catch (e) { /* none */ }
        return null;
    };
    /** The portrait group's min-width that puts its right edge TRAY_CLEAR_PX game px right of the view's centre. */
    const measureTray = () => {
        const c = doc.getElementById('inventory-container');
        const g = c?.querySelector(':scope > #player-hud-buttons');
        const box = canvasBox();
        if (!g || !box) { doc.body.style.removeProperty('--cthulhu-tray-group'); return; }
        doc.body.style.removeProperty('--cthulhu-tray-group');   // its own width first
        const gr = g.getBoundingClientRect();
        const z = c.offsetWidth ? c.getBoundingClientRect().width / c.offsetWidth : 1;
        const want = box.r.left + box.r.width / 2 + TRAY_CLEAR_PX * box.s;
        const own = parseFloat(getComputedStyle(g).width) || g.offsetWidth || 0;
        const extra = (want - gr.right) / (z || 1);
        if (extra > 0) doc.body.style.setProperty('--cthulhu-tray-group', `${Math.ceil(own + extra)}px`);
    };
    /**
     * What the tray's measure depends on: the canvas on screen, game px across, --hud-zoom, and the portrait group's
     * own width (its children's extent, which the added min-width does not change). A change means measure again.
     */
    const trayMeasureKey = () => {
        const box = canvasBox();
        const r = (v) => Math.round((v || 0) * 2) / 2;
        let own = '';
        try {
            const g = doc.getElementById('inventory-container')?.querySelector(':scope > #player-hud-buttons');
            const kids = g ? [...g.children].map(k => k.getBoundingClientRect()).filter(k => k.width > 0 || k.height > 0) : [];
            if (kids.length) own = r(Math.max(...kids.map(k => k.right)) - Math.min(...kids.map(k => k.left)));
        } catch (e) { /* no group */ }
        const zoom = doc.documentElement?.style?.getPropertyValue('--hud-zoom') || '';
        return box ? `${r(box.r.left)},${r(box.r.width)},${r(box.s * 1000)}|${zoom}|${own}` : `none|${zoom}|${own}`;
    };
    /** Moves the item tray out of the player's column while on (short pages only); off puts it back. */
    const trayAside = (want) => {
        if (!doc?.body) return;
        const on = !!want && short();
        if (on) {
            ensureStyle();
            // what measureTray really reads: checked on turning on, then at most every TRAY_RECHECK_MS (the canvas
            // settles about 50 ms after a resize; --hud-zoom and the health style change the group's own width)
            const t = now();
            const due = !trayOn || !(t >= trayCheckedAt) || t - trayCheckedAt >= TRAY_RECHECK_MS;
            const key = due ? trayMeasureKey() : trayKey;
            if (due) trayCheckedAt = t;
            if (!trayOn || key !== trayKey) {
                trayKey = key;
                doc.body.classList.add(TRAY_CLASS);
                measureTray();
                // a class on the strip itself: inventory.js's observer lays the overflow cue and row band out again
                doc.getElementById('inventory-container')?.classList.add(TRAY_CLASS);
            }
        } else if (trayOn) {
            doc.body.classList.remove(TRAY_CLASS);
            doc.body.style.removeProperty('--cthulhu-tray-group');
            doc.getElementById('inventory-container')?.classList.remove(TRAY_CLASS);
            trayKey = '';
        }
        trayOn = on;
    };

    /**
     * Fades the bottom HUD out (on) for the ending, and back in (off); now puts it back at once (destroy). objectives
     * (the lost ram, only with on): the objectives bar goes out with it, and comes back with it.
     */
    const fadeHud = (on, { now: atOnce = false, objectives = false } = {}) => {
        const b = doc?.body;
        const obj = on && objectives;
        if (!b || (on === hudFaded && obj === objFaded)) return;
        const objBack = objFaded && !obj;
        hudFaded = on; objFaded = obj;
        const win = doc.defaultView;
        if (fadeInTimer !== null) { win?.clearTimeout?.(fadeInTimer); fadeInTimer = null; }
        const fadeIn = [HUD_FADEIN_CLASS, OBJECTIVES_FADEIN_CLASS];
        if (on) {
            ensureStyle();
            b.classList.remove(...fadeIn);
            b.classList.add(HUD_FADED_CLASS);
            b.classList.toggle(OBJECTIVES_FADED_CLASS, obj);
        } else {
            b.classList.remove(HUD_FADED_CLASS, OBJECTIVES_FADED_CLASS);
            if (atOnce || !win?.setTimeout) { b.classList.remove(...fadeIn); return; }
            b.classList.add(HUD_FADEIN_CLASS);
            if (objBack) b.classList.add(OBJECTIVES_FADEIN_CLASS);
            fadeInTimer = win.setTimeout(() => { fadeInTimer = null; b.classList.remove(...fadeIn); }, HUD_FADEIN_MS);
        }
        placeCallout();
    };

    /**
     * Called after every fight tick: fight = the fight or its ending is on in the room, the player not knocked out;
     * ending = the ending's beats are playing in the room.
     */
    const sync = ({ fight = false, ending = false, lost = false } = {}) => { trayAside(fight); stripFill(fight); fadeHud(!!ending, { objectives: !!lost }); };

    /**
     * While on and the tray is not aside: a filler from the strip's right edge to the window's, the strip's top and
     * height and its computed background (the theme's), so the bottom strip runs to the edge. Moved only when the
     * strip or the window changes; hidden when the strip is (height 0) or reaches the edge.
     */
    let fill = null, fillKey = '';
    const stripFill = (on) => {
        if (!doc?.body) return;
        const c = on && !trayOn ? doc.getElementById('inventory-container') : null;
        let r = null;
        try { r = c?.getBoundingClientRect(); } catch (e) { /* none */ }
        const vw = doc.defaultView?.innerWidth || doc.documentElement?.clientWidth || 0;
        if (!(r && r.height > 0 && vw - r.right >= 1)) {
            if (fill && fill.style.display !== 'none') fill.style.display = 'none';
            fillKey = '';
            return;
        }
        const key = `${r.right}|${r.top}|${r.height}|${vw}`;
        if (key === fillKey) return;
        fillKey = key;
        ensureStyle();
        if (!fill) {
            fill = doc.createElement('div');
            fill.id = 'cthulhu-strip-fill';
            fill.setAttribute('aria-hidden', 'true');
            doc.body.appendChild(fill);
        }
        let cs = null;
        try { cs = doc.defaultView?.getComputedStyle?.(c); } catch (e) { /* none */ }
        Object.assign(fill.style, { display: '', left: `${r.right}px`, top: `${r.top}px`, height: `${r.height}px`,
            backgroundImage: cs?.backgroundImage || '', backgroundColor: cs?.backgroundColor || '' });
    };

    const onScreen = (scene, rect) => {
        const cam = scene?.cameras?.main;
        if (!cam?.worldView) return true;
        let canvasRect = null, hudTop = NaN;
        try {
            canvasRect = scene.game.canvas.getBoundingClientRect();
            const r = doc?.getElementById('inventory-container')?.getBoundingClientRect();
            if (r && r.height > 0) hudTop = r.top;
        } catch (e) { /* the camera's view alone */ }
        return glimpseOnScreen(rect, glimpseVisibleBand(cam.worldView, canvasRect, hudTop), 0, 0);
    };

    const destroy = () => {
        button?.remove(); callout?.remove(); skip?.remove(); fill?.remove();
        button = callout = skip = fill = null; fillKey = '';
        trayAside(false);
        fadeHud(false, { now: true });
        hideCombatButtons(false);
    };

    return { showButton, hideButton, callout: showCallout, hideCallout, tick, riseOverlay, hideCombatButtons, viewMetrics, onScreen, sync, trayAside, fadeHud, destroy };
}
