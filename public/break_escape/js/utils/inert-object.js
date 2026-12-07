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

// ---- Scenario-authored objects (card 20b) -------------------------------------------------------
// A scenario object with no observation, no readable text and no action is treated like undressed
// decor: not interactable (no blue highlight, no hand cursor, no use pose, nothing on click).
// Keys that only place or document the object do not count as an action. Anything else with a value
// keeps it live (lock, contents, minigame, owner, affordance, needsTag, phone, door, hiding ...).
// An object whose id appears anywhere else in the scenario (an event mapping, a condition, a lock, a
// give_item pair, an action target) stays live too, and so does one whose type has a handler of its
// own in interactions.js (the type alone does something when clicked).
const SCENARIO_LAYOUT_KEYS = new Set(['position', 'sprite', 'spriteVariants', 'wallMounted', '_comment']);
const TYPE_HANDLED = new Set([
    'phone', 'mail_terminal', 'network_link', 'code_device', 'keycard', 'rfid_cloner', 'fingerprint_kit',
    'siem_dashboard', 'infusion_pump', 'command_board', 'cms_terminal', 'warranty_checklist', 'shredder',
    'sis_config_panel', 'scada_historian', 'log_filter_terminal', 'ops_log_terminal', 'drug_library_terminal',
    'backup_recovery', 'ncsc_brief', 'forensic_data_platform', 'coverage_decision_form', 'emergency-button',
    'alarm_panel', 'network_architecture', 'suitcase', 'briefcase', 'bag1', 'bin1', 'text_file', 'usb',
    'notes', 'pc', 'laptop', 'safe', 'door', 'lockpick', 'key', 'drop_box', 'vm_launcher', 'bluetooth_scanner',
]);

const _idCache = new WeakMap();
// Every token in every string value of the scenario, except the value of an "id" key itself.
function referencedTokens(scenario) {
    if (_idCache.has(scenario)) return _idCache.get(scenario);
    const toks = new Set();
    const walk = (v) => {
        if (typeof v === 'string') { for (const t of v.match(/[A-Za-z0-9_-]+/g) || []) toks.add(t); }
        else if (Array.isArray(v)) v.forEach(walk);
        else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (k !== 'id') walk(x); }
    };
    walk(scenario);
    _idCache.set(scenario, toks);
    return toks;
}

export function isInertScenarioObject(data, scenario) {
    if (!data || typeof data !== 'object') return false;
    if (typeof data.type === 'string' && TYPE_HANDLED.has(data.type)) return false;
    if (data.active === false) return false;   // hidden until something reveals it
    const stripped = {};
    for (const [k, v] of Object.entries(data)) {
        if (SCENARIO_LAYOUT_KEYS.has(k) || k.startsWith('puzzle_graph_') || (k === 'active' && v === true)) continue;
        stripped[k] = v;
    }
    if (!isInertObject(stripped)) return false;
    if (typeof data.id === 'string' && data.id !== '') {
        if (!scenario || typeof scenario !== 'object') return false;   // cannot check references: stay live
        if (referencedTokens(scenario).has(data.id)) return false;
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

if (typeof window !== 'undefined') window.inertObject = { restoreInteractive, dropHandCursorIfInert, isInertObject, isInertScenarioObject };
