/**
 * Auto-advance pacing for person-chat.
 *
 * A voiced line holds for its audio length (plus a small buffer). A line with no audio
 * (no TTS key, the fetch failed, or the audio would not load) holds for an estimate of the
 * time it takes to read: a base for noticing the line, a rate per word (about 230 wpm),
 * floored and capped.
 */
export const READ_MIN_MS = 2000;
export const READ_MAX_MS = 12000;
export const READ_BASE_MS = 1200;
export const READ_MS_PER_WORD = 260;
export const AUDIO_BUFFER_MS = 500;

/** Reading-time estimate in ms for a line of text. */
export function readingTimeMs(text) {
    const words = String(text ?? '').trim().split(/\s+/).filter(Boolean).length;
    const ms = READ_BASE_MS + words * READ_MS_PER_WORD;
    return Math.min(READ_MAX_MS, Math.max(READ_MIN_MS, ms));
}

export const SPOKEN_MIN_MS = 2000;
export const SPOKEN_MS_PER_CHAR = 90;

/**
 * Estimate in ms for how long a line takes to speak (about 120 wpm, slower than TTS, so it errs
 * long). Used when a clip is playing but its length is unknown (NaN or Infinity).
 */
export function spokenEstimateMs(text) {
    return Math.max(SPOKEN_MIN_MS, String(text ?? '').length * SPOKEN_MS_PER_CHAR);
}

/**
 * How long to hold a line before auto-advancing.
 * @param {string} text - the line as shown
 * @param {number|null|undefined} audioDurationMs - audio length, or null/NaN/0 if none
 */
export function advanceDelayMs(text, audioDurationMs) {
    if (Number.isFinite(audioDurationMs) && audioDurationMs > 0) {
        return audioDurationMs + AUDIO_BUFFER_MS;
    }
    return readingTimeMs(text);
}

/**
 * Tags that end a Skip all (person-chat skipToNextChoice): the step that carries one hands
 * something over, opens something, or changes who the player is dealing with, so its line is
 * shown, voiced and paced as if the player had reached it one press at a time.
 */
export const SKIP_STOP_TAGS = Object.freeze([
    'give_item', 'give_npc_inventory_items', 'trigger_minigame', 'clone_keycard', 'helpdesk_request',
    'transition_to_person_chat', 'ending_check', 'verdict', 'verdict_close', 'hostile',
    'remove_npc', 'exit_conversation', 'quest', 'quest_ask', 'report_in', 'deduction_favour',
    'favour_ask', 'favour', 'moment'
]);

/** True when one of these ink tags ends a Skip all. */
export function hasSkipStopTag(tags) {
    if (!Array.isArray(tags)) return false;
    return tags.some((t) => SKIP_STOP_TAGS.includes(String(t ?? '').split(':')[0].trim().toLowerCase()));
}
