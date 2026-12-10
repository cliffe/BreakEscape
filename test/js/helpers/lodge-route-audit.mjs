// Route audit for eh_lodge (MISTAKES_COST_INFO_PLAN sections 7 and 11, slice A).
//
// Pure data: it reads the rendered scenario and the deduction evaluator (social-deduction.js, passed in as D),
// enumerates every minimal settling set per call, crosses tampers with talk closures into hands, and checks
//   - availability and independence (two sets that share no fact and no object),
//   - parts (every part of a profile a guilty suspect fits keeps two routes through different objects),
//   - contradiction (every false hearsay item stays contradictable),
//   - payoff (every physical route pays something its cheaper siblings do not).
//
// Model rules (plan 7.1, 7.2, section 3):
//   - A `via: npc` route is closed while its NPC is Cold or Burned. Taken from the stage, not from `closedBy`.
//   - A refused request closes only that request's own routes: (npc, kind) with kind show, gossip, witness or press.
//   - A tamper closes the routes that carry `closedBy: deduction_faded_<fact>` for each fact it lists.
//   - An `onEarn` chain counts as the objects it depends on: a mailbox route needs an open route to the fact whose
//     onEarn opens the account, and borrows that route's objects.
//   - Hearsay does not exist yet. Items are read from intelFacts entries carrying a `hearsay` block, if any.

export const MAX_SET_SIZE = 5;

// Friend pairs of plan 4.6 (the character entries do not carry `friend` yet).
export const FRIEND_PAIRS = [
    ['ded_l_quayle', 'ded_l_hargreaves'],
    ['ded_l_menon', 'ded_l_oduya'],
    ['ded_l_wrona', 'ded_l_steward'],
    ['ded_l_secretary', 'ded_l_steward'],
];
// The seven NPCs that get an influence number, plus Kwame, whose own model refuses at -40.
export const TALK_NPCS = ['ded_l_quayle', 'ded_l_menon', 'ded_l_oduya', 'ded_l_wrona', 'ded_l_hargreaves',
    'ded_l_steward', 'ded_l_secretary', 'ded_l_barman'];

// Gates reported (never failed) when two sets share one.
const ROOM_GATES = { lodge_office: 'office card', lodge_vestry: 'vestry lock' };

// Globals that fire a trigger route, mapped to the object that sets them.
const GLOBAL_OBJECTS = [
    [/^lodge_door_log_done$/, 'door_controller'],
    [/^lodge_vestry_log_done$/, 'vestry_reader'],
    [/^lodge_portal_/, 'portal_pc'],
];

// Cost of a route, for the payoff check: the same-or-lower-cost rule of plan 7.3.
const LOCK_COST = { key: 3, pin: 2, password: 2, biometric: 2 };
const ACCESS_TYPES = new Set(['key', 'keycard', 'id_card', 'lockpick', 'badge']);

const idsOf = (x) => (Array.isArray(x) ? x : x == null ? [] : [x]);
const short = (id) => String(id).replace(/^ded_l_/, '').replace(/^lodge_/, '');

export function indexScenario(sc) {
    const facts = sc.social.intelFacts;
    const ded = sc.social.deduction;
    const containers = new Map();
    for (const [rid, room] of Object.entries(sc.rooms)) {
        for (const o of room.objects || []) {
            const info = { obj: o.id, room: rid, locked: !!o.locked, lockType: o.lockType || null, type: o.type, node: o };
            containers.set(o.id, info);
            for (const c of o.contents || []) containers.set(c.id, { ...info, item: c });
        }
    }
    const triggers = new Map((sc.triggers || []).map((t) => [t.id, t]));
    const cells = Object.entries(facts).filter(([, f]) => f.deduction).map(([id, f]) => ({ id, ...f.deduction }));
    const cellById = new Map(cells.map((c) => [c.id, c]));
    return { sc, facts, ded, containers, triggers, cells, cellById };
}

function tamperFacts(ix) {
    // The wrong-call tamper sits in the doom block's escalation (wrongCount 1); word_out is a trigger.
    const wrong = [];
    (function walk(x) {
        if (Array.isArray(x)) return x.forEach(walk);
        if (!x || typeof x !== 'object') return;
        if (Array.isArray(x.escalation)) {
            for (const esc of x.escalation) {
                if (esc.wrongCount !== 1) continue;
                for (const a of esc.actions || []) if (a.type === 'deduction_tamper') wrong.push(...a.facts);
            }
        }
        Object.values(x).forEach(walk);
    })(ix.sc);
    const wordOut = ix.triggers.get('t_lodge_word_out');
    const word = (wordOut ? wordOut.actions : []).filter((a) => a.type === 'deduction_tamper').flatMap((a) => a.facts);
    return { wrong: [...new Set(wrong)], wordOut: [...new Set(word)] };
}

// The object a route reads from. Same object for every cell it carries (plan 7.1).
export function objectOf(ix, route, cell) {
    switch (route.via) {
    case 'npc': return `npc:${route.id}`;
    case 'osint': return `osint:${route.room}`;
    case 'object': return `object:${route.id}`;
    case 'mail': return `mailbox:${short(cell.suspect)}`;
    case 'trigger': {
        const t = ix.triggers.get(route.id);
        if (!t) throw new Error(`route ${route.id} names no trigger`);
        const itemId = t.where && t.where.itemId;
        if (itemId) {
            const c = ix.containers.get(itemId);
            if (!c) throw new Error(`route ${route.id}: no container holds ${itemId}`);
            return c.obj;
        }
        const g = String(t.on || '').replace(/^global_variable_changed:/, '');
        for (const [re, obj] of GLOBAL_OBJECTS) if (re.test(g)) return obj;
        throw new Error(`route ${route.id}: no object for trigger "${t.on}"`);
    }
    default: throw new Error(`route via ${route.via}: unknown`);
    }
}

export function routeKind(ix, route, cell) {
    if (route.via !== 'npc') return null;
    if (route.id === cell.suspect) return 'show';
    if (route.id === 'ded_l_barman') return 'press';
    if (ix.ded.suspects.includes(route.id)) return 'gossip';
    return 'witness';
}

// onEarn: the fact that opens this owner's account, for a mail route.
function accountFact(ix, cell) {
    const acct = `acct_lodge_${short(cell.suspect)}`;
    for (const [fact, actions] of Object.entries(ix.ded.onEarn || {})) {
        if ((actions || []).some((a) => a.type === 'set_global' && a.key === acct)) return fact;
    }
    return null;
}

function closedBySet(route) {
    return idsOf(route.closedBy);
}

export function routeClosed(ix, route, cell, hand) {
    if (closedBySet(route).some((g) => hand.globals.has(g))) return true;
    if (route.via === 'npc') {
        if (hand.cold.has(route.id)) return true;
        if (hand.refused.has(`${route.id}|${routeKind(ix, route, cell)}`)) return true;
    }
    return false;
}

// Every way of reading `cell` through `route` in `hand`: a list of object sets. [] when the route is closed.
export function routeOptions(ix, route, cell, hand, depth = 0) {
    if (routeClosed(ix, route, cell, hand)) return [];
    const own = objectOf(ix, route, cell);
    if (route.via !== 'mail') return [[own]];
    const dep = accountFact(ix, cell);
    if (!dep || depth > 3) return [[own]];
    const out = [];
    for (const r of ix.cellById.get(dep).routes) {
        for (const o of routeOptions(ix, r, ix.cellById.get(dep), hand, depth + 1)) out.push([own, ...o]);
    }
    return out;
}

export function factOptions(ix, cellId, hand) {
    const cell = ix.cellById.get(cellId);
    const out = [];
    for (const r of cell.routes) for (const o of routeOptions(ix, r, cell, hand)) out.push({ route: r, objects: o });
    return out;
}

export function objectRoom(ix, obj) {
    if (obj === 'door_controller') return 'lodge_office';
    if (obj === 'vestry_reader') return 'lodge_vestry';
    const c = ix.containers.get(obj);
    return c ? c.room : null;
}

// ---- Settling sets -----------------------------------------------------------------------------------------

export function settlingSets(ix, D, suspect, max = MAX_SET_SIZE) {
    const truth = D.truth(ix.ded, ix.facts)[suspect].status;
    const ids = ix.cells.map((c) => c.id);
    const found = [];
    const settles = (held) => D.evaluateSuspect(suspect, held, ix.ded, ix.facts).status === truth;
    const combo = (start, left, cur, onSet) => {
        if (left === 0) return onSet(cur);
        for (let i = start; i <= ids.length - left; i++) { cur.push(ids[i]); combo(i + 1, left - 1, cur, onSet); cur.pop(); }
    };
    for (let size = 1; size <= max; size++) {
        combo(0, size, [], (cur) => {
            if (found.some((f) => f.every((x) => cur.includes(x)))) return;
            if (settles(cur)) found.push(cur.slice());
        });
    }
    return { truth, sets: found };
}

// ---- Independence --------------------------------------------------------------------------------------------

function assignments(ix, factIds, hand) {
    // Option lists per fact, or null when any fact has no open route.
    const lists = factIds.map((f) => factOptions(ix, f, hand));
    return lists.some((l) => l.length === 0) ? null : lists;
}

// Pick one option per fact so that the union of objects avoids `used`; returns the union or null.
function pick(lists, i, used, acc) {
    if (i === lists.length) return acc;
    for (const opt of lists[i]) {
        if (opt.objects.some((o) => used.has(o))) continue;
        const next = new Set(acc);
        opt.objects.forEach((o) => next.add(o));
        const r = pick(lists, i + 1, used, next);
        if (r) return r;
    }
    return null;
}

// Two sets are independent when they share no fact and some route choice for each shares no object.
export function independentPair(ix, a, b, hand) {
    if (a.some((f) => b.includes(f))) return null;
    const la = assignments(ix, a, hand);
    const lb = assignments(ix, b, hand);
    if (!la || !lb) return null;
    // Choose B's objects first against nothing, then A against B's. Enumerate B options by backtracking.
    const tryB = (i, objsB) => {
        if (i === lb.length) {
            const usedB = new Set(objsB);
            const u = pick(la, 0, usedB, new Set());
            return u ? { a: [...u], b: [...usedB] } : null;
        }
        for (const opt of lb[i]) {
            const r = tryB(i + 1, [...objsB, ...opt.objects]);
            if (r) return r;
        }
        return null;
    };
    return tryB(0, []);
}

export function availableSets(ix, sets, hand) {
    return sets.filter((s) => s.every((f) => factOptions(ix, f, hand).length > 0));
}

export function twoIndependent(ix, sets, hand) {
    const avail = availableSets(ix, sets, hand);
    for (let i = 0; i < avail.length; i++) {
        for (let j = i + 1; j < avail.length; j++) {
            const r = independentPair(ix, avail[i], avail[j], hand);
            if (r) return { a: avail[i], b: avail[j], ...r, available: avail.length };
        }
    }
    return { available: avail.length, none: true };
}

// ---- Hands ---------------------------------------------------------------------------------------------------

export function tamperHands(ix) {
    const t = tamperFacts(ix);
    const g = (facts) => facts.map((f) => `deduction_faded_${f}`);
    return {
        none: [],
        wrong_call: g(t.wrong),
        word_out: g(t.wordOut),
        both: [...new Set([...g(t.wrong), ...g(t.wordOut)])],
    };
}

export function requestKinds(ix) {
    const out = new Set();
    for (const c of ix.cells) for (const r of c.routes) if (r.via === 'npc') out.add(`${r.id}|${routeKind(ix, r, c)}`);
    return [...out].sort();
}

export function closures(ix) {
    const list = [{ id: 'none', tier: 'none', cold: [], refused: [] }];
    for (const n of TALK_NPCS) list.push({ id: `cold:${short(n)}`, tier: 'single', cold: [n], refused: [] });
    for (const [a, b] of FRIEND_PAIRS) list.push({ id: `pair:${short(a)}+${short(b)}`, tier: 'pair', cold: [a, b], refused: [] });
    list.push({ id: 'all_talk', tier: 'all', cold: TALK_NPCS.slice(), refused: [] });
    for (const r of requestKinds(ix)) {
        const [npc, kind] = r.split('|');
        list.push({ id: `refused:${short(npc)}.${kind}`, tier: 'refused', cold: [], refused: [r] });
    }
    return list;
}

export function makeHand(tamperName, tamperGlobals, closure) {
    return {
        id: `${tamperName}/${closure.id}`, tamper: tamperName, closure: closure.id, tier: closure.tier,
        globals: new Set(tamperGlobals), cold: new Set(closure.cold), refused: new Set(closure.refused),
    };
}

// ---- Profile parts -------------------------------------------------------------------------------------------

// Parts of a rule: each `has` under an `all` is a part; an `any` of has-leaves is one part with alternatives.
export function partsOf(rule) {
    const leaves = (r) => {
        const k = Object.keys(r)[0];
        if (k === 'has') return [[r.has]];
        if (k === 'all') return r.all.flatMap(leaves);
        if (k === 'any') return r.any.every((x) => 'has' in x) ? [r.any.map((x) => x.has)] : r.any.flatMap(leaves);
        return [];
    };
    return leaves(rule);
}

export function suspectParts(ix, D, suspect) {
    const ctx = D.buildContext(ix.cells.map((c) => c.id), ix.ded, ix.facts);
    const out = [];
    for (const p of ix.ded.profiles) {
        if (D.evalRule(p.rule, suspect, ctx) !== 'T') continue;
        for (const alts of partsOf(p.rule)) out.push({ profile: p.id, clues: alts, key: `${p.id}/${alts.join('|')}` });
    }
    return out;
}

// Two routes through different objects for one part (any cell of the suspect carrying one of its clues).
export function partIndependent(ix, suspect, part, hand) {
    const opts = [];
    for (const c of ix.cells) {
        if (c.suspect !== suspect || !part.clues.includes(c.clue)) continue;
        for (const o of factOptions(ix, c.id, hand)) opts.push({ cell: c.id, ...o });
    }
    for (let i = 0; i < opts.length; i++) {
        for (let j = i + 1; j < opts.length; j++) {
            if (!opts[i].objects.some((o) => opts[j].objects.includes(o))) return { routes: opts.length, a: opts[i], b: opts[j] };
        }
    }
    return { routes: opts.length, none: true };
}

// ---- Contradiction -------------------------------------------------------------------------------------------

export function hearsayItems(ix) {
    return Object.entries(ix.facts).filter(([, f]) => f.hearsay).map(([id, f]) => ({ id, ...f.hearsay }));
}

// A hearsay item claims `suspect` has `clue`. It is false when the full truth says F; it stays contradictable when the
// cells the hand can still reach make the evaluator answer F for that clue.
export function contradictable(ix, D, item, hand) {
    const ctxAll = D.buildContext(ix.cells.map((c) => c.id), ix.ded, ix.facts);
    const truthValue = D.evalRule({ has: item.clue }, item.suspect, ctxAll);
    if (truthValue !== 'F') return { false: false };
    const reachable = ix.cells.filter((c) => factOptions(ix, c.id, hand).length > 0).map((c) => c.id);
    const ctx = D.buildContext(reachable, ix.ded, ix.facts);
    return { false: true, ok: D.evalRule({ has: item.clue }, item.suspect, ctx) === 'F' };
}

// ---- Payoff --------------------------------------------------------------------------------------------------

export function routeCost(ix, route, cell) {
    if (route.via === 'npc') return 1;
    if (route.via === 'object') return 0;
    if (route.via === 'osint') return 1;
    let cost = 0;
    let room = route.room;
    if (route.via === 'trigger') {
        const t = ix.triggers.get(route.id);
        const c = t.where && t.where.itemId ? ix.containers.get(t.where.itemId) : null;
        if (c) {
            room = c.room;
            if (c.locked) cost += LOCK_COST[c.lockType] || 2;
        } else cost += 1;
    } else if (route.via === 'mail') cost += 2;
    if (ROOM_GATES[room]) cost += 1;
    return cost;
}

// Every cell an object gives, over all routes that read from it (a door controller gives four, a phone two).
function objectCells(ix) {
    const map = new Map();
    for (const c of ix.cells) for (const r of c.routes) {
        const o = objectOf(ix, r, c);
        if (!map.has(o)) map.set(o, new Set());
        map.get(o).add(c.id);
    }
    return map;
}

// What a physical route pays besides its own cell: other cells at the same object, other cells its trigger grants,
// access items beside the clue item, clues about someone else (the container's other items that reveal facts).
export function routePayoff(ix, route, cell, byObject = objectCells(ix)) {
    const pay = { cells: [], access: [], aboutOthers: [] };
    pay.cells.push(...[...(byObject.get(objectOf(ix, route, cell)) || [])].filter((f) => f !== cell.id));
    if (route.via !== 'trigger') return pay;
    const t = ix.triggers.get(route.id);
    for (const a of t.actions || []) {
        if (a.type === 'grant_fact' && a.fact !== cell.id) pay.aboutOthers.push(a.fact);
    }
    const itemId = t.where && t.where.itemId;
    const c = itemId ? ix.containers.get(itemId) : null;
    if (c && c.node.contents) {
        for (const it of c.node.contents) {
            if (it.id === itemId) continue;
            if (ACCESS_TYPES.has(it.type) || it.unlocks || it.key_id || it.keyId) pay.access.push(it.id);
            for (const f of it.revealsFacts || []) pay.aboutOthers.push(f);
        }
    }
    return pay;
}

// A physical route is a gap when another route gives its cell strictly cheaper and it pays nothing of its own. Equal
// cost is two peers, not a gap (the plan's "same or lower" would flag both of a pair).
export function payoffGaps(ix) {
    const gaps = [];
    const byObject = objectCells(ix);
    for (const cell of ix.cells) {
        for (const r of cell.routes) {
            if (r.via === 'npc') continue; // talk routes: their payoff (influence, hearsay) lands with slices E and F
            const cost = routeCost(ix, r, cell);
            const rivals = cell.routes.filter((o) => o !== r && routeCost(ix, o, cell) < cost);
            if (!rivals.length) continue;
            const pay = routePayoff(ix, r, cell, byObject);
            if (pay.cells.length || pay.access.length || pay.aboutOthers.length) continue;
            gaps.push({ key: `${r.id || r.via}@${cell.id}`, route: r, cell: cell.id, cost,
                rivals: rivals.map((o) => `${o.id || o.via}(${routeCost(ix, o, cell)})`) });
        }
    }
    return gaps;
}

// ---- The audit -----------------------------------------------------------------------------------------------

export function runAudit(sc, D) {
    const ix = indexScenario(sc);
    const tampers = tamperHands(ix);
    const cl = closures(ix);
    const calls = ix.ded.suspects;
    const sets = {};
    for (const s of calls) sets[s] = settlingSets(ix, D, s);
    const parts = {};
    for (const s of calls) parts[s] = suspectParts(ix, D, s);

    const failures = {}; // key -> [hand ids]
    const fail = (key, hand) => { (failures[key] ||= []).push(hand.id); };
    const matrix = []; // informational rows: every hand and call
    const hearsay = hearsayItems(ix);
    const sharedGates = {};

    for (const [tname, tg] of Object.entries(tampers)) {
        for (const c of cl) {
            const hand = makeHand(tname, tg, c);
            const moderate = tname === 'both' && c.tier === 'pair';
            const severe = tname === 'both' && c.tier === 'all';
            const light = tname === 'none' && (c.tier === 'single' || c.tier === 'refused');
            for (const s of calls) {
                const r = twoIndependent(ix, sets[s].sets, hand);
                matrix.push({ hand: hand.id, call: s, available: r.available, independent: !r.none });
                if (moderate && r.none) fail(`moderate:call:${short(s)}`, hand);
                if (severe && r.available < 1) fail(`severe:call:${short(s)}`, hand);
                if (r.a && (moderate || severe)) {
                    const gates = new Set();
                    for (const o of [...r.a, ...r.b]) { const g = ROOM_GATES[objectRoom(ix, o)]; if (g) gates.add(g); }
                    sharedGates[`${s}|${hand.id}`] = [...gates];
                }
            }
            if (moderate) {
                for (const s of calls) {
                    for (const p of parts[s]) {
                        const pr = partIndependent(ix, s, p, hand);
                        if (pr.none) fail(`moderate:part:${short(s)}:${p.key}`, hand);
                    }
                }
            }
            if (light) {
                // One Cold NPC or one refused request, no tampers: no part of a guilty profile may rest on one route.
                for (const s of calls) {
                    for (const p of parts[s]) {
                        if (partIndependent(ix, s, p, hand).none) fail(`light:part:${short(s)}:${p.key}`, hand);
                    }
                }
            }
            if (moderate || severe) {
                for (const h of hearsay) {
                    const r = contradictable(ix, D, h, hand);
                    if (r.false && !r.ok) fail(`${moderate ? 'moderate' : 'severe'}:contradiction:${h.id}`, hand);
                }
            }
        }
    }
    const gaps = payoffGaps(ix);
    for (const g of gaps) failures[`payoff:${g.key}`] = ['static'];
    return { ix, tampers, closures: cl, sets, parts, failures, matrix, gaps, hearsay, sharedGates };
}

export function failureKeys(result) {
    return Object.keys(result.failures).sort();
}

// ---- Report --------------------------------------------------------------------------------------------------

export function renderReport(result, pending) {
    const { ix, sets, failures, matrix, gaps } = result;
    const L = [];
    L.push('# eh_lodge route audit', '');
    L.push('Generated by test/js/lodge-route-audit.test.mjs (slice A of MISTAKES_COST_INFO_PLAN). One file per run.', '');
    L.push(`Cells: ${ix.cells.length}. Calls: ${ix.ded.suspects.length}. Hearsay items: ${result.hearsay.length} (none exist before slice C).`);
    L.push(`Tampers: wrong call fades ${result.tampers.wrong_call.length} facts, word_out ${result.tampers.word_out.length}, both ${result.tampers.both.length}.`);
    L.push(`Hands: ${matrix.length / ix.ded.suspects.length} (4 tamper sets x ${result.closures.length} talk closures).`, '');
    L.push('## Minimal settling sets per call', '');
    for (const s of ix.ded.suspects) {
        L.push(`### ${short(s)} (${sets[s].truth}), ${sets[s].sets.length} set(s) of at most ${MAX_SET_SIZE}`, '');
        for (const set of sets[s].sets) L.push(`- ${set.map(short).join(' + ')}`);
        L.push('');
    }
    L.push('## Profile parts of the guilty calls', '');
    for (const s of ix.ded.suspects) for (const p of result.parts[s]) L.push(`- ${short(s)}: ${p.profile}, clue ${p.clues.join(' or ')}`);
    L.push('', '## Failures (the pending list)', '');
    L.push('Key format: tier:kind:call[:part]. Tiers: light (no tamper, one NPC Cold or one request refused; parts only), moderate (both tampers, one friend pair Cold), severe (both tampers, all talk closed). A hand is tamper/closure. Later slices empty this list.', '');
    for (const k of failureKeys(result)) {
        const hands = failures[k];
        const mark = pending && !pending[k] ? ' NEW' : '';
        L.push(`- ${k}${mark}: ${hands.length} hand(s)${hands.length <= 6 ? ` (${hands.join('; ')})` : ` (first: ${hands.slice(0, 3).join('; ')})`}`);
    }
    if (!failureKeys(result).length) L.push('- none');
    L.push('', '## Payoff gaps (rule 1d)', '');
    for (const g of gaps) L.push(`- route ${g.route.id || g.route.via} on ${short(g.cell)} (cost ${g.cost}): only payoff is a cell reachable strictly cheaper through ${g.rivals.join(', ')}`);
    if (!gaps.length) L.push('- none');
    L.push('', '## Hands that leave a call with no settling set (informational)', '');
    const zero = matrix.filter((m) => m.available === 0);
    const byCall = {};
    for (const z of zero) (byCall[z.call] ||= []).push(z.hand);
    for (const [c, hs] of Object.entries(byCall)) L.push(`- ${short(c)}: ${hs.length} hand(s), e.g. ${hs.slice(0, 4).join('; ')}`);
    if (!zero.length) L.push('- none');
    L.push('', '## Shared gates in the moderate and severe hands', '');
    const gateCount = {};
    for (const [k, v] of Object.entries(result.sharedGates)) for (const g of v) gateCount[g] = (gateCount[g] || 0) + 1;
    L.push(Object.keys(gateCount).length ? Object.entries(gateCount).map(([g, n]) => `- ${g}: used by ${n} (call, hand) pair(s)`).join('\n') : '- none');
    L.push('');
    return L.join('\n');
}
