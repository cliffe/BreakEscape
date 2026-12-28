// systems/social-deduction.js: the deduction evaluator and grader (deduction plan §4.3, §5.1, §11.1).
//  - conformance.json: status, profile values, matched, byCount, decidedBy, settling, deciders, the clause
//    helpers and profileSatisfiable, case by case (the Ruby port reads the same file, §5.8);
//  - held cells are enough: the skeleton view gives the same answers as the full table;
//  - rule semantics: has, markedAtLeast, the Kleene tables of not / all / any, status;
//  - soundness against the truth over the four fixtures and twenty generated cases;
//  - the two whole-fixture checks over the acquisition atoms (atoms.js) and the decidedBy direction table;
//  - malformed data, grading, the stated count, heldFromGlobals and purity.
// D's state space exceeds 2^24 states (a Set cannot hold it), so D is always checked by seeded random walks;
// DEDUCTION_FULL=1 walks A, B and C exhaustively and gives D a larger sample.
// Run with: bin/test-js test/js/social-deduction-eval.test.mjs

import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const srcPath = join(here, '../../public/break_escape/js/systems/social-deduction.js');
const source = readFileSync(srcPath, 'utf8');
const dir = mkdtempSync(join(tmpdir(), 'social-deduction-eval-'));
writeFileSync(join(dir, 'social-deduction.mjs'), source);
const D = await import(pathToFileURL(join(dir, 'social-deduction.mjs')).href);
const require = createRequire(import.meta.url);
const FX = require('./fixtures/social_deduction/atoms.js');
const CASES = JSON.parse(readFileSync(join(here, 'fixtures/social_deduction/conformance.json'), 'utf8'));

const clone = (o) => JSON.parse(JSON.stringify(o));
const FULL = process.env.DEDUCTION_FULL === '1';

function rng(seed) {
    let s = seed >>> 0;
    return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
}

// Skeleton-shaped input from a full case: the public view plus only the held cells' entries.
function skeletonOf(deduction, intelFacts, held) {
    const d = clone(deduction);
    d.skeleton = {};
    for (const c of D.cellsOf(deduction, intelFacts)) d.skeleton[c.fact] = { suspect: c.suspect, slot: c.slot };
    const H = new Set(held);
    const facts = {};
    for (const [id, e] of Object.entries(intelFacts)) if (H.has(id)) facts[id] = clone(e);
    return { deduction: d, intelFacts: facts };
}

const statusVec = (ev) => Object.fromEntries(Object.entries(ev).map(([s, e]) => [s, e.status]));
const truthStatus = (deduction) => Object.fromEntries(deduction.suspects.map((s) => [s, deduction.solution[s] ? 'guilty' : 'clear']));

// ---------------------------------------------------------------- conformance

test('conformance.json holds at least 40 cases, each well formed', () => {
    assert.ok(CASES.length >= 40, `only ${CASES.length} cases`);
    const names = new Set();
    for (const c of CASES) {
        assert.ok(c.name && !names.has(c.name), `duplicate or missing name ${c.name}`);
        names.add(c.name);
        assert.ok(c.deduction && c.intelFacts && Array.isArray(c.held) && c.expect, c.name);
        assert.deepEqual(Object.keys(c.expect).sort(), c.deduction.suspects.slice().sort(), c.name);
    }
});

for (const c of CASES) {
    test(`conformance: ${c.name}`, () => {
        const ev = D.evaluateAll(c.held, c.deduction, c.intelFacts);
        for (const [s, x] of Object.entries(c.expect)) {
            const e = ev[s];
            assert.equal(e.status, x.status, `${s} status`);
            assert.deepEqual(e.profiles, x.profiles, `${s} profiles`);
            if ('matched' in x) assert.equal(e.matched, x.matched, `${s} matched`);
            if ('byCount' in x) assert.deepEqual(e.byCount, x.byCount, `${s} byCount`);
            if ('decidedBy' in x) assert.equal(e.decidedBy, x.decidedBy, `${s} decidedBy`);
            if ('countLines' in x) assert.deepEqual(D.countLines(e), x.countLines, `${s} countLines`);
            assert.deepEqual(D.evaluateSuspect(s, c.held, c.deduction, c.intelFacts), e, `${s} evaluateSuspect`);
            assert.equal(D.isDecidable(s, c.held, c.deduction, c.intelFacts), x.status !== 'undetermined', `${s} isDecidable`);
            if ('settling' in x) assert.deepEqual(D.settlingFacts(s, c.held, c.deduction, c.intelFacts), x.settling, `${s} settling`);
            if ('deciders' in x) assert.deepEqual(D.deciders(s, c.held, c.deduction, c.intelFacts), x.deciders, `${s} deciders`);
            if ('matchedClause' in x) assert.deepEqual(D.matchedClause(s, c.held, c.deduction, c.intelFacts), x.matchedClause, `${s} matchedClause`);
            if ('brokenClause' in x) assert.deepEqual(D.brokenClause(s, c.held, c.deduction, c.intelFacts), x.brokenClause, `${s} brokenClause`);
            if ('heldDeciders' in x) assert.deepEqual(D.heldDeciders(s, c.held, c.deduction, c.intelFacts), x.heldDeciders, `${s} heldDeciders`);
        }
        if (c.satisfiable) {
            for (const [pid, ok] of Object.entries(c.satisfiable)) {
                const p = c.deduction.profiles.find((q) => q.id === pid);
                const r = D.profileSatisfiable(p, c.deduction, c.intelFacts);
                assert.equal(r.ok, ok, `${pid} satisfiable: ${r.reason}`);
                if (!ok) assert.ok(typeof r.reason === 'string' && r.reason.length > 0, `${pid} reason`);
            }
        }
    });
}

test('countLines: only a guilty call decided by count with a matched profile; nil and {} give none', () => {
    assert.deepEqual(D.countLines(null), []);
    assert.deepEqual(D.countLines(undefined), []);
    assert.deepEqual(D.countLines({}), []);
    assert.deepEqual(D.countLines({ status: 'guilty', decidedBy: 'card', matched: 'x', profiles: { x: 'T' } }), []);
    assert.deepEqual(D.countLines({ status: 'guilty', decidedBy: 'count', matched: null, profiles: { x: 'U' } }), []);
    assert.deepEqual(D.countLines({ status: 'clear', decidedBy: 'count', matched: null, profiles: { x: 'F' } }), []);
    assert.deepEqual(D.countLines({ status: 'guilty', decidedBy: 'count', matched: 'a', profiles: { a: 'T', b: 'F', c: 'T' } }), ['a', 'c']);
});

test('conformance holds a count-line case of each shape (pigeonhole, markedForced, count, not markedAtLeast) and empty ones', () => {
    const hows = new Set();
    let none = 0;
    for (const c of CASES) for (const x of Object.values(c.expect)) {
        if (x.countLines.length) { if (x.byCount.length) x.byCount.forEach((b) => hows.add(b.how)); else hows.add('none'); } else none += 1;
    }
    assert.deepEqual([...hows].sort(), ['count', 'markedForced', 'none', 'pigeonhole']);
    assert.ok(none > 20);
});

test('conformance covers what §11.1 names', () => {
    const byName = (prefix) => CASES.filter((c) => c.name.startsWith(prefix));
    for (const n of ['A H', 'A H+C', 'A H+C+F', 'A H+C+A', 'A H+C+F+A', 'A H+A', 'A H+F', 'A H+F+A']) assert.equal(CASES.filter((c) => c.name === n).length, 1, n);
    for (const n of ['C O', 'C O+bag', 'C O+bag+office', 'C O+office', 'C O+bag+office+garage', 'C O+garage']) assert.ok(byName(n).length >= 1, n);
    for (const n of ['B DL6 mutation', 'B DL7 mutation', 'B DL8 mutation', 'D opening (car 1)', 'B opening']) assert.ok(byName(n).length >= 1, n);
    const sat = CASES.filter((c) => c.satisfiable);
    assert.equal(sat.length, 7);
    assert.equal(sat.filter((c) => Object.values(c.satisfiable).every(Boolean)).length, 1);
    assert.ok(CASES.some((c) => c.deduction.skeleton));
    assert.equal(CASES.filter((c) => Number.isInteger(c.deduction.guiltyCount)).length, 4);
    const kinds = new Set();
    const walk = (r) => { const k = Object.keys(r)[0]; kinds.add(k); if (k === 'not') walk(r.not); if (k === 'all' || k === 'any') r[k].forEach(walk); };
    CASES.forEach((c) => c.deduction.profiles.forEach((p) => walk(p.rule)));
    assert.deepEqual([...kinds].sort(), ['all', 'any', 'atLeast', 'has', 'markedAtLeast', 'not']);
    for (const n of [1, 2, 3, 4, 5, 7]) assert.equal(byName(`at_least ${n}:`).length, 1, `at_least ${n}`);
    const values = new Set(CASES.flatMap((c) => Object.values(c.expect).flatMap((x) => Object.values(x.profiles))));
    assert.deepEqual([...values].sort(), ['F', 'T', 'U']);
});

// ---------------------------------------------------------------- held cells are enough

function assertSameHeldView(deduction, intelFacts, held, label) {
    const sk = skeletonOf(deduction, intelFacts, held);
    const full = D.evaluateAll(held, deduction, intelFacts);
    const pub = D.evaluateAll(held, sk.deduction, sk.intelFacts);
    assert.deepEqual(pub, full, `${label}: evaluateAll`);
    const ctxF = D.buildContext(held, deduction, intelFacts);
    const ctxP = D.buildContext(held, sk.deduction, sk.intelFacts);
    for (const s of deduction.suspects) {
        for (const p of deduction.profiles) {
            assert.equal(D.evalRule(p.rule, s, ctxP), D.evalRule(p.rule, s, ctxF), `${label}: evalRule ${s} ${p.id}`);
        }
        assert.deepEqual(D.evaluateSuspect(s, held, sk.deduction, sk.intelFacts), full[s], `${label}: evaluateSuspect ${s}`);
        assert.equal(D.isDecidable(s, held, sk.deduction, sk.intelFacts), full[s].status !== 'undetermined', `${label}: isDecidable ${s}`);
        assert.deepEqual(D.matchedClause(s, held, sk.deduction, sk.intelFacts), D.matchedClause(s, held, deduction, intelFacts), `${label}: matchedClause ${s}`);
        assert.deepEqual(D.brokenClause(s, held, sk.deduction, sk.intelFacts), D.brokenClause(s, held, deduction, intelFacts), `${label}: brokenClause ${s}`);
        assert.deepEqual(D.heldDeciders(s, held, sk.deduction, sk.intelFacts), D.heldDeciders(s, held, deduction, intelFacts), `${label}: heldDeciders ${s}`);
    }
}

test('held cells are enough: the skeleton view agrees with the full table, with and without guiltyCount', () => {
    let n = 0;
    for (const c of CASES) {
        if (c.deduction.skeleton) continue;
        assertSameHeldView(c.deduction, c.intelFacts, c.held, c.name);
        const t = D.truth(c.deduction, c.intelFacts);
        const k = Object.values(t).filter((e) => e.status === 'guilty').length;
        const withCount = clone(c.deduction);
        withCount.guiltyCount = k;
        assertSameHeldView(withCount, c.intelFacts, c.held, `${c.name} (guiltyCount ${k})`);
        n += 1;
    }
    assert.ok(n >= 40);
});

test('a skeleton-shaped case gives the same answers as its full table', () => {
    for (const c of CASES.filter((x) => x.deduction.skeleton)) {
        const ev = D.evaluateAll(c.held, c.deduction, c.intelFacts);
        const cells = D.cellsOf(c.deduction, c.intelFacts);
        assert.equal(cells.length, Object.keys(c.deduction.skeleton).length);
        assert.ok(cells.filter((x) => !c.held.includes(x.fact)).every((x) => x.clue === null && x.marked === false));
        for (const s of c.deduction.suspects) assert.equal(ev[s].status, c.expect[s].status);
    }
});

// ---------------------------------------------------------------- rule semantics

const caseB = FX.caseOf(FX.B);
const caseA = FX.caseOf(FX.A);
const caseC = FX.caseOf(FX.C);
const caseD = FX.caseOf(FX.D);
const factsOfAtoms = (fx, ids) => {
    const set = new Set();
    for (const id of ids) fx.atoms.find((a) => a.id === id).facts.forEach((f) => set.add(f));
    return Object.keys(fx.cells).filter((f) => set.has(f));
};
const planHeld = (fx, name) => factsOfAtoms(fx, fx.planStates.find((p) => p.name === name).atoms);
const ctxOf = (c, held) => D.buildContext(held, c.deduction, c.intelFacts);

test('has: T from a revealed cell, T by the pigeonhole step, F from a full slot, F by count, U otherwise', () => {
    let ctx = ctxOf(caseB, ['b_okoro_access']);
    assert.equal(D.evalRule({ has: 'access_out_of_role' }, 'ded_b_okoro', ctx), 'T');
    // §4.3 Sato: the only hidden pass cell, one archive pass unseen
    ctx = ctxOf(caseD, ['d_chen_pass', 'd_devries_pass', 'd_volkov_pass', 'd_mensah_pass']);
    assert.equal(D.evalRule({ has: 'archive_pass' }, 'ded_d_sato', ctx), 'T');
    // a fully revealed slot (Haddad's no_grievance)
    ctx = ctxOf(caseB, ['b_haddad_grievance']);
    assert.equal(D.evalRule({ has: 'grievance' }, 'ded_b_haddad', ctx), 'F');
    // count used up while Morgan's own slot is hidden
    ctx = ctxOf(caseB, ['b_okoro_grievance', 'b_lindqvist_grievance']);
    assert.equal(D.evalRule({ has: 'grievance' }, 'ded_b_morgan', ctx), 'F');
    // §4.3 Okoro with only her grievance: U
    ctx = ctxOf(caseB, ['b_okoro_grievance']);
    assert.equal(D.evalRule({ has: 'access_out_of_role' }, 'ded_b_okoro', ctx), 'U');
    // the edge: remaining equals others is not forced
    ctx = ctxOf(caseB, ['b_morgan_access']);
    assert.equal(ctx.remaining.access_out_of_role, 2);
    assert.equal(D.evalRule({ has: 'access_out_of_role' }, 'ded_b_okoro', ctx), 'U');
});

test('markedAtLeast: T at k >= n, T through forced cells, F when the hidden cells cannot hold enough, U between', () => {
    const rule = { markedAtLeast: 3 };
    assert.equal(D.evalRule(rule, 'ded_a_marsh', ctxOf(caseA, planHeld(FX.A, 'H+F'))), 'T');
    const hca = ctxOf(caseA, planHeld(FX.A, 'H+C+A'));
    assert.equal(D.evalRule(rule, 'ded_a_marsh', hca), 'T');
    assert.equal(D.evalRule(rule, 'ded_a_marsh', hca, { counting: false }), 'U', 'only forced cells make it T');
    const h = ctxOf(caseA, planHeld(FX.A, 'H'));
    assert.equal(D.evalRule(rule, 'ded_a_delacroix', h), 'F');
    assert.equal(D.evalRule(rule, 'ded_a_marsh', h), 'U');
});

// Synthetic case for the Kleene tables: for suspect s, leaf T = has x, F = has y, U = has p.
const KLEENE = {
    deduction: {
        suspects: ['ded_k_s', 'ded_k_t'],
        slots: [{ id: 'a', perSuspect: 'exactlyOne' }, { id: 'b', perSuspect: 'exactlyOne' }],
        clues: { x: { slot: 'a', count: 1 }, y: { slot: 'a', count: 1 }, p: { slot: 'b', count: 1 }, q: { slot: 'b', count: 1 } },
        profiles: [{ id: 'one', rule: { has: 'x' } }],
    },
    intelFacts: {
        k_s_a: { deduction: { suspect: 'ded_k_s', clue: 'x' } },
        k_t_a: { deduction: { suspect: 'ded_k_t', clue: 'y' } },
        k_s_b: { deduction: { suspect: 'ded_k_s', clue: 'p' } },
        k_t_b: { deduction: { suspect: 'ded_k_t', clue: 'q' } },
    },
};

test('not, all, any: the Kleene tables in full', () => {
    const ctx = D.buildContext(['k_s_a'], KLEENE.deduction, KLEENE.intelFacts);
    const leaf = { T: { has: 'x' }, F: { has: 'y' }, U: { has: 'p' } };
    const v = (r) => D.evalRule(r, 'ded_k_s', ctx);
    assert.deepEqual(['T', 'F', 'U'].map((a) => v(leaf[a])), ['T', 'F', 'U']);
    assert.deepEqual(['T', 'F', 'U'].map((a) => v({ not: leaf[a] })), ['F', 'T', 'U']);
    const ALL = { TT: 'T', TF: 'F', TU: 'U', FT: 'F', FF: 'F', FU: 'F', UT: 'U', UF: 'F', UU: 'U' };
    const ANY = { TT: 'T', TF: 'T', TU: 'T', FT: 'T', FF: 'F', FU: 'U', UT: 'T', UF: 'U', UU: 'U' };
    for (const [ab, want] of Object.entries(ALL)) assert.equal(v({ all: [leaf[ab[0]], leaf[ab[1]]] }), want, `all ${ab}`);
    for (const [ab, want] of Object.entries(ANY)) assert.equal(v({ any: [leaf[ab[0]], leaf[ab[1]]] }), want, `any ${ab}`);
    for (const a of ['T', 'F', 'U']) {
        assert.equal(v({ all: [leaf[a]] }), a);
        assert.equal(v({ any: [leaf[a]] }), a);
    }
    assert.equal(v({ all: [leaf.T, leaf.T, leaf.T] }), 'T');
    assert.equal(v({ all: [leaf.T, leaf.U, leaf.F] }), 'F');
    assert.equal(v({ all: [leaf.T, leaf.U, leaf.T] }), 'U');
    assert.equal(v({ any: [leaf.F, leaf.F, leaf.F] }), 'F');
    assert.equal(v({ any: [leaf.F, leaf.U, leaf.F] }), 'U');
    assert.equal(v({ any: [leaf.F, leaf.U, leaf.T] }), 'T');
});

test('status: guilty on any T profile even with another U; clear only when every profile is F', () => {
    const e = D.evaluateAll(planHeld(FX.A, 'H+C+F'), caseA.deduction, caseA.intelFacts);
    assert.equal(e.ded_a_okafor.status, 'guilty');
    assert.ok(Object.values(e.ded_a_okafor.profiles).includes('U'));
    const d = clone(KLEENE.deduction);
    d.profiles = [{ id: 'f', rule: { has: 'y' } }, { id: 'u', rule: { has: 'p' } }];
    const ev = D.evaluateAll(['k_s_a'], d, KLEENE.intelFacts);
    assert.equal(ev.ded_k_s.status, 'undetermined');
    d.profiles = [{ id: 'f', rule: { has: 'y' } }, { id: 'f2', rule: { not: { has: 'x' } } }];
    assert.equal(D.evaluateAll(['k_s_a'], d, KLEENE.intelFacts).ded_k_s.status, 'clear');
});

// ---------------------------------------------------------------- soundness

function genCase(r) {
    const nS = 2 + Math.floor(r() * 3);
    const suspects = Array.from({ length: nS }, (_, i) => `ded_g_s${i}`);
    const nY = 1 + Math.floor(r() * 3);
    const slots = Array.from({ length: nY }, (_, i) => ({ id: `y${i}`, perSuspect: r() < 0.6 ? 'exactlyOne' : 'oneOrMore' }));
    const clues = {};
    slots.forEach((y, i) => { for (let j = 0; j < 3; j += 1) clues[`c${i}_${j}`] = { slot: y.id, count: 0, marked: r() < 0.4 }; });
    const intelFacts = {};
    for (const s of suspects) {
        for (const y of slots) {
            const pool = Object.keys(clues).filter((c) => clues[c].slot === y.id);
            const n = y.perSuspect === 'exactlyOne' ? 1 : 1 + Math.floor(r() * 2);
            const picked = pool.slice().sort(() => r() - 0.5).slice(0, n);
            picked.forEach((c, i) => {
                const id = y.perSuspect === 'exactlyOne' ? `g_${s.slice(6)}_${y.id}` : `g_${s.slice(6)}_${y.id}_${i + 1}`;
                intelFacts[id] = { deduction: { suspect: s, clue: c } };
                clues[c].count += 1;
            });
        }
    }
    for (const c of Object.keys(clues)) if (clues[c].count === 0) delete clues[c];
    const ids = Object.keys(clues);
    const leaf = () => (r() < 0.2 ? { markedAtLeast: 1 + Math.floor(r() * 2) } : { has: ids[Math.floor(r() * ids.length)] });
    const node = (depth) => {
        const x = r();
        if (depth === 0 || x < 0.4) return leaf();
        if (x < 0.55) return { not: node(depth - 1) };
        const kids = Array.from({ length: 1 + Math.floor(r() * 3) }, () => node(depth - 1));
        return x < 0.8 ? { all: kids } : { any: kids };
    };
    const profiles = Array.from({ length: 1 + Math.floor(r() * 3) }, (_, i) => ({ id: `p${i}`, rule: node(2) }));
    return { deduction: { suspects, slots, clues, profiles }, intelFacts };
}

function soundOver(c, subsets, label) {
    const t = statusVec(D.truth(c.deduction, c.intelFacts));
    for (const held of subsets) {
        const ev = D.evaluateAll(held, c.deduction, c.intelFacts);
        for (const s of c.deduction.suspects) {
            if (ev[s].status !== 'undetermined') assert.equal(ev[s].status, t[s], `${label}: ${s} with [${held}]`);
            else assert.equal(ev[s].decidedBy, null);
        }
    }
}
function subsetsFor(c, opening, r) {
    const facts = D.cellsOf(c.deduction, c.intelFacts).map((x) => x.fact);
    const out = facts.map((f) => [f]);
    if (opening) out.push(opening);
    for (let i = 0; i < 10; i += 1) out.push(facts.filter(() => r() < 0.5));
    return out;
}

test('soundness: a T or F never disagrees with the truth (four fixtures, twenty generated cases)', () => {
    const r = rng(11);
    for (const [k, c] of Object.entries({ A: caseA, B: caseB, C: caseC, D: caseD })) {
        soundOver(c, subsetsFor(c, factsOfAtoms(FX[k], FX[k].openingS8), r), k);
    }
    for (let i = 0; i < 20; i += 1) {
        const c = genCase(r);
        soundOver(c, subsetsFor(c, null, r), `generated ${i}`);
        const withCount = clone(c);
        withCount.deduction.guiltyCount = Object.values(D.truth(c.deduction, c.intelFacts)).filter((e) => e.status === 'guilty').length;
        soundOver(withCount, subsetsFor(c, null, r), `generated ${i} with guiltyCount`);
    }
    for (const c of CASES.filter((x) => Number.isInteger(x.deduction.guiltyCount))) soundOver(c, subsetsFor(c, c.held, r), c.name);
});

test('soundness: the atLeast cases never disagree with the truth over random held sets, with and without guiltyCount', () => {
    const r = rng(23);
    const cases = CASES.filter((c) => c.name.startsWith('at_least '));
    assert.equal(cases.length, 6);
    for (const c of cases) {
        const subsets = subsetsFor(c, c.held, r);
        for (let i = 0; i < 40; i += 1) {
            const facts = D.cellsOf(c.deduction, c.intelFacts).map((x) => x.fact);
            const p = r();
            subsets.push(facts.filter(() => r() < p));
        }
        soundOver(c, subsets, c.name);
        const withCount = clone(c);
        withCount.deduction.guiltyCount = Object.values(D.truth(c.deduction, c.intelFacts)).filter((e) => e.status === 'guilty').length;
        soundOver(withCount, subsets, `${c.name} with guiltyCount`);
    }
});

test('truth() equals each fixture solution, with no U and no count line', () => {
    for (const c of [caseA, caseB, caseC, caseD]) {
        const t = D.truth(c.deduction, c.intelFacts);
        assert.deepEqual(statusVec(t), truthStatus(c.deduction));
        for (const [s, e] of Object.entries(t)) {
            assert.ok(Object.values(e.profiles).every((v) => v !== 'U'), s);
            assert.equal(e.matched, c.deduction.solution[s]);
            assert.ok(!e.byCount.some((b) => b.how === 'count'), `${s} count on the truth`);
        }
        const withCount = clone(c.deduction);
        withCount.guiltyCount = Object.values(t).filter((e) => e.status === 'guilty').length;
        assert.deepEqual(D.truth(withCount, c.intelFacts), t, 'guiltyCount leaves truth unchanged');
    }
});

test('each fixture plan state gives the §9 hand-check result', () => {
    for (const k of ['A', 'B', 'C', 'D']) {
        const c = FX.caseOf(FX[k]);
        for (const p of FX[k].planStates) {
            const ev = D.evaluateAll(factsOfAtoms(FX[k], p.atoms), c.deduction, c.intelFacts);
            for (const [s, want] of Object.entries(p.claim)) assert.equal(ev[s].status, want, `${k} ${p.name} ${s}`);
            if (p.settling) for (const [s, want] of Object.entries(p.settling)) assert.deepEqual(D.settlingFacts(s, factsOfAtoms(FX[k], p.atoms), c.deduction, c.intelFacts), want);
        }
    }
});

// ---------------------------------------------------------------- whole-fixture checks over the atoms

function prep(fx) {
    const c = FX.caseOf(fx);
    const factIds = Object.keys(fx.cells);
    const fbit = {};
    factIds.forEach((f, i) => { fbit[f] = 1 << i; });
    const abit = {};
    // Masks are int32 words used only with & and | (and truthiness), so bit 31 (negative) is safe: no <, >, >>, arithmetic.
    if (fx.atoms.length > 32) throw new Error('too many atoms');
    if (factIds.length > 32) throw new Error('too many cells');
    fx.atoms.forEach((a, i) => { abit[a.id] = 1 << i; });
    const wmask = {};
    const kindBit = {};
    fx.atoms.forEach((a) => {
        a._fmask = a.facts.reduce((m, f) => m | fbit[f], 0);
        a._bit = abit[a.id];
        a._forbid = (a.forbid || []).reduce((m, x) => m | abit[x], 0);
        if (a.witness && a.charged) wmask[a.witness] = (wmask[a.witness] || 0) | a._bit;
        if (a.witness && a.kindWord) kindBit[a.witness] = a._bit;
    });
    const has = (mask, bit) => (mask & bit) !== 0;
    const fmOf = (mask) => { let m = 0; for (const a of fx.atoms) if (has(mask, a._bit)) m |= a._fmask; return m; };
    const factsOf = (fm) => factIds.filter((f) => fm & fbit[f]);
    const cache = new Map();
    const evalFm = (fm) => {
        let e = cache.get(fm);
        if (!e) { e = D.evaluateAll(factsOf(fm), c.deduction, c.intelFacts); cache.set(fm, e); }
        return e;
    };
    const ocache = new Map();
    const oracleFm = (fm) => {
        let o = ocache.get(fm);
        if (!o) { o = oracleAll(c, factsOf(fm)); ocache.set(fm, o); }
        return o;
    };
    const popc = (x) => { let n = 0; x >>>= 0; while (x) { x &= x - 1; x >>>= 0; n += 1; } return n; };
    const influence = (mask, w) => {
        const cfg = fx.witnesses[w];
        const charged = popc(mask & (wmask[w] || 0));
        const kind = kindBit[w] && has(mask, kindBit[w]) ? 20 : 0;
        return -cfg.step * Math.max(0, charged - 1) + kind;
    };
    const avail = (mode) => (mask) => {
        const fm = fmOf(mask);
        const S = { has: (id) => has(mask, abit[id]), held: (f) => (fm & fbit[f]) !== 0, infl: (w) => influence(mask, w) };
        const out = [];
        for (const a of fx.atoms) {
            if (has(mask, a._bit)) continue;
            if (mask & a._forbid) continue;
            if (a.witness) {
                const cfg = fx.witnesses[a.witness];
                const inf = influence(mask, a.witness);
                if (inf <= cfg.refuses) continue;
                if (a.charged && !a.noWary) { if (inf <= cfg.wary) continue; if (a._fmask && (fm & a._fmask) === a._fmask) continue; }
                if (a.charged && a.noWary && a._fmask && (fm & a._fmask) === a._fmask) continue;
            }
            if (!a.req(S, mode)) continue;
            out.push(a);
        }
        return out;
    };
    const forbidders = new Set();
    fx.atoms.forEach((a) => (a.forbid || []).forEach((x) => forbidders.add(x)));
    const safe = new Set(fx.atoms.filter((a) => !a.witness && !a.forbid && !forbidders.has(a.id)).map((a) => a.id));
    return { c, fx, factIds, fbit, fmOf, factsOf, evalFm, oracleFm, avail, safe, has, popc };
}

// Every completion of the hidden cells consistent with the counts (duplicates allowed, as the prototype).
function oracleAll(c, held) {
    const ctx = D.buildContext(held, c.deduction, c.intelFacts);
    const clues = c.deduction.clues;
    const truthRule = (rule, content) => {
        const k = Object.keys(rule)[0];
        if (k === 'has') return content.includes(rule.has);
        if (k === 'not') return !truthRule(rule.not, content);
        if (k === 'all') return rule.all.every((r) => truthRule(r, content));
        if (k === 'any') return rule.any.some((r) => truthRule(r, content));
        return content.filter((x) => clues[x].marked).length >= rule.markedAtLeast;
    };
    const subMultisets = (pool, h) => {
        const keys = Object.keys(pool).filter((x) => pool[x] > 0);
        const out = [];
        const rec = (i, left, acc) => {
            if (left === 0) { out.push(acc.slice()); return; }
            if (i >= keys.length) return;
            for (let n = Math.min(pool[keys[i]], left); n >= 0; n -= 1) {
                for (let j = 0; j < n; j += 1) acc.push(keys[i]);
                rec(i + 1, left - n, acc);
                for (let j = 0; j < n; j += 1) acc.pop();
            }
        };
        rec(0, h, []);
        return out;
    };
    const out = {};
    for (const s of c.deduction.suspects) {
        let options = [[]];
        for (const y of ctx.slots) {
            const pool = {};
            for (const [x, d] of Object.entries(clues)) if (d.slot === y) pool[x] = ctx.remaining[x];
            const box = ctx.cells[s][y];
            const subs = subMultisets(pool, box.total - box.revealed.length);
            const next = [];
            for (const o of options) for (const sub of subs) next.push(o.concat(box.revealed, sub));
            options = next;
        }
        let g = false; let cl = false;
        for (const o of options) {
            if (c.deduction.profiles.some((p) => truthRule(p.rule, o))) g = true; else cl = true;
            if (g && cl) break;
        }
        out[s] = g && cl ? 'undetermined' : g ? 'guilty' : 'clear';
    }
    return out;
}

function explore(P, mode, { eager = false, onState } = {}) {
    const av = P.avail(mode);
    const close = (m) => {
        if (!eager) return m;
        for (;;) {
            const s = av(m).filter((a) => P.safe.has(a.id));
            if (!s.length) return m;
            for (const a of s) m |= a._bit;
        }
    };
    const start = close(0);
    const seen = new Set([start]);
    const stack = [start];
    const terminals = [];
    while (stack.length) {
        const m = stack.pop();
        const next = av(m);
        if (onState) onState(m, next);
        if (!next.length) terminals.push(m);
        for (const a of next) {
            const n = close(m | a._bit);
            if (!seen.has(n)) { seen.add(n); stack.push(n); }
        }
    }
    return { count: seen.size, terminals };
}

function randomWalks(P, mode, runs, seed, onState) {
    const av = P.avail(mode);
    const r = rng(seed);
    const terminals = [];
    for (let i = 0; i < runs; i += 1) {
        let m = 0;
        for (;;) {
            const next = av(m);
            onState(m, next);
            if (!next.length) { terminals.push(m); break; }
            m |= next[Math.floor(r() * next.length)]._bit;
        }
    }
    return { count: runs, terminals };
}

// One-way (decidedBy, direction) pairs the fixtures are allowed (§11.1; risk 18).
const ONE_WAY = { B: ['count'] };

const DWALKS_FULL = 200000;

function wholeFixture(k, { sampled = false, walks = 3000 } = {}) {
    const fx = FX[k];
    const P = prep(fx);
    const sus = fx.suspects;
    let gaps = 0; let unsound = 0; const gapEx = [];
    const dir = {};
    const onState = (m, next) => {
        const fm = P.fmOf(m);
        const e = P.evalFm(fm);
        const o = P.oracleFm(fm);
        for (const s of sus) {
            if (e[s].status !== 'undetermined' && e[s].status !== fx.solution[s]) unsound += 1;
            if (e[s].status === 'undetermined' && o[s] !== 'undetermined') { gaps += 1; if (gapEx.length < 3) gapEx.push(`${s} [${P.factsOf(fm)}]`); }
        }
        for (const a of next) {
            const e2 = P.evalFm(fm | a._fmask);
            for (const s of sus) {
                if (e[s].status === 'undetermined' && e2[s].status !== 'undetermined') {
                    dir[e2[s].decidedBy] = dir[e2[s].decidedBy] || new Set();
                    dir[e2[s].decidedBy].add(e2[s].status);
                }
            }
        }
    };
    const res = sampled ? randomWalks(P, {}, walks, 5, onState) : explore(P, {}, { onState });
    assert.equal(unsound, 0, `${k}: evaluator contradicts the truth`);
    assert.equal(gaps, 0, `${k}: evaluator U where full enumeration decides (needs a chained inference): ${gapEx.join('; ')}`);
    const dead = res.terminals.filter((t) => sus.some((s) => P.evalFm(P.fmOf(t))[s].status === 'undetermined'));
    assert.equal(dead.length, 0, `${k}: ${dead.length} terminal states leave someone undetermined`);
    for (const [by, dirs] of Object.entries(dir)) {
        if ((ONE_WAY[k] || []).includes(by)) continue;
        assert.deepEqual([...dirs].sort(), ['clear', 'guilty'], `${k}: decidedBy ${by} only ever ${[...dirs]}`);
    }
    for (const by of ONE_WAY[k] || []) assert.deepEqual([...dir[by]], ['clear'], `${k}: ${by} is listed one-way`);
    return { P, res, dir };
}

function verdictStrands(k) {
    const fx = FX[k];
    const P = prep(fx);
    const out = [];
    for (const vm of fx.verdictModes({})) {
        const r = explore(P, vm.m, { eager: true });
        for (const t of r.terminals) {
            const e = P.evalFm(P.fmOf(t));
            const unj = fx.suspects.filter((s) => e[s].status === 'undetermined' && !(vm.m.judged && vm.m.judged.has(s)));
            if (unj.length) { out.push({ vm, unj, e }); break; }
        }
    }
    return out;
}

function dl6Rule(k) {
    const fx = FX[k];
    const c = FX.caseOf(fx);
    const t = truthStatus(c.deduction);
    for (const o of [{}, { wrong: true }, { ko: true }]) {
        const reach = new Set(fx.atoms
            .filter((a) => a.facts.length && !(a.v && a.v.closedBy) && (!(a.v && a.v.ko) || o.ko) && (!(a.v && a.v.costGated) || !o.wrong))
            .flatMap((a) => a.facts));
        const ev = D.evaluateAll([...reach], c.deduction, c.intelFacts);
        assert.deepEqual(statusVec(ev), t, `${k} DL6 ${JSON.stringify(o)}`);
    }
}

for (const k of ['B', 'A', 'C']) {
    test(`whole fixture ${k}: no U where full enumeration decides; every terminal decides everyone; decidedBy both ways`, () => {
        wholeFixture(k);
        dl6Rule(k);
    });
}

const D_WALKS = FULL ? DWALKS_FULL : 3000;
test(`whole fixture D (sampled: ${D_WALKS} seeded walks; the state space is over 2^24, too big to walk)`, () => {
    wholeFixture('D', { sampled: true, walks: D_WALKS });
    dl6Rule('D');
});

test('masks: an atom on bit 31 (the sign bit) is held, counted, reachable and keyed consistently', () => {
    const P = prep(FX.D);
    const last = FX.D.atoms[31];
    assert.ok(last._bit < 0, 'bit 31 is the sign bit');
    assert.equal(P.popc(last._bit), 1);
    assert.equal(P.popc(last._bit | FX.D.atoms[0]._bit), 2);
    assert.equal(P.popc(-1), 32);
    assert.ok(P.has(last._bit, last._bit));
    assert.ok(!P.has(FX.D.atoms[0]._bit, last._bit));
    const all = FX.D.atoms.reduce((m, a) => m | a._bit, 0);
    assert.equal(all, -1);
    assert.equal(P.popc(all), 32);
    assert.deepEqual(new Set(FX.D.atoms.map((a) => a._bit)).size, 32);
    assert.equal(P.fmOf(last._bit), last._fmask);
    assert.equal(new Set([last._bit | 0, (last._bit | 0) | last._bit]).size, 1);
    let seen31 = false;
    randomWalks(P, {}, 300, 5, (m) => { if (P.has(m, last._bit)) seen31 = true; });
    assert.ok(seen31, 'the bit-31 atom is reachable in a walk');
});

test('verdict modes: only A\'s accepted KO-Marsh-plus-wrong-call terminals strand an unjudged suspect', () => {
    assert.equal(verdictStrands('B').length, 0);
    assert.equal(verdictStrands('C').length, 0);
    assert.equal(verdictStrands('D').length, 0);
    const a = verdictStrands('A');
    assert.equal(a.length, 24);
    for (const x of a) {
        assert.ok(x.vm.m.ko.has('ded_a_marsh') && x.vm.m.wrongLanded > 0, x.vm.label);
        assert.deepEqual(x.unj, ['ded_a_ishikawa'], x.vm.label);
    }
});

test('atoms carry the fields the checks read (noWary on B\'s alarm, A\'s lost lift and fallback, C\'s closed container, D\'s glass)', () => {
    const atom = (k, id) => FX[k].atoms.find((a) => a.id === id);
    assert.equal(atom('B', 'tomas_odd').noWary, true);
    assert.deepEqual(atom('A', 'glass').forbid, ['glass_smudge']);
    assert.equal(atom('A', 'bar_marsh_ring').witness, 'ded_a_barstaff');
    assert.equal(atom('C', 'bag').inClosedContainer, true);
    assert.deepEqual(atom('D', 'glass').forbid, ['glass_lost']);
    assert.equal(atom('D', 'steward_ring').witness, 'ded_d_steward');
    for (const k of ['A', 'B', 'C', 'D']) {
        const ids = new Set(Object.keys(FX[k].cells));
        for (const a of FX[k].atoms) {
            assert.equal(typeof a.req, 'function');
            for (const f of a.facts) assert.ok(ids.has(f), `${k} ${a.id} ${f}`);
        }
        for (const f of ids) {
            const name = f.split('_')[1];
            assert.match(f, new RegExp(`^${k.toLowerCase()}_${name}_(${Object.keys(FX[k].slots).join('|')})(_\\d)?$`), f);
            assert.equal(FX[k].cells[f].suspect, `ded_${k.toLowerCase()}_${name}`);
        }
    }
});

// ---------------------------------------------------------------- malformed data, grading, count, globals

test('malformed data: evalRule and truth throw on a bad rule; undeclared cells are left out', () => {
    const ctx = ctxOf(caseB, []);
    assert.throws(() => D.evalRule({ hasnt: 'grievance' }, 'ded_b_okoro', ctx));
    assert.throws(() => D.evalRule({ has: 'nope' }, 'ded_b_okoro', ctx));
    assert.throws(() => D.evalRule({ all: [] }, 'ded_b_okoro', ctx));
    const bad = clone(caseB.deduction);
    bad.profiles[0].rule = { has: 'grievance', not: { has: 'grievance' } };
    assert.throws(() => D.truth(bad, caseB.intelFacts));
    assert.throws(() => D.evaluateAll([], bad, caseB.intelFacts));
    assert.deepEqual(D.validateRule({ hasnt: 'grievance' }, ['grievance']), ["rule: unknown key 'hasnt'"]);
    assert.deepEqual(D.validateRule({ markedAtLeast: 0 }, []).length, 1);
    assert.deepEqual(D.validateRule({ any: [{ has: 'grievance' }, { not: { markedAtLeast: 2 } }] }, ['grievance']), []);
    // atLeast (topic clues plan A 2.6 state 6): n of 0, of shorter than n, an unknown clue, a repeated clue, extra keys
    const known = ['grievance', 'access_out_of_role', 'gadgets'];
    const atLeastMsg = "rule: atLeast needs n (an integer of at least 1) and of (at least n distinct known clues)";
    for (const bad of [{ n: 0, of: known }, { n: 3, of: known.slice(0, 2) }, { n: 1, of: ['grievance', 'nope'] },
        { n: 2, of: ['grievance', 'grievance', 'gadgets'] }, { n: 1.5, of: known }, { n: 1, of: known, extra: 1 }, { n: 1 },
        [1, known], null]) {
        assert.deepEqual(D.validateRule({ atLeast: bad }, known), [atLeastMsg], JSON.stringify(bad));
    }
    assert.deepEqual(D.validateRule({ not: { atLeast: { n: 2, of: known } } }, known), []);
    const badAtLeast = clone(caseB.deduction);
    badAtLeast.profiles[0].rule = { atLeast: { n: 0, of: ['grievance'] } };
    assert.throws(() => D.evaluateAll([], badAtLeast, caseB.intelFacts));
    assert.throws(() => D.truth(badAtLeast, caseB.intelFacts));
    const facts = clone(caseB.intelFacts);
    facts.x_stranger = { deduction: { suspect: 'ded_b_nobody', clue: 'grievance' } };
    facts.x_bad_clue = { deduction: { suspect: 'ded_b_okoro', clue: 'unknown' } };
    facts.x_note = { text: 'not a cell' };
    const d = clone(caseB.deduction);
    d.clues.orphan = { slot: 'nowhere', count: 1 };
    facts.x_bad_slot = { deduction: { suspect: 'ded_b_okoro', clue: 'orphan' } };
    const cells = D.cellsOf(d, facts);
    assert.equal(cells.length, 12);
    assert.deepEqual(cells[0], { fact: 'b_okoro_access', suspect: 'ded_b_okoro', clue: 'access_out_of_role', slot: 'access', marked: false });
});

test('gradeVerdict and grade', () => {
    assert.equal(D.gradeVerdict('guilty', 'guilty'), 'right_guilty');
    assert.equal(D.gradeVerdict('guilty', 'clear'), 'wrong_guilty');
    assert.equal(D.gradeVerdict('clear', 'guilty'), 'missed_guilty');
    assert.equal(D.gradeVerdict('clear', 'clear'), 'right_clear');
    assert.equal(D.gradeVerdict(null, 'guilty'), 'missed_guilty');
    const g = D.grade({ ded_b_okoro: null, ded_b_lindqvist: 'guilty', ded_b_haddad: 'clear' }, caseB.deduction, caseB.intelFacts);
    assert.deepEqual(g.perSuspect, { ded_b_okoro: 'missed_guilty', ded_b_lindqvist: 'wrong_guilty', ded_b_haddad: 'right_clear', ded_b_morgan: 'right_clear' });
    assert.deepEqual(g.counts, { right_guilty: 0, wrong_guilty: 1, missed_guilty: 1, right_clear: 2, right: 2, total: 4 });
    const ok = D.grade({ ded_a_okafor: 'guilty', ded_a_marsh: 'guilty' }, caseA.deduction, caseA.intelFacts);
    assert.equal(ok.counts.right, 5);
    assert.deepEqual(Object.keys(ok.counts).sort(), ['missed_guilty', 'right', 'right_clear', 'right_guilty', 'total', 'wrong_guilty']);
});

test('heldFromGlobals: only true counts', () => {
    const g = { se_intel_b_okoro_access: true, se_intel_b_okoro_device: 'true', se_intel_b_okoro_grievance: 1, se_intel_b_haddad_access: false, se_intel_unknown: true };
    assert.deepEqual(D.heldFromGlobals(g, caseB.intelFacts), ['b_okoro_access']);
    assert.deepEqual(D.heldFromGlobals(null, caseB.intelFacts), []);
});

test('decidedBy: never set while undetermined; reduced evaluation never contradicts the full one', () => {
    for (const c of CASES) {
        const ev = D.evaluateAll(c.held, c.deduction, c.intelFacts);
        for (const e of Object.values(ev)) if (e.status === 'undetermined') assert.equal(e.decidedBy, null);
        for (const s of c.deduction.suspects) {
            const ctx = D.buildContext(c.held, c.deduction, c.intelFacts);
            const red = c.deduction.profiles.map((p) => D.evalRule(p.rule, s, ctx, { counting: false }));
            const full = c.deduction.profiles.map((p) => D.evalRule(p.rule, s, ctx));
            red.forEach((v, i) => { if (v !== 'U') assert.equal(v, full[i], `${c.name} ${s}`); });
        }
    }
});

test('purity: no browser globals, no imports, no randomness', () => {
    for (const word of ['window', 'document', 'import', 'Math.random']) assert.ok(!source.includes(word), word);
});

// The server's skeleton (P10-S1 deduction_skeleton, §4.1): a fact's deduction names its clue and the slot
// comes from the clue table. The runtime fixtures and skeletonOf above derive their skeletons from
// cellsOf, so a server reading a (never authored) fact slot went unseen: every cell was dropped.
test('a skeleton built as the server builds it (slot from the clue table) gives every cell; a null slot gives none', () => {
    const data = JSON.parse(readFileSync(join(here, 'fixtures/social_deduction/good/scenario.json'), 'utf8'));
    const deduction = data.social.deduction;
    const facts = data.social.intelFacts;
    const full = D.cellsOf(deduction, facts);
    assert.ok(full.length > 0);
    const server = clone(deduction);
    const broken = clone(deduction);
    server.skeleton = {};
    broken.skeleton = {};
    for (const [id, f] of Object.entries(facts)) {
        if (!f || !f.deduction) continue;
        assert.equal(f.deduction.slot, undefined, `${id}: facts carry no slot`);
        server.skeleton[id] = { suspect: f.deduction.suspect, slot: deduction.clues[f.deduction.clue].slot };
        broken.skeleton[id] = { suspect: f.deduction.suspect, slot: f.deduction.slot ?? null };
    }
    const pick = (cs) => cs.map((c) => [c.fact, c.suspect, c.slot]);
    assert.deepEqual(pick(D.cellsOf(server, {})), pick(full));
    assert.deepEqual(D.cellsOf(broken, {}), []);
});

// ---------------------------------------------------------------- settling clue when a suspect fits two profiles

const twoProfile = () => ({
    deduction: {
        suspects: ['q', 'r'],
        slots: [{ id: 's1' }, { id: 's2' }, { id: 's3' }],
        clues: { tattoo: { slot: 's1', count: 1 }, vestry: { slot: 's2', count: 1 }, sigil: { slot: 's3', count: 1 } },
        profiles: [
            { id: 'sworn', rule: { has: 'sigil' } },
            { id: 'tidemarked', rule: { all: [{ has: 'tattoo' }, { has: 'vestry' }] } }
        ],
        solution: { q: 'sworn', r: null }
    },
    // fact order puts the vestry cell before the sigil cell, as in eh_lodge
    intelFacts: {
        f_tattoo: { deduction: { suspect: 'q', clue: 'tattoo' } },
        f_vestry: { deduction: { suspect: 'q', clue: 'vestry' } },
        f_sigil: { deduction: { suspect: 'q', clue: 'sigil' } },
        // a second suspect holds a cell in every slot, so nothing is forced by counting
        g_tattoo: { deduction: { suspect: 'r', clue: 'tattoo' } },
        g_vestry: { deduction: { suspect: 'r', clue: 'vestry' } },
        g_sigil: { deduction: { suspect: 'r', clue: 'sigil' } }
    }
});

test('settlingFacts prefers the clue that proves guilt alone over one that only completes a second profile', () => {
    const c = twoProfile();
    // holding the tattoo, both the vestry cell and the sigil cell decide her; the sigil proves Sworn by itself
    assert.deepEqual(D.settlingFacts('q', ['f_tattoo'], c.deduction, c.intelFacts), ['f_sigil']);
    assert.deepEqual(D.settlingFacts('q', [], c.deduction, c.intelFacts), ['f_sigil']);
    // with the sigil the only one that decides alone and nothing held, behaviour is unchanged for single-profile suspects
    const single = twoProfile();
    single.deduction.profiles = [single.deduction.profiles[1]];
    single.deduction.solution = { q: 'tidemarked', r: null };
    assert.deepEqual(D.settlingFacts('q', ['f_tattoo'], single.deduction, single.intelFacts), ['f_vestry']);
});
