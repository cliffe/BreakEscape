// The server's "does any event mapping mark the ending?" answer (Game#ending_mapping_answer), as the page gets
// it: window.breakEscapeConfig.hasEndingMapping (games/show.html.erb). The one place the tests put it, so moving
// it again means one edit. MISSING leaves the key out; NO_CONFIG drops the config altogether.
export const MISSING = Symbol('missing');
export const NO_CONFIG = Symbol('no config');

/** Set the answer on `win` (true, false, null, any other value, MISSING or NO_CONFIG). */
export function setEndingAnswer(win, answer) {
    if (answer === NO_CONFIG) { delete win.breakEscapeConfig; return; }
    win.breakEscapeConfig = win.breakEscapeConfig && typeof win.breakEscapeConfig === 'object' ? win.breakEscapeConfig : {};
    if (answer === MISSING) delete win.breakEscapeConfig.hasEndingMapping;
    else win.breakEscapeConfig.hasEndingMapping = answer;
}
