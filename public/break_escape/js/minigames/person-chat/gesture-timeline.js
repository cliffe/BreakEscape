/**
 * Gesture timeline for the dialogue portrait (`# gesture:<name>` on an ink line).
 *
 * A gesture comes from `<key>_gestures.json` beside the sheet:
 *   { "frames": [1, 2, 3, 4, 5, 6], "fps": 8, "hold": 3 }
 * `frames` are sheet columns (column 0 is the rest pose). The clip plays frames[0..hold],
 * holds frames[hold] while the line is being spoken (and at least `minHoldMs`), then plays the
 * rest and ends: the portrait goes back to its viseme sheet. Without `hold` it plays straight
 * through once.
 *
 * Pure: the caller passes the clock and whether the speaker is still talking, so the whole
 * timeline is testable without a canvas or audio.
 */

export const DEFAULT_GESTURE_FPS = 8;
export const DEFAULT_MIN_HOLD_MS = 900;

/**
 * Start a gesture. Returns the state object frameAt() reads and updates, or null when the
 * gesture has no frames.
 * @param {{frames:number[], fps?:number, hold?:number, minHoldMs?:number}} gesture
 * @param {number} now - ms
 */
export function startGesture(gesture, now) {
    const frames = Array.isArray(gesture?.frames) ? gesture.frames.filter(Number.isInteger) : [];
    if (frames.length === 0) return null;
    const fps = gesture.fps > 0 ? gesture.fps : DEFAULT_GESTURE_FPS;
    const hold = Number.isInteger(gesture.hold) ? Math.min(Math.max(gesture.hold, 0), frames.length - 1) : null;
    return {
        frames, step: 1000 / fps, hold,
        minHoldMs: gesture.minHoldMs >= 0 ? gesture.minHoldMs : DEFAULT_MIN_HOLD_MS,
        start: now, releaseAt: null
    };
}

/**
 * The sheet column to show now, or null once the gesture is over.
 * @param {object|null} state - from startGesture
 * @param {number} now - ms
 * @param {boolean} speaking - the line is still being voiced (or read)
 */
export function gestureFrameAt(state, now, speaking) {
    if (!state) return null;
    const { frames, step, hold } = state;
    const i = Math.floor((now - state.start) / step);
    if (hold === null) return i < frames.length ? frames[Math.max(0, i)] : null;
    if (i <= hold) return frames[Math.max(0, i)];
    if (state.releaseAt === null) {
        const held = now - (state.start + (hold + 1) * step);
        if (speaking || held < state.minHoldMs) return frames[hold];
        state.releaseAt = now;
    }
    const j = hold + 1 + Math.floor((now - state.releaseAt) / step);
    return j < frames.length ? frames[j] : null;
}

/**
 * The gesture names on an ink line's tags (`gesture:give`, `gesture: nod`), in order.
 * @param {string[]} tags
 */
export function gestureTags(tags) {
    const out = [];
    for (const t of tags || []) {
        const m = /^\s*gesture\s*:\s*([a-z0-9_-]+)\s*$/i.exec(String(t));
        if (m) out.push(m[1].toLowerCase());
    }
    return out;
}
