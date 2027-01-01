/**
 * Social deduction: the rule evaluator and the grader (deduction plan §4.3, §5.1).
 *
 * Pure: no DOM, no browser globals, no randomness, no module dependencies, no side effects at load. The runtime,
 * the board, the debrief and the node tests call it; the validator and the server run its Ruby
 * twin (§5.8) against the same conformance file (test/js/fixtures/social_deduction/conformance.json).
 *
 * Values are 'T', 'F' or 'U'. A suspect is guilty when any profile is T, clear when every profile is F,
 * and undetermined otherwise. With `guiltyCount` set, evaluateAll applies §4.3's stated-count step once
 * after every suspect's own status.
 *
 * Inputs:
 *   deduction   the `social.deduction` block: suspects, slots [{ id, perSuspect }], clues { id: { slot,
 *               count, marked } }, profiles [{ id, rule }], optional guiltyCount, optional skeleton
 *               { <factId>: { suspect, slot } } (the browser's public view, §4.1).
 *   intelFacts  `social.intelFacts`; a cell is an entry with a `deduction: { suspect, clue }` field.
 *   heldIds     ids of the facts the player holds (array or Set).
 *
 * Held cells are enough: every held-set function reads only the skeleton, the public clues and the
 * held cells' own entries. truth, grade, gradeVerdict, settlingFacts and deciders read unheld cells
 * (server and debrief only).
 */

export const STATUS = { GUILTY: 'guilty', CLEAR: 'clear', OPEN: 'undetermined' };

const RULE_KEYS = ['has', 'not', 'all', 'any', 'markedAtLeast', 'atLeast'];
// Leaf kinds: rules with no sub-rule.
const LEAF_KEYS = ['has', 'markedAtLeast', 'atLeast'];

// { n, of } with exactly those keys, n an integer >= 1, of an array of at least n distinct known clue ids.
function atLeastOk(v, known) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return false;
    const keys = Object.keys(v).sort();
    if (keys.length !== 2 || keys[0] !== 'n' || keys[1] !== 'of') return false;
    const { n, of } = v;
    return Number.isInteger(n) && n >= 1 && Array.isArray(of) && of.every((c) => typeof c === 'string' && known.has(c))
        && new Set(of).size === of.length && of.length >= n;
}
const keyOf = (rule) => Object.keys(rule)[0];
const asSet = (ids) => (ids instanceof Set ? ids : new Set(ids || []));
const slotIds = (deduction) => (Array.isArray(deduction?.slots) ? deduction.slots.map((y) => y && y.id) : []);
const cluesOf = (deduction) => (deduction && deduction.clues) || {};

/** The cells, in fact order: [{ fact, suspect, clue, slot, marked }]. Undeclared suspect, clue or slot: left out. */
export function cellsOf(deduction, intelFacts) {
    const suspects = new Set(Array.isArray(deduction?.suspects) ? deduction.suspects : []);
    const slots = new Set(slotIds(deduction));
    const clues = cluesOf(deduction);
    const facts = intelFacts || {};
    const out = [];
    if (deduction && deduction.skeleton) {
        for (const [fact, sk] of Object.entries(deduction.skeleton)) {
            if (!sk || !suspects.has(sk.suspect) || !slots.has(sk.slot)) continue;
            const d = facts[fact] && facts[fact].deduction;
            let clue = null;
            if (d && Object.prototype.hasOwnProperty.call(clues, d.clue) && clues[d.clue].slot === sk.slot) clue = d.clue;
            out.push({ fact, suspect: sk.suspect, clue, slot: sk.slot, marked: clue ? clues[clue].marked === true : false });
        }
        return out;
    }
    for (const [fact, entry] of Object.entries(facts)) {
        const d = entry && entry.deduction;
        if (!d || !suspects.has(d.suspect) || !Object.prototype.hasOwnProperty.call(clues, d.clue)) continue;
        const slot = clues[d.clue].slot;
        if (!slots.has(slot)) continue;
        out.push({ fact, suspect: d.suspect, clue: d.clue, slot, marked: clues[d.clue].marked === true });
    }
    return out;
}

/**
 * The hearsay items (mistakes-cost plan 6): intel facts with a `hearsay` block and no `deduction` block, whose suspect
 * and clue are declared. [{ fact, suspect, clue, slot, source }] in fact order. Never a cell: cellsOf does not read them,
 * so no evaluation, count or grade ever sees one. A fact that has both blocks is a cell, not hearsay.
 */
export function hearsayOf(deduction, intelFacts) {
    const suspects = new Set(Array.isArray(deduction?.suspects) ? deduction.suspects : []);
    const clues = cluesOf(deduction);
    const out = [];
    for (const [fact, entry] of Object.entries(intelFacts || {})) {
        const hs = entry && entry.hearsay;
        if (!hs || entry.deduction || !suspects.has(hs.suspect) || !Object.prototype.hasOwnProperty.call(clues, hs.clue)) continue;
        const item = { fact, suspect: hs.suspect, clue: hs.clue, slot: clues[hs.clue].slot, source: typeof hs.source === 'string' ? hs.source : '' };
        // a dealt card's stance and the slot's mark clue (a save dealt before these were written has neither)
        if ((hs.says === 'mark' || hs.says === 'clean') && Object.prototype.hasOwnProperty.call(clues, hs.markClue) && clues[hs.markClue].slot === item.slot) {
            item.says = hs.says;
            item.markClue = hs.markClue;
        }
        out.push(item);
    }
    return out;
}

/**
 * What the confirmed cells say about one hearsay item: 'T' (the claim is confirmed), 'F' (a confirmed cell contradicts it)
 * or 'U' (nothing settles it). Read from the tiles the player holds for that suspect and slot alone: no clue counts, so a
 * claim is never settled before the player holds a tile for its slot, and the same answer for a guilty or an innocent
 * subject (no profile, verdict or solution is read). A cell with no tile in the client data (withheld until earned) is
 * unknown, not empty. A dealt card (`says`) is read against the slot's mark clue: a 'clean' card is true when the slot
 * holds no mark. An older save's card (no `says`) is read against its own clue.
 */
export function hearsayState(item, ctx) {
    const clue = item.says ? item.markClue : item.clue;
    const def = ctx.clues[clue];
    const box = def && ctx.cells[item.suspect] && ctx.cells[item.suspect][def.slot];
    if (!box || box.revealed.length === 0) return 'U';
    const v = box.revealed.includes(clue) ? 'T' : hiddenOf(ctx, item.suspect, def.slot) === 0 ? 'F' : 'U';
    return item.says === 'clean' ? flip(v) : v;
}

/**
 * A note Mythos made (hearsay source 'mythos', fact 'mythos_<cell>') shows as unsettled until the player holds the cell
 * it came from: Mythos can't name a clue already held when it is wrong, so an earlier answer would tell right from wrong.
 */
export function mythosUnchecked(item, held) {
    return item.source === 'mythos' && !asSet(held).has(String(item.fact).replace(/^mythos_/, ''));
}

/** Shape check of a rule (§4.3). Returns error strings; empty when the rule is well formed. */
export function validateRule(rule, clueIds) {
    const known = asSet(clueIds);
    const errors = [];
    const walk = (r, path) => {
        if (!r || typeof r !== 'object' || Array.isArray(r)) { errors.push(`${path}: not a rule object`); return; }
        const keys = Object.keys(r);
        if (keys.length !== 1) { errors.push(`${path}: a rule has exactly one key, got ${keys.length}`); return; }
        const k = keys[0];
        if (!RULE_KEYS.includes(k)) { errors.push(`${path}: unknown key '${k}'`); return; }
        const v = r[k];
        if (k === 'has') {
            if (typeof v !== 'string' || !known.has(v)) errors.push(`${path}: has names unknown clue '${v}'`);
        } else if (k === 'markedAtLeast') {
            if (!Number.isInteger(v) || v < 1) errors.push(`${path}: markedAtLeast must be an integer of at least 1`);
        } else if (k === 'atLeast') {
            if (!atLeastOk(v, known)) errors.push(`${path}: atLeast needs n (an integer of at least 1) and of (at least n distinct known clues)`);
        } else if (k === 'not') {
            walk(v, `${path}.not`);
        } else if (!Array.isArray(v) || v.length === 0) {
            errors.push(`${path}: ${k} takes one or more rules`);
        } else {
            v.forEach((c, i) => walk(c, `${path}.${k}[${i}]`));
        }
    };
    walk(rule, 'rule');
    return errors;
}

function assertProfiles(deduction) {
    const clueIds = Object.keys(cluesOf(deduction));
    for (const p of deduction.profiles || []) {
        const errs = validateRule(p && p.rule, clueIds);
        if (errs.length) throw new Error(`social-deduction: profile '${p && p.id}' ${errs.join('; ')}`);
    }
}

/**
 * The evaluation context for a held set: per suspect and slot the cell total, the revealed clues and
 * facts; seen and remaining per clue; hidden cells per slot over every suspect.
 */
export function buildContext(heldIds, deduction, intelFacts) {
    const held = asSet(heldIds);
    const clues = cluesOf(deduction);
    const ys = slotIds(deduction);
    const suspects = Array.isArray(deduction?.suspects) ? deduction.suspects : [];
    const cellList = cellsOf(deduction, intelFacts);
    const cells = {};
    for (const s of suspects) {
        cells[s] = {};
        for (const y of ys) cells[s][y] = { total: 0, revealed: [], facts: [], revFacts: [] };
    }
    const seen = {};
    for (const c of Object.keys(clues)) seen[c] = 0;
    for (const cell of cellList) {
        const box = cells[cell.suspect][cell.slot];
        box.total += 1;
        box.facts.push(cell.fact);
        if (held.has(cell.fact) && cell.clue) {
            box.revealed.push(cell.clue);
            box.revFacts.push(cell.fact);
            seen[cell.clue] += 1;
        }
    }
    const hiddenTot = {};
    for (const y of ys) {
        hiddenTot[y] = 0;
        for (const s of suspects) hiddenTot[y] += cells[s][y].total - cells[s][y].revealed.length;
    }
    const remaining = {};
    // A clue with no integer count (a dealt case authors none) has no "remaining": undefined, and no counting step reads it.
    for (const [c, d] of Object.entries(clues)) remaining[c] = Number.isInteger(d.count) ? d.count - seen[c] : undefined;
    return { deduction, intelFacts, held, clues, slots: ys, suspects, cellList, cells, seen, remaining, hiddenTot };
}

const hiddenOf = (ctx, s, y) => ctx.cells[s][y].total - ctx.cells[s][y].revealed.length;
const othersOf = (ctx, s, y) => ctx.hiddenTot[y] - hiddenOf(ctx, s, y);
const counted = (ctx, c) => Number.isInteger(ctx.remaining[c]);
const flip = (v) => (v === 'T' ? 'F' : v === 'F' ? 'T' : 'U');

// trace: optional array receiving byCount entries { clue, how }. opts.counting === false: the reduced
// evaluation behind decidedBy (no pigeonhole, no count elimination, no forced marked cells).
function evalNode(rule, s, ctx, opts, trace) {
    const counting = !(opts && opts.counting === false);
    const k = rule && typeof rule === 'object' ? keyOf(rule) : undefined;
    if (k === 'has') return evalHas(rule.has, s, ctx, counting, trace);
    if (k === 'atLeast') return evalAtLeast(rule.atLeast, s, ctx, counting, trace);
    if (k === 'not') return flip(evalNode(rule.not, s, ctx, opts, trace));
    if (k === 'all') {
        const vs = rule.all.map((r) => evalNode(r, s, ctx, opts, trace));
        return vs.includes('F') ? 'F' : vs.every((v) => v === 'T') ? 'T' : 'U';
    }
    if (k === 'any') {
        const vs = rule.any.map((r) => evalNode(r, s, ctx, opts, trace));
        return vs.includes('T') ? 'T' : vs.every((v) => v === 'F') ? 'F' : 'U';
    }
    if (k === 'markedAtLeast') {
        const m = markedCounts(s, ctx, counting);
        const n = rule.markedAtLeast;
        if (m.k + m.forced >= n) {
            if (m.k < n && trace) trace.push({ clue: m.firstForcedClue, how: 'markedForced' });
            return 'T';
        }
        if (m.k + m.extra < n) return 'F';
        return 'U';
    }
    throw new Error(`social-deduction: bad rule ${JSON.stringify(rule)}`);
}

function evalHas(c, s, ctx, counting, trace) {
    const def = ctx.clues[c];
    if (!def) throw new Error(`social-deduction: has names unknown clue '${c}'`);
    const y = def.slot;
    const box = ctx.cells[s] && ctx.cells[s][y];
    if (!box) return 'F';
    if (box.revealed.includes(c)) return 'T';
    if (counting && counted(ctx, c) && ctx.remaining[c] > othersOf(ctx, s, y)) {
        if (trace) trace.push({ clue: c, how: 'pigeonhole' });
        return 'T';
    }
    if (hiddenOf(ctx, s, y) === 0) return 'F';
    if (counting && counted(ctx, c) && ctx.remaining[c] <= 0) {
        if (trace) trace.push({ clue: c, how: 'count' });
        return 'F';
    }
    return 'U';
}

// "Any n of these clues" (topic clues plan A 2.6): T once n are certain, F once even every open cell that could still
// hold one cannot reach n. An open cell holds one clue, so per slot the room is the suspect's hidden cells there (less
// those already forced to another listed clue by pigeonhole) capped by the listed clues still open. The trace comes from
// evalHas on the clues that decided it, so no new trace kind. The twin of eval_at_least.
function evalAtLeast(spec, s, ctx, counting, trace) {
    const { n, of } = spec;
    const vals = {};
    for (const c of of) vals[c] = evalHas(c, s, ctx, counting, null);
    const t = of.filter((c) => vals[c] === 'T').length;
    let room = 0;
    for (const y of ctx.slots) {
        const box = ctx.cells[s][y];
        const inSlot = of.filter((c) => ctx.clues[c].slot === y);
        const forced = inSlot.filter((c) => vals[c] === 'T' && !box.revealed.includes(c)).length;
        const open = inSlot.filter((c) => vals[c] === 'U').length;
        room += Math.min(Math.max(hiddenOf(ctx, s, y) - forced, 0), open);
    }
    const result = t >= n ? 'T' : t + room < n ? 'F' : 'U';
    if (trace && result !== 'U') for (const c of of) if (vals[c] === result) evalHas(c, s, ctx, counting, trace);
    return result;
}

function markedCounts(s, ctx, counting) {
    let k = 0; let forced = 0; let extra = 0; let firstForcedClue = null;
    const forcedBySlot = [];
    for (const y of ctx.slots) {
        const box = ctx.cells[s][y];
        k += box.revealed.filter((c) => ctx.clues[c].marked === true).length;
        let M = 0;
        // Counted clues still force cells (a lower bound); an uncounted marked clue only removes the upper bound.
        let bounded = true;
        for (const [c, d] of Object.entries(ctx.clues)) {
            if (d.slot !== y || d.marked !== true) continue;
            if (counted(ctx, c)) M += Math.max(0, ctx.remaining[c]); else bounded = false;
        }
        const h = hiddenOf(ctx, s, y);
        const cnt = counting && bounded;
        extra += cnt ? Math.min(h, M) : h;
        const fy = counting ? Math.min(h, Math.max(0, M - othersOf(ctx, s, y))) : 0;
        if (fy > 0) {
            forcedBySlot.push({ slot: y, n: fy });
            if (!firstForcedClue) {
                firstForcedClue = Object.keys(ctx.clues).find((c) => ctx.clues[c].slot === y && ctx.clues[c].marked === true && counted(ctx, c) && ctx.remaining[c] > 0) || null;
            }
        }
        forced += fy;
    }
    return { k, forced, extra, firstForcedClue, forcedBySlot };
}

/** §4.3 value of a rule for a suspect. opts: { counting: false } for the reduced evaluation (internal). */
export function evalRule(rule, suspectId, ctx, opts) {
    const errs = validateRule(rule, Object.keys(ctx.clues));
    if (errs.length) throw new Error(`social-deduction: ${errs.join('; ')}`);
    return evalNode(rule, suspectId, ctx, opts, null);
}

const statusOfValues = (vs) => (vs.includes('T') ? STATUS.GUILTY : vs.every((v) => v === 'F') ? STATUS.CLEAR : STATUS.OPEN);

// Leaves that failed (brokenClause) and that matched (matchedClause), §5.1.
function failLeaves(rule, s, ctx) {
    const k = keyOf(rule);
    if (evalNode(rule, s, ctx, null, null) !== 'F') return [];
    if (LEAF_KEYS.includes(k)) return [rule];
    if (k === 'not') {
        const ik = keyOf(rule.not);
        if (LEAF_KEYS.includes(ik)) return [rule];
        return trueLeaves(rule.not, s, ctx).map((l) => (keyOf(l) === 'not' ? l.not : { not: l }));
    }
    if (k === 'all') return failLeaves(rule.all.find((r) => evalNode(r, s, ctx, null, null) === 'F'), s, ctx);
    if (k === 'any') return rule.any.flatMap((r) => failLeaves(r, s, ctx));
    return [];
}
function trueLeaves(rule, s, ctx) {
    const k = keyOf(rule);
    if (evalNode(rule, s, ctx, null, null) !== 'T') return [];
    if (LEAF_KEYS.includes(k)) return [rule];
    if (k === 'not') {
        const ik = keyOf(rule.not);
        if (LEAF_KEYS.includes(ik)) return [rule];
        return failLeaves(rule.not, s, ctx).map((l) => (keyOf(l) === 'not' ? l.not : { not: l }));
    }
    if (k === 'all') return rule.all.flatMap((r) => trueLeaves(r, s, ctx));
    if (k === 'any') return trueLeaves(rule.any.find((r) => evalNode(r, s, ctx, null, null) === 'T'), s, ctx);
    return [];
}

function dedupeTrace(trace) {
    const seen = new Set();
    return trace.filter((t) => {
        const key = `${t.clue} ${t.how}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
}

function evaluateOwn(s, ctx) {
    const deduction = ctx.deduction;
    const profiles = {};
    for (const p of deduction.profiles) profiles[p.id] = evalNode(p.rule, s, ctx, null, null);
    const status = statusOfValues(Object.values(profiles));
    const matchedProfile = deduction.profiles.find((p) => profiles[p.id] === 'T') || null;
    const trace = [];
    if (status === STATUS.GUILTY) trueLeaves(matchedProfile.rule, s, ctx).forEach((l) => evalNode(l, s, ctx, null, trace));
    else if (status === STATUS.CLEAR) deduction.profiles.forEach((p) => failLeaves(p.rule, s, ctx).forEach((l) => evalNode(l, s, ctx, null, trace)));
    let decidedBy = null;
    if (status !== STATUS.OPEN) {
        const reduced = statusOfValues(deduction.profiles.map((p) => evalNode(p.rule, s, ctx, { counting: false }, null)));
        decidedBy = reduced !== STATUS.OPEN ? 'card' : 'count';
    }
    return { status, profiles, matched: matchedProfile ? matchedProfile.id : null, byCount: dedupeTrace(trace), decidedBy };
}

function evaluateCtx(ctx) {
    const out = {};
    ctx.statedCount = new Set();
    for (const s of ctx.suspects) out[s] = evaluateOwn(s, ctx);
    const k = ctx.deduction.guiltyCount;
    if (Number.isInteger(k)) {
        const G = ctx.suspects.filter((s) => out[s].status === STATUS.GUILTY).length;
        const open = ctx.suspects.filter((s) => out[s].status === STATUS.OPEN);
        let to = null;
        if (G === k) to = STATUS.CLEAR;
        else if (G + open.length === k) to = STATUS.GUILTY;
        if (to) {
            for (const s of open) {
                out[s] = { ...out[s], status: to, matched: null, decidedBy: 'count', byCount: [{ clue: null, how: 'guiltyCount' }] };
                ctx.statedCount.add(s);
            }
        }
    }
    return out;
}

/**
 * The profile ids a call was settled on by counting alone (the "Deduced" stamp, plan section 11.8): the `T`
 * profiles of an evaluation that is guilty, decided by count (the reduced evaluation was still open) and has a
 * matched profile. The guiltyCount override sets matched to null, so a guilty-count-only call gets none.
 * Pure; a test-only export (the server computes it at the call, the client reads cv.deduced).
 */
export function countLines(e) {
    if (!e || e.status !== STATUS.GUILTY || e.decidedBy !== 'count' || e.matched === null || e.matched === undefined) return [];
    return Object.keys(e.profiles || {}).filter((id) => e.profiles[id] === 'T');
}

/** Every suspect's evaluation for a held set: { <sid>: { status, profiles, matched, byCount, decidedBy } }. */
export function evaluateAll(heldIds, deduction, intelFacts) {
    assertProfiles(deduction);
    return evaluateCtx(buildContext(heldIds, deduction, intelFacts));
}

/** One suspect's evaluation (with guiltyCount set it needs every suspect, so it runs evaluateAll). */
export function evaluateSuspect(suspectId, heldIds, deduction, intelFacts) {
    assertProfiles(deduction);
    const ctx = buildContext(heldIds, deduction, intelFacts);
    if (Number.isInteger(deduction.guiltyCount)) return evaluateCtx(ctx)[suspectId];
    return evaluateOwn(suspectId, ctx);
}

/** Every cell held (server and debrief only: it reads unheld cells). */
export function truth(deduction, intelFacts) {
    return evaluateAll(cellsOf(deduction, intelFacts).map((c) => c.fact), deduction, intelFacts);
}

export function isDecidable(suspectId, heldIds, deduction, intelFacts) {
    return evaluateSuspect(suspectId, heldIds, deduction, intelFacts).status !== STATUS.OPEN;
}

/** Outcome of one verdict against the truth. Anything but 'guilty' (clear, none, null) counts as clear. */
export function gradeVerdict(value, truthStatus) {
    const named = value === 'guilty';
    const guilty = truthStatus === STATUS.GUILTY;
    if (named) return guilty ? 'right_guilty' : 'wrong_guilty';
    return guilty ? 'missed_guilty' : 'right_clear';
}

export function grade(verdicts, deduction, intelFacts) {
    const t = truth(deduction, intelFacts);
    const v = verdicts || {};
    const perSuspect = {};
    const counts = { right_guilty: 0, wrong_guilty: 0, missed_guilty: 0, right_clear: 0, right: 0, total: 0 };
    for (const s of deduction.suspects) {
        const outcome = gradeVerdict(v[s] == null ? 'clear' : v[s], t[s].status);
        perSuspect[s] = outcome;
        counts[outcome] += 1;
        counts.total += 1;
    }
    counts.right = counts.right_guilty + counts.right_clear;
    return { perSuspect, counts };
}

function statusWith(s, held, deduction, intelFacts) {
    return evaluateSuspect(s, held, deduction, intelFacts).status;
}
function candidates(s, held, deduction, intelFacts) {
    const unheld = cellsOf(deduction, intelFacts).filter((c) => !held.has(c.fact));
    return [...unheld.filter((c) => c.suspect === s), ...unheld.filter((c) => c.suspect !== s)].map((c) => c.fact);
}

/** Every single unheld cell that alone decides the suspect (empty when decided, or only a pair or more decides). */
export function deciders(suspectId, heldIds, deduction, intelFacts) {
    const held = asSet(heldIds);
    if (statusWith(suspectId, held, deduction, intelFacts) !== STATUS.OPEN) return [];
    return candidates(suspectId, held, deduction, intelFacts)
        .filter((f) => statusWith(suspectId, new Set([...held, f]), deduction, intelFacts) !== STATUS.OPEN);
}

/** The smallest set of unheld cells that decides the suspect (§5.1 order); [] when already decided. */
export function settlingFacts(suspectId, heldIds, deduction, intelFacts) {
    const held = asSet(heldIds);
    if (statusWith(suspectId, held, deduction, intelFacts) !== STATUS.OPEN) return [];
    const cand = candidates(suspectId, held, deduction, intelFacts);
    const singles = cand.filter((f) => statusWith(suspectId, new Set([...held, f]), deduction, intelFacts) !== STATUS.OPEN);
    // A suspect can fit several profiles: prefer the clue that proves guilt on its own (the sigil) over one that only
    // completes a two-clue profile because of what is already held (the vestry door after the tattoo).
    const alone = singles.find((f) => statusWith(suspectId, new Set([f]), deduction, intelFacts) === STATUS.GUILTY);
    if (alone) return [alone];
    if (singles.length) return [singles[0]];
    for (let i = 0; i < cand.length; i += 1) {
        for (let j = i + 1; j < cand.length; j += 1) {
            if (statusWith(suspectId, new Set([...held, cand[i], cand[j]]), deduction, intelFacts) !== STATUS.OPEN) return [cand[i], cand[j]];
        }
    }
    const own = new Set(cellsOf(deduction, intelFacts).filter((c) => c.suspect === suspectId).map((c) => c.fact));
    return cand.filter((f) => own.has(f));
}

/** For a suspect decided clear: [{ profile, leaves }], one entry per profile. [] otherwise. */
export function brokenClause(suspectId, heldIds, deduction, intelFacts) {
    assertProfiles(deduction);
    const ctx = buildContext(heldIds, deduction, intelFacts);
    if (evaluateCtx(ctx)[suspectId].status !== STATUS.CLEAR) return [];
    return deduction.profiles.map((p) => ({ profile: p.id, leaves: failLeaves(p.rule, suspectId, ctx) }));
}

/** For a suspect decided guilty by a profile: { profile, leaves, counted, forced }. null otherwise. */
export function matchedClause(suspectId, heldIds, deduction, intelFacts) {
    assertProfiles(deduction);
    const ctx = buildContext(heldIds, deduction, intelFacts);
    const p = deduction.profiles.find((q) => evalNode(q.rule, suspectId, ctx, null, null) === 'T');
    if (!p) return null;
    const leaves = trueLeaves(p.rule, suspectId, ctx);
    const counted = [];
    const forced = [];
    for (const l of leaves) {
        if (keyOf(l) === 'atLeast') {
            for (const c of ctx.cellList) {
                if (c.suspect === suspectId && ctx.held.has(c.fact) && l.atLeast.of.includes(c.clue) && !counted.includes(c.fact)) counted.push(c.fact);
            }
            continue;
        }
        if (keyOf(l) !== 'markedAtLeast') continue;
        for (const y of ctx.slots) {
            ctx.cells[suspectId][y].revFacts.forEach((f) => {
                const cell = ctx.cellList.find((c) => c.fact === f);
                if (cell && cell.marked && !counted.includes(f)) counted.push(f);
            });
        }
        for (const fy of markedCounts(suspectId, ctx, true).forcedBySlot) {
            if (!forced.some((x) => x.slot === fy.slot)) forced.push(fy);
        }
    }
    const order = ctx.cellList.map((c) => c.fact);
    counted.sort((a, b) => order.indexOf(a) - order.indexOf(b));
    return { profile: p.id, leaves, counted, forced };
}

function heldDecidersCtx(s, ctx, evals) {
    const out = new Set();
    const st = evals[s].status;
    const heldCells = ctx.cellList.filter((c) => ctx.held.has(c.fact) && c.clue);
    if (ctx.statedCount.has(s)) {
        for (const t of ctx.suspects) {
            if (t === s || evals[t].status === STATUS.OPEN || ctx.statedCount.has(t)) continue;
            heldDecidersCtx(t, ctx, evals).forEach((f) => out.add(f));
        }
    } else if (st === STATUS.GUILTY) {
        const p = ctx.deduction.profiles.find((q) => evalNode(q.rule, s, ctx, null, null) === 'T');
        for (const l of trueLeaves(p.rule, s, ctx)) {
            if (keyOf(l) === 'has') heldCells.filter((c) => c.suspect === s && c.clue === l.has).forEach((c) => out.add(c.fact));
            if (keyOf(l) === 'markedAtLeast') heldCells.filter((c) => c.suspect === s && c.marked).forEach((c) => out.add(c.fact));
            if (keyOf(l) === 'atLeast') heldCells.filter((c) => c.suspect === s && l.atLeast.of.includes(c.clue)).forEach((c) => out.add(c.fact));
        }
    } else if (st === STATUS.CLEAR) {
        for (const p of ctx.deduction.profiles) {
            for (const l of failLeaves(p.rule, s, ctx)) {
                if (keyOf(l) === 'has') {
                    const y = ctx.clues[l.has].slot;
                    if (hiddenOf(ctx, s, y) === 0) ctx.cells[s][y].revFacts.forEach((f) => out.add(f));
                    else heldCells.filter((c) => c.clue === l.has).forEach((c) => out.add(c.fact));
                } else if (keyOf(l) === 'not' && keyOf(l.not) === 'has') {
                    heldCells.filter((c) => c.suspect === s && c.clue === l.not.has).forEach((c) => out.add(c.fact));
                } else if (keyOf(l) === 'atLeast') {
                    // too few could still be listed clues: every held cell of the suspect in a slot that holds a listed clue
                    const ys = l.atLeast.of.map((c) => ctx.clues[c].slot);
                    heldCells.filter((c) => c.suspect === s && ys.includes(c.slot)).forEach((c) => out.add(c.fact));
                } else if (keyOf(l) === 'not' && keyOf(l.not) === 'atLeast') {
                    heldCells.filter((c) => c.suspect === s && l.not.atLeast.of.includes(c.clue)).forEach((c) => out.add(c.fact));
                }
            }
        }
    }
    return ctx.cellList.map((c) => c.fact).filter((f) => out.has(f));
}

/** The held cells behind a decided status (fact order), for "You already held what settled it". */
export function heldDeciders(suspectId, heldIds, deduction, intelFacts) {
    assertProfiles(deduction);
    const ctx = buildContext(heldIds, deduction, intelFacts);
    const evals = evaluateCtx(ctx);
    if (evals[suspectId].status === STATUS.OPEN) return [];
    return heldDecidersCtx(suspectId, ctx, evals);
}

/** Fact ids whose se_intel_<id> global is exactly true. */
export function heldFromGlobals(globals, intelFacts) {
    const g = globals || {};
    return Object.keys(intelFacts || {}).filter((id) => g[`se_intel_${id}`] === true);
}

// profileSatisfiable: the rule in disjunctive normal form, each term a list of literals
// { has: c, neg } or { marked: n, neg }.
function dnf(rule, neg) {
    const k = keyOf(rule);
    if (k === 'has') return [[{ has: rule.has, neg }]];
    if (k === 'markedAtLeast') return [[{ marked: rule.markedAtLeast, neg }]];
    if (k === 'atLeast') return [[{ atLeast: rule.atLeast.n, of: rule.atLeast.of, neg }]];
    if (k === 'not') return dnf(rule.not, !neg);
    const conj = (k === 'all') !== neg;
    const parts = rule[k].map((r) => dnf(r, neg));
    if (!conj) return parts.flat();
    return parts.reduce((acc, terms) => acc.flatMap((a) => terms.map((t) => a.concat(t))), [[]]);
}

// A positive atLeast literal needs a suspect with room for n of its clues: per slot, at most the suspect's cells there
// (topicClues.tiles when no cell is dealt yet; one in an exactlyOne slot) and at most the listed clues that exist.
function atLeastTermProblem(term, deduction, perSlot, perSuspect) {
    const clues = cluesOf(deduction);
    const tc = deduction && deduction.topicClues;
    const tiles = tc && typeof tc === 'object' && tc.tiles && typeof tc.tiles === 'object' ? tc.tiles : null;
    for (const l of term) {
        if (!l.atLeast || l.neg) continue;
        const bySlot = {};
        for (const c of l.of) {
            if (clues[c] && clues[c].count >= 1) bySlot[clues[c].slot] = (bySlot[clues[c].slot] || 0) + 1;
        }
        const roomFor = (cellsIn) => Object.entries(bySlot).reduce((a, [y, n]) => {
            const cap = cellsIn(y);
            return a + (cap == null ? n : Math.min(cap, n));
        }, 0);
        let most;
        if (perSuspect) {
            most = 0;
            for (const cells of Object.values(perSuspect)) most = Math.max(most, roomFor((y) => cells[y] || 0));
        } else {
            most = roomFor((y) => (tiles ? (Number(tiles[y]) || 0) : perSlot[y] === 'exactlyOne' ? 1 : null));
        }
        if (l.atLeast > most) return `atLeast ${l.atLeast} but no suspect has room for ${l.atLeast} of them`;
    }
    return null;
}

function termProblem(term, deduction, perSuspect) {
    const clues = cluesOf(deduction);
    const perSlot = {};
    for (const s of deduction.slots || []) perSlot[s.id] = s.perSuspect;
    const pos = new Set(term.filter((l) => l.has && !l.neg).map((l) => l.has));
    const negs = new Set(term.filter((l) => l.has && l.neg).map((l) => l.has));
    for (const c of pos) {
        if (!clues[c] || !(clues[c].count >= 1)) return `has ${c} but clue '${c}' has count 0`;
        if (negs.has(c)) return `needs both has ${c} and not has ${c}`;
    }
    const bySlot = {};
    for (const c of pos) (bySlot[clues[c].slot] = bySlot[clues[c].slot] || []).push(c);
    for (const [y, cs] of Object.entries(bySlot)) {
        if (perSlot[y] === 'exactlyOne' && cs.length > 1) return `needs ${cs.join(' and ')} in the exactlyOne slot '${y}'`;
    }
    const atLeastProblem = atLeastTermProblem(term, deduction, perSlot, perSuspect);
    if (atLeastProblem) return atLeastProblem;
    const atLeast = Math.max(0, ...term.filter((l) => l.marked && !l.neg).map((l) => l.marked));
    if (atLeast > 0) {
        const supply = Object.values(clues).filter((d) => d.marked === true).reduce((a, d) => a + (Number.isInteger(d.count) ? d.count : 0), 0);
        if (atLeast > supply) return `markedAtLeast ${atLeast} but only ${supply} marked clues exist`;
        if (perSuspect) {
            const markedSlots = new Set(Object.values(clues).filter((d) => d.marked === true && d.count >= 1).map((d) => d.slot));
            let most = 0;
            for (const cells of Object.values(perSuspect)) {
                let n = 0;
                for (const y of markedSlots) n += cells[y] || 0;
                most = Math.max(most, n);
            }
            if (atLeast > most) return `markedAtLeast ${atLeast} but no suspect has more than ${most} cells in slots that hold marked clues`;
        }
    }
    const below = Math.min(Infinity, ...term.filter((l) => l.marked && l.neg).map((l) => l.marked));
    if (atLeast >= below) return `needs markedAtLeast ${atLeast} and fewer than ${below} marked clues`;
    return null;
}

/** DL4's static check: can any suspect's cells match the profile? -> { ok, reason }. */
export function profileSatisfiable(profile, deduction, intelFacts) {
    const errs = validateRule(profile && profile.rule, Object.keys(cluesOf(deduction)));
    if (errs.length) return { ok: false, reason: errs.join('; ') };
    const cells = cellsOf(deduction, intelFacts);
    let perSuspect = null;
    if (cells.length) {
        perSuspect = {};
        for (const c of cells) {
            perSuspect[c.suspect] = perSuspect[c.suspect] || {};
            perSuspect[c.suspect][c.slot] = (perSuspect[c.suspect][c.slot] || 0) + 1;
        }
    }
    let reason = null;
    for (const term of dnf(profile.rule, false)) {
        const problem = termProblem(term, deduction, perSuspect);
        if (!problem) return { ok: true, reason: null };
        if (!reason) reason = problem;
    }
    return { ok: false, reason };
}
