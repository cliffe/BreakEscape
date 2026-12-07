// An object with nothing to do: no authored text and no action. Undressed decor is the usual case
// (a slate chair, a bin). Clicking it shows nothing, so it gets no hand cursor and no use pose.
//
// Conservative on purpose: the data may carry only the keys a decor default carries (name, type and
// the plain flags); any other key with a value (a handler, a minigame, contents, a lock, an app, a
// phone, ...) means something else needs the object, so it is not inert. A chair the player can sit on,
// a swivel chair a jab kicks, and anything else flagged interactable are likewise never inert.

const PLAIN_KEYS = new Set(['name', 'type', 'takeable', 'readable', 'observations', 'text', 'decor', 'id']);

const blank = (v) => v === undefined || v === null || (typeof v === 'string' && v.trim() === '');
const empty = (v) => blank(v) || v === false || (Array.isArray(v) && v.length === 0)
    || (typeof v === 'object' && v !== null && !Array.isArray(v) && Object.keys(v).length === 0);

export function isInertObject(data, sprite = null) {
    if (!data || typeof data !== 'object') return false;
    if (sprite && (sprite.interactable === true || sprite.isSwivelChair || sprite.isSeat)) return false;
    if (data.takeable === true || data.interactable === true) return false;
    if (!blank(data.observations) || !blank(data.text)) return false;
    if (data.readable === true) return false;
    for (const [k, v] of Object.entries(data)) {
        if (PLAIN_KEYS.has(k)) continue;
        if (!empty(v)) return false;
    }
    return true;
}

// Mark an inert object (sprite.inertDecor, read by interactions.js to skip the use pose) and take the
// hand cursor off its input zone (the zone stays: hover and click routing still need it). Safe on a
// sprite with no input.
export function dropHandCursorIfInert(sprite) {
    try {
        if (!sprite || !isInertObject(sprite.scenarioData, sprite)) { if (sprite) sprite.inertDecor = false; return false; }
        sprite.inertDecor = true;   // interactions.js reads this to skip the use pose
        if (!sprite.input) return false;
        sprite.input.cursor = undefined;
        return true;
    } catch (e) { return false; }
}

// A sprite that was flagged inert at creation can be made interactive later (a decor coffee machine
// by dispensers.js, a hideable plant by plant-hiding.js). Clear the flag and give the hand cursor
// back. Those two modules have no static imports (test harness copy lists), so they reach this
// through window.inertObject, set below.
export function restoreInteractive(sprite) {
    try {
        if (!sprite) return false;
        sprite.inertDecor = false;
        if (sprite.input) sprite.input.cursor = 'pointer';   // what useHandCursor sets
        return true;
    } catch (e) { return false; }
}

if (typeof window !== 'undefined') window.inertObject = { restoreInteractive, dropHandCursorIfInert, isInertObject };
