/**
 * test-bridge/state.js — read-only, JSON-safe snapshot of the game.
 *
 * Nothing here mutates game state, and nothing returns a Phaser object: every
 * value crossing the bridge is a plain number, string, boolean, array or
 * object literal, so it survives Playwright's structured-clone boundary.
 *
 * The `nearby` scan deliberately mirrors the enumeration the game itself uses
 * in systems/interactions.js `tryInteractWithNearest()` — room.objects,
 * room.doorSprites, room.npcSprites, with the same active/visible/interactable
 * filters. There is no shared interactable base class in this codebase; that
 * triple IS the interface. If a new interactable family is added to the game,
 * add it there and here together.
 */

import { isWorldPointOnScreen, getCanvas } from './input.js';
import { npcReachDistSq } from '../npc-reach.js';
// Reach also needs no wall between (interactions.js asks the same function)
import { interactionLineClear, wallClearFrom, sameRoomFrom, playerFeet as wallsPlayerFeet } from '../interaction-walls.js';
// Reach runs to the nearest part of a wide object, in the game and here
import { reachX, reachY, aimX, TALL_PROP_PX, seatedNpcReachDistSq, npcTalkBlocked } from '../interaction-reach.js';
// The engine's own door placement: door sprites (doors.js) and the wall gaps
// cut for them (collision.js) both come from this one function, so a doorway
// computed with it is where the gap really is, sprite or no sprite.
import { calculateDoorPositionsForRoom } from '../doors.js';
// Imported, never mirrored: an `inRange` that disagrees with the game's own
// threshold makes the bridge claim an interaction will work when the click
// will actually just walk the player closer.
import {
    TILE_SIZE, INTERACTION_RANGE, DOOR_INTERACTION_RANGE
} from '../../utils/constants.js';

// systems/interactions.js anchors E/W doors half a tile lower (the player
// stands at floor level while the door sprite is tile-centred).
const SIDE_DOOR_Y_OFFSET = INTERACTION_RANGE / 2;

function round(n) {
    return typeof n === 'number' && isFinite(n) ? Math.round(n * 10) / 10 : null;
}

function dist(ax, ay, bx, by) {
    return Math.sqrt((ax - bx) ** 2 + (ay - by) ** 2);
}

/**
 * Mirrors `getInteractionDistance()` in systems/interactions.js EXACTLY — do
 * not let these drift apart; see the comment on the constants import above
 * for why. That function does not measure from the player's raw x/y: it
 * offsets up to 32px in the direction the player is currently facing before
 * measuring, on every object and NPC interaction (doors are unaffected — they
 * go through their own click-bounds path, already special-cased below via
 * DOOR_INTERACTION_RANGE / SIDE_DOOR_Y_OFFSET).
 *
 * Omitting this offset was a real bug, not a rounding difference: for a
 * player facing toward a target that is already close, the offset can
 * overshoot past it and *increase* the effective distance — confirmed on
 * `derek_cabinet` in m01, 8.6px raw vs 36.97px with the game's own offset
 * applied (facing up-left, target up-left of the player), which put a
 * target `inRange:true` here failing the game's own in-range check with no
 * event, no UI and no reported error. `interact()` would report `ok:true`
 * for a click the game silently rejected. See tools/playtest/m01-report.md.
 */
function interactionMeasurePoint(player) {
    // Mirror getInteractionDistance() exactly: the game reads `direction`
    // and falls back to 'down'. It does NOT consult lastDirection, so neither
    // may we — a divergence here reintroduces the very bug this mirrors.
    const direction = player.direction || 'down';
    const HALF = 32;   // 64px sprite / 2
    const QUARTER = 16; // 64px sprite / 4
    let offsetX = 0, offsetY = 0;
    switch (direction) {
        case 'up':         offsetY = -HALF; break;
        case 'down':       offsetY = QUARTER; break;
        case 'left':       offsetX = -QUARTER; break;
        case 'right':      offsetX = QUARTER; break;
        case 'up-left':    offsetX = -HALF; offsetY = -HALF; break;
        case 'up-right':   offsetX = HALF;  offsetY = -HALF; break;
        case 'down-left':  offsetX = -QUARTER; offsetY = QUARTER; break;
        case 'down-right': offsetX = QUARTER;  offsetY = QUARTER; break;
    }
    return { x: player.x + offsetX, y: player.y + offsetY };
}

/** Which room is the player currently in, by id. */
function currentRoomId() {
    return window.currentPlayerRoom || window.currentRoom || null;
}


/** The Resume / Start over / New Session overlay is up (games/show.html.erb). */
export function sessionOverlayShowing() {
    return window.breakEscapeSessionOverlayShowing === true;
}

/**
 * The overlay's own three buttons, as elements. Never the other saves' links ("Session #N") or
 * Prev/Next under them: those lead to other games. With a long OTHER SESSIONS list the
 * centre of the canvas falls on that list, and the hit-test below then reported only
 * the links (bootstrap: 'the resume overlay has no "resume" button').
 */
export function sessionOverlayButtons() {
    return ['session-resume-btn', 'session-restart-btn', 'session-new-btn', 'session-restart-close-btn', 'session-restart-confirm-btn', 'session-load-close-btn']
        .map(id => document.getElementById(id))
        .filter(el => el && el.getBoundingClientRect().width > 0);
}

/** blockingUi entry for the session overlay, or null when it is not up. */
export function sessionOverlayUi() {
    if (!sessionOverlayShowing()) return null;
    const panel = document.getElementById('session-resume-overlay');
    if (!panel) return null;
    return {
        blocking: true,
        tag: panel.tagName,
        id: 'session-resume-overlay',
        classes: String(panel.className || '').slice(0, 120),
        text: (panel.innerText || 'RESUME SESSION?').trim().slice(0, 500),
        buttons: sessionOverlayButtons().map((el, i) => ({ index: i, id: el.id || null, label: (el.innerText || '').trim().slice(0, 100) })),
        hint: 'The session overlay covers the whole page, a minigame included; the world loads underneath and timed dialogue waits. '
            + 'Choose with __test.dismissBlockingUi("Resume") (or "Start over", which opens a confirm step and so answers still-blocked-after-dismiss, then "Start over" again in the step, or "Close" to back out, or "New Session"); Enter also resumes.'
    };
}

/**
 * blockingUi entry for the "Before the mission ends" question (systems/ending-check.js), or
 * null when it is not up. Reported even while a chat is open: it sits over the chat, takes the
 * number keys and holds the ending choice until it is answered (m10 blind part 3, where a
 * scripted run kept pressing the choice under it and saw nothing happen).
 */
export function endingCheckOverlayUi() {
    const el = document.getElementById('ending-check-overlay');
    if (!el) return null;
    const buttons = ['ending-check-keep', 'ending-check-end']
        .map(id => document.getElementById(id))
        .filter(Boolean)
        .map((b, i) => ({ index: i, id: b.id, label: (b.textContent || '').trim() }));
    return {
        blocking: true,
        kind: 'ending-check-overlay',
        tag: el.tagName,
        id: 'ending-check-overlay',
        classes: String(el.className || '').slice(0, 120),
        text: (el.innerText || el.textContent || '').trim().slice(0, 500),
        buttons,
        hint: 'The end-of-mission question is up over the chat: the choice you picked waits for it. '
            + 'Answer with __test.dismissBlockingUi("End the mission now") to take the choice, or "Keep going" to leave the choices as they were.'
    };
}

/** True for an element inside the NPC bark lanes (#npc-bark-container, #npc-speech-container). */
function isBarkToastEl(el) {
    return !!(el && el.closest && el.closest('#npc-bark-container, #npc-speech-container'));
}

/**
 * Detect DOM UI sitting on top of the canvas and eating pointer input.
 *
 * Minigames are not the only thing that can block the main world: the tutorial
 * prompt, tutorial step overlays and assorted modals are plain DOM on top of
 * the game. A click — synthetic or genuinely trusted — lands on them instead
 * of the canvas, so the game looks unresponsive for no visible reason.
 *
 * Rather than enumerate known modal classes, hit-test the centre of the canvas
 * and report whatever is actually on top. That keeps working when new UI is
 * added.
 */
export function detectBlockingUi() {
    const sessionOverlay = sessionOverlayUi();
    if (sessionOverlay) return sessionOverlay;
    const endingOverlay = endingCheckOverlayUi();
    if (endingOverlay) return endingOverlay;
    const canvas = getCanvas();
    if (!canvas || !document.elementsFromPoint) return null;

    const rect = canvas.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    // Bark toasts (phone texts and speech lines) are not blocking UI (E6): the body takes no
    // pointer events, and their X / Open controls cover a corner of the screen, not the room
    // The play companion's drawer and button are the owner's tools, not game UI: look beneath them
    const stack = document.elementsFromPoint(cx, cy)
        .filter(el => !isBarkToastEl(el) && !el.closest?.('#be-companion-panel, #be-companion-button'));
    const canvasIndex = stack.indexOf(canvas);
    if (canvasIndex <= 0) return null; // canvas is on top (or not hit at all)

    const blocker = stack[0];
    // Find the modal-ish container so its buttons are reported together.
    let panel = blocker.closest('[class*="modal"], [class*="overlay"], [class*="popup"], [class*="dialog"]') || blocker;

    let buttons = Array.from(panel.querySelectorAll('button, [role="button"], a[href]'))
        .filter(el => el.getBoundingClientRect().width > 0)
        .slice(0, 10)
        .map((el, i) => ({ index: i, id: el.id || null, label: (el.innerText || '').trim().slice(0, 100) }));

    // The class-name heuristic above misses overlays that don't happen to
    // name themselves modal/overlay/popup/dialog (e.g. the debrief's
    // `.bv-app` audio-visualiser panel, whose real "✕ CLOSE" button is a
    // sibling of the blocking canvas, not a descendant of it). If the
    // chosen panel has no buttons, climb ancestors — capped so a
    // mis-detected full-page blocker can't walk all the way to <body> and
    // report every button on the page — until one actually has some, or
    // give up and report the original (buttons: []) rather than guess.
    if (buttons.length === 0) {
        let candidate = panel.parentElement;
        for (let hops = 0; candidate && candidate !== document.body && hops < 4; hops++, candidate = candidate.parentElement) {
            const found = Array.from(candidate.querySelectorAll('button, [role="button"], a[href]'))
                .filter(el => el.getBoundingClientRect().width > 0)
                .slice(0, 10)
                .map((el, i) => ({ index: i, id: el.id || null, label: (el.innerText || '').trim().slice(0, 100) }));
            if (found.length > 0) {
                panel = candidate;
                buttons = found;
                break;
            }
        }
    }

    const credits = missionEndState();

    return {
        blocking: true,
        tag: panel.tagName,
        id: panel.id || null,
        classes: String(panel.className || '').slice(0, 120),
        text: (panel.innerText || '').trim().slice(0, 500),
        buttons,
        // The end-of-mission credits are not a modal in the way of play: they
        // ARE the end of play, and when the scenario sets disableClose nothing
        // can dismiss them. Telling an agent to dismiss it sends it into a wait
        // loop that cannot terminate, which has cost several runs.
        hint: credits?.kind === 'success'
            ? 'This is the mission\'s success screen, not an obstacle: the mission is over. Stop playing and check the game record on the server for status/mission_concluded_at. "Close" dismisses it if you need the canvas back; do not press "Return to missions", which leaves the game.'
            : credits
            ? 'This is the end-of-mission credits overlay, not an obstacle. The mission is over; nothing dismisses it. Stop playing and check the game record on the server for status/mission_concluded_at.'
            : 'Main-world clicks land on this element, not the canvas. Dismiss it with __test.dismissBlockingUi().'
    };
}

/**
 * blockingUi entry for a gameConfirm dialog drawn over an open minigame (a confirm_action run
 * from a form's submit, such as SC6's "Send the review to HR?"). Without it a state read with a
 * minigame open said blockingUi null while the confirm was on screen (blind check 4, F1).
 */
export function gameConfirmOverlayUi() {
    const el = document.querySelector?.('.game-confirm-overlay');
    if (!el || el.id === 'ending-check-overlay') return null;
    const buttons = Array.from(el.querySelectorAll('button'))
        .map((b, i) => ({ index: i, id: b.id || null, label: (b.innerText || b.textContent || '').trim().slice(0, 100) }));
    return {
        blocking: true,
        kind: 'game-confirm',
        tag: el.tagName,
        id: el.id || null,
        classes: String(el.className || '').slice(0, 120),
        text: (el.innerText || el.textContent || '').trim().slice(0, 500),
        buttons,
        hint: 'A confirm is open over the minigame. Answer it with __test.dismissBlockingUi("<button label>").'
    };
}

/**
 * The end-of-mission credits overlay (music/bond-visualiser.js), shown when a
 * scenario's conclusionScreen is `bond_visualiser`.
 *
 * This is a terminal state, not a blocker to work around. A scenario opens it
 * with `autoStop` (music stops, overlay stays up) and usually `disableClose`
 * (no × button, Esc ignored), so nothing closes it and no amount of waiting
 * changes anything. Two playtests were lost waiting for it to clear and one
 * reported the game as hung on blocked audio.
 *
 * Whether the mission actually concluded is a SERVER fact, decided by
 * check_mission_conclusion from persisted concludeRequires tasks. This overlay
 * only says the client reached the ending sequence — the two can disagree, and
 * when they do the server is right.
 */
function missionEndState() {
    const success = successScreenState();
    if (success) return success;
    const stage = document.querySelector('.bv-stage');
    if (!stage) return null;
    const overlay = stage.closest('.bv-overlay') || stage.parentElement;
    const visible = !!overlay && overlay.getBoundingClientRect().width > 0;
    if (!visible) return null;

    const closeBtn = document.getElementById('bv-close-btn');
    // Once the mission is over the header control reads EXIT MISSION (bv-exit-btn): it leaves the
    // game and never closes the overlay back into it, so it is not "closable".
    const exitMission = !!closeBtn && closeBtn.classList.contains('bv-exit-btn');
    const closable = !!closeBtn && !exitMission && closeBtn.style.display !== 'none' &&
                     closeBtn.getBoundingClientRect().width > 0;

    return {
        kind: 'credits',
        creditsShowing: true,
        closable,
        exitMission,
        // True while a tap, click or Esc jumps the roll to its final screen (REPLAY, EXIT)
        skippable: !!globalThis.window?.BondVisualiser?.isCreditsSkippable?.(),
        creditsText: (stage.innerText || '').trim().slice(0, 500) || null,
        note: closable
            ? 'End-of-mission credits. Closable via the ✕ CLOSE button if you need the canvas back.'
            : 'End-of-mission credits, and the scenario disabled closing. Nothing will dismiss this and no event is coming. The run is over.',
        hint: 'Client-side end of the mission. Whether it CONCLUDED is a server fact: check status and mission_concluded_at on the game record. They can disagree, and the server is authoritative.'
    };
}

/**
 * The simple success screen (ui/success-screen.js), shown when a scenario's
 * conclusionScreen is `success`. Like the credits it is the end of play, so it
 * is reported here and harness helpers stop on it instead of clicking it: its
 * "Return to missions" leaves the game, and a reload shows it again. Unlike the
 * forced credits it always has a working Close. creditsText carries its text so
 * helpers written for the credits read it the same way.
 */
function successScreenState() {
    const el = document.getElementById('scenario-success-screen');
    if (!el || el.getBoundingClientRect().width <= 0) return null;
    const text = (el.innerText || el.textContent || '').trim().slice(0, 500) || null;
    const closeBtn = document.getElementById('success-screen-close');
    return {
        kind: 'success',
        creditsShowing: false,
        successScreen: true,
        closable: !!closeBtn,
        title: (document.getElementById('success-screen-title')?.textContent || '').trim() || null,
        creditsText: text,
        note: 'End-of-mission success screen. "Close" dismisses it if you need the canvas back; "Return to missions" leaves the game.',
        hint: 'Client-side end of the mission. Whether it CONCLUDED is a server fact: check status and mission_concluded_at on the game record. They can disagree, and the server is authoritative.'
    };
}

/**
 * The tap-disambiguation menu (ui/interaction-menu.js). It opens when a click
 * lands near more than one in-reach interactable, and the game consumes the
 * next click to dismiss it — so an agent that ignores it will appear to lose
 * an action for no reason.
 */
function interactionMenuState() {
    if (!window.isInteractionMenuOpen?.()) return null;
    const items = Array.from(document.querySelectorAll('#be-interaction-menu .be-im-item')).map((el, i) => ({
        index: i,
        // The entity the entry acts on (object id, NPC id, "door:<room>-><room>"), null for an action
        id: el.dataset?.entityId || null,
        kind: el.dataset?.kind || 'action',
        label: (el.querySelector('.be-im-label')?.innerText || el.innerText || '').trim(),
        detail: (el.querySelector('.be-im-detail')?.innerText || '').trim() || null,
        disabled: el.getAttribute?.('aria-disabled') === 'true'
    }));
    return { open: true, items, hint: 'Choose with __test.chooseInteractionMenu(index | label | { id }); close with __test.closeInteractionMenu().' };
}

function playerState() {
    const p = window.player;
    if (!p) return null;

    const health = window.playerHealthApi || window.playerHealth || null;

    return {
        x: round(p.x),
        y: round(p.y),
        room: currentRoomId(),
        direction: p.direction || p.lastDirection || null,
        isMoving: !!p.isMoving,
        velocity: { x: round(p.body?.velocity?.x ?? 0), y: round(p.body?.velocity?.y ?? 0) },
        hp: health?.getHP ? health.getHP() : null,
        maxHp: health?.getMaxHP ? health.getMaxHP() : null,
        isKO: health?.isKO ? health.isKO() : false,
        interactionMode: window.playerCombat?.getInteractionMode?.() ?? null,
        blocking: window.playerCombat?.isBlocking === true
    };
}

/**
 * Describe one interactable in a form an agent can act on directly:
 * a stable `id` to pass to interact(), a world position, distance,
 * whether it is in range right now, and whatever state matters for its kind.
 */
/** The middle of an object's bounds, the point a player clicks; its x/y when there are none. */
function objectClickPoint(sprite) {
    try {
        const b = sprite.getBounds?.();
        if (b && b.width > 0 && b.height > 0) return { clickX: round(b.centerX), clickY: round(b.centerY) };
    } catch (e) { /* fall through */ }
    return { clickX: round(sprite.x), clickY: round(sprite.y) };
}

function describeObject(sprite, roomId, px, py, mx, my) {
    const data = sprite.scenarioData || {};
    const id = data.id || sprite.objectId || null;
    // `distance` is the plain straight-line number (intuitive, and what a
    // human debugging a hint reads). `inRange` must instead agree with the
    // game's own verdict, which measures from the facing-offset point — see
    // interactionMeasurePoint(). Reporting both means a caller sees an
    // object marked inRange:false at a short distance and can tell why
    // (interactDistance) rather than assuming the bridge is simply wrong.
    const rx = reachX(sprite, px); // nearest part of a wide object (interaction-reach.js)
    const ry = reachY(sprite, py); // and of a tall wall-mounted one (reachY, opt-in)
    const d = dist(px, py, rx, ry);
    // Mirrors getInteractionDistance(): the smaller of the facing-offset and
    // plain centre distances. The offset extends reach; the min stops it
    // *reducing* reach for a target the player is nearly standing on.
    const di = Math.min(dist(mx, my, rx, ry), d);
    return {
        kind: 'object',
        id,
        name: data.name || sprite.name || id,
        type: data.type || null,
        room: roomId,
        x: round(sprite.x),
        y: round(sprite.y),
        // Where interact() clicks: the middle of the sprite's bounds. A scenario object's
        // x/y is its top-left corner (origin 0,0), and a click there can round to just
        // outside the bounds, which the game takes as a floor click and walks to
        // (m10 core_host_terminal, reached from the north, stopped 34 px short).
        ...objectClickPoint(sprite),
        distance: round(d),
        interactDistance: round(di),
        inRange: di <= INTERACTION_RANGE && interactionLineClear(window.player, sprite),
        // Reachable on distance but belonging to another room than the player's
        // feet are in (walking behind a wall strip): the game refuses it
        otherRoom: di <= INTERACTION_RANGE && !sameRoomFrom(wallsPlayerFeet(window.player), sprite),
        wallBetween: di <= INTERACTION_RANGE && sameRoomFrom(wallsPlayerFeet(window.player), sprite) && !interactionLineClear(window.player, sprite),
        onScreen: isWorldPointOnScreen(sprite.x, sprite.y),
        state: {
            locked: data.locked ?? null,
            lockType: data.lockType ?? null,
            requires: data.requires ?? null,
            minigame: data.minigame || data.action?.minigame || null,
            collected: !!sprite.collected,
            interactable: !!sprite.interactable
        }
    };
}

function describeDoor(door, roomId, px, py) {
    const props = door.doorProperties || {};
    const isSide = props.direction === 'east' || props.direction === 'west';
    // Clicking a door uses DOOR_INTERACTION_RANGE (game.js), which is more
    // generous than the keyboard path. A click measures from the door's own
    // centre (game.js findDoorAtPosition / the tap-gather); only the E key
    // measures E/W doors from a half-tile-lower anchor (interactions.js), reported
    // as keyDistance.
    const range = DOOR_INTERACTION_RANGE;
    const d = dist(px, py, door.x, door.y);
    const keyDistance = isSide ? dist(px, py, door.x, door.y + SIDE_DOOR_Y_OFFSET) : d;
    return {
        kind: 'door',
        id: `door:${props.roomId}->${props.connectedRoom}`,
        name: props.door_sign || `${props.roomId} → ${props.connectedRoom}`,
        type: 'door',
        room: roomId,
        x: round(door.x),
        y: round(door.y),
        distance: round(d),
        keyDistance: round(keyDistance),
        inRange: d <= range,
        onScreen: isWorldPointOnScreen(door.x, door.y),
        state: {
            locked: !!props.locked,
            open: !!props.open,
            lockType: props.lockType || null,
            requires: props.requires || null,
            direction: props.direction || null,
            connectedRoom: props.connectedRoom || null,
            difficulty: props.difficulty ?? null
        }
    };
}

export function describeNPC(sprite, roomId, px, py, mx, my) {
    // NPCs go through the SAME two-stage gate as objects, despite an earlier
    // comment here claiming otherwise: tryInteractWithNearest() selects on
    // plain distance, then tryInteractWithNPC() (interactions.js) re-checks
    // with getInteractionDistance() — the facing-offset measure. Verified at
    // interactions.js:1670. Report both numbers, as for objects.
    const npcId = sprite.npcId || null;
    const npc = npcId ? window.npcManager?.npcs?.get?.(npcId) : null;
    // The measure the game uses (interactions.js): static-sprite NPCs are also measured to their collision body
    // (npc-reach.js) and a seated one from her seat (interaction-reach.js)
    const composed = (x, y) => {
        const plain = (x - sprite.x) ** 2 + (y - sprite.y) ** 2;
        return Math.sqrt(seatedNpcReachDistSq(window.player, sprite, npcReachDistSq(window.player, sprite, plain)));
    };
    const d = composed(px, py);
    const di = Math.min(composed(mx, my), d);
    const hostile = npcId ? !!window.npcHostileSystem?.isNPCHostile?.(npcId) : false;
    const ko = npcId ? !!window.npcHostileSystem?.isNPCKO?.(npcId) : false;
    return {
        kind: 'npc',
        id: npcId,
        // npcManager entries carry displayName ("Bernie Nwosu"); the sprite
        // only knows the scenario id ("receptionist"). Walkthroughs refer to
        // people by display name, so report both.
        name: npc?.displayName || npc?.name || sprite.name || npcId,
        type: 'npc',
        room: roomId,
        x: round(sprite.x),
        y: round(sprite.y),
        distance: round(d),
        interactDistance: round(di),
        // A KO'd NPC is skipped by tryInteractWithNearest, so it is not
        // interactable even when physically in range.
        inRange: di <= INTERACTION_RANGE && !ko && interactionLineClear(window.player, sprite),
        // The talk icon shows and a tap talks: the plain composed measure (d, as the icon loop and the tap use), visible, and not hostile or walking out (npcTalkBlocked)
        talkable: d <= INTERACTION_RANGE && sprite.visible !== false && !ko && interactionLineClear(window.player, sprite) && !npcTalkBlocked(sprite),
        otherRoom: di <= INTERACTION_RANGE && !sameRoomFrom(wallsPlayerFeet(window.player), sprite),
        wallBetween: di <= INTERACTION_RANGE && sameRoomFrom(wallsPlayerFeet(window.player), sprite) && !interactionLineClear(window.player, sprite),
        onScreen: isWorldPointOnScreen(sprite.x, sprite.y),
        state: {
            hostile,
            ko,
            hasTalked: !!npc?.hasTalked,
            influence: npc?.influence ?? null,
            currentKnot: npc?.currentKnot ?? null
        }
    };
}

/**
 * Scan every loaded room for interactables, nearest first.
 *
 * @param {number} radius  World-pixel cutoff. Defaults to 6 tiles, which
 *                         comfortably covers the current room without
 *                         dumping the whole level into the snapshot.
 */
export function scanNearby(radius = TILE_SIZE * 6, limit = 25) {
    const p = window.player;
    const rooms = window.rooms || {};
    if (!p) return [];

    const m = interactionMeasurePoint(p);
    const out = [];
    Object.entries(rooms).forEach(([roomId, room]) => {
        if (!room) return;
        // A previewed (dormant) room is not part of the world the player can reach yet
        if (window.roomDormancy?.isDormant?.(roomId)) return;

        if (room.objects) {
            Object.values(room.objects).forEach(obj => {
                if (!obj?.active || !obj.interactable || !obj.visible) return;
                out.push(describeObject(obj, roomId, p.x, p.y, m.x, m.y));
            });
        }
        if (room.doorSprites) {
            Object.values(room.doorSprites).forEach(door => {
                if (!door?.active || !door.doorProperties) return;
                out.push(describeDoor(door, roomId, p.x, p.y));
            });
        }
        if (room.npcSprites) {
            room.npcSprites.forEach(sprite => {
                if (!sprite?.active || !sprite._isNPC || !sprite.visible) return;
                out.push(describeNPC(sprite, roomId, p.x, p.y, m.x, m.y));
            });
        }
    });

    return out
        .filter(e => e.distance !== null && e.distance <= radius)
        .sort((a, b) => a.distance - b.distance)
        .slice(0, limit);
}

function inventoryState() {
    const items = window.inventory?.items || [];
    return items.map(item => {
        const data = item?.scenarioData || {};
        return {
            id: data.id || item?.objectId || null,
            name: data.name || item?.name || null,
            type: data.type || null
        };
    }).filter(i => i.id || i.name);
}

function objectivesState() {
    const om = window.objectivesManager;
    if (!om?.getAllAims) return { aims: [], activeTasks: [], completedTasks: [] };

    // Scenario data uses aimId / taskId, not id — these are the identifiers
    // TESTING_WALKTHROUGH.md asserts on, so they must survive to the snapshot.
    const aims = om.getAllAims().map(aim => ({
        id: aim.aimId,
        title: aim.title || aim.name || aim.aimId,
        status: aim.status,
        tasks: (aim.tasks || []).map(t => ({
            id: t.taskId,
            title: t.title || t.description || t.taskId,
            status: t.status,
            type: t.type || null,
            optional: !!t.optional
        }))
    }));

    const allTasks = aims.flatMap(a => a.tasks);
    return {
        aims,
        activeTasks: allTasks.filter(t => t.status === 'active' || t.status === 'unlocked').map(t => t.id),
        completedTasks: allTasks.filter(t => t.status === 'completed').map(t => t.id),
        skippedTasks: allTasks.filter(t => t.status === 'skipped').map(t => t.id)
    };
}

/**
 * Global story variables (the flags walkthroughs assert on). Primitives pass through. A plain
 * object or array (the deduction runtime's ded_hint, ded_mark:<id>, ded_fl:<id> records) is
 * copied as JSON, so a walkthrough reads `.hinted` or `.mark` rather than the string
 * "[object Object]" (L7 live run 2, 3 Dec: the game had saved the object correctly; only this
 * display flattened it). Anything JSON cannot carry (a cycle, a function) is stringified so a
 * stray value can never break the bridge boundary.
 */
export function globalsState(globals = window.gameState?.globalVariables || {}) {
    const out = {};
    Object.entries(globals).forEach(([k, v]) => {
        if (v === null || ['string', 'number', 'boolean'].includes(typeof v)) { out[k] = v; return; }
        try {
            const json = (typeof v === 'object') ? JSON.stringify(v) : undefined;
            out[k] = json === undefined ? String(v) : JSON.parse(json);
        } catch (e) {
            out[k] = String(v);
        }
    });
    return out;
}

/**
 * The active minigame, if any. While this is non-null the engine has disabled
 * main-scene keyboard and mouse input (see MinigameFramework.startMinigame),
 * so moveTo/interact/pressKey on the main bridge will do nothing — the agent
 * must drive __test.minigame instead.
 */
export { interactionMenuState };

export function activeMinigameSummary() {
    const fw = window.MinigameFramework;
    const mg = fw?.currentMinigame;
    if (!mg) return null;

    // Recover the registry key this instance was started under.
    let id = null;
    for (const [key, Cls] of Object.entries(fw.registeredScenes || {})) {
        if (mg instanceof Cls) { id = key; break; }
    }
    return {
        id: id || mg.constructor.name,
        type: mg.constructor.name,
        title: mg.params?.title || null,
        isActive: !!mg.gameState?.isActive
    };
}

/** The consolidated one-call snapshot. */
/**
 * Solve for a spot to stand so the GAME's own range check passes.
 *
 * Standing as close as possible is the wrong instinct here. The engine
 * measures from a point offset up to 45px (diagonals) in the facing
 * direction, so for a target only a few px away the measure point sails
 * straight past it. The engine now takes the smaller of the offset and plain
 * distances so this no longer refuses the interaction, but the offset still
 * governs the extended-reach case, so predict the engine's verdict rather
 * than assuming plain distance.
 *
 * Rather than reasoning about it, search: ring candidate positions around
 * the target, run each through the same maths the engine will, and keep the
 * ones that actually pass with margin, nearest to where the player already
 * stands. Returns null if nothing passes (caller should report, not guess).
 */
export function engineInteractDistance(targetX, targetY) {
    const p = window.player;
    if (!p) return null;
    const m = interactionMeasurePoint(p);
    return Math.min(dist(m.x, m.y, targetX, targetY), dist(p.x, p.y, targetX, targetY));
}

/**
 * Positions of every other interactable that competes for selection.
 *
 * The engine picks what to interact with in two stages: it selects the nearest
 * candidate by PLAIN centre distance, then range-checks that one candidate with
 * the facing offset applied. So a standing point that satisfies the range check
 * is useless if some other object is plainly nearer — the engine will never
 * offer the target in the first place. Callers must therefore avoid such points,
 * not merely points out of range.
 */
function competingInteractables(targetX, targetY) {
    const out = [];
    const seen = (window.__test && window.__test.getState) ? window.__test.getState().nearby : [];
    for (const e of seen) {
        if (typeof e.x !== 'number' || typeof e.y !== 'number') continue;
        if (Math.abs(e.x - targetX) < 0.5 && Math.abs(e.y - targetY) < 0.5) continue; // the target itself
        out.push({ x: e.x, y: e.y, sprite: objectSpriteById(e.id) });
    }
    return out;
}

/** The live scenario-object sprite for an entity id (null for NPCs and doors). */
function objectSpriteById(id) {
    if (!id) return null;
    for (const room of Object.values(window.rooms || {})) {
        for (const s of Object.values(room.objects || {})) {
            if (s && (s.scenarioData?.id === id || s.objectId === id)) return s;
        }
    }
    return null;
}

/** x the engine measures to for a rival: its nearest span point, as reachX does. */
function rivalX(o, fromX) {
    return o.sprite ? reachX(o.sprite, fromX) : o.x;
}

/** y the engine measures to for a rival: its nearest span point if wall-mounted, as reachY does. */
function rivalY(o, fromY) {
    return o.sprite ? reachY(o.sprite, fromY) : o.y;
}

export function solveStandingPoint(targetX, targetY, fromX, fromY, feetOffset = null, target = null) {
    // With the target sprite, a stand point must also have no wall between the
    // player's feet there and the target (interactionLineClear's own test), or the
    // game refuses the interaction: sis02's back-wall panel was approached from
    // the room behind its wall. Rejected points fall through to the floor ones.
    const wallOk = (px, py) => !target || !feetOffset
        || wallClearFrom({ x: px + feetOffset.x, y: py + feetOffset.y }, target);
    // With feetOffset (feet minus sprite centre), only consider spots where the
    // feet would stand on a walkable cell of the engine's pathfinding grid: a
    // spot whose feet are inside a desk can't be reached, and walking at it
    // stops wherever the desk does. Falls back to the unfiltered search.
    if (feetOffset) {
        const pm = window.pathfindingManager;
        const g = pm && pm.worldGrid, B = pm && pm.worldGridBounds;
        if (g && B) {
            const ok = (px, py) => {
                const cx = Math.floor((px + feetOffset.x - B.minX) / B.step);
                const cy = Math.floor((py + feetOffset.y - B.minY) / B.step);
                return !!(g[cy] && g[cy][cx] === 0);
            };
            const floorOk = (px, py) => ok(px, py) && wallOk(px, py);
            const found = solveStandingPointWhere(targetX, targetY, fromX, fromY, floorOk, target, 0.625, feetOffset)
                // Nothing walkable within the comfortable margin (a wall object
                // behind a desk): take a walkable, wall-clear spot nearer the edge of
                // range rather than an unwalkable one, which the click never reaches
                || solveStandingPointWhere(targetX, targetY, fromX, fromY, floorOk, target, 0.9, feetOffset);
            if (found) return found;
        }
    }
    return solveStandingPointWhere(targetX, targetY, fromX, fromY, wallOk, target, 0.625, feetOffset);
}

function solveStandingPointWhere(targetX, targetY, fromX, fromY, standable, target = null, margin = 0.625, feetOffset = null) {
    // Aim well inside range, not on the boundary. 20px, not 24: the solved
    // spot is reached by a click, and click-to-move stops up to
    // ARRIVAL_THRESHOLD (8px) short of its target along the approach, so the
    // sprite lands 6-8px further out than aimed (measured: 24px aims landed at
    // 29-31px, and some past the 32px range).
    const MARGIN = margin;
    const rivals = competingInteractables(targetX, targetY);
    let best = null;
    let bestCost = Infinity;
    let bestIgnoringRivals = null;
    let bestCostIgnoringRivals = Infinity;
    // Ring centres: the sprite's top-left, plus points along a wide target's span,
    // so stand points under its right half are sampled (reach runs to the nearest
    // part, interaction-reach.js). Capped at 12 centres for a very wide object.
    const centres = [targetX];
    const w = target ? (target.displayWidth ?? target.width ?? 0) : 0;
    if (w > 16) {
        const left = target.x - (target.originX ?? 0.5) * w;
        const n = Math.min(12, Math.ceil(w / 16));
        for (let i = 0; i <= n; i++) {
            const cx = reachX(target, left + (w * i) / n);
            if (!centres.includes(cx)) centres.push(cx);
        }
    }
    // The same for a tall target: reachY measures to the nearest part of its
    // height, so the rings are centred on a grid of points down the sprite (every x centre
    // against every y centre), not round the top edge only. Doors and NPCs keep the top edge (reachY returns sprite.y).
    const centresY = [targetY];
    const h = target && target.scenarioData && !target._isNPC && !target.doorProperties
        ? (target.displayHeight ?? target.height ?? 0) : 0;   // a short prop adds nothing: reachY keeps its top edge
    if (h >= TALL_PROP_PX || (h > 0 && target.scenarioData?.wallMounted === true)) {   // the same rule as reachY (tall, or opted in by wallMounted); any other prop keeps its top edge
        const top = target.y - (target.originY ?? 0.5) * h;
        const n = Math.min(6, Math.ceil(h / 16));
        for (let i = 0; i <= n; i++) {
            const cy = top + (h * i) / n;
            if (!centresY.some(v => Math.abs(v - cy) < 0.5)) centresY.push(cy);
        }
    }
    // Cap the grid of centres (x times y) so a wide, tall target cannot cost thousands of
    // standable() calls per pass; thin both axes evenly (always keeping the first).
    const MAX_CENTRES = 24;
    const thin = (arr, keep) => arr.length <= keep ? arr
        : Array.from({ length: keep }, (_, i) => arr[Math.round(i * (arr.length - 1) / (keep - 1))]);
    while (centres.length * centresY.length > MAX_CENTRES) {
        if (centres.length >= centresY.length) centres.splice(0, centres.length, ...thin(centres, centres.length - 1));
        else centresY.splice(0, centresY.length, ...thin(centresY, centresY.length - 1));
    }
    for (const centreX of centres)
    for (const centreY of centresY)
    for (let r = 12; r <= 56; r += 4) {
        for (let a = 0; a < 360; a += 15) {
            const rad = a * Math.PI / 180;
            const sx = centreX + Math.cos(rad) * r;
            const sy = centreY + Math.sin(rad) * r;
            if (!standable(sx, sy)) continue;
            // The game faces the player at the target before checking, so
            // predict the direction it will pick, then apply that offset.
            // A click faces from the body to the object's top edge (core/game.js useObjectInReach)
            const dir = quantiseDirection((target ? aimX(target) : targetX) - sx, targetY - sy);
            const off = interactionOffset(dir);
            // Two conditions, and PLAIN distance is the binding one. A click
            // gathers only interactables within plain range; with one it acts
            // directly, with several it raises the disambiguation menu. A target
            // outside plain range is not gathered at all, so it can neither be
            // acted on nor appear in the menu — however good its offset distance
            // looks. The offset measure is then the engine's execution check.
            const tx = target ? reachX(target, sx) : targetX; // nearest part of a wide target
            const ty = target ? reachY(target, sy) : targetY; // and of a tall wall-mounted one
            const plain = dist(sx, sy, tx, ty);
            if (plain > INTERACTION_RANGE * MARGIN) continue;
            const d = Math.min(dist(sx + off.x, sy + off.y, tx, ty), plain);
            if (d > INTERACTION_RANGE * MARGIN) continue;
            const cost = dist(sx, sy, fromX, fromY);
            const point = { x: sx, y: sy, predictedDistance: d, direction: dir };

            // Would the engine even select the target from here? Compare on
            // plain distance, which is the measure its candidate search uses.
            // A rival in another room than these feet is not gathered by the game
            const feetHere = feetOffset ? { x: sx + feetOffset.x, y: sy + feetOffset.y } : null;
            const nearestRival = rivals.reduce(
                (m, o) => (feetHere && o.sprite && !sameRoomFrom(feetHere, o.sprite))
                    ? m : Math.min(m, dist(sx, sy, rivalX(o, sx), rivalY(o, sy))), Infinity);
            point.plainDistance = Math.round(plain * 10) / 10;
            point.nearestRivalDistance = Number.isFinite(nearestRival)
                ? Math.round(nearestRival * 10) / 10 : null;

            // A rival being nearer is not fatal — both are gathered and the menu
            // lists them, so the bridge can choose by name. Prefer uncontested
            // points anyway: fewer moving parts, and no menu to drive.
            if (cost < bestCostIgnoringRivals) {
                bestCostIgnoringRivals = cost;
                bestIgnoringRivals = point;
            }
            if (plain > nearestRival) continue;
            if (cost < bestCost) { bestCost = cost; best = point; }
        }
    }
    if (best) return best;
    // Nowhere in range makes the target the nearest candidate. Return the best
    // in-range point anyway, flagged, so the caller can report *why* a direct
    // interact will open the wrong thing rather than silently failing.
    // Contested but in range: the menu is the route, not a failure.
    if (bestIgnoringRivals) {
        return { ...bestIgnoringRivals, contested: true, viaMenu: true };
    }
    return null;
}

/** The 8-way direction the game will snap to when facing (dx, dy). */
function quantiseDirection(dx, dy) {
    let a = Math.atan2(dy, dx) * 180 / Math.PI;
    a = (a + 360) % 360;
    const names = ['right', 'down-right', 'down', 'down-left', 'left', 'up-left', 'up', 'up-right'];
    return names[Math.round(a / 45) % 8];
}

/** Offset table from getInteractionDistance() (interactions.js). */
function interactionOffset(direction) {
    const HALF = 32, QUARTER = 16;
    switch (direction) {
        case 'up':         return { x: 0, y: -HALF };
        case 'down':       return { x: 0, y: QUARTER };
        case 'left':       return { x: -QUARTER, y: 0 };
        case 'right':      return { x: QUARTER, y: 0 };
        case 'up-left':    return { x: -HALF, y: -HALF };
        case 'up-right':   return { x: HALF, y: -HALF };
        case 'down-left':  return { x: -QUARTER, y: QUARTER };
        case 'down-right': return { x: QUARTER, y: QUARTER };
        default:           return { x: 0, y: 0 };
    }
}

// `radius` is in PIXELS (default 6 tiles = 192 px; a tile is 32 px). A caller who passes 20 or 60
// thinking in tiles gets an empty scan, so `radiusTiles` is the unambiguous spelling.
export function getState({ radius, radiusTiles, limit } = {}) {
    if (radius === undefined && radiusTiles !== undefined) radius = radiusTiles * TILE_SIZE;
    const mg = activeMinigameSummary();
    return {
        ready: !!window.player && !!window.game,
        scenario: window.gameScenario?.id || window.breakEscapeConfig?.missionId || null,
        // When a minigame owns the screen, the main-world action set does not
        // apply. Agents should branch on this field first.
        activeMinigame: mg,
        // DOM UI on top of the canvas (tutorial prompt, modals). While this is
        // non-null, main-world pointer actions cannot reach the game.
        // The session-resume overlay covers everything, a minigame included (the
        // world loads under it and an opening briefing can open there, paused), so
        // it is reported even while a minigame is active.
        // The ending question also sits over a chat, so it is reported with one open.
        blockingUi: (mg && !sessionOverlayShowing()) ? (endingCheckOverlayUi() || gameConfirmOverlayUi()) : detectBlockingUi(),
        // Non-null once the end-of-mission credits overlay is up. Treat it as
        // "stop playing", never as something to wait out or dismiss -- and
        // confirm the actual outcome against the server's game record.
        missionEnd: missionEndState(),
        // The disambiguation menu the game shows when a tap lands near several
        // in-reach things. It consumes the next click, so an agent must pick
        // from it rather than clicking the world again.
        interactionMenu: interactionMenuState(),
        player: playerState(),
        room: currentRoomId(),
        nearby: mg ? [] : scanNearby(radius, limit),
        // nearby is empty while a minigame owns the screen (a notes/bag view left open reads as
        // "no objects here"); say why, and which radius (px) was used.
        ...(mg ? { nearbyHidden: 'minigame-open' } : { nearbyRadiusPx: radius === undefined ? TILE_SIZE * 6 : radius }),
        // Dialogue lives inside the person-chat minigame; surfaced at the top
        // level too because it is the single most common thing to act on.
        dialogue: window.__test?.minigame?.getState?.()?.dialogue ?? null,
        inventory: inventoryState(),
        objectives: objectivesState(),
        globals: globalsState(),
        // Globals carried in from earlier missions, with where each came from
        // ({ name: { from, var|completed, found, sourceGameId } }; CARRY_OVER_PLAN.md).
        importedGlobals: JSON.parse(JSON.stringify(window.gameScenario?.importedGlobals || {}))
    };
}

/**
 * The entity the engine would pick right now, by the plain centre distance its
 * candidate search uses. Not necessarily the one that looks nearest in
 * `interactDistance`, which is the post-facing measure used only to range-check
 * the winner. Returns null when nothing is in contention.
 */
export function plainNearestEntity() {
    const p = window.player;
    if (!p || !window.__test || !window.__test.getState) return null;
    let best = null;
    let bestD = Infinity;
    for (const e of window.__test.getState().nearby) {
        if (typeof e.x !== 'number' || typeof e.y !== 'number') continue;
        const rival = { x: e.x, y: e.y, sprite: objectSpriteById(e.id) };
        const d = dist(p.x, p.y, rivalX(rival, p.x), rivalY(rival, p.y));
        if (d < bestD) { bestD = d; best = { id: e.id, name: e.name, distance: Math.round(d * 10) / 10 }; }
    }
    return best;
}

/**
 * Everything interactable in a room, whatever the distance.
 *
 * `nearby` is deliberately radius-limited so one decision costs few tokens, but
 * that makes it useless for finding things: standing at a doorway you see
 * chairs and no desk, and conclude the object you want does not exist. This
 * lists a whole room so a caller can pick a target id and moveToNear it.
 * Defaults to the room the player is in.
 */
/**
 * Every doorway out of a room, from the room's connections and the engine's
 * door-placement function, whether or not the door sprite still exists.
 *
 * Opening a door destroys its sprite on both sides (doors.js openDoor and
 * removeMatchingDoorSprite), so anything that finds doorways by looking for
 * door sprites loses them once they are opened: the `enter` command used to
 * fail with `no-known-doorway` on every return trip for exactly that reason.
 *
 * `gap` is the opening the player's feet collider has to pass through:
 * - E/W doors: wall tile removed over door.y ± 16, with 8px collision bars
 *   centred on its top and bottom faces (collision.js), leaving door.y ± 12.
 * - N/S doors: one wall tile removed, door.x ± 16.
 * The feet collider is 18x10, so its centre has to be within the gap less
 * half the body (±7 for side doors, ±7 for N/S doors).
 */
export function doorways(roomId = null) {
    const id = roomId || currentRoomId();
    const scenarioRoom = window.gameScenario?.rooms?.[id];
    const position = window.roomPositions?.[id];
    const dims = window.roomDimensions?.[id];
    if (!scenarioRoom || !position || !dims) return [];
    const positions = calculateDoorPositionsForRoom(
        id, position, dims, scenarioRoom.connections || {},
        window.roomPositions || {}, window.roomDimensions || {}, window.gameScenario
    );
    const sprites = Object.values(window.rooms?.[id]?.doorSprites || {});
    const doorList = positions.map(d => {
        const side = d.direction === 'east' || d.direction === 'west';
        const sprite = sprites.find(s => s?.active && s.doorProperties
            && s.doorProperties.connectedRoom === d.connectedRoom
            && s.doorProperties.direction === d.direction);
        const props = sprite?.doorProperties || null;
        return {
            from: id,
            to: d.connectedRoom,
            id: `door:${id}->${d.connectedRoom}`,
            direction: d.direction,
            x: d.x,
            y: d.y,
            gap: side
                ? { axis: 'y', min: d.y - 12, max: d.y + 12, feetMin: d.y - 7, feetMax: d.y + 7 }
                : { axis: 'x', min: d.x - 16, max: d.x + 16, feetMin: d.x - 7, feetMax: d.x + 7 },
            // No sprite = opened at some point (from either side); the gap is clear.
            sprite: props
                ? { present: true, open: !!props.open, locked: !!props.locked, lockType: props.lockType || null }
                : { present: false, open: true, locked: false }
        };
    });
    return doorList.concat(joinWays(id, position, dims));
}

/**
 * The outdoor open joins of a room as doorways (no sprite, always open): `enter` walks across them like
 * a door. The point sits on the room's edge at the middle of the shared span; the gap is the whole span.
 */
function joinWays(id, position, dims) {
    let joins = [];
    try { joins = window.outdoorRooms?.joinsOf?.(id) || []; } catch (e) { return []; }
    const w = dims.widthPx ?? dims.widthTiles * 32, h = dims.heightPx ?? dims.heightTiles * 32;
    return joins.map(j => {
        const mid = (j.span.from + j.span.to) / 2;
        const ns = j.side === 'north' || j.side === 'south';
        const x = ns ? mid : (j.side === 'east' ? position.x + w : position.x);
        const y = ns ? (j.side === 'north' ? position.y + 32 : position.y + h - 32) : mid;
        return {
            from: id, to: j.to, id: `join:${id}->${j.to}`, direction: j.side, x, y, join: true,
            gap: { axis: ns ? 'x' : 'y', min: j.span.from, max: j.span.to, feetMin: j.span.from + 9, feetMax: j.span.to - 9 },
            sprite: { present: false, open: true, locked: false }
        };
    });
}

export function roomContents(roomId = null) {
    const p = window.player;
    const rooms = window.rooms || {};
    const id = roomId || currentRoomId();
    if (!p || !id) return { ok: false, reason: 'no-room' };
    const room = rooms[id];
    if (!room) return { ok: false, reason: `unknown-room:${id}`, known: Object.keys(rooms) };

    const m = interactionMeasurePoint(p);
    const objects = [];
    const doors = [];
    const npcs = [];
    if (room.objects) {
        Object.values(room.objects).forEach(obj => {
            if (!obj?.active || !obj.interactable) return;
            const d = describeObject(obj, id, p.x, p.y, m.x, m.y);
            // Hidden objects are real content the player cannot see yet; say so
            // rather than omitting them, so a missing item can be told apart
            // from an item that is merely not revealed.
            d.visible = !!obj.visible;
            objects.push(d);
        });
    }
    if (room.doorSprites) {
        Object.values(room.doorSprites).forEach(door => {
            if (!door?.active || !door.doorProperties) return;
            doors.push(describeDoor(door, id, p.x, p.y));
        });
    }
    if (room.npcSprites) {
        room.npcSprites.forEach(sprite => {
            if (!sprite?.active || !sprite._isNPC) return;
            const d = describeNPC(sprite, id, p.x, p.y, m.x, m.y);
            d.visible = !!sprite.visible;
            npcs.push(d);
        });
    }
    const trim = (e) => ({
        id: e.id, name: e.name, kind: e.kind, x: e.x, y: e.y,
        distance: e.distance, inRange: e.inRange, visible: e.visible,
        locked: e.state ? e.state.locked : undefined
    });
    return {
        ok: true, room: id,
        player: { x: Math.round(p.x), y: Math.round(p.y) },
        objects: objects.map(trim), doors: doors.map(trim), npcs: npcs.map(trim)
    };
}
