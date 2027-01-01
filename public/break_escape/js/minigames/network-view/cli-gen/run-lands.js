/**
 * A `run` that opens a session lands in it, as the real framework does; `run -z` leaves it in the background.
 * The Terminal (network-view-terminal.js) does the entering: these are the choices it makes, with no state.
 */

/** `run -z` or `exploit -z`, as the last command on the line. */
export function staysBehind(text) {
    const last = String(text ?? '').split(';').filter(c => c.trim()).pop() ?? '';
    return /^\s*(?:sudo\s+)?(?:run|exploit)\s(?:.*\s)?-z(?=\s|$)/i.test(last);
}

/** True when the sender of this request will enter the session itself, so no line says how to. */
export const entersByItself = (mode) => typeof mode?.enters === 'function' && mode.enters() === true;

/**
 * Whether what is typed at a shell's question stays off the screen. `Background session 1? [y/N]` shows a y or n
 * (`yes`, `no`); anything else typed there is not shown.
 */
export const hidesAnswer = (state, text) => !!state?.pending && !(state.pending === 'background' && /^\s*(?:y(?:es)?|no?)\s*$/i.test(String(text ?? '')));
