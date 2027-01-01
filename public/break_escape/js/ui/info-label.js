/**
 * HUD Info Label
 * Shows the door_sign, item observations, or NPC name/observation for the
 * interactable E would act on (interaction-reach.js pickInteractable, the same pick
 * tryInteractWithNearest makes).
 */

import { INTERACTION_RANGE, INTERACTION_RANGE_SQ } from '../utils/constants.js';
import { resolveObjectField } from '../utils/conditional-text.js';
import { worldObservations } from '../utils/pc-observations.js';
import { displayDashes } from '../utils/display-dashes.js';
import { interactionLineClear } from '../systems/interaction-walls.js';
import { pickInteractable } from '../systems/interaction-reach.js';
import { npcReachDistSq } from '../systems/npc-reach.js';

let labelEl       = null;
let lastUpdate    = 0;
let displayedText = null; // what is currently shown — avoids redundant DOM writes
let proximityText = null; // text from nearest world object (updated on interval)
let proximityName = null; // that object's display name, shown ahead of the text (infoLineParts)
let hover         = null; // { text, target, at, touch }: a HUD element's hover caption; target is the item img it names, if any
let worldAt       = 0;    // performance.now() of the last world input (canvas press, key, new pending walk)
let lastPointerType = 'mouse'; // the last pointerType seen; a desktop's first hover is actionable before any move
const seenPending = {};   // hook name -> the `at` last stamped from it
const UPDATE_INTERVAL = 100; // ms

// A caption's click acts on its item, so the pointer has to be able to get from the slot to the
// caption (about 40px of floor between them). The hover caption lingers this long after the
// slot's mouseleave; a pointer that heads away from it ends the grace at once.
export const HOVER_GRACE_MS = 500;
let graceTimer = null;
let graceClosest = Infinity;
const GRACE_AWAY_PX = 8;

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

// Touch and pen show a caption that a tap ends (no hover to leave); a hybrid laptop reports
// hover: hover, so the last pointer type decides as well.
function touchMode() {
    return cannotHover() || lastPointerType !== 'mouse';
}

// The most recent input wins: a hover (a question) shows only when it is newer than the last
// world input (a command). On a tie (a key or canvas press and a mouseenter in the same
// millisecond, rare and harmless) the hover wins, hence >=. A tray tap never stamps the world.
function hoverShown() {
    return !!(hover && hover.at >= worldAt);
}

// A screen that can't hover (a phone, a tablet) fires mouseenter on a tap and never the
// mouseleave, so a hover label would stick under the HUD buttons (UX slice 16 R1 m13).
function cannotHover() {
    try {
        return typeof window !== 'undefined' && typeof window.matchMedia === 'function' &&
            window.matchMedia('(hover: none)').matches;
    } catch (e) {
        return false;
    }
}

// On a screen that can't hover, a tap still shows the label (the only name an icon-only
// button or a one-action tray item has), but only briefly: it clears after TOUCH_LABEL_MS
// or on the next tap anywhere (UX slice 16 R2 m1). The tap's own mouseenter comes after
// its pointerdown, so the listener added here waits for the next tap.
export const TOUCH_LABEL_MS = 1500;
let touchTimer = null;
let touchTapOff = null;

function stopTouchLabel() {
    if (labelEl) labelEl.classList.remove('hud-info-touch');
    if (touchTimer) { clearTimeout(touchTimer); touchTimer = null; }
    if (touchTapOff) {
        try { document.removeEventListener('pointerdown', touchTapOff, true); } catch (e) { /* no document */ }
        touchTapOff = null;
    }
}

function showTouchLabel(text, target, passThrough = false) {
    stopTouchLabel();
    cancelGrace();
    const mine = { text, target: target || null, at: now(), touch: true };
    hover = mine;
    // hud-info-touch is what gives the caption pointer events; a pass-through one goes without
    if (labelEl && !passThrough) labelEl.classList.add('hud-info-touch');
    _applyCurrent();
    const end = (e) => {
        // a tap that lands on the visible caption ends it, and its compat mouse events must not
        // reach the canvas once the caption is hidden (they would walk the player)
        if (!passThrough && e && labelEl && e.target === labelEl && typeof e.preventDefault === 'function') e.preventDefault();
        stopTouchLabel();
        if (hover === mine) hover = null;
        _applyCurrent();
    };
    touchTimer = setTimeout(end, TOUCH_LABEL_MS);
    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
        touchTapOff = end;
        document.addEventListener('pointerdown', touchTapOff, true);
    }
}

/**
 * Called by HUD elements on mouseenter to show a caption for what the pointer is on.
 * opts.target: the tray item img the caption names; on mouse, a click on the caption acts on it.
 * opts.refresh: the tray re-set the text of the hovered slot; it keeps the old stamp, so it
 * is not a new hover, and does nothing on touch.
 * opts.passThrough: on touch, the caption never catches a press; the press clears it and reaches
 * what is under it.
 */
export function setHudLabel(text, opts = {}) {
    if (!text) {
        stopTouchLabel();
        cancelGrace();
        hover = null;
        _applyCurrent();
        return;
    }
    if (opts.refresh) {
        if (touchMode()) return;
        hover = { text, target: opts.target || null, at: hover ? hover.at : now(), touch: false };
        _applyCurrent();
        return;
    }
    if (touchMode()) { showTouchLabel(text, opts.target, !!opts.passThrough); return; }
    stopTouchLabel();
    cancelGrace();
    hover = { text, target: opts.target || null, at: now(), touch: false };
    _applyCurrent();
}

/**
 * Called by HUD elements on mouseleave. A mouse hover caption that names an item stays for
 * HOVER_GRACE_MS so the pointer can reach it; anything else clears at once.
 */
export function clearHudLabel() {
    if (!touchMode() && hover && hover.target && hoverShown()) {
        if (!graceTimer) {
            graceClosest = Infinity;
            graceTimer = setTimeout(endGrace, HOVER_GRACE_MS);
        }
        _applyCurrent();
        return;
    }
    stopTouchLabel();
    cancelGrace();
    hover = null;
    _applyCurrent();
}

function cancelGrace() {
    if (graceTimer) { clearTimeout(graceTimer); graceTimer = null; }
    graceClosest = Infinity;
}

function endGrace() {
    graceTimer = null;
    graceClosest = Infinity;
    hover = null;
    _applyCurrent();
}

/**
 * True while something the player must answer covers the world: a confirm dialog, the
 * object or tray action menu, or a minigame. The world caption then says nothing, so it
 * cannot describe the jacket on the floor under a dialog about the vest (UX devices R1).
 */
export function worldCaptionCovered(w = typeof window !== 'undefined' ? window : {}, doc = typeof document !== 'undefined' ? document : null) {
    if (w.MinigameFramework && w.MinigameFramework.currentMinigame) return true;
    if (typeof w.isInteractionMenuOpen === 'function' && w.isInteractionMenuOpen()) return true;
    return !!(doc && typeof doc.querySelector === 'function' && doc.querySelector('.game-confirm-overlay'));
}

// After a minigame closes the player still stands beside the object that opened it, so the
// caption would come straight back ("kiosk toast stays pinned"). The caption stays off for
// that object until the player moves about a tile away, nothing is in reach, or the object's
// own text changes. Only the object the minigame was opened from latches: E reports it through
// noteInteractionSource, so a call, a bark phone, a timed conversation or the Notes tray item
// (no world target) latch nothing. NPC speech bubbles need no hide here: npc-world-bubbles.js
// already keeps them off #hud-info-label.
export const SOURCE_MAX_AGE = 10000; // ms between E and the first look at its minigame (a slow server round trip, a screen that loads first)
export const LATCH_MOVE_SQ = 32 * 32; // about a tile
let minigameWasOpen = false;
let minigameSource = null;      // the sprite this open minigame was started from, if any
let interactionSource = null;   // { sprite, at }: the last thing E (or a click) acted on
let minigameText = null;        // that sprite's caption text just before the minigame opened
let lastSeen = null;            // { target, text }: the pick and its text on the last uncovered tick
let latch = null;               // { target, text, x, y }

// The same world object: the sprite itself, or a copy that shares its scenarioData (unlock-system spreads the
// sprite into the lockable it hands the contents window)
function sameObject(a, b) {
    if (!a || !b) return false;
    if (a === b) return true;
    const sa = a.scenarioData, sb = b.scenarioData;
    if (!sa || !sb) return false;
    return sa === sb || (sa.id !== undefined && sa.id !== null && sa.id === sb.id);
}

/** Called where an interaction starts (handleObjectInteraction, handleDoorInteraction). */
export function noteInteractionSource(sprite) {
    interactionSource = sprite ? { sprite, at: typeof performance !== 'undefined' ? performance.now() : 0 } : null;
}
if (typeof window !== 'undefined') window.noteInteractionSource = noteInteractionSource;

/** Test helper: forget the latch and the minigame bookkeeping. */
export function _resetForTests() {
    minigameWasOpen = false;
    minigameSource = null;
    minigameText = null;
    lastSeen = null;
    interactionSource = null;
    latch = null;
    hushed = null;
    stopTouchLabel();
    cancelGrace();
    hover = null;
    openings = [];
    worldAt = 0;
    pressedCaption = false;
    lastPointerType = 'mouse';
    for (const k of Object.keys(seenPending)) delete seenPending[k];
}

function stampWorld(at = now()) {
    worldAt = Math.max(worldAt, at);
    if (graceTimer) { cancelGrace(); hover = null; }
    // a touch caption the world input has hidden must not keep hud-info-touch (pointer-events
    // auto), or it would swallow the next tap on the world line's box
    if (hover && hover.touch && hover.at < worldAt) { stopTouchLabel(); hover = null; }
    _applyCurrent();
}

function gameCanvas() {
    // after the scene's create, window.game is the scene, which has no canvas of its own
    const g = typeof window !== 'undefined' ? window.game : null;
    return g?.sys?.game?.canvas ?? g?.canvas ?? null;
}

function distToLabel(x, y) {
    const r = labelEl.getBoundingClientRect();
    const dx = Math.max(r.left - x, 0, x - r.right);
    const dy = Math.max(r.top - y, 0, y - r.bottom);
    return Math.hypot(dx, dy);
}

// The pointer type changed (a hybrid laptop): redo the caption on screen for the new mode.
function onPointerTypeFlip() {
    if (lastPointerType !== 'mouse') {
        // a leftover mouse hover caption cannot be reached by a finger: drop it
        if (hover && !hover.touch) { cancelGrace(); hover = null; }
        _applyCurrent();
        return;
    }
    if (touchTimer || touchTapOff) {
        stopTouchLabel();
        if (hover) hover.touch = false;
        clearHudLabel();
        return;
    }
    _applyCurrent();
}

const MODIFIER_KEYS = ['Shift', 'Control', 'Alt', 'Meta', 'AltGraph', 'CapsLock', 'NumLock', 'ScrollLock', 'OS', 'Fn'];
function isTextField(t) {
    if (!t) return false;
    const tag = typeof t.tagName === 'string' ? t.tagName.toUpperCase() : '';
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t.isContentEditable === true;
}

function onLabelClick(e) {
    e.preventDefault();
    e.stopPropagation();
    if (pressedCaption) { pressedCaption = false; dismissCaption(); return; }
    if (openingShown) return; // the line on screen is "Opening...", not the hovered item's
    const h = hover;
    if (!(h && h.target && hoverShown() && !h.touch && !touchMode())) return;
    const t = h.target;
    const items = typeof window !== 'undefined' ? window.inventory?.items : null;
    const gone = !t.isConnected || (t.scenarioData && Array.isArray(items) && !items.includes(t));
    cancelGrace();
    hover = null;
    _applyCurrent();
    if (gone) return;
    t.dispatchEvent(new MouseEvent('click', { bubbles: false }));
}

// On a sideways phone a long line takes the full width, over the player (.hud-caption-wide,
// hud-lanes.js), and shows an X (css/hud.css). hud-info-closable is on only while the line is about
// the thing the player stands by, so no X shows on a hover caption or "Opening...".
let pressedCaption = false;   // the last pointerdown was on that X (the caption's text takes no taps)

function closable() {
    return !openingShown && !hoverShown() && !!proximityText && !!lastSeen && lastSeen.text === proximityText;
}

/** The X: the line stays off for that thing until the player moves about a tile, as after a minigame. */
function dismissCaption() {
    if (!closable() || !window.player) return;
    latch = { target: lastSeen.target, text: lastSeen.text, x: window.player.x, y: window.player.y };
    proximityText = null;
    proximityName = null;
    _applyCurrent();
}

/** A refused "Put in" speaks by its toast alone (item-drop.js): the receptacle's own line is put away
 *  as the X puts one away, until the player moves about a tile. */
export function dismissCaptionFor(obj) {
    if (!obj || !window.player) return;
    latch = { target: obj, text: targetText({ kind: 'object', target: obj }), x: window.player.x, y: window.player.y };
    if (lastSeen?.target !== obj) return;
    proximityText = null;
    proximityName = null;
    _applyCurrent();
}

if (typeof window !== 'undefined') window.dismissCaptionFor = dismissCaptionFor;

/**
 * A device was fitted to, hidden in or taken back from a plant spot: the line about it was written for
 * the state before, so it is put away at once. Takes the spot's sprite or its scenarioData. Text that
 * changes with the state (observationsVariants) lifts the latch and shows.
 */
export function spotChanged(spot) {
    if (!spot) return;
    const sprite = spot.scenarioData ? spot : Object.values(window.rooms || {})
        .flatMap(r => Object.values(r?.objects || {}))
        .find(s => s?.scenarioData === spot || (!!spot.id && s?.scenarioData?.id === spot.id));
    dismissCaptionFor(sprite);
}

if (typeof window !== 'undefined') window.spotChanged = spotChanged;

let listenersInstalled = false;
function installListeners() {
    if (listenersInstalled) return;
    listenersInstalled = true;
    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
        const onPointer = (e) => {
            if (e.pointerType && e.pointerType !== lastPointerType) {
                lastPointerType = e.pointerType;
                onPointerTypeFlip();
            }
            if (e.type === 'pointerdown') {
                const c = gameCanvas();
                if (c && e.target === c) stampWorld();
                pressedCaption = !!labelEl && e.target === labelEl && !!labelEl.classList.contains?.('hud-caption-wide') && closable();
            } else if (graceTimer && labelEl) {
                const d = distToLabel(e.clientX, e.clientY);
                if (d > graceClosest + GRACE_AWAY_PX) endGrace();
                else graceClosest = Math.min(graceClosest, d);
            }
        };
        document.addEventListener('pointerdown', onPointer, true);
        document.addEventListener('pointermove', onPointer, true);
        document.addEventListener('keydown', (e) => {
            if (isTextField(e.target) || MODIFIER_KEYS.includes(e.key)) return;
            stampWorld();
        }, true);
    }
    if (labelEl && typeof labelEl.addEventListener === 'function') {
        labelEl.addEventListener('click', onLabelClick);
        labelEl.addEventListener('mouseenter', () => { if (graceTimer) cancelGrace(); });
        labelEl.addEventListener('mouseleave', () => { if (hover && hover.target && !hover.touch) { cancelGrace(); hover = null; _applyCurrent(); } });
        labelEl.addEventListener('touchstart', (e) => {
            e.preventDefault();   // so no click follows: a finger's tap on the X acts here
            if (pressedCaption) { pressedCaption = false; dismissCaption(); }
        }, { passive: false });
    }
}

export function createInfoLabel() {
    if (document.getElementById('hud-info-label')) return;

    labelEl = document.createElement('div');
    labelEl.id = 'hud-info-label';
    labelEl.setAttribute('aria-live', 'polite');
    document.body.appendChild(labelEl);
    installListeners();
}

export function updateInfoLabel() {
    if (!labelEl) return;

    const t0 = performance.now();
    if (t0 - lastUpdate < UPDATE_INTERVAL) return;
    lastUpdate = t0;
    stampPendingWalks();

    const player = window.player;
    const rooms  = window.rooms;
    expireHush(player);
    const minigameOpen = !!(window.MinigameFramework && window.MinigameFramework.currentMinigame);
    if (minigameOpen) {
        if (!minigameWasOpen) {
            // first look at this minigame: was it opened from something E just acted on?
            minigameSource = interactionSource && t0 - interactionSource.at <= SOURCE_MAX_AGE ? interactionSource.sprite : null;
            // a minigame the code reopens by itself (the episode runner's kiosk return) has no E, but it
            // carries the object it was first opened from as params.lockable: latch off that
            // (the contents window names it params.containerItem)
            const params = window.MinigameFramework.currentMinigame?.params;
            const lockable = params?.lockable || params?.containerItem || null;
            // a lockable that is a copy of a world sprite (unlock-system spreads it: the contents window that
            // opens by itself after a lock) stands for that sprite, so the caption latches off the real one.
            // Before this the case's caption came straight back when its contents window closed (EH Fight A, touch X).
            const real = sameObject(lockable, lastSeen?.target) ? lastSeen.target
                : (sameObject(lockable, latch?.target) ? latch.target : null);
            if (!minigameSource) minigameSource = real || lockable;
            // a stale E (a door, a pickup: nothing opened) must not beat the lockable the minigame
            // names, when that lockable is the very thing the player stood at on the last tick. A
            // lockable that is a copy (unlock-system spreads it) never equals a pick, so E still wins there.
            else if (lockable && lockable !== minigameSource && lastSeen && lastSeen.target === lockable) minigameSource = lockable;
            minigameText = minigameSource && lastSeen && lastSeen.target === minigameSource ? lastSeen.text : null;
        }
        minigameWasOpen = true;
        latch = null;
    }
    if (!player || !rooms || worldCaptionCovered()) {
        proximityText = null;
        proximityName = null;
        _applyCurrent();
        return;
    }

    // A tap walk-to is pending (game.js pendingTapUse, pendingNpcTalk, pendingDoorUse): the caption
    // names that target, or nothing, never the nearest other thing the player walks past.
    const tapPending = pendingTapTarget();
    if (tapPending.active) {
        const t = tapPending.obj;
        const isObj = !!(t && t.scenarioData && !t._isNPC && !t.doorProperties) && !fightViewOn();
        proximityText = isObj ? targetText({ kind: 'object', target: t }) : null;
        proximityName = isObj && proximityText ? objectName(t) : null;
        _applyCurrent();
        return;
    }

    // What E would act on: the same pick, from the one helper (interaction-reach.js pickInteractable), so the
    // label cannot name one thing while E opens another. The text is then read off that target.
    const pick = pickInteractable(player, { rooms, range: INTERACTION_RANGE, rangeSq: INTERACTION_RANGE_SQ, npcReachDistSq, lineClear: interactionLineClear });
    let hidden = false;
    if (minigameWasOpen) {
        // the first look after a minigame: latch off the object it was opened from, if the
        // player is still beside it; a minigame with no world target latches nothing
        minigameWasOpen = false;
        const src = minigameSource;
        const before = minigameText;
        minigameSource = null;
        minigameText = null;
        interactionSource = null;
        latch = src && pick && pick.target === src
            ? { target: src, text: before ?? targetText(pick), x: player.x, y: player.y }
            : null;
    } else if (latch) {
        const dx = player.x - latch.x, dy = player.y - latch.y;
        // a passing NPC (a different pick for a tick) does not lift it; leaving reach or
        // moving about a tile does
        if (!pick || dx * dx + dy * dy > LATCH_MOVE_SQ || latch.target.active === false) latch = null;
    }
    // the object's own text changing (a login, a revealed clue) lifts it too
    if (latch && pick && pick.target === latch.target && targetText(pick) !== latch.text) latch = null;
    lastSeen = pick ? { target: pick.target, text: targetText(pick) } : null;
    if (latch && pick && pick.target === latch.target) hidden = true;
    // A door's sign is the room's name: held while a fight is on, so it does not sit over it.
    // In the fight view (body.hud-fight: a short sideways phone) every walk-near caption is held;
    // the next tick after the class goes brings it back. Upright and mouse sizes keep the door rule only.
    if (pick && ((pick.kind === 'door' && window.playerInFight?.()) || fightViewOn())) hidden = true;
    // a set piece may hide a prompt that no longer does anything (systems/cthulhu-fight.js)
    if (pick && window.__worldPromptHidden?.(pick.target)) hidden = true;
    proximityText = pick && !hidden ? targetText(pick) : null;
    proximityName = pick && !hidden && pick.kind === 'object' ? objectName(pick.target) : null;
    _applyCurrent();
}

/** The fight view is on (ui/hud.js sets body.hud-fight on a short sideways phone in a fight). */
function fightViewOn() {
    return typeof document !== 'undefined' && !!document.body?.classList?.contains?.('hud-fight');
}

const PENDING_HOOKS = ['__pendingTapUse', '__pendingHandoverWalk', '__pendingNpcTalk', '__pendingDoorUse', '__pendingGateWalk', '__pendingOverlapWalk'];

/** A pending walk that newly appears, or re-arms, is a world input, dated to when it armed (a Date.now() stamp). */
function stampPendingWalks() {
    for (const hook of PENDING_HOOKS) {
        let p = null;
        try { p = typeof window[hook] === 'function' ? window[hook]() : null; } catch (e) { p = null; }
        if (!p || typeof p.at !== 'number') { seenPending[hook] = null; continue; }
        if (seenPending[hook] === p.at) continue;
        seenPending[hook] = p.at;
        stampWorld(now() - (Date.now() - p.at));
    }
}

/**
 * The pending walk-to target, read from the hooks game.js exposes on window. A tap use and the
 * overlap hand-over walk name one object. An NPC, a door, a gate and an overlap walk (more than
 * one thing could be picked) name nothing: blank, never the nearest prop along the route.
 */
function pendingTapTarget() {
    for (const hook of PENDING_HOOKS) {
        let p = null;
        try { p = typeof window[hook] === 'function' ? window[hook]() : null; } catch (e) { p = null; }
        if (p) return { active: true, obj: hook === '__pendingTapUse' || hook === '__pendingHandoverWalk' ? (p.obj || null) : null };
    }
    return { active: false, obj: null };
}

/** True for a hostile NPC still on their feet. */
function fighting(npcId) {
    const sys = typeof window !== 'undefined' ? window.npcHostileSystem : null;
    if (!npcId || typeof sys?.isNPCHostile !== 'function') return false;
    try { return sys.isNPCHostile(npcId) === true && sys.isNPCKO?.(npcId) !== true; } catch (e) { return false; }
}

/** The line for what E would act on: an object's observations, a door's sign, an NPC's observations or name. */
function targetText(pick) {
    const t = pick.target;
    if (pick.kind === 'door') return t.doorProperties.door_sign || 'A door with no sign';
    if (pick.kind === 'npc') {
        // Someone attacking cannot be talked to, and on a phone the line sat on top of both fighters for
        // the whole fight (EH Fight A). Their health bar marks them; the name is back once they are down.
        if (fighting(t.npcId)) return null;
        const npc = t.npcId && window.npcManager ? window.npcManager.getNPC(t.npcId) : null;
        return npc?.observations || npc?.displayName || null;
    }
    let text = resolveObjectField(
        t.scenarioData,
        'observations',
        t.observations || t.scenarioData?.name || t.name || null
    );
    // The tap just noted this clue object's fact: no "nothing here you don't already have" until the player moves
    // about a tile away (topic clues only, `clueText`)
    if (hushedFor(t)) return null;
    // An unlocked PC stops repeating its "password locked" line: its name instead
    if (worldObservations(t.scenarioData, text, window.pcSessions) === null) {
        text = t.scenarioData?.name || t.name || null;
    }
    // A sign-in PC with a sticky note picture says so (slice 9.2 B)
    if (window.postitMarks?.label) text = window.postitMarks.label(t.scenarioData?.id, text);
    // A spot with a device fitted stops saying what would go there: its name, unless the text has a fitted variant
    if (window.takeBack?.fittedItemFor?.(t.scenarioData?.id) && text === t.scenarioData?.observations) {
        text = t.scenarioData?.name || t.name || null;
    }
    // A coffee machine, water cooler or fridge says what E gives (dispensers.js)
    if (window.dispensers?.label) text = window.dispensers.label(t, text);
    return text;
}

let hushed = null; // { id, x, y }

export function hushHeldLine(id) {
    const p = typeof window !== 'undefined' ? window.player : null;
    hushed = id && p ? { id, x: p.x, y: p.y } : null;
}
if (typeof window !== 'undefined') window.hushHeldLine = hushHeldLine;

function expireHush(p) {
    if (hushed && p && (p.x - hushed.x) ** 2 + (p.y - hushed.y) ** 2 > LATCH_MOVE_SQ) hushed = null;
}

function hushedFor(sprite) {
    return !!hushed && sprite.scenarioData?.clueText === true && sprite.scenarioData.id === hushed.id;
}

/** The object's display name, as the world shows it (doors and NPCs are not prefixed). */
function objectName(sprite) {
    const n = sprite?.scenarioData?.name || sprite?.name;
    return typeof n === 'string' && n.trim() ? n.trim() : null;
}

export const INFO_NAME_MAX = 40;

/**
 * Splits the proximity line into a highlighted name and the text after it, so the line reads as
 * "this is what is beside you" ("Snack machine: Crisps, chocolate ..."). No name, or text that
 * already opens with the name (an unobserved object falls back to its name), gives the text alone.
 * A very long name is cut with an ellipsis. Returns { name, text }; name is null for text alone.
 */
export function infoLineParts(name, text) {
    const body = typeof text === 'string' ? text : '';
    const n = typeof name === 'string' ? name.trim() : '';
    if (!n || !body) return { name: null, text: body };
    const opens = body.toLowerCase().startsWith(n.toLowerCase()) &&
        !/^[\p{L}\p{N}]/u.test(body.slice(n.length));
    if (opens) return { name: null, text: body };
    const shown = n.length > INFO_NAME_MAX ? `${n.slice(0, INFO_NAME_MAX - 1).trimEnd()}\u2026` : n;
    return { name: shown, text: body };
}

function quietNow() {
    try { return typeof window !== 'undefined' && (window.scenarioQuietLeftMs?.() || 0) > 0; } catch (e) { return false; }
}

// "<name>: Opening..." while an object waits on the server (unlock-system.js). It takes the
// line ahead of hover and proximity text, and is dropped for good on a room change.
let openings = []; // newest last: { room, name }
let openingShown = false;

/** Returns a token for clearOpeningCaption. Only the object's own display name is shown. */
export function showOpeningCaption(sprite, room = typeof window !== 'undefined' ? window.currentPlayerRoom : undefined) {
    const n = sprite?.scenarioData?.name;
    const entry = { room, name: typeof n === 'string' && n.trim() ? n.trim() : null };
    openings.push(entry);
    _applyCurrent();
    return entry;
}

export function clearOpeningCaption(token) {
    openings = openings.filter(o => o !== token);
    _applyCurrent();
}

if (typeof window !== 'undefined') {
    window.showOpeningCaption = showOpeningCaption;
    window.clearOpeningCaption = clearOpeningCaption;
}

// The newer of the hover caption and the world line shows (see hoverShown); the proximity line
// carries its object name when it has one. Only a mouse hover caption that names an item takes
// clicks (hud-info-actionable); the touch caption's class is set by showTouchLabel.
function _applyCurrent() {
    openingShown = false;
    // A scenario quiet moment (timer quietMs, ui/scenario-timer-dispatcher.js): no caption over the scene
    if (quietNow()) {
        _applyText(null);
        labelEl?.classList.remove('hud-info-actionable');
        return;
    }
    if (openings.length) {
        openings = openings.filter(o => o.room === window.currentPlayerRoom);
        const o = openings[openings.length - 1];
        if (o && !worldCaptionCovered()) {
            openingShown = true;
            _applyText('Opening...', o.name);
            labelEl?.classList.remove('hud-info-actionable');
            labelEl?.classList.remove('hud-info-closable');
            return;
        }
    }
    const h = hoverShown();
    const live = h && hover.target && hover.target.isConnected !== false;
    if (h) _applyText(hover.text, null);
    else _applyText(proximityText, proximityName);
    if (!labelEl) return;
    if (closable()) labelEl.classList.add('hud-info-closable');
    else labelEl.classList.remove('hud-info-closable');
    if (live && !hover.touch && !touchMode()) labelEl.classList.add('hud-info-actionable');
    else labelEl.classList.remove('hud-info-actionable');
}

function _applyText(text, name = null) {
    const parts = infoLineParts(name, text || '');
    const key = text ? `${parts.name || ''}\u0000${text}` : null;
    if (!labelEl || key === displayedText) return;
    displayedText = key;
    if (text) {
        // author text goes in through textContent / text nodes only, never innerHTML
        if (parts.name && typeof document.createTextNode === 'function') {
            labelEl.textContent = '';
            const nameEl = document.createElement('span');
            nameEl.className = 'hud-info-name';
            nameEl.textContent = `${displayDashes(parts.name)}:`;
            labelEl.appendChild(nameEl);
            labelEl.appendChild(document.createTextNode(` ${displayDashes(parts.text)}`));
        } else {
            labelEl.textContent = displayDashes(text);
        }
        // new words are measured afresh: a caption the lanes hid for its height (hud-lanes.js) keeps
        // that old height while hidden, so a shorter one after it would stay hidden too
        labelEl.classList.remove('hud-lane-yield');
        labelEl.classList.add('visible');
    } else {
        labelEl.classList.remove('visible');
        labelEl.textContent = '';   // hidden is not cleared: the old line stayed in the DOM (tap-pick repro D)
    }
}
