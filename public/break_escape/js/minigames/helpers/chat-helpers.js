/**
 * Shared Chat Minigame Helpers
 * 
 * Common utilities for phone-chat and person-chat minigames:
 * - Game action tag processing (give_item, unlock_door, etc.)
 * - UI notification handling
 * 
 * @module chat-helpers
 */

import { getRoomDisplayName } from '../../utils/room-display-name.js';
import { parsePortraitTag } from '../../utils/portrait-variants.js';
import { hostileTurnMessage } from '../../systems/combat-input.js';

// ui/hud-lanes.js COMPACT_MAX_HEIGHT, copied rather than imported: many tests load this module with
// hand-written import swaps. test/js/hostile-toast-sideways.test.mjs pins the two equal.
export const HOSTILE_TOAST_SHORT_MAX = 500;

/**
 * A short phone held sideways (body.hud-compact, wider than tall, COMPACT_MAX_HEIGHT or less):
 * the chat's own box for "X turns on you" sat over the player there (pi1 stage 4), so the turn
 * goes out as a game toast instead and the lanes place it. Read from the window size and the
 * compact class, never body.hud-fight: the fight has not started when the tag runs.
 */
export function hostileToastAsGameToast(win = (typeof window !== 'undefined' ? window : null),
    doc = (typeof document !== 'undefined' ? document : null)) {
    if (!win || typeof win.showNotification !== 'function') return false;
    if (!doc?.body?.classList?.contains?.('hud-compact')) return false;
    const vw = win.innerWidth;
    const vh = win.innerHeight;
    return Number.isFinite(vw) && Number.isFinite(vh) && vw > vh && vh <= HOSTILE_TOAST_SHORT_MAX;
}

/** Whether a choice's own tags (ink tags inside its brackets) include `ending_check`. */
export function choiceAsksEnding(tags) {
    return Array.isArray(tags) && tags.some((t) => String(t ?? '').split(':')[0].trim().toLowerCase() === 'ending_check');
}

/**
 * Whether the choice's ending check is the early kind, `#ending_check:early`: asked at a
 * story's last-chance beat before the ending itself, so it never commits the ending (hostiles
 * in a fight still to come keep fighting). "End the mission now" only records the agreement.
 */
export function choiceAsksEndingEarly(tags) {
    return Array.isArray(tags) && tags.some((t) => {
        const [name, param] = String(t ?? '').split(':').map((s) => s.trim().toLowerCase());
        return name === 'ending_check' && param === 'early';
    });
}

/**
 * The end-of-mission check for a choice, asked before the choice is taken (person chat and
 * phone chat handleChoice). A choice tagged inside its brackets,
 * `+ [Walk me through it. #ending_check]`, asks when optional objectives are open: "End the
 * mission now" resolves true and the caller takes the choice as normal; "Keep going" resolves
 * 'kept' and the caller takes nothing, so ink does not move. A text thread keeps the same
 * choices on screen; a phone ringer call hangs up and closes the phone (phone-chat handleChoice),
 * and the hub's choice rings it again. Resolves true at once when the choice has no such tag, nothing is open or the
 * module is not loaded. Resolves false at once, asking nothing, while the question is already
 * up for another trigger. A tag after the brackets keeps its old meaning (processGameActionTags).
 *
 * `visit` is the chat's own Set of task ids the player has already answered "Keep going" for in this
 * visit (one conversation, thread or connected call; the caller resets it when a new one opens). When
 * every open optional objective is in it, the question is not asked again: the repeat click is taken
 * as the agreement, so it is recorded like "End the mission now" (checker.confirmOpen) and committed
 * unless the tag is early. A question about blocking required work is never skipped.
 *
 * @param {Array} tags  the choice's ink tags
 * @param {Object} [checker]  window.endingCheck (a test seam)
 * @param {Set<string>|null} [visit]  task ids already kept this visit, or null to ask every time
 */
export async function confirmEndingBeforeChoice(tags, checker = (typeof window !== 'undefined' ? window.endingCheck : null), visit = null) {
    if (!choiceAsksEnding(tags) || typeof checker?.confirm !== 'function') return true;
    const early = choiceAsksEndingEarly(tags);
    // The question is already up for another trigger (the credits, a mapped global): its
    // answer is not this choice's, so take nothing; the player clicks the choice again
    if (typeof checker.isAsking === 'function' && checker.isAsking()) {
        checker.nudge?.();
        return false;
    }
    if (typeof checker.needsAnswer === 'function' && !checker.needsAnswer()) {
        // Nothing to ask: the choice that starts the debrief goes ahead, so the ending is committed.
        // Phone chat reaches this; person chat commits the same way itself (commitIfNoQuestion in
        // _askEndingBeforeChoice) because it skips this call when nothing is open. An early ask
        // is not the ending, so it commits nothing.
        if (!early) checker.commit?.('choice');
        return true;
    }
    // Once per visit: `visit` is the chat's own Set of task ids the player already answered "Keep going"
    // for. Asked again only when an objective is open that the player has not been told about this visit
    // (m10 R2-m5: "Go on, then" and "Step away" both warned). A question about blocking required work
    // is informational and never skipped.
    const q = visit && typeof checker.questionIds === 'function' ? checker.questionIds() : null;
    if (q && !q.blocked && q.ids.length > 0 && q.ids.every((id) => visit.has(id))) {
        // The deliberate repeat click is the agreement, recorded as "End the mission now" records it
        // (the same __ending_confirmed write), so the credits and a concluding aim do not ask again.
        checker.confirmOpen?.();
        if (!early) checker.commit?.('choice');
        return true;
    }
    const endNow = !!(await checker.confirm(early ? { reason: 'choice-early', commit: false } : { reason: 'choice' }));
    if (!endNow && q && !q.blocked) q.ids.forEach((id) => visit.add(id));
    return endNow;
}

/**
 * Hold a chat's choice buttons while the ending question is up: hidden, inert and marked
 * (aria-disabled, class ending-asking), so the warning never sits over a live menu. Restored the
 * moment the question is answered, either way. `box` is the choices container.
 */
export function holdChoicesWhileAsking(box, on) {
    if (!box) return;
    if (on) {
        box.setAttribute('aria-disabled', 'true');
        box.classList.add('ending-asking');
        box.style.pointerEvents = 'none';
        box.style.visibility = 'hidden';
    } else {
        box.removeAttribute('aria-disabled');
        box.classList.remove('ending-asking');
        box.style.pointerEvents = '';
        box.style.visibility = '';
        box.choiceTaps?.uncovered();
    }
}

const DOUBLE_TAP_MS = 500;      // Two presses this close together, in one place, are one gesture
const DOUBLE_TAP_PX = 48;
const UNSEEN_CHOICES_MS = 250;  // Nobody reads a reply this fast: the press was for what stood there before
const UNSEEN_CHOICES_TOUCH_MS = 500;   // A finger already on its way down takes longer to stop
// On the very spot Skip has just left, a late press is still for Skip. Raise or lower these two if players complain.
const OLD_SPOT_MS = 500;        // Mouse
const OLD_SPOT_TOUCH_MS = 1000; // Finger or pen
const OLD_SPOT_SLOP_PX = 8;
const HABIT_GAP_MS = 900;       // Taps on the lines to hurry them on, one after another
const HABIT_CAP_MS = 1500;      // ...and runs of quick taps, are ignored no longer than this after the replies appear
// What a press can land on that is not the lines. The phone's Skip slot is a span whose tap area
// reaches past its button; the two "more below" cues are divs that scroll when tapped
const NOT_LINES = 'button, a[href], input, select, textarea, [role="button"], .phone-skip-slot, .choices-more-cue, .thread-more-cue';

/**
 * Tells a tap meant for a reply from one meant for whatever the replies replaced. Skip sits where
 * the replies appear, so a double tap on it, or a tap just as a line runs on by itself, landed on a
 * reply the player had not seen. Times are milliseconds on one clock (event.timeStamp).
 * `spot` is where Skip is drawn now (null when it is not), `oldSpot` where it was as these replies came.
 * A run of taps on the lines (not on a control) carries on onto the replies for a moment: habit.
 */
export class ChoiceTapGuard {
    constructor() {
        this.shownAt = -Infinity;
        this.drawnAt = -Infinity;   // As shownAt, but not moved on by uncovered(): no Skip stood there then
        this.shownText = '';
        this.last = null;
        this.spot = null;
        this.oldSpot = null;
    }

    /** The replies on screen now. The same set drawn again (a phone refresh) keeps its first time. */
    choicesNow(texts, at) {
        const key = (texts || []).join('\n');
        if (key === this.shownText) return;
        this.shownText = key;
        if (!key) return;
        this.shownAt = this.drawnAt = at;
        this.oldSpot = this.spot;
    }

    /** Something that covered the replies has gone: they count as shown from now. */
    uncovered(at = performance.now()) {
        if (this.shownText) this.shownAt = at;
    }

    /**
     * `outside`: the press landed on something over the chat (a question box, a call panel), not on the chat.
     * `touch`, `pen`: a finger, a pen; neither is a mouse. `lines`: it landed on the chat itself, not on a reply,
     * Skip or any other control. `control`: a control that is not a reply, which ends a run of taps.
     */
    press(x, y, at, outside = false, { touch = false, pen = false, lines = false, control = false } = {}) {
        const before = this.last;
        const near = !!before && Math.hypot(x - before.x, y - before.y) <= DOUBLE_TAP_PX;
        const sameGesture = near && at - before.at < DOUBLE_TAP_MS;
        // A third and fourth quick tap belong to the gesture too, but not for ever: a player who keeps
        // tapping a reply gets it HABIT_CAP_MS after the replies appeared (or after the press over them)
        const starts = sameGesture && (before.at < this.shownAt || before.outside);
        const from = starts ? Math.max(before.at, this.shownAt) : before?.from;
        const carriesOn = starts || (sameGesture && before.carriesOn && at < from + HABIT_CAP_MS);
        const habit = near && !control && (before.habit || (before.lines && before.at < this.shownAt))
            && at - before.at < HABIT_GAP_MS && at < this.shownAt + HABIT_CAP_MS;
        const spot = this.oldSpot;
        const onOldSpot = !!spot && at - this.drawnAt < (touch || pen ? OLD_SPOT_TOUCH_MS : OLD_SPOT_MS)
            && x >= spot.left - OLD_SPOT_SLOP_PX && x <= spot.right + OLD_SPOT_SLOP_PX
            && y >= spot.top - OLD_SPOT_SLOP_PX && y <= spot.bottom + OLD_SPOT_SLOP_PX;
        this.last = { x, y, at, outside, carriesOn, from, touch, lines, habit, onOldSpot };
    }

    /** Was the last press made for something other than the replies now showing? */
    isStray() {
        const p = this.last;
        const unseen = p?.touch ? UNSEEN_CHOICES_TOUCH_MS : UNSEEN_CHOICES_MS;
        return !!p && (p.carriesOn || p.habit || p.onOldSpot || p.at < this.shownAt + unseen);
    }
}

/**
 * Drop stray taps on a chat's replies. Keyboard and scripted clicks (detail 0) always pass.
 * `box` is the choices container inside the scene's container; the guard is kept on it as
 * `choiceTaps`, for whatever covers and uncovers the replies. Presses are watched on the whole page:
 * the ending question sits outside the chat, over the replies.
 * `replaced` is the control hidden while the replies are up, in whose place they can appear.
 */
export function guardChoiceTaps(scene, box, buttonSelector, replaced = null) {
    if (!box || !scene?.container || typeof MutationObserver === 'undefined') return null;
    const guard = new ChoiceTapGuard();
    const read = () => guard.choicesNow(
        Array.from(box.querySelectorAll(buttonSelector), b => b.textContent), performance.now());
    read();
    new MutationObserver(read).observe(box, { childList: true });
    // Where the player last saw it. Read as it moves, not as the replies arrive: by then the new line
    // has moved it to a place that was never drawn. Hidden, it has no size and no spot; the observer
    // says so only after the replies that hid it have taken the spot over.
    const noteSpot = () => {
        const r = replaced?.getBoundingClientRect?.();
        const drawn = r?.width > 0 && r.height > 0 && globalThis.getComputedStyle?.(replaced).visibility !== 'hidden';
        guard.spot = drawn ? r : null;
    };
    if (replaced && typeof ResizeObserver === 'function') {
        const seen = new ResizeObserver(noteSpot);
        for (let el = replaced; el && el !== scene.container; el = el.parentElement) seen.observe(el);
        // A scroll moves it, and a chat held back until its first line is shown reveals it, with no change of size
        scene.addEventListener(scene.container, 'scroll', noteSpot, { capture: true, passive: true });
        new MutationObserver(noteSpot).observe(scene.container, { attributes: true, attributeFilter: ['class'] });
    }
    scene.addEventListener(document, 'pointerdown', (e) => {
        const now = performance.now();
        // The stamp is when the finger landed, before any wait for a busy page; some engines stamp epoch time
        const stamped = Math.abs(now - e.timeStamp) < 60000;
        noteSpot();
        const outside = !scene.container.contains(e.target);
        const onControl = !!e.target?.closest?.(NOT_LINES);
        const onReply = !!e.target?.closest?.(buttonSelector) && box.contains(e.target);
        guard.press(e.clientX, e.clientY, stamped ? e.timeStamp : now, outside, {
            touch: e.pointerType === 'touch',
            pen: e.pointerType === 'pen',
            lines: !outside && !onControl,
            control: onControl && !onReply
        });
    }, { capture: true });
    const strayOn = (e) => !!e.target?.closest?.(buttonSelector) && box.contains(e.target) && guard.isStray();
    scene.addEventListener(scene.container, 'click', (e) => {
        if (!(e.detail > 0) || !strayOn(e)) return;
        e.preventDefault();
        e.stopPropagation();
    }, { capture: true });
    // Nor does it leave the reply focused, which draws it as picked. A tap sends mousedown too; its
    // touchend is left alone, or Phaser never sees the finger lift.
    scene.addEventListener(scene.container, 'mousedown', (e) => {
        if (e.cancelable && strayOn(e)) e.preventDefault();
    }, { capture: true });
    box.choiceTaps = guard;
    return guard;
}

// npcId -> the running #quest tag's own promise (its pq_<s>_refused write included). A reopened chat whose
// hand-in request has gone waits on it before it reads the next line (person-chat-minigame startConversation).
const questTagsPending = new Map();
/** The running #quest tag's promise for this NPC (resolves to doQuest's result), or null when none is running. */
export function questTagPending(npcId) {
    return (npcId && questTagsPending.get(npcId)) || null;
}

/**
 * Process game action tags from Ink story
 * Tags format: # unlock_door:ceo, # give_item:keycard|CEO Keycard, etc.
 * Filters out speaker tags (player, npc, speaker:player, speaker:npc)
 * 
 * @param {Array<string>} tags - Array of tag strings from Ink story
 * @param {Object} ui - UI controller with showNotification method
 * @param {Object} [options] - { engine, npcId, runId }: the calling story's InkEngine
 *   and NPC, used only by the social influence tags (default: the open chat's
 *   engine when it belongs to window.currentConversationNPCId)
 * @returns {Array<Object>} Array of processing results for each tag
 */
export async function processGameActionTags(tags, ui, options = {}) {
    // `# gesture:<name>`: presentation only. The UI plays it with the next NPC line it shows
    // (before any await below, so a give_item round trip does not delay it).
    // (Same pattern as gestureTags in person-chat/gesture-timeline.js; inline so the node test
    // harnesses that copy this file need no new module.)
    for (const t of tags || []) {
        const m = /^\s*gesture\s*:\s*([a-z0-9_-]+)\s*$/i.exec(String(t));
        if (m) ui?.queueGesture?.(m[1].toLowerCase());
    }
    if (!window.NPCGameBridge) {
        console.warn('⚠️ NPCGameBridge not available, skipping tag processing');
        return [];
    }
    
    if (!tags || tags.length === 0) {
        return [];
    }
    
    // Filter out speaker tags - only process action tags
    const actionTags = tags.filter(tag => {
        const action = tag.split(':')[0].trim().toLowerCase();
        return action !== 'player' && 
               action !== 'npc' && 
               action !== 'speaker' &&
               action !== 'delivery' && // a voice note for the line (tts-delivery.js)
               action !== 'gesture' && // portrait body movement (gesture-timeline.js)
               action !== 'kind' && // a choice's kind icon (choice-kinds.js), never an action
               !tag.includes('speaker:');
    });
    
    if (actionTags.length === 0) {
        // No action tags to process (all were speaker tags)
        return [];
    }
    
    console.log('🏷️ Processing game action tags:', actionTags);
    
    const results = [];
    const taskWaits = [];   // async task completions raised by complete_task tags (see options.settleTasks)

    for (const tag of actionTags) {
        const trimmedTag = tag.trim();
        
        // Skip empty tags
        if (!trimmedTag) continue;
        
        // Parse action and parameter (format: "action:param" or "action")
        // Split only on FIRST colon to preserve colons in parameters (e.g., set_global:var:value)
        const colonIndex = trimmedTag.indexOf(':');
        const action = colonIndex === -1 ? trimmedTag : trimmedTag.substring(0, colonIndex).trim();
        const param = colonIndex === -1 ? '' : trimmedTag.substring(colonIndex + 1).trim();
        
        let result = { action, param, success: false, message: '' };
        
        try {
            switch (action) {
                // #heard:<id> -- a technique named in this line. The store ignores anything but a
                // plain id, and the server only names ids its registry knows
                case 'heard':
                    window.heardTechniques?.add(param);
                    result.success = !!param;
                    break;

                case 'unlock_door':
                    if (param) {
                        // unlockDoor is now async and calls server for validation
                        // Fire and forget - don't wait for promise to resolve
                        // This allows subsequent tags and choices to be processed
                        window.NPCGameBridge.unlockDoor(param).then(unlockResult => {
                            if (unlockResult.success) {
                                if (ui) ui.showNotification(`Door unlocked: ${getRoomDisplayName(param)}`, 'success');
                                console.log('✅ Door unlock successful:', unlockResult);
                            } else if (unlockResult.secondStepCancelled) {
                                // The second step was cancelled: nothing to show
                                console.log('Door second step cancelled:', unlockResult.roomId);
                            } else {
                                const errorMsg = `Failed to unlock: ${getRoomDisplayName(param)} - ${unlockResult.error || 'Unknown error'}`;
                                if (ui) ui.showNotification(errorMsg, 'warning');
                                console.warn('⚠️ Door unlock failed:', unlockResult);
                            }
                        }).catch(error => {
                            if (error?.body?.reason === 'second_step_cancelled') return;
                            const errorMsg = `Door unlock error: ${error.message}`;
                            if (ui) ui.showNotification(errorMsg, 'error');
                            console.error('⚠️ Door unlock exception:', error);
                        });
                        result.success = true;
                        result.message = `🔓 Door unlock started for: ${param}`;
                    } else {
                        result.message = '⚠️ unlock_door tag missing room parameter';
                        console.warn(result.message);
                    }
                    break;
                    
                case 'give_item':
                    if (param) {
                        const [itemType, itemSelector] = param.split(/[|:]/).map(s => s.trim());
                        const npcId = window.currentConversationNPCId;
                        
                        if (!npcId) {
                            result.message = '⚠️ No NPC context available';
                            console.warn(result.message);
                            break;
                        }
                        
                        // giveItem is async - await it so multiple give_item tags are
                        // processed sequentially, preventing concurrent server writes
                        // that cause SQLite "database busy" errors.
                        result.message = `📦 Receiving: ${itemType}`;
                        const giveResult = await window.NPCGameBridge.giveItem(npcId, itemType, itemSelector || null);
                        if (giveResult.success) {
                            console.log('✅ Item given and server inventory synced:', giveResult);
                            if (ui) ui.showNotification(`Received: ${giveResult.item.name}`, 'success');
                        } else {
                            console.warn('⚠️ Item give failed:', giveResult);
                            // A refused repeat ask: the first give's own toast covers it
                            if (ui && !giveResult.inFlight) ui.showNotification(`${giveResult.error}`, 'warning');
                        }
                        result.success = giveResult.success;
                        if (giveResult.notDelivered) result.notDelivered = true;
                    } else {
                        result.message = '⚠️ give_item requires item type parameter';
                        console.warn(result.message);
                    }
                    break;
                    
                case 'give_npc_inventory_items':
                    const npcId = window.currentConversationNPCId;
                    
                    if (!npcId) {
                        result.message = '⚠️ No NPC context available';
                        console.warn(result.message);
                        break;
                    }
                    
                    // Parse filter types (comma-separated)
                    const filterTypes = param ? param.split(',').map(s => s.trim()).filter(s => s) : null;
                    
                    const showResult = window.NPCGameBridge.showNPCInventory(npcId, filterTypes);
                    if (showResult.success) {
                        result.success = true;
                        result.message = `📦 Opening inventory with ${showResult.itemCount} items`;
                        console.log('✅ NPC inventory opened:', showResult);
                    } else {
                        result.message = `${showResult.error}`;
                        if (ui) ui.showNotification(result.message, 'warning');
                        console.warn('⚠️ Show inventory failed:', showResult);
                    }
                    break;
                    
                case 'set_objective':
                    if (param) {
                        window.NPCGameBridge.setObjective(param);
                        result.success = true;
                        result.message = `New objective: ${param}`;
                        if (ui) ui.showNotification(result.message, 'info');
                    } else {
                        result.message = '⚠️ set_objective tag missing text parameter';
                        console.warn(result.message);
                    }
                    break;
                    
                case 'reveal_secret':
                    if (param) {
                        const [secretId, secretData] = param.split('|').map(s => s.trim());
                        window.NPCGameBridge.revealSecret(secretId, secretData);
                        result.success = true;
                        result.message = `Secret revealed: ${secretId}`;
                        if (ui) ui.showNotification(result.message, 'info');
                    } else {
                        result.message = '⚠️ reveal_secret tag missing parameter';
                        console.warn(result.message);
                    }
                    break;
                    
                case 'add_note':
                    if (param) {
                        const [title, content] = param.split('|').map(s => s.trim());
                        window.NPCGameBridge.addNote(title, content || '');
                        result.success = true;
                        result.message = `Note added: ${title}`;
                        if (ui) ui.showNotification(result.message, 'info');
                    } else {
                        result.message = '⚠️ add_note tag missing parameter';
                        console.warn(result.message);
                    }
                    break;
                    
                case 'send_email':
                    {
                        // # send_email:<npc>:<knot>[:<seconds>]: an ink contact starts an email thread
                        // (systems/mail-ink.js queuePlainEmail), from any chat.
                        const bits = (param || '').split(':').map((b) => b.trim());
                        if (bits[0] && bits[1]) {
                            try {
                                const mailInk = await import('../../systems/mail-ink.js');
                                const queued = mailInk.queuePlainEmail(window.mailScheduler, window.gameScenario, {
                                    npcId: bits[0], knot: bits[1], delaySeconds: Number(bits[2]) || 0
                                });
                                result.success = !!queued;
                                result.message = queued ? `Email queued from ${bits[0]}` : `⚠️ send_email: ${bits[0]} is not an ink contact`;
                            } catch (e) {
                                result.message = '⚠️ send_email failed';
                                console.warn(result.message, e);
                            }
                        } else {
                            result.message = '⚠️ send_email needs <npc>:<knot>';
                            console.warn(result.message);
                        }
                    }
                    break;

                case 'trigger_minigame':
                    {
                        // # trigger_minigame:<type>[|key=value...]: opens the starter registered
                        // for that object type (systems/ink-minigame-launch.js). In a person-chat
                        // it opens after the line is read and the chat comes back on a normal close.
                        const launch = window.inkMinigameLaunch
                            ? window.inkMinigameLaunch.request(param)
                            : { success: false, message: '⚠️ Minigame launcher not loaded' };
                        result.success = launch.success;
                        result.message = launch.message;
                    }
                    break;

                case 'helpdesk_request':
                    {
                        // # helpdesk_request:<deskId>: opens the request form for that desk (the
                        // `helpdesk_form` starter) with trigger_minigame's timing: once the line
                        // carrying the tag is read, and the chat returns on a normal close, by
                        // which time the result is in the global helpdesk_<deskId>_result for
                        // the next ink line to read. No pcId: this is a request in person.
                        const deskId = (param || '').trim();
                        const known = deskId && typeof window.helpdeskClient?.formFor === 'function'
                            && window.helpdeskClient.formFor(deskId);
                        if (!known) {
                            result.message = `⚠️ helpdesk_request: no desk "${deskId}"; nothing opened`;
                            console.warn(result.message);
                        } else if (!window.inkMinigameLaunch) {
                            result.message = '⚠️ Minigame launcher not loaded';
                            console.warn(result.message);
                        } else {
                            const launch = window.inkMinigameLaunch.request(`helpdesk_form ${JSON.stringify({ deskId })}`);
                            result.success = launch.success;
                            result.message = launch.message;
                        }
                    }
                    break;

                case 'influence_increased':
                    {
                        const npcId = window.currentConversationNPCId;
                        if (npcId && window.npcManager) {
                            const npc = window.npcManager.getNPC(npcId);
                            // A shownName contact is named as the player knows them until the story names them
                            const displayName = (npc?.shownName && window.npcManager.contactShownName?.(npc)) || npc?.displayName || npc?.name || npcId;
                            result.success = true;
                            result.message = `+ Influence: ${displayName}`;
                            if (!hasInfluenceNumber(npcId)) showInfluencePopup(displayName, 'increased');
                            console.log(`✨ Influence increased with ${displayName}`);
                        }
                    }
                    break;
                    
                case 'influence_decreased':
                    {
                        const npcId = window.currentConversationNPCId;
                        if (npcId && window.npcManager) {
                            const npc = window.npcManager.getNPC(npcId);
                            // A shownName contact is named as the player knows them until the story names them
                            const displayName = (npc?.shownName && window.npcManager.contactShownName?.(npc)) || npc?.displayName || npc?.name || npcId;
                            result.success = true;
                            result.message = `- Influence: ${displayName}`;
                            if (!hasInfluenceNumber(npcId)) showInfluencePopup(displayName, 'decreased');
                            console.log(`⚠️ Influence decreased with ${displayName}`);
                        }
                    }
                    break;

                case 'remove_npc':
                    {
                        // Format: #remove_npc  (uses current conversation NPC)
                        //     or: #remove_npc:npc_id  (explicit NPC ID)
                        const removeNpcId = param || window.currentConversationNPCId;
                        if (!removeNpcId) {
                            result.message = '⚠️ remove_npc tag missing NPC ID and no conversation NPC in context';
                            console.warn(result.message);
                            break;
                        }
                        const removeResult = await window.NPCGameBridge.removeNpcFromScene(removeNpcId);
                        result.success = removeResult.success;
                        result.message = removeResult.success
                            ? `🚪 NPC removed from scene: ${removeNpcId}`
                            : `⚠️ ${removeResult.error}`;
                        if (!removeResult.success) {
                            console.warn('⚠️ NPC remove from scene failed:', removeResult);
                        }
                    }
                    break;

                case 'hostile':
                    {
                        const npcId = param || window.currentConversationNPCId;

                        if (!npcId) {
                            result.message = '⚠️ hostile tag missing NPC ID';
                            console.warn(result.message);
                            break;
                        }

                        console.log(`🔴 Processing hostile tag for NPC: ${npcId}`);

                        // Set NPC to hostile state. Only a true return means it turned: a refusal
                        // (a nonCombatant NPC) shows no toast and fires no event
                        if (window.npcHostileSystem) {
                            if (window.npcHostileSystem.setNPCHostile(npcId, true) === true) {
                                result.success = true;
                                const hostileNpc = window.npcManager?.getNPC?.(npcId) || null;
                                result.message = hostileTurnMessage(hostileNpc, npcId);
                                // On a short sideways phone it is a normal game toast (warning, 5 s): it
                                // lives in #notification-container, so closing the chat does not take it
                                // (whole: never cut; dropped if it would come back once they are down)
                                if (hostileToastAsGameToast()) {
                                    window.showNotification(hostileTurnMessage(hostileNpc, npcId, { short: true }), 'warning', '', 5000,
                                        { whole: true, staleIf: () => window.npcHostileSystem?.isNPCKO?.(npcId) === true });
                                } else if (ui) ui.showNotification(result.message, 'warning');

                                // Emit event for other systems
                                if (window.eventDispatcher) {
                                    window.eventDispatcher.emit('npc_became_hostile', { npcId });
                                }
                            } else {
                                console.log(`🕊️ hostile tag for ${npcId} refused (non-combatant or invalid): no toast, no event`);
                            }
                        } else {
                            result.message = '⚠️ Hostile system not initialized';
                            console.warn(result.message);
                            // Event still emitted when no hostile system exists, as before
                            if (window.eventDispatcher) {
                                window.eventDispatcher.emit('npc_became_hostile', { npcId });
                            }
                        }
                    }
                    break;
                case 'transition_to_person_chat':
                    {
                        // Format: transition_to_person_chat:npcId|background|knot
                        // Example: # transition_to_person_chat:closing_debrief_trigger|assets/backgrounds/hq1.png|start
                        const [targetNpcId, background, targetKnot] = param ? param.split('|').map(s => s.trim()) : [];
                        
                        if (!targetNpcId) {
                            result.message = '⚠️ transition_to_person_chat requires npcId parameter';
                            console.warn(result.message);
                            break;
                        }
                        
                        console.log('🔄 Transitioning to person-chat:', { targetNpcId, background, targetKnot });
                        
                        // Close current phone-chat minigame
                        if (window.MinigameFramework && window.MinigameFramework.currentMinigame) {
                            window.MinigameFramework.currentMinigame.complete(false);
                        }
                        
                        // Small delay before starting person-chat
                        setTimeout(() => {
                            if (window.MinigameFramework) {
                                window.MinigameFramework.startMinigame('person-chat', {
                                    npcId: targetNpcId,
                                    background: background || null,
                                    startKnot: targetKnot || null
                                });
                            }
                        }, 100);
                        
                        result.success = true;
                        result.message = `🔄 Transitioning to person-chat with ${targetNpcId}`;
                    }
                    break;
                    
                case 'clone_keycard':
                    // Parameter is the card_id to clone
                    // Look up card data from NPC's rfidCard property
                    const cardId = param;
                    
                    if (!cardId) {
                        result.message = '⚠️ clone_keycard tag missing card ID parameter';
                        console.warn(result.message);
                        break;
                    }

                    // Check if player has RFID cloner
                    const hasCloner = window.inventory.items.some(item =>
                        item && item.scenarioData &&
                        item.scenarioData.type === 'rfid_cloner'
                    );

                    if (!hasCloner) {
                        result.message = 'You need an RFID cloner to clone cards';
                        if (ui) ui.showNotification(result.message, 'warning');
                        break;
                    }

                    // Get NPC and their card data
                    const cloneNpcId = window.currentConversationNPCId;
                    let cardData = null;
                    
                    if (cloneNpcId && window.npcManager) {
                        const npc = window.npcManager.getNPC(cloneNpcId);
                        if (npc?.rfidCard && npc.rfidCard.card_id === cardId) {
                            // Use NPC's rfidCard data
                            cardData = {
                                name: npc.rfidCard.name || cardId,
                                card_id: npc.rfidCard.card_id,
                                rfid_protocol: npc.rfidCard.rfid_protocol || 'EM4100',
                                type: 'keycard'
                            };
                            // Carry the authored RFID fields through so the reader shows the
                            // card's real number. Without them rfid-data.js hashes card_id into
                            // a stand-in number (e.g. Owen's badge read 43730 instead of #4430),
                            // breaking the badge-log cross-check the mission teaches.
                            // darksideMs is the optional per-card Darkside duration (E1).
                            for (const key of ['rfid_hex', 'rfid_facility', 'rfid_card_number', 'rfid_data', 'darksideMs']) {
                                if (npc.rfidCard[key] !== undefined) cardData[key] = npc.rfidCard[key];
                            }
                        }
                    }
                    
                    // Fallback if NPC card not found
                    if (!cardData) {
                        cardData = {
                            name: cardId,
                            card_id: cardId,
                            rfid_protocol: 'EM4100',
                            type: 'keycard'
                        };
                    }

                    // The conversation to return to once the card read closes (MINIMAL CONTEXT!)
                    // Conversation state automatically managed by npcConversationStateManager
                    const cloneReturn = {
                        npcId: window.currentConversationNPCId,
                        type: window.currentConversationMinigameType || 'person-chat'
                    };

                    if (!window.startRFIDMinigame) {
                        result.message = '⚠️ RFID minigame not available';
                        console.warn('startRFIDMinigame not found');
                        break;
                    }

                    // Start RFID minigame in clone mode
                    const openClone = () => {
                        window.pendingConversationReturn = cloneReturn;
                        window.startRFIDMinigame(null, null, {
                            mode: 'clone',
                            cardToClone: cardData,
                            // The copy's source, so a saved copy is recorded on the server
                            // as this NPC's card (access model 4.2)
                            cloneSource: cloneNpcId ? { npc_id: cloneNpcId } : null
                        });
                        console.log('🔐 Started RFID clone minigame for:', cardData.name);
                    };

                    // In a chat the reader opens once the line carrying this tag has been
                    // shown, as #trigger_minigame does (systems/ink-minigame-launch.js);
                    // opening it now replaced the chat and lost that line.
                    if (window.inkMinigameLaunch?.requestChatLaunch) {
                        window.inkMinigameLaunch.requestChatLaunch('rfid-clone', openClone);
                    } else {
                        openClone();
                    }

                    result.success = true;
                    result.message = `📡 Starting card clone: ${cardData.name}`;
                    break;

                // ==========================================
                // Objectives System Tags
                // ==========================================
                
                case 'complete_task':
                    if (param) {
                        const taskId = param;
                        // Emit event for ObjectivesManager to handle
                        if (window.eventDispatcher) {
                            // The listener may add its async completion to `waits`; a caller that asks
                            // (options.settleTasks: a phone line, so the toast is out before the next line)
                            // gets a promise that covers it.
                            const waits = [];
                            window.eventDispatcher.emit('task_completed_by_npc', { taskId, waits });
                            if (options?.settleTasks) taskWaits.push(...waits);
                        }
                        result.success = true;
                        result.message = `📋 Task completed: ${taskId}`;
                        console.log('📋 Task completion tag:', taskId);
                    } else {
                        result.message = '⚠️ complete_task tag missing task ID';
                        console.warn(result.message);
                    }
                    break;

                case 'ending_check': {
                    // # ending_check: put it first in the choice that starts the debrief (README_scenario_design.md,
                    // "The ending convention"). When optional objectives are open the player is asked whether to end
                    // the mission now. "Keep going" skips the rest of this line's tags, so a following
                    // # set_global that starts the debrief does not run, and the story carries on.
                    const checker = window.endingCheck;
                    if (!checker) {
                        result.success = true;
                        result.message = 'ending_check ignored (not loaded)';
                        break;
                    }
                    const endNow = await checker.confirm({ reason: 'tag' });
                    result.success = true;
                    if (endNow) {
                        result.message = '🏁 Ending check: going ahead';
                        break;
                    }
                    result.message = '🏁 Ending check: keeping going, the rest of this line\'s tags are skipped';
                    results.push(result);
                    return results;
                }

                case 'ending_confirmed': {
                    // # ending_confirmed: the player has agreed in the dialogue's own words to leave the
                    // optional objectives open now (a debrief that offers the choice itself). The credits
                    // and a conclusion aim then do not ask about them, after a reload too.
                    const ids = window.endingCheck?.confirmOpen?.() || [];
                    result.success = true;
                    result.message = `🏁 Ending confirmed in dialogue (${ids.length} optional left open)`;
                    break;
                }

                case 'skip_task':
                    // The story closed this task off: shown as skipped, never as done
                    if (param) {
                        if (window.objectivesManager?.skipTask) {
                            window.objectivesManager.skipTask(param);
                        }
                        result.success = true;
                        result.message = `⏭️ Task skipped: ${param}`;
                        console.log('📋 Task skip tag:', param);
                    } else {
                        result.message = '⚠️ skip_task tag missing task ID';
                        console.warn(result.message);
                    }
                    break;

                case 'unlock_task':
                    if (param) {
                        const taskId = param;
                        if (window.objectivesManager) {
                            window.objectivesManager.unlockTask(taskId);
                        }
                        result.success = true;
                        result.message = `🔓 Task unlocked: ${taskId}`;
                        console.log('📋 Task unlock tag:', taskId);
                    } else {
                        result.message = '⚠️ unlock_task tag missing task ID';
                        console.warn(result.message);
                    }
                    break;

                case 'unlock_aim':
                    if (param) {
                        const aimId = param;
                        if (window.objectivesManager) {
                            window.objectivesManager.unlockAim(aimId);
                        }
                        result.success = true;
                        result.message = `🔓 Aim unlocked: ${aimId}`;
                        console.log('📋 Aim unlock tag:', aimId);
                    } else {
                        result.message = '⚠️ unlock_aim tag missing aim ID';
                        console.warn(result.message);
                    }
                    break;

                case 'doom_add':
                    // #doom_add:<source> (doom contract section 3): the same client path as the action.
                    if (window.doomBar && typeof window.doomBar.addSource === 'function' && param) {
                        result.success = window.doomBar.addSource(param) === true;
                        result.message = `Doom bar: ${param}`;
                    } else {
                        result.message = '⚠️ doom_add tag ignored: no doom bar, or no source';
                        console.warn(result.message);
                    }
                    break;

                case 'set_global':
                    if (param) {
                        // Format: set_global:variableName:value
                        const parts = param.split(':');
                        const varName = parts[0]?.trim();
                        const varValue = parts[1]?.trim();
                        
                        if (!varName) {
                            result.message = '⚠️ set_global tag missing variable name';
                            console.warn(result.message);
                            break;
                        }
                        if (window.npcConversationStateManager?.isReadOnlyGlobal?.(varName)) {
                            result.message = `⚠️ set_global refused: ${varName} is imported from an earlier mission (read-only)`;
                            console.warn(result.message);
                            break;
                        }
                        
                        // Parse value (support booleans, numbers, strings)
                        let parsedValue = varValue;
                        if (varValue === 'true') parsedValue = true;
                        else if (varValue === 'false') parsedValue = false;
                        else if (!isNaN(varValue)) parsedValue = Number(varValue);
                        
                        // Set the global variable
                        if (!window.gameState) {
                            window.gameState = {};
                        }
                        if (!window.gameState.globalVariables) {
                            window.gameState.globalVariables = {};
                        }
                        
                        const oldValue = window.gameState.globalVariables[varName];
                        window.gameState.globalVariables[varName] = parsedValue;
                        
                        console.log(`🌐 Set global variable: ${varName} = ${parsedValue} (was: ${oldValue})`);

                        // Push it into every loaded Ink story too. A bare `~ var = x`
                        // inside ink goes through variableChangedEvent, which broadcasts;
                        // this tag wrote only to gameState, so other loaded stories kept
                        // their own stale copy of the variable and could later push it
                        // back over this value when their conversation closed.
                        window.npcConversationStateManager?.broadcastGlobalVariableChange?.(
                            varName, parsedValue, null
                        );

                        // Emit event for any listeners (including NPCManager event mappings)
                        if (window.eventDispatcher) {
                            window.eventDispatcher.emit(`global_variable_changed:${varName}`, {
                                name: varName,
                                value: parsedValue,
                                oldValue: oldValue
                            });
                            console.log(`📡 Emitted event: global_variable_changed:${varName}`);
                        }
                        
                        result.success = true;
                        result.message = `🌐 Global variable set: ${varName} = ${parsedValue}`;
                    } else {
                        result.message = '⚠️ set_global tag missing parameters';
                        console.warn(result.message);
                    }
                    break;

                case 'portrait': {
                    // Format: portrait:<variant name> (the conversation's NPC) or
                    // portrait:<npc_id>:<variant name>; 'base' goes back to the NPC's own
                    // fields. Names one of the NPC's portraitVariants (utils/portrait-variants.js)
                    // for the rest of this person-chat. Phone chats have no portrait, so it is a no-op there.
                    const parsed = parsePortraitTag(param);
                    if (!parsed) {
                        result.message = '⚠️ portrait tag needs a variant name';
                        console.warn(result.message);
                    } else if (typeof ui?.setPortraitVariant === 'function') {
                        ui.setPortraitVariant(parsed.npcId, parsed.name);
                        result.success = true;
                        result.message = `🖼️ Portrait: ${parsed.npcId ? parsed.npcId + ' → ' : ''}${parsed.name}`;
                    } else {
                        result.success = true;
                        result.message = '🖼️ portrait tag ignored (no portrait in this chat)';
                    }
                    break;
                }

                case 'lighting_dip': {
                    // Format: lighting_dip or lighting_dip:0.5 (how far the lights sag).
                    // One slow brownout dip (systems/lighting.js dip()); it waits for the
                    // conversation to close so the player sees it.
                    const level = param ? Number(param) : undefined;
                    const started = window.lightingSystem?.dip?.({ level }) || false;
                    result.success = true;
                    result.message = started ? '💡 Lighting dip queued' : '💡 Lighting dip skipped (no lighting, reduced motion or atmosphere effects off)';
                    break;
                }

                case 'show_item': {
                    // Format: show_item:<item> -- that item's icon over the conversation for a
                    // moment (ui/item-flash.js): a held item's id or type, else an assets/objects
                    // image name, e.g. #show_item:casebook. Display only, nothing changes.
                    const shown = window.itemFlash?.show?.(param) || false;
                    result.success = !!param;
                    result.message = shown ? `🖼️ Showing ${param}` : `🖼️ show_item:${param} not shown`;
                    break;
                }

                case 'set_variable':
                    // Format: set_variable:varName=value
                    if (param) {
                        const eqIndex = param.indexOf('=');
                        const varName = eqIndex === -1 ? param.trim() : param.substring(0, eqIndex).trim();
                        const varValueStr = eqIndex === -1 ? 'true' : param.substring(eqIndex + 1).trim();

                        if (!varName) {
                            result.message = '⚠️ set_variable tag missing variable name';
                            console.warn(result.message);
                            break;
                        }
                        if (window.npcConversationStateManager?.isReadOnlyGlobal?.(varName)) {
                            result.message = `⚠️ set_variable refused: ${varName} is imported from an earlier mission (read-only)`;
                            console.warn(result.message);
                            break;
                        }

                        // Parse value (true/false/number/string)
                        let parsedValue;
                        if (varValueStr === 'true') parsedValue = true;
                        else if (varValueStr === 'false') parsedValue = false;
                        else if (!isNaN(varValueStr) && varValueStr !== '') parsedValue = Number(varValueStr);
                        else parsedValue = varValueStr;

                        if (!window.gameState) window.gameState = {};
                        if (!window.gameState.globalVariables) window.gameState.globalVariables = {};

                        const oldValue = window.gameState.globalVariables[varName];
                        window.gameState.globalVariables[varName] = parsedValue;
                        console.log(`🌐 set_variable: ${varName} = ${parsedValue} (was: ${oldValue})`);

                        if (window.npcConversationStateManager) {
                            window.npcConversationStateManager.broadcastGlobalVariableChange(varName, parsedValue, null);
                        }
                        if (window.eventDispatcher) {
                            window.eventDispatcher.emit(`global_variable_changed:${varName}`, {
                                name: varName, value: parsedValue, oldValue
                            });
                        }

                        result.success = true;
                        result.message = `🌐 Variable set: ${varName} = ${parsedValue}`;
                    } else {
                        result.message = '⚠️ set_variable tag missing parameters';
                        console.warn(result.message);
                    }
                    break;

                // Deduction board tags (deduction plan 5.3). New names, so new cases only.
                case 'grant_fact': {
                    // #grant_fact:<factId>. Never awaited: the runtime's grant is synchronous,
                    // and the fallback imports applyActions in the background.
                    const factNpcId = options.npcId || window.currentConversationNPCId;
                    if (!param) {
                        result.message = '⚠️ grant_fact tag missing fact id';
                        console.warn(result.message);
                    } else if (typeof window.deductionRuntime?.grantFact === 'function') {
                        window.deductionRuntime.grantFact(param, { source: 'ink', npcId: factNpcId });
                        result.success = true;
                        result.message = `🔎 Fact granted: ${param}`;
                    } else {
                        import('../../systems/apply-actions.js')
                            .then(({ applyActions }) => applyActions(
                                [{ type: 'grant_fact', fact: param }], { source: 'ink', npcId: factNpcId }))
                            .catch((e) => console.warn('⚠️ grant_fact failed', e));
                        result.success = true;
                        result.message = `🔎 Fact grant started: ${param}`;
                    }
                    break;
                }

                case 'verdict': {
                    // #verdict:<kind>[:<suspect>]: trust records clear, any other kind guilty.
                    // Awaited, so the next line sees the server's deduction_verdict_<s>.
                    const [verdictKind, verdictSuspect] = param.split(':').map((s) => s.trim());
                    const verdictNpcId = verdictSuspect || options.npcId || window.currentConversationNPCId;
                    if (!verdictKind || !verdictNpcId) {
                        result.message = '⚠️ verdict tag needs <kind> and a suspect or conversation NPC';
                        console.warn(result.message);
                    } else if (typeof window.deductionRuntime?.recordVerdict !== 'function') {
                        result.message = '⚠️ verdict tag ignored: no deduction board in this mission';
                        console.warn(result.message);
                    } else {
                        await window.deductionRuntime.recordVerdict(
                            verdictNpcId, verdictKind === 'trust' ? 'clear' : 'guilty', verdictKind, { source: 'ink' });
                        result.success = true;
                        result.message = `⚖️ Verdict ${verdictKind} on ${verdictNpcId}`;
                    }
                    break;
                }

                case 'verdict_close':
                    if (typeof window.deductionRuntime?.close !== 'function') {
                        result.message = '⚠️ verdict_close tag ignored: no deduction board in this mission';
                        console.warn(result.message);
                    } else {
                        await window.deductionRuntime.close({ source: 'ink' });
                        result.success = true;
                        result.message = '⚖️ Case closed';
                    }
                    break;

                case 'quest': {
                    // #quest[:<suspect>]: awaited, so the next line sees the server's pq_<s>_handed / pq_<s>_revealed.
                    // The server answers the same shape for both roles until the reveal; a refusal sets nothing.
                    const questNpcId = param || options.npcId || window.currentConversationNPCId;
                    if (!questNpcId || typeof window.deductionRuntime?.doQuest !== 'function') {
                        result.message = '⚠️ quest tag ignored: no suspect or no deduction board in this mission';
                        console.warn(result.message);
                        // The ink reads pq_<s>_refused; an empty value would play the success line for a hand-in that never ran
                        if (questNpcId && window.gameState?.globalVariables) window.gameState.globalVariables[`pq_${questNpcId}_refused`] = 'ignored';
                    } else {
                        // options.closedSignal: the chat's close. Closed before the yes, the run answers 'closed' and
                        // nothing is written, so no refusal line plays that the player did not choose (the chat goes
                        // back to the rest before the hand-in). The handler's own promise, the write included, is
                        // kept per suspect so a reopened chat can wait for the real outcome (questTagPending).
                        const handled = (async () => {
                            const r = await window.deductionRuntime.doQuest(questNpcId, { signal: options.closedSignal || null });
                            // The ink reads the outcome from pq_<s>_refused ("" = it landed; else the server's refusal
                            // code, or "request" offline). The server's own pq_<s>_handed / _revealed arrive through
                            // applyServerWrites (declared globals). pushDeductionGlobalsToStory carries all of them
                            // into the story before the next line is read.
                            const g = window.gameState?.globalVariables;
                            if (g && r?.error !== 'closed') g[`pq_${questNpcId}_refused`] = r?.ok ? '' : String(r?.error || 'request');
                            return r;
                        })();
                        questTagsPending.set(questNpcId, handled);
                        let r;
                        try {
                            r = await handled;
                        } finally {
                            if (questTagsPending.get(questNpcId) === handled) questTagsPending.delete(questNpcId);
                        }
                        result.success = !!r?.ok;
                        result.message = r?.ok ? `📜 Quest handed in for ${questNpcId}` : `📜 Quest not handed in (${r?.error || 'refused'})`;
                    }
                    break;
                }

                case 'quest_ask': {
                    // #quest_ask[:<suspect>] (relic quests): awaited, so the next line sees the server's pq_<s>_wants (the
                    // wanted relic's clue id). pq_<s>_refused is "" when the request landed, else the server's reason
                    // (closed, out_of_reach, talk_closed) or "request" offline; the ink reads it for the line it plays.
                    const askNpcId = param || options.npcId || window.currentConversationNPCId;
                    if (!askNpcId || typeof window.deductionRuntime?.questAsk !== 'function') {
                        result.message = '⚠️ quest_ask tag ignored: no suspect or no deduction board in this mission';
                        console.warn(result.message);
                        if (askNpcId && window.gameState?.globalVariables) window.gameState.globalVariables[`pq_${askNpcId}_refused`] = 'ignored';
                    } else {
                        const r = await window.deductionRuntime.questAsk(askNpcId);
                        const g = window.gameState?.globalVariables;
                        if (g) g[`pq_${askNpcId}_refused`] = r?.ok ? '' : String(r?.reason || 'request');
                        result.success = !!r?.ok;
                        result.message = r?.ok ? `📜 Relic request heard from ${askNpcId}` : `📜 Relic request refused (${r?.reason || 'request'})`;
                    }
                    break;
                }

                case 'report_in': {
                    // #report_in: the player's opt-in call. Awaited, so the next line sees pq_all_revealed (set by the server
                    // only when every cultist is public) or the client's pq_report_failed. The answer is the same in every deal.
                    if (typeof window.deductionRuntime?.reportIn !== 'function') {
                        result.message = '⚠️ report_in tag ignored: no deduction board in this mission';
                        console.warn(result.message);
                        if (window.gameState?.globalVariables) window.gameState.globalVariables.pq_report_failed = true;
                    } else {
                        const r = await window.deductionRuntime.reportIn();
                        result.success = !!r?.ok;
                        result.message = r?.ok ? '📞 Reported in' : '📞 Report in failed';
                    }
                    break;
                }

                case 'favour_ask':
                case 'favour': {
                    // #favour_ask[:<suspect>] and #favour[:<suspect>]: awaited, so the next line sees the server's
                    // fav_<s>_taken / _wants / _done. fav_<s>_refused is "" when it landed, else the server's reason
                    // or "request" offline; the ink reads it for the line it plays.
                    const ask = action === 'favour_ask';
                    const favNpcId = param || options.npcId || window.currentConversationNPCId;
                    const run = ask ? window.deductionRuntime?.favourAsk : window.deductionRuntime?.doFavour;
                    if (!favNpcId || typeof run !== 'function') {
                        result.message = `⚠️ ${action} tag ignored: no suspect or no deduction board in this mission`;
                        console.warn(result.message);
                        if (favNpcId && window.gameState?.globalVariables) window.gameState.globalVariables[`fav_${favNpcId}_refused`] = 'ignored';
                    } else {
                        const r = await run(favNpcId);
                        const why = r?.ok ? '' : String((ask ? r?.reason : r?.error || r?.reason) || 'request');
                        const g = window.gameState?.globalVariables;
                        if (g) g[`fav_${favNpcId}_refused`] = why;
                        result.success = !!r?.ok;
                        result.message = r?.ok ? `🤝 ${ask ? 'Favour heard from' : 'Favour done for'} ${favNpcId}`
                            : `🤝 Favour ${ask ? 'request' : ''} refused (${why})`;
                    }
                    break;
                }

                case 'moment':
                    // #moment:<event id>: the conversation reports something that moves influence. Not awaited.
                    if (!param || typeof window.deductionRuntime?.moment !== 'function') {
                        result.message = '⚠️ moment tag ignored: no id or no deduction board in this mission';
                        console.warn(result.message);
                    } else {
                        window.deductionRuntime.moment(param);
                        result.success = true;
                        result.message = `🤝 Moment reported: ${param}`;
                    }
                    break;

                case 'deduction_favour':
                    // #deduction_favour[:<suspect>]: not awaited; the bare form names the conversation's NPC
                    if (typeof window.deductionRuntime?.doFavour !== 'function') {
                        result.message = '⚠️ deduction_favour tag ignored: no deduction board in this mission';
                        console.warn(result.message);
                    } else {
                        window.deductionRuntime.doFavour(param || options.npcId || window.currentConversationNPCId || undefined);
                        result.success = true;
                        result.message = `🤝 Favour${param ? ` for ${param}` : ''}`;
                    }
                    break;

                // Influence tags for social characters (00 §8 "Influence tags", S5).
                // Only an NPC that resolves to a social.characters entry is handled;
                // any other NPC falls through to default exactly as before (m01
                // Derek's #influence:-100, the hub demos' #influence_gained:N).
                case 'influence':
                case 'influence_gained':
                case 'influence_lost':
                case 'report':
                    if (applySocialInfluenceTag(action, param, result, options)) break;
                    // falls through

                default:
                    // Unknown tag, log but don't fail
                    console.log(`ℹ️ Unknown game action tag: ${action}`);
                    result.message = `ℹ️ Unknown action: ${action}`;
                    break;
            }
        } catch (error) {
            result.success = false;
            result.message = `❌ Error processing tag ${action}: ${error.message}`;
            console.error(result.message, error);
        }
        
        results.push(result);
    }

    if (taskWaits.length > 0) await Promise.allSettled(taskWaits);
    return results;
}

// Per-change step for #influence_gained / #influence_lost written without a
// number: social characters move in tens (00 §8 "Scale").
const SOCIAL_INFLUENCE_STEP = 10;

/**
 * The social-character half of the influence tags (00 §8, S5; plan 0.3, P0-G).
 *   #influence:N[:reason]           absolute set (setInfluence)
 *   #influence_gained[:N][:reason]  +N, default SOCIAL_INFLUENCE_STEP
 *   #influence_lost[:N][:reason]    -N, default SOCIAL_INFLUENCE_STEP
 *   #report[:reason]                forced report (influence unchanged)
 * Returns false, touching nothing, when no service is installed or the NPC is
 * not a social character; the caller then keeps today's handling.
 */
function applySocialInfluenceTag(action, param, result, options = {}) {
    const service = window.socialInfluence;
    const npcId = options.npcId || window.currentConversationNPCId;
    if (!service || !npcId || !service.isSocialCharacter?.(npcId)) return false;

    let engine = options.engine || null;
    if (!engine) {
        const open = window.MinigameFramework?.currentMinigame;
        const openNpc = open?.npcId ?? open?.currentNPCId ?? null;
        // The phone chat reuses one engine across contacts: only take it for this NPC.
        if (open?.inkEngine?.story && openNpc === npcId) engine = open.inkEngine;
    }
    const ctx = { engine, npcId };
    if (options.runId !== undefined && options.runId !== null) ctx.runId = options.runId;

    const parts = param ? param.split(':').map(p => p.trim()) : [];
    const lead = parts.length && parts[0] !== '' ? Number(parts[0]) : NaN;

    if (action === 'report') {
        const reason = param || null;
        const r = service.report(npcId, reason, ctx);
        result.success = !!r?.reported;
        result.message = `📣 Report (${npcId}): ${reason ?? 'no reason'}${r?.reported ? '' : ' (no reports threshold)'}`;
        return true;
    }

    if (action === 'influence') {
        if (!Number.isFinite(lead)) {
            result.message = `⚠️ influence tag needs a number for ${npcId}: "${param}"`;
            console.warn(result.message);
            return true;
        }
        const reason = parts.slice(1).join(':') || null;
        const r = service.setInfluence(npcId, lead, reason, ctx);
        result.success = !!r;
        result.message = r ? `🎭 Influence (${npcId}) = ${r.value} (was ${r.previous})` : `⚠️ influence not written for ${npcId}`;
        return true;
    }

    // influence_gained / influence_lost
    const hasAmount = Number.isFinite(lead);
    const amount = hasAmount ? Math.abs(lead) : SOCIAL_INFLUENCE_STEP;
    const reason = (hasAmount ? parts.slice(1).join(':') : param) || null;
    const delta = action === 'influence_lost' ? -amount : amount;
    const r = service.addInfluence(npcId, delta, reason, ctx);
    result.success = !!r;
    result.message = r ? `🎭 Influence (${npcId}) ${delta >= 0 ? '+' : ''}${delta} = ${r.value}` : `⚠️ influence not written for ${npcId}`;
    return true;
}

/**
 * Copy the globals a line's #set_global / #set_variable tags just wrote into the story being read.
 * The tag broadcasts only to stories in npcManager.inkEngineCache, and a chat reads its own
 * InkEngine (phone and person chat both), so without this the open story keeps its old copy
 * until the next talk and a choice gated on the global stays offered (F16). Only the names
 * the tags set, and only declared globals. #set_variable:name=value: the name is the text
 * before '='. Read-only imports are skipped (the tag handler refused the write). A conditional
 * or choice worked out in the same continue() as the tag still sees the old value: use a
 * `~` assign there.
 */
export function pushSetGlobalsToStory(tags, story) {
    const vars = story?.variablesState;
    const globals = window.gameState?.globalVariables;
    if (!vars || !globals || !tags) return;
    const manager = window.npcConversationStateManager;
    for (const tag of tags) {
        const text = String(tag).trim();
        const i = text.indexOf(':');
        if (i < 0) continue;
        const action = text.slice(0, i).trim().toLowerCase();
        const param = text.slice(i + 1);
        let name;
        if (action === 'set_global') name = param.split(':')[0].trim();
        else if (action === 'set_variable') {
            const eq = param.indexOf('=');
            name = (eq === -1 ? param : param.slice(0, eq)).trim();
        } else continue;
        if (!name || !(name in globals)) continue;
        if (manager?.isGlobalVariable && !manager.isGlobalVariable(name)) continue;
        if (manager?.isReadOnlyGlobal?.(name)) continue;
        if (!vars.GlobalVariableExistsWithName(name)) continue;
        // Quiet write, as the cache broadcast does: the observer would only echo it back
        const observer = vars.variableChangedEvent;
        try {
            vars.variableChangedEvent = null;
            vars[name] = globals[name];
        } catch (err) {
            console.warn(`⚠️ Could not push ${name} into the story:`, err.message);
        } finally {
            vars.variableChangedEvent = observer;
        }
    }
}

/** True for a #verdict:<kind>[:<suspect>], #quest[:<suspect>], #quest_ask[:<suspect>], #favour[:<suspect>],
 * #favour_ask[:<suspect>] or #report_in: tag (the tags the ink's next line reads the answer of). */
export function isVerdictTag(tag) {
    return /^\s*(?:(verdict|report_in)\s*:|(quest|quest_ask|favour|favour_ask)\s*(?::|$))/i.test(String(tag));
}

/**
 * Copy the server-written deduction globals (verdict, outcome, favour, the counts, and the personal-quest
 * pq_ hand-in globals, and the fav_, inf_, con_, rap_ and tc_open_ ones) from gameState into the
 * story being read. writeGlobal reaches the open chat's story itself; this is the belt for a phone chat
 * whose engine is not the minigame framework's current one, so a call beat never reads a stale "".
 */
export function pushDeductionGlobalsToStory(story) {
    const vars = story?.variablesState;
    const globals = window.gameState?.globalVariables;
    if (!vars || !globals) return;
    const observer = vars.variableChangedEvent;
    for (const name of Object.keys(globals)) {
        if (!/^(deduction_|pq_|fav_|inf_|con_|rap_|tc_open_)/.test(name) || !vars.GlobalVariableExistsWithName(name)) continue;
        try {
            vars.variableChangedEvent = null;
            if (vars[name] !== globals[name]) vars[name] = globals[name];
        } catch (err) {
            console.warn(`⚠️ Could not push ${name} into the story:`, err.message);
        } finally {
            vars.variableChangedEvent = observer;
        }
    }
}

/**
 * Extract and filter game action tags from a tag array
 * Game action tags are those that trigger game mechanics (not speaker tags)
 * 
 * @param {Array<string>} tags - All tags from story
 * @returns {Array<string>} Only the action tags
 */
export function getActionTags(tags) {
    if (!tags) return [];
    
    // Filter out speaker tags and keep only action tags
    return tags.filter(tag => {
        const action = tag.split(':')[0].trim().toLowerCase();
        return action !== 'player' && 
               action !== 'npc' && 
               action !== 'speaker' &&
               action !== 'delivery' &&
               action !== 'kind' &&
               !action.startsWith('speaker:');
    });
}

/**
 * Determine speaker from tags
 * Finds the LAST speaker tag (most recent/current speaker)
 * 
 * @param {Array<string>} tags - Tags from story
 * @param {string} defaultSpeaker - Default speaker if not found in tags
 * @returns {string} Speaker ('npc' or 'player')
 */
export function determineSpeaker(tags, defaultSpeaker = 'npc') {
    if (!tags || tags.length === 0) return defaultSpeaker;
    
    // Check tags in REVERSE order to find the last speaker tag (current speaker)
    for (let i = tags.length - 1; i >= 0; i--) {
        const trimmed = tags[i].trim().toLowerCase();
        if (trimmed === 'player' || trimmed === 'speaker:player') {
            return 'player';
        }
        if (trimmed === 'npc' || trimmed === 'speaker:npc') {
            return 'npc';
        }
    }
    
    return defaultSpeaker;
}

/**
 * Show NPC influence change popup
 * Displays a brief notification when player's relationship with an NPC changes
 * 
 * @param {string} npcName - Display name of the NPC
 * @param {string} direction - 'increased', 'decreased' or 'spent' (paid for an answer: not a loss of goodwill)
 * @param {number} [amount] - how much it moved; left out, the message has no number
 * @param {string} [text] - the whole message, in place of "+ Influence: <name>"
 */
let _influenceContainer = null;

/** A topicClues suspect with an influence number of their own: ui/influence-notice.js says what changed, so the older tags stay quiet. */
function hasInfluenceNumber(npcId) {
    const rt = window.deductionRuntime;
    if (!npcId || !rt?.influenceOf) return false;
    // A phone contact stands for their suspect
    const contacts = rt.topicClues?.()?.contacts || window.gameScenario?.social?.deduction?.topicClues?.contacts || {};
    const who = Object.keys(contacts).find((s) => contacts[s]?.phone === npcId);
    return !!(rt.influenceOf(npcId) || (who && rt.influenceOf(who)));
}

export function showInfluencePopup(npcName, direction, amount = null, text = '') {
    if (!_influenceContainer) {
        _influenceContainer = document.createElement('div');
        _influenceContainer.style.cssText = `
            position: fixed;
            top: 100px;
            left: 50%;
            transform: translateX(-50%);
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 8px;
            z-index: 10001;
            pointer-events: none;
        `;
        document.body.appendChild(_influenceContainer);
    }

    const symbol = direction === 'increased' ? '+' : Number.isInteger(amount) ? '\u2212' : '-';
    const color = { increased: '#27ae60', spent: '#facc15' }[direction] || '#e74c3c';
    const size = Number.isInteger(amount) && amount > 0 ? amount : '';

    const popup = document.createElement('div');
    popup.className = `influence-popup influence-${direction}`;
    popup.textContent = text || `${symbol}${size} Influence: ${npcName}`;
    popup.role = 'status';
    popup.style.cssText = `
        padding: 15px 30px;
        background: rgba(0, 0, 0, 0.9);
        color: ${color};
        border: 2px solid ${color};
        font-family: 'VT323', monospace;
        font-size: 24px;
        font-weight: bold;
        text-align: center;
        opacity: 0;
        transition: opacity 0.3s ease-out;
    `;

    // Prepend so new popups appear at the top, pushing older ones down
    _influenceContainer.prepend(popup);

    // Fade in
    requestAnimationFrame(() => { popup.style.opacity = '1'; });

    // Fade out and remove
    setTimeout(() => {
        popup.style.opacity = '0';
        setTimeout(() => {
            popup.remove();
            if (_influenceContainer && _influenceContainer.children.length === 0) {
                _influenceContainer.remove();
                _influenceContainer = null;
            }
        }, 300);
    }, 2000);
}
