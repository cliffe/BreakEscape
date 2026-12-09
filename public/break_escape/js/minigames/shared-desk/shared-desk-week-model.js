// Shared-desk WEEK model (caepfix ca17 `defend.practice`, "Your week at that desk"). Pure: no DOM.
//
// Five calls arrive in day order, each a staff member's own call. The player sets them in any order and
// nothing is marked until they press Run. A Run plays two visits against the strip; each visit is a short
// run of lines that either goes on (open), ends (stopped), or is held by one habit while another was open
// (passed). The comparison between Runs is by which calls are HELD, never by which option is showing, so
// stepping Tuesday from the portal to the service desk (both hold) is not a change.
//
// Config (the practice block's params, `mode: 'week'`):
//   {
//     mode: 'week',
//     heading?, intro?, ...text strings (DEFAULT_WEEK_TEXT)
//     week:   [{ id, day, name?, prompt, layer?, options: [{ id, label, holds, reply? }] }]
//               `layer` defaults to the call id and is what visits name. `holds` true = the call was held
//               (the safe habit). `reply` is the desk's one line shown at Run when that option is set;
//               only on an option that holds. `result?` is a line for the results' day-by-day list, on any
//               option (what that pick did, including what a slip cost); the list shows `result` then `reply`.
//               `short?` is the pick in a word or two for the day chip (up to MAX_SHORT characters), so the
//               strip reads at a glance; without it the chip says the chipSetLabel text.
//     visits: [{ id, title, intro?, through, needs: [layer | [layer, ...]],
//                lines: [{ layer, open, stopped, passed?, still?: [{ layer, text }] }] }]
//               `needs` is the layers a visit requires slipped, with at most one nested either-or group.
//               Open = the layer was slipped. Stopped = held, and the visit ends. Passed = a group layer
//               that was held while another in the group was slipped. `still` lists what was open behind a
//               stopped line (shown for the listed layers that were slipped).
//     finds:  [{ id, ask, shown, near?, none?, test }]
//               `near` is the line when the run came close, `none` when it did not reach the find at all; both may
//               use {held} and {slips} (this run's counts), so a line says plainly what the run showed. Each is a
//               string, or { zero?, one?, many } to word 0, 1 and several slips differently (many is the fallback).
//               test: { kind: 'oneSlip' } | { kind: 'bothStopped', held: N }
//                   | { kind: 'visitThrough', visit: id, slips: N }
//     minRuns?: 1                            Runs before Carry on shows (default 1: any completed Run)
//     points?: [string]                      the honest points shown after a Run
//   }
// Every string is shown with textContent by the scene. Ticks, runs and the strip live in the scene only;
// the only thing that leaves is `{ finished }`.

const isStr = (v) => typeof v === 'string' && v.length > 0;
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** The longest `short` pick label a day chip can hold at the compact width. */
export const MAX_SHORT = 10;

/** A find's near / none text: a string, or { zero?, one?, many } worded by the run's slip count. Null when neither. */
function cleanCountText(raw) {
    if (isStr(raw)) return raw;
    if (!isObj(raw) || !isStr(raw.many)) return null;
    const out = { many: raw.many };
    if (isStr(raw.zero)) out.zero = raw.zero;
    if (isStr(raw.one)) out.one = raw.one;
    return out;
}

/** Pick the wording for a count (0, 1, several) from a string or { zero?, one?, many }. */
export function countText(text, n) {
    if (!text || typeof text === 'string') return text || null;
    if (n === 0 && text.zero) return text.zero;
    if (n === 1 && text.one) return text.one;
    return text.many;
}

export const DEFAULT_WEEK_TEXT = Object.freeze({
    heading: 'Your week at that desk',
    intro: 'Five calls came up this week. Set each one the way you would have, in any order. Nothing is marked until you run the lunchtimes.',
    unsetLabel: 'Not set',
    chipSetLabel: 'Set',
    chipUnsetLabel: '?',
    stripLabel: 'Your week',
    runLabel: 'Run the lunchtimes',
    runHint: 'Set all five calls to run.',
    carryLabel: 'Carry on',
    rerunLabel: 'Change my answers and run again',
    findShownLabel: 'Found',
    findNotShownLabel: 'Not found yet',
    carryHint: 'Both visitors were stopped. Want to see what one slip changes? Change a call and run again, or carry on.',
    repliesLabel: 'At the desk',
    replyHeldTag: 'Held',
    replySlipTag: 'Slip',
    visitsLabel: 'Two lunchtimes',
    findsLabel: 'Three things to find out',
    pointsLabel: 'What this showed',
    stillLabel: 'Still open behind it:',
    earliestLabel: 'The call that would have stopped it earliest: {day}, {name}.',
    stateOpen: 'Open',
    stateStopped: 'Stopped here',
    statePassed: 'Held, and passed'
});

export const FIND_KINDS = Object.freeze(['oneSlip', 'bothStopped', 'visitThrough']);
export const LINE_STATES = Object.freeze(['open', 'stopped', 'passed']);

function cleanNeeds(raw) {
    if (!Array.isArray(raw)) return null;
    const out = [];
    let groups = 0;
    for (const n of raw) {
        if (isStr(n)) out.push(n);
        else if (Array.isArray(n) && n.length >= 2 && n.every(isStr) && groups === 0) { out.push([...n]); groups++; }
        else return null;
    }
    return out.length ? out : null;
}

function cleanTest(raw) {
    if (!isObj(raw) || !FIND_KINDS.includes(raw.kind)) return null;
    if (raw.kind === 'oneSlip') return { kind: 'oneSlip' };
    if (raw.kind === 'bothStopped') return Number.isInteger(raw.held) && raw.held >= 0 ? { kind: 'bothStopped', held: raw.held } : null;
    return isStr(raw.visit) && Number.isInteger(raw.slips) && raw.slips >= 0 ? { kind: 'visitThrough', visit: raw.visit, slips: raw.slips } : null;
}

/** Clean a raw config. Returns null when it cannot run (no calls, no visits). */
export function cleanWeekConfig(raw) {
    if (!isObj(raw)) return null;
    const seen = new Set();
    const week = [];
    for (const c of Array.isArray(raw.week) ? raw.week : []) {
        if (!isObj(c) || !isStr(c.id) || !isStr(c.day) || !isStr(c.prompt) || seen.has(c.id)) continue;
        const oseen = new Set();
        const options = [];
        for (const o of Array.isArray(c.options) ? c.options : []) {
            if (!isObj(o) || !isStr(o.id) || !isStr(o.label) || oseen.has(o.id) || typeof o.holds !== 'boolean') continue;
            oseen.add(o.id);
            const opt = { id: o.id, label: o.label, holds: o.holds };
            if (o.holds && isStr(o.reply)) opt.reply = o.reply;
            if (isStr(o.result)) opt.result = o.result;
            if (isStr(o.short) && o.short.length <= MAX_SHORT) opt.short = o.short;
            options.push(opt);
        }
        if (options.length < 2) continue;
        seen.add(c.id);
        week.push({ id: c.id, day: c.day, name: isStr(c.name) ? c.name : c.day, prompt: c.prompt, layer: isStr(c.layer) ? c.layer : c.id, options });
    }
    const layers = new Set(week.map((c) => c.layer));
    const vseen = new Set();
    const visits = [];
    for (const v of Array.isArray(raw.visits) ? raw.visits : []) {
        if (!isObj(v) || !isStr(v.id) || !isStr(v.title) || !isStr(v.through) || vseen.has(v.id)) continue;
        const needs = cleanNeeds(v.needs);
        if (!needs || !needs.flat().every((l) => layers.has(l))) continue;
        const lines = [];
        for (const l of Array.isArray(v.lines) ? v.lines : []) {
            if (!isObj(l) || !layers.has(l.layer) || !isStr(l.open) || !isStr(l.stopped)) continue;
            const line = { layer: l.layer, open: l.open, stopped: l.stopped, passed: isStr(l.passed) ? l.passed : null, still: [] };
            for (const s of Array.isArray(l.still) ? l.still : []) if (isObj(s) && layers.has(s.layer) && isStr(s.text)) line.still.push({ layer: s.layer, text: s.text });
            lines.push(line);
        }
        if (!lines.length) continue;
        vseen.add(v.id);
        visits.push({ id: v.id, title: v.title, intro: isStr(v.intro) ? v.intro : null, through: v.through, needs, lines });
    }
    if (!week.length || !visits.length) return null;
    const finds = [];
    const fseen = new Set();
    for (const f of Array.isArray(raw.finds) ? raw.finds : []) {
        if (!isObj(f) || !isStr(f.id) || !isStr(f.ask) || !isStr(f.shown) || fseen.has(f.id)) continue;
        const test = cleanTest(f.test);
        if (!test || (test.kind === 'visitThrough' && !vseen.has(test.visit))) continue;
        fseen.add(f.id);
        finds.push({ id: f.id, ask: f.ask, shown: f.shown, near: cleanCountText(f.near), none: cleanCountText(f.none), test });
    }
    const text = {};
    for (const k of Object.keys(DEFAULT_WEEK_TEXT)) text[k] = isStr(raw[k]) ? raw[k] : DEFAULT_WEEK_TEXT[k];
    const points = (Array.isArray(raw.points) ? raw.points : []).filter(isStr);
    const minRuns = Number.isInteger(raw.minRuns) && raw.minRuns >= 1 ? raw.minRuns : 1;
    return { text, week, visits, finds, points, minRuns };
}

// ── the rule (pure, over a set of slipped layers) ─────────────────────────────────

const callOf = (cfg, callId) => cfg.week.find((c) => c.id === callId) || null;
const layerOfCall = (cfg, callId) => callOf(cfg, callId)?.layer || null;

/** Whether a visit gets through: every plain need slipped and, for the group, at least one member. */
export function visitGetsThrough(visit, slipped) {
    return visit.needs.every((n) => (Array.isArray(n) ? n.some((l) => slipped.has(l)) : slipped.has(n)));
}

/** Walk a visit's lines against the slipped layers. Rows are open/stopped/passed; a stopped row ends the walk. */
export function evalVisit(cfg, visit, slipped) {
    const group = visit.needs.find(Array.isArray) || [];
    const rows = [];
    let through = true;
    for (let i = 0; i < visit.lines.length; i++) {
        const line = visit.lines[i];
        const isSlipped = slipped.has(line.layer);
        if (isSlipped || !(visit.needs.flat().includes(line.layer))) {
            rows.push({ layer: line.layer, state: 'open', text: line.open, still: [] });
            continue;
        }
        if (group.includes(line.layer) && group.some((l) => slipped.has(l)) && line.passed) {
            rows.push({ layer: line.layer, state: 'passed', text: line.passed, still: [] });
            continue;
        }
        const still = [];
        for (const s of line.still) if (slipped.has(s.layer)) still.push(s.text);
        rows.push({ layer: line.layer, state: 'stopped', text: line.stopped, still });
        through = false;
        break;
    }
    // The visit as a whole must agree with the needs rule (a config whose lines do not cover its needs is a validator error).
    through = through && visitGetsThrough(visit, slipped);
    let earliest = null;
    if (through) {
        for (const line of visit.lines) {
            const without = new Set(slipped);
            without.delete(line.layer);
            if (!visitGetsThrough(visit, without)) { earliest = line.layer; break; }
        }
    }
    return { id: visit.id, title: visit.title, intro: visit.intro, through, rows, earliestLayer: earliest, throughText: visit.through };
}

/** Which of a find's outcome a run reaches: 'tick', 'near' or null. */
export function evalFind(find, run) {
    const t = find.test;
    if (t.kind === 'oneSlip') return run.slips === 1 ? 'tick' : null;
    if (t.kind === 'bothStopped') {
        if (!run.visits.every((v) => !v.through)) return null;
        return run.held === t.held ? 'tick' : 'near';
    }
    const v = run.visits.find((x) => x.id === t.visit);
    if (!v || !v.through) return null;
    return run.slips === t.slips ? 'tick' : 'near';
}

/** The summary of one set of held layers: slipped set, per-visit outcome and counts. Used by Run and the validator tests. */
export function playStrip(cfg, heldLayers) {
    const held = new Set(heldLayers);
    const layers = cfg.week.map((c) => c.layer);
    const slipped = new Set(layers.filter((l) => !held.has(l)));
    const visits = cfg.visits.map((v) => evalVisit(cfg, v, slipped));
    return { held: layers.length - slipped.size, slips: slipped.size, slipped, visits };
}

/** Every set of held layers (2^n), as arrays of layer ids. */
export function allHeldSets(cfg) {
    const layers = cfg.week.map((c) => c.layer);
    const out = [];
    for (let m = 0; m < (1 << layers.length); m++) out.push(layers.filter((_, i) => (m >> i) & 1));
    return out;
}

/** How many sets of held calls satisfy a find (counted by held calls, not tile states). */
export function findFits(cfg, find) {
    return allHeldSets(cfg).filter((h) => evalFind(find, playStrip(cfg, h)) === 'tick').length;
}

/** The design invariants the validator enforces, computed from the data. */
export function weekInvariants(cfg) {
    const sets = allHeldSets(cfg).map((h) => ({ h, play: playStrip(cfg, h) }));
    const layers = cfg.week.map((c) => c.layer);
    const noneThrough = (p) => p.visits.every((v) => !v.through);
    return {
        sets: sets.length,
        noSingleHoldStopsAll: layers.every((l) => !noneThrough(playStrip(cfg, [l]))),
        noSingleSlipThrough: layers.every((l) => playStrip(cfg, layers.filter((x) => x !== l)).visits.every((v) => !v.through)),
        someStripStopsAll: sets.some((s) => noneThrough(s.play)),
        stoppingPairs: sets.filter((s) => s.h.length === 2 && noneThrough(s.play)).map((s) => s.h),
        slipsToGetThrough: Object.fromEntries(cfg.visits.map((v) => [v.id, Math.min(...sets.filter((s) => s.play.visits.find((x) => x.id === v.id).through).map((s) => s.play.slips))]))
    };
}

// ── the state: strip, runs, ticks ──────────────────────────────────────────────────

/** A fresh week. The strip is empty; Monday is first. */
export function createWeekState(cfg) {
    return { cfg, strip: {}, runs: [], ticks: {}, last: null };
}

export function optionOf(state, callId) {
    const c = callOf(state.cfg, callId);
    return c?.options.find((o) => o.id === state.strip[callId]) || null;
}

/** Set a call's option. Null for an unknown call or option. */
export function setOption(state, callId, optionId) {
    const c = callOf(state.cfg, callId);
    if (!c || !c.options.some((o) => o.id === optionId)) return null;
    state.strip[callId] = optionId;
    return optionOf(state, callId);
}

/** Press a tile: step a call to its next option (the first when unset). */
export function stepOption(state, callId) {
    const c = callOf(state.cfg, callId);
    if (!c) return null;
    const i = c.options.findIndex((o) => o.id === state.strip[callId]);
    return setOption(state, callId, c.options[(i + 1) % c.options.length].id);
}

export function allSet(state) {
    return state.cfg.week.every((c) => !!optionOf(state, c.id));
}

/** The calls held by the strip as it stands, as call ids in day order. */
export function heldCalls(state) {
    return state.cfg.week.filter((c) => optionOf(state, c.id)?.holds).map((c) => c.id);
}

/** A comparable key: the held calls only, so two options that hold the same call compare equal. */
export function heldKey(state) {
    return heldCalls(state).join('|');
}

/** Whether a call whose option is set holds. */
export function isHeld(state, callId) {
    return !!optionOf(state, callId)?.holds;
}

/**
 * Run the lunchtimes. Null until all five calls are set. The run is recorded, finds tick for good,
 * and the result carries what the scene shows: desk replies, the two visits, each find's state.
 */
export function runWeek(state) {
    if (!allSet(state)) return null;
    const cfg = state.cfg;
    const heldIds = heldCalls(state);
    const heldLayers = heldIds.map((id) => layerOfCall(cfg, id));
    const play = playStrip(cfg, heldLayers);
    const replies = [];
    for (const c of cfg.week) {
        const o = optionOf(state, c.id);
        // one line per day for every pick: what it did (`result`) and, for a held call, the desk's reply
        const text = [o?.result, o?.holds ? o.reply : null].filter(Boolean).join(' ');
        if (text) replies.push({ day: c.day, text, held: !!o.holds });
    }
    const visits = play.visits.map((v) => ({ ...v, earliest: v.earliestLayer ? earliestCall(cfg, v.earliestLayer) : null }));
    const key = heldKey(state);
    const finds = cfg.finds.map((f) => {
        const r = evalFind(f, play);
        if (r === 'tick') state.ticks[f.id] = true;
        return { id: f.id, outcome: r, ticked: state.ticks[f.id] === true };
    });
    state.runs.push({ key, strip: { ...state.strip } });
    const result = {
        runNo: state.runs.length, key, held: play.held, slips: play.slips, replies, visits, finds,
        changed: state.runs.length > 1 && key !== state.runs[0].key
    };
    state.last = result;
    return result;
}

function earliestCall(cfg, layer) {
    const c = cfg.week.find((x) => x.layer === layer);
    return c ? { id: c.id, day: c.day, name: c.name } : null;
}

/**
 * Carry on shows after `minRuns` Runs (default 1), whatever was held: seeing what a slip does is an
 * invitation (see `offerComparison`), never a gate. The first Run stays the one the debrief records.
 */
export function canCarryOn(state) {
    return state.runs.length >= state.cfg.minRuns;
}

/** True when the latest Run held all five calls and stopped every visit: the learner is invited to try a slip. */
export function offerComparison(state) {
    const last = state.last;
    return !!last && last.slips === 0 && last.visits.length > 0 && last.visits.every((v) => !v.through);
}

/** The carry hint, worded for the number of visits ("Both visitors" only fits two). */
export function carryHintFor(state) {
    const hint = state.cfg.text.carryHint;
    const n = state.last ? state.last.visits.length : state.cfg.visits.length;
    if (n === 2 || !hint.startsWith('Both visitors were')) return hint;
    const lead = n === 1 ? 'The visitor was' : `All ${n} visitors were`;
    return lead + hint.slice('Both visitors were'.length);
}

/** The result a closed week reports: finished only when Carry on was pressed. */
export function weekResult(state, finished) {
    return { finished: finished === true && canCarryOn(state) };
}
