/**
 * Tutorial casebook steps, shown before the basic controls: they teach the casebook, the key,
 * the laptop's OSINT app, a first clue and the difference between found clues and hearsay.
 * Opt-in from the scenario's `tutorial.casebook` block; a scenario without it gets exactly the
 * old tutorial (nothing here runs).
 *
 * Each step is finished by doing the thing, read from the game's own state on a poll:
 *   open     the casebook (intel-board, mode deduction) is open
 *   key      the key has been on screen (a wide board shows it in the page; a phone needs the Key bar),
 *            and the casebook is closed again
 *   laptop   the laptop has been opened (or OSINT, or a counted clue is already held)
 *   osint    the OSINT browser has been opened (or a counted clue is already held)
 *   lookup   one of the counted clues is held (its se_intel_<fact> global)
 *   review   the casebook has been open while that clue was held, or the board has shown it (ded_seen:)
 *   hearsay  a closing line; it stays until Continue
 * Steps done early count: the opening chat that ends on the casebook with its key showing has done
 * open and key before the tutorial asks anything. What the poll sees is kept in engine_tutorial_cb_*
 * globals (saved with the game), so a reload carries on. Nothing here grants anything: the clue is an
 * ordinary OSINT find, and the only globals read are ones the player's own play wrote.
 *
 * Reached through window.tutorialCasebook (imported by core/game.js), so tutorial-manager.js keeps
 * its one import and the tests that load it as a data URL need no change.
 */

const win = () => (typeof window !== 'undefined' ? window : null);

export const STEP_IDS = Object.freeze(['open', 'key', 'laptop', 'osint', 'lookup', 'review', 'hearsay']);

export const FLAGS = Object.freeze({
    opened: 'engine_tutorial_cb_opened',
    key: 'engine_tutorial_cb_key',
    laptop: 'engine_tutorial_cb_laptop',
    osint: 'engine_tutorial_cb_osint',
    started: 'engine_tutorial_cb_started',
    done: 'engine_tutorial_cb_done',
    declined: 'engine_tutorial_cb_declined'
});

// objective: desktop; objectiveTouch: touch-first devices; objectiveCompact: the phone layout,
// where the key is a sheet behind the Key bar. Each falls back to the one before it.
export const DEFAULT_WORDS = Object.freeze({
    // {culprit} in any line below becomes cfg.culprit (default 'cultist', the scenario's own word)
    culprit: 'cultist',
    prompt: {
        title: 'Your casebook',
        text: 'Would you like a one-minute look at your casebook and laptop?',
        yes: 'Yes, show me',
        no: "No, I'll figure it out"
    },
    open: {
        title: 'Your casebook',
        text: 'Everyone in the case has a row in your casebook. Clues fill the rows.',
        objective: 'Click the highlighted casebook button.',
        objectiveTouch: 'Tap the highlighted casebook button.'
    },
    key: {
        title: 'The key',
        text: 'The key shows the signs that give a {culprit} away.',
        objective: 'Read the key, then close the casebook.',
        objectiveCompact: 'Tap Key to read it, then close the casebook.'
    },
    laptop: {
        title: 'Your laptop',
        text: 'Your laptop is in the inventory.',
        objective: 'Click it to open it.',
        objectiveTouch: 'Tap it to open it.'
    },
    osint: {
        title: 'OSINT',
        text: 'OSINT is for looking people up.',
        objective: 'Click OSINT on the laptop.',
        objectiveTouch: 'Tap OSINT on the laptop.'
    },
    lookup: {
        title: 'Find a clue',
        text: 'Look someone in the case up.',
        objective: 'Click a result about them to note it as a clue.',
        objectiveTouch: 'Tap a result about them to note it as a clue.'
    },
    review: {
        title: 'Clues fill rows',
        text: "Your clue is now on that person's row.",
        objective: 'Open your casebook again to see it.',
        objectiveTouch: 'Tap the casebook button to see it.'
    },
    hearsay: {
        title: 'Found or heard',
        text: 'Clues you find yourself are certain. What people tell you is hearsay, and may be a lie.',
        objective: 'Press Continue to finish.',
        objectiveTouch: 'Tap Continue to finish.'
    }
});

const WORD_KEYS = ['title', 'text', 'objective', 'objectiveTouch', 'objectiveCompact'];
const PROMPT_KEYS = ['title', 'text', 'yes', 'no'];

const str = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);

function mergeWords(base, over, keys) {
    const out = { ...base };
    if (over && typeof over === 'object' && !Array.isArray(over)) {
        for (const k of keys) { const v = str(over[k]); if (v) out[k] = v; }
    }
    return out;
}

/** Intel facts with a deduction route via OSINT: the counted clues when the scenario names none. */
function osintFacts(scenario) {
    const facts = scenario?.social?.intelFacts;
    if (!facts || typeof facts !== 'object') return [];
    return Object.keys(facts).filter((id) => {
        const routes = facts[id]?.deduction?.routes;
        return Array.isArray(routes) && routes.some((r) => r && r.via === 'osint');
    });
}

/**
 * The scenario's casebook tutorial, filled with defaults, or null when it has none (or turns it off).
 * `tutorial.casebook` is `true` or `{ clueFacts?, culprit?, prompt?, steps?: { <id>: { title?, text?, objective?,
 * objectiveTouch?, objectiveCompact? } } }`.
 */
export function casebookConfig(scenario) {
    const raw = scenario?.tutorial?.casebook;
    if (raw !== true && (!raw || typeof raw !== 'object' || Array.isArray(raw) || raw.enabled === false)) return null;
    const cfg = raw === true ? {} : raw;
    const named = Array.isArray(cfg.clueFacts) ? cfg.clueFacts.map(str).filter(Boolean) : [];
    const culprit = str(cfg.culprit) || DEFAULT_WORDS.culprit;
    const fill = (words) => {
        const out = {};
        const an = /^[aeiou]/i.test(culprit);
        for (const [k, v] of Object.entries(words)) {
            // "a {culprit}" becomes "an imposter" for a word that starts with a vowel
            const line = an ? v.replace(/\b([Aa]) (?=\{culprit\})/g, '$1n ') : v;
            out[k] = line.split('{culprit}').join(culprit);
        }
        return out;
    };
    const words = {};
    for (const id of STEP_IDS) words[id] = fill(mergeWords(DEFAULT_WORDS[id], cfg.steps?.[id], WORD_KEYS));
    return {
        clueFacts: named.length ? named : osintFacts(scenario),
        culprit,
        prompt: fill(mergeWords(DEFAULT_WORDS.prompt, cfg.prompt, PROMPT_KEYS)),
        words
    };
}

// ---------------------------------------------------------------- reading the game

const globalsOf = (w) => w?.gameState?.globalVariables || null;
const flag = (w, name) => globalsOf(w)?.[name] === true;

function setFlag(w, name) {
    const g = globalsOf(w);
    if (!g || g[name] === true) return;
    g[name] = true;
    try { w.stateSync?.sync?.(); } catch (e) { /* the next sync carries it */ }
}

function clearFlag(w, name) {
    const g = globalsOf(w);
    if (g && name in g) g[name] = false;
}

function openScene(w) {
    const m = w?.MinigameFramework?.currentMinigame;
    if (!m || m._ending) return null;
    return m;
}

/** What is open now: the casebook, the laptop desktop, the OSINT browser (each a boolean). */
export function openNow(w = win()) {
    const m = openScene(w);
    const type = m?._sceneType;
    return {
        casebook: type === 'intel-board' && m.params?.mode === 'deduction',
        laptop: type === 'container' && m.params?.containerItem?.scenarioData?.laptopDesktop === true,
        osint: type === 'osint-browser',
        any: !!m
    };
}

/** The scenes the casebook steps happen in: the tutorial strip goes over these, and only these. */
export function inTutorialScene(w = win()) {
    const o = openNow(w);
    return o.casebook || o.laptop || o.osint;
}

/**
 * Is the key on screen? The icon board's key is a section in the page on a wide board and a sheet
 * behind the Key bar on a phone (.ded-narrow). A casebook drawn without the icon board shows its
 * profiles in the page, so being open is enough there.
 */
export function keyVisible(w = win(), scenario = w?.gameScenario) {
    if (!openNow(w).casebook) return false;
    if (scenario?.social?.deduction?.boardView !== 'icons') return true;
    const doc = w?.document || (typeof document !== 'undefined' ? document : null);
    const board = doc?.querySelector?.('.ded-icons');
    if (!board) return false;   // not drawn yet: the next poll sees it
    // A phone (body.hud-compact) always has the sheet, even before the board has been sized
    if (!board.classList?.contains('ded-narrow') && !doc.body?.classList?.contains?.('hud-compact')) return true;
    return !!doc.querySelector('[data-control="key-sheet"][aria-expanded="true"]');
}

/** Called by the icon board as its key sheet opens: a sheet shut again before the next poll still counts. */
export function noteKeyShown(w = win()) {
    if (casebookConfig(w?.gameScenario) && !isSettled(w)) setFlag(w, FLAGS.key);
}

export function heldClues(w, cfg) {
    const g = globalsOf(w) || {};
    return (cfg?.clueFacts || []).filter((f) => g[`se_intel_${f}`] === true);
}

/** The steps that only lead to a first clue, and the one that shows it on the board. */
const CLUE_STEPS = ['laptop', 'osint', 'lookup', 'review'];

/**
 * Does the run have clue steps? Whenever the scenario counts a clue. The page cannot tell whether a
 * clue exists (the server withholds facts until they are earned); the validator checks that at build time.
 */
export function clueFindable(w, cfg) {
    return (cfg?.clueFacts || []).length > 0;
}

const boardShown = (w, facts) => facts.some((f) => globalsOf(w)?.[`ded_seen:${f}`] === true);

// ---------------------------------------------------------------- the tracker

/** Done or declined, or everything the timer records is recorded (the steps still poll for themselves). */
const nothingLeft = (w) => isSettled(w)
    || [FLAGS.opened, FLAGS.key, FLAGS.laptop, FLAGS.osint].every((f) => flag(w, f));

/**
 * Watches for the casebook, its key and the OSINT browser from page load, before the tutorial is
 * asked, so the opening chat's casebook counts. One per page; stops when there is nothing left to record.
 */
export function startTracker(w = win(), cfg = casebookConfig(w?.gameScenario), { pollMs = 250 } = {}) {
    if (!w || !cfg) return null;
    if (w.__tutorialCasebookTracker) return w.__tutorialCasebookTracker;
    const tracker = {
        reviewed: false,
        timer: null,
        poll() {
            const o = openNow(w);
            if (o.casebook) {
                setFlag(w, FLAGS.opened);
                if (keyVisible(w)) setFlag(w, FLAGS.key);
                if (heldClues(w, cfg).length) tracker.reviewed = true;
            }
            if (o.laptop) setFlag(w, FLAGS.laptop);
            if (o.osint) setFlag(w, FLAGS.osint);
            if (nothingLeft(w)) tracker.stop();
            return o;
        },
        start() {
            if (tracker.timer === null && !nothingLeft(w)) tracker.timer = setInterval(() => tracker.poll(), pollMs);
        },
        stop() {
            if (tracker.timer !== null) { clearInterval(tracker.timer); tracker.timer = null; }
        }
    };
    tracker.start();
    w.__tutorialCasebookTracker = tracker;
    return tracker;
}

// ---------------------------------------------------------------- deciding the run

/**
 * What this load does about the tutorial, given the basic tutorial's answer.
 *   'resume'  the casebook steps were under way when the page went: carry on with no prompt
 *             (the basic steps follow them when they are still owed)
 *   'full'    no answer yet: the usual prompt, the casebook steps first and then the basic ones
 *   'prompt'  the basics are settled (maybe in another game): ask about the casebook steps alone
 *   'none'    no casebook config, or they are done or declined in this game
 */
export function planRun(w = win(), cfg = casebookConfig(w?.gameScenario), basicsSettled = false) {
    if (cfg && !isSettled(w) && flag(w, FLAGS.started)) return 'resume';
    if (!basicsSettled) return 'full';
    return !cfg || isSettled(w) ? 'none' : 'prompt';
}

/** Done or declined in this game. */
export function isSettled(w = win()) { return flag(w, FLAGS.done) || flag(w, FLAGS.declined); }

export function markStarted(w = win()) { setFlag(w, FLAGS.started); }
export function markDone(w = win()) { setFlag(w, FLAGS.done); w?.__tutorialCasebookTracker?.stop?.(); }
export function markDeclined(w = win()) { setFlag(w, FLAGS.declined); w?.__tutorialCasebookTracker?.stop?.(); }

/** A relaunch from the preferences starts the steps again; a clue already found still counts. */
export function resetProgress(w = win()) {
    for (const k of [FLAGS.opened, FLAGS.key, FLAGS.laptop, FLAGS.osint, FLAGS.started, FLAGS.done, FLAGS.declined]) clearFlag(w, k);
    if (casebookConfig(w?.gameScenario)) {
        try { w?.stateSync?.sync?.(); } catch (e) { /* the next sync carries it */ }
    }
    // Watch again: what the player does during the relaunched basics counts, as it did the first time
    const t = w?.__tutorialCasebookTracker;
    if (t) { t.reviewed = false; t.start(); } else startTracker(w);
}

// ---------------------------------------------------------------- highlights

/** The held laptop's tray slot (the laptop item sits in it). */
function laptopSlot(w) {
    const items = Array.isArray(w?.inventory?.items) ? w.inventory.items : [];
    const it = items.find((el) => el?.scenarioData?.laptopDesktop === true);
    return it ? (it.parentElement || it) : null;
}

function byQuery(w, sel) {
    const doc = w?.document || (typeof document !== 'undefined' ? document : null);
    return doc?.querySelector?.(sel) || null;
}

/** The element to highlight for a step now, or null. */
export function targetFor(id, w = win()) {
    const o = openNow(w);
    const casebookButton = () => (o.any ? null : byQuery(w, '#hud-casebook-button'));
    const laptopRoute = () => (o.laptop ? byQuery(w, '[data-laptop-app="osint-browser"]') : (o.any ? null : laptopSlot(w)));
    switch (id) {
        case 'open': return casebookButton();
        // Once read, only closing the casebook is left: nothing in it to point at
        case 'key': if (!o.casebook) return casebookButton();
            return flag(w, FLAGS.key) ? null : byQuery(w, '.ded-icons.ded-narrow [data-control="key-sheet"][aria-expanded="false"]');
        case 'laptop': return o.any ? null : laptopSlot(w);
        case 'osint': return laptopRoute();
        case 'lookup': return o.osint ? null : laptopRoute();
        // The laptop or OSINT still up: its X first (closing OSINT returns to the laptop, then its X)
        case 'review': return o.laptop || o.osint
            ? openScene(w)?.container?.querySelector?.('.minigame-close-button') || null
            : casebookButton();
        default: return null;
    }
}

// ---------------------------------------------------------------- the steps

/**
 * The step objects for TutorialManager.
 * @param {Object} opts
 * @param {boolean} opts.tap touch-first wording
 * @param {boolean} opts.compact the phone layout (the key is a sheet)
 * @param {boolean} opts.followed other steps come after these, so the last of them does not finish the run
 */
export function buildSteps(cfg, { tap = false, compact = false, followed = false, w = win() } = {}) {
    if (!cfg) return [];
    const tracker = () => w?.__tutorialCasebookTracker || startTracker(w, cfg);
    const poll = () => tracker()?.poll?.() || openNow(w);
    const held = () => heldClues(w, cfg);
    const done = {
        open: () => { poll(); return flag(w, FLAGS.opened); },
        key: () => { const o = poll(); return flag(w, FLAGS.key) && !o.casebook; },
        laptop: () => { poll(); return flag(w, FLAGS.laptop) || flag(w, FLAGS.osint) || held().length > 0; },
        osint: () => { poll(); return flag(w, FLAGS.osint) || held().length > 0; },
        lookup: () => { poll(); return held().length > 0; },
        review: () => { poll(); const h = held(); return h.length > 0 && (!!tracker()?.reviewed || boardShown(w, h)); },
        hearsay: () => false
    };
    const findable = clueFindable(w, cfg);
    // "Found or heard" is about clues: with no clue steps there has been no clue, so it goes too
    return STEP_IDS.filter((id) => findable || !(CLUE_STEPS.includes(id) || id === 'hearsay')).map((id) => {
        const words = cfg.words[id];
        let objective = words.objective;
        if (tap && words.objectiveTouch) objective = words.objectiveTouch;
        if (compact && words.objectiveCompact) objective = words.objectiveCompact;
        if (followed) objective = objective.replace(' Continue to finish.', ' Continue.');
        return {
            casebookStep: id,
            title: words.title,
            instruction: words.text,
            objective,
            // the strip (phone, or over the casebook/laptop) shows this one line: the point and the action
            short: `${words.text} ${objective}`,
            // done by doing it: the step moves on by itself (Continue cannot be pressed inside the casebook
            // with Enter); the closing line is only words, and waits for Continue
            autoAdvance: id !== 'hearsay',
            manual: id === 'hearsay',
            target: () => targetFor(id, w),
            checkComplete: done[id]
        };
    });
}

const api = {
    STEP_IDS, FLAGS, DEFAULT_WORDS, casebookConfig, openNow, inTutorialScene, keyVisible, heldClues,
    noteKeyShown, clueFindable, startTracker, planRun, isSettled, markStarted, markDone, markDeclined, resetProgress, targetFor, buildSteps
};

if (typeof window !== 'undefined') window.tutorialCasebook = api;

export default api;
