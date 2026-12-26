// Concern form: the pure model (ENG-12). The learner builds a short report from fact chips (what,
// when, where, who) and may add a conclusion chip. The feedback favours a report made of facts and
// gently steers away from a verdict. It knows nothing about episodes, awareness or any one product:
// a game can open it with any chips and wording.
//
//   normaliseConfig(raw)             a clean config from authored data (bad entries dropped)
//   concernText(key, config, tokens) one line of wording: config.strings[key], else the default
//   kindLabel(kind, config)          the heading for a fact kind
//   assessReport(config, picks)      { tone, facts, conclusions, kinds } for a selection
//   concernRecord(config, picks)     the result record: counts, the tone and the picked ids, never a mark
//   shownTone(assess)                the tone the feedback shows: 'facts_missing' stands in for
//                                    'facts' while a required fact is still unpicked
//   applyShowIf(config, globals)     the config with the chips whose `showIf` fails left out (opt-in)
//   chipNotes(assess)                the picked fact chips' own `feedback` lines (opt-in)
//   conclusionHold(config, assess)   the line shown while a conclusion holds Done back
//   initialPicks(config)             the ids of the `prefilled` chips on show, picked when the form opens
//
// Tones (the feedback the learner reads):
//   empty          nothing picked yet
//   thin           some facts, fewer than `minFacts`, no conclusion
//   facts          `minFacts` or more facts and no conclusion: affirmed
//   facts_missing  (shown only) as `facts`, but a `required` fact is not picked: not praised yet
//   facts_verdict  enough facts plus a conclusion: the facts are affirmed, the verdict is left out
//   verdict_only   a conclusion and no facts: "facts, not a verdict"
//   thin_verdict   a conclusion and some facts, fewer than `minFacts`
//
// This step is teaching only. Nothing here is a mark: no points, no percent, no right or wrong.
//
// Every string the learner reads has a default in DEFAULT_TEXT and a data override in
// `config.strings`; chip labels and the guidance are data.

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isStr = (v) => typeof v === 'string' && v.length > 0;

export const KINDS = Object.freeze(['what', 'when', 'where', 'who']);
export const DEFAULT_MIN_FACTS = 2;

/** The default wording; `config.strings` replaces any line. {n}, {min} are filled in. */
export const DEFAULT_TEXT = Object.freeze({
    title: 'Raise a concern',
    heading: 'Raise a concern',
    intro: 'Build a short report from what you saw yourself. Pick the facts to include. You can add a conclusion if you want to, and the feedback will say how it reads.',
    reloadNote: 'If you close or reload, your picks start again.',
    start: 'Start',
    factsHeading: 'What you noticed',
    conclusionsHeading: 'What you think it means (optional)',
    kindWhat: 'What happened',
    kindWhen: 'When',
    kindWhere: 'Where',
    kindWho: 'Who was involved',
    reportHeading: 'Your report',
    reportEmpty: 'Nothing picked yet.',
    reportFacts: 'Facts',
    reportConclusion: 'Conclusion',
    // batch-12 item 4: shown under the conclusions when more than one is offered, so the learner
    // knows a second pick replaces the first rather than adding to it (E16 B3 finding 6).
    conclusionsNote: 'You can keep one of these. Picking another replaces it.',
    // batch-12 item 15: shown (and Done withheld) when a fact chip marked `required` is not picked,
    // so a report built around an offer cannot be finished without naming it (E16 B4 minor 1).
    // {missing} is the missing chips' labels, joined.
    feedbackRequired: 'Add the fact that matters most before you finish: {missing}.',
    check: 'Check my report',
    changed: 'You have changed the report. Check it again.',
    done: 'Done',
    feedbackEmpty: 'Pick at least one fact to start the report.',
    feedbackThin: 'A start. Add {min} or more facts so whoever reads it can see what you saw.',
    feedbackFacts: 'Good. A report made of facts lets the right person look into it fairly.',
    // batch-13 item 1: shown in place of feedbackFacts while a `required` fact is still unpicked, so
    // the praise never sits above a held-back Done (E16 C4). The cf-must-add line names the fact.
    feedbackFactsMissing: 'Nearly there. These are facts, but the one that matters most is still missing.',
    feedbackFactsVerdict: 'Your facts are what matter here. Leave the conclusion out, and let whoever looks into it reach their own.',
    feedbackVerdictOnly: 'Facts, not a verdict. A conclusion without the facts behind it cannot be checked, and it can hurt someone who has done nothing wrong. Add what you saw.',
    feedbackThinVerdict: 'Add more facts and leave the conclusion out. What you saw is yours to report. What it means is for someone else to find out.',
    // R3-6.2 (opt-in showIf): shown in place of the fact chips while none of them is on show yet.
    factsNone: 'Nothing to report yet. What you find in the records shows up here.',
    feedbackFactsLeftIn: 'Nearly there. Something here belongs somewhere else.',
    mustRemoveConclusion: 'Take the conclusion out before you send this. A report is for what you saw, not what you think it means.',
    closeAsk: "Close now and your report so far won't be kept.",
    // BC3: shown instead when the report is checked and Done is on screen, so a player who has not
    // pressed Done is told that it has not been sent.
    closeAskReady: "Your report is ready but not sent yet. Press Done to send it. Close now and it won't be kept.",
    keepGoing: 'Keep going',
    closeAnyway: 'Close anyway'
});

/** One line of wording with {tokens} filled in. */
export function concernText(key, config = null, tokens = null) {
    const own = isObj(config?.strings) ? config.strings[key] : null;
    let text = isStr(own) ? own : (DEFAULT_TEXT[key] ?? '');
    if (tokens) for (const [k, v] of Object.entries(tokens)) text = text.split(`{${k}}`).join(String(v));
    return text;
}

/** The heading for a fact kind ("what" -> strings.kindWhat, default "What happened"). */
export function kindLabel(kind, config = null) {
    // A scenario-defined kind carries its own heading (config.kinds[].label), else strings.kind<Id>.
    const own = (Array.isArray(config?.kinds) ? config.kinds : []).find((k) => k.id === kind);
    if (own && isStr(own.label)) return own.label;
    const key = `kind${kind.charAt(0).toUpperCase()}${kind.slice(1)}`;
    const text = concernText(key, config);
    if (text) return text;
    return kind.charAt(0).toUpperCase() + kind.slice(1).replace(/_/g, ' ');
}

/**
 * The fact kinds a config offers, as [{ id, label? }]. `config.kinds` is a list of ids or of
 * { id, label }; without one (or with none usable) it is the default four, so a config that does
 * not set it behaves exactly as before.
 */
export function cleanKinds(raw) {
    const out = [];
    const seen = new Set();
    for (const k of Array.isArray(raw) ? raw : []) {
        const id = isStr(k) ? k : (isObj(k) && isStr(k.id) ? k.id : null);
        if (!id || !/^[a-z][a-z0-9_]*$/.test(id) || seen.has(id)) continue;
        seen.add(id);
        out.push(isObj(k) && isStr(k.label) ? { id, label: k.label } : { id });
    }
    return out.length ? out : KINDS.map((id) => ({ id }));
}

/**
 * R3-6.2: a chip's `showIf`, kept only when it is usable: a global's name (shown when it is truthy)
 * or a { name: value } object (shown when every named global === its value). Anything else is
 * dropped, so the chip is always shown.
 */
function cleanShowIf(v) {
    if (isStr(v)) return v;
    if (isObj(v)) {
        const keys = Object.keys(v).filter((k) => isStr(k));
        if (keys.length) return Object.fromEntries(keys.map((k) => [k, v[k]]));
    }
    return undefined;
}

/** The opt-in extras a chip may carry (showIf, feedback), as an object to spread into the clean chip. */
function chipExtras(c) {
    const out = {};
    const showIf = cleanShowIf(c.showIf);
    if (showIf !== undefined) out.showIf = showIf;
    if (isStr(c.feedback)) out.feedback = c.feedback;
    // opt-in: the chip starts picked when the form opens (the player can still take it out)
    if (c.prefilled === true) out.prefilled = true;
    return out;
}

function cleanFactChips(raw, kinds = KINDS) {
    const seen = new Set();
    const out = [];
    for (const c of Array.isArray(raw) ? raw : []) {
        if (!isObj(c) || !isStr(c.id) || !isStr(c.label) || !kinds.includes(c.kind) || seen.has(c.id)) continue;
        seen.add(c.id);
        const chip = { id: c.id, label: c.label, kind: c.kind, ...chipExtras(c) };
        // batch-12 item 15: a fact the report must include (the outside offer in E16). Opt-in.
        if (c.required === true) chip.required = true;
        // opt-in: a true fact that belongs somewhere else (a wellbeing worry); its `feedback` says why and where
        if (c.leaveOut === true) chip.leaveOut = true;
        out.push(chip);
    }
    return out;
}

function cleanConclusionChips(raw, taken) {
    const seen = new Set(taken);
    const out = [];
    for (const c of Array.isArray(raw) ? raw : []) {
        if (!isObj(c) || !isStr(c.id) || !isStr(c.label) || seen.has(c.id)) continue;
        seen.add(c.id);
        out.push({ id: c.id, label: c.label, ...chipExtras(c) });
    }
    return out;
}

/** A clean config. Chips without an id, a label or (for facts) a known kind are dropped. */
export function normaliseConfig(raw) {
    const src = isObj(raw) ? raw : {};
    const kinds = cleanKinds(src.kinds);
    const factChips = cleanFactChips(src.factChips, kinds.map((k) => k.id));
    const min = Number.isInteger(src.minFacts) && src.minFacts >= 1 ? src.minFacts : DEFAULT_MIN_FACTS;
    return {
        kinds,
        factChips,
        conclusionChips: cleanConclusionChips(src.conclusionChips, factChips.map((c) => c.id)),
        guidance: isStr(src.guidance) ? src.guidance : '',
        minFacts: Math.min(min, Math.max(1, factChips.length)),
        minFactsWanted: min,
        // E16 B1 row 7 (opt-in): require a verdict chip to be removed before Done is offered, so
        // the fact-not-verdict lesson is a gate, not a soft nudge. Default false → Done is offered
        // after any non-empty check as before.
        requireNoConclusion: src.requireNoConclusion === true,
        // opt-in: false keeps the guidance off the intro, so it does not answer the form before the picks
        guidanceOnIntro: src.guidanceOnIntro !== false,
        strings: isObj(src.strings) ? src.strings : {}
    };
}

const shownBy = (showIf, globals) => {
    if (showIf === undefined) return true;
    const g = isObj(globals) ? globals : {};
    if (isStr(showIf)) return !!g[showIf];
    return Object.keys(showIf).every((k) => g[k] === showIf[k]);
};

/**
 * R3-6.2 (opt-in): the config with every chip whose `showIf` fails left out, read once when the form
 * opens. A hidden chip is neither drawn nor counted: `minFacts` is clamped to the facts on show. A
 * config with no `showIf` comes back as it is.
 */
export function applyShowIf(config, globals) {
    const any = [...config.factChips, ...config.conclusionChips].some((c) => c.showIf !== undefined);
    if (!any) return config;
    const factChips = config.factChips.filter((c) => shownBy(c.showIf, globals));
    const conclusionChips = config.conclusionChips.filter((c) => shownBy(c.showIf, globals));
    const wanted = Number.isInteger(config.minFactsWanted) ? config.minFactsWanted : config.minFacts;
    return { ...config, factChips, conclusionChips, minFacts: Math.min(wanted, Math.max(1, factChips.length)) };
}

/**
 * The ids a form starts with: every chip left in the (showIf-filtered) config that is `prefilled`,
 * facts first. At most one conclusion chip is picked, so a second prefilled conclusion is ignored.
 * Read once, as the form opens: a chip the player takes out must not come back.
 */
export function initialPicks(config) {
    const facts = (config?.factChips || []).filter((c) => c.prefilled === true).map((c) => c.id);
    const first = (config?.conclusionChips || []).find((c) => c.prefilled === true);
    return first ? [...facts, first.id] : facts;
}

/** The picked fact chips' own `feedback` lines, in the config's order: [{ id, text }]. Notes only. */
export function chipNotes(assess) {
    return (assess?.facts || []).filter((c) => c.leaveOut !== true && isStr(c.feedback)).map((c) => ({ id: c.id, text: c.feedback }));
}

/**
 * The line shown while a picked conclusion holds Done back: that chip's own `feedback` when it has
 * one (in place of the generic line), else strings.mustRemoveConclusion.
 */
export function conclusionHold(config, assess) {
    const own = (assess?.conclusions || []).find((c) => isStr(c.feedback));
    return own ? own.feedback : concernText('mustRemoveConclusion', config);
}

/** The picked ids that name a chip, in the config's order, split into facts and conclusions. */
function resolve(config, picks) {
    const set = new Set(Array.isArray(picks) ? picks : []);
    return {
        facts: config.factChips.filter((c) => set.has(c.id)),
        conclusions: config.conclusionChips.filter((c) => set.has(c.id))
    };
}

/** What a selection amounts to: the chips picked and the tone of the feedback. */
export function assessReport(config, picks) {
    const { facts, conclusions } = resolve(config, picks);
    const enough = facts.length >= config.minFacts;
    let tone;
    if (!facts.length && !conclusions.length) tone = 'empty';
    else if (!conclusions.length) tone = enough ? 'facts' : 'thin';
    else if (!facts.length) tone = 'verdict_only';
    else tone = enough ? 'facts_verdict' : 'thin_verdict';
    // batch-12 item 15: the `required` fact chips not yet picked. The minigame holds Done and names
    // them while any remain. Empty for a config with no required chips (the default), so nothing
    // changes there.
    const picked = new Set(Array.isArray(picks) ? picks : []);
    const missingRequired = config.factChips.filter((c) => c.required === true && !picked.has(c.id));
    const leftIn = facts.filter((c) => c.leaveOut === true);
    return { tone, facts, conclusions, kinds: [...new Set(facts.map((c) => c.kind))], missingRequired, leftIn };
}

const TONE_KEY = Object.freeze({
    empty: 'feedbackEmpty', thin: 'feedbackThin', facts: 'feedbackFacts', facts_verdict: 'feedbackFactsVerdict',
    verdict_only: 'feedbackVerdictOnly', thin_verdict: 'feedbackThinVerdict', facts_missing: 'feedbackFactsMissing',
    facts_left_in: 'feedbackFactsLeftIn'
});

/**
 * batch-13 item 1: the tone the feedback shows for an assessment. A report of enough facts reads
 * 'facts' (the praise line), but while a `required` fact is unpicked Done is held back, so the
 * praise would contradict the gate: 'facts_missing' stands in. Every other tone is unchanged, and
 * with no required chips this is always assess.tone.
 */
export function shownTone(assess) {
    const missing = Array.isArray(assess?.missingRequired) ? assess.missingRequired.length : 0;
    if (assess?.tone === 'facts' && missing > 0) return 'facts_missing';
    // likewise no praise above a Done held back by a `leaveOut` fact
    return assess?.tone === 'facts' && assess.leftIn?.length ? 'facts_left_in' : assess?.tone;
}

/**
 * The feedback line for a tone. With `assess` (the assessReport result), a `{conclusions}` token in
 * a strings.feedback* line becomes the picked conclusion labels, quoted ('A', 'B' and 'C'), so a
 * line can say which picks to take out. Without `assess`, or in a line with no token, nothing changes.
 */
export function feedbackFor(config, tone, assess = null) {
    const tokens = { min: config.minFacts };
    if (assess && Array.isArray(assess.conclusions)) tokens.conclusions = quotedList(assess.conclusions.map((c) => c.label));
    return concernText(TONE_KEY[tone] || TONE_KEY.empty, config, tokens);
}

/** 'A', 'A and B', 'A, B and C', each label in single curly quotes. */
function quotedList(labels) {
    const q = labels.map((l) => `\u2018${l}\u2019`);
    return q.length < 2 ? q.join('') : `${q.slice(0, -1).join(', ')} and ${q[q.length - 1]}`;
}

/**
 * The result record: what was built, as counts and a tone. No points, no percent, no mark.
 * batch-13 item 2: it also names the chips, by id, so the debrief can recap the report: the facts
 * included (factIds, in the config's order), the conclusion left in (conclusionIds) and any
 * `required` fact that was not picked (missingRequired).
 */
export function concernRecord(config, picks) {
    const a = assessReport(config, picks);
    const set = new Set(Array.isArray(picks) ? picks : []);
    const prefilled = [...config.factChips, ...config.conclusionChips].filter((c) => c.prefilled === true).map((c) => c.id);
    // the two prefilled lists appear only on a form that has prefilled chips, so other records are unchanged
    const extra = prefilled.length ? { prefilledIds: prefilled, removedPrefilledIds: prefilled.filter((id) => !set.has(id)) } : {};
    return { ...extra, done: true, facts: a.facts.length, conclusions: a.conclusions.length, kinds: a.kinds, tone: a.tone,
        factIds: a.facts.map((c) => c.id), conclusionIds: a.conclusions.map((c) => c.id),
        missingRequired: a.missingRequired.map((c) => c.id) };
}
