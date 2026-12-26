/**
 * Inbox triage scorer (05 "The rules / scoring"; N4 scorer, N8 scoring profiles).
 *
 * Pure: no DOM, no imports, no randomness, no model call. The same answers always give the
 * same score. The minigame, the reopen screen and the tests all call scoreTriage().
 *
 *   scoreTriage({ messages, answers, profile, bands?, passPercent? }) -> result
 *
 * messages  the set's messages; only `id` and `truth.isPhish` / `truth.flags` are read.
 * answers   [{ id, verdict, flags: [factor or channel-tell ids], ms? }]. `id` is the message id
 *           (`messageId` is accepted too). `verdict` is 'trust' | 'report' | 'delete' | 'verify'.
 *           `flags` may hold 'none' ("Nothing looks wrong"), which is ignored. `ms` is never scored.
 * profile   'analyst' | 'awareness' (default 'awareness', the mission default in 05).
 *           'verify' is awareness only; an analyst set that sends it throws.
 *
 * phishCaught counts phish answered Report, Delete or Verify (or, for a message listed in the
 * optional `caughtVerdicts` map { id: [verdicts] }, only the listed ones, and only when the set opts
 * in with scoring.headlineUsesCaughtVerdicts: true; otherwise the map is ignored here); reportCount
 * (and reportRate) counts Report only.
 *
 * Each message is worth 100: 60 for the verdict, 40 for the reasons. Per-message scores are
 * rounded to whole points (halves up) and the round percent is the mean of those, halves up,
 * less CRITICAL_PENALTY for each critical miss (an approved attacker's sign-in prompt, a call
 * complied with for an impostor, or a trusted phish email; awareness only), floored at 0.
 */

export const PROFILES = ['analyst', 'awareness'];
export const VERDICTS = ['trust', 'report', 'delete', 'verify'];
export const NONE_CHIP = 'none';

/**
 * The scorer's notion of a phish caught: answered Report, Delete or Verify (a Trust is a miss).
 * scoreTriage's phishCaught and the outcome.messageGlobals writes both use it.
 * `only` (optional) is the message's own list from outcome.messageCaughtVerdicts (see
 * caughtVerdictsFor): when it is a non-empty array the verdict must also be in it.
 */
export function isCaughtVerdict(verdict, only = null) {
    if (Array.isArray(only) && only.length) return only.includes(verdict) && isCaughtVerdict(verdict);
    return verdict === 'report' || verdict === 'delete' || verdict === 'verify';
}

/**
 * The verdicts that count as caught for one message, from a map { messageId: [verdicts] }
 * (the set's outcome.messageCaughtVerdicts), or null for the default (Report, Delete or Verify).
 * Only report/delete/verify are kept; a missing or empty entry gives null. The single source:
 * systems/triage-starter.js messageCaughtVerdicts(set, id) calls it.
 */
export function caughtVerdictsFor(map, messageId) {
    if (!map || typeof map !== 'object' || Array.isArray(map)) return null;
    const list = map[messageId];
    if (!Array.isArray(list)) return null;
    const kept = list.filter((v) => v === 'report' || v === 'delete' || v === 'verify');
    return kept.length ? kept : null;
}

/**
 * Whether scoreTriage leaves this answer out of phishCaught although Report, Delete or Verify would
 * normally count: a Delete under scoring.deleteCountsAsCaught === false, or a verdict outside the
 * message's own list under scoring.headlineUsesCaughtVerdicts. Awareness cards then label a ticked
 * sign "You ticked:", so a card never reads "Caught:" beside a count that excludes it. Display only.
 */
export function leftOutOfCaught(set, messageId, verdict) {
    if (!isCaughtVerdict(verdict)) return false;
    const scoring = set?.scoring;
    if (scoring?.deleteCountsAsCaught === false && verdict === 'delete') return true;
    const map = scoring?.headlineUsesCaughtVerdicts === true ? set?.outcome?.messageCaughtVerdicts : null;
    return !isCaughtVerdict(verdict, caughtVerdictsFor(map, messageId));
}

/** 05 "Round score and bands". Authored bands on the set replace these. */
export const DEFAULT_BANDS = [
    { min: 85, headline: 'Well done: you caught the phish and knew why' },
    { min: 60, headline: 'Getting there: a few tells slipped past' },
    { min: 0, headline: "Worth practising: here's where to look first" },
];

/**
 * The same bands in the awareness profile's words ("warning signs", not "tells"). The top band also
 * drops "caught the phish and knew why": the band starts at 85%, so it can be reached with a sign or
 * a fake missed, and the wording has to hold for the whole band (release play, MI3 shared #1).
 * `everyCallRightHeadline` replaces the lower band's words when the top band was lost only because
 * kinds of sign were never ticked and every item had the best answer: there is no answer to look at
 * again. It is the profile's own zero-cap line, held to that stricter test (scoreTriage).
 */
const AWARENESS_DEFAULT_BANDS = DEFAULT_BANDS.map((b) => {
    if (b.min === 85) return { ...b, headline: 'Well done: you judged these messages well', everyCallRightHeadline: "Every call right, but some signs weren't picked out" };
    if (b.min === 60) return { ...b, headline: 'Getting there: a few answers to look at again' };
    return b;
});

/** A set's own bands, else the default bands for its scoring profile (anything but 'analyst' is awareness). */
export function bandsFor(bands, profile) {
    if (Array.isArray(bands) && bands.length) return bands;
    return profile === 'analyst' ? DEFAULT_BANDS : AWARENESS_DEFAULT_BANDS;
}

/**
 * Per-kind exceptions to VERDICT_POINTS (awareness only). A call's Comply on a genuine caller
 * scores as Trust would, but the lesson of the call queue is "check before you act" (11 N15: the
 * taught action is the callback, which also serves the genuine caller). Doing what an unchecked
 * caller asks is the same act that lets the impostor in, so it is not full marks: 30, the same as
 * hanging up on them (P3 N16).
 */
const KIND_VERDICT_POINTS = {
    call: { real: { trust: 30 } },
};

/**
 * Approving a sign-in prompt you did not start, or doing what an impostor asks on a call, hands
 * the attacker the account outright. Each such answer takes CRITICAL_PENALTY points off the
 * round percent on top of the item's own zero, and the round can never reach the top band
 * (P3 N17: one approved overnight prompt still read "Sharp" territory at 84%).
 */
export const CRITICAL_KINDS = Object.freeze(['push', 'call', 'email']);
// The default points off the round mean per critical miss. A set may author its own with
// `scoring.criticalPenalty` (points per miss) and `scoring.criticalPenaltyCap` (a total cap),
// so a round of mostly-right genuine answers need not floor at 0% (P4-batch10, E8/E15/E16).
export const CRITICAL_PENALTY = 15;
// P4-3: trusting a phish email (paying the invoice, sending the passport scans, signing in through
// its link) hands over as much as an approved prompt, so Trust on a phish email is a critical
// miss too, at the same cost. A message can opt in or out with `truth.critical` (true / false):
// a phish whose Trust gives nothing away can say false, and another kind (a page, a voicemail)
// whose Trust hands over credentials or money can say true.

/** Which kinds a critical miss names in the result line, in this order. */
export const CRITICAL_WHAT = Object.freeze({
    push: "approving a sign-in you didn't start",
    call: 'doing what an impostor asked on a call',
    email: 'trusting a phish email',
    voicemail: 'acting on a spoofed voicemail',
    sms: 'trusting a fake text',
    page: 'trusting a fake page',
    qr: 'trusting a fake QR code'
});

/** Verdict points (out of 60) by profile, truth and verdict. Verify scores like Report. */
const VERDICT_POINTS = {
    analyst: {
        phish: { report: 60, delete: 30, trust: 0 },
        real: { report: 20, delete: 0, trust: 60 },
    },
    awareness: {
        phish: { report: 60, verify: 60, delete: 30, trust: 0 },
        real: { report: 60, verify: 60, delete: 30, trust: 60 },
    },
};

/**
 * THE SWITCH (`scoring.choiceBands: true`, Cyber Aware marks rules, GUIDELINES.md): the choice is
 * banded Right 60, Safe 40, Wrong 0, and the signs count in full on Right, at half rate on Safe for a
 * threat (in full on a genuine item) and not at all on Wrong. These are the band defaults that
 * replace VERDICT_POINTS and KIND_VERDICT_POINTS on such a set (awareness only); truth.verdictPoints
 * and scoring.kindPoints still win over them. A set without the switch scores exactly as before.
 *   threat:  Report / Verify Right, Delete (Refuse, plain Deny) Safe, Trust (Comply, Approve) Wrong
 *   genuine: Trust / Verify Right, Report Safe, Delete Wrong
 *   call:    Comply on a genuine caller Wrong (nothing to check them against, unless the item says so)
 *   push:    on one's own prompt either Deny (plain, or Deny and report) is Safe
 */
export const CHOICE_BAND_POINTS = Object.freeze({
    phish: Object.freeze({ report: 60, verify: 60, delete: 40, trust: 0 }),
    real: Object.freeze({ report: 40, verify: 60, delete: 0, trust: 60 }),
});
const CHOICE_BAND_KIND_POINTS = {
    call: { real: { trust: 0 } },
    push: { real: { report: 40, delete: 40 } },
};
/** The choice points of the Safe band. */
export const SAFE_VERDICT_POINTS = 40;
// The keys of a verdictPointsOverride() map that came from the band defaults alone (not authored),
// so the analyst profile can ignore them (the switch is for the awareness profile).
const BAND_DEFAULT_KEYS = Symbol('bandDefaultKeys');

/** Under the switch, what the genuine summary calls one item that is not an email or a page. */
const BAND_NOUNS = Object.freeze({ call: 'call', push: 'sign-in prompt', sms: 'text', voicemail: 'voicemail', qr: 'QR notice' });

/** Whether a set's scoring block turns the choice bands on (`scoring.choiceBands === true`). */
export function choiceBandsOn(scoring) {
    return isObj(scoring) && scoring.choiceBands === true;
}

/** The band of a choice worth `points` (out of 60): 'right' at 60, 'wrong' at 0, 'safe' between. */
export function choiceBand(points) {
    if (!Number.isFinite(points) || points <= 0) return 'wrong';
    return points >= FULL_VERDICT_POINTS ? 'right' : 'safe';
}

/** The share of the signs a band keeps: Right 1, Safe 0.5 on a threat and 1 on a genuine item, Wrong 0. */
export function bandSignRate(band, isPhish) {
    if (band === 'right') return 1;
    if (band === 'safe') return isPhish ? 0.5 : 1;
    return 0;
}

/** The band default points for one kind and truth, as a fresh map. */
function choiceBandDefaults(kind, isPhish) {
    const side = isPhish ? 'phish' : 'real';
    return { ...CHOICE_BAND_POINTS[side], ...(CHOICE_BAND_KIND_POINTS[kind]?.[side] || {}) };
}

/**
 * Under the switch, a call answered Ring back whose first number rung was not the one on file (the
 * caller's own) is Safe at best (rule 5): the choice points are capped at SAFE_VERDICT_POINTS.
 * Returns true when that cap applies to this answer. Nothing rung yet: no cap.
 */
export function rangCallersOwnFirst(msg, answer, scoring) {
    if (!choiceBandsOn(scoring) || !isObj(msg) || msg.kind !== 'call' || answer?.verdict !== 'verify') return false;
    const first = Array.isArray(answer?.rang) ? answer.rang.find((x) => typeof x === 'string' && x) : null;
    const opts = isObj(msg.callback) && Array.isArray(msg.callback.options) ? msg.callback.options : null;
    if (!first || !opts) return false;
    const opt = opts.find((o) => isObj(o) && o.id === first);
    return !!opt && opt.onFile !== true;
}

/**
 * The choice points one answer earns, with the ring-back rule applied under the switch. The same
 * figure scoreTriage puts in perMessage[].verdictPoints; for the card's tone and mark.
 */
export function answerVerdictPoints(msg, answer, profile = 'awareness', scoring = null) {
    const truth = isObj(msg?.truth) ? msg.truth : {};
    const isPhish = !!truth.isPhish;
    const kind = typeof msg?.kind === 'string' && msg.kind ? msg.kind : 'email';
    const pts = verdictPoints(profile, isPhish, answer?.verdict, kind, verdictPointsOverride(truth, kind, scoring, isPhish));
    return rangCallersOwnFirst(msg, answer, scoring) ? Math.min(pts, SAFE_VERDICT_POINTS) : pts;
}

/**
 * True when a check of a real item is Safe (truth.verdictPoints.verify) while trusting that item
 * earns full marks, so the feedback can say the check was safe and why it scored a little less.
 */
export function genuineCheckSafe(msg, answer, scoring = null) {
    if (answer?.verdict !== 'verify' || !isObj(msg?.truth) || msg.truth.isPhish || rangCallersOwnFirst(msg, answer, scoring)) return false;
    return answerBand(msg, answer, 'awareness', scoring) === 'safe'
        && answerBand(msg, { verdict: 'trust' }, 'awareness', scoring) === 'right';
}

/**
 * The band of one answer under the switch ('right' | 'safe' | 'wrong'), from answerVerdictPoints, so
 * a card's tone and the mark beside it come from the same figure. null without the switch (callers
 * keep their old tone rules) or when the answer cannot be scored.
 */
export function answerBand(msg, answer, profile = 'awareness', scoring = null) {
    if (!choiceBandsOn(scoring) || profile !== 'awareness' || typeof answer?.verdict !== 'string') return null;
    try { return choiceBand(answerVerdictPoints(msg, answer, profile, scoring)); } catch (e) { return null; }
}

const clamp01 = (n) => Math.min(1, Math.max(0, n));
const roundHalfUp = (n) => Math.floor(n + 0.5);
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isStr = (v) => typeof v === 'string' && v.length > 0;

/**
 * The verdict-point range an override may set: 0..FULL_VERDICT_POINTS (the verdict is worth 60
 * on the 100-point scale). The validator range-checks authored overrides against this.
 */
export const VERDICT_POINTS_MIN = 0;
export const VERDICT_POINTS_MAX = 60;

/**
 * An opt-in override of the verdict points (out of 60) for one message (batch-5 F-E12-1, E13
 * F-10): a reception desk that gives full marks for letting in an expected client, a call set
 * where Refuse is a decent answer. `truth.verdictPoints` (a map verdict->points on the message)
 * wins over `scoring.kindPoints[kind]` (a per-kind map on the set). Either may name any subset of
 * verdicts; a verdict it omits keeps the profile/kind default. Returns the merged map, or null
 * when nothing is authored (then scoring is byte-for-byte as before).
 *
 * `scoring.kindPoints[kind]` may be a flat verdict->points map (applied to every message of that
 * kind), or `{ phish: {...}, real: {...} }` (batch-6 M1, like `labels.verdictFeedback`): then the
 * sub-map is picked by the item's `isPhish`, so an author can say "Comply is full marks for a
 * genuine caller" without also rewarding complying with a vishing impostor of the same kind. The
 * shape is detected by a `phish`/`real` key; `isPhish` must be passed for it to apply (callers do).
 */
export function verdictPointsOverride(truth, kind, scoring, isPhish) {
    const per = isObj(truth) && isObj(truth.verdictPoints) ? truth.verdictPoints : null;
    const raw = isObj(scoring) && isObj(scoring.kindPoints) && isObj(scoring.kindPoints[kind])
        ? scoring.kindPoints[kind] : null;
    let byKind = raw;
    if (raw && (isObj(raw.phish) || isObj(raw.real))) {
        // The phish/real shape: choose by the item's isPhish; undefined isPhish selects nothing so
        // the profile/kind default stands (a caller that cannot tell must not pick the wrong half).
        byKind = isPhish === true ? (isObj(raw.phish) ? raw.phish : null)
            : isPhish === false ? (isObj(raw.real) ? raw.real : null)
                : null;
    }
    // THE SWITCH: the band defaults sit under any authored map (awareness only; see BAND_DEFAULT_KEYS).
    const bands = choiceBandsOn(scoring) && (isPhish === true || isPhish === false)
        ? choiceBandDefaults(typeof kind === 'string' && kind ? kind : 'email', isPhish) : null;
    if (!per && !byKind && !bands) return null;
    const out = { ...(bands || {}), ...(byKind || {}), ...(per || {}) };
    if (bands) {
        const authored = new Set([...Object.keys(byKind || {}), ...Object.keys(per || {})]);
        Object.defineProperty(out, BAND_DEFAULT_KEYS, { value: Object.keys(bands).filter((k) => !authored.has(k)) });
    }
    return out;
}

/**
 * Verdict points for one message. Throws on an unknown profile or an unavailable verdict. `kind`
 * (optional) applies KIND_VERDICT_POINTS under the awareness profile. `override` (optional, from
 * verdictPointsOverride) is an authored map that wins over the profile and kind defaults, but
 * only for a verdict the profile already offers (an analyst set still cannot score Verify).
 */
export function verdictPoints(profile, isPhish, verdict, kind = null, override = null) {
    const table = VERDICT_POINTS[profile];
    if (!table) throw new RangeError(`triage-scoring: unknown scoringProfile "${profile}"`);
    const pts = table[isPhish ? 'phish' : 'real'][verdict];
    if (pts === undefined) {
        throw new RangeError(`triage-scoring: verdict "${verdict}" is not available in the ${profile} profile`);
    }
    const bandOnly = isObj(override) && Array.isArray(override[BAND_DEFAULT_KEYS]) && override[BAND_DEFAULT_KEYS].includes(verdict);
    if (isObj(override) && typeof override[verdict] === 'number' && Number.isFinite(override[verdict])
        && !(bandOnly && profile !== 'awareness')) {
        return override[verdict];
    }
    if (profile === 'awareness' && kind) {
        const own = KIND_VERDICT_POINTS[kind]?.[isPhish ? 'phish' : 'real']?.[verdict];
        if (own !== undefined) return own;
    }
    return pts;
}

/**
 * The verdict points each verdict would earn on this message, with its overrides applied
 * ({ trust, report, delete, verify }; a verdict the profile does not offer is null). For copy that
 * names the numbers (MI3 delete line), so it states what this item was really marked on.
 */
export function verdictRow(truth, kind, profile, scoring = null) {
    const isPhish = !!truth?.isPhish;
    const k = typeof kind === 'string' && kind ? kind : 'email';
    const override = verdictPointsOverride(truth, k, scoring, isPhish);
    const row = {};
    for (const v of VERDICTS) {
        try { row[v] = verdictPoints(profile, isPhish, v, k, override); } catch (e) { row[v] = null; }
    }
    return row;
}

/** The most verdict points any verdict can earn on this message (60): "handled right" means this. */
export const FULL_VERDICT_POINTS = 60;

/** The most points the signs (reasons) can earn on a message (40), beside FULL_VERDICT_POINTS. */
export const FULL_SIGN_POINTS = 40;

/**
 * A critical miss (awareness only): Trust on a phish push (approved), call (complied with) or
 * email (P4-3). `critical` is the message's own `truth.critical`: true makes Trust on any phish
 * critical, false makes it never critical; anything else leaves the kind rule.
 */
export function isCriticalMiss(profile, isPhish, verdict, kind, critical = null) {
    if (profile !== 'awareness' || !isPhish || verdict !== 'trust') return false;
    if (critical === true || critical === false) return critical;
    return CRITICAL_KINDS.includes(kind || 'email');
}

/**
 * The bracketed "what counts" part of the result's critical-miss line, naming only the kinds
 * this round's critical misses were ("approving a sign-in you didn't start, or trusting a
 * phish email"). Kinds outside CRITICAL_WHAT read "trusting a phish".
 *
 * `fallback` (batch-6 C4, optional) lets a non-phishing set replace the "trusting a phish email"
 * wording for an item that authored no `truth.missLabel`: a per-kind map { email: '…', call: '…' }
 * or a single string used for every kind. A per-miss missLabel still wins; absent, defaults stand.
 */
export function criticalWhat(kinds, labels = [], fallback = null) {
    const ofKind = (k) => (isObj(fallback) && isStr(fallback[k])) ? fallback[k]
        : (isStr(fallback) ? fallback : (CRITICAL_WHAT[k] || 'trusting a phish'));
    const seen = [];
    // `labels[i]` is that miss's own truth.missLabel (a genuine item that should still be reported).
    for (const [i, k] of (kinds || []).entries()) {
        const w = (typeof labels?.[i] === 'string' && labels[i]) || ofKind(k);
        if (!seen.includes(w)) seen.push(w);
    }
    if (!seen.length) return '';
    return seen.length === 1 ? seen[0] : `${seen.slice(0, -1).join(', ')}, or ${seen[seen.length - 1]}`;
}

/**
 * Reasons points (out of 40) for one message.
 * phish:  40 * clamp((caught - falseClaims) / F, 0, 1)   (awareness: no falseClaims term)
 * real:   analyst 40 / 20 / 0 for 0 / 1 / 2+ false claims; awareness always 40
 * F = 0 on a phish is invalid data (the validator refuses it); it scores 0 rather than dividing.
 */
export function flagPoints(profile, isPhish, { caught, falseClaims, authored }, { falseClaimsCost = false } = {}) {
    if (!PROFILES.includes(profile)) throw new RangeError(`triage-scoring: unknown scoringProfile "${profile}"`);
    // CA R1205 (ca16 insider risk): the falseClaimsCost opt-in makes an awareness set score wrong ticks
    // the way the analyst profile already does, so a wrong tick costs points instead of being free.
    // Default off, so every other awareness set keeps the "no falseClaims term" behaviour unchanged.
    const penalise = profile === 'analyst' || falseClaimsCost === true;
    if (isPhish) {
        if (authored === 0) return 0;
        const net = penalise ? caught - falseClaims : caught;
        return FULL_SIGN_POINTS * clamp01(net / authored);
    }
    if (profile === 'awareness' && !penalise) return FULL_SIGN_POINTS;
    return falseClaims === 0 ? FULL_SIGN_POINTS : falseClaims === 1 ? FULL_SIGN_POINTS / 2 : 0;
}

export function bandFor(percent, bands = DEFAULT_BANDS) {
    const sorted = [...(bands && bands.length ? bands : DEFAULT_BANDS)].sort((a, b) => b.min - a.min);
    return sorted.find((b) => percent >= b.min) || sorted[sorted.length - 1];
}

// scoreTriage's bandKey: the shown band's min ("60"), or the top band's min plus this suffix when
// its zeroCapHeadline (a set's own) or everyCallRightHeadline (the default bands) was shown ("85z").
const ZERO_CAP_KEY_SUFFIX = 'z';

/**
 * The headline a bandKey names in `bands` (the set's, else the defaults), or null when the key is
 * not a string or names no band (or a zero-cap line the band does not have). Read from the
 * current bands, so a copy edit reaches saved rounds too.
 */
export function bandKeyHeadline(key, bands = DEFAULT_BANDS) {
    if (typeof key !== 'string' || !key || key.length > 16) return null;
    const zeroCap = key.endsWith(ZERO_CAP_KEY_SUFFIX);
    const min = zeroCap ? key.slice(0, -ZERO_CAP_KEY_SUFFIX.length) : key;
    const band = (bands && bands.length ? bands : DEFAULT_BANDS).find((b) => b && String(b.min) === min);
    const text = zeroCap ? (band?.zeroCapHeadline || band?.everyCallRightHeadline) : band?.headline;
    return typeof text === 'string' && text ? text : null;
}

/**
 * Whether a saved headline is this round's: the same words, or the lower band's words saved before
 * everyCallRightHeadline existed. `bandKey` and `headline` are the round's as scored now.
 */
export function savedHeadlineMatches(saved, headline, bandKey, bands = DEFAULT_BANDS) {
    if (saved === headline) return true;
    const sorted = [...(bands && bands.length ? bands : DEFAULT_BANDS)].sort((x, y) => y.min - x.min);
    const top = sorted[0];
    return sorted.length > 1 && !!top.everyCallRightHeadline && !top.zeroCapHeadline
        && bandKey === `${top.min}${ZERO_CAP_KEY_SUFFIX}` && saved === sorted[1].headline;
}

/** The band key global beside <prefix>percent (triage-starter.js triageGlobalNames().band). */
export const bandKeyGlobal = (prefix) => `${prefix}band`;

/**
 * The saved round's headline: the band key saved at completion (<prefix>band, "<percent>:<key>",
 * triage-starter.js saveRound) when it was saved with this `percent`, else bandFor(percent), as for
 * a save from before the key. The key carries the caps scoreTriage applied (a trusted trap, a
 * critical miss, tells never named) that the percent alone cannot show.
 */
export function storedHeadline(globals, prefix, percent, bands = DEFAULT_BANDS) {
    const saved = prefix && globals && typeof globals === 'object' ? globals[bandKeyGlobal(prefix)] : null;
    if (typeof saved === 'string' && Number.isFinite(percent)) {
        const at = saved.indexOf(':');
        if (at > 0 && saved.slice(0, at) === String(percent)) {
            const text = bandKeyHeadline(saved.slice(at + 1), bands);
            if (text) return text;
        }
    }
    return bandFor(percent, bands)?.headline || '';
}

/**
 * The factor the player missed most, for the Result step's pointer. A tie on misses goes to the
 * one caught least (a skill at zero before one half caught), then to the factor met first in
 * `perFactor` (P4-10). Returns null when nothing was missed. `ties` lists every factor equal
 * to it on both counts (itself included), so the pointer can name them all.
 */
export function weakestFactor(perFactor) {
    let best = null;
    const worse = (c, b) => c.missed > b.missed || (c.missed === b.missed && c.caught < b.caught);
    for (const [id, c] of Object.entries(perFactor || {})) {
        if (c.missed > 0 && (!best || worse(c, best))) best = { id, caught: c.caught, missed: c.missed };
    }
    if (!best) return null;
    best.ties = Object.entries(perFactor || {})
        .filter(([, c]) => c.missed === best.missed && c.caught === best.caught).map(([id]) => id);
    return best;
}

/** Skills ticked on at least one item and never caught (caught 0, missed 1 or more). */
export function zeroSkills(perFactor) {
    return Object.entries(perFactor || {}).filter(([, c]) => c.caught === 0 && c.missed > 0).map(([id]) => id);
}

/**
 * Three or more tells missed in skills never caught keep the round out of the top band (P4-9:
 * "Sharp: you caught the phish and knew why" at 90% beside Pressure 0 of 1 and Secrecy 0 of 2).
 * The 05 worked example (two skills at 0 of 1, 86%) stays Sharp.
 */
export const ZERO_SKILL_MISSES_CAP = 3;

/**
 * Awareness profile only (P7-2, 2026-10-27): two or more skills never caught keep the round out
 * of the top band, however few tells that was. Two playtests in a row read "Sharp" at 92% with two
 * skills on zero. The analyst profile (the lab) keeps ZERO_SKILL_MISSES_CAP alone.
 */
export const AWARENESS_ZERO_SKILLS_CAP = 2;

/**
 * Group a message's authored flags into scoring units, honouring `truth.flagAlternatives`
 * (05 "Either tick counts"). Some messages carry one tell that two flags can name — a look-alike
 * link is `lookalike_domain` or `linkCredible`; a look-alike From address is `lookalike_domain`
 * or `senderTrust`. An alternatives group names those flags so the pair is scored as one unit:
 * credited when any member is ticked, reported missed once under its first member's note.
 *
 * Each returned unit is { members: [authored flag ids, in group order], note: members[0] }. A flag
 * in no group is its own singleton unit, so a message without the field groups one flag per unit
 * and scores exactly as before. Units come out in the order the first member appears in
 * `authoredFlags`, so an unchanged message keeps its original flag order.
 *
 * A group may also name flags that are not in `truth.flags` (P3 N-3: the sender's address on a
 * look-alike From line is senderTrust as much as lookalike_domain). Such a member is another name
 * for the same tell: ticking it credits the unit and is never a false claim, but it is never
 * reported missed on its own. The unit then carries `alternates: [those ids]` (the key is left out
 * when there are none). A group with no authored member produces no unit.
 */
export function flagUnits(authoredFlags, flagAlternatives) {
    const authored = [...new Set(authoredFlags || [])];
    const groups = (Array.isArray(flagAlternatives) ? flagAlternatives : []).filter(Array.isArray);
    const groupOf = new Map();
    for (const g of groups) {
        const members = g.filter((id) => authored.includes(id));
        if (!members.length) continue;
        const alternates = [...new Set(g.filter((id) => typeof id === 'string' && !authored.includes(id)))];
        const unit = alternates.length ? { members, alternates } : { members };
        for (const id of members) if (!groupOf.has(id)) groupOf.set(id, unit);
    }
    const seen = new Set();
    const units = [];
    for (const id of authored) {
        if (seen.has(id)) continue;
        const g = groupOf.get(id) || { members: [id] };
        for (const m of g.members) seen.add(m);
        const unit = { members: g.members, note: g.members[0] };
        if (g.alternates) unit.alternates = g.alternates;
        units.push(unit);
    }
    return units;
}

/** Every flag id that credits a unit: its authored members and any alternates. */
export function unitAccepts(unit) {
    return [...unit.members, ...(unit.alternates || [])];
}

/**
 * The other signs of an either-tick group that the learner did not tick, for a message whose group
 * holds different signs (truth.alternativesAreSeparateSigns): either one earns the mark, but each
 * has its own lesson, so the feedback gives both. Only signs with a note of their own; empty for an
 * ordinary group, which is one sign under two names. `noteId` is the unit's main sign and `shownId`
 * the one already on the card. truth.alsoNotice names single signs instead, for a message where only
 * some of the group say something the shown note does not. Display only.
 */
export function untickedSeparateSigns(truth, noteId, shownId, ticked) {
    const all = truth?.alternativesAreSeparateSigns === true;
    const named = Array.isArray(truth?.alsoNotice) ? truth.alsoNotice : [];
    if (!all && !named.length) return [];
    const unit = flagUnits(truth.flags, truth.flagAlternatives).find((u) => u.note === noteId);
    const picked = new Set(Array.isArray(ticked) ? ticked : []);
    return unit ? unitAccepts(unit).filter((id) => (all || named.includes(id)) && id !== shownId && !picked.has(id)
        && typeof truth.perFlagNote?.[id] === 'string' && truth.perFlagNote[id].trim()) : [];
}

export function scoreTriage({ messages, answers, profile = 'awareness', bands, passPercent, scoring = null, caughtVerdicts = null } = {}) {
    if (!PROFILES.includes(profile)) throw new RangeError(`triage-scoring: unknown scoringProfile "${profile}"`);
    if (!Array.isArray(messages)) throw new TypeError('triage-scoring: messages must be an array');
    const byId = new Map();
    for (const a of answers || []) byId.set(a.id ?? a.messageId, a);

    const choiceIds = new Set(messages.filter((m) => m && m.kind === 'choice').map((m) => m.id));
    const perMessage = [];
    // Two tallies per sign. `perFactor` (returned) is what the learner reads: a caught group counts
    // under the sign or signs they ticked. `byMainSign` counts every group under its first member and
    // only feeds the headline cap below, so the band never depends on which accepted sign was ticked.
    const perFactor = {};
    const byMainSign = {};
    const count = (tally, id, key) => { (tally[id] = tally[id] || { caught: 0, missed: 0 })[key] += 1; };
    const falseByFactor = {};
    const unanswered = [];
    const deleteNotCaught = isObj(scoring) && scoring.deleteCountsAsCaught === false;
    // CA0 R2 09-1 (opt-in): kinds whose tells are credited by the verdict itself. A phish of such a
    // kind handled with full verdict marks counts every authored tell as caught, ticked or not, so
    // the right call (Deny and report) cannot score 60 or read "caught 0 of 1" for an unticked box.
    const creditKinds = isObj(scoring) && Array.isArray(scoring.tellsCreditedByVerdict) ? scoring.tellsCreditedByVerdict : [];
    // CA R1205 (ca16): opt-in so a wrong flag tick costs points (see flagPoints). Off everywhere else.
    const falseClaimsCost = isObj(scoring) && scoring.falseClaimsCost === true;
    // Opt-in per set (scoring.headlineUsesCaughtVerdicts: true): the headline count honours the
    // set's outcome.messageCaughtVerdicts. Without the flag the map is ignored, as before.
    const caughtMap = isObj(scoring) && scoring.headlineUsesCaughtVerdicts === true ? caughtVerdicts : null;
    let phishTotal = 0, phishCaught = 0, reportCount = 0, verifyCount = 0, falseAlarms = 0;
    let flagsCaught = 0, flagsAuthored = 0;
    const criticalMisses = [];
    const criticalKinds = [];
    const criticalLabels = []; // truth.missLabel per critical miss, or null
    let phishVerified = 0;

    for (const msg of messages) {
        const truth = msg.truth || {};
        const isPhish = !!truth.isPhish;
        const authoredFlags = [...new Set(truth.flags || [])];
        const a = byId.get(msg.id);
        if (!a) {
            unanswered.push(msg.id);
            perMessage.push({
                id: msg.id, isPhish, verdict: null, verdictPoints: 0, flagPoints: 0, score: 0,
                caught: [], missed: authoredFlags, falseClaims: [], answered: false,
            });
            continue;
        }
        const verdict = a.verdict;
        const kind = typeof msg.kind === 'string' && msg.kind ? msg.kind : 'email';
        const override = verdictPointsOverride(truth, kind, scoring, isPhish);
        // THE SWITCH (scoring.choiceBands): the choice is banded and the signs are scaled by the band.
        const bandsOn = profile === 'awareness' && choiceBandsOn(scoring);
        let vPts = verdictPoints(profile, isPhish, verdict, kind, override);
        if (bandsOn && rangCallersOwnFirst(msg, a, scoring)) vPts = Math.min(vPts, SAFE_VERDICT_POINTS);
        const band = bandsOn ? choiceBand(vPts) : null;
        // Q3 (under the switch): a tick on a truth.fairToNotice reason is neither a right tick nor a
        // wrong one, so it is left out before anything is counted (marks and every count shown).
        const fair = bandsOn && isObj(truth.fairToNotice) ? truth.fairToNotice : null;
        const ticked = [...new Set(a.flags || [])].filter((f) => f !== NONE_CHIP)
            .filter((f) => !fair || !Object.prototype.hasOwnProperty.call(fair, f) || authoredFlags.includes(f));
        const tickedSet = new Set(ticked);
        // Score by units, not raw flags: an alternatives group counts once (05 "Either tick
        // counts"). Without truth.flagAlternatives every flag is its own unit and this is
        // identical to one-flag-one-unit scoring.
        const units = flagUnits(authoredFlags, truth.flagAlternatives);
        const accepted = new Set(units.flatMap(unitAccepts));
        // Under the switch the verdict credits the tells on any non-Wrong choice, at the band's rate
        // (plain Deny on an attacker's prompt: 40 + 40 x 0.5 = 60).
        const tellsCredited = isPhish && creditKinds.includes(kind) && (bandsOn ? vPts > 0 : vPts >= FULL_VERDICT_POINTS);
        const unitCaught = (u) => tellsCredited || unitAccepts(u).some((m) => tickedSet.has(m));
        const caught = ticked.filter((f) => accepted.has(f));
        const missed = units.filter((u) => !unitCaught(u)).map((u) => u.note);
        const falseClaims = ticked.filter((f) => !accepted.has(f));
        const caughtUnits = units.filter(unitCaught).length;
        // An authored-choice card (ENG-09a) is one decision with no flags to tick, so its score is
        // the verdict row on the usual 100-point scale (the full-marks option earns 100, as a fully
        // caught phish does); with the 40 flag points missing it would cap a mixed round at 60.
        const isChoice = kind === 'choice';
        const rawF = isChoice ? 0 : flagPoints(profile, isPhish, { caught: caughtUnits, falseClaims: falseClaims.length, authored: units.length }, { falseClaimsCost });
        const fPts = bandsOn ? rawF * bandSignRate(band, isPhish) : rawF;
        const score = isChoice ? roundHalfUp(vPts * 100 / FULL_VERDICT_POINTS) : roundHalfUp(vPts + fPts);
        const critical = isCriticalMiss(profile, isPhish, verdict, kind, truth.critical);
        if (critical) {
            criticalMisses.push(msg.id);
            criticalKinds.push(kind);
            criticalLabels.push(typeof truth.missLabel === 'string' && truth.missLabel ? truth.missLabel : null);
        }
        perMessage.push({
            id: msg.id, isPhish, verdict, verdictPoints: vPts, flagPoints: roundHalfUp(fPts), score,
            caught, missed, falseClaims, answered: true,
            // Only present when the scoring option is set, so older sets' results stay byte-identical.
            ...(creditKinds.length ? { tellsCredited } : {}),
            // Only under the switch: 'right' | 'safe' | 'wrong', the band the card is drawn in.
            ...(bandsOn ? { band } : {}),
            // One line per tell for the review card and the debrief: a group shows once, under
            // the first member the learner ticked (or its note when none was ticked).
            units: units.map((u) => {
                const hit = unitAccepts(u).find((m) => tickedSet.has(m));
                // `credited`: caught by the verdict (tellsCreditedByVerdict) with no tick of the player's
                // own. Display only, so the review card and debrief can read "Also worth noticing:"
                // rather than claim the player named a sign they never ticked (CA 6B #2).
                if (!hit && tellsCredited) return { note: u.note, caught: true, shown: u.note, credited: true };
                // Two different signs in one group: the one ticked is the one shown, not the main sign.
                const shown = hit && (u.members.includes(hit) || msg.truth?.alternativesAreSeparateSigns === true) ? hit : u.note;
                // A second tick from the same either-tick group is covered by the first, not scored
                // again; carried so the review can acknowledge it ("also ticked").
                const also = hit ? unitAccepts(u).filter((m) => m !== hit && tickedSet.has(m)) : [];
                return also.length ? { note: u.note, caught: !!hit, shown, also } : { note: u.note, caught: !!hit, shown };
            }),
            handledRight: vPts >= FULL_VERDICT_POINTS,
            critical,
        });

        const credited = new Set(); // one tick that answers two clues on a message counts once
        for (const u of units) {
            const key = unitCaught(u) ? 'caught' : 'missed';
            count(byMainSign, u.note, key);
            // Missed, or caught by the verdict with nothing ticked: the main sign.
            const named = unitAccepts(u).filter((m) => tickedSet.has(m));
            for (const id of named.length ? named : [u.note]) {
                if (credited.has(id)) continue;
                if (key === 'caught') credited.add(id);
                count(perFactor, id, key);
            }
        }
        for (const f of falseClaims) falseByFactor[f] = (falseByFactor[f] || 0) + 1;

        // A choice card is a decision, not a message to catch or report: it counts toward the score
        // and the band, but not toward the phish, report, verify or false-alarm tallies (those feed
        // reportRate and the team-protected line, which would then count password picks).
        if (isChoice) continue;
        if (verdict === 'verify') verifyCount += 1;
        if (isPhish) {
            phishTotal += 1;
            // Verify (or a verify-style action, such as Ring back) catches the phish: it scores
            // like Report and the card calls it sound. It is not a report, so reportCount stays
            // Report only (05 "Extensions for the awareness episodes").
            // CA0 B2: scoring.deleteCountsAsCaught === false (opt-in) leaves Delete out of the caught tally.
            // outcome.messageCaughtVerdicts narrows what counts as caught for one message (a ransom
            // heads-up is caught by Report, not by Delete); `notCaught` marks such an answer so the
            // headline split names it and the per-item card and headline agree.
            const only = caughtVerdictsFor(caughtMap, msg.id);
            const caught = isCaughtVerdict(verdict, only) && !(deleteNotCaught && verdict === 'delete');
            if (caught) phishCaught += 1;
            else if (only && isCaughtVerdict(verdict)) perMessage[perMessage.length - 1].notCaught = true;
            if (verdict === 'report') reportCount += 1;
            // A Verify the set does not count as a catch stays out of the "checked" tally too, so the
            // headline split adds up; notCaughtText names it ("checked but not reported").
            if (verdict === 'verify' && (caught || !only)) phishVerified += 1;
            flagsCaught += caughtUnits;
            flagsAuthored += units.length;
        } else if (verdict === 'report' || verdict === 'delete') {
            falseAlarms += 1;
        }
    }

    const mean = perMessage.length
        ? roundHalfUp(perMessage.reduce((s, m) => s + m.score, 0) / perMessage.length)
        : 0;
    // P4-batch10 (E8/E15/E16): the points off the round mean per critical miss, and an optional
    // total cap, are authorable per set so a rushed learner who got the genuine items right need
    // not land on 0%. Defaults are unchanged: CRITICAL_PENALTY (15) per miss and no cap.
    const criticalPenaltyPer = (isObj(scoring) && Number.isFinite(scoring.criticalPenalty) && scoring.criticalPenalty >= 0)
        ? scoring.criticalPenalty : CRITICAL_PENALTY;
    const criticalPenaltyCap = (isObj(scoring) && Number.isFinite(scoring.criticalPenaltyCap) && scoring.criticalPenaltyCap >= 0)
        ? scoring.criticalPenaltyCap : null;
    let criticalPenalty = criticalPenaltyPer * criticalMisses.length;
    if (criticalPenaltyCap !== null) criticalPenalty = Math.min(criticalPenalty, criticalPenaltyCap);
    const percent = Math.max(0, mean - criticalPenalty);
    const useBands = bandsFor(bands, profile);
    let band = bandFor(percent, useBands);
    let bandKey = null;
    const zeros = zeroSkills(byMainSign);
    const zeroMisses = zeros.reduce((n, id) => n + byMainSign[id].missed, 0);
    // P5-3 (E5-E7): a phish trusted of a kind that is not critical (a look-alike page, a
    // voicemail) still means a phish was not caught, so the top band ("you caught the phish")
    // is out of reach too.
    const phishTrusted = perMessage.filter((m) => m.answered && m.isPhish && m.verdict === 'trust' && !choiceIds.has(m.id)).length;
    // Every phish answered and caught (by the same test as phishCaught): none unanswered, none trusted,
    // none deleted or verified in a way the set does not count as a catch.
    const allPhishCaught = phishTotal > 0 && phishCaught === phishTotal
        && !perMessage.some((m) => !m.answered && m.isPhish && !choiceIds.has(m.id));
    const zeroCap = zeroMisses >= ZERO_SKILL_MISSES_CAP
        || (profile === 'awareness' && zeros.length >= AWARENESS_ZERO_SKILLS_CAP);
    if (criticalMisses.length || phishTrusted || zeroCap) {
        // A critical miss, a trusted phish, or three or more tells missed in skills never caught,
        // caps the round below the top band, whatever the percent: the top band says "you caught
        // the phish and knew why".
        const sorted = [...useBands].sort((x, y) => y.min - x.min);
        if (sorted.length > 1 && band === sorted[0]) {
            const top = band;
            band = sorted[1];
            // Capped only by skills never named (every phish caught): "a few slipped past" would be
            // untrue (CA R1209, ca20: 96% with 3 of 3 caught). A top band may carry zeroCapHeadline
            // for that case; without one the lower band's headline stands, as before. The capped band
            // reaches the end card and the reopened result through bandKey (storedHeadline).
            // The default awareness bands have a line of their own for a stricter case: every item,
            // genuine ones and choice cards included, given the best answer.
            const everyCallRight = perMessage.every((m) => m.answered && m.handledRight);
            const line = top.zeroCapHeadline || (everyCallRight ? top.everyCallRightHeadline : null);
            if (allPhishCaught && !criticalMisses.length && !phishTrusted && typeof line === 'string' && line) {
                band = { ...band, headline: line };
                bandKey = `${top.min}${ZERO_CAP_KEY_SUFFIX}`;
            }
        }
    }
    if (bandKey === null) bandKey = String(band.min);
    return {
        profile,
        percent,
        headline: band.headline,
        // The headline's band as a short key (bandKeyHeadline reads it back): the starter saves it
        // once beside <prefix>percent, so the end card and a reopen show the capped headline too.
        bandKey,
        pass: typeof passPercent === 'number' ? percent >= passPercent : null,
        perMessage,
        unanswered,
        phishCaught,
        phishTotal,
        reportCount,
        reportRate: phishTotal ? reportCount / phishTotal : 0,
        verifyCount,
        falseAlarms,
        showFalseAlarms: profile === 'analyst', // awareness records it but never shows it
        flagRecall: { caught: flagsCaught, total: flagsAuthored },
        perFactor,
        falseByFactor,
        // Real items given full verdict marks (Trust, Verify, or Report under awareness), so the
        // result grid counts exactly what the review cards call right (P3 N-2).
        realHandledRight: perMessage.filter((m) => m.answered && !m.isPhish && m.handledRight && !choiceIds.has(m.id)).length,
        realTotal: perMessage.filter((m) => !m.isPhish && !choiceIds.has(m.id)).length,
        criticalMisses,
        criticalKinds,
        criticalLabels,
        // The points actually taken off this round (capped), and the per-miss rate, so the result
        // screen's line can name the real total (e.g. "took 30 points off") when a cap or a
        // custom penalty applies. With defaults these are CRITICAL_PENALTY * misses and 15.
        criticalPenalty,
        criticalPenaltyPer,
        criticalPenaltyCapped: criticalPenaltyCap !== null && criticalPenaltyPer * criticalMisses.length > criticalPenalty,
        // E11 B2 finding 8 (nit): the penalties floored the round at 0 (the earned mean was below
        // the points taken off), so the result screen can say the score stops at 0 rather than
        // leaving "0%" beside a right answer reading as unexplained.
        clamped: criticalPenalty > 0 && (mean - criticalPenalty) < 0,
        // Phish answered Verify / Ring back: caught, but not reported (N7: the report line
        // read like a miss beside a near-perfect round).
        phishVerified,
        zeroSkills: zeros,
    };
}

// ── Feedback on the genuine items (FUN_DECISIONS disc_visible) ───────────────────────────
// The discrimination figure (aw3) stays organiser-only. The learner gets the detail instead:
// which real items they trusted, which they flagged and what made each one safe, and why both
// halves (catching phish, leaving real mail alone) matter. No index, no rates, no blame.

const TRUST_VERDICTS = ['trust', 'verify'];
const FLAG_VERDICTS = ['report', 'delete'];

/** "A", "A and B", "A, B and C". */
export function listJoin(items) {
    const xs = (items || []).filter((x) => typeof x === 'string' && x);
    if (xs.length <= 1) return xs.join('');
    return `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;
}

const quoted = (t) => `‘${t}’`;

/**
 * A quoted title list capped at `max` names: "‘A’, ‘B’, ‘C’ and 3 more" (P5-2: six long
 * titles in one sentence read as a wall).
 */
export function listCap(titles, max = 3) {
    const xs = (titles || []).filter((x) => typeof x === 'string' && x).map(quoted);
    if (xs.length <= max) return listJoin(xs);
    return `${xs.slice(0, max).join(', ')} and ${xs.length - max} more`;
}

/**
 * The genuine items of a round, sorted by what the learner did. Pure.
 *
 *   genuineFeedback({ messages, answers, profile, titleOf?, actionLabel? }) -> null | {
 *     realTotal, trusted: [{ id, title }], checked: [{ id, title }],
 *     flagged: [{ id, title, verdict, action, why, cost }],
 *     safer?: [{ id, title, action, line, trustedWay? }]
 *   }
 *
 * safer    only under scoring.choiceBands: a Safe Delete or Verify on a real item, kept out of
 *          `flagged`. `line` is safeLine(m, a), the item's own card line (a Verify: its verifyLine); `trustedWay` marks a Delete the set
 *          names as going the trusted way.
 * trusted  real items answered Trust for full verdict marks. `letInChecked` marks an id listed in
 *          `checkedLetIns` (a Trust whose own wording included the check). Comply on an unchecked genuine
 *          caller is not listed: the result grid does not count it as right.
 * checked  real items answered Verify (Ring back): full marks too, but the learner did not
 *          trust them, so they are named apart (P5-2: "You trusted" listed rung-back calls).
 * flagged  real items answered Report or Delete (Escalate, Refuse, Deny, Deny and report).
 *          `why` is the item's truth.whyFine.default (else its first whyFine line), `cost` its
 *          optional truth.falseAlarmCost. Report is full marks under awareness ("never wrong"),
 *          so the wording built from this never calls it a mistake.
 * Trusted, checked and reported items are exactly what the result grid counts as handled right.
 * Returns null when the round has no answered real item, or the set opts out
 * (set.genuineFeedback === false, read by the callers).
 */
export function genuineFeedback({ messages, answers, profile = 'awareness', titleOf, actionLabel, actionPast, scoring = null, checkedLetIns = null, safeLine = null } = {}) {
    if (!Array.isArray(messages)) return null;
    const withCheck = new Set(checkedLetIns || []);
    const byId = new Map();
    for (const a of answers || []) if (a && typeof a === 'object') byId.set(a.id ?? a.messageId, a);
    const title = (m) => (typeof titleOf === 'function' ? titleOf(m) : null) || m.subject || m.id;
    const label = (m, a) => (typeof actionLabel === 'function' ? actionLabel(m, a) : null) || a.verdict;
    // The past-tense verb for the "You trusted/approved this real one" line (E9 F-E9-8): a push
    // prompt was approved, a call complied with, not "trusted". Falls back to "trusted" when the
    // caller gives no actionPast, so an email-only set reads exactly as before.
    const pastVerb = (m, a) => { const v = (typeof actionPast === 'function' ? actionPast(m, a) : null); return isStr(v) ? v.toLowerCase() : 'trusted'; };
    const trusted = [];
    const checked = [];
    const flagged = [];
    // THE SWITCH: Safe answers that are not a report (`safer`): [{ id, title, action, line, trustedWay? }].
    const safer = [];
    const bands = profile === 'awareness' && choiceBandsOn(scoring);
    let realTotal = 0, answered = 0;
    for (const m of messages) {
        if (!m || typeof m !== 'object') continue;
        const truth = m.truth && typeof m.truth === 'object' ? m.truth : {};
        // A playerSent entry is replayed as a phish (triage-messages.js); an answer that says
        // isPhish (the debrief's stored answers) wins over a set entry that lacks truth.
        if (truth.isPhish || m.kind === 'playerSent' || m.playerSent === true || m.kind === 'choice') continue;
        const a = byId.get(m.id);
        if (a && a.isPhish === true) continue;
        realTotal += 1;
        if (!a || typeof a.verdict !== 'string') continue;
        answered += 1;
        const kind = typeof m.kind === 'string' && m.kind ? m.kind : 'email';
        let pts = 0;
        try { pts = verdictPoints(profile, false, a.verdict, kind, verdictPointsOverride(truth, kind, scoring, false)); } catch (e) { continue; }
        if (bands && rangCallersOwnFirst(m, a, scoring) && pts > 0) {
            // Rung on the caller's own number first: Safe, so listed with the card's ring-back line, not as checked.
            const line = typeof safeLine === 'function' ? safeLine(m, a) : null;
            safer.push({ id: m.id, title: title(m), action: label(m, a), line: isStr(line) ? line : '' });
        } else if (TRUST_VERDICTS.includes(a.verdict) && pts >= FULL_VERDICT_POINTS) {
            if (a.verdict === 'verify') checked.push({ id: m.id, title: title(m), ...(rangGivenCount([a], [m]) ? { rungGiven: true } : {}) });
            else trusted.push({ id: m.id, title: title(m), verb: pastVerb(m, a), ...(withCheck.has(m.id) ? { letInChecked: true } : {}) });
        } else if (bands && a.verdict === 'report' && choiceBand(pts) === 'right') {
            // A genuine item the set scores Right on a report is praised, not counted as reported just in case.
            const past = typeof actionPast === 'function' ? actionPast(m, a) : null;
            trusted.push({ id: m.id, title: title(m), verb: isStr(past) ? past.toLowerCase() : 'reported', reportedRight: true });
        } else if (bands && a.verdict === 'verify' && choiceBand(pts) === 'safe') {
            // A check that is Safe only (e8's colleague slip): listed with the item's own verifyLine.
            const line = isStr(truth.verifyLine) ? truth.verifyLine : (typeof safeLine === 'function' ? safeLine(m, a) : null);
            // With no line of its own, it joins the one checked-first sentence (genuineFeedbackText).
            safer.push({ id: m.id, title: title(m), action: label(m, a), line: isStr(line) ? line : '',
                ...(!isStr(truth.verifyLine) && genuineCheckSafe(m, a, scoring) ? { checkedSafe: true } : {}) });
        } else if (bands && a.verdict === 'delete' && choiceBand(pts) === 'safe') {
            // Going the trusted way (ca10's renamed Delete), or denying one's own prompt: not treated as a fake.
            const action = label(m, a);
            const trustedWay = /\btrusted way\b/i.test(action);
            const line = !trustedWay && typeof safeLine === 'function' ? safeLine(m, a) : null;
            safer.push({ id: m.id, title: title(m), action, line: isStr(line) ? line : '', ...(trustedWay ? { trustedWay: true } : {}) });
        } else if (FLAG_VERDICTS.includes(a.verdict)) {
            const wf = truth.whyFine && typeof truth.whyFine === 'object' ? truth.whyFine : {};
            const why = (typeof wf.default === 'string' && wf.default.trim())
                || Object.values(wf).find((v) => typeof v === 'string' && v.trim()) || '';
            const cost = typeof truth.falseAlarmCost === 'string' ? truth.falseAlarmCost.trim() : '';
            flagged.push({ id: m.id, title: title(m), verdict: a.verdict, action: label(m, a), why: String(why).trim(), cost, fullMarks: pts >= FULL_VERDICT_POINTS, ...(kind === 'page' ? { noun: m.page?.state === 'wifiList' ? 'network' : 'page' } : bands ? { noun: BAND_NOUNS[kind] || 'message' } : {}),
                ...(bands ? { mixedNoun: 'item' } : {}),
                // Under the switch a denied prompt of one's own costs only a fresh sign-in (rule 6), not a missed payment.
                ...(choiceBandsOn(scoring) && kind === 'push' && a.verdict === 'delete' ? { ownPrompt: true } : {}) });
        }
    }
    if (!answered) return null;
    return { realTotal, trusted, checked, flagged, ...(safer.length ? { safer } : {}) };
}

/**
 * Wrong ticks, kept out of the per-skill rows (which count only messages that carry the skill).
 * One entry per message that had a tick it does not carry: { id, genuine, flags }, in message order.
 * `genuine` is true on a real item (the tick was a false alarm), false on a phish (a tick that is
 * not one of its tells). Unanswered items and items with no wrong tick are left out.
 */
export function wrongTickEntries(perMessage) {
    return (Array.isArray(perMessage) ? perMessage : [])
        .filter((m) => m && m.answered !== false && Array.isArray(m.falseClaims) && m.falseClaims.length)
        .map((m) => ({ id: m.id, genuine: !m.isPhish, flags: [...m.falseClaims] }));
}

/**
 * The phish the learner trusted, for the result line a set opts into with `missedPhishLine`
 * (lab R20 F20-1). `perMessage` is scoreTriage()'s list or the result's `answers`; `titleOf` names a message. Pure.
 *   missedPhishText(perMessage, messages, titleOf) -> '' | "You trusted these phish: 'A' and 'B'."
 * Reported, deleted and verified phish are caught, so they are not listed.
 */
export function missedPhishText(perMessage, messages, titleOf, profile = 'awareness') {
    const byId = new Map((messages || []).map((m) => [m.id, m]));
    const titles = (perMessage || []).filter((m) => m && m.answered !== false && m.isPhish === true && m.verdict === 'trust'
        && byId.get(m.id)?.kind !== 'choice')
        .map((m) => {
            const rec = byId.get(m.id);
            return (rec && typeof titleOf === 'function' ? titleOf(rec) : null) || m.id;
        });
    if (!titles.length) return '';
    const q = titles.map((t) => `\u2018${t}\u2019`);
    const list = q.length === 1 ? q[0] : `${q.slice(0, -1).join(', ')} and ${q[q.length - 1]}`;
    return `You trusted ${titles.length === 1 ? 'this phish' : 'these phish'}: ${list}. The review cards showed the ${profile === 'analyst' ? 'tells' : 'warning signs'} you missed.`;
}

/** Under the switch, what a genuine page reached the trusted way gets in the round summary. */
export const TRUSTED_WAY_LINE = 'Going the trusted way on a genuine page is safe, only slower.';

/** Why both halves matter, in one sentence (no numbers). */
export const GENUINE_WHY_LINE = 'Both halves matter: catching a phish stops the attack, and trusting the real ones '
    + 'keeps work moving and leaves your security team time for the reports that count.';

/**
 * The plain-text lines for genuineFeedback()'s result. Pure.
 *
 *   genuineFeedbackText(fb, { detail }) -> null | {
 *     trusted: string, flaggedLead: string, items: [{ id, text }], cost: string, why: string
 *   }
 *
 * `trusted` says which real ones were trusted and which were checked first ("by another route
 * first" unless opts.checkedFirst, see checkedFirstWordingOf) (both right). `flaggedLead` keeps a report on a real one apart from a delete (P5-3): a report
 * counts as handled right on the result grid, so it is "reported just in case, which is fine
 * when unsure", never "treated as a phish"; a delete or refusal is "treated as a phish".
 * detail false (immediate feedback: each card already said what made the item safe) names the
 * flagged items in `flaggedLead` and leaves `items` empty. detail true (end-of-round feedback,
 * the debrief) gives one line per flagged item with what made it safe. Title lists past three
 * end "and N more". Empty strings are left out by the callers.
 * strings.trustedCheckedLead and strings.trustedUncheckedLead (both, or neither is used): trusted
 * entries with letInChecked get the first, the rest the second, in place of trustedLead, with the
 * unchecked sentences last.
 * strings.reportCostOnlyWhenMarkedDown === true: a report whose flagged entry has fullMarks does not
 * count towards the report half of the cost line (an empty `cost` when nothing counts).
 */
export function genuineFeedbackText(fb, { detail = false, strings = null, checkedFirst = false } = {}) {
    if (!fb || typeof fb !== 'object') return null;
    // batch-6 (C1): the phish-worded lines are overridable per set (set.genuineCopy), so a
    // non-phishing episode (acceptable use) reads without "phish". Defaults are unchanged.
    const S = isObj(strings) ? strings : {};
    const pick = (key, def) => (isStr(S[key]) ? S[key] : def);
    const trusted = Array.isArray(fb.trusted) ? fb.trusted : [];
    // A ring-back to the caller's own number is counted, but not called a check.
    const checked = (Array.isArray(fb.checked) ? fb.checked : []).filter((c) => c?.rungGiven !== true);
    const flagged = Array.isArray(fb.flagged) ? fb.flagged : [];
    const realTotal = fb.realTotal || 0;
    const out = { trusted: '', flaggedLead: '', items: [], cost: '', why: '' };
    const names = (xs) => listCap(xs.map((t) => t.title));
    const these = (n, all) => (all ? 'the real ones' : n === 1 ? 'this real one' : 'these real ones');
    const sentences = [];
    // The trusted sentences for one set of entries, led by `lead`.
    const trustedPart = (entries, lead) => {
        // Group by the verb each item was handled with (E9 F-E9-8): "You approved this real one"
        // for a sign-in prompt, "You trusted this real one" for an email. One verb → one sentence,
        // unchanged for an email-only round (every verb is "trusted").
        const groups = new Map();
        for (const t of entries) { const v = isStr(t.verb) ? t.verb : 'trusted'; (groups.get(v) || groups.set(v, []).get(v)).push(t); }
        // F-E13-5: a trusted real item earned full marks, so the line is led by praise — it used to
        // read like the caught items below it ("You trusted these real ones: ..." under a "tells
        // slipped past" headline). The checked sentence already carries its own praise.
        const trustedSentences = [];
        for (const [verb, items] of groups) {
            const all = groups.size === 1 && items.length === realTotal && items.length > 1;
            // CA 6B #6: a call's Comply reads "You complied with this real one", not "complied this".
            trustedSentences.push(`You ${verb === 'complied' ? 'complied with' : verb} ${these(items.length, all)}: ${names(items)}.`);
        }
        return `${lead} ${trustedSentences.join(' ')}`;
    };
    const split = isStr(S.trustedCheckedLead) && isStr(S.trustedUncheckedLead);
    // A Right report was not a let-in, so under a split it takes neither let-in lead.
    const unchecked = split ? trusted.filter((t) => t.letInChecked !== true && t.reportedRight !== true) : [];
    const praised = split ? trusted.filter((t) => t.letInChecked === true) : trusted;
    const reportedRight = split ? trusted.filter((t) => t.reportedRight === true) : [];
    if (reportedRight.length) sentences.push(trustedPart(reportedRight, pick('trustedLead', 'Right call.')));
    if (praised.length) sentences.push(trustedPart(praised, split ? S.trustedCheckedLead : pick('trustedLead', 'Right call.')));
    if (checked.length) {
        const all = checked.length === realTotal && checked.length > 1;
        // checkedFirst (social.awareness.checkedFirstWording): "You checked X first", plain words that
        // match the Verify / Ring back / Check first buttons. Off keeps "by another route first".
        sentences.push(checkedFirst === true
            ? `You checked ${these(checked.length, all)} first, which is also a right answer: ${names(checked)}.`
            : `You checked ${these(checked.length, all)} by another route first, which is just as right: ${names(checked)}.`);
    }
    // Last, so the ring-back sentence's praise never follows an unchecked let-in.
    if (unchecked.length) sentences.push(trustedPart(unchecked, S.trustedUncheckedLead));
    out.trusted = sentences.join(' ');
    const safer = Array.isArray(fb.safer) ? fb.safer : [];
    if (safer.length) {
        // The trusted-way line once, however many pages; the safe checks in one sentence; every other
        // one with its own line.
        const safeChecks = safer.filter((f) => f.checkedSafe === true);
        const one = safeChecks.length === 1;
        out.safer = [
            ...(safeChecks.length ? [{ ids: safeChecks.map((f) => f.id), text: `You checked ${these(safeChecks.length, false)} first: ${names(safeChecks)}. That's always safe. ${one ? 'It scores' : 'They score'} a little less because checking takes time and you could have trusted ${one ? 'it' : 'them'} straight away.` }] : []),
            ...(safer.some((f) => f.trustedWay === true) ? [{ text: TRUSTED_WAY_LINE }] : []),
            ...safer.filter((f) => f.trustedWay !== true && f.checkedSafe !== true && f.line)
                .map((f) => ({ id: f.id, text: `${quoted(f.title)} (${f.action}): ${f.line}` }))
        ];
    }
    if (flagged.length) {
        const reported = flagged.filter((f) => f.verdict === 'report');
        const binned = flagged.filter((f) => f.verdict !== 'report');
        const countOf = (n) => (n === 1 ? 'one real one' : `${n} real ones`);
        const repLead = `You reported ${countOf(reported.length)} just in case, which is fine when unsure`;
        const binLead = binned.length === 1
            ? pick('binnedLeadOne', 'One real one was treated as a phish')
            : pick('binnedLeadMany', `${binned.length} real ones were treated as phish`).replace(/\{n\}/g, String(binned.length));
        if (detail) {
            out.flaggedLead = !binned.length ? `${repLead}:`
                : !reported.length ? `${binLead}:`
                    : `${flagged.length} real ones were reported, deleted or refused (a report is fine when unsure):`;
            out.items = flagged.map((f) => ({
                id: f.id,
                text: `${quoted(f.title)} (you chose ${f.action}). ${f.why ? `What made it safe: ${f.why}` : 'It was real.'}`
                    + (f.cost ? ` ${f.cost}` : '')
            }));
        } else {
            const parts = [];
            if (reported.length) parts.push(`${repLead}: ${namedList(reported)}.`);
            if (binned.length) parts.push(`${binLead}: ${namedList(binned)}.`);
            out.flaggedLead = `${parts.join(' ')} ${flagged.length === 1 ? 'Its card' : 'Each card'} showed what made it safe.`;
        }
        // Opt-in (genuineCopy.reportCostOnlyWhenMarkedDown): a report that scored full marks costs
        // nothing, so it does not pick the cost line; with nothing counted the line is empty.
        const costedReports = S.reportCostOnlyWhenMarkedDown === true ? reported.filter((f) => f.fullMarks !== true) : reported;
        const anyReport = costedReports.length > 0;
        const anyBin = binned.length > 0;
        // "a real page" when every item the line is about is a page.
        const nouns = new Set([...costedReports, ...binned].map((f) => f.noun || 'message'));
        const noun = nouns.size === 1 ? [...nouns][0] : (costedReports[0] || binned[0])?.mixedNoun || 'message';
        out.cost = anyReport && anyBin
            ? pick('costBoth', `Reporting when you're unsure is never wrong, but treating a real ${noun} as a phish has a cost: a report takes a colleague's time to check, and a deleted or refused one can mean a missed payment or a colleague left waiting.`)
            : anyReport
                ? pick('costReport', `Reporting when you're unsure is never wrong, but a report on a real ${noun} has a cost: a colleague has to stop and check it, and the real request waits.`)
                : anyBin
                    ? (binned.every((f) => f.ownPrompt === true) && !isStr(S.costBin)
                        ? 'Denying a sign-in you started costs only signing in again.'
                        : pick('costBin', 'Deleting or refusing a real one has a cost: it can mean a missed payment, a missed shift change or a colleague left waiting.'))
                    : '';
    }
    out.why = pick('whyBothHalves', GENUINE_WHY_LINE);
    return out;
}

/** "‘A’ (Report), ‘B’ (Delete) and 2 more": quoted titles with the action, capped at three. */
function namedList(xs) {
    const items = xs.map((f) => `${quoted(f.title)} (${f.action})`);
    if (items.length <= 3) return listJoin(items);
    return `${items.slice(0, 3).join(', ')} and ${items.length - 3} more`;
}

/**
 * "Why this one was fine" lines with any sentence already said dropped (P5-9: the E6 canteen
 * card said "This one asks for no password and no card." and then "It asks for no password and
 * no card."). Sentences match after lower-casing, dropping punctuation and a leading "this one",
 * "this", "it" or "that". `seen` (optional) holds sentences already shown on the card. A line
 * left with no sentence is dropped. Pure.
 */
export function dedupeSentences(lines, seen = []) {
    const key = (t) => String(t).toLowerCase().replace(/[‘’'"“”.,;:!?()]/g, '').replace(/\s+/g, ' ').trim()
        .replace(/^(?:this one|this|it|that)\s+/, '');
    const keys = new Set();
    for (const l of seen || []) for (const sn of String(l).split(/(?<=[.!?])\s+/)) if (sn.trim()) keys.add(key(sn));
    const out = [];
    for (const line of lines || []) {
        if (typeof line !== 'string' || !line.trim()) continue;
        const kept = [];
        for (const sn of line.trim().split(/(?<=[.!?])\s+/)) {
            const k = key(sn);
            if (!k || keys.has(k)) continue;
            keys.add(k);
            kept.push(sn);
        }
        if (kept.length) out.push(kept.join(' '));
    }
    return out;
}

/**
 * How the caught phish were handled, as display fragments ("3 reported", "1 deleted", ...). The
 * debrief summary computes this inline; the result grid reuses it when a set opts in to a caught
 * breakdown (E11 B2 / E16 B1: a half-credit Delete reads as a bare "caught" without this split).
 * `kindOfId(id)` returns a caught phish's kind so a denied push or a refused call is not called
 * "deleted" (E8 F6 / E13 F-10). Returns [] when there is no phish to break down.
 *
 * batch-12 item 16 (E10 C3 D1): `verbOf(verdict, kind)` optionally relabels a fragment's verb for a
 * set that renames its verdict buttons (E10's Delete is "Go the trusted way", so the split reads
 * "2 went the trusted way"). It returns a past-tense phrase or a falsy value to keep the default
 * word; the caller builds it from the set's own labels. Default (no verbOf) is unchanged.
 * `rungGiven` (rangGivenCount, phish only): that many of the checks read "rung back" instead, because
 * the first number dialled was the caller's own. The total is the same.
 */
export function caughtHow(result, kindOfId, verbOf = null, checkedFirst = false, rungGiven = 0) {
    const total = Number(result?.phishTotal);
    if (!(Number.isFinite(total) && total > 0)) return [];
    const reported = Number.isFinite(result.reportCount) ? result.reportCount : Math.round((result.reportRate || 0) * total);
    const checked = Number.isFinite(result.phishVerified) ? result.phishVerified : 0;
    const residual = Math.max(0, (Number(result.phishCaught) || 0) - reported - checked);
    const answers = Array.isArray(result.answers) ? result.answers : [];
    let denied = 0, refused = 0, deleted = residual;
    const deleteCatches = answers.filter((a) => isObj(a) && a.isPhish === true && a.verdict === 'delete' && a.notCaught !== true);
    if (deleteCatches.length && typeof kindOfId === 'function') {
        denied = 0; refused = 0; deleted = 0;
        for (const a of deleteCatches) {
            const k = kindOfId(a.id);
            if (k === 'push') denied += 1;
            else if (k === 'call') refused += 1;
            else deleted += 1;
        }
    }
    // The bracket must add up to the headline's caught count: with deleteCountsAsCaught off a Delete
    // is not a catch, so the loop above must not re-count it (residual is then 0). With consistent data the
    // cap either zeroes all three or changes nothing; the order only matters for inconsistent stored results.
    let room = residual;
    refused = Math.min(refused, room); room -= refused;
    denied = Math.min(denied, room); room -= denied;
    deleted = Math.min(deleted, room);
    // The kind of the first caught phish handled with a verdict, so a relabel that varies by kind
    // (Report vs Escalate) is read against the right button. null when none / no kindOfId.
    const kindFor = (verdict) => {
        if (typeof kindOfId !== 'function') return null;
        const a = answers.find((x) => isObj(x) && x.isPhish === true && x.verdict === verdict);
        return a ? kindOfId(a.id) : null;
    };
    const verb = (verdict, kind, fallback) => {
        const over = typeof verbOf === 'function' ? verbOf(verdict, kind) : null;
        return (typeof over === 'string' && over.trim()) ? over : fallback;
    };
    const how = [];
    if (reported) how.push(`${reported} ${verb('report', kindFor('report'), 'reported')}`);
    const rung = Math.min(Math.max(0, Number(rungGiven) || 0), checked);
    const sound = checked - rung;
    if (sound) how.push(`${sound} ${verb('verify', kindFor('verify'), checkedFirst === true ? 'checked first' : 'checked by another route')}`);
    if (rung) how.push(`${rung} rung back`);
    if (refused) how.push(`${refused} ${verb('delete', 'call', 'turned away')}`);
    if (denied) how.push(`${denied} ${verb('delete', 'push', 'denied')}`);
    if (deleted) how.push(`${deleted} ${verb('delete', 'email', 'deleted')}`);
    return how;
}

/**
 * How many Ring back answers dialled a number that is not on file first (a call's `callback` block;
 * `rang` holds the ids dialled, in order). Any other verdict is left out: there the ring only shows
 * what the check would have found. `phishOnly` counts the calls that were a phish. Display only: the
 * marks count the choice to ring back, whichever number it was.
 */
export function rangGivenCount(answers, messages, phishOnly = false) {
    const list = Array.isArray(messages) ? messages : [];
    return (Array.isArray(answers) ? answers : []).filter((a) => {
        if (!isObj(a) || a.verdict !== 'verify' || !Array.isArray(a.rang) || !a.rang.length) return false;
        const msg = list.find((m) => isObj(m) && m.id === a.id);
        if (!msg || (phishOnly && msg.truth?.isPhish !== true)) return false;
        const options = msg.callback?.options;
        const first = Array.isArray(options) ? options.find((o) => isObj(o) && o.id === a.rang[0]) : null;
        return !!first && first.onFile !== true;
    }).length;
}

/**
 * Opt-in plain wording for the checks the learner made (Verify, Ring back, Check first): when
 * `social.awareness.checkedFirstWording` is true, "checked by another route" reads "checked first"
 * and the team line says what the player did and who it protected. Only the combined awareness
 * shells set it; every other shell keeps the old words. The host page's
 * `breakEscapeConfig.awareness.checkedFirstWording` wins when it is a boolean, as for the other
 * awareness keys. Pure.
 */
export function checkedFirstWordingOf(social, config = null) {
    const host = isObj(config?.awareness) ? config.awareness.checkedFirstWording : undefined;
    if (typeof host === 'boolean') return host;
    return isObj(social?.awareness) && social.awareness.checkedFirstWording === true;
}

/** checkedFirstWordingOf() for the live page: window.gameScenario.social and window.breakEscapeConfig. */
export function checkedFirstWordingNow() {
    if (typeof window === 'undefined') return false;
    return checkedFirstWordingOf(window.gameScenario?.social, window.breakEscapeConfig);
}

/**
 * Opt-in correction for the debrief team line and the in-play team badge only (CA report-wording fix):
 * when `social.awareness.plainTeamLine` is true, the team line says reporting warns IT and helps protect
 * the team (a report cannot recall a sent message), and the badge reads "Phish reported or checked" rather
 * than "stopped for the team". It governs only those two strings; `checkedFirstWording` still governs the
 * "checked first" words elsewhere. Every `_defend` twin and combined shell turns the correction on (the
 * twins through this flag, the combined shells through checkedFirstWording); the pinned pre/post/annual
 * shells leave both unset and keep the old wording byte-for-byte. The host page boolean wins. Pure.
 */
export function plainTeamLineOf(social, config = null) {
    const host = isObj(config?.awareness) ? config.awareness.plainTeamLine : undefined;
    if (typeof host === 'boolean') return host;
    return isObj(social?.awareness) && social.awareness.plainTeamLine === true;
}

/** plainTeamLineOf() for the live page: window.gameScenario.social and window.breakEscapeConfig. */
export function plainTeamLineNow() {
    if (typeof window === 'undefined') return false;
    return plainTeamLineOf(window.gameScenario?.social, window.breakEscapeConfig);
}

/**
 * social.awareness.insteadOfActingLine for the live page: the start, end and annual checks' debrief says
 * "You reported or checked N phish this round instead of acting on them." Off everywhere else.
 */
export function insteadOfActingLineNow() {
    return typeof window !== 'undefined' && window.gameScenario?.social?.awareness?.insteadOfActingLine === true;
}

/**
 * With `scoring.deleteCountsAsCaught: false` a deleted phish is not in the caught count, so it would
 * vanish from the summary. This names them in plain words ("2 deleted without reporting") so the
 * learner sees that deleting is not reporting. A set that opts in with
 * scoring.headlineUsesCaughtVerdicts also gets its excluded answers named: a Delete reads
 * "deleted" (a push "denied", a call "turned away", as caughtHow does,
 * via `kindOfId`) and an excluded Verify reads "checked but not reported". '' when nothing applies.
 */
export function notCaughtText(result, scoring, kindOfId = null) {
    const all = isObj(scoring) && scoring.deleteCountsAsCaught === false;
    const answers = Array.isArray(result?.answers) ? result.answers : [];
    let deleted = 0, denied = 0, refused = 0, checked = 0;
    for (const a of answers) {
        if (!isObj(a) || a.isPhish !== true) continue;
        if (a.verdict === 'delete' && (all || a.notCaught === true)) {
            // Kind-aware whenever a kind lookup is given: a push Deny reads "denied", a call Refuse "turned away".
            const k = typeof kindOfId === 'function' ? kindOfId(a.id) : null;
            if (k === 'push') denied += 1;
            else if (k === 'call') refused += 1;
            else deleted += 1;
        } else if (a.verdict === 'verify' && a.notCaught === true) checked += 1;
    }
    const out = [];
    if (deleted) out.push(`${deleted} deleted without reporting`);
    if (denied) out.push(`${denied} denied without reporting`);
    if (refused) out.push(`${refused} turned away without reporting`);
    if (checked) out.push(`${checked} checked but not reported`);
    return out.join(', ');
}

/**
 * notCaughtText()'s list as its own sentence (Cyber Aware), so answers left out of the count do not
 * read as part of it: "1 more was deleted without reporting". No full stop; '' when `noted` is ''.
 */
export function notCaughtSentence(noted, caught) {
    if (!noted) return '';
    return noted.split(', ').map((p, i) => p.replace(/^(\d+) /,
        (_, n) => `${n}${i === 0 && caught > 0 ? ' more' : ''} ${n === '1' ? 'was' : 'were'} `)).join(', ');
}
