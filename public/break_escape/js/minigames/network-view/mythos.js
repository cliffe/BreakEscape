/**
 * THE HACKING ASSISTANT (the mission's `networkView.assistant`)
 * ==============================================================
 *
 * A simulated AI assistant: it runs the player's own matching attacks on one machine and spends
 * tokens. A cast also does the looking first (hail-runner.js). Pure: no DOM, no clock, no request. The settings and their defaults, the token sums and
 * every fixed line it says. Nothing here is generated: each line is a template written in advance.
 *
 * Tokens: the most a run can cost is shown before a press; only what is used is charged, after it
 * is used. START covers the looking (sweep, scan, checks, tests), charged once per machine, when the first
 * looking request about it reaches the server; a machine already looked over costs only its attacks.
 * ATTACK is charged for each attack whose request
 * reached it. A run that never reached the server costs nothing, and the count never goes below 0.
 */

/** The setting's defaults: the only place the assistant's name is written. */
export const ASSISTANT_DEFAULTS = Object.freeze({ name: 'Mythos', tokens: 12000 });

/** What a machine costs to start on (sweep, scan, checks, tests) and what each attack costs. */
export const TOKEN_COSTS = Object.freeze({ start: 500, attack: 420 });

const cleanName = (v, fallback) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 40) : fallback);
const count = (v) => (Number.isFinite(v) && v >= 0 ? Math.floor(v) : null);

/**
 * The mission's setting with its defaults filled in, or null when the mission sets none.
 * `{ name, cry, tokens, tokensGlobal }`: tokens is the starting count; tokensGlobal the declared
 * number global that keeps the count (saved with the game), or null (kept for this page only).
 */
export function assistantSettings(raw) {
    if (raw === true) raw = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const name = cleanName(raw.name, ASSISTANT_DEFAULTS.name);
    return Object.freeze({
        name,
        cry: cleanName(raw.cry, `${name}!`),
        tokens: count(raw.tokens) ?? ASSISTANT_DEFAULTS.tokens,
        tokensGlobal: typeof raw.tokensGlobal === 'string' && raw.tokensGlobal ? raw.tokensGlobal : null
    });
}

/** Tokens left now: the global's value when it holds a count, else the starting count. */
export function tokensLeft(settings, globals) {
    if (!settings) return 0;
    const g = settings.tokensGlobal ? count(globals?.[settings.tokensGlobal]) : null;
    return g ?? settings.tokens;
}

/** The count after spending `cost`: never below 0, and a bad cost spends nothing. */
export function afterCharge(left, cost) {
    const l = count(left) ?? 0;
    const c = count(cost) ?? 0;
    return Math.max(0, l - c);
}

/** The most a run can cost: the start (unless already paid) and every attack in it. */
export function largestCost(attacks, { started = false } = {}) {
    const n = count(attacks) ?? 0;
    return (started ? 0 : TOKEN_COSTS.start) + n * TOKEN_COSTS.attack;
}

/** Enough to begin a run: one attack, and the start when the machine still has to be looked over. */
export const canStart = (left, { looking = true } = {}) =>
    (count(left) ?? 0) >= (looking ? TOKEN_COSTS.start : 0) + TOKEN_COSTS.attack;

/** Enough for one more attack (the start already paid). */
export const canAttack = (left, { started = true } = {}) =>
    (count(left) ?? 0) >= (started ? 0 : TOKEN_COSTS.start) + TOKEN_COSTS.attack;

/**
 * Every fixed line, as templates. `{name}` is the assistant's name; other `{...}` are filled from
 * what the page already shows (a machine's name, an attack's name, a count). A console line is
 * `{name}: ` and then one of these (see `consoleLine`).
 */
export const MYTHOS_LINES = Object.freeze({
    sweep: 'Sweeping {network} first.',
    scan: 'Scanning {machine} first.',
    notFound: '{machine} is not on any network you hold. Nothing spent.',
    already: 'Already in on {machine}. Nothing spent.',
    plan: '{vulns}. {fits}. Starting with the closest match.',
    check: 'Checking {service} on {machine}.',
    confirm: 'Testing {finding} to see whether it is real.',
    falseFinding: '{finding} is a false positive. Skipping it.',
    fixedFinding: '{finding} has been fixed. Skipping it.',
    needs: '{finding} cannot be attacked yet. {need}',
    used: '{finding} has already been used.',
    noAttack: 'You hold no attack to run on {finding}.',
    nothingFound: 'Checked {services} on {machine}: no vulnerability found. No attack run.',
    noneLeft: 'Checked {services} on {machine}: {findings}, none left to attack. No attack run.',
    elsewhere: 'Not on this network. Trying the next one you hold.',
    stoppedLooking: 'Stopped. No attack run.',
    largest: 'Up to {tokens} tokens.',
    trying: 'Trying {attack}. The version matches.',
    wrongPick: 'Refused: made for a different product. Next.',
    won: "I'm in. Session open on {machine}.",
    nothing: 'Nothing got in. Tried {tried}.',
    stopped: 'Stopped. Tried {tried}.',
    refused: 'Refused. Stopped.',
    failed: 'No answer came back. Stopped.',
    spent: 'Spent {spent} tokens. {left} left.',
    out: 'Out of {name} tokens. Your attacks still work: pick one and press Run.',
    noReach: "{name} can't reach it. Get onto its network first.",
    nothingThere: 'Nothing there for {name} to talk to.',
    notNow: 'Not now: {name} cannot be cast in the middle of this.',
    meter: '{left} tokens',
    help: 'A simulated AI assistant: its words are written in advance. Real ones work fast, cost money to run and can be confidently wrong, so check what they did. Looking over a machine costs 500 tokens, once; after that it costs only the attacks.',
    helpButton: 'What is {name}?'
});

/** Fill a template: every `{key}` from `vars` (a missing one is left empty). */
export function fillLine(key, vars = {}) {
    const t = MYTHOS_LINES[key];
    if (typeof t !== 'string') return '';
    return t.replace(/\{(\w+)\}/g, (_, k) => (vars[k] === undefined || vars[k] === null ? '' : String(vars[k])));
}

/** A line as the console prints it: the name, a colon, the line. */
export const consoleLine = (name, key, vars = {}) => `${name}: ${fillLine(key, { name, ...vars })}`;

/** "1 vulnerability", "3 vulnerabilities". */
export const vulnsWord = (n) => `${n} ${n === 1 ? 'vulnerability' : 'vulnerabilities'}`;

/** "1 of your attacks fits", "5 of your attacks fit". */
export const fitsWord = (n) => `${n} of your attacks ${n === 1 ? 'fits' : 'fit'}`;
