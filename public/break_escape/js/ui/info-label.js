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
let hoverText     = null; // text from HUD element hover (takes priority)
const UPDATE_INTERVAL = 100; // ms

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
    if (touchTimer) { clearTimeout(touchTimer); touchTimer = null; }
    if (touchTapOff) {
        try { document.removeEventListener('pointerdown', touchTapOff, true); } catch (e) { /* no document */ }
        touchTapOff = null;
    }
}

function showTouchLabel(text) {
    stopTouchLabel();
    hoverText = text;
    _applyText(hoverText);
    const end = () => {
        stopTouchLabel();
        if (hoverText === text) hoverText = null;
        _applyCurrent();
    };
    touchTimer = setTimeout(end, TOUCH_LABEL_MS);
    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
        touchTapOff = end;
        document.addEventListener('pointerdown', touchTapOff, true);
    }
}

/** Called by HUD elements on mouseenter to override the proximity label. */
export function setHudLabel(text) {
    if (text && cannotHover()) { showTouchLabel(text); return; }
    stopTouchLabel();
    hoverText = text || null;
    _applyCurrent();
}

/** Called by HUD elements on mouseleave to restore the proximity label. */
export function clearHudLabel() {
    stopTouchLabel();
    hoverText = null;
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
}

export function createInfoLabel() {
    if (document.getElementById('hud-info-label')) return;

    labelEl = document.createElement('div');
    labelEl.id = 'hud-info-label';
    labelEl.setAttribute('aria-live', 'polite');
    document.body.appendChild(labelEl);
}

export function updateInfoLabel() {
    if (!labelEl) return;

    const now = performance.now();
    if (now - lastUpdate < UPDATE_INTERVAL) return;
    lastUpdate = now;

    const player = window.player;
    const rooms  = window.rooms;
    const minigameOpen = !!(window.MinigameFramework && window.MinigameFramework.currentMinigame);
    if (minigameOpen) {
        if (!minigameWasOpen) {
            // first look at this minigame: was it opened from something E just acted on?
            minigameSource = interactionSource && now - interactionSource.at <= SOURCE_MAX_AGE ? interactionSource.sprite : null;
            // a minigame the code reopens by itself (the episode runner's kiosk return) has no E, but it
            // carries the object it was first opened from as params.lockable: latch off that
            const lockable = window.MinigameFramework.currentMinigame?.params?.lockable || null;
            if (!minigameSource) minigameSource = lockable;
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
        if (!hoverText) _applyText(null);
        return;
    }

    // A tap walk-to is pending (game.js pendingTapUse, pendingNpcTalk, pendingDoorUse): the caption
    // names that target, or nothing, never the nearest other thing the player walks past.
    const tapPending = pendingTapTarget();
    if (tapPending.active) {
        const t = tapPending.obj;
        const isObj = !!(t && t.scenarioData && !t._isNPC && !t.doorProperties);
        proximityText = isObj ? targetText({ kind: 'object', target: t }) : null;
        proximityName = isObj && proximityText ? objectName(t) : null;
        if (!hoverText) _applyCurrent();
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
    proximityText = pick && !hidden ? targetText(pick) : null;
    proximityName = pick && !hidden && pick.kind === 'object' ? objectName(pick.target) : null;
    if (!hoverText) _applyCurrent();
}

/** The pending tap walk-to target, read from the hooks game.js exposes on window. */
function pendingTapTarget() {
    for (const hook of ['__pendingTapUse', '__pendingNpcTalk', '__pendingDoorUse']) {
        let p = null;
        try { p = typeof window[hook] === 'function' ? window[hook]() : null; } catch (e) { p = null; }
        if (p) return { active: true, obj: hook === '__pendingTapUse' ? (p.obj || null) : null };
    }
    return { active: false, obj: null };
}

/** The line for what E would act on: an object's observations, a door's sign, an NPC's observations or name. */
function targetText(pick) {
    const t = pick.target;
    if (pick.kind === 'door') return t.doorProperties.door_sign || 'A door with no sign';
    if (pick.kind === 'npc') {
        const npc = t.npcId && window.npcManager ? window.npcManager.getNPC(t.npcId) : null;
        return npc?.observations || npc?.displayName || null;
    }
    let text = resolveObjectField(
        t.scenarioData,
        'observations',
        t.observations || t.scenarioData?.name || t.name || null
    );
    // An unlocked PC stops repeating its "password locked" line: its name instead
    if (worldObservations(t.scenarioData, text, window.pcSessions) === null) {
        text = t.scenarioData?.name || t.name || null;
    }
    // A sign-in PC with a sticky note picture says so (slice 9.2 B)
    if (window.postitMarks?.label) text = window.postitMarks.label(t.scenarioData?.id, text);
    // A coffee machine, water cooler or fridge says what E gives (dispensers.js)
    if (window.dispensers?.label) text = window.dispensers.label(t, text);
    return text;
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

// The hover text wins; otherwise the proximity line, with its object name when it has one.
function _applyCurrent() {
    if (hoverText) _applyText(hoverText, null);
    else _applyText(proximityText, proximityName);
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
        labelEl.classList.add('visible');
    } else {
        labelEl.classList.remove('visible');
        labelEl.textContent = '';   // hidden is not cleared: the old line stayed in the DOM (tap-pick repro D)
    }
}
