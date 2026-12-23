/**
 * companion/context.js - where the player was when they left feedback.
 *
 * Reads the game through the dev-only test bridge (window.__test) and nothing else. It
 * never reads the `value` of an input, textarea or select, never takes the bridge's
 * globals or inventory, and takes a minigame's visible text only when the minigame is on
 * the allowlist below (review S1). Every other minigame gives just { id, title }.
 * Event log entries keep their event name and a few id fields, never `data` (review S2).
 */
import { maskText, stripUrlQueries } from './redact.js';

/** Minigames whose visible text may be kept (masked). A keypad, password or flag screen never is. */
export const TEXT_ALLOW = new Set(['person-chat', 'phone-chat', 'notes', 'text-file', 'container']);

/** Event families that mark a story beat. Globals, items and player events are left out. */
const BEAT = /^(room_|conversation_|aim_|task_|objective_|minigame_|mission_|door_)/;
/** Data fields kept from a beat: ids only, and only when they look like ids. */
const ID_KEYS = ['roomId', 'npcId', 'objectId', 'aimId', 'taskId', 'objectiveId', 'minigameId', 'doorId', 'id'];
const ID_SHAPE = /^[\w:.\->]{1,64}$/;

const LINES_KEPT = 6;
const ERRORS_KEPT = 10;
const EVENTS_KEPT = 20;
const NEAREST_KEPT = 8;

const conversation = { npc: null, lines: [] };
const errors = [];

function safe(fn, fallback = null) {
    try { return fn(); } catch (e) { return fallback; }
}

function str(v, max = 120) {
    return typeof v === 'string' ? v.slice(0, max) : null;
}

/** The minigame summary, with text only for the allowlist. `full` is the bridge's minigame getState(). */
export function minigameContext(summary, full) {
    if (!summary) return null;
    const id = str(summary.id, 64);
    const out = { id, title: maskText(summary.title, 120) };
    if (!TEXT_ALLOW.has(id) || !full) return out;
    // Text only: `fields` and `controls` are never copied (a field may hold what was typed)
    if (typeof full.text === 'string') out.text = maskText(full.text, 1200);
    return out;
}

/** Records the line on screen in a person or phone chat, so a later item carries the last few. */
export function noteDialogue(dialogue) {
    if (!dialogue || typeof dialogue.text !== 'string' || !dialogue.text.trim()) return;
    const npc = str(dialogue.npcId, 64);
    if (npc !== conversation.npc) { conversation.npc = npc; conversation.lines = []; }
    const line = { speaker: maskText(dialogue.speaker, 64), text: maskText(dialogue.text, 400) };
    const last = conversation.lines[conversation.lines.length - 1];
    if (last && last.text === line.text && last.speaker === line.speaker) return;
    conversation.lines.push(line);
    if (conversation.lines.length > LINES_KEPT) conversation.lines.shift();
}

export function resetConversation() {
    conversation.npc = null;
    conversation.lines = [];
}

function conversationContext(dialogue) {
    if (dialogue) noteDialogue(dialogue);
    if (!dialogue && !conversation.lines.length) return null;
    const choices = Array.isArray(dialogue?.choices)
        ? dialogue.choices.slice(0, 8).map(c => maskText(c?.text, 200)) : [];
    return { npc: conversation.npc, lines: conversation.lines.map(l => ({ ...l })), choices };
}

export function beatEvents(entries) {
    if (!Array.isArray(entries)) return [];
    const out = [];
    for (const e of entries) {
        if (!e || e.kind !== 'event' || typeof e.event !== 'string' || !BEAT.test(e.event)) continue;
        const item = { event: e.event.slice(0, 64) };
        const d = e.data;
        if (d && typeof d === 'object') {
            for (const k of ID_KEYS) if (typeof d[k] === 'string' && ID_SHAPE.test(d[k])) item[k] = d[k];
        }
        out.push(item);
    }
    return out.slice(-EVENTS_KEPT);
}

function objectivesContext(obj) {
    const aims = Array.isArray(obj?.aims) ? obj.aims : [];
    return aims.filter(a => a && a.status !== 'completed' && a.status !== 'locked').slice(0, 10).map(a => ({
        id: str(a.id, 64),
        title: str(a.title, 120),
        tasks: (Array.isArray(a.tasks) ? a.tasks : [])
            .filter(t => t && (t.status === 'active' || t.status === 'unlocked'))
            .slice(0, 10).map(t => ({ id: str(t.id, 64), title: str(t.title, 120) }))
    }));
}

function nearestContext(nearby) {
    if (!Array.isArray(nearby)) return [];
    return nearby.filter(Boolean)
        .slice().sort((a, b) => (a.distance ?? 1e9) - (b.distance ?? 1e9))
        .slice(0, NEAREST_KEPT)
        .map(n => ({ id: str(n.id, 96), kind: str(n.kind || n.type, 16) }));
}

/**
 * Keeps the last console errors (URL queries cut, masked, 200 chars each). Wraps console.error once and
 * listens for uncaught errors. Returns false if already installed.
 */
export function installErrorRing(win = globalThis) {
    if (!win || win.__beCompanionErrors) return false;
    win.__beCompanionErrors = true;
    const push = (msg) => {
        errors.push(maskText(stripUrlQueries(String(msg)), 200));
        if (errors.length > ERRORS_KEPT) errors.shift();
    };
    const con = win.console;
    if (con && typeof con.error === 'function') {
        const orig = con.error.bind(con);
        con.error = (...args) => {
            safe(() => push(args.map(a => (a instanceof Error ? a.message : typeof a === 'string' ? a : safe(() => JSON.stringify(a), String(a)))).join(' ')));
            return orig(...args);
        };
    }
    win.addEventListener?.('error', (e) => safe(() => push(e?.message || 'error')));
    win.addEventListener?.('unhandledrejection', (e) => safe(() => push(e?.reason?.message || String(e?.reason))));
    return true;
}

export function recentErrors() {
    return errors.slice();
}

/** Whether a picture of the game may be taken now: never over a minigame outside the allowlist. */
export function pictureAllowed(win = globalThis) {
    const mg = safe(() => win.__test?.getState?.()?.activeMinigame);
    return !mg || TEXT_ALLOW.has(mg.id);
}

/** The context object attached to a feedback item (PLAN section 5, slice 1 subset). */
export function buildContext(win = globalThis) {
    const bridge = win.__test;
    const st = safe(() => bridge?.getState?.()) || {};
    const summary = st.activeMinigame || null;
    const full = summary && TEXT_ALLOW.has(summary.id) ? safe(() => bridge?.minigame?.getState?.()) : null;
    const dialogue = (summary && (summary.id === 'person-chat' || summary.id === 'phone-chat')) ? (full?.dialogue || st.dialogue || null) : null;
    const p = st.player || null;
    return {
        scenario: str(st.scenario, 96),
        driver: 'owner',
        room: str(st.room, 64),
        position: p ? { x: typeof p.x === 'number' ? p.x : null, y: typeof p.y === 'number' ? p.y : null } : null,
        facing: str(p?.direction, 16),
        nearest: nearestContext(st.nearby),
        minigame: minigameContext(summary, full),
        conversation: summary?.id === 'person-chat' || summary?.id === 'phone-chat' ? conversationContext(dialogue) : null,
        objectives: objectivesContext(st.objectives),
        events: beatEvents(safe(() => bridge?.peekLog?.(80), [])),
        errors: recentErrors(),
        viewport: {
            w: win.innerWidth || null,
            h: win.innerHeight || null,
            dpr: win.devicePixelRatio || 1
        },
        page_time: new Date().toISOString()
    };
}

/** Cuts a context down until its JSON fits `maxBytes`, dropping the bulkiest parts first. */
export function fitContext(ctx, maxBytes = 60 * 1024) {
    const size = (c) => new TextEncoder().encode(JSON.stringify(c)).length;
    if (!ctx || size(ctx) <= maxBytes) return ctx;
    const out = { ...ctx };
    for (const drop of ['errors', 'events', 'nearest', 'conversation', 'objectives']) {
        delete out[drop];
        out.trimmed = true;
        if (size(out) <= maxBytes) return out;
    }
    if (out.minigame) out.minigame = { id: out.minigame.id, title: out.minigame.title };
    return size(out) <= maxBytes ? out : { room: out.room, trimmed: true };
}

/** Whether one TTSManager (systems/tts-manager.js isPlaying) is speaking: its flag, and audio not ended. */
function ttsPlaying(t) {
    if (!t || typeof t.isPlaying !== 'function') return false;
    if (t.isPlaying() !== true) return false;
    return !(t.audio && t.audio.ended === true);
}

/**
 * Whether any game voice is playing now (review T8): the person chat's voice
 * (currentMinigame.ttsManager), the phone chat's (currentMinigame.ui.ttsManager), a phone
 * call's (currentMinigame._callVoice.tts) and every bark (barkSystem.ttsManagers, through
 * barkSystem._voicePlaying as npc-needs-chatter does). Never throws; false when unsure.
 */
export function anyVoicePlaying(win = globalThis) {
    return safe(() => {
        const mg = win?.MinigameFramework?.currentMinigame;
        if (mg) {
            for (const t of [mg.ttsManager, mg.ui?.ttsManager, mg._callVoice?.tts]) {
                if (safe(() => ttsPlaying(t), false)) return true;
            }
        }
        const bs = win?.barkSystem;
        if (bs?.ttsManagers && typeof bs._voicePlaying === 'function' && typeof bs.ttsManagers.values === 'function') {
            for (const m of bs.ttsManagers.values()) {
                if (safe(() => bs._voicePlaying(m), false)) return true;
            }
        }
        return false;
    }, false);
}
