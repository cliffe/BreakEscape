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
//   - A tamper that fires on an NPC's report global (`<npc>_reported`, the word_out trigger) also leaves that NPC Cold:
//     the trigger fires below the NPC's refusal point, so every such hand closes his routes (plan 7.2, "Kwame refusing").
//   - Hearsay items (slice C: fifteen, ungranted until slice F). Items are read from intelFacts entries carrying a `hearsay` block, if any.
//
// Left for later slices on purpose:
//   - m6: the friend pairs are hard-coded below; slice E adds `social.characters.<s>.friend`, then read them from there
//     and assert they equal this list until the list is deleted.
//   - m9: slice G makes a wrong accusation burn its target (one hand per wrong target, that NPC closed; a `wrongTargets`
//     hook belongs there), and after slice F the gossip, witness and press knots grant hearsay, not cells, so slice F must
//     assert that every `via: npc` route's ink knot still carries `#grant_fact:<cell>`.
//   - m8 (a route's payoff counted only on cells no other object gives at the same or lower cost) and the unchecked payoff
//     of talk routes are not modelled; talk-route payoff lands with slices E and F.

// Settling sets are enumerated in full (no cap); a bounded search throws rather than drop larger sets.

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

// Cost of a route, for the payoff check: the same-or-lower-cost rule of plan 7.3.
const LOCK_COST = { key: 3, pin: 2, password: 2, biometric: 2 };
const MIN_SECRET = 3; // a lock value shorter than this ("1") is not searched for inside item text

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
    const accessValues = collectAccessValues(sc);
    const globalReaders = collectGlobalReaders(sc);
    const cells = Object.entries(facts).filter(([, f]) => f.deduction).map(([id, f]) => ({ id, ...f.deduction }));
    const cellById = new Map(cells.map((c) => [c.id, c]));
    return { sc, facts, ded, containers, triggers, cells, cellById, accessValues, globalReaders };
}

// Every value a lock in the scenario asks for: room and object `requires` (keys, passwords, PINs, keycard ids, print owners).
function collectAccessValues(sc) {
    const vals = new Set();
    const add = (x) => { for (const v of idsOf(x)) if (typeof v === 'string' && v) vals.add(v); };
    for (const room of Object.values(sc.rooms || {})) {
        if (room.locked) add(room.requires);
        for (const o of room.objects || []) if (o.locked) { add(o.requires); add(o.password); add(o.pin); }
    }
    return vals;
}

// Globals something reads: any `condition` or `eventPattern` string in the scenario that names them.
// Each reader is { text, trigger }: `trigger` is the id of the top-level trigger it sits in, so a trigger that sets a key is
// not counted as reading it.
function collectGlobalReaders(sc) {
    const readers = [];
    const scan = (root, trigger) => (function walk(x) {
        if (Array.isArray(x)) return x.forEach(walk);
        if (!x || typeof x !== 'object') return;
        for (const [k, v] of Object.entries(x)) {
            if ((k === 'condition' || k === 'eventPattern' || k === 'on') && typeof v === 'string') readers.push({ text: v, trigger });
            else walk(v);
        }
    })(root);
    for (const [k, v] of Object.entries(sc)) if (k !== 'triggers') scan(v, null);
    for (const t of sc.triggers || []) scan(t, t.id);
    return readers;
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// A whole token: not preceded or followed by a letter, digit or underscore.
const tokenRe = (s) => new RegExp(`(?<![A-Za-z0-9_])${escapeRe(s)}(?![A-Za-z0-9_])`);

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
    // Every trigger with a deduction_tamper action is a word-out tamper (found by its action, not its id). One that fires on
    // `<npc>_reported` means that NPC has reported below his refusal point, so he is Cold in every such hand. A tamper
    // trigger keyed on any other event throws: it fires on its own event, so it needs its own hand (see the message).
    const npcIds = new Set();
    for (const c of ix.cells) for (const r of c.routes) if (r.via === 'npc') npcIds.add(r.id);
    const word = [];
    const cold = new Set();
    for (const t of ix.triggers.values()) {
        const acts = (t.actions || []).filter((a) => a.type === 'deduction_tamper');
        if (!acts.length) continue;
        word.push(...acts.flatMap((a) => a.facts));
        const m = /^global_variable_changed:(.+)_reported$/.exec(String(t.on || ''));
        // A reporter with no talk route left (Kwame since MCI F3: his answers are hearsay now) leaves no route Cold, so it is
        // allowed when it is a real influence character; anything else (a stray global) still throws.
        const knownChar = !!m && !!((((ix.sc.social || {}).characters) || {})[m[1]]);
        if (!m || !(npcIds.has(m[1]) || knownChar)) {
            throw new Error(`trigger ${t.id}: a deduction_tamper fires on "${t.on}", which is not "<npc>_reported" for a talk route's NPC. `
                + 'The audit would apply it in every word-out hand. Model it as its own hand: add a tamper entry for it in tamperFacts and tamperHands '
                + '(its own facts, and the NPCs it leaves Cold if any), then cross it with the closures.');
        }
        if (npcIds.has(m[1])) cold.add(m[1]);
    }
    const wordCold = [...cold];
    return { wrong: [...new Set(wrong)], wordOut: [...new Set(word)], wordCold };
}

// The object a route reads from: a real room-object id (so one object is one id however it is reached), or `npc:<id>`
// for a talk route. Same object for every cell the route carries (plan 7.1).
// A route may carry an optional `object` (a real room-object id). It wins over every inference below, and is how a slice
// resolves a route the audit would otherwise throw on (a second osint desk, two PCs, two setters of one global).
export function objectOf(ix, route, cell) {
    if (route.object !== undefined) {
        const c = ix.containers.get(route.object);
        if (!c) throw new Error(`route ${route.id}: object "${route.object}" is not a room object`);
        return c.obj;
    }
    switch (route.via) {
    case 'npc': return `npc:${route.id}`;
    // A relic errand is that member's talk: the same person, and closed with them.
    case 'favour': return `npc:${route.id}`;
    // A log pick: the same log on several terminals, one pick a game, so it is one object however it is read.
    case 'ops': {
        if (!ix.sc.social.deduction?.topicClues?.readers?.[route.id]) throw new Error(`ops route ${route.id}: no topicClues reader of that id (a network finding is not modelled)`);
        return `log:${route.id}`;
    }
    case 'osint': {
        const os = ((ix.sc.rooms[route.room] || {}).objects || []).filter((x) => x.type === 'osint-workstation');
        if (!os.length) {
            // A profile page on a web site, read in any browser: the page is the object.
            for (const site of ix.sc.social.osint?.sites || []) {
                const pr = (site.profiles || []).find((x) => JSON.stringify(x).includes(`"${cell.id}"`));
                if (pr) return `site:${site.id}.${pr.person}`;
            }
            throw new Error(`osint route in ${route.room}: no osint-workstation there and no site profile gives ${cell.id}`);
        }
        if (os.length > 1) throw new Error(`osint route in ${route.room}: ${os.length} osint-workstations (${os.map((x) => x.id)}); the route cannot say which`);
        return os[0].id;
    }
    case 'object': {
        const c = ix.containers.get(route.id);
        if (!c) throw new Error(`object route ${route.id}: no such object`);
        return c.obj;
    }
    case 'mail': {
        // A mailbox is read on the terminal that holds the owner's account; two owners on one terminal share the object.
        const who = short(cell.suspect);
        for (const info of ix.containers.values()) {
            if (info.item || info.type !== 'mail_terminal') continue;
            const ids = (info.node.minigameData || {}).accountIds || [];
            if (ids.some((a) => a.includes(who))) return info.obj;
        }
        throw new Error(`mail route for ${cell.id}: no mail_terminal holds an account for ${who}`);
    }
    case 'trigger': {
        const t = ix.triggers.get(route.id);
        if (!t) throw new Error(`route ${route.id} names no trigger`);
        const itemId = t.where && t.where.itemId;
        if (itemId) {
            const c = ix.containers.get(itemId);
            if (!c) throw new Error(`route ${route.id}: no container holds ${itemId}`);
            return c.obj;
        }
        // A global-fired trigger: the object whose own actions set that global (a log terminal's flag, the portal PC).
        const g = String(t.on || '').replace(/^global_variable_changed:/, '');
        const setters = [...ix.containers.values()].filter((info) => !info.item && setsGlobal(info.node, g));
        const setterObjs = [...new Set(setters.map((i) => i.obj))];
        // Several setters are one route only when every one of them names this cell in its own routeFacts.
        // (routeFacts may sit on the object or on the log terminal inside it.)
        const namesCell = (x) => Array.isArray(x) ? x.some(namesCell) : !!x && typeof x === 'object' && ((x.routeFacts || []).includes(cell.id) || Object.values(x).some(namesCell));
        const sameFact = setterObjs.every((o) => setters.some((i) => i.obj === o && namesCell(i.node)));
        if (setterObjs.length > 1 && !sameFact) throw new Error(`route ${route.id}: ${setterObjs.length} objects set "${g}" (${setterObjs}); the audit cannot tell which one the trigger reads`);
        if (setterObjs.length) return setterObjs[0];
        // A profile file read on a login PC sets it (accountProfiles.<g>.contents[].onRead.setVariable): the PC that admits that person.
        const prof = (ix.sc.accountProfiles || {})[g];
        if (prof && JSON.stringify(prof.contents || []).includes(`"${g}"`)) {
            const people = (prof.for && prof.for.people) || [];
            const pcs = [...ix.containers.values()].filter((info) => {
                if (info.item || info.type !== 'pc') return false;
                const access = (info.node.access && info.node.access.people) || [];
                return people.length && people.every((p) => access.includes(p));
            });
            if (pcs.length > 1) throw new Error(`route ${route.id}: ${pcs.length} PCs admit ${people} (${pcs.map((i) => i.obj)}); the audit cannot tell which one reads the profile`);
            if (pcs.length) return pcs[0].obj;
        }
        throw new Error(`route ${route.id}: no object sets "${g}" (trigger on "${t.on}")`);
    }
    default: throw new Error(`route via ${route.via}: unknown`);
    }
}

export function setsGlobal(node, key) {
    let found = false;
    (function walk(x) {
        if (found) return;
        if (Array.isArray(x)) return x.forEach(walk);
        if (!x || typeof x !== 'object') return;
        if (x.type === 'set_global' && x.key === key) { found = true; return; }
        if (x.setGlobal === key || (x.setGlobal && x.setGlobal.key === key)) { found = true; return; }
        Object.values(x).forEach(walk);
    })(node);
    return found;
}

export function routeKind(ix, route, cell) {
    if (route.via !== 'npc') return null;
    if (route.id === cell.suspect) return 'show';
    if (route.id === 'ded_l_barman') return 'witness'; // Kwame's two routes are witness topics (plan 6.2)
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
    if (route.via === 'favour') return hand.cold.has(route.id);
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

const optionCache = new WeakMap(); // hand -> Map(cell id -> options); a hand is not changed once an audit has read it

export function factOptions(ix, cellId, hand) {
    let byCell = optionCache.get(hand);
    if (!byCell) optionCache.set(hand, byCell = new Map());
    if (byCell.has(cellId)) return byCell.get(cellId);
    const cell = ix.cellById.get(cellId);
    const out = [];
    for (const r of cell.routes) for (const o of routeOptions(ix, r, cell, hand)) out.push({ route: r, objects: o });
    byCell.set(cellId, out);
    return out;
}

export function objectRoom(ix, obj) {
    const c = ix.containers.get(obj);
    return c ? c.room : null;
}

// ---- Settling sets -----------------------------------------------------------------------------------------

// Every minimal set is enumerated. `max` exists only so a test can prove the guard: a bound below the cell count cuts the
// search short, which would drop larger sets silently, so it throws.
export function settlingSets(ix, D, suspect, max = Infinity) {
    const truth = D.truth(ix.ded, ix.facts)[suspect].status;
    const ids = ix.cells.map((c) => c.id);
    const found = [];
    const settles = (held) => D.evaluateSuspect(suspect, held, ix.ded, ix.facts).status === truth;
    // Dualize and advance, so the cost follows the number of minimal and maximal sets, not 2^cells. Like the superset skip
    // before it, this assumes that more facts never unsettle a call.
    //   - maxNon holds the maximal non-settling sets found so far. The minimal sets that hit the complement of every one of
    //     them (minimal transversals, by Berge's product) are the only candidates for minimal settling sets.
    //   - A candidate that settles is minimal: each subset of it lies inside some maxNon set, so it does not settle.
    //   - A candidate that does not settle is grown cell by cell into a new maximal non-settling set, and the loop repeats.
    // Measured on eh_lodge (17 cells, 5 suspects): about 2.5 s for the old search over every subset, doubling per cell.
    const n = ids.length;
    const maskOf = (mask) => ids.filter((_, i) => (mask >> BigInt(i)) & 1n);
    const memo = new Map();
    const settlesMask = (mask) => {
        if (!memo.has(mask)) memo.set(mask, settles(maskOf(mask)));
        return memo.get(mask);
    };
    const all = (1n << BigInt(n)) - 1n;
    const maxNon = [];
    const minimal = (list) => list.filter((a, i) => !list.some((b, j) => j !== i && (b & a) === b && (b !== a || j < i)));
    const transversals = () => {
        let ts = [0n];
        for (const m of maxNon) {
            const edge = all ^ m;
            const next = [];
            for (const t of ts) {
                if (t & edge) { next.push(t); continue; }
                for (let i = 0; i < n; i++) if ((edge >> BigInt(i)) & 1n) next.push(t | (1n << BigInt(i)));
            }
            ts = minimal(next);
        }
        return ts;
    };
    if (settlesMask(all)) {
        for (;;) {
            const cands = transversals();
            const bad = cands.find((t) => !settlesMask(t));
            if (bad === undefined) { cands.forEach((t) => found.push(maskOf(t))); break; }
            let grown = bad;
            for (let i = 0; i < n; i++) {
                const b = 1n << BigInt(i);
                if (!(grown & b) && !settlesMask(grown | b)) grown |= b;
            }
            maxNon.push(grown);
        }
    }
    const rank = new Map(ids.map((id, i) => [id, i]));
    found.sort((x, y) => {
        if (x.length !== y.length) return x.length - y.length;
        for (let k = 0; k < x.length; k++) if (x[k] !== y[k]) return rank.get(x[k]) - rank.get(y[k]);
        return 0;
    });
    if (max < ids.length) {
        throw new Error(`${suspect}: the settling-set search was cut short at ${max} facts of ${ids.length}, so larger minimal sets may be missing. Enumerate to the cell count.`);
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
        none: { globals: [], cold: [] },
        wrong_call: { globals: g(t.wrong), cold: [] },
        word_out: { globals: g(t.wordOut), cold: t.wordCold },
        both: { globals: [...new Set([...g(t.wrong), ...g(t.wordOut)])], cold: t.wordCold },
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

// `tamper` is { globals, cold }: the faded-fact globals and the NPCs the tamper's own trigger leaves Cold.
export function makeHand(tamperName, tamper, closure) {
    return {
        id: `${tamperName}/${closure.id}`, tamper: tamperName, closure: closure.id, tier: closure.tier,
        globals: new Set(tamper.globals), cold: new Set([...tamper.cold, ...closure.cold]), refused: new Set(closure.refused),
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
    if (route.via === 'npc' || route.via === 'favour' || route.via === 'ops') return 1;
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

// True when an item hands the player a way through a lock: a key or card id, a print owner, or a written password, PIN or
// code that some lock in the scenario asks for. Judged by what the item holds, never by its type alone.
export function givesAccess(ix, item) {
    const ids = [item.key_id, item.keyId, item.card_id, item.fingerprintOwner, ...idsOf(item.unlocks)].filter(Boolean);
    if (ids.some((v) => ix.accessValues.has(v))) return true;
    const text = `${item.text || ''}\n${item.observations || ''}`;
    for (const v of ix.accessValues) if (v.length >= MIN_SECRET && tokenRe(v).test(text)) return true;
    return false;
}

// Globals that entering a room sets (a print accepted at its door) and something reads (a display, an NPC, a trigger).
// Read by whole key, and never by the trigger that sets it.
export function roomOutputs(ix, room) {
    const out = new Set();
    if (!room) return [];
    for (const t of ix.triggers.values()) {
        if (!t.where || t.where.targetId !== room) continue;
        for (const a of t.actions || []) {
            if (a.type !== 'set_global') continue;
            const re = tokenRe(a.key);
            if (ix.globalReaders.some((r) => r.trigger !== t.id && re.test(r.text))) out.add(a.key);
        }
    }
    return [...out];
}

const routeRoom = (ix, route, cell) => objectRoom(ix, objectOf(ix, route, cell)) || route.room;

// What a physical route pays besides its own cell: other cells at the same object, other cells its trigger grants,
// access items beside the clue item (by what they give), clues about someone else (the container's other items that
// reveal facts), and outputs the route's room carries that its rivals' rooms do not (the vestry print against the door log).
export function routePayoff(ix, route, cell, byObject = objectCells(ix), rivals = []) {
    const pay = { cells: [], access: [], aboutOthers: [], outputs: [] };
    const obj = objectOf(ix, route, cell);
    pay.cells.push(...[...(byObject.get(obj) || [])].filter((f) => f !== cell.id));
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
            if (givesAccess(ix, it)) pay.access.push(it.id);
            for (const f of it.revealsFacts || []) pay.aboutOthers.push(f);
        }
    }
    // A room output is a property of the gate, so it sets a route apart only from rivals in rooms that do not carry it.
    const rivalOutputs = new Set(rivals.flatMap((o) => roomOutputs(ix, routeRoom(ix, o, cell))));
    pay.outputs.push(...roomOutputs(ix, routeRoom(ix, route, cell)).filter((k) => !rivalOutputs.has(k)));
    return pay;
}

// A physical route is a gap when another route gives its cell at the same or lower cost and it pays nothing of its own
// (plan 7.3, rule 1d). Two peers that both pay nothing are both flagged.
export function payoffGaps(ix) {
    const gaps = [];
    const byObject = objectCells(ix);
    for (const cell of ix.cells) {
        for (const r of cell.routes) {
            if (r.via === 'npc') continue; // talk routes: their payoff (influence, hearsay) lands with slices E and F
            const cost = routeCost(ix, r, cell);
            const rivals = cell.routes.filter((o) => o !== r && routeCost(ix, o, cell) <= cost);
            if (!rivals.length) continue;
            const pay = routePayoff(ix, r, cell, byObject, rivals);
            if (pay.cells.length || pay.access.length || pay.aboutOthers.length || pay.outputs.length) continue;
            gaps.push({ key: `${r.id || r.via}@${cell.id}`, route: r, cell: cell.id, cost,
                rivals: rivals.map((o) => `${o.id || o.via}(${routeCost(ix, o, cell)})`) });
        }
    }
    return gaps;
}

// ---- Pending list --------------------------------------------------------------------------------------------

// pending.json maps a key to a hand count, or to { hands, note }.
export const pendingHands = (v) => (typeof v === 'number' ? v : v.hands);

// Fresh: failing and not listed. Stale: listed and no longer failing. Grew and shrank: listed, hand count differs.
// Everything not empty is a test failure, so the baseline is updated whenever a slice moves it either way.
export function comparePending(failures, pending) {
    const out = { fresh: [], stale: [], grew: [], shrank: [] };
    for (const [k, hands] of Object.entries(failures)) {
        if (!(k in pending)) { out.fresh.push(`${k} (${hands.length} hand(s))`); continue; }
        const was = pendingHands(pending[k]);
        if (hands.length > was) out.grew.push(`${k}: ${was} -> ${hands.length} hand(s), e.g. ${hands.slice(0, 4).join('; ')}`);
        if (hands.length < was) out.shrank.push(`${k}: ${was} -> ${hands.length} hand(s)`);
    }
    for (const k of Object.keys(pending)) if (!(k in failures)) out.stale.push(k);
    return out;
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

    for (const [tname, tamper] of Object.entries(tampers)) {
        for (const c of cl) {
            const hand = makeHand(tname, tamper, c);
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
    L.push(`Cells: ${ix.cells.length}. Calls: ${ix.ded.suspects.length}. Hearsay items: ${result.hearsay.length}.`);
    L.push(`Tampers: wrong call fades ${result.tampers.wrong_call.globals.length} facts, word_out ${result.tampers.word_out.globals.length} (and closes ${result.tampers.word_out.cold.map(short).join(', ') || 'nobody'}), both ${result.tampers.both.globals.length}.`);
    L.push(`Hands: ${matrix.length / ix.ded.suspects.length} (4 tamper sets x ${result.closures.length} talk closures).`, '');
    L.push('## Minimal settling sets per call', '');
    for (const s of ix.ded.suspects) {
        L.push(`### ${short(s)} (${sets[s].truth}), ${sets[s].sets.length} set(s)`, '');
        for (const set of sets[s].sets) L.push(`- ${set.map(short).join(' + ')}`);
        L.push('');
    }
    L.push('## Profile parts of the guilty calls', '');
    for (const s of ix.ded.suspects) for (const p of result.parts[s]) L.push(`- ${short(s)}: ${p.profile}, clue ${p.clues.join(' or ')}`);
    L.push('', '## Failures (the pending list)', '');
    L.push('Key format: tier:kind:call[:part]. Tiers: light (no tamper, one NPC Cold or one request refused; parts only), moderate (both tampers, one friend pair Cold), severe (both tampers, all talk closed). A hand is tamper/closure. Later slices empty this list.', '');
    for (const k of failureKeys(result)) {
        const hands = failures[k];
        const mark = pending && !(k in pending) ? ' NEW' : '';
        L.push(`- ${k}${mark}: ${hands.length} hand(s)${hands.length <= 6 ? ` (${hands.join('; ')})` : ` (first: ${hands.slice(0, 3).join('; ')})`}`);
    }
    if (!failureKeys(result).length) L.push('- none');
    L.push('', '## Payoff gaps (rule 1d)', '');
    for (const g of gaps) L.push(`- route ${g.route.id || g.route.via} on ${short(g.cell)} (cost ${g.cost}): no payoff of its own; the cell is reachable at the same or lower cost through ${g.rivals.join(', ')}`);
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
