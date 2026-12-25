/**
 * The ending warning: before a story's ending fires, tell the player which
 * optional objectives are still open, and let them end the mission now or keep going.
 *
 * Every ending trigger asks this one module (confirmEnding):
 *   - the ink tag `# ending_check` inside a choice's brackets (`+ [Walk me through it. #ending_check]`):
 *     the chat asks before the choice is taken (chat-helpers.js confirmEndingBeforeChoice), and
 *     "Keep going" takes nothing: ink does not move. On a text thread the same choices stay on
 *     screen. On a ringer call (the phone hub's #place_call) it also hangs the call up and closes
 *     the phone, so the player is back in the room; the call resets to its home knot and the hub's
 *     sticky choice rings it again. An overlay that vanishes unanswered counts as "Keep going".
 *     This is the placement for a debrief that is the conversation itself.
 *     `#ending_check:early` inside the brackets asks the same question at the story's own
 *     last-chance beat, some way before the ending (m10's "I'll wait"). "End the mission now"
 *     records the open objectives as agreed (so later triggers do not ask about them) but does
 *     NOT commit the ending: a fight still to come in the scene keeps its hostiles.
 *   - the ink tag `# ending_check` after the brackets (chat-helpers.js), put first in the
 *     choice that starts the debrief. "Keep going" skips the rest of that line's tags, so a
 *     `# set_global:start_debrief_cutscene:true` after it never runs and the debrief does not
 *     start. This is the warning that comes in time for a one-shot debrief.
 *   - the credits trigger, a music event carrying `credits` (music/scenario-music-events.js),
 *     before the ending music and the conclude request.
 *   - the last task of a missionConclusion aim (systems/objectives-manager.js completeTask),
 *     before the task is posted to the server (which would conclude the mission).
 *
 * Never shown when:
 *   - no optional objective is open (a locked one is hidden from the player, so it is not
 *     listed and does not count);
 *   - mission.json says "endingCheck": false (breakEscapeConfig.endingCheck === false);
 *   - the game had already concluded when the page loaded (a replayed ending);
 *   - the player already chose "End the mission now" for these objectives (a second trigger
 *     of the same ending, say the tag and then the credits, does not ask twice), or agreed in
 *     dialogue (`# ending_confirmed`). Both are saved, so a reload does not ask again.
 *
 * "Keep going" from a late trigger (credits, aim) leaves the ending held: a button on the
 * objectives panel ends the mission, and it ends by itself once nothing optional is open.
 * Nothing in the story has to fire again.
 *
 * Cyber Aware episodes (breakEscapeConfig.missionTitleStyle === 'ca') use the same warning for a
 * different job (X1). Their mission concludes when the defend round completes, and the debrief
 * comes after, so the success screen is held (a successScreenHolds entry) until the player has
 * read the debrief and chosen to end. When the debrief is finished (its Finish; an X on the unfinished
 * results only says they are still on the kiosk, episode-runner-minigame.js), confirmCaEpisodeEnd asks with the
 * CA copy ("Episode complete", "End the episode" / "Keep looking around"); "Keep looking around"
 * leaves a panel button "End the episode" (the held-ending mechanism, reason 'ca-episode'), and
 * ending (endCaEpisode) releases the hold and opens one conclusion screen (one button, "Return to
 * episodes"; X leaves a panel button, reason 'ca-episode-done'), but only once the server has
 * concluded; before that a toast says what is left. No credits run. No optional objective list, and
 * endingCheck:false does not matter: that setting only governs the optional-objective warning.
 * Other missions never see any of this.
 *
 * Exposed as window.endingCheck for the modules that have no imports of their own.
 */
import { displayDashes } from '../utils/display-dashes.js';

export const ENDING_CHECK_ID = 'ending-check-overlay';
export const HEADING = 'Before the mission ends';
export const END_LABEL = 'End the mission now';
export const KEEP_LABEL = 'Keep going';
export const PANEL_BUTTON_LABEL = 'End the mission';
// The panel button's question (askEndHeldEnding): the owner's rule is a warning before the debrief
export const ASK_HELD_HEADING = 'End the mission now?';
export const ASK_HELD_BODY = 'The mission can end now.';

// An early ask (#ending_check:early) ends nothing: the story goes on (m10's fight and two decisions
// still follow), and only the open objectives are left behind. So it never says the mission is ending
// (m10 R4 m6). The button ids stay ending-check-keep / ending-check-end, so drivers keep working.
export const EARLY_HEADING = 'Before you go on';
export const EARLY_LEAD = "There's no coming back once you go on.";
export const EARLY_ASK = 'Finish them first, or go on now?';
export const EARLY_KEEP_LABEL = 'Finish them first';
export const EARLY_END_LABEL = 'Go on now';

/**
 * The line that names the running HUD clocks under the ending question (PX m10 R6 m6: "Finish them
 * first" while Seattle's count ran read as if there were time to spare). `lines` is
 * scenarioTimerUI.runningClockLines() ("SEATTLE UPLOAD 03:21"); none gives ''.
 */
export function clockLineText(lines) {
    if (!Array.isArray(lines) || !lines.length) return '';
    return lines.length === 1 ? `A countdown is running: ${lines[0]}.` : `Countdowns are running: ${lines.join(', ')}.`;
}
const CLOCK_REFRESH_MS = 500;

export const CA_HEADING = 'Episode complete';
export const CA_BODY = "Look around and talk to anyone you like before you go. End the episode when you're ready.";
export const CA_END_LABEL = 'End the episode';
export const CA_KEEP_LABEL = 'Keep looking around';
export const CA_KEEP_HINT = "When you're ready to finish, go back to the kiosk, or use End the episode on the objectives panel.";
export const CA_REASON = 'ca-episode';
export const CA_DONE = 'ca-episode-done';   // X on the conclusion screen: the episode has ended; the panel offers the way out
export const CA_RETURN_ID = 'ca-episode-return';
export const CA_PENDING_LEAD = 'The episode ends once this is done';
export const CA_PENDING_LAST = 'The episode ends once the last task is done.';
export const CA_UNCONCLUDED_HEADING = 'Debrief finished';
const CA_SYNC_RACE_MS = 1500;
// The end screen opens under the finger that pressed "End the episode": its two buttons ignore presses this long
// (the visualiser's EXIT MISSION waits the same time), so a double tap or double Enter cannot skip the recap.
export const CA_END_QUIET_MS = 1500;
/** A CA hold reason: the watcher never ends it and it never writes the confirmed list. */
export function isCaReason(r) { return r === CA_REASON || r === CA_DONE; }
const CA_CLOSED_GLOBAL = '__ca_debrief_closed';     // the debrief was finished and the question was put (a save from before Dec 2026 may hold it after an X)
const CA_RELEASED_GLOBAL = '__ca_episode_ended';     // the player chose to end the episode

const win = () => (typeof window !== 'undefined' ? window : null);

/**
 * The sentence above the list: "The mission can end now. 2 optional objectives are still open:".
 * An early ask (commit: false, put before the final choice) has not ended anything yet, so it says only
 * that the player cannot come back for them (EARLY_LEAD).
 */
export function introText(count, early = false) {
    const noun = count === 1 ? '1 optional objective is still open' : `${count} optional objectives are still open`;
    const lead = early ? EARLY_LEAD : 'The mission can end now.';
    return `${lead} ${noun}:`;
}

/** How many open optional objectives the warning lists before folding the rest behind a toggle. */
export const LIST_VISIBLE = 5;

/** The objective's title without a leading "Optional:" (the warning's intro already says so). */
export function plainTitle(title) {
    const t = String(title || '').replace(/^\s*optional\s*[:\-]\s*/i, '');
    return t ? t.charAt(0).toUpperCase() + t.slice(1) : String(title || '');
}

/** The words the objectives panel shows: titleWhenGlobal wins while that global is truthy. */
export function listedTaskTitle(task) {
    const fallback = String(task?.title || task?.taskId || '');
    const map = task && task.titleWhenGlobal;
    if (!map || typeof map !== 'object') return fallback;
    const globals = win()?.gameState?.globalVariables || {};
    for (const [name, title] of Object.entries(map)) {
        if (globals[name] && typeof title === 'string' && title) return title;
    }
    return fallback;
}

/**
 * The phrase of an optional task marked lost by its lostWhenGlobal while it is still active, else ''.
 * The same rule as utils/aim-closed-by-skip.js taskLostPhrase (kept here so this module needs no new
 * import; a test holds the two together). A lost task is left out of the warning, but its status stays
 * active, so the final summary still counts it as not done.
 */
export function lostTaskPhrase(task, aim = null) {
    if (!task || task.status !== 'active') return '';
    if (task.optional !== true && aim?.optional !== true) return '';
    const map = task.lostWhenGlobal;
    if (!map || typeof map !== 'object' || Array.isArray(map)) return '';
    const globals = win()?.gameState?.globalVariables || {};
    for (const [name, phrase] of Object.entries(map)) {
        if (globals[name]) return (typeof phrase === 'string' && phrase.trim()) ? phrase.trim() : 'Too late';
    }
    return '';
}

/** The fold toggle's label: "+19 more" closed, "Show fewer" open. */
export function moreLabel(count, expanded) {
    return expanded ? 'Show fewer' : `+${count} more`;
}

/**
 * Optional objectives the player can see and has not settled: tasks with optional === true
 * (or in an aim with optional === true) whose status is active. Only aims the objectives panel
 * shows count: the manager's getActiveAims (active or completed), the list the panel renders.
 * With the real manager this filters as before; reading the panel's own list keeps the two
 * from drifting apart.
 * A task with endingCheck: false never counts, nor does one marked lost (lostWhenGlobal: the player can
 * no longer do it, so asking about it is noise). A locked task or aim is hidden from the player,
 * so naming it would give the story away; an active one is already in the panel, so naming it
 * gives nothing away. Returns [{ taskId, title }].
 */
export function openOptionalObjectives(manager = win()?.objectivesManager) {
    const aims = typeof manager?.getActiveAims === 'function'
        ? manager.getActiveAims()
        : (Array.isArray(manager?.aims) ? manager.aims : []);
    const open = [];
    for (const aim of aims || []) {
        if (!aim || (aim.status !== 'active' && aim.status !== 'completed')) continue;
        for (const task of aim.tasks || []) {
            if (task && task.endingCheck !== false && (task.optional === true || aim.optional === true) && task.status === 'active'
                && !lostTaskPhrase(task, aim)) {
                open.push({ taskId: task.taskId, title: listedTaskTitle(task) });
            }
        }
    }
    return open;
}

/** The sentence above the list when required work is still open: the mission cannot end yet. */
export function blockedIntroText(count) {
    if (count === 0) return 'The mission is not done yet. There is still work to finish.';
    return `The mission is not done yet. ${openCountPhrase(count)}:`;
}

/** "1 required objective is still open" / "N required objectives are still open" (the blocked overlay and the refusal toast share it). */
function openCountPhrase(count) {
    return count === 1 ? '1 required objective is still open' : `${count} required objectives are still open`;
}

/**
 * The "Not Yet" toast when the server refused the ending (scenario-music-events.js). Names only
 * titles the objectives panel already shows (an active task in an active aim, through
 * listedTaskTitle); locked, finished, global: and evidence: items are counted or left out, and a
 * raw `missing` string is never shown. The promise that the mission ends once the work is done is
 * made only when every missing item is a known task (the one-shot retry covers nothing else).
 * @param {string[]} missing - `missing` from the conclude answer ("task:<id>", "global:<name>", ...)
 * @param {object} [manager] - the objectives manager (defaults to window.objectivesManager)
 */
export function refusedToastText(missing, manager = win()?.objectivesManager) {
    const items = Array.isArray(missing) ? missing : [];
    const taskIds = items.filter((m) => typeof m === 'string' && m.startsWith('task:')).map((m) => m.slice(5));
    // The retry arms only when every named task is one this client knows (scenario-music-events.js)
    const allTasks = taskIds.length > 0 && taskIds.length === items.length
        && taskIds.every((id) => !!manager?.taskIndex?.[id]);
    if (taskIds.length === 0) return 'There is still required work to finish. Check your objectives.';
    const aims = Array.isArray(manager?.aims) ? manager.aims : [];
    const titles = [];
    for (const id of taskIds) {
        const task = manager?.taskIndex?.[id];
        if (!task || task.status !== 'active') continue;
        const aim = aims.find((a) => a && (a.tasks || []).includes(task));
        if (aim?.status === 'active') titles.push(plainTitle(listedTaskTitle(task)));
    }
    if (titles.length === 0) {
        return `There is still required work to finish. ${allTasks ? 'Check your objectives; the mission ends once it is done.' : 'Check your objectives.'}`;
    }
    return `${openCountPhrase(taskIds.length)}: ${titles.join('; ')}. ${allTasks ? 'The mission ends once they are done.' : 'Check your objectives.'}`;
}

/** The plain line for required tasks whose aim the player has not reached yet (never named: that would give the story away). */
export function unrevealedRequiredLine(count) {
    return count === 1
        ? '1 more required objective you have not reached yet. Follow your current objectives to find it.'
        : `${count} more required objectives you have not reached yet. Follow your current objectives to find them.`;
}

/**
 * The required work the server would refuse the ending for, mirrored from its rule
 * (Game#unmet_conclude_requirements): the missionConclusion aim's concludeRequires.tasksCompleted
 * must all be completed. Globals and evidence stay with the server (no new secrets on the client; a
 * global set on the concluding task's own beat has not always reached the server yet).
 * `open` lists the blockers the objectives panel shows (an active task in an active aim) by title;
 * `hidden` counts blockers it does not show (a locked task), which still block. A Cyber Aware
 * episode never blocks here (it has its own end card). `exceptTaskId` leaves out the task that is
 * itself about to conclude the mission.
 * `listed` is what the warning names, so it is never empty while blocked (m10 live run, PR #379):
 * every `open` task, then for each hidden blocker the nearest thing the player has seen: the task's
 * own title when its aim is revealed (active or completed) and the task is not locked, else its aim's
 * title when the aim is revealed (once per aim), else one plain line (unrevealedRequiredLine) for all
 * blockers in aims still locked.
 * Returns { open: [{ taskId, title }], hidden, blocked, listed: [{ taskId?, aimId?, title, plain? }] }.
 */
export function blockingRequired(deps = {}) {
    const none = { open: [], hidden: 0, blocked: false, listed: [] };
    const config = deps.config ?? win()?.breakEscapeConfig;
    if (isCaEpisode(config)) return none;
    const manager = deps.manager ?? win()?.objectivesManager;
    const aims = Array.isArray(manager?.aims) ? manager.aims : [];
    const conclusion = aims.find((a) => a && a.missionConclusion);
    const ids = conclusion?.concludeRequires?.tasksCompleted;
    if (!Array.isArray(ids) || ids.length === 0) return none;
    // The aim's own status is not looked at: its tasks can finish before the required ones, and the
    // server (unmet_conclude_requirements) checks every listed task regardless.
    const open = [];
    const named = [];        // hidden blockers named by their own title or their aim's
    const namedAims = new Map();   // aim key -> its named entry and how many blocking tasks it stands for
    let unrevealed = 0;
    let hidden = 0;
    for (const id of ids) {
        if (id === deps.exceptTaskId) continue;
        const task = manager?.taskIndex?.[id];
        if (task?.status === 'completed') continue;
        const aim = task ? aims.find((a) => a && (a.tasks || []).includes(task)) : null;
        if (task && task.status === 'active' && aim?.status === 'active') {
            open.push({ taskId: id, title: listedTaskTitle(task) });
            continue;
        }
        hidden += 1;
        const aimShown = aim && (aim.status === 'active' || aim.status === 'completed');
        if (aimShown && task.status !== 'locked' && listedTaskTitle(task)) {
            named.push({ taskId: id, title: listedTaskTitle(task) });
        } else if (aimShown && aim.title) {
            const key = aim.aimId ?? aim;
            if (!namedAims.has(key)) {
                const entry = { aimId: aim.aimId ?? null, title: String(aim.title) };
                namedAims.set(key, { entry, count: 0 });
                named.push(entry);
            }
            namedAims.get(key).count += 1;
        } else {
            unrevealed += 1;
        }
    }
    // A folded aim line says how many of its steps are still to come
    for (const { entry, count } of namedAims.values()) {
        entry.title = `${entry.title} (${count} ${count === 1 ? 'step' : 'steps'} still to come)`;
    }
    const listed = [...open, ...named];
    // plain: the openModal shows it as its own paragraph, never folded behind "+N more"
    if (unrevealed > 0) listed.push({ title: unrevealedRequiredLine(unrevealed), plain: true });
    return { open, hidden, blocked: open.length + hidden > 0, listed };
}

/** Whether the warning applies to this game at all (not the opt-out, not a replayed ending). */
export function endingCheckEnabled(config = win()?.breakEscapeConfig) {
    if (config?.endingCheck === false) return false;
    if (config?.missionConcludedAt) return false;
    return true;
}

// The ending is committed (the stand-down of hostile NPCs, npc-attack-guard.js endingStoodDown).
// Set the moment the player commits: "End the mission now", an ending_check choice or tag that
// goes ahead (with or without a question), a held ending that runs, the credits starting or the
// server concluding the mission. NEVER on "Keep going". A saved, non-declared global like the
// two above, so a reload during the debrief or credits is still stood down. It is cleared only
// when the server refuses the ending (uncommitEnding): a refused conclusion
// (scenario-music-events.js 'conclusion-refused'), a blocked or reload-needed concluding aim
// (objectives-manager.js 'aim-blocked'), a concluding aim refused with a retry warning
// ('aim-refused'), or a deduction Finish that is refused or unsettled (deduction-runtime.js). Never on
// "Keep going", and never on a concluded game. The `reason` is kept for logs and tests.
export const COMMITTED_GLOBAL = '__ending_committed';

/** Record that the ending is committed (idempotent). Returns true the first time. */
export function commitEnding(reason = 'ending') {
    const g = win()?.gameState?.globalVariables;
    if (!g || g[COMMITTED_GLOBAL]) return false;
    g[COMMITTED_GLOBAL] = String(reason);
    console.log(`[ending-check] ending committed (${reason}): hostile NPCs stand down`);
    // A final debrief chat held in memory is now the debrief for good (D3, D3b): save it
    if (debriefChat) beginDebrief('debrief-chat');
    // Save it soon: a tab the OS kills within the sync interval must not lose the commit
    try { win()?.stateSync?.requestSoon?.(); } catch (e) { /* the pagehide flush still carries it */ }
    return true;
}

/**
 * The one commit for every path that goes ahead WITHOUT asking (nothing optional open, or the
 * ending check off for the game): person chat, mapping, aim and deduction endings call this where
 * they skip the question. Commits only when no answer is needed; when a question is due the
 * caller's confirm() commits on "End now" and "Keep going" commits nothing. Returns true when
 * the ending is (now) committed by this call.
 */
export function commitIfNoQuestion(reason = 'ending', deps) {
    if (endingNeedsAnswer({ ...deps, noGate: true })) return false;   // a gate is not a question
    return commitEnding(reason);
}

/**
 * Undo a commit that turned out not to be the end: the server refused the conclusion (work
 * still owed) or a deduction finish was refused. Hostiles resume. Never undoes a game that is
 * concluded. The key goes up as a null delta, which the server reads as a delete.
 */
export function uncommitEnding(reason = 'refused', { thaw = true } = {}) {
    const w = win();
    const g = w?.gameState?.globalVariables;
    if (!g || w?.breakEscapeConfig?.missionConcludedAt) return false;
    // A conclusion already handled this session is final: a late refusal on a parallel path
    // must not clear it.
    if (g[COMMITTED_GLOBAL] === 'concluded' || w?.objectivesManager?._conclusionHandled) return false;
    // `thaw` false: the refused request was not the ending's (another task), so the debrief stands
    // Nothing committed (a chat that opened with no question, a debrief chat held or saved): the refused ending
    // still means the debrief had not begun, so timers carry on.
    if (!(COMMITTED_GLOBAL in g)) { if (thaw) noteEndingRefused(reason); return false; }
    delete g[COMMITTED_GLOBAL];
    console.log(`[ending-check] ending commit cleared (${reason}): hostile NPCs resume`);
    if (thaw) noteEndingRefused(reason);   // the server refused the ending: the debrief had not begun
    try { w?.stateSync?.requestSoon?.(); } catch (e) { /* the next sync carries it */ }
    return true;
}

// Triggers that hold the freeze whatever a refused request says: a marked ending (D1), a forced chat over a
// committed ending (D2), the server's conclusion. The credits hold it too, except against their own refusal.
const HOLDING_TRIGGERS = new Set(['mapping', 'forced-committed', 'concluded']);
const CREDITS_REFUSED = 'conclusion-refused';

/**
 * The server answered "no" to the ending (a refused concluding task, the credits' conclusion refused). The mission
 * is still being played, so a freeze from the debrief chat (D3, D3b: held in memory or saved as 'debrief-chat')
 * ends, with the marker cleared and the frozen stretch taken off (dispatcher thaw). Kept: once the mission has
 * concluded, and while another trigger holds it (HOLDING_TRIGGERS, or the credits unless they were refused).
 * A failed or lost request is not a refusal: callers do not come here for it. Returns true when it thawed.
 */
export function noteEndingRefused(reason = 'refused') {
    const w = win();
    const g = w?.gameState?.globalVariables;
    if (!g || isCaEpisode()) return false;
    if (w?.breakEscapeConfig?.missionConcludedAt || w?.objectivesManager?._conclusionHandled ||
        g[COMMITTED_GLOBAL] === 'concluded' || w?.__scenarioTimersMissionEnded) return false;
    const held = debriefReason(g[DEBRIEF_GLOBAL]);
    if (HOLDING_TRIGGERS.has(held)) return false;
    if (held === 'credits' && reason !== CREDITS_REFUSED) return false;
    if (!held && debriefChat === null) return false;
    endDebrief(reason);
    return true;
}

/** Whether the ending is committed: the saved global, or a game that loaded already concluded. */
export function endingCommitted(config = win()?.breakEscapeConfig) {
    return !!win()?.gameState?.globalVariables?.[COMMITTED_GLOBAL] || !!config?.missionConcludedAt;
}

// The final debrief has begun: scenario timers freeze (ui/scenario-timer-dispatcher.js scenarioTimersFrozen),
// and the outcome is whatever was true then. Set by the debrief opening (npc-manager.js noteMappingChatOpened,
// a chat the player opens with the last concluding task's NPC, below) or the credits starting. Saved beside
// __ending_committed, same pattern: non-declared, never synced into ink, cleared by uncommitEnding and Restart.
// Never for a Cyber Aware episode. The value is "<trigger>@<epoch ms>": the trigger is kept for logs and the D3
// back-out, the time tells a reload which saved texts and mail the debrief itself sent (debriefBegunSavedAt).
export const DEBRIEF_GLOBAL = '__debrief_begun';

/** The trigger part of a saved __debrief_begun value ('' when none). */
export function debriefReason(value = win()?.gameState?.globalVariables?.[DEBRIEF_GLOBAL]) {
    if (!value) return '';
    const s = String(value);
    const at = s.lastIndexOf('@');
    return at > 0 ? s.slice(0, at) : s;
}

/** Epoch ms the saved debrief began (from the __debrief_begun value), or null. */
export function debriefBegunSavedAt(value = win()?.gameState?.globalVariables?.[DEBRIEF_GLOBAL]) {
    if (!value) return null;
    const s = String(value);
    const at = s.lastIndexOf('@');
    const ms = at > 0 ? Number(s.slice(at + 1)) : NaN;
    return Number.isFinite(ms) && ms > 0 ? ms : null;
}

/**
 * Whether something armed at `armedMs` (epoch ms, read from a saved id) was sent once the saved debrief had
 * begun, so a reload delivers it instead of holding it with the rest.
 */
export function armedInSavedDebrief(armedMs) {
    const since = debriefBegunSavedAt();
    return since !== null && Number.isFinite(armedMs) && armedMs >= since;
}
// D3, D3b: { npcId, taskId, choice } while the final debrief chat is open. Held in memory from the moment it opens
// (timers freeze, the begin time is that moment); saved only once the chat has moved past the player's first
// answer: it offers a further set of choices (noteChatChoicesShown), the debrief task completes
// (noteTaskCompleted), or the ending is committed (commitEnding). "Not yet" ends the chat through the ink without
// offering more, so nothing is saved for it and a reload there carries on with running timers.
let debriefChat = null;

// `ownFrom`: when the event that opened the debrief was first handled (npc-manager.js), so texts, calls and mail
// sent by that event, before the chat opened, count as the debrief's own (window.__debriefOwnFrom).
function stampDebrief(ownFrom) {
    const w = win();
    if (!w) return;
    if (!Number.isFinite(w.__debriefBegunAt)) w.__debriefBegunAt = Date.now();
    const from = Number.isFinite(ownFrom) && ownFrom < w.__debriefBegunAt ? ownFrom : w.__debriefBegunAt;
    if (!Number.isFinite(w.__debriefOwnFrom) || from < w.__debriefOwnFrom) w.__debriefOwnFrom = from;
}

function clearStamp() {
    const w = win();
    if (w) { delete w.__debriefBegunAt; delete w.__debriefOwnFrom; }
}

/**
 * Epoch ms from which something armed counts as the ending's own (never held by the stop): the earlier of the
 * debrief's start and the event that opened it. null when the debrief has not been stamped on this page.
 */
export function debriefOwnFrom() {
    const w = win();
    const own = Number(w?.__debriefOwnFrom);
    if (Number.isFinite(own)) return own;
    const at = Number(w?.__debriefBegunAt);
    return Number.isFinite(at) ? at : null;
}

/** Record that the final debrief has begun (idempotent). Returns true the first time. */
export function beginDebrief(reason = 'debrief', { ownFrom } = {}) {
    const g = win()?.gameState?.globalVariables;
    if (!g || isCaEpisode()) return false;
    stampDebrief(ownFrom);
    if (g[DEBRIEF_GLOBAL]) {
        // A saved debrief-chat freeze that a stronger trigger now holds (a marked ending, the credits, the
        // conclusion): the trigger is updated, the time kept, so a later "not yet" or refusal leaves it frozen.
        const was = debriefReason(g[DEBRIEF_GLOBAL]);
        if (was === 'debrief-chat' && reason !== was && (HOLDING_TRIGGERS.has(reason) || reason === 'credits')) {
            g[DEBRIEF_GLOBAL] = `${reason}@${debriefBegunSavedAt(g[DEBRIEF_GLOBAL]) ?? debriefOwnFrom()}`;
            try { win()?.stateSync?.requestSoon?.(); } catch (e) { /* the next sync carries it */ }
        }
        return false;
    }
    // The saved time is the own-from time: a reload delivers what the debrief (and its opening event) sent
    g[DEBRIEF_GLOBAL] = `${reason}@${debriefOwnFrom()}`;
    console.log(`[ending-check] final debrief begun (${reason}): scenario timers freeze`);
    try { win()?.stateSync?.requestSoon?.(); } catch (e) { /* the pagehide flush still carries it */ }
    return true;
}

/** The debrief had not begun after all (refused ending, backed out, Restart): timers carry on. */
export function endDebrief(reason = 'thaw') {
    const w = win();
    const g = w?.gameState?.globalVariables;
    debriefChat = null;
    clearStamp();
    if (!g || !(DEBRIEF_GLOBAL in g)) return false;
    delete g[DEBRIEF_GLOBAL];
    console.log(`[ending-check] debrief cleared (${reason}): scenario timers carry on`);
    try { w?.stateSync?.requestSoon?.(); } catch (e) { /* the next sync carries it */ }
    return true;
}

/** Whether the final debrief has begun (saved, or a D3 chat open now). Never for Cyber Aware. */
export function debriefBegun() {
    if (isCaEpisode()) return false;
    return !!win()?.gameState?.globalVariables?.[DEBRIEF_GLOBAL] || debriefChat !== null;
}

/**
 * The server's answer (Game#ending_mapping_answer, page config window.breakEscapeConfig.hasEndingMapping): true
 * when some event mapping in the whole scenario, room NPCs' included, has endingCheck: true. Three states: true,
 * false, or null for unknown (no config, missing, null or not a boolean). The browser cannot work it out itself:
 * the bootstrap drops room NPCs. Any value in the scenario data is ignored.
 */
export function endingMappingAnswer(config = win()?.breakEscapeConfig) {
    const v = config && typeof config === 'object' ? config.hasEndingMapping : undefined;
    return typeof v === 'boolean' ? v : null;
}

/** Whether D2, D3 and D3b may run: only when the server said there is no marked ending (false). */
function unmarkedRoutesAllowed() {
    return endingMappingAnswer() === false;
}

/**
 * The one test for "is this chat the final debrief" (D3, D3b): the open npc_conversation task with this
 * NPC in the active missionConclusion aim. `last` also asks that it is the aim's last open required task.
 * Only the concluding aim is read: tasks open in other aims do not matter.
 */
export function finalDebriefTask(npcId, { last = true } = {}, manager = win()?.objectivesManager) {
    if (!npcId || !manager || isCaEpisode() || !unmarkedRoutesAllowed()) return null;
    const aims = Array.isArray(manager.aims) ? manager.aims : Object.values(manager.aimIndex || {});
    const aim = aims.find(a => a?.missionConclusion && a.status === 'active');
    if (!aim || !Array.isArray(aim.tasks)) return null;
    const task = aim.tasks.find(t => t?.type === 'npc_conversation' && t.status === 'active' && !t.optional &&
        (t.targetNPC || t.targetNpc) === npcId);
    if (!task) return null;
    if (last && typeof manager.wouldConcludeMission === 'function' && !manager.wouldConcludeMission(task)) return null;
    return task;
}

/**
 * An event mapping's person-chat or video call has really opened (npc-manager.js). D1: an endingCheck
 * mapping. With no endingCheck mapping in the scenario: D2, a disableClose mapping while the ending is
 * committed; D3b, a disableClose mapping on the concluding aim's open conversation NPC. endingCheck: false
 * never counts.
 */
export function noteMappingChatOpened(npcId, config = {}, { eventAt } = {}) {
    if (!config || config.endingCheck === false || isCaEpisode()) return false;
    const opts = { ownFrom: eventAt };   // what the opening event sent first belongs to the debrief
    if (config.endingCheck === true) return beginDebrief('mapping', opts);
    // D2, D3b only when the server answered false; unknown or true: timers run as before
    if (!unmarkedRoutesAllowed() || config.disableClose !== true) return false;
    if (endingCommitted()) return beginDebrief('forced-committed', opts);
    // D3b: held in memory while the chat is open, as D3. The chat asks first, and "not yet" ends it through
    // the ink with the task still open: that is not the debrief. Saved once the chat moves on (noteChatChoicesShown).
    const task = finalDebriefTask(npcId, { last: false });
    if (task) {
        if (!debriefChat || debriefChat.npcId !== npcId) debriefChat = { npcId, taskId: task.taskId ?? task.id ?? null, choice: false };
        stampDebrief(eventAt);
        return true;
    }
    return false;
}

/** D3: a person-chat opened. With the final debrief's NPC, timers freeze while it is open (memory only). */
export function noteChatOpened(npcId) {
    const task = finalDebriefTask(npcId);
    if (!task) return false;
    debriefChat = { npcId, taskId: task.taskId ?? task.id ?? null, choice: false };
    stampDebrief();
    return true;
}

/** D3, D3b: the player answered in the final debrief chat. Nothing is saved yet: see noteChatChoicesShown. */
export function noteChatChoice(npcId) {
    if (!debriefChat || debriefChat.npcId !== npcId || debriefChat.choice) return false;
    debriefChat.choice = true;
    return true;
}

/** D3, D3b: the chat offers a set of choices. After the player's first answer, the debrief has begun (saved). */
export function noteChatChoicesShown(npcId) {
    if (!debriefChat || debriefChat.npcId !== npcId || !debriefChat.choice) return false;
    return beginDebrief('debrief-chat');
}

/** D3, D3b: a task completed. The open debrief chat's own task: the debrief has begun (saved). */
export function noteTaskCompleted(taskId) {
    if (!debriefChat || !taskId || debriefChat.taskId !== taskId) return false;
    return beginDebrief('debrief-chat');
}

/** The debrief chat's task is no longer open (completing or completed): the chat finished it. */
function debriefTaskDone(chat, manager = win()?.objectivesManager) {
    const task = chat?.taskId ? manager?.taskIndex?.[chat.taskId] : null;
    return !!task && task.status !== 'active';
}

/**
 * D3, D3b: a person-chat closed. Ink's own exit with the debrief task still open and the ending not committed
 * ("not yet"): the debrief had not begun, so timers carry on and any saved 'debrief-chat' marker is cleared,
 * with the frozen stretch taken off (dispatcher thaw). A close after the chat finished its task saves the
 * debrief (the completion may still be on its way to the server). Any other close drops only the memory
 * stage: a freeze saved earlier stays, and one never saved ends (the X before the chat moved on).
 */
export function noteChatClosed(npcId, { byExit = false } = {}) {
    if (!debriefChat || debriefChat.npcId !== npcId) return false;
    const chat = debriefChat;
    const g = win()?.gameState?.globalVariables;
    const reason = debriefReason(g?.[DEBRIEF_GLOBAL]);
    if (byExit && (reason === '' || reason === 'debrief-chat') && !endingCommitted() &&
        finalDebriefTask(npcId, { last: false })) {
        endDebrief('not-yet');
        return true;
    }
    if (chat.choice && debriefTaskDone(chat)) beginDebrief('debrief-chat');
    debriefChat = null;
    if (!g?.[DEBRIEF_GLOBAL]) clearStamp();
    return true;
}

const confirmed = new Set();   // task ids the player has agreed to leave open (this session)
// ...and the same ids kept in the saved globals, so a reload between the agreement and the
// credits does not ask again (PHYSICAL_PENTEST_FEEDBACK_PLAN_ENGINE.md 8b, review R2 n13).
// Written by every "End the mission now", by a held ending that runs and by the ink tag
// `# ending_confirmed`; a non-declared global, persisted with globalVariables like
// `__ending_held` and never synced into ink.
const CONFIRMED_GLOBAL = '__ending_confirmed';

function savedConfirmed() {
    const list = win()?.gameState?.globalVariables?.[CONFIRMED_GLOBAL];
    return Array.isArray(list) ? list : [];
}

function isConfirmed(taskId) {
    return confirmed.has(taskId) || savedConfirmed().includes(taskId);
}

/** Record that the player agreed to leave these task ids open, in memory and in the saved globals. */
function confirmTasks(ids) {
    ids.forEach((id) => confirmed.add(id));
    const g = win()?.gameState?.globalVariables;
    if (!g) return;
    const all = new Set([...savedConfirmed(), ...ids]);
    g[CONFIRMED_GLOBAL] = [...all];
}

/**
 * The ink tag `# ending_confirmed`: the player has agreed in dialogue to leave the optional
 * objectives that are open now (a debrief that asks in its own words). Later triggers of the
 * ending (credits, a conclusion aim) do not ask about them; one that opens later is still
 * asked about. Returns the ids recorded.
 */
export function confirmOpenObjectives(deps = {}) {
    const ids = openOptionalObjectives(deps.manager).map((o) => o.taskId);
    confirmTasks(ids);
    return ids;
}
let showing = null;            // the open modal's promise, shared by a second asker
let finishOpen = null;         // answers the open modal (finish(endNow)), while it is up
let overlayVanished = false;   // set while endingIsAsking answers a vanished overlay (no pointer toast then)
let held = null;               // { proceed, reason } after "Keep going" from a late trigger
let heldAsk = null;            // closes the panel button's question (askEndHeldEnding) while it is up
let watching = false;

// A held ending must survive a page reload, or the mission soft-locks: the in-memory `held`
// is gone, the panel button and the auto-run never come back, and the trigger that opened the
// ending (a onceOnly mapping on a global that is already set) never fires again. So a descriptor
// identifying the held trigger is kept in the saved game state, as the non-declared global
// `__ending_held` (persisted and restored with globalVariables, never synced into ink). On load
// a rebuilder for the trigger's `reason` turns the descriptor back into the `proceed` that runs
// the ending, and the hold is re-established. The record is written the moment the warning is
// shown (so a reload taken with the modal open is restored, not stranded) and cleared when the
// ending finally runs.
const HELD_GLOBAL = '__ending_held';
const holdRebuilders = {};     // reason -> (record) => proceedFn | null, registered by each trigger's subsystem
let heldRecord = null;         // the descriptor mirrored into gameState.globalVariables.__ending_held

function heldGlobals() {
    return win()?.gameState?.globalVariables || null;
}

/** Mirror the held-ending descriptor into the saved globals (null clears it). */
function writeHeldRecord(record) {
    heldRecord = record || null;
    const g = heldGlobals();
    if (!g) return;
    if (record) g[HELD_GLOBAL] = record;
    else delete g[HELD_GLOBAL];
}

/**
 * A trigger's subsystem registers how to turn a held-ending descriptor back into the action that
 * runs the ending: npc-manager for `mapping`, objectives-manager for `aim`, music events for
 * `credits`. The rebuilder returns the `proceed` function, or null if it can't rebuild it.
 */
export function registerHoldRebuilder(reason, fn) {
    if (typeof reason === 'string' && typeof fn === 'function') holdRebuilders[reason] = fn;
}

// ── The ending gate ───────────────────────────────────────────────────────────────────────
// Something the player must see before a mapping opens the ending (the deduction runtime's case
// board, when a scenario has holdDebriefUntil). `due()` says it is still to be shown; `run()` shows
// it and settles once the player has seen it, or once it gives up. Only 'mapping' endings wait.
// It is not a question: it never stops a commit, a chat choice, the credits or an aim.
let gate = null;
let gateRun = null;

export function setEndingGate(g) {
    if (typeof g?.due === 'function' && typeof g?.run === 'function') gate = g;
}

export function clearEndingGate(g) {
    if (gate === g) gate = null;
}

function gateDue() {
    if (gateRun !== null) return true;
    try { return !!gate && gate.due() === true; } catch (e) { return false; }
}

/** Test seam: forget decisions, any open modal, any held ending, the gate and the saved record. */
export function _resetEndingCheck() {
    gate = null;
    gateRun = null;
    confirmed.clear();
    const g = win()?.gameState?.globalVariables;
    if (g) { delete g[CONFIRMED_GLOBAL]; delete g[CA_CLOSED_GLOBAL]; delete g[CA_RELEASED_GLOBAL]; delete g[COMMITTED_GLOBAL]; delete g[DEBRIEF_GLOBAL]; }
    debriefChat = null;
    clearStamp();
    held = null;
    heldAsk = null;
    watching = false;
    showing = null;
    finishOpen = null;
    waitingToAsk = null;
    waitingTicks = 0;
    waitGen += 1;
    caConcluded = false;
    caScreen = null;
    caShownThisLoad = false;
    caScreenOpen = false;
    caWaiting = false;
    ending = false;
    navigating = false;
    caPendingToasted = false;
    caNavigate = null;
    writeHeldRecord(null);
    const doc = typeof document !== 'undefined' ? document : null;
    doc?.getElementById(ENDING_CHECK_ID)?.remove();
}

/**
 * Whether confirmEnding would ask now: the warning applies, an optional objective is open that
 * the player has not already agreed to leave, or the question is already up. Synchronous, so a
 * caller can keep its ordinary synchronous path when the answer is plainly yes.
 */
export function endingNeedsAnswer(deps = {}) {
    if (endingIsAsking()) return true;
    if (!deps.noGate && gateDue()) return true;
    if (!endingCheckEnabled(deps.config)) return false;
    if (blockingRequired(deps).blocked) return true;
    const open = openOptionalObjectives(deps.manager);
    return open.length > 0 && !open.every((o) => isConfirmed(o.taskId));
}

/**
 * Whether the question is up now (another trigger raised it and it is not answered yet).
 * A question whose overlay has left the page without an answer (some other code removed it)
 * is answered "Keep going" here, so a stale promise can never leave every later ending
 * choice waiting on a modal nobody can see (m10 blind part 3).
 */
export function endingIsAsking() {
    if (showing === null) return false;
    const doc = typeof document !== 'undefined' ? document : null;
    if (doc && !doc.getElementById(ENDING_CHECK_ID)) {
        console.warn('[ending-check] the question\'s overlay is gone without an answer: treating it as "Keep going"');
        if (finishOpen) { try { overlayVanished = true; finishOpen(false); } finally { overlayVanished = false; } }
        else showing = null;
        return showing !== null;
    }
    return true;
}

/**
 * Answer the open question "Keep going" because the thing that raised it has gone (the phone
 * closed under its own question). Without this, "End the mission now" later commits an ending
 * whose choice was never taken, so nothing starts the debrief (m03 blind, c3e4).
 * Returns whether a question was open.
 */
export function dismissEndingQuestion() {
    if (showing === null || !finishOpen) return false;
    try { overlayVanished = true; finishOpen(false); } finally { overlayVanished = false; }
    return true;
}

/**
 * What a question asked now would list: the open optional task ids, and whether required work
 * blocks the ending (then the question is the "cannot end yet" kind). A chat remembers the ids it
 * has had a "Keep going" for, so one visit asks about the same objectives once
 * (chat-helpers.js confirmEndingBeforeChoice).
 */
export function endingQuestionIds(deps = {}) {
    const blocked = !!blockingRequired(deps).blocked;
    const ids = openOptionalObjectives(deps.manager).map((o) => o.taskId);
    return { ids, blocked };
}

/**
 * Draw the player's eye back to the open question (a choice clicked, or its number pressed,
 * while it is up): focus "Keep going" and pulse the frame. Returns whether it is up.
 */
export function nudgeEndingCheck() {
    if (!endingIsAsking()) return false;
    const doc = document;
    const overlay = doc.getElementById(ENDING_CHECK_ID);
    try { doc.getElementById('ending-check-keep')?.focus(); } catch (e) { /* jsdom without focus */ }
    const dialog = overlay?.querySelector('.ending-check-dialog');
    if (dialog) {
        dialog.classList.remove('ending-check-nudge');
        void dialog.offsetWidth;   // restart the animation
        dialog.classList.add('ending-check-nudge');
    }
    return true;
}

/**
 * Ask the player, if the warning applies. Resolves true to go ahead with the ending,
 * false to keep playing. Resolves true at once when there is nothing to warn about.
 *
 * @param {Object} [opts]
 * @param {string} [opts.reason]  where the ending came from ('tag' | 'credits' | 'aim'), for logs
 * @param {boolean} [opts.commit]  false for an early ask (`#ending_check:early`): "End the
 *   mission now" records the agreement but leaves the ending uncommitted
 * @param {Object} [deps]  test seams: { manager, config }
 */
export function confirmEnding(opts = {}, deps = {}) {
    const commits = opts.commit !== false;
    // The panel button's question is up (askEndHeldEnding): an ending is held and the player is
    // choosing whether to end it. A trigger that fires now (the held aim or credits entry again, or
    // another) stands down at once with false, as after "Keep going": its in-flight flag clears and
    // its hold() leaves the held ending and its saved record alone. End now then runs the held
    // ending, once; Keep going leaves the one hold (review R1, both majors).
    if (heldAsk && held) {
        console.log(`[ending-check] ${opts.reason || 'ending'}: the panel's question is up, standing down (the held ending answers it)`);
        return Promise.resolve(false);
    }
    if (opts.reason === 'mapping' && !deps.noGate) {
        // A sibling mapping while the gate runs stands down: the first one owns the ending. Its promise
        // is left unsettled on purpose (no lock or flag hangs on it, and it is not saved as fired).
        if (gateRun) return new Promise(() => {});
        if (gateDue()) {
            gateRun = Promise.resolve().then(() => gate.run())
                .catch((e) => console.warn('[ending-check] the ending gate failed, going ahead:', e));
            return gateRun.then((answer) => {
                gateRun = null;
                // 'kept': the player already said "Keep going" to what the gate showed; the caller holds the ending
                if (answer === 'kept') return false;
                return confirmEnding(opts, { ...deps, noGate: true });
            });
        }
    }
    deps = { ...deps, noGate: true };
    if (!endingNeedsAnswer(deps)) { if (commits) commitEnding(opts.reason || 'ending'); return Promise.resolve(true); }
    // Required work still open: the mission cannot end, so the warning says so and offers only
    // "Keep going". It never commits and never resolves true.
    const required = blockingRequired(deps);
    // Blocked: list every blocker in words the player can act on (listed), never an empty list
    const open = required.blocked ? required.listed : openOptionalObjectives(deps.manager);
    if (showing) return showing;
    if (typeof document === 'undefined') return Promise.resolve(!required.blocked);

    // Record the held trigger as soon as the warning is up, so a reload taken while the modal is
    // open (before any answer) restores the hold on load instead of stranding the mission. "End
    // the mission now" clears it below (the ending runs); "Keep going" leaves it, and holdEnding
    // rewrites the same record.
    if (opts.persist) writeHeldRecord(opts.persist);

    showing = new Promise((resolve) => {
        finishOpen = openModal(open, (endNow) => {
            showing = null;
            finishOpen = null;
            if (endNow) {
                confirmTasks(open.map((o) => o.taskId).filter(Boolean));
                writeHeldRecord(null);
                if (commits) commitEnding(opts.reason || 'end-now');
            }
            console.log(`[ending-check] ${opts.reason || 'ending'}: ${endNow ? 'end now' : 'keep going'} (${open.length} open)`);
            resolve(endNow);
        }, null, !commits, required.blocked ? required : null);
    });
    return showing;
}

/**
 * Remember an ending the player postponed, so the objectives panel can offer it and it can
 * finish by itself. `proceed` runs the ending (it must not ask again; confirmEnding answers
 * true once nothing optional is open). Only the first held ending is kept.
 */
export function holdEnding(proceed, { reason = 'ending', persist = null } = {}, deps = {}) {
    if (typeof proceed !== 'function') return false;
    // taskId: the task that runs the ending (an aim hold); it is itself listed in tasksCompleted
    // sometimes, so the required check must leave it out (endHeldEnding, the watcher).
    if (!held) held = { proceed, reason, taskId: persist?.taskId ?? null };
    // Under the panel's question a hold can only come from a trigger that stood down (confirmEnding):
    // the saved record stays the held ending's own
    if (persist && !heldAsk) writeHeldRecord(persist);
    watchObjectives(deps.manager);
    win()?.objectivesManager?.notifyListeners?.();
    return true;
}

export function hasHeldEnding() {
    return held !== null;
}

/**
 * Re-establish a held ending saved before a page reload. Reads the `__ending_held` descriptor
 * from the saved globals and asks the matching rebuilder for the `proceed` that runs the ending,
 * then holds it again: the panel button comes back and the ending runs by itself once nothing
 * optional is open. Called on game_loaded, before the scenario's own reload backstops, so a
 * sibling or backstop re-emit stands down (hasHeld) instead of asking a second time. A no-op if
 * an ending is already held this session, the game has already concluded (a stale record is
 * dropped), or no rebuilder can rebuild the trigger.
 */
export function restoreHeldEnding(deps = {}) {
    if (held) return false;
    const g = heldGlobals();
    const record = g?.[HELD_GLOBAL];
    if (!record || typeof record !== 'object' || !record.reason) return false;
    if (!endingCheckEnabled(deps.config)) { writeHeldRecord(null); return false; }
    const rebuild = holdRebuilders[record.reason];
    const proceed = rebuild ? rebuild(record) : null;
    if (typeof proceed !== 'function') {
        console.warn(`[ending-check] could not restore a held ${record.reason} ending (no rebuilder or no action)`);
        return false;   // leave the record in place; a later load may be able to rebuild it
    }
    held = { proceed, reason: record.reason, taskId: record.taskId ?? null };
    heldRecord = record;
    console.log(`[ending-check] restored a held ${record.reason} ending after reload`);
    watchObjectives(deps.manager);
    win()?.objectivesManager?.notifyListeners?.();
    return true;
}

// Phone calls plan 2.3 row 28: nothing here closes the phone ringer. "End the mission now" starts an
// ending that the server can still refuse (concludeRequires), so the ringer closes only where the
// server has agreed: scenario-music-events.js (credits) and objectives-manager.js handleMissionConcluded.

/** End the mission now, from the panel button or once nothing optional is open. */
export function endHeldEnding() {
    if (!held) return false;
    // Required work still open: the server would refuse the ending, so it stays held (no debrief to refuse)
    if (!isCaReason(held.reason) && blockingRequired({ exceptTaskId: held.taskId }).blocked) {
        try { win()?.gameAlert?.('The mission is not done yet. Finish the required objectives first.', 'info', 'Not yet', 5000); } catch (e) { /* a toast fault must never break the hold */ }
        return false;
    }
    const { proceed, reason } = held;
    held = null;
    writeHeldRecord(null);   // the hold is spent: a reload now must not restore it
    // The panel's question is up (the watcher got here first: the last optional task was done):
    // close it without an answer, so the ending runs once, from here
    if (heldAsk) { const close = heldAsk; heldAsk = null; close(false); }
    // The player asked to end it (or nothing optional is left): do not ask a second time.
    if (!isCaReason(reason)) confirmTasks(openOptionalObjectives().map((o) => o.taskId));
    if (!isCaReason(reason)) commitEnding(`held-${reason}`);
    console.log(`[ending-check] ending the held ${reason} ending`);
    try {
        const out = proceed();
        if (out && typeof out.catch === 'function') out.catch((e) => console.error('[ending-check] held ending failed:', e));
    } catch (e) {
        console.error('[ending-check] held ending failed:', e);
    }
    win()?.objectivesManager?.notifyListeners?.();
    return true;
}

/**
 * The objectives panel's End button: ask "End the mission now?" first, in the ending question's own
 * dialog (the open optional tasks, Keep going and End now), and end the held ending only on End now.
 * Esc, the X and Keep going leave it held and the button in place; nothing is saved, so a reload with
 * the question up keeps the hold (endHeldEnding clears the record). Asked for this button only: the
 * watcher and every other caller use endHeldEnding as before. A Cyber Aware held ending opens its own
 * question, and required work still open gets the "Not yet" message, so both go straight to
 * endHeldEnding. A second tap while a question is up draws the eye to it instead of opening another.
 * Returns whether the question opened.
 *
 * No other asker shares it: a trigger that fires while it is up gets false at once (confirmEnding)
 * and leaves the held ending as it is, so nothing waits on this question, End now runs the held
 * ending exactly once, and Keep going leaves one hold.
 */
export function askEndHeldEnding(deps = {}) {
    if (!held) return false;
    if (isCaReason(held.reason)) { endHeldEnding(); return false; }
    if (blockingRequired({ manager: deps.manager, exceptTaskId: held.taskId }).blocked) { endHeldEnding(); return false; }
    if (endingIsAsking()) { nudgeEndingCheck(); return false; }
    if (typeof document === 'undefined') return false;
    const open = openOptionalObjectives(deps.manager);
    // Nothing optional listed (the watcher has not run yet): the same dialog with a plain line instead of an empty list
    const copy = open.length ? null : { heading: ASK_HELD_HEADING, body: ASK_HELD_BODY };
    showing = new Promise((resolve) => {
        const finish = openModal(open, (endNow) => {
            showing = null;
            finishOpen = null;
            const closedByEnding = heldAsk === null;   // endHeldEnding closed it: the ending is already running
            heldAsk = null;
            console.log(`[ending-check] panel button: ${closedByEnding ? 'ended under the question' : endNow ? 'end now' : 'keep going'}`);
            if (!closedByEnding && endNow) endHeldEnding();
            resolve(endNow && !closedByEnding);
        }, copy, false, null, ASK_HELD_HEADING);
        finishOpen = finish;
        heldAsk = finish;
    });
    return true;
}

/** The held ending finishes by itself when the last optional objective is settled. */
function watchObjectives(manager = win()?.objectivesManager) {
    if (watching || !manager?.addListener) return;
    watching = true;
    manager.addListener(() => {
        if (held && !isCaReason(held.reason) && openOptionalObjectives(manager).length === 0
            && !blockingRequired({ manager, exceptTaskId: held.taskId }).blocked) endHeldEnding();
    });
}

// ── Cyber Aware episodes (X1) ─────────────────────────────────────────────────────────────

/** True for a Cyber Aware episode game (mission.json "title_style": "ca"). */
export function isCaEpisode(config = win()?.breakEscapeConfig) {
    return config?.missionTitleStyle === 'ca';
}

/** True once the player has chosen to end the episode (saved, so a reload keeps it). */
export function caEpisodeEnded() {
    return win()?.gameState?.globalVariables?.[CA_RELEASED_GLOBAL] === true;
}

/** Whether a CA episode is still waiting for the player to end it (the success screen's hold reads this, systems/episode-starter.js). */
export function caEpisodeHeld(config = win()?.breakEscapeConfig) {
    return isCaEpisode(config) && !caEpisodeEnded();
}

let caConcluded = false;       // the server has concluded the episode (a success screen was asked for this load)
let caScreen = null;           // the last conclusionScreen object
let caShownThisLoad = false;   // the conclusion screen has opened this load
let caScreenOpen = false;
let caWaiting = false;
let ending = false;            // endCaEpisode is running
let navigating = false;        // the player is leaving
let caPendingToasted = false;
let caNavigate = null;         // test seam (default window.returnToMissions)

/** Test seam: replace the call that leaves the game. */
export function _setCaNavigate(fn) { caNavigate = typeof fn === 'function' ? fn : null; }

/** success-screen.js tells this module the server has concluded the episode (before its own guards). */
export function noteCaConcluded(screen) {
    caConcluded = true;
    if (screen && typeof screen === 'object') caScreen = screen;
}

/** The server has concluded the episode: noted this load, or the game loaded already concluded. */
export function isCaConcluded() {
    return caConcluded || !!win()?.breakEscapeConfig?.missionConcludedAt;
}

function returnLabelFor(screen) {
    let label = null;
    try { label = win()?.successReturnLabel?.(screen || {}); } catch (e) { /* fall back */ }
    return typeof label === 'string' && label ? label : 'Return to episodes';
}

/** The first open required task, for the "ends once this is done" line. */
function firstOpenRequiredTitle() {
    const aims = win()?.objectivesManager?.aims;
    if (!Array.isArray(aims)) return '';
    for (const aim of aims) {
        if (!aim || aim.status !== 'active') continue;
        for (const t of aim.tasks || []) {
            if (t && t.status === 'active' && t.optional !== true && aim.optional !== true) return String(t.title || '');
        }
    }
    return '';
}

/** "The episode ends once this is done: <task>." or the last-task line. */
export function caPendingLine() {
    const title = firstOpenRequiredTitle().trim();
    return title ? `${CA_PENDING_LEAD}: ${title}.` : CA_PENDING_LAST;
}

function raiseCaPendingToast() {
    try { win()?.gameAlert?.(caPendingLine(), 'info', 'Episode', 7000, { whole: true }); } catch (e) { /* a toast fault must never break the end */ }
}

function setCaReleased() {
    const g = win()?.gameState?.globalVariables;
    if (g) g[CA_RELEASED_GLOBAL] = true;
}

function holdCaEnding() {
    return holdEnding(() => endCaEpisode(), { reason: CA_REASON });
}

/**
 * The only way a CA ending starts (End on the question, the panel's "End the episode", the reload
 * restore, ca04's kiosk button). Lifts the success-screen hold, then opens the conclusion screen
 * if the server has concluded; if not, says what is still to do and the screen opens when it does.
 */
export function endCaEpisode(deps = {}) {
    if (ending || navigating) return false;
    ending = true;
    try {
        held = null;
        writeHeldRecord(null);
        setCaReleased();
        if (isCaConcluded()) {
            showCaConclusion(caScreen, deps);
        } else {
            raiseCaPendingToast();
        }
    } finally {
        ending = false;
    }
    win()?.objectivesManager?.notifyListeners?.();
    return true;
}

function episodeNoDebrief() {
    return win()?.episodeHasDebrief?.() !== true;
}

/**
 * The conclusion reaches a CA episode (success-screen.js openNow): wait for a quiet scene, then open
 * the conclusion screen. A no-debrief episode ends here. Returns true when it opened or will.
 */
export function showCaEnd(screen, deps = {}) {
    if (screen && typeof screen === 'object') caScreen = screen;
    if (ending || navigating || caScreenOpen || caShownThisLoad || caWaiting || showing) return false;
    if (held?.reason === CA_DONE) return false;
    if (typeof document === 'undefined') return false;
    if (!caEpisodeEnded() && !episodeNoDebrief()) return false;   // a debrief episode opens only after End
    const schedule = deps.schedule || ((fn, ms) => setTimeout(fn, ms));
    let ticks = 0;
    const gen = waitGen;
    const open = () => {
        caWaiting = false;
        if (gen !== waitGen || ending || navigating || caScreenOpen || caShownThisLoad || held?.reason === CA_DONE) return;
        if (!caEpisodeEnded()) setCaReleased();
        showCaConclusion(caScreen, deps);
        win()?.objectivesManager?.notifyListeners?.();
    };
    const tick = () => {
        if (gen !== waitGen) { caWaiting = false; return; }
        if (otherSceneOpen(deps.ignore) && ticks++ < CA_WAIT_LIMIT) { schedule(tick, deps.pollMs ?? CA_WAIT_MS); return; }
        open();
    };
    if (!otherSceneOpen(deps.ignore)) { open(); return true; }
    caWaiting = true;
    schedule(tick, deps.pollMs ?? CA_WAIT_MS);
    return true;
}

/** Leave the episode: sync the ended flag (raced against 1.5 s), then the navigate seam. */
export async function leaveCaEpisode(deps = {}) {
    if (navigating) return false;
    navigating = true;
    const w = win();
    if (w?.player) w.player.disableMovement = true;
    const btn = typeof document !== 'undefined' ? document.getElementById(CA_RETURN_ID) : null;
    if (btn) btn.disabled = true;
    // A failed leave gives the player their movement back and a way to try again: the screen's button when it is
    // still up, otherwise the panel's (the hold the panel route cleared before it called us).
    const failed = () => {
        navigating = false;
        // R2 r2-m1: the conclusion screen keeps movement off until it closes; give movement back only off-screen
        if (w?.player && !caScreenOpen) w.player.disableMovement = false;
        if (btn) btn.disabled = false;
        if (!caScreenOpen) holdEnding(() => leaveCaEpisode(deps), { reason: CA_DONE });
    };
    try {
        if (typeof w?.stateSync?.sync === 'function') {
            const schedule = deps.schedule || ((fn, ms) => setTimeout(fn, ms));
            const clear = deps.clear || ((h) => clearTimeout(h));
            let timer = null;
            const timeout = new Promise((resolve) => { timer = schedule(resolve, CA_SYNC_RACE_MS); });
            try { await Promise.race([Promise.resolve().then(() => w.stateSync.sync()), timeout]); }
            catch (e) { console.warn('[ending-check] sync before leaving failed:', e); }
            finally { clear(timer); }
        }
        const go = caNavigate || w?.returnToMissions;
        if (typeof go !== 'function') {
            console.error('[ending-check] no way to leave the episode (returnToMissions missing)');
            failed();
            return false;
        }
        go();
        return true;
    } catch (e) {
        console.error('[ending-check] leaving the episode failed:', e);
        failed();
        return false;
    }
}

/** The conclusion screen: heading, optional body, one button; X (or Esc) hands the way out to the panel. */
function showCaConclusion(screen, deps = {}) {
    if (caScreenOpen || typeof document === 'undefined') return false;
    caShownThisLoad = true;
    const aimScreen = Array.isArray(win()?.objectivesManager?.aims)
        ? win().objectivesManager.aims.find((a) => a && a.missionConclusion)?.conclusionScreen : null;
    const str = (v) => (typeof v === 'string' && v.trim() ? v.trim() : '');
    const heading = str(screen?.title) || str(aimScreen?.title) || CA_HEADING;
    const body = episodeNoDebrief() ? str(screen?.body) : '';
    // A debrief episode's body is blanked (the send-off showed in the question); it gets the recap instead.
    let recap = null;
    if (!episodeNoDebrief()) { try { recap = win()?.episodeEndRecap?.() || null; } catch (e) { recap = null; } }
    else {
        // A no-debrief episode (ca00) keeps its body; it gets a recap block only when it carries a research cue.
        try { const r = win()?.episodeEndRecap?.(); recap = r?.research ? { research: r.research, habit: r.habit } : null; } catch (e) { recap = null; }
    }
    caScreenOpen = true;
    openModal([], () => {
        caScreenOpen = false;
        // X or Esc: the episode has ended; the panel keeps the way out. A reload replays this screen.
        if (!navigating) holdEnding(() => leaveCaEpisode(deps), { reason: CA_DONE });
    }, {
        heading, body, recap, end: returnLabelFor(screen), endId: CA_RETURN_ID, single: true, quietMs: CA_END_QUIET_MS,
        onPrimary: () => { leaveCaEpisode(deps); },
        blockClose: () => navigating
    });
    return true;
}

/**
 * The debrief has been finished (Finish, or the finished panel closing after it): ask the player to end the
 * episode. Does nothing outside a CA episode, once it is ended, while it is already held (the
 * panel button is there) or while the question is up. Resolves true when the episode ended,
 * false otherwise.
 */
export function confirmCaEpisodeEnd(deps = {}) {
    // `reask`: the player kept looking around, came back and finished again; put the question again.
    const reask = deps.reask === true && held?.reason === CA_REASON;
    if (!caEpisodeHeld(deps.config) || (held && !reask) || showing || typeof document === 'undefined') return Promise.resolve(false);
    const g = win()?.gameState?.globalVariables;
    // m-B1: the debrief is finished from here on, so a reload while the question waits still gets the
    // held "End the episode" button back (restoreCaEpisodeHold reads this).
    if (g) g[CA_CLOSED_GLOBAL] = true;
    // CA R5 E2b: never open over a conversation or another minigame (a finish card mid-chat, a closing
    // beat still to play). Wait, polling like the step-away watch, and ask once nothing else is open.
    // The scene that is closing now (deps.ignore) and a scene whose container has left the page do not count.
    // B1: a reaction (a colleague's bark that fell due while the kiosk was open) is seen and heard first.
    if (!deps.forceOpen && (otherSceneOpen(deps.ignore) || reactionDue())) {
        if (!waitingToAsk) {
            const gen = waitGen;
            const schedule = deps.schedule || ((fn, ms) => setTimeout(fn, ms));
            const now = deps.now || (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
            // Wall-clock time spent waiting on reactions with no scene open: a throttled timer does not stretch the cap
            let reactionMs = 0;
            let mostDue = 0;
            // R2 m1: reactionMs when a reaction voice was last seen playing; the base cap counts from there
            let voiceAnchor = 0;
            let last = now();
            const started = last;
            waitingToAsk = new Promise((resolve) => {
                const tick = () => {
                    if (gen !== waitGen) { resolve(false); return; }
                    const t = now();
                    const sceneOpen = otherSceneOpen(deps.ignore);
                    if (!sceneOpen) reactionMs += Math.max(0, t - last);
                    last = t;
                    if (sceneOpen) {
                        if (waitingTicks++ < CA_WAIT_LIMIT) { schedule(tick, deps.pollMs ?? CA_WAIT_MS); return; }
                    } else if (reactionDue()) {
                        mostDue = Math.max(mostDue, reactionCount());
                        const playing = reactionVoicePlayingNow();
                        if (playing && reactionMs <= CA_REACTION_MAX_MS) voiceAnchor = reactionMs;
                        // Waiting on a voice: the ceiling. Once it ends, each reaction gets its base allowance from that moment.
                        const allowed = playing ? CA_REACTION_MAX_MS : voiceAnchor + reactionCapMs(mostDue, false);
                        if (reactionMs <= allowed) {
                            schedule(tick, deps.pollMs ?? CA_WAIT_MS);
                            return;
                        }
                        // m2: the cap fired with a reaction still live; expire it so later asks do not each wait the cap
                        try { win()?.npcManager?.expireReactions?.('cap'); } catch (e) { /* never block the question */ }
                    }
                    waitingToAsk = null;
                    waitingTicks = 0;
                    console.log(`[ending-check] ca-episode: question opened (waited ${Math.round(t - started)} ms in total, ${Math.round(reactionMs)} ms on reactions)`);
                    resolve(confirmCaEpisodeEnd({ ...deps, forceOpen: true }));
                };
                schedule(tick, deps.pollMs ?? CA_WAIT_MS);
            });
        }
        return waitingToAsk;
    }
    // m-B4: a CA game skips the finished card, so the episode's authored finished text (deps.finished) leads the body.
    const lead = [...(typeof deps.finished === 'string' ? [deps.finished] : []), ...(Array.isArray(deps.lines) ? deps.lines : [])];
    const concluded = isCaConcluded();
    const body = [...lead.filter((l) => typeof l === 'string' && l.trim()), ...endAfterLines(g), CA_BODY, ...(concluded ? [] : [caPendingLine()])];
    const copy = { heading: concluded ? CA_HEADING : CA_UNCONCLUDED_HEADING, body: body.join('\n\n'), end: CA_END_LABEL, keep: CA_KEEP_LABEL };
    showing = new Promise((resolve) => {
        finishOpen = openModal([], (endNow) => {
            showing = null;
            finishOpen = null;
            if (endNow) { if (reask) endHeldEnding(); else endCaEpisode(deps); }
            else {
                if (!reask) holdCaEnding();
                // ca16 R5 (n-8/d-2): say how to get back to the end once the player chooses to look around.
                // Only the first time (m1: a re-ask must not repeat it) and only on a real choice (nit2: not a vanished overlay).
                if (!reask && !overlayVanished) try { win()?.gameAlert?.(CA_KEEP_HINT, 'info', CA_HEADING, 7000, { whole: true }); } catch (e) { /* a toast fault must never break the choice */ }
            }
            console.log(`[ending-check] ca-episode: ${endNow ? 'end the episode' : 'keep looking around'}`);
            resolve(endNow);
        }, copy);
    });
    return showing;
}

/** B1: a bark reaction is parked behind a minigame or still being seen and heard (npc-manager dueReactions). */
function reactionDue() {
    try { return win()?.npcManager?.dueReactions?.() > 0; } catch (e) { return false; }
}

function reactionCount() {
    try { return win()?.npcManager?.dueReactions?.() || 0; } catch (e) { return 0; }
}

/**
 * B1 m3: how long the question waits on reactions. The base covers one cached line; each further
 * held reaction adds CA_REACTION_PER_MS, and while a reaction's voice is actually playing (an uncached
 * line generated on demand) the cap rises to CA_REACTION_MAX_MS, so a line is never cut mid-speech.
 * Never held forever: the ceiling is fixed.
 */
export function reactionCapMs(count = 1, withVoice = true) {
    let cap = Math.min(CA_REACTION_MAX_MS, CA_REACTION_WAIT_MS + Math.max(0, count - 1) * CA_REACTION_PER_MS);
    if (withVoice && reactionVoicePlayingNow()) cap = CA_REACTION_MAX_MS;
    return cap;
}

function reactionVoicePlayingNow() {
    try { return !!win()?.npcManager?.reactionVoicePlaying?.(); } catch (e) { return false; }
}

/** A minigame other than `ignore` is open and still on the page. */
function otherSceneOpen(ignore) {
    const cur = win()?.MinigameFramework?.currentMinigame;
    if (!cur || cur === ignore) return false;
    const box = cur.container;
    if (box && box.isConnected === false) return false;
    return true;
}

let waitingToAsk = null;
let waitingTicks = 0;
let waitGen = 0;
export const CA_WAIT_MS = 500;
export const CA_REACTION_WAIT_MS = 25000; // B1: longest the question waits on a due reaction (a bark line stays up 20 s at most)
export const CA_REACTION_PER_MS = 9000;  // B1 m3: extra wait for each further held reaction (about one line and its tail)
export const CA_REACTION_MAX_MS = 60000; // B1 m3: ceiling while several are held or a voice is playing
export const CA_WAIT_LIMIT = 180; // 90 seconds of polling, then ask anyway (a stuck scene must not hide the question)

/**
 * CA R5 E2b: the episode's optional `endAfter: [{ global, line }]`. Each entry whose global is still
 * false adds its line to the question (for example a closing word at a desk). End stays allowed.
 */
export function endAfterLines(globals = win()?.gameState?.globalVariables) {
    const list = win()?.gameScenario?.social?.awarenessEpisode?.endAfter;
    if (!Array.isArray(list)) return [];
    return list
        .filter((e) => e && typeof e === 'object' && typeof e.global === 'string' && typeof e.line === 'string' && e.line.trim() && !globals?.[e.global])
        .map((e) => e.line);
}

/**
 * On load: a CA player who had finished the debrief and not ended gets the panel button back. A save made
 * before the end was offered only after Finish may hold the closed flag after an X on unfinished results;
 * it is honoured the same way (the kiosk still opens the results with Finish, which asks again).
 */
export function restoreCaEpisodeHold(deps = {}) {
    // Ended before the server concluded, then reloaded: say again what the episode is waiting for (once).
    if (isCaEpisode(deps.config) && caEpisodeEnded() && !isCaConcluded() && !caPendingToasted) {
        caPendingToasted = true;
        raiseCaPendingToast();
        return false;
    }
    if (held || !caEpisodeHeld(deps.config)) return false;
    if (win()?.gameState?.globalVariables?.[CA_CLOSED_GLOBAL] !== true) return false;
    return holdCaEnding();
}

/** The label of the panel button for the held ending: CA says "End the episode". */
export function heldEndingLabel() {
    if (held?.reason === CA_DONE) return returnLabelFor(caScreen);
    return held?.reason === CA_REASON ? CA_END_LABEL : PANEL_BUTTON_LABEL;
}

function openModal(open, done, copy = null, early = false, blocked = null, heading = null) {
    const doc = document;
    // Required work still open keeps its own wording: nothing can go on from there either way.
    early = early && !blocked;
    const overlay = doc.createElement('div');
    overlay.id = ENDING_CHECK_ID;
    overlay.className = 'ending-check-overlay';
    overlay.setAttribute('data-blocks-ring', '');   // the ending question holds a ring too
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'ending-check-title');
    // The same frame as the confirm and display dialogs (notifications.css, ui-themes.css 9-slice
    // skin); the ending rules at the end of notifications.css lift it above the phone and minigames.
    overlay.classList.add('game-confirm-overlay');
    const dialog = doc.createElement('div');
    dialog.className = 'game-confirm-dialog game-display-dialog ending-check-dialog';
    overlay.appendChild(dialog);

    // The X means "Keep going", the same answer as the first button.
    const closeBtn = doc.createElement('button');
    closeBtn.type = 'button';
    closeBtn.id = 'ending-check-close';
    closeBtn.className = 'game-modal-close';
    const keepLabel = copy?.keep || (early ? EARLY_KEEP_LABEL : KEEP_LABEL);
    closeBtn.setAttribute('aria-label', copy?.single ? 'Close' : keepLabel);
    closeBtn.textContent = '\u00d7';
    dialog.appendChild(closeBtn);

    const title = doc.createElement('h1');
    title.id = 'ending-check-title';
    title.className = 'game-display-title ending-check-heading';
    title.textContent = displayDashes(copy?.heading || heading || (early ? EARLY_HEADING : HEADING));
    dialog.appendChild(title);

    // The text and the objectives list scroll inside the frame; the clock, the question and the buttons do not.
    const content = doc.createElement('div');
    content.className = 'ending-check-content pixel-scroll';
    dialog.appendChild(content);

    const intro = doc.createElement('p');
    intro.className = 'ending-check-intro game-confirm-message';
    // A CA body may hold several paragraphs (send-off, a pending closing beat, the standing line).
    // Blocked: the count is every blocker (the list may fold several into an aim or one plain line)
    const paras = copy ? String(copy.body).split(/\n\n/) : [blocked ? blockedIntroText(blocked.open.length + blocked.hidden) : introText(open.length, early)];
    intro.textContent = displayDashes(paras[0]);
    if (paras[0] || !copy?.single) content.appendChild(intro);   // a single-button screen may have no body at all
    for (const more of paras.slice(1)) {
        const p = doc.createElement('p');
        p.className = 'ending-check-intro game-confirm-message';
        p.textContent = displayDashes(more);
        content.appendChild(p);
    }

    // The CA recap (a debrief episode's end card): band headline, the score row, one habit line, an optional research cue and an optional next line. textContent only.
    if (copy?.recap) {
        const r = copy.recap;
        const box = doc.createElement('div');
        box.className = 'ca-end-recap';
        const add = (cls, text) => {
            if (!text) return;
            const p = doc.createElement('p');
            p.className = cls;
            p.textContent = displayDashes(text);
            box.appendChild(p);
        };
        add('ca-end-recap-headline', r.headline);
        if (Number.isFinite(r.percent)) add('ca-end-recap-score', `How much you read right: ${r.percent}%`);
        add('ca-end-recap-habit', r.habit);
        if (r.research) add('ca-end-recap-research', `This week: ${r.research}`);
        add('ca-end-recap-next', r.next);
        if (box.childNodes.length) content.appendChild(box);
    }

    // The intro already says they are optional, so a scenario's own "Optional:" lead-in is dropped
    // (some titles carry it, some, in an optional aim, do not: the list reads the same either way).
    const list = doc.createElement('ul');
    list.className = 'ending-check-list';
    const extra = [];
    const plainLines = copy ? [] : open.filter((o) => o.plain);
    (copy ? [] : open.filter((o) => !o.plain)).forEach((o, i) => {
        const li = doc.createElement('li');
        li.textContent = displayDashes(plainTitle(o.title));
        if (i >= LIST_VISIBLE) { li.hidden = true; extra.push(li); }
        list.appendChild(li);
    });
    if (!copy) content.appendChild(list);
    let more = null;
    if (extra.length) {
        // A long list shows its first few and folds the rest behind a toggle.
        more = doc.createElement('button');
        more.type = 'button';
        more.id = 'ending-check-more';
        more.className = 'ending-check-more';
        more.setAttribute('aria-expanded', 'false');
        more.setAttribute('aria-controls', 'ending-check-list');
        list.id = 'ending-check-list';
        more.textContent = moreLabel(extra.length, false);
        more.addEventListener('click', () => {
            const show = more.getAttribute('aria-expanded') !== 'true';
            extra.forEach((li) => { li.hidden = !show; });
            more.setAttribute('aria-expanded', String(show));
            more.textContent = moreLabel(extra.length, show);
            // On a short screen the new lines open below the fold: bring the first of them to the top.
            if (show) {
                const from = extra[0].getBoundingClientRect().top - content.getBoundingClientRect().top;
                if (from > 0) content.scrollTop += from;
            }
        });
        content.appendChild(more);
    }
    // The plain "not reached yet" line sits outside the list, so the fold can never hide it
    for (const o of plainLines) {
        const p = doc.createElement('p');
        p.className = 'ending-check-plain game-confirm-message';
        p.textContent = displayDashes(o.title);
        content.appendChild(p);
    }

    const ask = doc.createElement('p');
    ask.className = 'ending-check-ask game-confirm-message';
    ask.textContent = early ? EARLY_ASK : 'End the mission now, or keep going?';
    // A running HUD clock goes above the question, kept live while the question is open
    // (the clocks keep running under it); the interval stops on an answer or once the overlay is gone.
    // Both sit outside the scrolling part, so a long list on a short screen never hides them.
    const foot = doc.createElement('div');
    foot.className = 'ending-check-foot';
    let clockTimer = null;
    if (!copy && !blocked) {
        const clock = doc.createElement('p');
        clock.className = 'ending-check-clock game-confirm-message';
        const refresh = () => {
            let lines = [];
            try { lines = win()?.scenarioTimerUI?.runningClockLines?.() || []; } catch (e) { lines = []; }
            const text = clockLineText(lines);
            clock.textContent = displayDashes(text);
            clock.hidden = !text;
        };
        refresh();
        foot.appendChild(clock);
        clockTimer = setInterval(() => {
            if (!overlay.isConnected) { clearInterval(clockTimer); clockTimer = null; return; }
            refresh();
        }, CLOCK_REFRESH_MS);
    }
    if (!copy && !blocked) {
        foot.appendChild(ask);
        dialog.appendChild(foot);
    }

    const row = doc.createElement('div');
    row.className = 'game-confirm-buttons ending-check-buttons';
    const w = win();
    const movementBefore = w?.player ? !!w.player.disableMovement : null;
    const previousFocus = doc.activeElement;
    let finished = false;
    let keyHandler = null;
    const quietUntil = copy?.quietMs ? Date.now() + copy.quietMs : 0;
    const quiet = () => Date.now() < quietUntil;
    const finish = (endNow) => {
        if (finished) return;
        if (copy?.blockClose?.()) return;   // leaving: X and Esc do nothing
        finished = true;
        if (clockTimer) { clearInterval(clockTimer); clockTimer = null; }
        overlay.remove();
        try { w?.modalDialogClosed?.(); } catch (e) { /* a toast-hold fault must never keep the question open */ }
        if (keyHandler) w?.removeEventListener('keydown', keyHandler, true);
        try { if (previousFocus && previousFocus.isConnected && previousFocus.focus) previousFocus.focus(); } catch (e) { /* best effort */ }
        if (w?.player && movementBefore !== null) w.player.disableMovement = movementBefore;
        done(endNow);
    };
    const button = (id, label, primary, endNow, onClick = null) => {
        const b = doc.createElement('button');
        b.id = id;
        b.type = 'button';
        b.textContent = label;
        b.className = `game-confirm-btn ${primary ? 'game-confirm-ok' : 'game-confirm-cancel'}`;
        b.addEventListener('click', onClick || (() => finish(endNow)));
        row.appendChild(b);
        return b;
    };
    // Keep going is first and has the focus: Enter or Esc never ends the mission by accident.
    const keep = copy?.single ? null : button('ending-check-keep', keepLabel, true, false);
    // Required work open: no way to end from here, only "Keep going" (and the X)
    const endBtn = blocked ? null
        : copy?.single
            ? button(copy.endId || 'ending-check-end', copy.end || END_LABEL, true, true, () => { if (!quiet()) copy.onPrimary?.(); })
            : button('ending-check-end', copy?.end || (early ? EARLY_END_LABEL : END_LABEL), false, true);
    closeBtn.addEventListener('click', () => { if (!quiet()) finish(false); });   // Esc is never held back
    dialog.appendChild(row);
    doc.body.appendChild(overlay);
    // Part of the toast hold with gameDisplay and gameConfirm (notifications.js).
    try { w?.modalDialogOpened?.(); } catch (e) { /* a toast-hold fault must never break the question */ }

    if (w?.player) w.player.disableMovement = true;
    keyHandler = (e) => {
        if (finished) return;
        const key = e.key;
        if (key === 'Escape') {
            e.preventDefault();
            finish(false);
        } else if (key === 'Tab' || key === 'ArrowLeft' || key === 'ArrowRight' ||
                   key === 'ArrowUp' || key === 'ArrowDown') {
            // Focus cycles over X, Keep going and End; Tab and the arrows never reach the page behind.
            e.preventDefault();
            const order = [closeBtn, more, keep, endBtn].filter(Boolean);
            const at = order.indexOf(doc.activeElement);
            const back = (key === 'Tab' && e.shiftKey) || key === 'ArrowLeft' || key === 'ArrowUp';
            const next = at < 0 ? (back ? order.length - 1 : 0)
                : (at + (back ? order.length - 1 : 1)) % order.length;
            try { order[next].focus(); } catch (err) { /* jsdom without focus */ }
        } else if ((key === 'Enter' || key === ' ') && !(e.target && overlay.contains(e.target))) {
            // Focus has drifted outside the dialog: do not let Enter or Space press the page behind.
            e.preventDefault();
        } else if ((key === 'Enter' || key === ' ') && e.repeat && copy?.single) {
            // Enter held down since the question before: it must not press this screen's buttons, however long.
            e.preventDefault();
        }
        e.stopPropagation();
    };
    w?.addEventListener('keydown', keyHandler, true);
    // The one-button conclusion screen can open by itself while the player is pressing Enter or Space through a
    // scene, so the focus starts on the X, not on Return: a stray key closes the screen and never leaves the game.
    // Tab and the arrows still reach Return.
    try { (copy?.single ? closeBtn : (keep || endBtn)).focus(); } catch (e) { /* jsdom without focus */ }
    return finish;
}

if (typeof window !== 'undefined') {
    window.endingCheck = {
        confirm: confirmEnding,
        commit: commitEnding,
        commitIfNoQuestion,
        uncommit: uncommitEnding,
        committed: endingCommitted,
        hold: holdEnding,
        hasHeld: hasHeldEnding,
        endHeld: endHeldEnding,
        askEndHeld: askEndHeldEnding,
        needsAnswer: endingNeedsAnswer,
        setGate: setEndingGate,
        clearGate: clearEndingGate,
        isAsking: endingIsAsking,
        questionIds: endingQuestionIds,
        dismissQuestion: dismissEndingQuestion,
        nudge: nudgeEndingCheck,
        openOptional: openOptionalObjectives,
        blockingRequired,
        refusedToastText,
        enabled: endingCheckEnabled,
        registerRebuilder: registerHoldRebuilder,
        restoreHeld: restoreHeldEnding,
        confirmOpen: confirmOpenObjectives,
        heldRecord: () => heldRecord,
        isCa: isCaEpisode,
        caHeld: caEpisodeHeld,
        caEnded: caEpisodeEnded,
        confirmCaEnd: confirmCaEpisodeEnd,
        restoreCaHold: restoreCaEpisodeHold,
        heldLabel: heldEndingLabel,
        heldReason: () => held?.reason ?? null,
        showCaEnd,
        endCa: endCaEpisode,
        noteConcluded: noteCaConcluded,
        caConcluded: isCaConcluded,
        beginDebrief,
        endDebrief,
        debriefBegun,
        noteMappingChatOpened,
        noteChatOpened,
        noteChatChoice,
        noteChatChoicesShown,
        noteTaskCompleted,
        noteChatClosed,
        debriefReason,
        debriefBegunSavedAt,
        armedInSavedDebrief,
        endingMappingAnswer,
        noteEndingRefused,
        debriefOwnFrom
    };
}
