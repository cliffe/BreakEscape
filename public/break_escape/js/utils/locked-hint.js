/**
 * The opt-in `lockedHint` a scenario may author on a door or room (SE lab F17), read from
 * wherever the lockable carries it. Returns '' when there is none, so callers can fall back
 * to their plain message and a mission without the field behaves as before.
 */
export function getLockedHint(lockable) {
    const hint = lockable?.lockedHint || lockable?.doorProperties?.lockedHint ||
                 lockable?.scenarioData?.lockedHint || lockable?.properties?.lockedHint || '';
    return typeof hint === 'string' ? hint : '';
}

/**
 * The key an unlock toast is tagged with (options.itemId), so a reopen can drop that item's held
 * "PIN Accepted" and the burst folder keeps two items' toasts apart (pc-return fix 9). An object
 * carries scenarioData.id or an id of its own. A door sprite has neither (doors.js sets only
 * doorProperties), so it is keyed by the doorway: the two rooms, sorted, so either side of the door gives one key. Null when the
 * lockable names nothing, which dropHeldUnlockFeedback and the duplicate check treat as untagged.
 */
export function lockItemId(lockable) {
    const own = lockable?.scenarioData?.id ?? lockable?.id ?? null;
    if (own !== null) return own;
    const door = lockable?.doorProperties;
    if (door && (door.roomId || door.connectedRoom)) {
        // The room pair is sorted and the direction dropped, so both sides of one doorway share a key.
        return `door:${[door.roomId ?? '', door.connectedRoom ?? ''].sort().join(':')}`;
    }
    return null;
}

// Every toast that shows one of these hints passes { whole: true }: a phone cuts other
// refusals at three lines, and the hint comes last, so it was the part that went (P54).

/** `base`, with the lockedHint appended on a new sentence when the lockable has one. */
export function withLockedHint(base, lockable) {
    const hint = getLockedHint(lockable);
    return hint ? `${base} ${hint}` : base;
}

/**
 * A refusal line for a non-key lock: `base` with the lockedHint as a following sentence
 * (a trailing full stop on `base` is not doubled). Same wording style as the key lock's
 * "Requires key. <hint>". Returns `base` unchanged when there is no hint.
 */
export function appendLockedHint(base, lockable) {
    const hint = getLockedHint(lockable);
    return hint ? `${String(base).replace(/[.\s]+$/, '')}. ${hint}` : base;
}

/**
 * The generic line for a card-reader door the player cannot open yet: it says a copy of a
 * badge works at the reader as well as the badge itself, and names no card, person or
 * place. A door's own `lockedHint` replaces it, so a scenario can word it its own way.
 */
export const RFID_READER_CUE = 'The right badge opens this reader, and so would a copy of one.';

/** The cue (or the door's own lockedHint) to follow a card-reader refusal line. */
export function rfidReaderCue(lockable) {
    return getLockedHint(lockable) || RFID_READER_CUE;
}

/** `base` with the card-reader cue after it: appendLockedHint with a generic default. */
export function appendRfidReaderCue(base, lockable) {
    return `${String(base).replace(/[.\s]+$/, '')}. ${rfidReaderCue(lockable)}`;
}

/** Toast time for a card-reader refusal: by the length of `base` plus the cue. */
export function rfidReaderCueDuration(lockable, plainMs, base) {
    return Math.max(Number(plainMs) || 0, hintToastMs(`${base ?? ''} ${rfidReaderCue(lockable)}`));
}

// A toast that carries a hint lasts by length, so a sentence or two of teaching can be
// read: 300 ms per word, at least 6 s and at most 12 s. One rule for every hint toast:
// the locked hints here (every lock type, the key lock and its wrong-key lines included)
// and the requiresItem hint (interactions.js).
export const HINT_MS_PER_WORD = 300;
export const HINT_MIN_MS = 6000;
export const HINT_MAX_MS = 12000;

export function hintToastMs(text) {
    const words = String(text ?? '').trim().split(/\s+/).filter(Boolean).length;
    return Math.min(HINT_MAX_MS, Math.max(HINT_MIN_MS, words * HINT_MS_PER_WORD));
}

// apply-actions.js reads the rule from here for its `hint` action. It is not imported
// there: that file is copied by many node test harnesses that stub only its known
// imports (see the note at its top).
if (typeof window !== 'undefined') window.hintToastMs = hintToastMs;

// A lock refusal with no hint is still read before it goes (PHYSICAL_PENTEST_FEEDBACK_PLAN_ENGINE.md
// 7: "Server Riser access denied" was gone too soon): the same by-length rule, from 5 s.
export const REFUSAL_MIN_MS = 5000;

/**
 * Toast duration for a lock refusal, hint or not: by the length of the whole line shown
 * (`base`, the same text given to appendLockedHint or withLockedHint, plus the hint when
 * there is one), 300 ms a word, at least 6 s with a hint and 5 s without, at most 12 s.
 * `plainMs`, the caller's own time, is kept when it is longer.
 */
export function lockedHintDuration(lockable, plainMs, base) {
    const hint = getLockedHint(lockable);
    const plain = Number.isFinite(Number(plainMs)) ? Number(plainMs) : 0;
    if (hint) return Math.max(plain, hintToastMs(`${base ?? ''} ${hint}`));
    const words = String(base ?? '').trim().split(/\s+/).filter(Boolean).length;
    return Math.max(plain, Math.min(HINT_MAX_MS, Math.max(REFUSAL_MIN_MS, words * HINT_MS_PER_WORD)));
}

// The first part of a door sign, before a separator: "Records Office — Authorised Access
// Only" titles its refusal "Records Office". A separator is a dash with spaces round it, a
// colon, a comma, or a full stop after a word of three or more letters (so "Dr. I. Volkova"
// is not cut at "Dr"). A title still longer than SIGN_TITLE_MAX after the cut is not used.
const SIGN_SEPARATOR = /\s+(?:[—–]+|-{1,2})\s+|:\s*|,\s*|(?<=[A-Za-z]{3})\.(?:\s+|$)/;
export const SIGN_TITLE_MAX = 28;

/** Pure: a door sign cut to a toast title, or '' when there is none or it is too long. */
export function signTitle(sign) {
    if (typeof sign !== 'string') return '';
    const t = sign.split(SIGN_SEPARATOR)[0].trim();
    return t.length > SIGN_TITLE_MAX ? '' : t;
}

/**
 * The title of a door's refusal toast: the door's sign when it has one ("Server Riser"), in
 * place of a generic title such as "Access Denied". Anything that is not a door with a sign
 * keeps `fallback`. Used by RFID and gate refusals only (review R2 n8).
 */
export function doorRefusalTitle(lockable, fallback) {
    return signTitle(lockable?.doorProperties?.door_sign) || fallback;
}

/**
 * The options that mark a toast as a door's refusal (notifications.js clearWarningsForChat): it is not
 * shown again once the door has opened, or 15 s on. Anything that is not a door gets no mark.
 * gate: the door's gate group (door-gates.js), which opens and shuts without a lock.
 */
export function refusalOptions(lockable, gate = null) {
    const props = lockable?.doorProperties;
    if (!props) return {};
    // An own-room door's armed Knock (gate.knock, npc-own-rooms.js) rides its refusal toast as the action
    const knock = (typeof window !== 'undefined' && window.npcOwnRooms?.knockToastAction?.()) || {};
    return { refusal: true, staleIf: () => (gate ? gate.open === true : (props.open === true || props.locked === false)), ...knock };
}

/** Shows the hint alone, as a refusal toast (for locks whose own overlay already said no). */
export function showLockedHintToast(lockable) {
    const hint = getLockedHint(lockable);
    if (hint) window.gameAlert?.(hint, 'error', 'Locked', hintToastMs(hint), { whole: true, ...refusalOptions(lockable) });
}
