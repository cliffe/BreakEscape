// Awareness episode model (SE design 11 N1; PHASE7_PACKETS §2.1 to §2.3). Pure: no DOM,
// no globals written. The runner (episode-runner-minigame.js) and the starter
// (systems/episode-starter.js) build on it, and the Node tests load it alone.
//
//   stagesFor(episode)            the stage ids this episode runs, in order
//   nextStage(episode, state)     the first of those not yet done, or null when finished
//   stateKey(id)                  'episode_<id>_state', the runner's state global
//   defendPrefix(id)              'episode_<id>_defend_', the defend set's global prefix
//   readState(episode, raw)       a clean state from the stored global (or a fresh one)
//   completeStage(episode, state, stageId, patch)   the state after a stage ends
//   childLaunch(episode, stage)   what the stage opens: osint, build, mail or call, mfa,
//                                 mistake (the consequence sandbox), guess (the password guesser),
//                                 play (a registered scene type, caepfix), triage or nothing
//   guessLanded(episode, globals) whether the guess stage's landed global is true (ENG-02)
//   playLanded(episode, globals)  whether the play stage's landed global is true (caepfix)
//   practiceConfigOf / practicePending / practiceLaunchCopy / practiceLaunchParams / practiceRecord
//                                 the shared `defend.practice` slot, first step of the defend stage (caepfix)
//   unsafeBeatsOf(state)          the ids of the unsafe sandbox choices, for the play scene (caepfix)
//   mistakeBeats(episode)         the authored consequence beats, cleaned (ENG-04)
//   montageProps(episode, choices, { globals, evaluate })  what the montage flip shows: every beat with the line for the
//                                 learner's option, else the unsafe option's (ENG-04), then the
//                                 strings.flipMontageWorld entries whose conditions hold now
//   writeKind(episode)            'call' when attack.callId is set (E3), else 'mail'
//   worldFor(episode)             the world-play block (ENG-05a) of a call attack, cleaned, or null
//   sentFromRecord(rec, targetId) the ids the write stage holds for the flip
//   sentFromCall(callId, outcome) the same for a pretext call
//   flipPage(episode, social, globals)  the built page the flip shows (E5), or null
//   flipCall(episode, social, sent)     the call the flip shows (E3), or null
//   flipAftermathFor(episode, { landed })  the victim's-seat block the flip adds after a landed attack, or null
//   measurementCtx(episode, set, launchStage, now)   ctx for recordTriageResult
//   teamProtectedOf(result)       the "team kept safe" tally (aw6): phish reported or checked
//   awarenessSettings(social, config)  the scenario's social.awareness block, with the host
//                                 page's breakEscapeConfig.awareness winning (aw1, aw4, aw6)
//   reportRouteFor(episode, social, config)  the debrief's "How to report here" box (aw1)
//
// Stage order (P7-X lints it): osint -> build? -> write (mail or call) -> mfa? -> flip -> defend.
// `mfa` may also sit straight after `flip`. `build` and `mfa` are attack stages.

import { fieldLabel, checkHostFor } from '../landing-page-builder/landing-page-model.js';
import { evaluateActionCondition, pickCopyEntry } from '../../utils/global-condition.js';

export const STAGE_IDS = Object.freeze(['brief', 'osint', 'build', 'write', 'mfa', 'mistake', 'guess', 'play', 'flip', 'defend', 'debrief', 'check']);
export const ATTACK_STAGES = Object.freeze(['osint', 'build', 'write', 'mfa', 'mistake', 'guess', 'play', 'flip']);
/** The pretext call's outcome that counts as landed (06 N7). */
export const CALL_LANDED = 'got_it';
export const DEFAULT_STAGES = Object.freeze({
    full: Object.freeze(['brief', 'osint', 'write', 'flip', 'defend', 'debrief']),
    defendOnly: Object.freeze(['brief', 'defend', 'debrief']),
    brief: Object.freeze(['brief']),
    check: Object.freeze(['check'])
});
export const STATE_VERSION = 1;

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isStr = (v) => typeof v === 'string' && v.length > 0;

export const stateKey = (id) => `episode_${id}_state`;
export const defendPrefix = (id) => `episode_${id}_defend_`;

/** 'full', 'defendOnly' or 'brief' (ENG-10; anything else reads as 'full'). */
export function variantOf(episode) {
    if (episode?.variant === 'defendOnly') return 'defendOnly';
    return episode?.variant === 'brief' ? 'brief' : 'full';
}

/**
 * EC1 (living office): the global whose true value enables the step-away panel's Look up. The
 * shell's mapping sets it on the confirmed defend save only, so a failed save leaves it false.
 */
export const STEP_AWAY_READY_GLOBAL = 'kit_defend_done';
/** EC1: the event Look up emits; the host's one mapping on it starts the room's chain. */
export const STEP_AWAY_EVENT = 'episode_step_away';

/** E3: the event a beat after any stage but defend emits on Look up. */
export const WORLD_BEAT_EVENT = 'episode_world_beat';
/** E3: how long after a beat's done global lands (and no overlay is open) the watcher returns the learner. */
export const RESUME_GRACE_MS = 4000;
/** E1b: the clamp for a beat's own `resumeGraceMs` (a number outside it is pulled in; a non-number is ignored). */
export const RESUME_GRACE_MIN_MS = 2000;
export const RESUME_GRACE_MAX_MS = 20000;
const BEAT_VIA = Object.freeze(['lookup', 'carry', 'resumed']);
// Episode-state keys a beat's pickedKey must not shadow.
const RESERVED_STATE_KEYS = Object.freeze(['v', 'variant', 'stage', 'done', 'sent', 'defend', 'mistakeChoices', 'drill', 'practice', 'concern',
    'privacy', 'sandbox', 'assistant', 'defendProgress', 'hourProgress', 'debriefSeen']);

/** The roles a beat may carry: the attacker's side, a practice moment in the room, or a plain scene. */
export const BEAT_ROLES = Object.freeze(['attack', 'practice', 'scene']);

/** The legacy `stepAway: true` as the one post-defend beat it stands for (E3). */
const LEGACY_BEAT = Object.freeze({
    id: 'found_stick', after: 'defend', event: STEP_AWAY_EVENT, readyGlobal: STEP_AWAY_READY_GLOBAL, doneGlobal: null,
    pickedKey: 'stepAwayPicked', strings: 'stepAway', facilitated: true, resumeOnDone: false, role: 'practice'
});

/**
 * E3: the step-away beats this episode runs, cleaned, in stage order. `stepAway: true` is the
 * single post-defend beat (after defend, episode_step_away, ready on kit_defend_done, stepAwayPicked,
 * strings.stepAway); `stepAways` is the authored list (and wins when both are set). Only a full or
 * defendOnly (twin) non-check episode has beats; a brief or a check mission has none. A beat is kept when its `after` is a stage this episode runs but
 * not the last, its `pickedKey` is a plain name that no state field uses, and `id`, `after` and
 * `pickedKey` are each unseen so far; the beat after defend must be followed by the debrief and
 * is the only one that may emit episode_step_away. `resumeOnDone` needs a `doneGlobal`. `role` is kept when it is
 * one of BEAT_ROLES; otherwise it takes the position default (`practice` after defend, `scene` elsewhere).
 * E1b: `resumeGraceMs` (clamped to RESUME_GRACE_MIN_MS..MAX) replaces the 4 s grace for this beat, and
 * `resumeAfterGlobal` holds the return until that global is true (for example once the outcome note is read).
 * Both are null when absent, which keeps the old behaviour.
 * A1: `slipGlobal` (a declared global, on the beat after defend only; slip means it is not true once readyGlobal is) and `slipOnly`
 * (needs slipGlobal: a clean run gets no card) are null/false when absent or malformed.
 * `required` (post-defend beat only, default false): the step-away card offers only Go, with no Skip button, so the scene always plays.
 * Shape: { id, after, event, readyGlobal|null, doneGlobal|null, pickedKey, strings, facilitated, resumeOnDone, role, resumeGraceMs|null, resumeAfterGlobal|null, outcomeGlobal|null, holdDebrief, slipGlobal|null, slipOnly, required }.
 */
export function stepAwayBeats(episode) {
    if (isCheck(episode) || variantOf(episode) === 'brief') return [];
    const stages = stagesFor(episode);
    let raw = [];
    if (Array.isArray(episode?.stepAways)) raw = episode.stepAways;
    else if (episode?.stepAway === true) raw = [LEGACY_BEAT];
    const out = [];
    const ids = new Set();
    const afters = new Set();
    const keys = new Set();
    for (const b of raw) {
        if (!isObj(b) || !isStr(b.id) || !isStr(b.after)) continue;
        const at = stages.indexOf(b.after);
        if (at < 0 || at === stages.length - 1) continue;
        const isDefend = b.after === 'defend';
        if (isDefend && !(stages.indexOf('debrief') > at)) continue;
        const pickedKey = isStr(b.pickedKey) ? b.pickedKey : (isDefend ? 'stepAwayPicked' : 'worldBeatPicked');
        if (!/^[A-Za-z][A-Za-z0-9]{0,39}$/.test(pickedKey) || RESERVED_STATE_KEYS.includes(pickedKey) || /Via$/.test(pickedKey)) continue;
        if (ids.has(b.id) || afters.has(b.after) || keys.has(pickedKey)) continue;
        const event = isStr(b.event) ? b.event : (isDefend ? STEP_AWAY_EVENT : WORLD_BEAT_EVENT);
        if (event === STEP_AWAY_EVENT && !isDefend) continue;
        const doneGlobal = isStr(b.doneGlobal) ? b.doneGlobal : null;
        if (b.resumeOnDone === true && !doneGlobal) continue;
        ids.add(b.id); afters.add(b.after); keys.add(pickedKey);
        // A1: slip-gated beats. Only the beat after defend may carry them; malformed values are ignored
        // (null / false), so every shell without them behaves as before.
        const slipGlobal = isDefend && isStr(b.slipGlobal) && /^[A-Za-z][A-Za-z0-9_]{0,79}$/.test(b.slipGlobal) ? b.slipGlobal : null;
        out.push({
            id: b.id, after: b.after, event,
            readyGlobal: isStr(b.readyGlobal) ? b.readyGlobal : null,
            doneGlobal, pickedKey,
            strings: isStr(b.strings) ? b.strings : (isDefend ? 'stepAway' : 'worldBeat'),
            facilitated: b.facilitated !== false,
            resumeOnDone: b.resumeOnDone === true,
            role: BEAT_ROLES.includes(b.role) ? b.role : (isDefend ? 'practice' : 'scene'),
            resumeGraceMs: Number.isFinite(b.resumeGraceMs)
                ? Math.min(RESUME_GRACE_MAX_MS, Math.max(RESUME_GRACE_MIN_MS, Math.round(b.resumeGraceMs))) : null,
            resumeAfterGlobal: isStr(b.resumeAfterGlobal) ? b.resumeAfterGlobal : null,
            outcomeGlobal: isStr(b.outcomeGlobal) ? b.outcomeGlobal : null,
            holdDebrief: b.holdDebrief === true,
            slipGlobal,
            slipOnly: slipGlobal !== null && b.slipOnly === true,
            required: isDefend && b.required === true
        });
    }
    return out.sort((a, c) => stages.indexOf(a.after) - stages.indexOf(c.after));
}

/** E3: the beat that follows defend (the one the debrief hold and the triage reopen read), or null. */
export function postDefendBeat(episode) {
    return stepAwayBeats(episode).find((b) => b.after === 'defend') || null;
}

/** E3: the beat that follows `stage`, or null. */
export function beatAfter(episode, stage) {
    return stepAwayBeats(episode).find((b) => b.after === stage) || null;
}

/** E3: the stage that follows `after` in this episode's list, or null. */
export function stageFollowing(episode, after) {
    const stages = stagesFor(episode);
    const at = stages.indexOf(after);
    return at >= 0 && at < stages.length - 1 ? stages[at + 1] : null;
}

/**
 * EC1: whether this episode takes the post-defend step-away panel (`stepAway: true`, or a
 * `stepAways` beat after defend). Only an episode whose debrief follows its defend stage:
 * a full or defendOnly (twin) episode, never a brief or a check mission, whatever is authored.
 * A list of only earlier beats leaves the defend-time behaviours (the hold, the re-emit, debriefSeen) off.
 */
export function stepAwayOn(episode) {
    return postDefendBeat(episode) !== null;
}

/** E3: whether the episode has any beat (the post-defend one or an earlier one). */
export function hasStepAwayBeats(episode) {
    return stepAwayBeats(episode).length > 0;
}

/**
 * E3: the beat a game load must start the resumeOnDone watcher for, from the saved episode state
 * alone: a `resumeOnDone` beat whose `<pickedKey>Via` is "lookup" (Look up was picked and the
 * next stage has not started). Null otherwise: carry, resumed or unset never start it.
 */
export function resumeBeatFromState(episode, raw) {
    if (!isObj(raw)) return null;
    for (const beat of stepAwayBeats(episode)) {
        if (beat.resumeOnDone && raw[`${beat.pickedKey}Via`] === 'lookup') return beat;
    }
    return null;
}

/** Whether the episode's debrief comes after `stage` in its stage list. */
export function debriefFollows(episode, stage) {
    const stages = stagesFor(episode);
    const at = stages.indexOf(stage);
    return at >= 0 && stages.indexOf('debrief') > at;
}

/**
 * Whether a step-away beat is live: Look up set a shell's `kit_<ep>_out` global and its
 * `kit_<ep>_done` is not yet true. The shell's mapping on the step-away event sets `_out`, and a
 * Carry on never does, so with no `_out` this is false. Read from the globals alone, so it holds
 * after a reload. A shell declares one beat, so any such pair counts.
 */
export function stepAwayBeatLive(globals) {
    if (!isObj(globals)) return false;
    for (const key of Object.keys(globals)) {
        const m = /^(kit_.+)_out$/.exec(key);
        if (m && globals[key] === true && globals[`${m[1]}_done`] !== true) return true;
    }
    return false;
}

/**
 * EC1 (d): whether the success screen waits, read from saved state alone so it holds after a
 * reload: a step-away episode whose defend round is complete and whose debrief is neither
 * finished nor closed (debriefSeen). The round counts as complete when the defend stage is done,
 * or when the stage still reads defend but the round's done global (`<defendPrefix>complete`) is
 * true: the learner reloaded on the triage result before Continue, after the round had saved and
 * the mission had concluded (gate B D3). Look up changes none of this, so it releases nothing.
 */
export function stepAwayHeld(episode, raw, globals = null) {
    if (!stepAwayOn(episode)) return false;
    const state = readState(episode, raw);
    // A beat that Look up started and that has not ended keeps the screen held even after the
    // debrief was reopened and seen or finished, so it cannot cover the room mid-request.
    if (stepAwayBeatLive(globals)) return true;
    if (state.done.includes('debrief') || state.debriefSeen === true) return false;
    if (state.done.includes('defend')) return true;
    return state.stage === 'defend' && isObj(globals) && globals[`${defendPrefix(episode.id)}complete`] === true;
}

/** A check mission: its stages list names 'check'. */
export function isCheck(episode) {
    return Array.isArray(episode?.stages) && episode.stages.includes('check');
}

/**
 * The stages this episode runs. A check mission runs ['check'] only. Otherwise
 * the authored list in order, keeping known ids once each; a defendOnly episode
 * never runs the attack stages, whatever is authored. With no usable list, the
 * variant's default.
 */
export function stagesFor(episode) {
    if (isCheck(episode)) return [...DEFAULT_STAGES.check];
    const variant = variantOf(episode);
    const authored = Array.isArray(episode?.stages) ? episode.stages : [];
    const seen = new Set();
    const out = [];
    for (const id of authored) {
        if (!STAGE_IDS.includes(id) || id === 'check' || seen.has(id)) continue;
        if (variant === 'defendOnly' && ATTACK_STAGES.includes(id)) continue;
        seen.add(id);
        out.push(id);
    }
    return out.length ? out : [...DEFAULT_STAGES[variant]];
}

/** The first stage of stagesFor(episode) not in state.done, or null when every one is done. */
export function nextStage(episode, state) {
    const done = Array.isArray(state?.done) ? state.done : [];
    return stagesFor(episode).find((s) => !done.includes(s)) ?? null;
}

function cleanSent(raw) {
    if (!isObj(raw)) return null;
    if (raw.kind === 'call') {
        // A pretext call (E3): its id and how it ended, nothing the learner said.
        return {
            kind: 'call',
            callId: isStr(raw.callId) ? raw.callId : null,
            outcome: isStr(raw.outcome) ? raw.outcome : null
        };
    }
    // A password-guessing stage (ENG-02): the flip needs only to know the stage ran; whether it landed
    // is read from the stage's landed global, never from this record.
    if (raw.kind === 'guess') return { kind: 'guess' };
    // A play stage (caepfix): the stage ran. Whether it landed is read from play.landedGlobal.
    if (raw.kind === 'play') return { kind: 'play' };
    return {
        recordId: isStr(raw.recordId) ? raw.recordId : null,
        targetId: isStr(raw.targetId) ? raw.targetId : null,
        templateId: isStr(raw.templateId) ? raw.templateId : null,
        blankIds: Array.isArray(raw.blankIds) ? raw.blankIds.filter(isStr) : []
    };
}

/** The consequence sandbox's choices: { <beatId>: <optionId> }, strings only; null when there are none. */
export function cleanMistake(raw) {
    if (!isObj(raw)) return null;
    const out = {};
    for (const [beat, option] of Object.entries(raw)) {
        if (isStr(beat) && isStr(option)) out[beat] = option;
    }
    return Object.keys(out).length ? out : null;
}

// ── the practice slot (caepfix: ca11 sender task, ca17 week) ─────────────────────
// `episode.defend.practice` is a registered scene that runs FIRST inside the defend stage, ahead of the
// sort drill, the concern form, the privacy panel and the inbox. It is not an attack stage, so a defendOnly
// twin runs it too. The scene reports `{ finished: true }` when the learner is through; the runner keeps
// only `practice: { done: true }`, so a reopen or reload skips it. Closing with X keeps nothing and the
// slot restarts. The state record holds nothing else about the practice (no scores, no picks), so it does not
// grow. ca17 B3: the week scene writes the five picks of the first Run of the sitting in which Carry on is pressed, once, on Carry on, to five declared string
// globals named by params.pickGlobals; they sync as a fixed set of keys, never as a growing record.

const PRACTICE_LAUNCH = Object.freeze({
    heading: 'Now put it into practice',
    text: 'Before the inbox, try it yourself.',
    button: 'Start'
});

/** The practice block when it names a scene, else null. */
export function practiceConfigOf(episode) {
    const p = episode?.defend?.practice;
    return isObj(p) && isStr(p.scene) ? p : null;
}

/** The practice is still to do: the defend stage is current and no record is held. */
export function practicePending(episode, state) {
    return !!practiceConfigOf(episode) && state?.stage === 'defend' && state?.practice?.done !== true;
}

/** The launch panel before the practice; `defend.practice.strings.launchHeading|launchText|launchButton` replace each line. */
export function practiceLaunchCopy(episode) {
    const own = isObj(episode?.defend?.practice?.strings) ? episode.defend.practice.strings : {};
    const line = (key, fallback) => (isStr(own[key]) ? own[key] : fallback);
    return { heading: line('launchHeading', PRACTICE_LAUNCH.heading), text: line('launchText', PRACTICE_LAUNCH.text),
        button: line('launchButton', PRACTICE_LAUNCH.button) };
}

/**
 * The params the practice scene starts with: the block's own `params`, then `variant` ('full' or
 * 'defendOnly'), `playLanded` (whether the play stage landed; false when there is none) and
 * `unsafeBeats` (see unsafeBeatsOf), then the runner's `extra` (onComplete and the like).
 */
export function practiceLaunchParams(episode, state = null, globals = null, extra = {}) {
    const own = isObj(episode?.defend?.practice?.params) ? episode.defend.practice.params : {};
    return { ...own, variant: variantOf(episode), playLanded: playLanded(episode, globals), unsafeBeats: unsafeBeatsOf(state), ...extra };
}

/** The record to keep from the scene's result: `{ done: true }` on a finished result, else null (X keeps nothing). */
export function practiceRecord(result) {
    return isObj(result) && result.finished === true ? { done: true } : null;
}

/** The kept record: exactly `{ done: true }` or nothing. */
function cleanPractice(raw) {
    return isObj(raw) && raw.done === true ? { done: true } : null;
}

// ── the sort drill (ENG-11) ──────────────────────────────────────────────────────
// `episode.sortDrill` runs first inside the defend stage (the 'sort-drill' scene). The runner keeps
// only a small record of it (counts, no card text) in the state, so a reopen skips the drill. An
// episode with no usable `sortDrill` has no drill step: drillPending is false and the defend stage
// opens the triage set exactly as before.

const DRILL_LAUNCH = Object.freeze({
    heading: 'Sort the cards',
    text: 'Before the inbox, sort a set of cards into their bins. The reason shows after each one.',
    button: 'Open the cards'
});

/** The drill's config when it holds two or more bins and a card, else null. */
export function drillConfigOf(episode) {
    const d = episode?.sortDrill;
    return isObj(d) && Array.isArray(d.bins) && d.bins.length >= 2 && Array.isArray(d.cards) && d.cards.length ? d : null;
}

/** The drill is still to do: the defend stage is current and no record is held. */
export function drillPending(episode, state) {
    return !!drillConfigOf(episode) && state?.stage === 'defend' && state?.drill?.done !== true;
}

/** The launch panel before the drill; `sortDrill.strings.launchHeading|launchText|launchButton` replace each line. */
export function drillLaunchCopy(episode) {
    const own = isObj(episode?.sortDrill?.strings) ? episode.sortDrill.strings : {};
    const line = (key, fallback) => (isStr(own[key]) ? own[key] : fallback);
    return { heading: line('launchHeading', DRILL_LAUNCH.heading), text: line('launchText', DRILL_LAUNCH.text),
        button: line('launchButton', DRILL_LAUNCH.button) };
}

/** The params the 'sort-drill' scene starts with. */
export function drillLaunchParams(episode, overrides = null, extra = {}) {
    return { config: episode.sortDrill, ...(isObj(overrides) ? { overrides } : {}), skin: 'awareness', ...extra };
}

/**
 * The globals a finished sort drill writes: `<prefix>drill_done` true and, for a scored drill,
 * `<prefix>drill_wrong` (cards placed in a wrong bin: placed minus correct). Empty for a missing record.
 */
export function drillGlobals(episodeId, record) {
    if (!isObj(record) || record.done !== true) return {};
    const p = defendPrefix(episodeId);
    const out = { [`${p}drill_done`]: true };
    if (record.scored === true) out[`${p}drill_wrong`] = Math.max(0, (record.placed || 0) - (record.correct || 0));
    return out;
}

/** The record to keep from the drill's result: counts, and a recap of any wrong placements. */
export function drillRecord(result) {
    return isObj(result) ? cleanDrill({ ...result, done: true }) : null;
}

/**
 * ENG-11: the sort drill's small record, kept in the state so a reopen skips the drill. Counts
 * only, plus (scored drills) `recap`: the cards that went in a wrong bin, each with the bin it
 * went in, the right bin and the reason, so the debrief can replay them (E17 B2 finding).
 */
function cleanDrill(raw) {
    if (!isObj(raw) || raw.done !== true) return null;
    const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
    const out = { done: true, scored: raw.scored === true, total: num(raw.total), placed: num(raw.placed) };
    if (out.scored) {
        out.correct = num(raw.correct);
        out.percent = num(raw.percent);
        if (isStr(raw.answerKeyProfile)) out.answerKeyProfile = raw.answerKeyProfile;
        if (Array.isArray(raw.recap)) {
            const recap = raw.recap
                .filter((r) => isObj(r) && isStr(r.situation))
                .map((r) => ({
                    situation: r.situation,
                    chosen: isStr(r.chosen) ? r.chosen : '',
                    right: isStr(r.right) ? r.right : '',
                    reason: isStr(r.reason) ? r.reason : ''
                }));
            if (recap.length) out.recap = recap;
        }
    }
    return out;
}

/**
 * A recap list kept in the state for the debrief (ENG batch 11): each entry
 * { situation, chosen?, right?, reason? }, cleaned. Returns null when empty, so an episode that
 * ran neither the sandbox nor the assistant carries no such key.
 */
export function cleanRecapList(raw) {
    if (!Array.isArray(raw)) return null;
    const list = raw.filter((r) => isObj(r) && isStr(r.situation)).map((r) => {
        const entry = {
            situation: r.situation,
            chosen: isStr(r.chosen) ? r.chosen : '',
            right: isStr(r.right) ? r.right : '',
            reason: isStr(r.reason) ? r.reason : ''
        };
        // caepfix: the sandbox beat id, so the play stage can name the unsafe beats. Written only when
        // it is a string, so the assistant recap (no beat) gains no empty key and synced state does not grow.
        if (isStr(r.beat)) entry.beat = r.beat;
        // ca20: kept so the saved recap still knows this beat was not a choice. Written only when true.
        if (r.unfinished === true) entry.unfinished = true;
        return entry;
    });
    return list.length ? list : null;
}

/**
 * E12 B2 finding 3 (item 8): the per-verdict progress of an in-progress triage round, kept in the
 * state so a reload mid-inbox resumes where the learner was instead of restarting. Each entry is
 * one locked answer { id, verdict, flags, ms, action?, unflagged?, none? }. Cleared when the round
 * completes (the 'defend' summary is written). Returns null when empty, so a fresh or finished
 * round carries no such key.
 */
/**
 * The play stage's kept hour (ca08): the ids of the actions taken, in order. At most seven short
 * lowercase ids, no repeats, so the record stays fixed in size. The clock is not stored: the scene
 * replays the ids through the model, which also rejects any list the rules would not allow.
 */
export function cleanHourList(raw) {
    if (!Array.isArray(raw) || raw.length === 0 || raw.length > 7) return null;
    const out = [];
    for (const id of raw) {
        if (typeof id !== 'string' || !/^[a-z]{2,12}$/.test(id) || out.includes(id)) return null;
        out.push(id);
    }
    return out;
}

export function cleanAnswerList(raw) {
    if (!Array.isArray(raw)) return null;
    const out = [];
    for (const a of raw) {
        if (!isObj(a) || !isStr(a.id) || !isStr(a.verdict)) continue;
        const entry = { id: a.id, verdict: a.verdict, flags: Array.isArray(a.flags) ? a.flags.filter(isStr) : [],
            ms: typeof a.ms === 'number' && Number.isFinite(a.ms) ? a.ms : 0 };
        if (isStr(a.action)) entry.action = a.action;
        if (a.unflagged === true) entry.unflagged = true;
        if (a.none === true) entry.none = true;
        if (a.sheetless === true) entry.sheetless = true;
        // Ring-back: the callback options already dialled (<= the item's options), kept so a reload shows them.
        if (Array.isArray(a.rang)) entry.rang = a.rang.filter(isStr);
        out.push(entry);
    }
    return out.length ? out : null;
}

/**
 * E11 B2 finding 5: the consequence-sandbox beats the learner got wrong (chose a non-safe
 * option), for the debrief recap. Each item reuses the option labels and the montage "where it
 * led" line (strings.flipMontageByChoice[beatId][optionId]) as the reason — existing content
 * only, no new per-option key. Empty when every choice was safe (or none was a sandbox beat).
 */
export function sandboxRecap(episode, choices) {
    const picked = isObj(choices) ? choices : {};
    const byChoice = isObj(episode?.strings?.flipMontageByChoice) ? episode.strings.flipMontageByChoice : {};
    const out = [];
    for (const beat of mistakeBeats(episode)) {
        const chosen = beat.options.find((o) => o.id === picked[beat.id]);
        if (!chosen || chosen.safe) continue;
        const safe = beat.options.find((o) => o.approvedRoute && o.safe) || beat.options.find((o) => o.safe) || null;
        const lines = isObj(byChoice[beat.id]) ? byChoice[beat.id] : {};
        out.push({
            beat: beat.id,
            situation: beat.situation,
            chosen: chosen.label,
            ...(chosen.unfinished ? { unfinished: true } : {}),
            right: safe ? safe.label : '',
            reason: isStr(lines[chosen.id]) ? lines[chosen.id] : ''
        });
    }
    return out;
}

// ── the concern form (ENG-12) ────────────────────────────────────────────────────
// `episode.concernForm` runs inside the defend stage after any sort drill and before the triage
// set (the 'concern-form' scene). Like the drill, the runner keeps only a small record of it
// (counts and a tone, never a mark) so a reopen skips it. An episode with no usable
// `concernForm` has no such step: concernPending is false and the defend stage is as before.

const CONCERN_LAUNCH = Object.freeze({
    heading: 'Raise a concern',
    text: 'Before the inbox, build a short report from what you noticed. Facts first.',
    button: 'Open the form'
});

/** The form's config when it holds a fact chip of a known kind, else null. */
export function concernConfigOf(episode) {
    const f = episode?.concernForm;
    const kinds = ['what', 'when', 'where', 'who'];
    return isObj(f) && Array.isArray(f.factChips) && f.factChips.some((c) => isObj(c) && kinds.includes(c.kind)) ? f : null;
}

/** The form is still to do: the defend stage is current, no drill is ahead of it and no record is held. */
export function concernPending(episode, state) {
    return !!concernConfigOf(episode) && state?.stage === 'defend' && state?.concern?.done !== true
        && !drillPending(episode, state);
}

/**
 * m-14: a copy line may be a plain string or an array of { condition?, text } entries. The first
 * entry whose condition holds against the live globals wins; an entry with no condition always
 * holds. No match, or a malformed entry, gives null so the caller falls back to its default.
 */
export function pickCopyText(value, globals) {
    return pickCopyEntry(value, globals)?.text ?? null;
}

/** The launch panel before the form; `concernForm.strings.launchHeading|launchText|launchButton` replace each line. */
export function concernLaunchCopy(episode, globals = null) {
    const own = isObj(episode?.concernForm?.strings) ? episode.concernForm.strings : {};
    const line = (key, fallback) => pickCopyText(own[key], globals) ?? fallback;
    return { heading: line('launchHeading', CONCERN_LAUNCH.heading), text: line('launchText', CONCERN_LAUNCH.text),
        button: line('launchButton', CONCERN_LAUNCH.button) };
}

/** The params the 'concern-form' scene starts with. */
export function concernLaunchParams(episode, extra = {}) {
    return { config: episode.concernForm, skin: 'awareness', ...extra };
}

/** The record to keep from the form's result: counts and a tone. */
export function concernRecord(result) {
    return isObj(result) ? cleanConcern({ ...result, done: true }) : null;
}

/** ENG-12: the concern form's small record, kept in the state so a reopen skips the form. */
function cleanConcern(raw) {
    if (!isObj(raw) || raw.done !== true) return null;
    const num = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.round(v) : 0);
    const out = { done: true, facts: num(raw.facts), conclusions: num(raw.conclusions) };
    if (isStr(raw.tone)) out.tone = raw.tone;
    // batch-13 item 2: the chips by id, for the debrief recap. Only when the form sent them, so a
    // record saved before this change keeps its exact shape (and simply has no recap).
    const ids = (v) => (Array.isArray(v) ? [...new Set(v.filter(isStr))].slice(0, 40) : null);
    for (const key of ['factIds', 'conclusionIds', 'missingRequired']) {
        const list = ids(raw[key]);
        if (list) out[key] = list;
    }
    return out;
}

/**
 * batch-13 item 2: the concern form's recap for the debrief, from the kept record and the
 * episode's own chips: { facts: [label], missing: [label], conclusion: label | '' }. Null when the
 * episode has no form, the form was not done, or the record holds no chip ids (saved before the
 * recap existed), so the debrief draws nothing.
 */
export function concernRecap(episode, record) {
    const config = concernConfigOf(episode);
    if (!config || !isObj(record) || record.done !== true || !Array.isArray(record.factIds)) return null;
    const labelOf = (list) => {
        const byId = new Map((Array.isArray(list) ? list : []).filter((c) => isObj(c) && isStr(c.id) && isStr(c.label))
            .map((c) => [c.id, c.label]));
        return (id) => byId.get(id) || '';
    };
    const fact = labelOf(config.factChips);
    const conclusion = labelOf(config.conclusionChips);
    const labels = (ids, of) => (Array.isArray(ids) ? ids.map(of).filter(Boolean) : []);
    return {
        facts: labels(record.factIds, fact),
        missing: labels(record.missingRequired, fact),
        conclusion: labels(record.conclusionIds, conclusion)[0] || ''
    };
}

// ── the reception desk (ca12 walk-in, E1c) ──────────────────────────────────────
// `episode.defend.deskMode` { startGlobal, items: { <messageId>: { verdict, flags, done } } } turns
// the defend stage of a defendOnly (or, D1, a full) episode into a status panel: the learner's calls happen in the
// scenario's own conversations, which write each item's verdict and tell picks to the named globals.
// When every item's `done` global is true the runner scores the answers and saves the round itself
// (episode-runner-minigame.js _finishDesk). A config that is not usable gives null and the defend
// stage is the normal round.

/**
 * D1: a full episode may run the desk too, when its stages hold defend followed by debrief (the
 * desk finish opens the debrief in place). The attack stages run first as usual, so startGlobal is
 * written when the defend stage first renders, after them (episode-runner-minigame.js _renderDesk).
 */
function deskStagesOk(episode) {
    if (variantOf(episode) === 'defendOnly') return true;
    if (variantOf(episode) !== 'full') return false;
    const stages = stagesFor(episode);
    const at = stages.indexOf('defend');
    return at >= 0 && stages.indexOf('debrief') > at;
}

/** The desk config cleaned, or null (not a defendOnly episode or a full one with defend then debrief, no start global, no items, or an item missing a global name). */
export function deskModeOf(episode) {
    const d = episode?.defend?.deskMode;
    if (!deskStagesOk(episode) || !isObj(d) || !isStr(d.startGlobal) || !isObj(d.items)) return null;
    const items = {};
    for (const [id, it] of Object.entries(d.items)) {
        if (!isStr(id) || !isObj(it) || !isStr(it.verdict) || !isStr(it.flags) || !isStr(it.done)) return null;
        // letInChecks (optional): this item's "trust" reply includes a check (results wording only).
        items[id] = { verdict: it.verdict, flags: it.flags, done: it.done, ...(it.letInChecks === true ? { letInChecks: true } : {}) };
    }
    return Object.keys(items).length ? { startGlobal: d.startGlobal, items } : null;
}

// ── the privacy panel (ENG-13) ───────────────────────────────────────────────────
// `episode.privacyPanel` runs in the defend stage after the sort drill (if any) and before the
// inbox (the 'privacy-panel' scene). The state keeps counts only, so a reopen skips it. An episode
// with no usable `privacyPanel` has no such step and the defend stage is exactly as before.

const PRIVACY_LAUNCH = Object.freeze({
    heading: 'Tighten the settings',
    text: 'Before the inbox, tighten a profile and see which found facts each setting closes.',
    button: 'Open the settings'
});

/** The panel's config when it holds a setting that names a fact, else null. */
export function privacyConfigOf(episode) {
    const p = episode?.privacyPanel;
    const ok = isObj(p) && Array.isArray(p.settings) && p.settings.some((s) => isObj(s) && isStr(s.id) && isStr(s.label)
        && Array.isArray(s.closesFacts) && s.closesFacts.some(isStr));
    return ok ? p : null;
}

/** The panel is still to do: the defend stage is current and no record is held. */
export function privacyPending(episode, state) {
    return !!privacyConfigOf(episode) && state?.stage === 'defend' && state?.privacy?.done !== true;
}

/** The launch panel before the settings; `privacyPanel.strings.launchHeading|launchText|launchButton` replace each line. */
export function privacyLaunchCopy(episode) {
    const own = isObj(episode?.privacyPanel?.strings) ? episode.privacyPanel.strings : {};
    const line = (key, fallback) => (isStr(own[key]) ? own[key] : fallback);
    return { heading: line('launchHeading', PRIVACY_LAUNCH.heading), text: line('launchText', PRIVACY_LAUNCH.text),
        button: line('launchButton', PRIVACY_LAUNCH.button) };
}

/** The params the 'privacy-panel' scene starts with. */
export function privacyLaunchParams(episode, extra = {}) {
    return { config: episode.privacyPanel, skin: 'awareness', ...extra };
}

/**
 * The globals a finished privacy panel writes (ink and mappings read them): `<prefix>privacy_done`
 * true and `<prefix>privacy_tightened` (settings changed). Fixed names, no scenario declaration.
 * Empty for a missing record, so a part-way close writes nothing.
 */
export function privacyGlobals(episodeId, record) {
    if (!isObj(record) || record.done !== true) return {};
    const p = defendPrefix(episodeId);
    return { [`${p}privacy_done`]: true, [`${p}privacy_tightened`]: Number.isFinite(record.tightened) ? record.tightened : 0 };
}

/** The record to keep from the panel's result: counts only. */
export function privacyRecord(result) {
    return isObj(result) ? cleanPrivacy({ ...result, done: true }) : null;
}

function cleanPrivacy(raw) {
    if (!isObj(raw) || raw.done !== true) return null;
    const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
    return { done: true, settings: num(raw.settings), tightened: num(raw.tightened), facts: num(raw.facts), closed: num(raw.closed) };
}

function cleanDefend(raw) {
    if (!isObj(raw)) return null;
    const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
    const out = { percent: num(raw.percent), reportRate: num(raw.reportRate), verifyCount: num(raw.verifyCount) };
    // aw6: the team tally survives a reopen of the debrief. Kept only when the source has it
    // (a stored count, or a triage result with its report and check counts).
    const team = teamProtectedOf(raw);
    if (team !== null) out.teamProtected = team;
    return out;
}

/**
 * aw6: how many phish the learner reported or checked by another route this round (the
 * "team kept safe" tally). Deleting a phish protects only the learner, so it is not counted.
 * Reads a stored `teamProtected`, else the triage result's reportCount + phishVerified;
 * null when neither is there.
 */
export function teamProtectedOf(raw) {
    if (!isObj(raw)) return null;
    const n = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.round(v) : null);
    if (n(raw.teamProtected) !== null) return n(raw.teamProtected);
    if (n(raw.reportCount) === null) return null;
    return n(raw.reportCount) + (n(raw.phishVerified) ?? 0);
}

/**
 * A clean state from the stored global. Unknown or out-of-list stage ids are
 * dropped, so a reopen always resumes at a stage this episode runs. A missing
 * or empty global gives a fresh state at the first stage.
 */
export function readState(episode, raw) {
    const stages = stagesFor(episode);
    const src = isObj(raw) ? raw : {};
    const done = [];
    for (const id of Array.isArray(src.done) ? src.done : []) {
        if (stages.includes(id) && !done.includes(id)) done.push(id);
    }
    const state = {
        v: STATE_VERSION,
        variant: variantOf(episode),
        stage: null,
        done,
        sent: cleanSent(src.sent),
        defend: cleanDefend(src.defend)
    };
    // Only a consequence episode holds choices (ENG-04); other states keep their exact shape.
    const mistakeChoices = cleanMistake(src.mistakeChoices);
    if (mistakeChoices) state.mistakeChoices = mistakeChoices;
    // Only an episode with a sort drill carries the key, so every other state is unchanged.
    const drill = cleanDrill(src.drill);
    if (drill) state.drill = drill;
    // The practice slot's record (caepfix): `{ done: true }` or absent.
    const practice = cleanPractice(src.practice);
    if (practice) state.practice = practice;
    // Likewise the concern form's record (ENG-12).
    const concern = cleanConcern(src.concern);
    if (concern) state.concern = concern;
    // Likewise the privacy panel (ENG-13).
    const privacy = cleanPrivacy(src.privacy);
    if (privacy) state.privacy = privacy;
    // batch 11: recap lists for the debrief (the sandbox choices and the assistant window). Kept
    // past the flip (unlike mistakeChoices), so the debrief can look back at both stages.
    const sandbox = cleanRecapList(src.sandbox);
    if (sandbox) state.sandbox = sandbox;
    const assistant = cleanRecapList(src.assistant);
    if (assistant) state.assistant = assistant;
    // item 8: an in-progress triage round's per-verdict answers, so a reload resumes it.
    const defendProgress = cleanAnswerList(src.defendProgress);
    if (defendProgress) state.defendProgress = defendProgress;
    // The play stage's finished hour, kept from the end card until Continue (a reload returns to the card).
    const hourProgress = stages.includes('play') ? cleanHourList(src.hourProgress) : null;
    if (hourProgress) state.hourProgress = hourProgress;
    // EC1 (d): a step-away episode's debrief was closed (any route), so the success screen may open.
    if (src.debriefSeen === true && stepAwayOn(episode)) state.debriefSeen = true;
    // r1205 m1: the furthest brief card reached, and whether the last one was seen. Kept so a reopen
    // resumes at that card rather than card 1, and so closing on the last card still counts as read.
    if (Number.isInteger(src.briefAt) && src.briefAt >= 0) state.briefAt = src.briefAt;
    if (src.briefRead === true) state.briefRead = true;
    // The step-away prompt (Look up / Carry on) was answered; one boolean, written once.
    // E3: each beat's own picked flag (one boolean) and, for a resumeOnDone beat, its Via (one short string).
    for (const beat of stepAwayBeats(episode)) {
        if (src[beat.pickedKey] === true) state[beat.pickedKey] = true;
        const via = src[`${beat.pickedKey}Via`];
        if (beat.resumeOnDone && BEAT_VIA.includes(via)) state[`${beat.pickedKey}Via`] = via;
    }
    state.stage = nextStage(episode, state);
    return state;
}

/**
 * The state after `stageId` ends: it joins `done`, `stage` moves to the next
 * stage not done (null when finished), and `patch` (sent, defend, mistakeChoices) is merged.
 * The flip clears `sent` and `mistakeChoices`: they are held only to feed the flip (11 §5.2).
 */
export function completeStage(episode, state, stageId, patch = {}) {
    const base = readState(episode, state);
    const done = base.done.includes(stageId) || !stagesFor(episode).includes(stageId)
        ? base.done : [...base.done, stageId];
    const next = { ...base, done };
    if ('sent' in patch) next.sent = cleanSent(patch.sent);
    // item 8: writing the defend summary means the round finished, so the saved per-verdict
    // progress is no longer needed and is cleared. EC1 (c): an episode with a debrief after defend keeps the
    // cleaned list (verdicts only, no answer key), so the debrief's per-item cards survive a look-up, a close and a reload.
    if ('defend' in patch) {
        next.defend = cleanDefend(patch.defend);
        if (!(stageId === 'defend' && debriefFollows(episode, 'defend') && next.defendProgress)) delete next.defendProgress;
    }
    if ('defendProgress' in patch) { const p = cleanAnswerList(patch.defendProgress); if (p) next.defendProgress = p; else delete next.defendProgress; }
    if ('hourProgress' in patch) { const h = cleanHourList(patch.hourProgress); if (h) next.hourProgress = h; else delete next.hourProgress; }
    // Continue ends the play stage: the kept hour has done its job and must not resume again.
    if (stageId === 'play') delete next.hourProgress;
    if ('drill' in patch) { const drill = cleanDrill(patch.drill); if (drill) next.drill = drill; }
    if ('practice' in patch) { const practice = cleanPractice(patch.practice); if (practice) next.practice = practice; }
    if ('concern' in patch) { const concern = cleanConcern(patch.concern); if (concern) next.concern = concern; }
    if ('privacy' in patch) { const privacy = cleanPrivacy(patch.privacy); if (privacy) next.privacy = privacy; }
    // batch 11: the sandbox and assistant recap lists are set when their stage ends and are NOT
    // cleared by the flip (below), so the debrief can still show them.
    if ('sandbox' in patch) { const s = cleanRecapList(patch.sandbox); if (s) next.sandbox = s; else delete next.sandbox; }
    if ('assistant' in patch) { const a = cleanRecapList(patch.assistant); if (a) next.assistant = a; else delete next.assistant; }
    if ('mistakeChoices' in patch) {
        const choices = cleanMistake(patch.mistakeChoices);
        if (choices) next.mistakeChoices = choices;
        else delete next.mistakeChoices;
    }
    if (stageId === 'flip') {
        next.sent = null;
        delete next.mistakeChoices;
    }
    // Finishing a step-away episode's debrief counts as seeing it: debriefSeen rides in the same save, so
    // scenario mappings keyed on debriefSeen (the optional step-away objectives) also fire after Finish.
    if (stageId === 'debrief' && stepAwayOn(episode)) next.debriefSeen = true;
    next.stage = nextStage(episode, next);
    return next;
}

/** ca03 Part C: `attack.callMode` "openBook" starts the call with no prep card (null for any other value). */
export function callModeOf(episode) {
    return writeKind(episode) === 'call' && episode?.attack?.callMode === 'openBook' ? 'openBook' : null;
}

/** The pretext call spec behind an episode's attack.callId, or null. */
function callSpecOf(episode, social) {
    const id = episode?.attack?.callId;
    const calls = Array.isArray(social?.pretextNpcs) ? social.pretextNpcs : [];
    return calls.find((c) => isObj(c) && c.callId === id) || null;
}

/** The pretext session record the call keeps in globals (`pretext_<callId>_state`), or null. */
export function callSessionOf(episode, globals) {
    const id = episode?.attack?.callId;
    const rec = id ? globals?.[`pretext_${id}_state`] : null;
    return isObj(rec) ? rec : null;
}

/**
 * ca03 Part C: the blanks an open-book call starts with. A saved session that holds blanks wins.
 * A call still open (a reload) keeps every blank it had. Ring again, on a closed call, carries
 * `who` and the blanks the NPC accepted (the fact is in the session's provenFacts and not in
 * openMismatches) and drops the wrong or refused ones, so the player makes that pick again.
 * Otherwise only `who` is filled, from the spec's canonical `knows.who` and its label.
 * Shape { factId: { value, label } }.
 */
export function openBookBlanks(episode, social, globals) {
    const session = callSessionOf(episode, globals);
    const saved = session?.blanks;
    if (isObj(saved) && Object.keys(saved).length) {
        const copy = JSON.parse(JSON.stringify(saved));
        if (session.open !== false || !Array.isArray(session.provenFacts)) return copy;
        const proven = session.provenFacts;
        const wrong = Array.isArray(session.openMismatches) ? session.openMismatches : [];
        for (const fact of Object.keys(copy)) {
            if (fact !== 'who' && !(proven.includes(fact) && !wrong.includes(fact))) delete copy[fact];
        }
        return copy;
    }
    const spec = callSpecOf(episode, social);
    const who = isStr(spec?.knows?.who?.value) ? spec.knows.who.value : null;
    if (!who) return {};
    const labels = isObj(spec.labels) ? spec.labels : {};
    return { who: { value: who, label: isStr(labels[who]) ? labels[who] : who } };
}

/**
 * ca03 Part C: what an open-book call opens, mirroring pretext-card.js callLaunch but with no
 * prep card. `npc` is the NPC record (npcType decides phone-chat or person-chat). With
 * `resume` the startKnot is left out so a call that is still open carries on where it was.
 * `lookupSites` hands the chat the research site ids for the look-up. null without an npc id.
 * @returns {{ scene: string, params: object }|null}
 */
export function openBookLaunch(episode, social, npc, npcId, blanks, { resume = false } = {}) {
    if (!npc || !isStr(npcId)) return null;
    const spec = callSpecOf(episode, social);
    const scene = npc.npcType === 'phone' ? 'phone-chat' : 'person-chat';
    const params = {
        npcId,
        pretextCallId: isStr(episode?.attack?.callId) ? episode.attack.callId : null,
        blanks: isObj(blanks) ? blanks : {},
        requiresKeyboardInput: true,
        lookupSites: Array.isArray(episode?.attack?.siteIds) ? [...episode.attack.siteIds] : []
    };
    if (!resume) params.startKnot = isStr(spec?.startKnot) ? spec.startKnot : (isStr(npc.currentKnot) ? npc.currentKnot : 'start');
    if (isStr(npc.displayName)) params.title = npc.displayName;
    if (npc.shownName) params.title = globalThis.window?.npcManager?.contactShownName?.(npc) || params.title;
    if (scene === 'phone-chat' && npc.voiced === true) params.voiced = true;
    return { scene, params };
}

/**
 * ca03 Part C: what the write stage of an open-book call shows.
 *   'resume'  the call is still open (a reload, a forced conversation): relaunch and carry on in place
 *   'panel'   the call ended without landing and its record says closed: Ring again / Carry on
 *   null      anything else (a first call, a missing record, a landed call): the usual launch card
 * A missing session record is never "closed".
 */
export function callPanelState(episode, state, globals) {
    if (callModeOf(episode) !== 'openBook' || state?.stage !== 'write') return null;
    const session = callSessionOf(episode, globals);
    if (session?.open === true) return 'resume';
    const outcome = globals?.[`pretext_${episode.attack.callId}_outcome`];
    if (isStr(outcome) && outcome !== CALL_LANDED && session?.open === false) return 'panel';
    return null;
}

/** How the write stage attacks: 'call' (a pretext call, attack.callId) or 'mail'. */
export function writeKind(episode) {
    return isStr(episode?.attack?.callId) ? 'call' : 'mail';
}

/**
 * The world-play modifier on a call attack (ENG-05a, E12), cleaned, or null. It is not a stage:
 * the write stage is still the call, and `world` only says where the learner plays it and what
 * they wear. Null unless the write stage is a call and `world.room` and `world.startRoom` are
 * both named, so a mail attack or a half-authored block runs the built path.
 *   { room, startRoom, spawn: { x, y } | null, costume: { sprite, talk? } | null }
 * E2 (the hold): `world.holdUntil` (a global name) with a positive `world.holdMaxMs` adds
 * `holdUntil` and `holdMaxMs` to the result (only then; a hold with no cap is dropped, since it
 * could strand the learner, and the validator rejects it).
 */
export function worldFor(episode) {
    const w = episode?.world;
    if (!isObj(w) || writeKind(episode) !== 'call' || !isStr(w.room) || !isStr(w.startRoom)) return null;
    const c = isObj(w.costume) && isStr(w.costume.sprite)
        ? { sprite: w.costume.sprite, ...(isStr(w.costume.talk) ? { talk: w.costume.talk } : {}) } : null;
    const sp = isObj(w.spawn) && Number.isFinite(w.spawn.x) && Number.isFinite(w.spawn.y) ? { x: w.spawn.x, y: w.spawn.y } : null;
    const hold = isStr(w.holdUntil) && Number.isFinite(w.holdMaxMs) && w.holdMaxMs > 0
        ? { holdUntil: w.holdUntil, holdMaxMs: w.holdMaxMs } : {};
    return { room: w.room, startRoom: w.startRoom, spawn: sp, costume: c, ...hold };
}

/**
 * What a stage opens (§2.3). Every launch carries only this episode's own ids.
 *   { kind: 'osint', sceneType: 'osint-browser', params: { siteIds } }
 *   { kind: 'build', sceneType: 'landing-page-builder', params: { landingPageId, targetId } }
 *   { kind: 'mail', sceneType: 'mail-client', params: { accountIds, defaultAccount, maxSends: 1, layout? } }
 *   { kind: 'call', sceneType: 'pretext-prep', params: { callId } }  (write, when attack.callId is set)
 *   { kind: 'mfa', sceneType: 'authenticator', params: { pushes, approvesAt, mode } }  (from episode.mfa)
 *   { kind: 'mistake', sceneType: 'consequence-sandbox', params: { config, strings? } }  (from episode.mistake)
 *   { kind: 'guess', sceneType: 'password-guesser', params: { config, note? } }  (from episode.guess; null without it)
 *   { kind: 'play', sceneType: play.scene, params: play.params }  (from episode.play; null without it)
 *   { kind: 'triage', options: { triageSetId, stage?, conclusionTaskId } }
 *   null for brief, flip and debrief (drawn by the runner itself)
 */
export function childLaunch(episode, stage) {
    const attack = isObj(episode?.attack) ? episode.attack : {};
    const defend = isObj(episode?.defend) ? episode.defend : {};
    if (stage === 'osint') {
        return { kind: 'osint', sceneType: 'osint-browser',
                 params: { siteIds: Array.isArray(attack.siteIds) ? [...attack.siteIds] : [] } };
    }
    if (stage === 'build') {
        return { kind: 'build', sceneType: 'landing-page-builder',
                 params: { landingPageId: isStr(attack.landingPageId) ? attack.landingPageId : null,
                           targetId: isStr(attack.target) ? attack.target : null } };
    }
    if (stage === 'mfa') {
        const mfa = isObj(episode?.mfa) ? episode.mfa : {};
        const params = { pushes: Array.isArray(mfa.pushes) ? mfa.pushes.filter(isObj).map((p) => ({ ...p })) : [],
                         approvesAt: mfa.approvesAt ?? null,
                         mode: isStr(mfa.mode) ? mfa.mode : 'attacker' };
        // Decision mode (E3-11): the learner picks when and how many. Forwarded only when authored
        // so the scripted-demo shape stays { pushes, approvesAt, mode }.
        if (isObj(mfa.choice)) params.choice = mfa.choice;
        if (isObj(mfa.pushTemplate)) params.pushTemplate = mfa.pushTemplate;
        if (isStr(mfa.defenderNote)) params.defenderNote = mfa.defenderNote;
        if (isObj(mfa.strings)) params.strings = mfa.strings;
        return { kind: 'mfa', sceneType: 'authenticator', params };
    }
    if (stage === 'mistake') {
        if (!isObj(episode?.mistake)) return null;
        const params = { config: episode.mistake };
        // strings.sandbox { intro?, progress?, confirm?, next?, finish? } over the scene's own lines.
        if (isObj(episode.strings?.sandbox)) params.strings = episode.strings.sandbox;
        return { kind: 'mistake', sceneType: 'consequence-sandbox', params };
    }
    if (stage === 'guess') {
        // ENG-02: opt-in on the `guess` block. Without it the stage draws nothing (the validator forbids that).
        if (!isObj(episode?.guess)) return null;
        const params = { config: episode.guess };
        // strings.guessNote is the on-screen "nothing real is typed" line, over guess.note and the default.
        if (isStr(episode.strings?.guessNote)) params.note = episode.strings.guessNote;
        return { kind: 'guess', sceneType: 'password-guesser', params };
    }
    if (stage === 'play') {
        // caepfix: the shared attacker-scene stage. `play.scene` is a registered scene type; without a
        // block or a scene name the stage draws nothing (the validator forbids that).
        if (!isObj(episode?.play) || !isStr(episode.play.scene)) return null;
        return { kind: 'play', sceneType: episode.play.scene, params: isObj(episode.play.params) ? { ...episode.play.params } : {} };
    }
    if (stage === 'write' && writeKind(episode) === 'call') {
        const mode = callModeOf(episode);
        return { kind: 'call', sceneType: 'pretext-prep', params: { callId: attack.callId, ...(mode ? { callMode: mode } : {}) } };
    }
    if (stage === 'write') {
        const params = {
            accountIds: Array.isArray(attack.accountIds) ? [...attack.accountIds] : [],
            defaultAccount: attack.defaultAccount ?? null,
            maxSends: 1,
            // E3: the awareness skin shows a one-option To/From/blank as fixed text, not a control.
            fixSingleOptions: true
        };
        if (isStr(attack.layout)) params.layout = attack.layout;
        return { kind: 'mail', sceneType: 'mail-client', params };
    }
    if (stage === 'defend' || stage === 'check') {
        const options = { triageSetId: defend.setId ?? null, conclusionTaskId: episode?.conclusionTaskId ?? null };
        if (isStr(defend.stage)) options.stage = defend.stage;
        return { kind: 'triage', options };
    }
    return null;
}

/**
 * caepfix: the play stage's optional `unsafeBeats` param, from the saved sandbox recap.
 *   no `sandbox` key (every choice safe, or no sandbox stage): []
 *   every entry has a beat id: the list of ids
 *   any entry without one (saved before beat ids existed): null (unknown)
 */
export function unsafeBeatsOf(state) {
    const list = Array.isArray(state?.sandbox) ? state.sandbox : [];
    if (!list.length) return [];
    return list.every((r) => isObj(r) && isStr(r.beat)) ? list.map((r) => r.beat) : null;
}

/** Whether the play stage landed: the block's landedGlobal is true. False without a block or a global. */
export function playLanded(episode, globals) {
    const name = isObj(episode?.play) ? episode.play.landedGlobal : null;
    return isStr(name) && isObj(globals) && globals[name] === true;
}

/** Whether the guess stage landed: the block's landedGlobal is true. False without a block or a global. */
export function guessLanded(episode, globals) {
    const name = isObj(episode?.guess) ? episode.guess.landedGlobal : null;
    return isStr(name) && isObj(globals) && globals[name] === true;
}

/**
 * The consequence beats (ENG-04), cleaned: [{ id, situation, options: [{ id, label, safe, approvedRoute }] }].
 * A beat without an id, or an option without an id, is dropped. Empty when `episode.mistake` is absent.
 */
export function mistakeBeats(episode) {
    const beats = isObj(episode?.mistake) && Array.isArray(episode.mistake.beats) ? episode.mistake.beats : [];
    return beats.filter((b) => isObj(b) && isStr(b.id)).map((b) => ({
        id: b.id,
        // ca20 E3: a beat played in the world names the global its chosen option id is written to
        ...(isObj(b.world) && isStr(b.world.optionGlobal) ? { optionGlobal: b.world.optionGlobal } : {}),
        // opt-in: a boolean global that stands for one option while the option global holds no option id
        ...(isObj(b.world) && isStr(b.world.fallbackGlobal) && isStr(b.world.fallbackOption)
            ? { fallbackGlobal: b.world.fallbackGlobal, fallbackOption: b.world.fallbackOption } : {}),
        situation: isStr(b.situation) ? b.situation : '',
        options: (Array.isArray(b.options) ? b.options : []).filter((o) => isObj(o) && isStr(o.id)).map((o) => ({
            id: o.id, label: isStr(o.label) ? o.label : o.id, safe: o.safe === true, approvedRoute: o.approvedRoute === true,
            // not a choice the learner made: the beat ran out (ca20's unfinished call)
            ...(o.unfinished === true ? { unfinished: true } : {}),
            // per-beat reveal (ca19): how shut the door is, and why. Default mark follows `safe`.
            mark: MARKS.includes(o.mark) ? o.mark : (o.safe === true ? 'shut' : 'open'),
            why: isStr(o.why) ? o.why : ''
        }))
    }));
}

const MARKS = Object.freeze(['shut', 'partly', 'open']);

/** Whether the episode's sandbox shows a mark and a reason after each beat (mistake.reveal "perBeat"). */
export function revealOn(episode) {
    return isObj(episode?.mistake) && episode.mistake.reveal === 'perBeat';
}

/**
 * Marks of the unsafe sandbox picks, read only from the saved recap (state.sandbox, which survives the
 * flip): { <beatId>: 'open' | 'partly' }. Null when an entry has no beat id or no option label matches;
 * {} when no sandbox key. Nothing new is written to state.
 */
export function sandboxMarksOf(episode, state) {
    const list = Array.isArray(state?.sandbox) ? state.sandbox : [];
    const beats = mistakeBeats(episode);
    const out = {};
    for (const r of list) {
        if (!isObj(r) || !isStr(r.beat)) return null;
        const beat = beats.find((b) => b.id === r.beat);
        const opt = beat ? beat.options.find((o) => o.label === r.chosen) : null;
        if (!opt) return null;
        if (opt.mark !== 'shut') out[beat.id] = opt.mark;
    }
    return out;
}

/** { shut, partly, open, total } from the saved recap, or null (marks unreadable, or no reveal). */
export function sandboxTallyOf(episode, state) {
    if (!revealOn(episode)) return null;
    const marks = sandboxMarksOf(episode, state);
    if (!marks) return null;
    const beats = mistakeBeats(episode).filter((b) => !b.optionGlobal);
    const t = { shut: 0, partly: 0, open: 0, total: beats.length };
    for (const b of beats) t[marks[b.id] || 'shut']++;
    return t;
}

/**
 * ca20 E3: the choices of the beats played in the world (a beat with world.optionGlobal):
 * { <beatId>: <optionId> }, read from each option global. A value that is not one of the beat's
 * option ids reads as unplayed and is left out.
 */
export function worldChoices(episode, globals) {
    const g = isObj(globals) ? globals : {};
    const out = {};
    for (const beat of mistakeBeats(episode)) {
        if (!beat.optionGlobal) continue;
        const v = g[beat.optionGlobal];
        if (isStr(v) && beat.options.some((o) => o.id === v)) out[beat.id] = v;
    }
    return out;
}

/**
 * For the montage card only, never saved: a world beat with no choice whose fallbackGlobal is
 * true shows its fallbackOption.
 */
function cardFallbacks(episode, globals, chosen) {
    const out = {};
    for (const b of mistakeBeats(episode)) {
        if (b.fallbackGlobal && !chosen[b.id] && globals?.[b.fallbackGlobal] === true
            && b.options.some((o) => o.id === b.fallbackOption)) out[b.id] = b.fallbackOption;
    }
    return out;
}

/** The world beats' wrong choices as recap entries, for the debrief; at most five. */
export function worldSandboxRecap(episode, globals) {
    return sandboxRecap(episode, worldChoices(episode, globals)).slice(0, 5);
}

/**
 * The montage beats that come from the world (strings.flipMontageWorld), after the card beats:
 * [{ id, situation, condition?, options: [{ id, safe, condition, line }] }]. An entry whose own
 * condition does not hold is skipped before its options are read; otherwise the first option
 * whose condition holds is shown; none holding skips the entry. The evaluator is passed in
 * (the runner gives evaluateActionCondition), so this module imports nothing; without globals
 * and an evaluator there are no world beats. A malformed condition fails closed (the evaluator
 * returns false). An entry id that clashes with a card beat id or an earlier entry is dropped,
 * because `lines` is keyed by id. Reads only.
 */
function worldMontageBeats(episode, globals, evaluate, takenIds = []) {
    const entries = episode?.strings?.flipMontageWorld;
    if (!Array.isArray(entries) || !isObj(globals) || typeof evaluate !== 'function') return [];
    const holds = (c) => {
        try { return isStr(c) && evaluate(c, globals) === true; } catch { return false; }
    };
    const seen = new Set(takenIds);
    const out = [];
    for (const e of entries) {
        if (!isObj(e) || !isStr(e.id) || seen.has(e.id)) continue;
        if (e.condition !== undefined && e.condition !== null && !holds(e.condition)) continue;
        const opt = (Array.isArray(e.options) ? e.options : []).find((o) => isObj(o) && isStr(o.id) && holds(o.condition));
        if (!opt) continue;
        seen.add(e.id);
        out.push({
            id: e.id, situation: isStr(e.situation) ? e.situation : '',
            optionId: opt.id, taken: false, safe: opt.safe === true, line: isStr(opt.line) ? opt.line : ''
        });
    }
    return out;
}

/**
 * A montage card shows what happened, not the question the learner already answered: the beat's
 * situation without its closing question sentence(s) ("... Where do you work on it?" -> "..."). A
 * situation that is only a question, or has no question, stays as authored.
 */
export function montageSituation(situation) {
    if (!isStr(situation)) return '';
    const sentences = situation.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g) || [situation];
    let end = sentences.length;
    while (end > 0 && /\?\s*$/.test(sentences[end - 1])) end--;
    if (end === 0 || end === sentences.length) return situation;
    // The split skips what it cannot match (a stop inside "3.5 GB" or "www.example.com", a quote
    // after a "?"), so the pieces must rejoin to the whole text or the situation is left as authored.
    if (sentences.join('') !== situation) return situation;
    return sentences.slice(0, end).join('').trim();
}

/**
 * What the montage flip shows (ENG-04). One entry per beat, in the authored order, with the line
 * from strings.flipMontageByChoice[beatId][optionId] for the option the learner took; when that
 * option has no line (or the beat was not taken) the beat's unsafe option's line stands in, so a
 * careful learner still sees the cost. `taken` is true when the option shown is the one the learner took.
 *   { montage: true, flipBeat, beats: [{ id, situation, optionId, taken, safe, line, unplayed? }], lines: { <beatId>: line } }
 */
export function montageProps(episode, choices = null, third = null) {
    // The third argument is either a bare globals object (ca20 callers) or { globals, evaluate }
    // (ca16 callers, which also evaluate flipMontageWorld conditions).
    const optionsForm = isObj(third) && (typeof third.evaluate === 'function' || isObj(third.globals));
    const globals = optionsForm ? (isObj(third.globals) ? third.globals : null) : (isObj(third) ? third : null);
    const evaluate = optionsForm && typeof third.evaluate === 'function' ? third.evaluate : null;
    const byChoice = isObj(episode?.strings?.flipMontageByChoice) ? episode.strings.flipMontageByChoice : {};
    const unplayedBy = episode?.strings?.flipMontageUnplayed;
    const world = worldChoices(episode, globals);
    const picked = { ...(isObj(choices) ? choices : {}), ...world, ...cardFallbacks(episode, globals, world) };
    const beats = mistakeBeats(episode).map((beat) => {
        const lines = isObj(byChoice[beat.id]) ? byChoice[beat.id] : {};
        const own = beat.options.find((o) => o.id === picked[beat.id]);
        const unsafe = beat.options.find((o) => !o.safe) ?? null;
        const useOwn = !!own && isStr(lines[own.id]);
        const shown = useOwn ? own : unsafe;
        // A beat played in the world that the learner never reached says so plainly
        // (strings.flipMontageUnplayed[beatId]) instead of narrating the unsafe stand-in as theirs.
        const unplayedLine = beat.optionGlobal && !own && isObj(unplayedBy) && isStr(unplayedBy[beat.id]) ? unplayedBy[beat.id] : null;
        if (unplayedLine) {
            return { id: beat.id, situation: '', optionId: shown?.id ?? null, taken: false, safe: false, unplayed: true, line: unplayedLine };
        }
        return {
            id: beat.id, situation: montageSituation(beat.situation),
            optionId: shown?.id ?? null, taken: !!own && shown?.id === own.id, safe: shown?.safe === true,
            ...(useOwn && own.unfinished ? { unfinished: true } : {}),
            line: shown && isStr(lines[shown.id]) ? lines[shown.id] : ''
        };
    });
    beats.push(...worldMontageBeats(episode, globals, evaluate, beats.map((b) => b.id)));
    const lines = {};
    for (const b of beats) lines[b.id] = b.line;
    const flipBeat = isObj(episode?.mistake) && isStr(episode.mistake.flipBeat) ? episode.mistake.flipBeat : null;
    return { montage: true, flipBeat, beats, lines };
}

/** Whether the episode's flip is the montage (flip.mode "montage"). */
export const isMontage = (episode) => isObj(episode?.flip) && episode.flip.mode === 'montage';

/**
 * The ids the write stage holds for the flip; never the message text (11 §5.2).
 * templateId is the pretext the learner chose (the part that varies), else the first template.
 */
export function sentFromRecord(rec, targetId = null) {
    if (!isObj(rec)) return null;
    const parts = isObj(rec.templates) ? rec.templates : {};
    const templates = Object.values(parts).filter(isStr);
    return {
        recordId: isStr(rec.id) ? rec.id : null,
        targetId: isStr(rec.targetId) ? rec.targetId : (isStr(targetId) ? targetId : null),
        templateId: isStr(parts.pretext) ? parts.pretext : (templates[0] ?? null),
        blankIds: isObj(rec.slots) ? Object.keys(rec.slots) : []
    };
}

/** What a pretext call's write stage holds for the flip. */
export function sentFromCall(callId, outcome) {
    return cleanSent({ kind: 'call', callId, outcome });
}

/** The pretext call's outcome global (06 N7). */
export const callOutcomeKey = (callId) => `pretext_${callId}_outcome`;

const labelOf = (list, id) => {
    if (!Array.isArray(list) || !isStr(id)) return null;
    const hit = list.find((o) => isObj(o) && o.id === id);
    return hit ? (hit.label ?? hit.text ?? hit.heading ?? null) : null;
};

/**
 * The flip's victim's-seat block (ENG-01, episode.flipAftermath), or null. It shows only when
 * the attack landed: pass `landed: false` for a miss and the block is withheld. The caller adds
 * its own no-message/no-page test (a flip with nothing to replay has no aftermath either).
 */
export function flipAftermathFor(episode, { landed = true } = {}) {
    if (landed === false) return null;
    const block = episode?.flipAftermath;
    return isObj(block) ? block : null;
}

/**
 * The built look-alike page the flip shows (E5), from the builder's record
 * se_landing_pages[<attack.landingPageId>] and the page definition in social.landingPages.
 * Null unless the episode runs a build stage and the record is built.
 *   { url, padlock, heading, fields, button, tells, pageDef, choices }
 * `tells` are the record's page tells (07 tell ids such as domain, formOrigin, hoverMismatch).
 */
export function flipPage(episode, social, globals) {
    const pageId = episode?.attack?.landingPageId;
    if (!isStr(pageId) || !stagesFor(episode).includes('build')) return null;
    const records = isObj(globals?.se_landing_pages) ? globals.se_landing_pages : {};
    const rec = isObj(records[pageId]) ? records[pageId] : null;
    const builtFlag = globals?.[`landing_${pageId}_built`] === true;
    if (!rec || (rec.built !== true && !builtFlag)) return null;
    const pages = Array.isArray(social?.landingPages) ? social.landingPages : [];
    const def = pages.find((p) => isObj(p) && p.id === pageId) || {};
    const choices = isObj(rec.choices) ? rec.choices : {};
    // Fake-check page (ENG-03b): no look-alike domain, so the host is the authored genuine site
    // (def.check.host), not a chosen domain option. The flip draws it with the builder's renderer
    // (flip-view passes pageDef + choices to renderLandingPage), and the one tell is fake_check_paste.
    if (def.pageType === 'fakeCheck') {
        const check = isObj(def.check) ? def.check : {};
        const chost = checkHostFor(check, isObj(choices.check) ? choices.check.hostId : null);
        if (!chost) return null;
        return {
            url: /^[a-z]+:\/\//i.test(chost) ? chost : `https://${chost}/`,
            padlock: true,
            heading: isStr(check.heading) ? check.heading : '',
            fields: [],
            button: '',
            tells: ['fake_check_paste'],
            hostId: isObj(choices.check) && isStr(choices.check.hostId) ? choices.check.hostId : null,
            pageDef: isStr(def.id) ? def : null,
            choices: { ...choices }
        };
    }
    // Domain options may sit at the page top level or, as the builder authors them, nested under
    // each brand (brands[].domains). Search both, by the chosen option id (E5-3).
    const topMenu = [def.domainMenu, def.domains, def.domainOptions].find(Array.isArray) || [];
    const brandMenu = (Array.isArray(def.brands) ? def.brands : [])
        .flatMap((b) => (isObj(b) && Array.isArray(b.domains) ? b.domains : []));
    const opt = [...topMenu, ...brandMenu].find((o) => isObj(o) && o.id === choices.domainId) || null;
    // The builder writes the option id (e.g. "d_word"), not a domain, to landing_<pageId>_domain,
    // so only trust that global as a host when it actually reads as a domain — otherwise the flip's
    // address bar showed "https://d_word/" (E5-3).
    const fallback = globals?.[`landing_${pageId}_domain`];
    const fallbackHost = isStr(fallback) && fallback.includes('.') ? fallback : '';
    const host = (opt && (opt.browserDomain || opt.domain)) || fallbackHost;
    if (!isStr(host) || !host) return null;
    const url = /^[a-z]+:\/\//i.test(host) ? host : `https://${host}/`;
    const heading = labelOf(def.purposes, choices.purpose) || (isStr(def.title) ? def.title : '');
    const fields = (Array.isArray(choices.fields) ? choices.fields : []).filter(isStr).map((f) => fieldLabel(f, def, { flip: true }));
    const own = Array.isArray(rec.tells) ? rec.tells : (Array.isArray(rec.tellsFound) ? rec.tellsFound : []);
    // The button face is the purpose's `button` (default "Sign in"), as the builder draws it; the
    // purpose label is the page heading, never the button (P4-1: the flip read "Session expired"
    // twice where the builder showed "Sign in again").
    const purpose = (Array.isArray(def.purposes) ? def.purposes : []).find((o) => isObj(o) && o.id === choices.purpose);
    const button = isObj(purpose) && isStr(purpose.button) && purpose.button.trim() ? purpose.button : 'Sign in';
    return {
        url,
        padlock: choices.padlock === true,
        heading: isStr(heading) ? heading : '',
        fields,
        button,
        tells: [...new Set(own.filter(isStr))],
        // The page definition and the learner's choices, so the flip draws the page with the
        // builder's own renderer (logo, button, wording): the page they scored, not a copy (P4-1).
        pageDef: isStr(def.id) ? def : null,
        choices: { ...choices }
    };
}

const spaced = (id) => {
    const t = String(id).replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
    return t.charAt(0).toUpperCase() + t.slice(1);
};

/**
 * The call the flip shows (E3), when the held call landed; null otherwise. It is the call as
 * the helpdesk agent took it, drawn as a triage `call` card:
 *   { callId, outcome, callerId, claims: [{ fact, value }], transcript: [{ who, text }], notes }
 * The transcript is the learner's own lines, rebuilt from the pretext session's log
 * (pretext_<callId>_state: line ids and the card's blanks, never typed text) with each blank
 * filled with the label the learner picked. `claims` are those blanks. `notes` are the call
 * spec's defenderNotes: what would have caught it.
 */
export function flipCall(episode, social, sent, globals = {}, strings = null) {
    if (!isObj(sent) || sent.kind !== 'call' || sent.outcome !== CALL_LANDED) return null;
    const calls = Array.isArray(social?.pretextNpcs) ? social.pretextNpcs : [];
    const spec = calls.find((c) => isObj(c) && c.callId === sent.callId) || {};
    const notes = isObj(spec.defenderNotes) ? Object.values(spec.defenderNotes).filter(isStr) : [];
    const session = isObj(globals?.[`pretext_${sent.callId}_state`]) ? globals[`pretext_${sent.callId}_state`] : {};
    const blanks = isObj(session.blanks) ? session.blanks : {};
    const lines = isObj(spec.lines) ? spec.lines : {};
    const transcript = [];
    // ca03 Part C: a call that answered the same question twice keeps the last answer in order and
    // says so once (strings.flipRepeated). Only when the episode supplies that string; otherwise unchanged.
    const rawLog = Array.isArray(session.log) ? session.log : [];
    const repeatNote = isObj(strings) && isStr(strings.flipRepeated) ? strings.flipRepeated : null;
    let log = rawLog;
    let repeated = false;
    if (repeatNote) {
        const lastAt = new Map();
        rawLog.forEach((row, i) => { if (isObj(row) && isStr(row.id)) lastAt.set(`${row.kind}:${row.id}`, i); });
        log = rawLog.filter((row, i) => !(isObj(row) && isStr(row.id)) || lastAt.get(`${row.kind}:${row.id}`) === i);
        repeated = log.length < rawLog.length;
    }
    if (repeated) transcript.push({ who: 'Note', text: repeatNote });
    for (const row of log) {
        if (!isObj(row) || !isStr(row.id)) continue;
        if (row.kind === 'say' && isObj(lines[row.id]) && isStr(lines[row.id].text)) {
            const map = isObj(lines[row.id].blanks) ? lines[row.id].blanks : {};
            const text = lines[row.id].text.replace(/\{(\w+)\}/g, (m, name) => {
                const fact = isStr(map[name]) ? map[name] : name;
                const b = blanks[fact];
                return isObj(b) && isStr(b.label) ? b.label : (isStr(b?.value) ? b.value : m);
            });
            transcript.push({ who: 'Caller', text });
        } else if (row.kind === 'ask') {
            transcript.push({ who: 'Caller', text: `Asks for: ${spaced(row.id).toLowerCase()}.` });
        }
    }
    const claims = Object.entries(blanks)
        .filter(([, b]) => isObj(b) && (isStr(b.label) || isStr(b.value)))
        .map(([fact, b]) => ({ fact, value: isStr(b.label) ? b.label : b.value }));
    const who = claims.find((c) => c.fact === 'who')?.value;
    return {
        callId: sent.callId,
        outcome: sent.outcome,
        callerId: isStr(who) ? `Says they are ${who}` : 'Caller',
        claims,
        transcript,
        notes
    };
}

/**
 * The sent record the write stage produced. `sentIds` (the mail client's result
 * from P7-G on) wins: its newest id that is a sent record to the target. Without
 * it, the newest sent record to the target in mailState. Null when there is none.
 */
export function findSentRecord(mailState, targetId, sentIds = null) {
    const boxes = isObj(mailState?.mailboxes) ? mailState.mailboxes : {};
    const all = [];
    for (const box of Object.values(boxes)) {
        for (const rec of Array.isArray(box?.messages) ? box.messages : []) {
            if (!isObj(rec) || rec.folder !== 'sent' || rec.seeded === true || rec.kind === 'quickReply' || rec.kind === 'plain') continue;
            if (isStr(targetId) && rec.targetId !== targetId) continue;
            all.push(rec);
        }
    }
    if (Array.isArray(sentIds) && sentIds.length) {
        for (let i = sentIds.length - 1; i >= 0; i--) {
            const hit = all.find((r) => r.id === sentIds[i]);
            if (hit) return hit;
        }
    }
    if (!all.length) return null;
    const time = (r) => (Number.isFinite(r.gameTime) ? r.gameTime : 0);
    return all.reduce((best, r) => (time(r) >= time(best) ? r : best), all[0]);
}

/** The playerSent entry the flip replays: the defend set's own for the target, else a bare one. */
export function flipEntry(episode, set) {
    const target = episode?.attack?.target ?? null;
    const msgs = Array.isArray(set?.messages) ? set.messages : [];
    const own = msgs.find((m) => isObj(m) && m.kind === 'playerSent' && m.targetId === target);
    return own || { id: 'episode_flip', kind: 'playerSent', targetId: target };
}

/**
 * The ctx for recordTriageResult (§2.5). `launchStage` is the triage stage the
 * runner passed (defend.stage); a check records as 'pre' or 'post', anything
 * else as 'episode'.
 */
export function measurementCtx(episode, set, launchStage = null, now = Date.now()) {
    const stage = launchStage || set?.stage;
    return {
        setId: set?.id ?? episode?.defend?.setId ?? null,
        form: set?.id ?? episode?.defend?.setId ?? null,
        stage: stage === 'pre' || stage === 'post' ? stage : 'episode',
        episodeId: episode?.id ?? null,
        variant: variantOf(episode),
        now
    };
}

/** The defend summary kept in the state global: numbers only. */
export function defendSummary(result) {
    return cleanDefend(result) || { percent: 0, reportRate: 0, verifyCount: 0 };
}

// ── deployment settings (aw1, aw4, aw6) ───────────────────────────────────────

/**
 * The generic "how to report" line, shown when the episode's debrief asks for the customer's
 * route (debrief.mondayCard "slot:customer_report_route") and nobody has configured one. It
 * names no real organisation's route: it tells the learner to find out theirs.
 */
export const GENERIC_REPORT_ROUTE = Object.freeze({
    heading: 'How to report here',
    text: 'Find out today how your organisation wants suspicious emails, calls and texts reported: ' +
        'ask your IT or security team, and keep the answer somewhere you can find it. ' +
        'Until you know, tell IT or your manager straight away.'
});
export const REPORT_ROUTE_SLOT = 'slot:customer_report_route';

const MAX_SETTING_TEXT = 600;

/** Plain text, trimmed and capped; anything else ''. */
function settingText(v) {
    return typeof v === 'string' ? v.trim().slice(0, MAX_SETTING_TEXT) : '';
}

/**
 * A string, or { heading?, text, routeName? }: the cleaned { heading, text } (plus routeName when
 * the host sent one, for reportRoute), or null when there is no text.
 */
function textBlock(v) {
    if (typeof v === 'string') return settingText(v) ? { heading: '', text: settingText(v) } : null;
    if (!isObj(v) || !settingText(v.text)) return null;
    const out = { heading: settingText(v.heading), text: settingText(v.text) };
    const routeName = settingText(v.routeName);
    if (routeName) out.routeName = routeName;
    return out;
}

/**
 * The awareness settings an episode reads: `social.awareness` in the scenario
 * ({ reportRoute, ruleOfThumb, teamSize }), with the host page's
 * `window.breakEscapeConfig.awareness` winning key by key, so one deployment can set its
 * organisation's route for every episode without editing the scenarios. Pure.
 */
export function awarenessSettings(social, config) {
    const fromScenario = isObj(social?.awareness) ? social.awareness : {};
    const fromHost = isObj(config?.awareness) ? config.awareness : {};
    const pick = (key) => (fromHost[key] !== undefined && fromHost[key] !== null ? fromHost[key] : fromScenario[key]);
    const size = Number(pick('teamSize'));
    return {
        reportRoute: textBlock(pick('reportRoute')),
        ruleOfThumb: textBlock(pick('ruleOfThumb')),
        teamSize: Number.isInteger(size) && size >= 2 && size <= 100000 ? size : null,
        // Whether the learner sees the score figures. Shown unless the host (or scenario) sets it
        // false; the debrief hides its score lines when this is false (same rule as the result card).
        showResult: pick('showResult') !== false
    };
}

/**
 * aw1: the debrief's "How to report here" box: { heading, text, configured, routeName? }, or null.
 * A configured route always shows. Without one, the generic line shows only when the episode
 * asks for the customer slot (debrief.mondayCard "slot:customer_report_route").
 */
export function reportRouteFor(episode, social, config) {
    const { reportRoute } = awarenessSettings(social, config);
    if (reportRoute) {
        const out = { heading: reportRoute.heading || GENERIC_REPORT_ROUTE.heading, text: reportRoute.text, configured: true };
        if (reportRoute.routeName) out.routeName = reportRoute.routeName;
        return out;
    }
    if (episode?.debrief?.mondayCard === REPORT_ROUTE_SLOT) return { ...GENERIC_REPORT_ROUTE, configured: false };
    return null;
}
