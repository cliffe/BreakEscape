/**
 * companion/commands.js - the shape check for the guide's `cmd` outbox lines (slice 4).
 *
 * Pure: no DOM, no engine, no fetch. The rules table (companion/rules.json) is passed in, so the
 * page, companion.rb and send.rb all judge a line by the same file, and the shared fixture
 * test/fixtures/companion_cmd_lines.json holds all three to the same verdicts.
 *
 * A line is { kind:"cmd", epoch, handover, note?, goal?, steps:[{op, ...fields}] } (plus the
 * `seq` and `t` the outbox adds). Each step names an op from rules.ops and carries exactly that
 * op's fields. One bad step refuses the whole line. Ops not in the table (eval, mg, clickAt, ...)
 * are refused, so anything new is refused by default.
 *
 * One known difference from Ruby: a whole number written as 60.0 in the raw JSON is a Float
 * there and refused, but JSON.parse gives the page a plain 60, so it cannot be told apart here.
 * companion.rb and send.rb refuse such a line before the page sees it.
 */

const LINE_KEYS = new Set(['kind', 'epoch', 'handover', 'note', 'goal', 'steps', 'seq', 't']);
const HANDOVER_RE = /^[0-9a-f]{16}$/;
// The same set as CONTROL_CHARS in companion.rb and send.rb (tab and newline are allowed)
const CONTROL_CHARS = /[\u0000-\u0008\u000B-\u001F\u007F]/;

const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const isPlainObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v) &&
    (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null);

/** A non-negative whole number of at most 18 digits, as the server takes epochs. */
export function isEpoch(v) {
    return Number.isInteger(v) && v >= 0 && v < 1e18;
}

/** Characters, counted as Ruby counts them (code points, not UTF-16 units). */
function charCount(s) {
    return Array.from(s).length;
}

const idRegexCache = new WeakMap();
function idRegex(rules) {
    let re = idRegexCache.get(rules);
    if (!re) {
        re = new RegExp('^(?:' + rules.id_pattern + ')$');
        idRegexCache.set(rules, re);
    }
    return re;
}

const doorRegexCache = new WeakMap();
/** True for a door's id (door:<room>-><room>), the one id that holds ">". */
function isDoorId(value, rules) {
    if (typeof rules.door_id_pattern !== 'string') return false;
    let re = doorRegexCache.get(rules);
    if (!re) {
        re = new RegExp('^(?:' + rules.door_id_pattern + ')$');
        doorRegexCache.set(rules, re);
    }
    return re.test(value);
}

/**
 * True when `value` is valid for the rules.json type name `type` ("id", "target", "dir", "key" or a
 * table key). A "target" is an id or a door's id.
 */
function valueOk(type, value, rules) {
    if (type === 'id') return typeof value === 'string' && idRegex(rules).test(value);
    if (type === 'target') return typeof value === 'string' && (idRegex(rules).test(value) || isDoorId(value, rules));
    const list = type === 'dir' ? rules.dirs : type === 'key' ? rules.keys : rules[type];
    if (!Array.isArray(list)) return false;
    if (list.length === 2 && typeof list[0] === 'number' && typeof list[1] === 'number') {
        return Number.isInteger(value) && value >= list[0] && value <= list[1];
    }
    return typeof value === 'string' && list.includes(value);
}

/** One step: null when valid, else an error string. */
export function checkStep(step, rules) {
    if (!isPlainObject(step)) return 'bad_step';
    const op = step.op;
    if (typeof op !== 'string' || !hasOwn(rules.ops, op)) return 'bad_op';
    const spec = rules.ops[op];
    const fields = new Map();
    for (const [name, type] of Object.entries(spec)) {
        const optional = name.endsWith('?');
        fields.set(optional ? name.slice(0, -1) : name, { type, optional });
    }
    for (const key of Object.keys(step)) {
        if (key !== 'op' && !fields.has(key)) return 'bad_field';
    }
    for (const [name, { type, optional }] of fields) {
        if (!hasOwn(step, name)) {
            if (optional) continue;
            return 'missing_field';
        }
        if (!valueOk(type, step[name], rules)) return 'bad_value';
    }
    return null;
}

/** The goal's shape alone: { type, id? } with a known type. 4a has no goal ids. */
function goalShapeOk(goal, rules) {
    if (!isPlainObject(goal)) return false;
    for (const key of Object.keys(goal)) if (key !== 'type' && key !== 'id') return false;
    if (typeof goal.type !== 'string' || !rules.goal_types.includes(goal.type)) return false;
    if (hasOwn(goal, 'id')) {
        // A later goal id is a full section id whose prefix is the type (`aim:...`, `task:...`)
        if (goal.type !== 'aim' && goal.type !== 'task') return false;
        if (typeof goal.id !== 'string' || !goal.id.startsWith(goal.type + ':')) return false;
        if (!idRegex(rules).test(goal.id)) return false;
    }
    return true;
}

/** True when the owner's hand-over goal and pace are ones the rules allow. */
export function checkGoal(goal, pace, rules) {
    if (!rules || !goalShapeOk(goal, rules)) return false;
    return typeof pace === 'string' && isPlainObject(rules.paces) && hasOwn(rules.paces, pace);
}

/**
 * { ok:true, cmd:{ epoch, handover, note|null, goal|null, steps } } or { ok:false, error }.
 * The returned steps are fresh copies holding only their own fields.
 */
export function parseCmdLine(line, rules) {
    if (!rules || !isPlainObject(rules.ops)) return { ok: false, error: 'no_rules' };
    if (!isPlainObject(line)) return { ok: false, error: 'bad_line' };
    if (line.kind !== 'cmd') return { ok: false, error: 'bad_kind' };
    for (const key of Object.keys(line)) {
        if (!LINE_KEYS.has(key)) return { ok: false, error: 'bad_field' };
    }
    if (!isEpoch(line.epoch)) return { ok: false, error: 'bad_epoch' };
    if (typeof line.handover !== 'string' || !HANDOVER_RE.test(line.handover)) return { ok: false, error: 'bad_handover' };

    let note = null;
    if (hasOwn(line, 'note')) {
        if (typeof line.note !== 'string' || charCount(line.note) > rules.note_max || CONTROL_CHARS.test(line.note)) {
            return { ok: false, error: 'bad_note' };
        }
        note = line.note;
    }
    let goal = null;
    if (hasOwn(line, 'goal')) {
        if (!goalShapeOk(line.goal, rules)) return { ok: false, error: 'bad_goal' };
        goal = hasOwn(line.goal, 'id') ? { type: line.goal.type, id: line.goal.id } : { type: line.goal.type };
    }

    const steps = line.steps;
    if (!Array.isArray(steps) || steps.length < 1 || steps.length > rules.max_steps) return { ok: false, error: 'bad_steps' };
    const out = [];
    for (const step of steps) {
        const error = checkStep(step, rules);
        if (error) return { ok: false, error };
        out.push({ ...step });
    }
    return { ok: true, cmd: { epoch: line.epoch, handover: line.handover, note, goal, steps: out } };
}
