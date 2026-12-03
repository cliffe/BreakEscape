// The deduction board's data, worked out from the public `social.deduction` view, the case view and the
// runtime's globals (deduction plan §6.2, §6.3). Pure: no DOM, no writes. The board calls
// buildDeductionModel() on every open and draws what it returns; the debrief calls buildDebriefModel()
// once the case is disclosed; the retry panel calls buildRetryModel().
//
// Held cells are all the board model reads: it never calls truth, grade, gradeVerdict, settlingFacts or
// deciders, so nothing in it can show the answer before the server discloses it (invariant 10). The
// debrief model runs on the reveal-merged cells and does call them.
//
// Every string comes from `deductionStrings(deduction.strings)` (systems/deduction-strings.js) or is
// authored data. The model never prints a raw id: a name comes from `social.people`, a clue or cell
// from its `label`, a place from a route's authored `place`.
//
// Reveal shape this reads (`social.deduction.reveal`, sent at disclosure, §5.14):
//   { suspects: { <s>: { outcome, decided, deciders: [fact], settling: [fact], byCount: [{ clue, how }] } },
//     notes: [{ suspect, condition?, text }], favours: { <s>: { debriefLine } | 'text' },
//     closingLine }
// Closed routes (`closedBy` globals) and destroyed cells are judged on the CURRENT globals, not on a
// snapshot taken at close: a route that closed after the call reads as closed (plan §6.2).
// `social.intelFacts` then holds every cell entry with its `deduction.routes` and `place`.

import * as D from '../../systems/social-deduction.js';
import { deductionStrings, fillString, kindWord, nudgeHowLine, possessive } from '../../systems/deduction-strings.js';
import { evaluateActionCondition } from '../../utils/global-condition.js';

const cap = (s) => (typeof s === 'string' && s ? s[0].toUpperCase() + s.slice(1) : '');
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const keyOf = (rule) => Object.keys(rule)[0];
const joinList = (list) => list.join(', ');
// P10 wording: a profile list reads "A and B", or "A, B and C"
const andList = (list) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}` : list.join(''));
const DEFAULT_STRICT = deductionStrings({}).stakesStrict;

function readValue(raw) {
    if (typeof raw === 'string') {
        try { return JSON.parse(raw); } catch (e) { return null; }
    }
    return raw;
}

function peopleOf(social) {
    const map = {};
    for (const p of Array.isArray(social?.people) ? social.people : []) if (p && p.id) map[p.id] = p;
    return map;
}

function suspectInfo(ded, people) {
    const out = {};
    (ded.suspects || []).forEach((id, i) => {
        const p = people[id] || {};
        out[id] = { id, name: p.name || `Suspect ${i + 1}`, role: p.role || '' };
    });
    return out;
}

function nounsOf(ded) {
    const v = ded.verdictNoun || {};
    return { guilty: v.guilty || '', clear: v.clear || '' };
}

function readMark(globals, s) {
    const m = readValue(globals[`ded_mark:${s}`]);
    if (!isObj(m) || (m.mark !== 'guilty' && m.mark !== 'clear')) return null;
    return { mark: m.mark, profile: typeof m.profile === 'string' ? m.profile : null, because: Array.isArray(m.because) ? m.because.filter((f) => typeof f === 'string') : [] };
}

const isFaded = (globals, fact) => globals[`ded_faded:${fact}`] === true || globals[`deduction_faded_${fact}`] === true;

function stakesLine(ded, S, hideScore) {
    const st = ded.stakes || {};
    if (st.disclosure === 'hidden') return S.stakesHidden;
    let line;
    if (st.rigidity === 'strict') line = st.retry === 1 ? DEFAULT_STRICT : S.stakesStrict;
    else if (st.rigidity === 'costly') line = S.stakesCostly;
    else line = S.stakesLight;
    if (st.scoreLine === true && !hideScore) line += S.stakesScoreSuffix;
    return line;
}

function profilesView(ded, S) {
    return (ded.profiles || []).map((p) => {
        let parts = null;
        if (p.parts && Array.isArray(p.parts.items) && p.parts.items.length) {
            const any = p.parts.join === 'any';
            const lead = any ? fillString(p.parts.items.length === 2 ? S.partsAnyTwo : S.partsAnyMany, { Label: p.label }) : null;
            parts = { join: any ? 'any' : 'all', items: p.parts.items.slice(), lead, joiner: any ? S.partsOr : S.partsAnd };
        }
        return { id: p.id, label: p.label, text: p.text, parts };
    });
}

function whoseText(S, hiddenBy) {
    if (hiddenBy.length === 1) {
        const [{ name, n }] = hiddenBy;
        if (n === 1) return possessive(name);
        return fillString(n === 2 ? S.remainingBoth : S.remainingAll, { name: possessive(name) });
    }
    const parts = hiddenBy.map(({ name, n }) => `${n} ${possessive(name)}`);
    return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

/**
 * The board. social: the public view ({ deduction, intelFacts, people }); globals: the runtime's globals;
 * caseView: the server's client view ({ verdicts, closed, retry, disclosed, finished, favours, outcomes }).
 * options: allowSubmit (the board was opened to make the final call), hideScore (the host hides results).
 */
/** True when two labels read the same, so the profile need not repeat the verdict word in brackets. */
function sameWord(a, b) { return String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase(); }

export function buildDeductionModel(social, globals, caseView, { allowSubmit = false, hideScore = false } = {}) {
    const g = globals || {};
    const cv = caseView || {};
    const ded = social.deduction;
    const intel = social.intelFacts || {};
    const S = deductionStrings(ded.strings);
    const nouns = nounsOf(ded);
    const info = suspectInfo(ded, peopleOf(social));
    const clues = ded.clues || {};
    const slots = Array.isArray(ded.slots) ? ded.slots : [];
    const verdictsCfg = ded.verdicts || {};
    const allowed = Array.isArray(verdictsCfg.allowed) ? verdictsCfg.allowed : [];
    const closed = cv.closed === true;
    const nudgeOn = ded.nudge === true;
    // R3-1.2: "summary" shows one nameless line instead of per-card nudges; R3-1.1: "grid" counts show pips and found names only
    // FUN_AUDIT item 1(c): a mission that sets nothing gets the leak-free forms (summary nudge, grid counts); "list" and true are opt-in
    const nudgeSummaryOn = ded.nudge === 'summary' || ded.nudge === undefined || ded.nudge === null;
    const gridCounts = ded.countsView !== 'list';
    // showMarked (boolean or global condition, absent = true): whether the board draws the marked star (markedLabel).
    // View only: the solver, markedAtLeast and the debrief still read the clue's marked. A closed board always shows it.
    const starOn = closed || ded.showMarked === undefined || ded.showMarked === null || ded.showMarked === true
        || (typeof ded.showMarked === 'string' && evaluateActionCondition(ded.showMarked, g));

    const held = new Set(D.heldFromGlobals(g, intel));
    const evals = D.evaluateAll(held, ded, intel);
    const cellList = D.cellsOf(ded, intel);
    const heldCells = cellList.filter((c) => held.has(c.fact));

    const recovered = cellList.filter((c) => held.has(c.fact) && isFaded(g, c.fact)).map((c) => c.fact);
    const faded = cellList.filter((c) => isFaded(g, c.fact)).map((c) => c.fact);
    const recoveredSet = new Set(recovered);
    const slotLabel = Object.fromEntries(slots.map((y) => [y.id, y.label || '']));

    const progress = { found: heldCells.length, total: cellList.length };
    progress.line = fillString(progress.total === 1 ? S.progressOne : S.progressMany, { n: progress.found, total: progress.total });

    // counts, grouped by slot, then in clues order
    const counts = [];
    for (const y of slots) {
        for (const [c, def] of Object.entries(clues)) {
            if (def.slot !== y.id) continue;
            const foundOn = [];
            let found = 0;
            for (const s of ded.suspects) {
                if (heldCells.some((cell) => cell.suspect === s && cell.clue === c)) { found += 1; foundOn.push(info[s].name); }
            }
            const base = typeof def.countLine === 'string' && def.countLine ? def.countLine : fillString(S.countLine, { Label: cap(def.label || ''), n: def.count });
            const tail = foundOn.length === 0 ? S.countNone : fillString(found >= def.count ? S.countFoundAll : S.countFound, { names: joinList(foundOn) });
            const row = { clue: c, slot: y.id, slotLabel: y.label || '', label: def.label || '', line: `${base} ${tail}`, count: def.count, found, foundOn };
            if (gridCounts) row.pips = Array.from({ length: Math.max(0, Number(def.count) || 0) }, (_, i) => i < found);
            counts.push(row);
        }
    }

    // what is left, per slot
    const remainingBySlot = [];
    for (const y of gridCounts ? [] : slots) {
        const hiddenBy = [];
        for (const s of ded.suspects) {
            const n = cellList.filter((c) => c.suspect === s && c.slot === y.id && !held.has(c.fact) && !isFaded(g, c.fact)).length;
            if (n > 0) hiddenBy.push({ name: info[s].name, n });
        }
        const hidden = hiddenBy.reduce((a, b) => a + b.n, 0);
        if (hidden === 0) continue;
        const unseen = [];
        for (const row of counts) {
            if (row.slot !== y.id) continue;
            const left = row.count - row.found;
            if (left > 0) unseen.push({ label: row.label, n: left, text: row.count === 1 ? row.label : `${left} ${row.label}` });
        }
        let line = fillString(hidden === 1 ? S.remainingLineOne : S.remainingLine, { n: hidden, whose: whoseText(S, hiddenBy), clues: joinList(unseen.map((u) => u.text)) });
        if (!unseen.length) line = line.replace(' Not yet found: .', '');
        remainingBySlot.push({ slot: y.id, hidden, hiddenBy, unseen: unseen.map(({ label, n }) => ({ label, n })), line });
    }

    const stakes = { line: stakesLine(ded, S, hideScore), briefText: (ded.stakes || {}).disclosure === 'hidden' ? null : ((ded.stakes || {}).briefText || null) };

    const profileLabel = Object.fromEntries((ded.profiles || []).map((p) => [p.id, p.label]));
    const profiles = profilesView(ded, S);

    const suspects = ded.suspects.map((s) => {
        const verdict = isObj(cv.verdicts) && cv.verdicts[s] ? { value: cv.verdicts[s].value, kind: cv.verdicts[s].kind } : null;
        const saved = readMark(g, s);
        const locked = verdict !== null;
        const mark = locked ? (verdict.value === 'guilty' ? 'guilty' : 'clear') : (saved ? saved.mark : 'undecided');
        const profile = mark === 'guilty' && saved && saved.mark === 'guilty' ? saved.profile : null;
        const because = mark === 'clear' && saved && saved.mark === 'clear' ? saved.because : [];
        const own = cellList.filter((c) => c.suspect === s);
        const cellsBySlot = slots.map((y) => ({
            id: y.id,
            label: y.label || '',
            cells: own.filter((c) => c.slot === y.id).map((c) => {
                const isHeld = held.has(c.fact);
                const fadedNow = isFaded(g, c.fact);
                if (!isHeld) {
                    const state = fadedNow ? 'destroyed' : 'hidden';
                    const text = fadedNow ? S.cellDestroyed : S.cellHidden;
                    return { fact: c.fact, state, clue: null, label: null, marked: null, recovered: false, isNew: false, text, aria: `${y.label || ''}: ${text}` };
                }
                const def = clues[c.clue] || {};
                const label = (intel[c.fact] && intel[c.fact].label) || def.label || '';
                const rec = recoveredSet.has(c.fact);
                return {
                    fact: c.fact, state: 'shown', clue: c.clue, label, marked: starOn && c.marked === true, recovered: rec, isNew: g[`ded_seen:${c.fact}`] !== true,
                    text: rec ? fillString(S.cellRecovered, { label }) : label,
                    aria: rec ? fillString(S.cellRecoveredAria, { 'slot label': y.label || '', label }) : `${y.label || ''}: ${label}`
                };
            })
        }));
        const foundN = own.filter((c) => held.has(c.fact)).length;
        const destroyedN = own.filter((c) => !held.has(c.fact) && isFaded(g, c.fact)).length;
        const ev = evals[s];
        const decidable = ev.status !== D.STATUS.OPEN;
        const nudge = decidable && nudgeOn && !locked && !closed;
        const nudgeHow = nudge ? ev.decidedBy : null;
        const howLine = nudge ? nudgeHowLine(S, ev, ded.clues) : null;
        const nudgeLines = nudge ? [fillString(S.nudge, { name: info[s].name }), howLine].filter(Boolean) : [];
        const name = info[s].name;
        const noun = mark === 'guilty' ? nouns.guilty : mark === 'clear' ? nouns.clear : '';
        let lockedText = null;
        let verdictLine = null;
        if (verdict) {
            const none = verdict.kind === 'none';
            // EP1: a verdict recorded by starting a fight says so, not "knocked out"
            const word = verdict.kind === 'ko' && readValue(g[`ded_fight:${s}`]) === true ? S.kindFight : kindWord(S, verdict.kind);
            lockedText = none ? S.lockedNone : fillString(S.lockedMark, { noun, 'kind word': word });
            verdictLine = none ? S.notNamed : fillString(S.verdictLine, { noun, 'kind word': word });
        }
        const confirmations = {
            guilty: Object.fromEntries((ded.profiles || []).map((p) => [p.id, (sameWord(p.label, nouns.guilty) ? fillString(S.confirmClear, { name, noun: nouns.guilty }) : fillString(S.confirmGuilty, { name, noun: nouns.guilty, 'profile label': p.label }))])),
            clear: fillString(S.confirmClear, { name, noun: nouns.clear }),
            undecided: fillString(S.confirmUndecided, { name })
        };
        const outcome = isObj(cv.outcomes) && cv.outcomes[s] ? cv.outcomes[s] : null;
        return {
            id: s, name, role: info[s].role,
            slots: cellsBySlot,
            found: foundN, total: own.length, destroyed: destroyedN,
            progressLine: fillString(own.length === 1 ? S.progressOne : S.progressMany, { n: foundN, total: own.length }) + '.' + (destroyedN > 0 ? fillString(S.cardDestroyed, { k: destroyedN }) : ''),
            mark, profile, because, locked, verdict, lockedText, verdictLine, confirmations,
            outcome,
            decidable, nudge, nudgeHow, nudgeLines
        };
    });

    // R3-1.2 (m1's guards): one line counting only unmarked decidable suspects; hidden at 0 and while fewer than
    // two cards hold any found clue, and while fewer than two cards are unmarked and unlocked (the one left
    // would be named by elimination), so it can never point at one card.
    const cardsWithClue = suspects.filter((x) => x.found > 0).length;
    const settleN = suspects.filter((x) => x.decidable && x.mark === 'undecided' && !x.locked).length;
    const unmarkedN = suspects.filter((x) => x.mark === 'undecided' && !x.locked).length;
    const nudgeSummary = nudgeSummaryOn && !closed && settleN > 0 && cardsWithClue >= 2 && unmarkedN >= 2 ? fillString(S.nudgeSummary, { n: settleN }) : null;

    const allVerdicts = suspects.every((x) => x.verdict);
    const footerLine = closed ? null : (allVerdicts ? (ded.closeHint || S.closeHint) : (ded.closeRoute || null));
    const clearsByDefault = !allowed.includes('trust') && !allowed.includes('final');

    const fc = verdictsCfg.finalCall || {};
    const canSubmit = allowSubmit === true && verdictsCfg.when === 'final' && allowed.includes('final') && !closed && (fc.requireGlobal ? g[fc.requireGlobal] === true : true);
    const undecided = suspects.filter((x) => x.mark === 'undecided').map((x) => x.name);
    const submitBlockedBy = canSubmit && fc.requiresAll === true && undecided.length ? undecided : null;
    let finalPanel = null;
    if (canSubmit) {
        const guessing = suspects.filter((x) => x.mark !== 'undecided' && !x.decidable).map((x) => x.name);
        finalPanel = {
            rows: suspects.map((x) => ({
                name: x.name,
                text: x.mark === 'undecided' ? S.markUndecided : `${x.mark === 'guilty' ? nouns.guilty : nouns.clear}${x.profile && profileLabel[x.profile] && !(x.mark === 'guilty' && sameWord(profileLabel[x.profile], nouns.guilty)) ? ` (${profileLabel[x.profile]})` : ''}`
            })),
            confirmText: S.finalConfirm,
            undecidedLine: undecided.length ? S.finalUndecided : null,
            stakesLine: undecided.length ? stakes.line : null,
            guessLine: nudgeOn ? (guessing.length ? fillString(S.finalGuessing, { names: joinList(guessing) }) : S.finalRests) : null,
            blockedLine: submitBlockedBy ? fillString(S.markEveryone, { names: joinList(submitBlockedBy) }) : null,
            confirmLabel: S.confirmCall,
            goBackLabel: S.goBack
        };
    }

    const k = ded.guiltyCount;
    const profilesIntro = Number.isInteger(k) ? (k === 0 ? S.profilesIntroCountNone : k === 1 ? S.profilesIntroCountOne : fillString(S.profilesIntroCount, { k })) : S.profilesIntro;
    const anyMarked = suspects.some((x) => x.mark !== 'undecided');
    // Notes mode: the board cannot make the call here, so its marks are only the player's notes and the call
    // is made in the world (accuse, report, act) or later at a case file opened to submit (blind playtests).
    const notesMode = !closed && !canSubmit;
    const notesHow = notesMode ? notesHowLine(ded, S, allowed) : null;
    const anyVerdict = suspects.some((x) => x.verdict);

    return {
        title: ded.title || '',
        nouns,
        labels: {
            profilesHeading: S.profilesHeading, profilesIntro, countsHeading: gridCounts ? S.countsHeadingGrid : S.countsHeading,
            countsSummary: fillString(S.countsSummary, { n: counts.length }),
            markUndecided: S.markUndecided, markGuilty: nouns.guilty, markClear: nouns.clear,
            notesLabel: S.notesLabel, profilePicker: S.profilePicker, clearReasons: S.clearReasons, markedWord: ded.markedLabel || S.markedWord,
            cellNew: S.cellNew, makeCall: S.makeCall, confirmCall: S.confirmCall, goBack: S.goBack, viewDebrief: S.viewDebrief
        },
        introLine: (anyMarked || closed) ? null : (notesMode ? S.boardIntroNotes : S.boardIntro),
        notesMode,
        notesLine: notesMode ? fillString(S.notesLine, { how: notesHow }).trim() : null,
        notesMarkedLine: notesMode && anyMarked && !anyVerdict ? fillString(S.notesMarked, { how: notesHow }).trim() : null,
        knockoutLine: allowed.includes('ko') ? S.firstPunchAttacksOn : null,
        progress,
        profiles,
        counts,
        countsView: gridCounts ? 'grid' : null,
        nudgeSummary,
        remainingBySlot,
        stakes,
        suspects,
        nudgeOn, closed, canSubmit, submitBlockedBy, finalPanel,
        footerLine,
        clearsByDefault,
        clearsByDefaultLine: clearsByDefault ? S.clearsByDefault : null,
        faded, recovered,
        favours: Array.isArray(cv.favours) ? cv.favours.slice() : []
    };
}

/** How a call is made while the marks are notes: the mission's `strings.notesHow`, else by the first kind it allows. */
function notesHowLine(ded, S, allowed) {
    if (isObj(ded.strings) && typeof ded.strings.notesHow === 'string' && ded.strings.notesHow.trim()) return S.notesHow;
    const verdicts = isObj(ded.verdicts) ? ded.verdicts : {};
    // Precedence (R1-F2): the kind that makes the call, in the order accuse, report, final, act. A case that
    // is `when: 'final'` makes its call at the end whatever else it allows (fixture D: final + ko); `ko` counts
    // as acting only when `act` is allowed too, so a bare ko falls to the general line.
    if (allowed.includes('accuse')) return S.notesHowAccuse;
    if (allowed.includes('report')) return S.notesHowReport;
    if (allowed.includes('final') || verdicts.when === 'final') return S.notesHowFinal;
    if (allowed.includes('act')) return S.notesHowAct;
    return S.notesHowAny;
}

/** The retry panel names nothing: it only says whether it is offered (§5.5 Retry). */
export function buildRetryModel(caseView) {
    return { offered: !!caseView && caseView.retry === 'due' };
}

// ---------------------------------------------------------------- the debrief

function routePlace(S, route, ctx, suspectId) {
    if (route && typeof route.place === 'string' && route.place.trim()) return route.place;
    const via = route && route.via;
    if (via === 'npc') return (ctx.people[route.id] && ctx.people[route.id].name) || S.placeUnknown;
    if (via === 'favour') return fillString(S.placeFavour, { name: ctx.info[suspectId] ? ctx.info[suspectId].name : '' });
    if (via === 'osint') return S.placeResearch;
    if (via === 'mail') return S.placeMail;
    return S.placeUnknown;
}

/** The place of a fact's first open route, else of its first route (then closed: true), §4.2. */
function placeOf(ctx, fact) {
    const entry = ctx.intel[fact];
    const suspectId = entry && entry.deduction ? entry.deduction.suspect : null;
    const routes = (entry && entry.deduction && Array.isArray(entry.deduction.routes)) ? entry.deduction.routes : [];
    const isOpen = (r) => !(r.closedBy && ctx.globals[r.closedBy] === true);
    const open = routes.find(isOpen);
    if (!routes.length) {
        const fav = ctx.ded.favours && suspectId && ctx.ded.favours[suspectId];
        return { place: fav ? routePlace(ctx.S, { via: 'favour' }, ctx, suspectId) : ctx.S.placeUnknown, closed: false, note: null };
    }
    const chosen = open || routes[0];
    const closed = !open;
    const note = closed ? (String(chosen.closedBy || '').startsWith('deduction_faded_') ? ctx.S.cellDestroyed : ctx.S.closedRoute) : null;
    return { place: routePlace(ctx.S, chosen, ctx, suspectId), closed, note };
}

function labelOfFact(ctx, fact) {
    const entry = ctx.intel[fact];
    if (entry && entry.label) return entry.label;
    const clue = entry && entry.deduction && ctx.clues[entry.deduction.clue];
    return (clue && clue.label) || '';
}

function placed(ctx, fact) {
    const p = placeOf(ctx, fact);
    const label = labelOfFact(ctx, fact);
    return { label, place: p.place, closed: p.closed, note: p.note, line: `${label}, ${ctx.S.fromWord} ${p.place}.${p.note ? ` ${p.note}` : ''}` };
}

function clueClause(ctx, c) {
    const def = ctx.clues[c] || {};
    return def.clause || def.label || '';
}

// one leaf of a matched (truthy) or broken (falsy) clause, as { text, labels }
function renderLeaf(ctx, rctx, s, leaf, truthy) {
    const S = ctx.S;
    const k = keyOf(leaf);
    const thresholdText = (n, plain, fail) => {
        const marked = [];
        for (const y of rctx.slots) for (const c of rctx.cells[s][y].revealed) if (ctx.clues[c].marked === true) marked.push(c);
        const labels = marked.map((c) => ctx.clues[c].label || '');
        const have = marked.length;
        let text = have === 0 ? S.markedNone : have === 1 ? fillString(S.markedOne, { label: labels[0] }) : fillString(S.markedMany, { k: have, labels: joinList(labels) });
        if (plain && fail) text += fillString(S.markedRoom, { n: Math.max(0, n - have) });
        return { text, labels };
    };
    if (k === 'has') {
        const c = leaf.has;
        if (truthy) return { text: clueClause(ctx, c), labels: [ctx.clues[c].label || ''] };
        const def = ctx.clues[c];
        const slot = ctx.slots.find((y) => y.id === def.slot);
        const box = rctx.cells[s] && rctx.cells[s][def.slot];
        if (slot && slot.perSuspect === 'exactlyOne' && box && box.revealed.length) {
            const heldClue = box.revealed[0];
            return { text: clueClause(ctx, heldClue), labels: [ctx.clues[heldClue].label || ''] };
        }
        return { text: fillString(S.whyNoClue, { label: def.label || '' }), labels: [] };
    }
    if (k === 'markedAtLeast') return thresholdText(leaf.markedAtLeast, true, !truthy);
    if (k === 'not') {
        const ik = keyOf(leaf.not);
        if (ik === 'has') {
            const c = leaf.not.has;
            // `notClause` (optional): how the clue reads negated, when "no <label>" would not
            if (truthy) return { text: (ctx.clues[c] && ctx.clues[c].notClause) || fillString(S.whyNoClue, { label: ctx.clues[c].label || '' }), labels: [] };
            return { text: clueClause(ctx, c), labels: [ctx.clues[c].label || ''] };
        }
        if (ik === 'markedAtLeast') return thresholdText(leaf.not.markedAtLeast, false, false);
    }
    return { text: '', labels: [] };
}

function whyEntries(ctx, s, status, allHeld, rctx) {
    const S = ctx.S;
    const make = (profileId, met, leaves) => {
        const parts = leaves.map((l) => renderLeaf(ctx, rctx, s, l, met)).filter((p) => p.text);
        const clause = parts.map((p) => p.text).join('; ');
        const labels = [...new Set(parts.flatMap((p) => p.labels))];
        const profLabel = ctx.profileLabel[profileId] || '';
        return { profileLabel: profLabel, met, clause, labels, line: fillString(met ? S.whyYes : S.whyNo, { profile: profLabel, clause }) };
    };
    if (status === D.STATUS.GUILTY) {
        const m = D.matchedClause(s, allHeld, ctx.ded, ctx.intel);
        return m ? [make(m.profile, true, m.leaves)] : [];
    }
    if (status === D.STATUS.CLEAR) return D.brokenClause(s, allHeld, ctx.ded, ctx.intel).map((b) => make(b.profile, false, b.leaves));
    return [];
}

function byCountLine(ctx, entry, s, name, truthStatus, held, record) {
    const S = ctx.S;
    const def = entry.clue ? ctx.clues[entry.clue] : null;
    const Label = cap((def && def.label) || '');
    if (entry.how === 'count' && def) {
        const key = def.count === 1 ? S.countOne : def.count === 2 ? S.countTwo : S.countMany;
        return fillString(key, { Label, name, n: def.count });
    }
    if (entry.how === 'pigeonhole') {
        if (held === false) return fillString(record ? S.pigeonholeUnfound : S.pigeonholeNoRecord, { Label, label: Label.toLowerCase(), name, place: record || '' });
        return fillString(S.pigeonhole, { Label, label: Label.toLowerCase(), name });
    }
    if (entry.how === 'markedForced') return fillString(S.markedForced, { name });
    if (entry.how === 'guiltyCount') {
        const kk = ctx.ded.guiltyCount;
        if (truthStatus === D.STATUS.GUILTY) return fillString(kk === 1 ? S.guiltyCountGuiltyOne : S.guiltyCountGuilty, { k: kk, name });
        return fillString(kk === 1 ? S.guiltyCountClearOne : S.guiltyCountClear, { k: kk, name });
    }
    return '';
}

/** R1-F1: one line under Finish saying whether it ends the mission (true), goes on (false), or is unknown (null: no line). */
function finishLineOf(ded, S, finishEnds) {
    if (finishEnds !== true && finishEnds !== false) return null;
    const d = isObj(ded.debrief) ? ded.debrief : {};
    const key = finishEnds ? 'finishEndsLine' : 'finishGoesOnLine';
    return typeof d[key] === 'string' && d[key].trim() ? d[key] : S[key];
}

const WRONG = new Set(['wrong_guilty', 'missed_guilty']);

/**
 * The debrief. social is the reveal-merged social (every cell with its routes, `deduction.reveal`);
 * called only once caseView.disclosed is true.
 */
export function buildDebriefModel(social, globals, caseView, opts) {
    const g = globals || {};
    const cv = caseView || {};
    const ded = social.deduction;
    const intel = social.intelFacts || {};
    const S = deductionStrings(ded.strings);
    const people = peopleOf(social);
    const info = suspectInfo(ded, people);
    const nouns = nounsOf(ded);
    const reveal = isObj(ded.reveal) ? ded.reveal : {};
    const rs = isObj(reveal.suspects) ? reveal.suspects : {};
    const clues = ded.clues || {};
    const profileLabel = Object.fromEntries((ded.profiles || []).map((p) => [p.id, p.label]));
    const ctx = { ded, intel, S, people, info, globals: g, clues, slots: ded.slots || [], profileLabel };

    const cellList = D.cellsOf(ded, intel);
    const allHeld = cellList.map((c) => c.fact);
    const rctx = D.buildContext(allHeld, ded, intel);
    const truthAll = D.truth(ded, intel);
    const heldNow = new Set(D.heldFromGlobals(g, intel));
    const oneProfile = (ded.profiles || []).length === 1;

    const cards = ded.suspects.map((s) => {
        const name = info[s].name;
        const t = truthAll[s];
        const rvS = isObj(rs[s]) ? rs[s] : {};
        const verdictRaw = isObj(cv.verdicts) && cv.verdicts[s] ? cv.verdicts[s] : null;
        const none = !verdictRaw || verdictRaw.kind === 'none';
        const savedMark = readMark(g, s);

        const truthLabel = t.matched ? profileLabel[t.matched] : null;
        // P10: for a rightly named cultist the server stores the profiles the player's own held set met (`rvS.profiles`);
        // a verdict stored before that has none, and the line names the full truth's profile as it always did
        const heldProfiles = Array.isArray(rvS.profiles) ? rvS.profiles.filter((id) => profileLabel[id]) : null;
        let truthLine;
        if (t.status !== D.STATUS.GUILTY) truthLine = fillString(S.truthClear, { noun: nouns.clear });
        else if (heldProfiles === null) truthLine = fillString(oneProfile ? S.truthGuiltyOne : S.truthGuilty, { noun: nouns.guilty, 'profile label': truthLabel });
        else if (heldProfiles.length === 0) truthLine = fillString(S.truthGuiltyCount, { noun: nouns.guilty });
        else if (heldProfiles.length === 1) truthLine = fillString(oneProfile ? S.truthGuiltyOne : S.truthGuilty, { noun: nouns.guilty, 'profile label': profileLabel[heldProfiles[0]] });
        else truthLine = fillString(S.truthGuiltyMany, { noun: nouns.guilty, 'profile labels': andList(heldProfiles.map((id) => profileLabel[id])) });

        const outcome = rvS.outcome || (isObj(cv.outcomes) && cv.outcomes[s]) || D.gradeVerdict(verdictRaw && verdictRaw.value === 'guilty' ? 'guilty' : 'clear', t.status);
        const outcomeWord = outcome === 'right_clear' && none ? S.outcomeNotNamedInnocent
            : ({ right_guilty: S.outcomeRightGuilty, wrong_guilty: S.outcomeWrongGuilty, missed_guilty: S.outcomeMissedGuilty, right_clear: S.outcomeRightClear })[outcome];
        const good = outcome === 'right_guilty' || outcome === 'right_clear';

        // EP1: a `ko` verdict recorded at a fight's first punch may never reach a knockout, so the card
        // says how the member was named (`ded_fight:<s>`, written by the runtime's startFight)
        const vNoun = verdictRaw && verdictRaw.value === 'guilty' ? nouns.guilty : nouns.clear;
        const byFight = !!verdictRaw && verdictRaw.kind === 'ko' && readValue(g[`ded_fight:${s}`]) === true;
        const verdict = verdictRaw ? {
            value: verdictRaw.value, kind: verdictRaw.kind,
            line: none ? S.notNamed
                : byFight ? fillString(S.verdictLineFight, { noun: vNoun, how: S.debriefNamedByFight })
                    : fillString(S.verdictLine, { noun: vNoun, 'kind word': kindWord(S, verdictRaw.kind) })
        } : null;

        let mark = null;
        if (savedMark) {
            const noun = savedMark.mark === 'guilty' ? nouns.guilty : nouns.clear;
            const because = savedMark.because.map((f) => labelOfFact(ctx, f)).filter(Boolean);
            const prof0 = savedMark.mark === 'guilty' && savedMark.profile ? (profileLabel[savedMark.profile] || null) : null;
            const prof = prof0 && !sameWord(prof0, noun) ? prof0 : null;
            mark = {
                mark: savedMark.mark, profileLabel: prof, because,
                text: noun + (prof ? ` (${prof})` : '') + (because.length ? fillString(S.noteBecause, { labels: joinList(because) }) : '')
            };
        }

        const why = whyEntries(ctx, s, t.status, allHeld, rctx);
        const whyClause = why.map((w) => w.line).join(' ');
        const held = cellList.filter((c) => c.suspect === s && heldNow.has(c.fact)).map((c) => labelOfFact(ctx, c.fact));

        const decided = rvS.decided === true;
        const early = verdictRaw !== null && verdictRaw.kind !== 'none' && rvS.decided === false;
        const settlingFacts = Array.isArray(rvS.settling) ? rvS.settling : [];
        const deciderFacts = Array.isArray(rvS.deciders) ? rvS.deciders : [];
        const settlingEntries = settlingFacts.map((f) => placed(ctx, f));

        let alreadyHeld = null;
        let settling = null;
        let notRuledOut = null;
        if (WRONG.has(outcome)) {
            if (decided) alreadyHeld = { labels: deciderFacts.map((f) => labelOfFact(ctx, f)), clause: whyClause };
            else if (settlingEntries.length) settling = settlingEntries;
        } else if (early && settlingEntries.length) {
            settling = settlingEntries;
        } else if (outcome === 'right_clear' && none && rvS.decided === false && settlingEntries.length) {
            const [first] = settlingEntries;
            notRuledOut = { label: first.label, place: first.place, closed: first.closed, note: first.note, line: fillString(S.ruledOut, { label: first.label, place: first.place }) + (first.note ? ` ${first.note}` : '') };
        }

        let earlyLine = null;
        if (early) {
            if (outcome === 'wrong_guilty') earlyLine = S.earlyWrongGuilty;
            else if (outcome === 'missed_guilty') earlyLine = S.earlyWrongClear;
            else if (settlingEntries.length) earlyLine = fillString(S.earlyRight, { label: settlingEntries[0].label, place: settlingEntries[0].place });
        }

        const notes = (Array.isArray(reveal.notes) ? reveal.notes : [])
            .filter((n) => n && n.suspect === s && typeof n.text === 'string' && n.text && (n.condition == null || evaluateActionCondition(n.condition, g)))
            .map((n) => n.text);

        let otherProfile = null;
        if (outcome === 'right_guilty' && savedMark && savedMark.mark === 'guilty' && savedMark.profile && t.matched && savedMark.profile !== t.matched
            // a suspect can fit several profiles; only a marked profile they fit none of is "the wrong one"
            && !(t.profiles && t.profiles[savedMark.profile] === 'T')) {
            otherProfile = {
                truthLabel, markedLabel: profileLabel[savedMark.profile] || '',
                line: fillString(S.otherProfile, { 'truth profile label': truthLabel, 'marked profile label': profileLabel[savedMark.profile] || '' })
            };
        }

        // E2-d: what a pigeonholed cell's first record route (trigger, object, osint or mail) would have shown, from the
        // reveal's facts: its place when it names one, else the kind of record ("your research", "your mail")
        const recordPlace = (clue) => {
            const cell = cellList.find((c) => c.suspect === s && c.clue === clue);
            const routes = cell && ctx.intel[cell.fact] && ctx.intel[cell.fact].deduction && Array.isArray(ctx.intel[cell.fact].deduction.routes) ? ctx.intel[cell.fact].deduction.routes : [];
            const placed = (x) => typeof x.place === 'string' && x.place.trim();
            const r = routes.find((x) => x && ['trigger', 'object', 'osint', 'mail'].includes(x.via) && (placed(x) || x.via === 'osint' || x.via === 'mail'));
            if (!r) return null;
            return placed(r) ? r.place : (r.via === 'osint' ? ctx.S.routeOsint : ctx.S.routeMail);
        };
        const byCount = (Array.isArray(rvS.byCount) ? rvS.byCount : []).map((e) => ({
            label: e.clue && clues[e.clue] ? clues[e.clue].label || '' : null,
            how: e.how,
            line: byCountLine(ctx, e, s, name, t.status, e.clue ? cellList.some((c) => c.suspect === s && c.clue === e.clue && heldNow.has(c.fact)) : true, e.clue ? recordPlace(e.clue) : null)
        })).filter((e) => e.line);

        return {
            id: s, name, role: info[s].role,
            truth: { status: t.status, profile: t.matched, profileLabel: truthLabel, heldProfiles, line: truthLine },
            verdict, mark, outcome, outcomeWord, outcomeGood: good, outcomeIcon: good ? 'mark-tick' : 'mark-cross',
            held, heldNone: held.length ? null : fillString(S.heldNone, { name }), why, notRuledOut, alreadyHeld, settling, early, earlyLine, notes, otherProfile, byCount,
            _decided: decided, _none: none
        };
    });

    // no-blame line, in the order of §6.3
    const wrongCall = (c) => c.outcome === 'wrong_guilty' || (c.outcome === 'missed_guilty' && !c._none);
    let noBlame = 'allRight';
    if (cards.some((c) => wrongCall(c) && c._decided)) noBlame = 'misread';
    else if (cards.some((c) => c.outcome === 'missed_guilty' && c._none && c._decided)) noBlame = 'notActed';
    else if (cards.some((c) => c.early)) noBlame = 'early';
    else if (cards.some((c) => WRONG.has(c.outcome))) noBlame = 'missed';
    const noBlameLine = { allRight: S.noBlameAllRight, missed: S.noBlameMissedClue, misread: S.noBlameRuleMisread, notActed: S.noBlameWorkedOut, early: S.noBlameEarly }[noBlame];

    const count = (o) => cards.filter((c) => c.outcome === o).length;
    const rightGuilty = count('right_guilty');
    const missed = count('missed_guilty');
    const summary = {
        right: rightGuilty + count('right_clear'), total: cards.length,
        early: cards.filter((c) => c.early && (c.outcome === 'right_guilty' || c.outcome === 'right_clear')).length,
        reasonedClears: cards.filter((c) => c.outcome === 'right_clear' && c.mark && c.mark.mark === 'clear' && c.mark.because.length > 0).length,
        rightGuilty, guiltyTotal: rightGuilty + missed, wrongGuilty: count('wrong_guilty'), rightClear: count('right_clear')
    };
    summary.line = fillString(S.summary, { right_guilty: summary.rightGuilty, 'guilty total': summary.guiltyTotal, wrong_guilty: summary.wrongGuilty, right_clear: summary.rightClear })
        + (summary.reasonedClears > 0 ? fillString(S.summaryReasoned, { reasoned: summary.reasonedClears }) : '')
        + (summary.early > 0 ? fillString(S.summaryEarly, { early: summary.early }) : '') + '.';

    // favours done for a guilty suspect
    const favourLine = (s) => {
        const f = isObj(reveal.favours) ? reveal.favours[s] : null;
        const authored = typeof f === 'string' ? f : (isObj(f) ? f.debriefLine : null);
        return typeof authored === 'string' && authored.trim() ? authored : fillString(S.favourNoLine, { name: info[s].name });
    };
    const favoursBackfired = (Array.isArray(cv.favours) ? cv.favours : [])
        .filter((s) => info[s] && truthAll[s] && truthAll[s].status === D.STATUS.GUILTY)
        .map((s) => ({ name: info[s].name, line: favourLine(s) }));

    const destroyed = cellList.filter((c) => isFaded(g, c.fact)).map((c) => {
        const p = placed(ctx, c.fact);
        const recovered = heldNow.has(c.fact);
        const line = [fillString(S.destroyedLine, { label: p.label, place: p.place }), recovered ? S.recoveredLater : S.notRecovered].join(' ');
        return { label: p.label, place: p.place, recovered, line };
    });
    const saved = cellList.filter((c) => g[`ded_saved:${c.fact}`] === true).map((c) => {
        const p = placed(ctx, c.fact);
        return { label: p.label, place: p.place, line: fillString(S.savedLine, { label: p.label, place: p.place }) };
    });

    return {
        heading: (isObj(ded.debrief) && ded.debrief.heading) || S.debriefHeading,
        headings: { held: S.headingHeld, why: S.headingWhy, note: S.headingNote, alreadyHeld: S.headingAlreadyHeld, settling: S.headingSettling, finish: S.finish, from: S.fromWord },
        cards: cards.map(({ _decided, _none, ...card }) => card),
        favoursBackfired, destroyed, saved,
        closingLine: typeof reveal.closingLine === 'string' && reveal.closingLine ? reveal.closingLine : null,
        noBlame, noBlameLine,
        summary,
        finishLine: finishLineOf(ded, S, opts && opts.finishEnds)
    };
}
