/**
 * Voiced phone calls (finale F17).
 *
 * A phone conversation opened with `voiced: true` (an event mapping or a timedConversation,
 * passed through as the minigame's params.voiced) speaks each NPC line through the server
 * TTS as it appears in the thread, and the next line waits until it has been heard or the
 * player skips it, as person-chat does: a click on the thread, or Space or Enter (the phone
 * minigame's _onSkipKey runs the same press counting as the click handler, in the terminal
 * theme and on the call screen: the first press in a batch of lines skips one clip, the
 * second skips the rest of the batch). Player lines and narration are not voiced. A line another
 * character speaks in the thread ("Director Netherton: …" in HaX's) is voiced in that
 * character's voice.
 *
 * The request is the one person-chat makes (TTSManager.play → POST /tts with npc_id and the
 * line text), so a line with the same text and voice uses the same cached clip. The speaker
 * and text sent mirror TtsLineExtractor#resolve on the server, which lists a voiced call's
 * lines for the batch and lets the endpoint accept a co-speaker's line.
 *
 * Only phone-chat-speaker.js and dialogue-pacing.js are imported (neither has imports), so node tests can load this.
 */

import { otherSpeaker, callStartKnots } from './phone-chat-speaker.js';
import { spokenEstimateMs } from '../person-chat/dialogue-pacing.js';
import { speakerHasVoice } from '../../systems/tts-delivery.js';

// A clip whose length is unknown (NaN or Infinity) while it plays: pace to a text estimate and release
// on its ended or error event; the estimate plus this margin only guards a lost event
const UNKNOWN_LENGTH_MARGIN_MS = 10000;

export { callStartKnots };

/** True when the phone was opened as a voiced call. Off unless the scenario says so. */
export function isVoicedCall(params) {
    return !!params && params.voiced === true;
}

/** True for a terminal-look contact thread (phoneTheme "terminal"). */
export function isTerminalThread(params) {
    return !!params && params.theme === 'terminal';
}

/**
 * Whether a thread speaks its NPC's lines: a voiced call, or a terminal-theme contact that has a
 * `voice` config (it speaks every line it types, with its voice fx, whether or not the thread
 * was opened as a voiced call). Reduced motion changes only the typeout (the lines appear
 * whole, nothing paces against a clip); the voice still plays, as it does on a voiced call.
 * A contact with no voice never speaks (phoneLineVoice also refuses it).
 * @param {Object} params - the minigame's params (voiced, theme)
 * @param {{voice?: Object}|null} contact - the thread's contact
 */
export function threadSpeaks(params, contact) {
    if (isVoicedCall(params)) return true;
    return isTerminalThread(params) && !!contact?.voice && typeof contact.voice === 'object';
}

/**
 * A terminal system line: it starts with the terminal's own prompt (`> DEVICE ACTIVE`). Never
 * spoken. TtsLineExtractor skips the same lines for a terminal contact.
 */
export function isTerminalSystemLine(text) {
    return typeof text === 'string' && /^\s*>/.test(text);
}

/*
 * Where a voiced call ends (F20). A call voices only the lines in its own knots: those
 * reachable from its start knots (the targetKnot of each voiced phone-chat mapping and of a
 * voiced timedConversation) by diverts, tunnels, function calls and choices, without
 * entering the contact's home knot (the knot the phone opens on outside a call: the
 * scenario's currentKnot, default "start"). Hub topics and texts outside that set stay
 * silent. TtsLineExtractor.call_knots applies the same rule to the batch.
 */
const knotName = (path) => String(path || '').split('.')[0];
const DIVERT_KEYS = ['->', '->t->', 'f()', '^->', '*'];
// callStartKnots lives in phone-chat-speaker.js so the conversation's preload can use it too

/** The knot the contact's phone opens on outside a call (registerNPC keeps it as homeKnot). */
export function callHomeKnot(npc) {
    return knotName(npc?.homeKnot || npc?.currentKnot || 'start');
}

function divertTargets(node, out) {
    if (Array.isArray(node)) {
        node.forEach(n => divertTargets(n, out));
    } else if (node && typeof node === 'object') {
        for (const [key, value] of Object.entries(node)) {
            if (DIVERT_KEYS.includes(key)) {
                // Relative targets (".^.c-0") stay in the knot; a variable divert can't be followed
                if (typeof value === 'string' && !value.startsWith('.') && !node.var) out.push(value);
            } else if (value && typeof value === 'object') {
                divertTargets(value, out);
            }
        }
    }
    return out;
}

/**
 * The knots of a voiced call in a compiled ink story.
 * @param {Object} storyJson - the compiled story
 * @param {Iterable<string>} startKnots - from callStartKnots
 * @param {string} homeKnot - from callHomeKnot; never entered (unless it is a start knot)
 * @returns {Set<string>}
 */
export function voicedCallKnots(storyJson, startKnots, homeKnot) {
    const root = storyJson?.root;
    const named = Array.isArray(root) ? root[root.length - 1] : null;
    const knots = new Set();
    if (!named || typeof named !== 'object' || Array.isArray(named)) return knots;
    const known = name => name !== 'global decl' && Array.isArray(named[name]);
    const queue = [...(startKnots || [])].map(knotName).filter(known);
    while (queue.length) {
        const knot = queue.shift();
        if (knots.has(knot)) continue;
        knots.add(knot);
        for (const target of divertTargets(named[knot], [])) {
            const next = knotName(target);
            if (next !== homeKnot && known(next) && !knots.has(next)) queue.push(next);
        }
    }
    return knots;
}

/**
 * True when a connected ringer call is being ended before its knot finished: the player hung up
 * (End, back arrow, X, Esc) with the story still running or waiting at choices, inside the call's
 * own knots. It is what leaves a "Call back". Do not narrow it to "has a way on": a knot whose only
 * choices are `#exit_conversation` can still owe lines behind them.
 * @param {Object} args
 * @param {Object} args.story - the live ink story
 * @param {Set<string>} [args.callKnots] - from voicedCallKnots
 * @param {string|null} [args.knot] - the story's knot when the choices do not name it (PhoneChatConversation.stepKnot)
 * @param {{callFinished?: boolean, callEndedPending?: boolean, noAnswer?: boolean}} [args.flags]
 * @returns {boolean}
 */
export function callUnfinished({ story, callKnots, knot = null, flags = {} } = {}) {
    if (!story || !callKnots || flags.callFinished || flags.callEndedPending || flags.noAnswer) return false;
    const choices = story.currentChoices;
    if (!story.canContinue && !(choices && choices.length)) return false;
    const here = (choices && choices[0] && choices[0].sourcePath && String(choices[0].sourcePath).split('.')[0]) || knot;
    return !!here && callKnots.has(here);
}

/**
 * True when a saved story is parked on the end of a call: every choice it offers is a way out
 * (`#exit_conversation`), like a resting "(Put the handset down.)" knot. That is a call that
 * finished, not a question the player left unanswered, so a mapping with `resume: true` must
 * not restore it: a new ring would open on the old call's last choice instead of its own knot.
 * A story moved to such a knot but not yet continued (the reset a reload mid-call leaves) counts
 * too. Unknown shapes answer false (resume as before).
 * @param {string|Object} savedState - npc.storyState (the ink state JSON)
 * @param {Object} storyJson - the compiled story
 * @returns {boolean}
 */
export function savedCallPositionFinished(savedState, storyJson) {
    try {
        const state = typeof savedState === 'string' ? JSON.parse(savedState) : savedState;
        const flow = state?.flows ? (state.flows[state.currentFlowName] || Object.values(state.flows)[0]) : state;
        const choices = flow?.currentChoices;
        const root = storyJson?.root;
        const named = Array.isArray(root) ? root[root.length - 1] : null;
        if (!Array.isArray(choices) || !named || Array.isArray(named)) return false;
        let knots;
        if (choices.length) {
            knots = new Set(choices.map(c => knotName(c?.originalChoicePath || c?.targetPath)));
        } else {
            // No choices yet: a story moved to a knot but not continued, which is how a reload mid-call
            // leaves the thread (PhoneChatConversation.resetToHome: goToKnot(home), saved unplayed). It
            // rests at the top of that knot (the output stream still holds the last call's lines). Judge the knot it is parked on.
            const threads = flow?.callstack?.threads;
            const stack = Array.isArray(threads) && threads.length ? threads[threads.length - 1]?.callstack : null;
            const top = Array.isArray(stack) && stack.length ? stack[stack.length - 1] : null;
            const parked = knotName(top?.cPath);
            if (!parked) return false;
            knots = new Set([parked]);
        }
        const containers = [];
        const collect = (node) => {
            if (Array.isArray(node)) node.forEach(collect);
            else if (node && typeof node === 'object') {
                for (const [key, value] of Object.entries(node)) {
                    if (/^c-\d+$/.test(key)) containers.push(value);
                    if (value && typeof value === 'object') collect(value);
                }
            }
        };
        for (const knot of knots) {
            if (!knot || !Array.isArray(named[knot])) return false;
            containers.length = 0;
            collect(named[knot]);
            if (!containers.length) return false;
            if (!containers.every(c => /"\^exit_conversation\s*"/.test(JSON.stringify(c)))) return false;
        }
        return true;
    } catch (e) {
        return false;
    }
}

// person-chat-minigame.js stripSpeakerPrefix: a leftover "Two Words: " / "Three Word Name: "
// prefix is not sent. The server's TtsLineExtractor::CLIENT_STRIP_PREFIX is the same pattern.
const STRIP_SPEAKER_PREFIX = /^(?:[A-Z][a-z]+ ){1,2}[A-Z][a-z]+:\s/;

/**
 * Who speaks a line of a voiced call, and the text sent for it.
 * @param {{type: string, text: string}} line - the line after displayPhoneLine (the contact's own prefix dropped)
 * @param {{id: string, displayName?: string, voice?: Object}} contact - the thread's contact
 * @param {Map|Object} characters - registered NPCs (npcManager.npcs), id → { id, displayName, voice }
 * @param {{terminal?: boolean}} [options] - terminal: the thread is a terminal look, so its `>` system lines are not voiced
 * @returns {{speakerId: string, text: string}|null} null when the line isn't voiced
 */
export function phoneLineVoice(line, contact, characters, { terminal = false } = {}) {
    if (!line || line.type !== 'npc' || typeof line.text !== 'string' || !contact?.id) return null;
    if (terminal && isTerminalSystemLine(line.text)) return null;
    const list = !characters ? []
        : (typeof characters.values === 'function' ? Array.from(characters.values()) : Object.values(characters));
    const names = list.map(c => c?.displayName).filter(Boolean);
    const ids = new Map(list.filter(c => c?.id).map(c => [c.id, c.displayName || c.id]));
    const other = otherSpeaker(line.text, contact, names, ids);
    let speakerId = contact.id;
    let text = line.text.trim();
    if (other) {
        text = other.text;
        const wanted = other.name.trim().toLowerCase();
        // Matched by id: that record speaks, even if another shares its display name
        const who = other.id
            ? list.find(c => c?.id === other.id && speakerHasVoice(c.id, c, null))
            : list.find(c => c?.id && speakerHasVoice(c.id, c, null) && c.displayName &&
                c.displayName.trim().toLowerCase() === wanted);
        // A speaker with no voice stays silent, as in person-chat: never read in the contact's voice
        if (!who) return null;
        speakerId = who.id;
    } else if (STRIP_SPEAKER_PREFIX.test(text)) {
        text = text.replace(/^[^:]+:\s*/, '');
    }
    if (speakerId === contact.id && !contact.voice) return null;
    if (!text.replace(/[^\w]/g, '')) return null;
    return { speakerId, text };
}

/**
 * Who speaks a pretext call's authored outcome line (`outcomes.<id>.line`, shown on finalise,
 * e.g. Dev's "I'll run this past my manager first"), and the text sent. It is the contact's
 * own line, so it is voiced like any other line of a voiced call, and only when the call is
 * voiced. TtsLineExtractor#each_pretext_outcome_line lists the same lines for the batch.
 * @returns {{speakerId: string, text: string}|null}
 */
export function outcomeLineVoice(text, params, contact, characters) {
    if (!isVoicedCall(params) || typeof text !== 'string') return null;
    return phoneLineVoice({ type: 'npc', text }, contact, characters);
}

/**
 * The delivery note for each line of one story step. A step's tags belong to the last line
 * it printed (the line the tag ends), so a step of several lines with one #delivery: tag
 * gives the note to the last and null to the others.
 * @param {number} lineCount - lines the step printed
 * @param {string|null} note - deliveryFromTags(step tags)
 * @returns {Array<string|null>}
 */
export function stepDeliveries(lineCount, note) {
    const out = new Array(Math.max(0, lineCount)).fill(null);
    if (out.length && note) out[out.length - 1] = note;
    return out;
}

/**
 * Plays one call line at a time and waits for it. speak() resolves when the line has
 * ended, was skipped or stopped, or could not play (no clip and no key: it resolves at
 * once, so a keyless server only loses the voice, never the call).
 */
export class PhoneCallVoice {
    /**
     * @param {Object} tts - a TTSManager (play, stop, onEnded, onError, isPlaying, setVoiceFX, destroy)
     * @param {Object} [options]
     * @param {number} [options.graceMs=1500] - extra wait past the clip's length if 'ended' never fires
     */
    constructor(tts, { graceMs = 1500 } = {}) {
        this.tts = tts;
        this.graceMs = graceMs;
        this._token = null;
        this._resolve = null;
        this._timer = null;
        this.tts.onEnded(() => this._release());
        this.tts.onError?.(() => this._release());
    }

    /**
     * @param {string} speakerId
     * @param {string} text
     * @param {string|Object|null} [fx] - the speaker's voice.fx, if any
     * @param {{delivery?: string|null, onStart?: Function}} [options] - delivery: the line's #delivery: note
     *   (tts-delivery.js); with none the request is exactly play(speakerId, text), so an untagged line keeps
     *   its clip. onStart(durationMs) runs once the clip is audible (the terminal paces its typeout to it).
     * @returns {Promise<'played'|'silent'|'skipped'>}
     */
    async speak(speakerId, text, fx = null, { delivery = null, onStart = null } = {}) {
        this._release();
        const token = {};
        this._token = token;
        if (fx) this.tts.setVoiceFX(speakerId, fx);
        let duration = null;
        // The clip's fetch (up to the /tts timeout) must not hold the line: a skip or stop ends speak()
        // at once, and a clip that arrives afterwards is stopped, never heard (terminal voice R2 major 1).
        const skipSignal = new Promise(resolve => { this._abortFetch = () => resolve(null); });
        // cancelled: TtsManager asks once the clip has loaded, so a late clip never sounds after skip()/stop()
        const cancelled = () => this._token !== token;
        const played = (async () => {
            try { return await this.tts.play(speakerId, text, delivery ? { delivery, cancelled } : { cancelled }); } catch (_) { return null; }
        })();
        duration = await Promise.race([played, skipSignal]);
        this._abortFetch = null;
        if (this._token !== token) {
            // Skipped or stopped while the clip was being fetched: don't let it start late
            if (duration) this.tts.stop();
            else played.then(d => { if (d && this._token === null) this.tts.stop(); });
            return 'skipped';
        }
        // A length that reads NaN or Infinity while the clip plays is "unknown", not silent: the clip's
        // ended or error event releases the line, the estimate plus a margin only guards a lost event
        const lengthUnknown = typeof duration === 'number' && !Number.isFinite(duration) && this.tts.isPlaying();
        if (!duration && !lengthUnknown) {
            this._token = null;
            return 'silent';
        }
        if (lengthUnknown) duration = spokenEstimateMs(text);
        if (!this.tts.isPlaying()) {
            this._token = null;
            return 'played';
        }
        try { onStart?.(duration); } catch (_) { /* a pacing hook must never break the call */ }
        await new Promise(resolve => {
            this._resolve = resolve;
            this._timer = setTimeout(() => this._release(), lengthUnknown ? duration + UNKNOWN_LENGTH_MARGIN_MS : duration + this.graceMs);
        });
        const skipped = this._token !== token;
        if (!skipped) this._token = null;
        return skipped ? 'skipped' : 'played';
    }

    /** True while a clip is playing. */
    get active() { return !!this._token; }

    /**
     * The player skipped (clicked the thread, or pressed Space or Enter): stop this line's
     * clip and let the next one come. Does nothing when no clip is playing.
     */
    skip() {
        if (!this._token) return;
        this._token = null;
        this.tts.stop();
        this._abortFetch?.();
        this._release();
    }

    /** The thread was left or the phone closed. */
    stop() {
        this.skip();
    }

    destroy() {
        this.stop();
        this.tts.destroy?.();
    }

    /** @private */
    _release() {
        clearTimeout(this._timer);
        this._timer = null;
        const resolve = this._resolve;
        this._resolve = null;
        if (resolve) resolve();
    }
}
