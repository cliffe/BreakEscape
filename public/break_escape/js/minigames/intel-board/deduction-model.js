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
//     closingLine, hearsayLines: { <factId>: line } }   (hearsayLines: the past-tense debrief line of a hearsay item
//     that proved false; sent only with the reveal, never in the bootstrap intel fact)
// Closed routes (`closedBy` globals) and destroyed cells are judged on the CURRENT globals, not on a
// snapshot taken at close: a route that closed after the call reads as closed (plan §6.2).
// `social.intelFacts` then holds every cell entry with its `deduction.routes` and `place`.

import { factOrigin, factTold, originLine, factText } from './casebook-entries.js';
import * as D from '../../systems/social-deduction.js';
import { riteTriggerNow, deductionStrings, fillString, kindWord, nudgeHowLine, possessive, QUESTS_STRINGS, groupNoun, belowNowView, questStampIds, questActCounts, builtBoardView, iconKeyLines, iconTerm, altSentence } from '../../systems/deduction-strings.js';
export { iconAlts } from '../../systems/deduction-strings.js';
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
        out[id] = { id, name: p.name || `Suspect ${i + 1}`, role: p.role || '', usualPlace: p.usualPlace || '' };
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

const HEARSAY_VIEW = { T: 'inked', F: 'struck', U: 'pencil' };

/** The word for a hearsay source that is not one of the people. */
const sourceWord = (id, S) => (id === 'mythos' ? S.mythosName : id);

/**
 * The hearsay the player holds on each suspect (mistakes-cost plan 6.3): one entry per held item, in fact order. Its state
 * comes from the confirmed cells alone (D.hearsayState), never from the solution, so a guilty and an innocent subject read
 * the same: 'pencil' (unconfirmed), 'inked' (a confirmed cell backs it), 'struck' (a confirmed cell contradicts it).
 */
/** `mythosCtx`: what settles a note Mythos made, when that is more than what settles a person's word (`ctx`). */
export function hearsayView(ded, intel, S, people, held, ctx, mythosCtx = ctx) {
    const out = {};
    for (const item of D.hearsayOf(ded, intel)) {
        if (!held.has(item.fact)) continue;
        const fact = intel[item.fact] || {};
        const p = people[item.source];
        const sourceName = (p && p.name) || sourceWord(item.source, S);
        const state = HEARSAY_VIEW[D.mythosUnchecked(item, held) ? 'U' : D.hearsayState(item, item.source === 'mythos' ? mythosCtx : ctx)];
        const stateWord = { inked: S.hearsayInked, struck: S.hearsayStruck, pencil: S.hearsayPencil }[state];
        const heard = fillString(S.hearsayHeard, { source: sourceName });
        const text = typeof fact.text === 'string' ? fact.text : '';
        // only what was said (a dealt card's `said`): the tile shows it in place of any evidence icon
        const said = typeof fact.hearsay?.said === 'string' ? fact.hearsay.said.trim() : '';
        (out[item.suspect] = out[item.suspect] || []).push({
            fact: item.fact, clue: item.clue, slot: item.slot, source: item.source, sourceName, ...(item.says ? { says: item.says } : {}),
            label: fact.label || (ded.clues[item.clue] || {}).label || '', text, state, stateWord, heard,
            ...(said ? { said } : {}),
            aria: (said ? `${heard}: "${said}" (${stateWord})` : `${heard}: ${text} ${stateWord}.`).replace(/\s+/g, ' ')
        });
    }
    return out;
}

export function buildDeductionModel(social, globals, caseView, { allowSubmit = false, hideScore = false, iconSession = null, lastVerdicts = null, doomView = null, questSteps = null, questItemIn = null, itemsHeld = null, doomMax = null } = {}) {
    const g = globals || {};
    const cv = caseView || {};
    const ded = social.deduction;
    const intel = social.intelFacts || {};
    const skel = (ded && ded.skeleton) || null;
    const S = deductionStrings(ded.strings);
    const nouns = nounsOf(ded);
    // EH1 "gone quiet": the server's list of cells that lost a route; strings only, nothing else is read
    const quietSet = new Set(Array.isArray(cv.quiet) ? cv.quiet.filter((f) => typeof f === 'string') : []);
    // beside it, the server's words for a quiet cell's closed route (closedText): plain text, a string or nothing
    const quietWhy = (fact) => {
        const t = cv.quietText && typeof cv.quietText === 'object' && Object.prototype.hasOwnProperty.call(cv.quietText, fact) ? cv.quietText[fact] : null;
        return typeof t === 'string' && t.trim() ? t.trim() : null;
    };
    // and the cells where every route is shut (the NPC claim closure too, which the browser cannot read): shown as out of reach
    const closedSet = new Set(Array.isArray(cv.closedCells) ? cv.closedCells.filter((f) => typeof f === 'string') : []);
    const outOf = (fact) => cellOutOfReach(g, intel, fact, skel) || closedSet.has(fact);
    const info = suspectInfo(ded, peopleOf(social));
    const clues = ded.clues || {};
    const slots = Array.isArray(ded.slots) ? ded.slots : [];
    const verdictsCfg = ded.verdicts || {};
    const allowed = Array.isArray(verdictsCfg.allowed) ? verdictsCfg.allowed : [];
    const closed = cv.closed === true;
    const nudgeOn = ded.nudge === true;
    // R3-1.2: "summary" shows one nameless line instead of per-card nudges; R3-1.1: "grid" counts show pips and found names only
    // FUN_AUDIT item 1(c): a mission that sets nothing gets the leak-free forms (summary nudge, grid counts); "list" and true are opt-in
    // ICON_BOARD_PLAN §1.9: "afterTip" and "afterFull" are icon-view values (the ready chip appears after the count tip or the first
    // full row); the text view treats them like false, as it does `false` and (for the summary line) `true`.
    const nudgeSummaryOn = ded.nudge === 'summary' || ded.nudge === undefined || ded.nudge === null;
    const gridCounts = ded.countsView !== 'list';
    // showMarked (boolean or global condition, absent = true): whether the board draws the marked star (markedLabel).
    // View only: the solver, markedAtLeast and the debrief still read the clue's marked. A closed board always shows it.
    // "key": the star goes on the key only (the legend and the column-head supply icons), never on a found tile until the
    // case closes, so the board says which KINDS of find are marked and leaves whose tile it is to the player.
    const keyOnly = ded.showMarked === 'key';
    const starOn = closed || ded.showMarked === undefined || ded.showMarked === null || ded.showMarked === true
        || (typeof ded.showMarked === 'string' && !keyOnly && evaluateActionCondition(ded.showMarked, g));
    const keyStarOn = starOn || keyOnly;

    const held = new Set(D.heldFromGlobals(g, intel));
    const evals = D.evaluateAll(held, ded, intel);
    const cellList = D.cellsOf(ded, intel);
    // the book: a clue only someone told you backs or strikes no hearsay (the solver, fits and counts keep the full held).
    // A note Mythos made is the exception: asking a person is a fair way to check it, so any held clue settles it.
    const bookMode = ded.casebook === 'book';
    const provedBy = bookMode ? new Set([...held].filter((f) => !factTold(intel[f]))) : held;
    const hearsayBy = hearsayView(ded, intel, S, peopleOf(social), held, D.buildContext(provedBy, ded, intel), D.buildContext(held, ded, intel));
    const heldCells = cellList.filter((c) => held.has(c.fact));

    const recovered = cellList.filter((c) => held.has(c.fact) && isFaded(g, c.fact)).map((c) => c.fact);
    const faded = cellList.filter((c) => isFaded(g, c.fact)).map((c) => c.fact);
    const recoveredSet = new Set(recovered);
    const slotLabel = Object.fromEntries(slots.map((y) => [y.id, y.label || '']));

    const progress = { found: heldCells.length, total: cellList.length };
    progress.line = fillString(progress.total === 1 ? S.progressOne : S.progressMany, { n: progress.found, total: progress.total });
    // every cell not held and out of reach, for the footer's count. A destroyed cell is not "out of reach" (the card
    // says "destroyed" for it), so the footer and the card use the same rule.
    const outOfReachN = cellList.filter((c) => !held.has(c.fact) && !isFaded(g, c.fact) && outOf(c.fact)).length;
    progress.outOfReach = outOfReachN;
    const reachLine = outOfReachN > 0 ? fillString(S.footerReach, { n: progress.found, total: progress.total, k: outOfReachN }) : null;
    const people0 = peopleOf(social);
    const witnesses = (Array.isArray(ded.witnesses) ? ded.witnesses : []).filter((w) => typeof w === 'string' && w)
        .map((w) => ({ id: w, name: (people0[w] && people0[w].name) || w, role: (people0[w] && people0[w].role) || '', mood: moodPip(S, g, w, (people0[w] && people0[w].name) || w, true) }))
        .filter((w) => w.mood);
    const leads = leadsView(intel, S, held);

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
                    const out = !fadedNow && outOf(c.fact);
                    // precedence: found > destroyed > out of reach > gone quiet > unknown
                    const quiet = !fadedNow && !out && quietSet.has(c.fact);
                    const outText = out ? S.outOfReach : quiet ? S.cellQuiet : text;
                    const why = quiet ? quietWhy(c.fact) : null;
                    return { fact: c.fact, state, clue: null, label: null, marked: null, recovered: false, isNew: false, outOfReach: out, quiet, ...(why ? { quietText: why } : {}), text: outText, aria: `${y.label || ''}: ${outText}` };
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
        const quietN = own.filter((c) => !held.has(c.fact) && !isFaded(g, c.fact) && !outOf(c.fact) && quietSet.has(c.fact)).length;
        const outN = own.filter((c) => !held.has(c.fact) && !isFaded(g, c.fact) && outOf(c.fact)).length;
        const ev = evals[s];
        const decidable = ev.status !== D.STATUS.OPEN;
        // A2 item 2: no nudge once they were handed their thing (vouched for), as once a verdict is locked
        const handedNow = g[`pq_${s}_handed`] === true || (Array.isArray(cv && cv.quests) && cv.quests.includes(s));
        const nudge = decidable && nudgeOn && !locked && !closed && !handedNow;
        const nudgeHow = nudge ? ev.decidedBy : null;
        const howLine = nudge ? nudgeHowLine(S, ev, ded.clues, builtBoardView(S, ded)) : null;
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
            id: s, name, role: info[s].role, usualPlace: info[s].usualPlace,
            slots: cellsBySlot,
            hearsay: hearsayBy[s] || [],
            found: foundN, total: own.length, destroyed: destroyedN, outOfReach: outN,
            progressLine: fillString(own.length === 1 ? S.progressOne : S.progressMany, { n: foundN, total: own.length }) + '.' + (destroyedN > 0 ? fillString(S.cardDestroyed, { k: destroyedN }) : '') + (outN > 0 ? fillString(S.cardOutOfReach, { k: outN }) : '') + (quietN > 0 ? S.cardQuiet : ''),
            // a wronged or beaten member shows no mood: the verdict says how things stand
            mood: g[`pq_${s}_wronged`] === true || g[`pq_${s}_beaten`] === true ? null : moodPip(S, g, s, name),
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
    // The finale is stamped: the run is over, so the foot no longer says how to end it
    const finaleStamped = g.pq_finale === true || cv.finale === true;
    const footerLine = closed || finaleStamped ? null : (allVerdicts ? (ded.closeHint || S.closeHint) : (ded.closeRoute || null));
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
    // A case that ends by going below (personal quests): the server shuts `close`, so Make the call opens the rite as
    // the mission's own way-below object does (open_rite `auto`). Until a finale trigger stands there is no button, only
    // the mission's line saying what is still needed. After the stamp neither is shown.
    const goBelowCall = canSubmit && isQuestsCase(ded);
    // The tide slot is riteTideFull (deduction-strings.js), the server's deduction_tide_full?: full, or the rite crossed
    const riteTrigger = goBelowCall && !finaleStamped ? riteTriggerNow(g, doomMax) : null;
    if (goBelowCall && finalPanel) Object.assign(finalPanel, { goBelow: true, trigger: riteTrigger, blockedLine: null });
    const callWaitingLine = goBelowCall && !finaleStamped && !riteTrigger ? (String(S.callWaiting || '').trim() || null) : null;
    // a full threat's screen has no way back, and there may still be somebody to accuse
    const askBeforeCall = isObj(ded.topicClues) && riteTrigger === 'tide';
    const callButton = canSubmit && !(goBelowCall && (finaleStamped || !riteTrigger));

    const k = ded.guiltyCount;
    const profilesIntro = Number.isInteger(k) ? (k === 0 ? S.profilesIntroCountNone : k === 1 ? S.profilesIntroCountOne : fillString(S.profilesIntroCount, { k })) : S.profilesIntro;
    const anyMarked = suspects.some((x) => x.mark !== 'undecided');
    // Notes mode: the board cannot make the call here, so its marks are only the player's notes and the call
    // is made in the world (accuse, report, act) or later at a case file opened to submit (blind playtests).
    const notesMode = !closed && !canSubmit;
    const notesHow = notesMode ? notesHowLine(ded, S, allowed) : null;
    const anyVerdict = suspects.some((x) => x.verdict);

    const iconBoard = buildIconBoard({ ded, S, intel, g, cv, held, evals, cellList, slots, clues, info, nouns, suspects, closed, starOn, keyStarOn, settleN, cardsWithClue, unmarkedN, iconSession, lastVerdicts, doomView, questSteps, questItemIn, itemsHeld, social });
    return {
        boardView: iconBoard ? 'icons' : 'text',
        iconBoard,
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
        // a quests board draws no mark controls, so its line only says how a call is made
        notesLine: !notesMode || finaleStamped ? null : iconBoard?.quests ? (String(notesHow || '').trim() || null) : fillString(S.notesLine, { how: notesHow }).trim(),
        notesFinal: !!notesMode && notesHow === S.notesHowFinal,
        notesMarkedLine: notesMode && anyMarked && !anyVerdict && !finaleStamped ? fillString(S.notesMarked, { how: notesHow }).trim() : null,
        knockoutLine: allowed.includes('ko') ? S.firstPunchAttacksOn : null,
        progress,
        profiles,
        counts,
        countsView: gridCounts ? 'grid' : null,
        nudgeSummary,
        remainingBySlot,
        stakes,
        suspects,
        nudgeOn, closed, canSubmit, submitBlockedBy, finalPanel, callButton, askBeforeCall, callWaitingLine,
        footerLine,
        reachLine, witnesses, witnessesHeading: S.witnessesHeading, leads, leadsHeading: S.leadsHeading,
        clearsByDefault,
        clearsByDefaultLine: clearsByDefault ? S.clearsByDefault : null,
        faded, recovered,
        favours: Array.isArray(cv.favours) ? cv.favours.slice() : []
    };
}

/** How a call is made while the marks are notes: the mission's `strings.notesHow`, else by the first kind it allows. */
function notesHowLine(ded, S, allowed) {
    if (isObj(ded.strings) && typeof ded.strings.notesHow === 'string' && ded.strings.notesHow.trim()) return S.notesHow;
    if (isQuestsCase(ded)) return S.notesHowQuests;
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

/** A route's `closedBy` as a list of global names: a string, or a list of up to two (any one true closes it). */
export function closedByList(route) {
    const cb = route && route.closedBy;
    if (typeof cb === 'string') return cb ? [cb] : [];
    return Array.isArray(cb) ? cb.filter((g) => typeof g === 'string' && g) : [];
}

/**
 * Whether a cell the player does not hold can no longer be reached (mistakes-cost plan 8): the cell is faded, or it
 * has routes and every one is closed by a true global (`closedBy` a string or a list, any one true closes it), the
 * test `placeOf` uses and the server's `deduction_claim_ok?` applies route by route. A cell with no routes at all
 * (a favour, a count) is never out of reach.
 */
export function cellOutOfReach(globals, intel, fact, skeleton) {
    const g = globals || {};
    if (isFaded(g, fact)) return true;
    const entry = intel && intel[fact];
    const routes = entry && entry.deduction && Array.isArray(entry.deduction.routes) ? entry.deduction.routes : [];
    if (routes.length) return routes.every((r) => closedByList(r).some((name) => g[name] === true));
    // An unheld cell is not in the browser's intelFacts: its skeleton row carries the gate names of its routes, but
    // only when every route has one (server skeleton_gates).
    const gates = skeleton && skeleton[fact] && Array.isArray(skeleton[fact].gates) ? skeleton[fact].gates : [];
    if (!gates.length) return false;
    // Known gap (slice K): the server also closes a npc route once the player has been told they named that NPC wrongly
    // (`wrongNameClosesTalk`, read from the server's own verdict record). No public global carries that, so this reading
    // cannot see it; the board shows the cell as reachable until the server refuses the claim. Pinned in reach_parity.json.
    return gates.every((list) => Array.isArray(list) && list.some((name) => g[name] === true));
}

/**
 * A member's mood from their band flags (written by the influence service): burned beats cold beats wary (Cool). Friendly
 * is the rest. Null when the member has no influence number in the globals at all, so a case without moods shows no pip.
 */
export function moodOf(globals, id) {
    const g = globals || {};
    if (typeof g[`${id}_influence`] !== 'number' && g[`${id}_wary`] === undefined && g[`${id}_cold`] === undefined && g[`${id}_burned`] === undefined) return null;
    if (g[`${id}_burned`] === true) return 'burned';
    if (g[`${id}_cold`] === true) return 'cold';
    // the same test the ink uses for the cool band: `_wary` stays set once raised (a suspect's has no clearOnRearm), so a
    // suspect won back above -10 is Friendly again, not Cool
    if (g[`${id}_wary`] === true && (typeof g[`${id}_influence`] !== 'number' || g[`${id}_influence`] < -10)) return 'cool';
    return 'friendly';
}

/** A witness's mood (a person who is not a suspect, e.g. the barman): wary, refuses (influence at -40) or reported. Null until they move. */
export function witnessMoodOf(globals, id) {
    const g = globals || {};
    if (g[`${id}_reported`] === true) return 'reported';
    if (typeof g[`${id}_influence`] === 'number' && g[`${id}_influence`] <= -40) return 'refuses';
    if (g[`${id}_wary`] === true) return 'wary';
    return null;
}

// The key and id stay 'cool' to match the ink's Cool band (ded_l_<id>_wary and influence < -10); the word shown is 'Wary' on
// purpose, matching the chat bar's word for the same state. Do not rename the label back to 'Cool'.
const MOOD_WORD = { friendly: 'moodFriendly', cool: 'moodCool', cold: 'moodCold', burned: 'moodBurned', wary: 'moodWary', refuses: 'moodRefuses', reported: 'moodReported' };

/** The pip a card (or a witness entry) shows: { id, word, aria }, or null for no pip. The word is the only text; the glyph is art. */
function moodPip(S, g, id, name, witness = false) {
    const mood = witness ? witnessMoodOf(g, id) : moodOf(g, id);
    if (!mood) return null;
    const word = S[MOOD_WORD[mood]];
    return { id: mood, word, aria: fillString(S.moodLabel, { name, mood: word }) };
}

/**
 * The leads the player holds (mistakes-cost plan 8): an intel fact with `leadFor` (a cell id) that is held. A lead whose
 * cell is already held says so and sorts last. A lead names only the object or place it points at, never the cell's answer.
 */
export function leadsView(intel, S, held) {
    const out = [];
    for (const [id, f] of Object.entries(intel || {})) {
        if (!f || typeof f.leadFor !== 'string' || !f.leadFor || !held.has(id)) continue;
        const have = held.has(f.leadFor);
        out.push({ fact: id, cell: f.leadFor, label: f.label || '', text: f.text || '', have, tag: have ? S.alreadyInCasebook : null });
    }
    return out.map((x, i) => [x, i]).sort((a, b) => (a[0].have - b[0].have) || (a[1] - b[1])).map(([x]) => x);
}

/** The place of a fact's first open route, else of its first route (then closed: true), §4.2. */
function placeOf(ctx, fact) {
    const entry = ctx.intel[fact];
    const suspectId = entry && entry.deduction ? entry.deduction.suspect : null;
    const routes = (entry && entry.deduction && Array.isArray(entry.deduction.routes)) ? entry.deduction.routes : [];
    const isOpen = (r) => !closedByList(r).some((g) => ctx.globals[g] === true);
    const open = routes.find(isOpen);
    if (!routes.length) {
        const fav = ctx.ded.favours && suspectId && ctx.ded.favours[suspectId];
        return { place: fav ? routePlace(ctx.S, { via: 'favour' }, ctx, suspectId) : ctx.S.placeUnknown, closed: false, note: null };
    }
    const chosen = open || routes[0];
    const closed = !open;
    const note = closed ? (closedByList(chosen).some((g) => g.startsWith('deduction_faded_') && ctx.globals[g] === true) ? ctx.S.cellDestroyed : ctx.S.closedRoute) : null;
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
        return { text: noClue(ctx, def), labels: [] };
    }
    if (k === 'markedAtLeast') return thresholdText(leaf.markedAtLeast, true, !truthy);
    // "any n of" (plan A 2.6): met, the listed clues they hold; not met, "fewer than n of" the whole list
    const atLeastText = (spec, enough) => {
        const own = spec.of.filter((c) => ctx.clues[c] && rctx.cells[s] && rctx.cells[s][ctx.clues[c].slot] && rctx.cells[s][ctx.clues[c].slot].revealed.includes(c));
        const labels = own.map((c) => ctx.clues[c].label || '');
        if (enough && own.length) return { text: joinList(own.map((c) => clueClause(ctx, c))), labels };
        const vars = { n: spec.n, labels: joinList(spec.of.map((c) => (ctx.clues[c] && ctx.clues[c].label) || '')) };
        return { text: fillString(enough ? S.atLeastAlt : S.notAtLeastAlt, vars), labels };
    };
    if (k === 'atLeast') return atLeastText(leaf.atLeast, truthy);
    if (k === 'not') {
        const ik = keyOf(leaf.not);
        if (ik === 'has') {
            const c = leaf.not.has;
            // `notClause` (optional): how the clue reads negated, when "no <label>" would not
            if (truthy) return { text: (ctx.clues[c] && ctx.clues[c].notClause) || noClue(ctx, ctx.clues[c] || {}), labels: [] };
            return { text: clueClause(ctx, c), labels: [ctx.clues[c].label || ''] };
        }
        if (ik === 'markedAtLeast') return thresholdText(leaf.not.markedAtLeast, false, false);
        if (ik === 'atLeast') return atLeastText(leaf.not.atLeast, !truthy);
    }
    return { text: '', labels: [] };
}

/** A clue the person did not have, in the why line. The book: the clue's notClause, else bookWhyNoClue ("Nothing links them
 *  to the store-room key"); other boards keep whyNoClue ("no Store-room key"). */
function noClue(ctx, def) {
    if (!ctx.book) return fillString(ctx.S.whyNoClue, { label: def.label || '' });
    return def.notClause || fillString(ctx.S.bookWhyNoClue, { label: inSentence(def.label || '') });
}

/** A label inside a sentence: "Store-room key" reads "store-room key"; a name ("Mercy Hall", "SAFETYNET") keeps its capitals. */
function inSentence(label) {
    const words = label.split(' ');
    if (words.length < 2 || words.slice(1).some((w) => /^\p{Lu}/u.test(w)) || /^\p{Lu}{2}/u.test(words[0])) return label;
    return label.charAt(0).toLowerCase() + label.slice(1);
}

function whyEntries(ctx, s, status, allHeld, rctx) {
    const S = ctx.S;
    const make = (profileId, met, leaves) => {
        const parts = leaves.map((l) => renderLeaf(ctx, rctx, s, l, met)).filter((p) => p.text);
        const clause = parts.map((p) => p.text).join('; ');
        const labels = [...new Set(parts.flatMap((p) => p.labels))];
        const profLabel = ctx.profileLabel[profileId] || '';
        // the book: "Refer: no. Nothing links them to the store-room key." (one sentence, its first letter a capital)
        const bookNo = ctx.book && !met;
        const said = bookNo ? clause.replace(/[.\s]+$/, '').replace(/^\p{Ll}/u, (ch) => ch.toUpperCase()) : clause;
        return { profileLabel: profLabel, met, clause, labels, line: fillString(bookNo ? S.bookWhyNo : (met ? S.whyYes : S.whyNo), { profile: profLabel, clause: said }) };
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
    const ctx = { ded, intel, S, people, info, globals: g, clues, slots: ded.slots || [], profileLabel, book: ded.casebook === 'book' };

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
        if (t.status !== D.STATUS.GUILTY) truthLine = fillString(ded.casebook === 'book' ? S.bookTruthClear : S.truthClear, { noun: nouns.clear });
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
        const heldCells = cellList.filter((c) => c.suspect === s && heldNow.has(c.fact));
        // the book: hearsay is not something the player held, so it goes under "What you were told" (bookHeadingTold)
        const isTold = (c) => ctx.book && !!factTold(intel[c.fact]);
        const held = heldCells.filter((c) => !isTold(c)).map((c) => labelOfFact(ctx, c.fact));
        const told = heldCells.filter(isTold).map((c) => labelOfFact(ctx, c.fact));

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

        // slice I: a call made while a clue that would have settled it was out of reach
        // The server snapshots it at call time (`outOfReach`, one fact id, written once with the verdict), so a cell the call's
        // own tamper faded afterwards never counts, and there is no line for a call that was never made.
        const calledNow = verdictRaw !== null && verdictRaw.kind !== 'none';
        const reachFact = (calledNow && (settling || notRuledOut) && typeof rvS.outOfReach === 'string' && !heldNow.has(rvS.outOfReach)) ? rvS.outOfReach : null;
        const outOfReachLine = reachFact ? fillString(S.debriefOutOfReach, { label: labelOfFact(ctx, reachFact) }) : null;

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

        // The Deduced stamp (plan 11.8): read from the reveal slice, else the case view; never computed here
        const dedRaw = isObj(rvS.deduced) ? rvS.deduced.profile : (isObj(cv.deduced) ? cv.deduced[s] : null);
        const deduced = outcome === 'right_guilty' && typeof dedRaw === 'string' && profileLabel[dedRaw] ? { profile: dedRaw, label: profileLabel[dedRaw] } : null;

        return {
            id: s, name, role: info[s].role,
            truth: { status: t.status, profile: t.matched, profileLabel: truthLabel, heldProfiles, line: truthLine },
            verdict, mark, outcome, outcomeWord, outcomeGood: good, outcomeIcon: good ? 'mark-tick' : 'mark-cross', deduced,
            held, told, heldNone: held.length ? null : fillString(S.heldNone, { name }), outOfReachLine, why, notRuledOut, alreadyHeld, settling, early, earlyLine, notes, otherProfile, byCount,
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
    const counts = { right_guilty: summary.rightGuilty, 'guilty total': summary.guiltyTotal, wrong_guilty: summary.wrongGuilty, right_clear: summary.rightClear };
    // the book: plain words, and no "0 of 0" (a count shows only when there is someone it counts)
    const bookParts = [summary.guiltyTotal > 0 ? fillString(S.bookSummaryNamed, counts) : null, summary.wrongGuilty > 0 ? fillString(S.bookSummaryWrong, counts) : null,
        summary.rightClear + summary.wrongGuilty > 0 ? fillString(S.bookSummaryClear, counts) : null].filter(Boolean);
    summary.line = (ded.casebook === 'book' ? bookParts.join('. ') : fillString(S.summary, counts))
        + (summary.reasonedClears > 0 ? fillString(S.summaryReasoned, { reasoned: summary.reasonedClears }) : '')
        + (summary.early > 0 ? fillString(S.summaryEarly, { early: summary.early }) : '') + '.';

    // favours done for a guilty suspect
    const favourLine = (s) => {
        const f = isObj(reveal.favours) ? reveal.favours[s] : null;
        const authored = typeof f === 'string' ? f : (isObj(f) ? f.debriefLine : null);
        return typeof authored === 'string' && authored.trim() ? authored : fillString(S.favourNoLine, { name: info[s].name });
    };
    const favoursBackfired = (Array.isArray(cv.favours) ? cv.favours : [])
        .filter((s) => ded.favours?.[s]?.kind !== 'favour') // one that raises influence is no mistake
        .filter((s) => info[s] && truthAll[s] && truthAll[s].status === D.STATUS.GUILTY)
        .map((s) => ({ name: info[s].name, line: favourLine(s) }));

    // hearsay the player held that the full truth contradicts: one line each, with its source (mistakes-cost plan 6.3)
    // the authored past-tense line comes with the reveal only (MCI B R2): the bootstrap's facts never carry it
    const authoredLines = isObj(reveal.hearsayLines) ? reveal.hearsayLines : {};
    const lies = D.hearsayOf(ded, intel).filter((item) => heldNow.has(item.fact) && D.hearsayState(item, rctx) === 'F').map((item) => {
        const fact = intel[item.fact] || {};
        const p = people[item.source];
        const text = typeof fact.text === 'string' ? fact.text : '';
        return { fact: item.fact, suspect: item.suspect, source: item.source, sourceName: (p && p.name) || sourceWord(item.source, S), text, line: typeof authoredLines[item.fact] === 'string' && authoredLines[item.fact].trim() ? authoredLines[item.fact] : fillString(S.hearsayLie, { text }) };
    });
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
        headings: { hearsay: S.hearsayHeading, held: S.headingHeld, told: S.bookHeadingTold, why: S.headingWhy, note: S.headingNote, alreadyHeld: S.headingAlreadyHeld, settling: S.headingSettling, finish: S.finish, from: S.fromWord },
        cards: cards.map(({ _decided, _none, ...card }) => card),
        favoursBackfired, destroyed, saved, lies,
        closingLine: typeof reveal.closingLine === 'string' && reveal.closingLine ? reveal.closingLine : null,
        noBlame, noBlameLine,
        summary,
        finishLine: finishLineOf(ded, S, opts && opts.finishEnds)
    };
}


// ---------------------------------------------------------------- the icon board (ICON_BOARD_PLAN §1, §2.2, §9)
// Everything below reads held cells, the case view, in-session memory passed in by the caller and the doom view the
// caller passes in. It never calls truth, grade or gradeVerdict, and writes nothing.

/** The leaf rules (has, not has, markedAtLeast, atLeast) of a rule, in order. With `isTrue`, an `any` shows only its first true branch. */
function ruleLeaves(rule, isTrue) {
    const k = isObj(rule) ? keyOf(rule) : null;
    if (k === 'all') return rule.all.flatMap((r) => ruleLeaves(r, isTrue));
    if (k === 'any') {
        const t = isTrue ? rule.any.find(isTrue) : null;
        return (t ? [t] : rule.any).flatMap((r) => ruleLeaves(r, isTrue));
    }
    return [rule];
}

/**
 * The clue ids (and a marked flag) a rule that holds without counting rests on, for the "Fits" outline:
 * has gives its clue, markedAtLeast the marked tiles, atLeast its listed clues, not nothing; all gives every part, any its
 * first true branch.
 */
function supportOf(rule, s, ctx) {
    const k = keyOf(rule);
    const T = (r) => D.evalRule(r, s, ctx, { counting: false }) === 'T';
    if (k === 'has') return { clues: [rule.has], marked: false };
    if (k === 'markedAtLeast') return { clues: [], marked: true };
    if (k === 'atLeast') return { clues: rule.atLeast.of.slice(), marked: false };
    if (k === 'not') return { clues: [], marked: false };
    if (k === 'all') {
        const parts = rule.all.map((r) => supportOf(r, s, ctx));
        return { clues: parts.flatMap((x) => x.clues), marked: parts.some((x) => x.marked) };
    }
    if (k === 'any') {
        const first = rule.any.find(T);
        return first ? supportOf(first, s, ctx) : { clues: [], marked: false };
    }
    return { clues: [], marked: false };
}

/** The Sherlock click (§1.4): the profile's line holds on found tiles alone (counting off). Pure; the soundness test calls it. */
export function iconFits(ded, intel, heldIds, suspect, profileId) {
    const p = (ded.profiles || []).find((q) => q.id === profileId);
    if (!p) return false;
    const ctx = D.buildContext(heldIds, ded, intel);
    return D.evalRule(p.rule, suspect, ctx, { counting: false }) === 'T';
}

/** A case with personal quests (PQ S6b): the server's public view carries `quests`. Only then does the page show. */
export function isQuestsCase(ded) { return isObj(ded) && isObj(ded.quests) && Object.keys(ded.quests).length > 0; }

export { questActCounts };

/** The stamp ids of one quest id from the player's own acts (see questStampIds). */
export function questStampsFor(s, g, cv) {
    const handedIds = Array.isArray(cv && cv.quests) ? cv.quests : [];
    return questStampIds({
        revealed: g[`pq_${s}_revealed`] === true,
        handed: g[`pq_${s}_handed`] === true || handedIds.includes(s),
        beaten: g[`pq_${s}_beaten`] === true,
        wronged: g[`pq_${s}_wronged`] === true
    });
}

/** Whether the player has accused this member (case view `accused`: a list of ids or a map keyed by id; S5 writes it). */
function isAccused(cv, s) {
    const a = isObj(cv) ? cv.accused : null;
    if (Array.isArray(a)) return a.includes(s);
    return isObj(a) ? !!a[s] : false;
}

/**
 * The Quests page: one line per quest the player has taken, in the order the scenario lists them (a fixed order, never
 * by state, so nothing about a row moves when a member is revealed). Reads only public keys (title, want, room, item),
 * the player's own globals and the server's step ticks, which are the same whoever is in the circle.
 */
function buildQuestsPage({ ded, g, cv, info, social, questSteps, questItemIn, doomView, itemsHeld, closed, S }) {
    const Q = QUESTS_STRINGS;
    // the case is over: the hand-in choice is gone, so no row may still say "Ready to hand over. You cannot take it back."
    const over = closed === true;
    const people = peopleOf(social);
    const handedIds = Array.isArray(cv.quests) ? cv.quests : [];
    const steps = isObj(questSteps) ? questSteps : {};
    // T4 1b: the server names the container only once the player has opened it and while the item is still inside
    const itemIn = isObj(questItemIn) ? questItemIn : {};
    const bringLine = (s) => {
        const where = typeof itemIn[s] === 'string' ? itemIn[s].trim().slice(0, 80) : '';
        return where && !itemOkFor(s) ? fillString(Q.bringFrom, { where }) : Q.bring;
    };
    const itemOkFor = (s) => {
        const item = ded.quests[s] && ded.quests[s].item;
        return !(typeof item === 'string' && item) || (Array.isArray(itemsHeld) && itemsHeld.includes(item));
    };
    const rows = [];
    const topicCase = isObj(ded.topicClues);
    // a relic quest's request (the server's heard entry, how 'request'): it names the relic, and it lists the errand at once
    const heardList = Array.isArray(cv.heard) ? cv.heard.filter((e) => isObj(e)) : [];
    const requestOf = (s) => heardList.find((e) => e.how === 'request' && e.from === s) || null;
    for (const [s, q] of Object.entries(ded.quests)) {
        const handed = g[`pq_${s}_handed`] === true || handedIds.includes(s);
        const request = q.relic === true ? requestOf(s) : null;
        const taken = g[`pq_${s}_taken`] === true || handed || !!request;
        if (!taken) continue;
        // heading stays the person's name; with no suspect info and no people name, the quest title, then the raw id
        const titled = typeof q.title === 'string' ? q.title.trim() : '';
        const who = info[s] || { id: s, name: (people[s] || {}).name || titled || s, role: (people[s] || {}).role || '' };
        // a relic quest has no steps (the server answers []): no ticks, one plain line with the person and the relic
        const relicPlain = q.relic === true && !(Array.isArray(steps[s]) && steps[s].length > 0) && !(Array.isArray(q.stepLabels) && q.stepLabels.length > 0);
        // one tick for each step the server answers; a quest may have one step or several. An empty answer to a quest that
        // names its steps (nothing known yet) draws those steps undone.
        const labelCount = Array.isArray(q.stepLabels) ? q.stepLabels.length : 0;
        const t = relicPlain || !Array.isArray(steps[s]) ? null
            : steps[s].length ? steps[s].map((x) => x === true) : labelCount ? Array(labelCount).fill(false) : null;
        const stamps = questStampsFor(s, g, cv);
        const done = t ? t.filter(Boolean).length : null;
        const allDone = !!t && done === t.length;
        // the quest's own closedBy global (story-set, e.g. the chance went with a scene): the server refuses that hand-in too
        const closedByStory = typeof q.closedBy === 'string' && q.closedBy !== '' && g[q.closedBy] === true;
        // a burned or accused member's hand-in is refused by the server, so the row reads closed (plan 4.5)
        const shut = !handed && !stamps.length && (moodOf(g, s) === 'burned' || isAccused(cv, s) || over || closedByStory);
        // closed by the story: the scenario's closedText says why, in place of the bare "Closed." (plain text, the view sets textContent)
        const closedLine = shut && closedByStory && typeof q.closedText === 'string' && q.closedText.trim()
            ? q.closedText.trim().slice(0, 200) : Q.closed;
        const itemOk = !(typeof q.item === 'string' && q.item) || (Array.isArray(itemsHeld) && itemsHeld.includes(q.item));
        let state = 'open';
        if (handed || stamps.length || shut) state = 'closed';
        else if (allDone && itemOk) state = 'ready';
        else if (relicPlain && g[`pq_${s}_ready`] === true) state = 'ready';
        const who1 = (who && who.name) || titled || s;
        const relicItem = !relicPlain ? '' : (request && typeof request.item === 'string' && request.item.trim() ? request.item.trim().slice(0, 80)
            : (() => { const c = ded.clues && ded.clues[g[`pq_${s}_wants`]]; return c && typeof c.label === 'string' ? c.label.trim() : ''; })());
        // a knock-out settles an errand not handed in: there is nothing left to do, so no ticks, step names or reminders
        const settled = !handed && (stamps.includes('beaten') || stamps.includes('wronged'));
        const relicLine = !relicPlain || shut ? null : settled ? fillString(Q.relicOff, { name: who1 }) : handed ? fillString(relicItem ? Q.relicGiven : Q.relicGivenNone, { item: relicItem, name: who1 }) : state === 'ready'
            ? fillString(relicItem ? Q.relicHeld : Q.relicHeldNone, { item: relicItem, name: who1 })
            : fillString(relicItem ? Q.relicFind : Q.relicFindNone, { item: relicItem, name: who1 });
        const stampWord = { circle: Q.stampCircle, helped: Q.stampHelped, beaten: Q.stampBeaten, wronged: Q.stampWronged };
        // a topicClues case, handed in: the card shows only the outcome, and says whether they are in the Order, which the
        // hand-in has shown (pq_<s>_revealed, the stamp, the trust count). Nothing of it before the hand-in.
        const noun = isObj(ded.verdictNoun) && typeof ded.verdictNoun.guilty === 'string' ? ded.verdictNoun.guilty.trim() : '';
        const outcome = topicCase && handed && noun && S
            ? fillString(g[`pq_${s}_revealed`] === true ? S.questInOrder : S.questNotInOrder, { name: who1, noun: groupNoun(noun) }) : null;
        // a topicClues case: handed in is every step ticked, and named steps carry the only ticks (no second column)
        const named = !settled && !relicPlain && Array.isArray(q.stepLabels) && q.stepLabels.some((x) => typeof x === 'string' && x.trim());
        const shown = !topicCase ? t : handed ? Array((t && t.length) || labelCount || 2).fill(true) : t;
        rows.push({
            id: s, name: who.name || titled || s, role: who.role || '', staff: !info[s], title: titled, kind: q.kind,
            want: topicCase && handed ? '' : relicPlain && relicItem ? fillString(Q.relicWant, { item: relicItem }) : typeof q.want === 'string' ? q.want : '', ticks: settled || relicPlain ? null : shown, sideTicks: !(topicCase && named), state, relic: relicPlain,
            outcomeLine: outcome,
            // strike lost steps whenever the row is shut (burned, accused, case over or closedBy); never a handed or
            // stamped quest, since shut already excludes those (Helped must never look failed)
            lost: shut,
            // optional plain-words step names (scenario step.label via the public view); null when none is authored
            stepLabels: !settled && !relicPlain && Array.isArray(q.stepLabels) && q.stepLabels.some((x) => typeof x === 'string' && x.trim())
                ? q.stepLabels.map((x) => (typeof x === 'string' ? x.trim() : '')) : null,
            progress: handed ? Q.handed : settled || done === null ? '' : allDone ? (t.length === 2 ? Q.stepsDone : Q.stepsAll) : done === 1 ? Q.stepsSome : done ? fillString(Q.stepsCount, { done, total: t.length }) : Q.stepsNone,
            // a topicClues case: an open errand's want line already names the item, so no "Find <item>" line under it
            readyLine: relicPlain && relicLine ? (topicCase && relicItem && state === 'open' ? null : relicLine) : state === 'ready' ? Q.ready : shut ? closedLine : (!handed && !stamps.length && allDone ? bringLine(s) : null),
            stamps: stamps.map((id) => ({ id, word: stampWord[id] })),
            // handed in, not beaten, and the reveal chat over (`_seen` also takes the member out of the room): say where they went
            departedLine: g[`pq_${s}_revealed`] === true && g[`pq_${s}_seen`] === true && stamps.length === 1 && stamps[0] === 'circle'
                ? Q.departedCircle : null
        });
    }
    const gate = Number.isInteger(ded.gate) && ded.gate > 0 ? ded.gate : null;
    const n = Math.min(gate || 0, Math.max(0, Number(g.pq_gate_count) || 0));
    const counts = questActCounts(ded, g);
    const below = doomView && doomView.shown === true ? belowNowView({ level: doomView.level, tiers: ded.tiers, ...counts }) : null;
    const readyN = rows.filter((r) => r.state === 'ready').length;
    const openN = rows.filter((r) => r.state === 'open').length;
    // a topicClues case: the gate counts people outside the Order, and "member" means one inside it everywhere else
    const outside = topicCase && isObj(ded.verdictNoun) && typeof ded.verdictNoun.guilty === 'string' ? ded.verdictNoun.guilty.trim() : '';
    return {
        heading: Q.heading, empty: Q.empty, rows, readyN, openN,
        // the phone fold shows only this line until opened: ready first, else how many are still open
        summary: readyN ? fillString(Q.summaryReady, { n: readyN }) : openN ? fillString(Q.summaryOpen, { n: openN }) : Q.heading,
        gateLine: !gate ? null : outside && S ? fillString(S.questGateOutside, { noun: groupNoun(outside), n, k: gate }) : fillString(n ? Q.gate : Q.gateNone, { n, k: gate }),
        below,
        keyLines: [...(S && typeof S.keyMark === 'string' && S.keyMark ? [S.keyMark] : []), Q.keyOne, Q.keyTwo, (S && S.keyBar) || Q.keyBar],
        // a topicClues case: the rules go at the top of the Quests page, and only those about what is on it (the case's own
        // key line). The two "sign" rules belong to the lodge's role sets and no trust bar is on the page, so neither shows.
        rules: ded && typeof ded.topicClues === 'object' && ded.topicClues !== null && !Array.isArray(ded.topicClues)
            && S && typeof S.keyMark === 'string' && S.keyMark ? [S.keyMark] : null
    };
}

/** The favours (kind 'favour') done in a topicClues case: `{ <suspect>: influence it gave }`. Never an evidence case's errand. */
function favoursDoneOf(ded, cv) {
    const gave = Number(ded.topicClues?.influence?.favour) || 0;
    const done = isObj(ded.favours) && Array.isArray(cv.favours) ? cv.favours : [];
    return Object.fromEntries(done.filter((s) => ded.favours[s]?.kind === 'favour').map((s) => [s, gave]));
}

/**
 * The casebook legend (opt-in: a case whose strings set legendHeading). One row per slot with the icons the slot can hold and
 * their words, then the case's own one-line notes. It lists what each icon IS, from the authored clue labels, never whose.
 * Null when the case sets no heading, so every other game draws nothing new.
 */
function legendOf(S, heads) {
    if (!S || typeof S.legendHeading !== 'string' || !S.legendHeading.trim()) return null;
    return {
        heading: S.legendHeading,
        rows: heads.map((hd) => ({ slot: hd.slot, icon: hd.icon, short: hd.short, label: hd.label, items: hd.supply.map((x) => ({ clue: x.clue, icon: x.icon, alt: x.alt, count: x.count, marked: x.marked })) })),
        notes: [S.legendStar, S.legendMail, S.legendNew].filter((x) => typeof x === 'string' && x.trim())
    };
}

function buildIconBoard(a) {
    const { ded, S, intel, g, cv, held, evals, cellList, slots, clues, info, nouns, suspects, closed, starOn, keyStarOn, settleN, cardsWithClue, unmarkedN } = a;
    const questsOn = isQuestsCase(ded);
    if (builtBoardView(S, ded) !== 'icons') return null;
    const keyLines = iconKeyLines(S, ded);
    const session = isObj(a.iconSession) ? a.iconSession : {};
    const lastVerdicts = isObj(a.lastVerdicts) ? a.lastVerdicts : {};
    const lineOf = (id) => keyLines.find((l) => l.profile === id) || null;
    const profileById = Object.fromEntries((ded.profiles || []).map((p) => [p.id, p]));
    const ctxNow = D.buildContext(held, ded, intel);

    // heads and supply pips: every clue icon in the slot, one pip per copy, filled once found. Never whose.
    const foundOf = (c) => cellList.filter((x) => x.clue === c && held.has(x.fact)).length;
    const heads = slots.map((y) => {
        const supply = Object.entries(clues).filter(([, def]) => def.slot === y.id).map(([c, def]) => {
            const count = Math.max(0, Number(def.count) || 0);
            const found = Math.min(foundOf(c), count);
            return { clue: c, icon: def.icon, alt: def.label || '', count, found, marked: keyStarOn && def.marked === true, allFound: count > 0 && found >= count };
        });
        return { slot: y.id, icon: (typeof y.icon === 'string' && y.icon) || null, short: (typeof y.short === 'string' && y.short) || y.label || '', label: y.label || '', supply, allFound: supply.length > 0 && supply.every((x) => x.allFound) };
    });
    const anyEmptyPip = heads.some((h) => h.supply.some((x) => x.found < x.count));

    const baseline = Array.isArray(session.baseline) ? new Set(session.baseline) : null;
    const tipSeen = session.tipSeen === true;
    const tipEnabled = ded.countTip !== false;

    const rows = suspects.map((sx) => {
        const s = sx.id;
        const tiles = [];
        for (const y of slots) {
            const slotCell = sx.slots.find((z) => z.id === y.id);
            for (const c of slotCell ? slotCell.cells : []) {
                if (c.state === 'shown') {
                    const def = clues[c.clue] || {};
                    const badges = [];
                    if (c.isNew) badges.push('new');
                    if (c.recovered) badges.push('recovered');
                    if (c.marked) badges.push('marked');
                    let aria = c.aria;
                    if (c.isNew) aria += S.cellNewSuffix;
                    if (c.marked) aria += fillString(S.cellMarkedSuffix, { 'marked label': ded.markedLabel || S.markedWord });
                    // the book's hover text (casebook-entries.js): the fact's sentence and its origin line (the record, else one agreed route)
                    const fx = intel[c.fact];
                    tiles.push({ slot: y.id, state: 'found', fact: c.fact, clue: c.clue, icon: def.icon, alt: c.label, short: (typeof def.short === 'string' && def.short) || c.label, aria, badges,
                        text: factText(fx, c.label), origin: factOrigin(S, fx, peopleOf(a.social)), ...(ded.casebook === 'book' && factTold(fx) ? { told: factTold(fx) } : {}) });
                } else {
                    const destroyed = c.state === 'destroyed';
                    const out = !destroyed && c.outOfReach === true;
                    const quiet = !destroyed && !out && c.quiet === true;
                    const why = quiet && typeof c.quietText === 'string' ? c.quietText : null;
                    const tmpl = destroyed ? S.tileDestroyed : out ? S.tileOutOfReach : quiet ? (why ? S.tileQuietText : S.tileQuiet) : S.tileUnknown;
                    let text = fillString(tmpl, { 'slot label': y.label || '', ...(why ? { why } : {}) });
                    // The column's own hint, on the plain not-found tile only; the same on every row
                    if (tmpl === S.tileUnknown && typeof y.emptyHint === 'string' && y.emptyHint) text = `${text.replace(/\.$/, '')}. ${y.emptyHint}`;
                    tiles.push({ slot: y.id, state: destroyed ? 'destroyed' : out ? 'out' : quiet ? 'quiet' : 'unknown', ...(out ? { short: S.outOfReach } : quiet ? { short: S.quietShort } : {}), alt: text, aria: text, badges: destroyed ? ['destroyed'] : out ? ['out'] : quiet ? ['quiet'] : [] });
                }
            }
        }
        const foundTiles = tiles.filter((t) => t.state === 'found').length;
        const full = tiles.length > 0 && foundTiles === tiles.length;
        const newlyFull = full && baseline !== null && !baseline.has(s);
        const row = {
            stamps: questsOn ? questStampsFor(s, g, cv).map((id) => ({ id, word: { circle: QUESTS_STRINGS.stampCircle, helped: QUESTS_STRINGS.stampHelped, beaten: QUESTS_STRINGS.stampBeaten, wronged: QUESTS_STRINGS.stampWronged }[id] })) : [],
            suspect: s, tiles, full, newlyFull, fullText: full ? fillString(S.rowFull, { k: tiles.length }) : null,
            fits: null, result: null,
            hearsay: (sx.hearsay || []).map((x) => ({ ...x, icon: (clues[x.clue] || {}).icon, short: (clues[x.clue] && clues[x.clue].short) || x.label, origin: originLine(S, intel[x.fact] && intel[x.fact].origin, peopleOf(a.social)) }))
        };
        // the Sherlock click: a mark with a picked line, still open, and the line holds on found tiles alone
        const picked = sx.mark === 'guilty' && !sx.locked && !closed && sx.profile && profileById[sx.profile] ? profileById[sx.profile] : null;
        if (picked && D.evalRule(picked.rule, s, ctxNow, { counting: false }) === 'T') {
            const sup = supportOf(picked.rule, s, ctxNow);
            const tileIdx = [];
            tiles.forEach((t, i) => {
                if (t.state !== 'found') return;
                if (sup.clues.includes(t.clue) || (sup.marked && clues[t.clue] && clues[t.clue].marked === true)) tileIdx.push(i);
            });
            const own = cellList.filter((x) => x.suspect === s && held.has(x.fact)).map((x) => x.fact).join(',');
            row.fits = { profile: picked.id, tileIdx, sig: own, live: fillString(S.fitsLive, { name: sx.name, clues: tileIdx.map((i) => (clues[tiles[i].clue] || {}).label || tiles[i].alt).join(` ${S.partsAnd} `), 'profile label': picked.label }) };
        }
        row.result = buildStrip({ a, s, sx, tiles, keyLines, lineOf, profileById, lastVerdicts, ctxNow });
        return row;
    });

    const fullRows = rows.filter((r) => r.full).map((r) => r.suspect);
    const tipRow = tipEnabled && !tipSeen && anyEmptyPip ? rows.find((r) => r.newlyFull) : null;
    const tip = { enabled: tipEnabled, seen: tipSeen, fire: !!tipRow, text: S.countTip };
    const pulsed = rows.some((r) => r.newlyFull);

    // the ready chip: one switch, the `nudge` value (§1.9)
    const mode = ded.nudge;
    const chipOn = mode === 'summary' || mode === undefined || mode === null
        || (mode === 'afterTip' && (tipSeen || tip.fire))
        || (mode === 'afterFull' && (session.fullPulsed === true || pulsed));
    const guardsOk = !closed && settleN > 0 && cardsWithClue >= 2 && unmarkedN >= 2;
    const ready = !questsOn && chipOn && guardsOk ? settleN : null;
    const k = !questsOn && Number.isInteger(ded.guiltyCount) ? ded.guiltyCount : null; // a quests case shows no count (plan 4.2)
    const dv = isObj(a.doomView) ? a.doomView : null;

    return {
        guiltyCount: k,
        ready,
        readyAppears: ready !== null && session.readySeen !== true,
        keyHeading: S.keyHeading,
        keyLines,
        quests: questsOn ? buildQuestsPage({ ded, g, cv, info, social: a.social, questSteps: a.questSteps, questItemIn: a.questItemIn, itemsHeld: a.itemsHeld, doomView: dv, closed, S }) : null,
        legend: legendOf(S, heads),
        canSearch: cv.searchBody === true,
        favoursDone: favoursDoneOf(ded, cv),
        earlyCaught: Array.isArray(cv.earlyCaught) ? cv.earlyCaught : [], // members stopped early on proof (the server's list, filled at the settle)
        heads,
        rows,
        full: fullRows,
        anyEmptyPip,
        tip,
        tideChip: dv ? { shown: dv.shown === true, readout: dv.readout === undefined ? null : dv.readout, labels: dv.labels === undefined ? null : dv.labels, level: typeof dv.level === 'number' ? dv.level : null } : null,
        labels: {
            keyGuilty: k === null ? null : fillString(S.keyGuilty, { k }), bookKeyGuilty: k === null ? null : fillString(S.bookKeyGuilty, { k }), readyChip: ready === null ? null : fillString(S.readyChip, { n: ready }),
            wordsToggle: S.wordsToggle, fitsStamp: S.fitsStamp, deducedStamp: S.deducedStamp, byCount: S.byCount, noneFit: S.noneFit, holdNow: S.holdNow, allFound: S.allFound,
            countTip: S.countTip, readyLive: S.readyLive, guiltyNoun: nouns.guilty, clearNoun: nouns.clear
        },
        wordsDefault: false
    };
}

/** The leaves of a line at a held set, as the strip shows them: tri-state, with by-count and the tiles behind each. */
function triLeaves(a, s, tiles, rule, heldSet, stored = null) {
    const { ded, S, intel } = a;
    const clues = ded.clues || {};
    const ctx = D.buildContext(heldSet, ded, intel);
    const out = [];
    // The trace entry for a forced mark names a clue but not which markedAtLeast term it served, and the engine does not
    // limit a line to one such term. So a stored entry is matched to a marked term only when the line has exactly one;
    // with two or more the outline falls back to what is counted now (never a wrong leaf outlined from the stored trace).
    const leaves = ruleLeaves(rule, (r) => D.evalRule(r, s, ctx, null) === 'T');
    const markedTerms = leaves.filter((l) => isObj(l) && keyOf(l) === 'markedAtLeast').length;
    for (const leaf of leaves) {
        const term = iconTerm(S, ded, leaf);
        if (!term) continue;
        let value = D.evalRule(leaf, s, ctx, null);
        const reduced = D.evalRule(leaf, s, ctx, { counting: false });
        const mine = tiles.map((t, i) => [t, i]).filter(([t]) => t.state === 'found' && heldSet.has(t.fact));
        const listed = term.kind === 'atLeast' || term.kind === 'notAtLeast' ? term.of.map((x) => x.clue) : null;
        const tilesFor = term.kind === 'marked' ? mine.filter(([t]) => clues[t.clue] && clues[t.clue].marked === true).map(([, i]) => i)
            : listed ? mine.filter(([t]) => listed.includes(t.clue)).map(([, i]) => i)
                : mine.filter(([t]) => t.clue === term.clue).map(([, i]) => i);
        const item = { term, value, byCount: value !== 'U' && value !== reduced, tiles: tilesFor };
        // the Deduced stamp's gold outline (plan 11.8): the leaves the stored call-time byCount names, else the ones counted now
        if (stored) item.deduced = stored.mode === 'stored' && !(term.kind === 'marked' && markedTerms > 1) ? storedCounted(stored.byCount, term) : item.byCount;
        if (value === 'F') {
            if (term.kind === 'not' || term.kind === 'notAtLeast') item.brokeBy = tilesFor.slice();
            else if (term.kind === 'has') {
                const y = (ded.slots || []).find((z) => z.id === clues[term.clue].slot);
                item.brokeBy = y && y.perSuspect === 'exactlyOne' ? mine.filter(([t]) => t.slot === y.id && t.clue !== term.clue).map(([, i]) => i) : [];
            }
        }
        out.push(item);
    }
    return out;
}

/**
 * Whether a stored call-time byCount entry ({ clue, how }) names a strip term: a clue for has/not, one of the listed clues
 * for atLeast, a forced mark for marked.
 */
function storedCounted(byCount, term) {
    if (term.kind === 'atLeast' || term.kind === 'notAtLeast') return byCount.some((e) => term.of.some((x) => x.clue === e.clue));
    return byCount.some((e) => (term.kind === 'marked' ? e.how === 'markedForced' : e.clue === term.clue));
}

function buildStrip({ a, s, sx, tiles, keyLines, lineOf, profileById, lastVerdicts, ctxNow }) {
    const { ded, S, intel, cv, nouns, held } = a;
    const live = !!isObj(lastVerdicts[s]) && typeof lastVerdicts[s].outcome === 'string';
    const outcome = live ? lastVerdicts[s].outcome : (isObj(cv.outcomes) && typeof cv.outcomes[s] === 'string' ? cv.outcomes[s] : null);
    if (!['right_guilty', 'wrong_guilty', 'missed_guilty', 'right_clear'].includes(outcome)) return null;
    const lv = live ? lastVerdicts[s] : null;
    const heldSet = live && Array.isArray(lv.heldAtCall) ? new Set(lv.heldAtCall) : held;
    const saved = readMark(a.g, s);
    const pick = saved && saved.mark === 'guilty' && saved.profile && profileById[saved.profile] ? saved.profile : null;
    const stamp = { badge: outcome === 'right_guilty' || outcome === 'right_clear' ? 'tick' : 'cross', noun: outcome === 'right_guilty' || outcome === 'missed_guilty' ? nouns.guilty : nouns.clear };
    const res = { outcome, stamp, line: null, case: null, leaves: [], tide: [], live, heldNow: !live, text: null, lines: null };
    if (live && Array.isArray(lv.doomEntries)) res.tide = lv.doomEntries.filter((e) => isObj(e)).map((e) => ({ amount: e.amount, reason: e.reason || '', level: e.level }));
    // The Deduced stamp is read from the case view and never computed here (plan 11.8)
    const dedProfile = outcome === 'right_guilty' && isObj(cv.deduced) && typeof cv.deduced[s] === 'string' && profileById[cv.deduced[s]] ? cv.deduced[s] : null;
    const rvSuspect = isObj(ded.reveal) && isObj(ded.reveal.suspects) && isObj(ded.reveal.suspects[s]) ? ded.reveal.suspects[s] : null;
    let stored = null;
    if (dedProfile) {
        // the stored byCount is the call-time trace of the first matched profile (the first of the stored `profiles`)
        const storedOk = rvSuspect && Array.isArray(rvSuspect.byCount) && Array.isArray(rvSuspect.profiles) && rvSuspect.profiles[0] === dedProfile;
        stored = storedOk ? { mode: 'stored', byCount: rvSuspect.byCount.filter((e) => isObj(e)) } : { mode: 'now' };
    }
    const tri = (p) => triLeaves(a, s, tiles, p.rule, heldSet, p.id === dedProfile ? stored : null);
    const broken = () => D.brokenClause(s, heldSet, ded, intel).filter((e) => e.leaves.length);
    const leavesOfBroken = (entries) => {
        const out = [];
        for (const e of entries) {
            const p = profileById[e.profile];
            for (const l of tri({ rule: { all: e.leaves.length ? e.leaves : [p.rule] } })) {
                if (!out.some((o) => JSON.stringify(o.term) === JSON.stringify(l.term))) out.push(l);
            }
        }
        return out;
    };
    const fitsNow = (p) => D.evalRule(p.rule, s, D.buildContext(heldSet, ded, intel), { counting: false }) === 'T';
    const profiles = ded.profiles || [];

    if (outcome === 'wrong_guilty') {
        const entries = broken();
        if (entries.length) {
            const chosen = (pick && entries.find((e) => e.profile === pick)) || (entries.length === 1 ? entries[0] : null);
            res.case = 'a';
            res.line = chosen ? lineOf(chosen.profile) : null;
            res.leaves = leavesOfBroken(chosen ? [chosen] : entries);
        } else if (pick) {
            res.case = 'b'; res.line = lineOf(pick); res.leaves = tri(profileById[pick]);
        } else if (profiles.length === 1) {
            res.case = 'c'; res.line = lineOf(profiles[0].id); res.leaves = tri(profiles[0]);
        } else {
            res.case = 'd'; res.text = S.noneFit;
        }
    } else if (outcome === 'missed_guilty') {
        const tp = live && isObj(lv.truth) && profileById[lv.truth.profile] ? profileById[lv.truth.profile] : null;
        if (tp) {
            res.line = lineOf(tp.id); res.leaves = tri(tp);
        } else if (live) {
            if (Number.isInteger(ded.guiltyCount)) res.text = fillString(S.settledByCount, { k: ded.guiltyCount });
        } else {
            // after a reload the profile is unknown: the lines their found tiles do not rule out
            const open = profiles.filter((p) => D.evalRule(p.rule, s, D.buildContext(heldSet, ded, intel), null) !== 'F');
            res.lines = open.map((p) => ({ line: lineOf(p.id), leaves: tri(p) }));
            if (open.length === 1) { res.line = res.lines[0].line; res.leaves = res.lines[0].leaves; }
        }
    } else if (outcome === 'right_guilty' && dedProfile) {
        // pinned to the stamp's profile; its leaves are what you hold now after a reload (holdNow), outlined from the stored call
        res.line = lineOf(dedProfile); res.leaves = tri(profileById[dedProfile]);
        res.deduced = { profile: dedProfile };
    } else if (outcome === 'right_guilty') {
        const fitting = (pick && profileById[pick] && fitsNow(profileById[pick]) ? profileById[pick] : null) || profiles.find(fitsNow) || null;
        const m = fitting ? null : D.matchedClause(s, heldSet, ded, intel);
        if (fitting) {
            res.line = lineOf(fitting.id); res.leaves = tri(fitting);
        } else if (m) {
            res.line = lineOf(m.profile); res.leaves = tri(profileById[m.profile]);
        } else if (D.evaluateAll(heldSet, ded, intel)[s].decidedBy === 'count') {
            res.case = 'count';
            res.text = Number.isInteger(ded.guiltyCount) ? fillString(S.settledByCount, { k: ded.guiltyCount }) : S.settledByCountPlain;
        } else {
            res.case = 'e'; res.text = S.noLineComplete;
            if (pick) { res.line = lineOf(pick); res.leaves = tri(profileById[pick]); }
        }
    } else {
        const entries = broken();
        res.leaves = leavesOfBroken(entries);
        if (entries.length === 1) res.line = lineOf(entries[0].profile);
    }
    return res;
}
