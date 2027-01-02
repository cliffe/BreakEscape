// The casebook (mistakes-cost plan 8, slice I), model side: out-of-reach cells and counts, the mood pip, leads that
// sort last once their cell is held, the debrief's reach line, and that nothing here says a row is decidable.
// Run with: bin/test-js test/js/social-deduction-board-casebook-model.test.mjs
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'social-deduction-board-casebook-model-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['systems/social-deduction.js', 'systems/deduction-strings.js', 'utils/global-condition.js', 'utils/parse-literal.js', 'minigames/intel-board/deduction-model.js', 'minigames/intel-board/casebook-entries.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
const M = await import(pathToFileURL(join(dir, 'minigames/intel-board/deduction-model.js')).href);
const FX = JSON.parse(readFileSync(join(here, 'fixtures/social/deduction-board.json'), 'utf8'));
const PARITY = JSON.parse(readFileSync(join(here, '../fixtures/files/reach_parity.json'), 'utf8'));

const clone = (o) => JSON.parse(JSON.stringify(o));
function iconify(fx) {
    const f = clone(fx);
    const d = f.deduction;
    d.boardView = 'icons';
    for (const [c, def] of Object.entries(d.clues)) def.icon = `ic-${c.replace(/_/g, '-')}`;
    d.slots.forEach((y, i) => { y.icon = `slot-${i}`; y.short = `s${i}`; });
    return f;
}
const FA = iconify(FX.A);
function build(fx, held, { globals: extraG, mutate, cv, opts } = {}) {
    const f = clone(fx);
    const social = { deduction: f.deduction, people: f.people, intelFacts: {} };
    for (const id of held) social.intelFacts[id] = f.intelFacts[id];
    if (mutate) mutate(social, f);
    const globals = { ...(extraG || {}) };
    for (const id of held) globals[`se_intel_${id}`] = true;
    return M.buildDeductionModel(social, globals, cv || {}, opts || {});
}
const close = (fact, name = 'gate_x') => (social, f) => {
    // the cell's only route closes on a global; the cell itself stays unheld, so it comes from the full fixture
    social.intelFacts[fact] = clone(f.intelFacts[fact]);
    for (const r of social.intelFacts[fact].deduction.routes) r.closedBy = name;
};
const okafor = (m) => m.suspects.find((s) => s.id === 'ded_a_okafor');
const cell = (m, fact) => okafor(m).slots.flatMap((y) => y.cells).find((c) => c.fact === fact);

test('cellOutOfReach: every route closed (string or list, any one true), faded, never with no routes or an open route', () => {
    const intel = {
        one: { deduction: { routes: [{ via: 'trigger', closedBy: 'g1' }] } },
        two: { deduction: { routes: [{ via: 'npc', closedBy: ['g1', 'g2'] }, { via: 'trigger' }] } },
        both: { deduction: { routes: [{ via: 'npc', closedBy: ['g1', 'g2'] }, { via: 'trigger', closedBy: 'g3' }] } },
        none: { deduction: { routes: [] } }
    };
    assert.equal(M.cellOutOfReach({ g1: true }, intel, 'one'), true);
    assert.equal(M.cellOutOfReach({ g1: false }, intel, 'one'), false);
    assert.equal(M.cellOutOfReach({ g2: true }, intel, 'two'), false, 'the open trigger route keeps it in reach');
    assert.equal(M.cellOutOfReach({ g2: true, g3: true }, intel, 'both'), true, 'a list closes when any entry is true');
    assert.equal(M.cellOutOfReach({ g1: true }, intel, 'both'), false);
    assert.equal(M.cellOutOfReach({ g1: true, g3: true }, intel, 'both'), true);
    assert.equal(M.cellOutOfReach({ g1: true }, intel, 'none'), false);
    assert.equal(M.cellOutOfReach({ 'deduction_faded_one': true }, intel, 'one'), true);
    assert.equal(M.cellOutOfReach({}, intel, 'missing'), false);
});

test('an unheld cell is read from its skeleton gates: every route gated and one gate true; any open route keeps it in reach', () => {
    const sk = { a: { gates: [['g1'], ['g2', 'g3']] }, b: { suspect: 'x' } };
    assert.equal(M.cellOutOfReach({ g1: true, g3: true }, {}, 'a', sk), true);
    assert.equal(M.cellOutOfReach({ g1: true }, {}, 'a', sk), false, 'the second route is open');
    assert.equal(M.cellOutOfReach({ g1: true, g3: true }, {}, 'b', sk), false, 'no gates: never out');
    assert.equal(M.cellOutOfReach({ g1: true, g3: true }, {}, 'a'), false, 'no skeleton: not guessed');
    // the parity fixture, through the gates the server would send
    for (const c of PARITY.cases) {
        const skel = {};
        for (const [f, e] of Object.entries(PARITY.intelFacts)) {
            const lists = e.deduction.routes.map((r) => (Array.isArray(r.closedBy) ? r.closedBy : r.closedBy ? [r.closedBy] : []));
            if (lists.every((l) => l.length)) skel[f] = { gates: lists };
        }
        const out = Object.keys(PARITY.intelFacts).filter((f) => M.cellOutOfReach(c.globals, {}, f, skel));
        assert.deepEqual(out.sort(), [...c.outOfReach].sort(), c.name);
    }
});

test('the board counts an unheld, unlisted cell out of reach from the skeleton alone', () => {
    const fact = 'a_okafor_pass';
    const m = build(FA, [], { globals: { gate_x: true }, mutate: (social) => { social.deduction.skeleton = { ...(social.deduction.skeleton || {}), [fact]: { ...(social.deduction.skeleton?.[fact] || {}), gates: [['gate_x']] } }; } });
    assert.equal(cell(m, fact).outOfReach, true);
    assert.match(m.reachLine, /Out of reach: 1\.$/);
});

test('parity fixture: the model counts the cells the shared fixture lists as out of reach', () => {
    for (const c of PARITY.cases) {
        const out = Object.keys(PARITY.intelFacts).filter((f) => M.cellOutOfReach(c.globals, PARITY.intelFacts, f));
        assert.deepEqual(out.sort(), [...c.outOfReach].sort(), c.name);
    }
});

test('an unheld cell with every route closed is an out-of-reach tile, with the word and a count on its card', () => {
    const fact = 'a_okafor_pass';
    const m = build(FA, [], { globals: { gate_x: true }, mutate: close(fact) });
    assert.equal(cell(m, fact).outOfReach, true);
    assert.equal(cell(m, fact).text, 'Out of reach');
    assert.match(cell(m, fact).aria, /Out of reach$/);
    assert.equal(okafor(m).outOfReach, 1);
    assert.match(okafor(m).progressLine, /1 out of reach\.$/);
    const tile = m.iconBoard.rows.find((r) => r.suspect === 'ded_a_okafor').tiles.find((t) => t.state === 'out');
    assert.ok(tile, 'one tile is out');
    assert.match(tile.aria, /out of reach/);
    // the other suspects' cards do not mention it
    assert.ok(m.suspects.filter((s) => s.id !== 'ded_a_okafor').every((s) => s.outOfReach === 0 && !/out of reach/.test(s.progressLine)));
});

test('the footer reads Found n of total. Out of reach: k. only when something is out; a held cell is never out', () => {
    const fact = 'a_okafor_pass';
    const none = build(FA, []);
    assert.equal(none.reachLine, null);
    const total = Object.keys(FX.A.intelFacts).length;
    const m = build(FA, [], { globals: { gate_x: true }, mutate: close(fact) });
    assert.equal(m.reachLine, `Found 0 of ${m.progress.total}. Out of reach: 1.`);
    assert.ok(m.progress.total <= total);
    const held = build(FA, [fact], { globals: { gate_x: true }, mutate: close(fact) });
    assert.equal(held.reachLine, null, 'a held cell is not out of reach');
    assert.equal(held.progress.outOfReach, 0);
});

test('a faded (destroyed) cell is not "out of reach": the footer, the tile and the card agree', () => {
    const fact = 'a_okafor_pass';
    const m = build(FA, [], { globals: { [`deduction_faded_${fact}`]: true } });
    assert.equal(cell(m, fact).state, 'destroyed');
    assert.equal(m.progress.outOfReach, 0, 'the footer does not count a destroyed cell');
    assert.equal(m.reachLine, null);
    assert.equal(okafor(m).outOfReach, 0, 'the card says "destroyed", not both');
    assert.equal(okafor(m).destroyed, 1);
});

test('the casebook leaves the accuse path alone: no nudge, no decidable hint, identical confirmations', () => {
    const fact = 'a_okafor_pass';
    const a = build(FA, [], {});
    const b = build(FA, [], { globals: { gate_x: true }, mutate: close(fact) });
    assert.deepEqual(b.suspects.map((s) => s.confirmations), a.suspects.map((s) => s.confirmations));
    const f = iconify(FX.A);
    f.deduction.nudge = false;
    const c = build(f, [], { globals: { gate_x: true }, mutate: close(fact) });
    assert.ok(c.suspects.every((s) => s.nudge === false && s.nudgeLines.length === 0));
    assert.equal(c.iconBoard.ready, null);
    assert.equal(c.reachLine.includes('decid'), false);
});

test('mood: Friendly with no flag, Wary on wary below -10, Cold on cold, Burned beats a cold that stays true; null without any influence global', () => {
    const base = { ded_a_okafor_influence: -15 };
    const mood = (g) => (okafor(build(FA, [], { globals: g })).mood || {}).id || null;
    assert.equal(mood({}), null, 'no influence global: no pip');
    assert.equal(mood(base), 'friendly');
    assert.equal(mood({ ded_a_okafor_influence: 0 }), 'friendly');
    assert.equal(mood({ ...base, ded_a_okafor_wary: true }), 'cool');
    assert.equal(okafor(build(FA, [], { globals: { ...base, ded_a_okafor_wary: true } })).mood.word, 'Wary', "the chat influence bar's word for the band");
    assert.equal(mood({ ...base, ded_a_okafor_wary: true, ded_a_okafor_cold: true }), 'cold');
    assert.equal(mood({ ...base, ded_a_okafor_wary: true, ded_a_okafor_cold: true, ded_a_okafor_burned: true }), 'burned');
    const m = okafor(build(FA, [], { globals: { ...base, ded_a_okafor_cold: true } }));
    assert.equal(m.mood.word, 'Cold');
    assert.equal(m.mood.aria, `${m.name}: Cold`);
});

// M1: `_wary` stays set for a suspect once raised (no clearOnRearm), so the pip must use the ink's own test, wary AND influence below -10.
test('mood: a suspect won back above -10 is Friendly again though `_wary` is still set; the -10 edge itself is not Wary; no influence number keeps the flag', () => {
    const mood = (g) => M.moodOf(g, 'q');
    assert.equal(mood({ q_wary: true, q_influence: -5 }), 'friendly');
    assert.equal(mood({ q_wary: true, q_influence: -10 }), 'friendly');
    assert.equal(mood({ q_wary: true, q_influence: -11 }), 'cool');
    assert.equal(mood({ q_wary: true, q_influence: -25 }), 'cool');
    assert.equal(mood({ q_wary: true }), 'cool');
    assert.equal(mood({ q_wary: true, q_influence: 20, q_cold: true }), 'cold', 'cold and burned flags are the service\'s own bands');
    const m = okafor(build(FA, [], { globals: { ded_a_okafor_influence: -5, ded_a_okafor_wary: true } }));
    assert.equal(m.mood.id, 'friendly');
    assert.equal(m.mood.word, 'Friendly');
});

test('witness mood: nothing until they move; wary, refuses at -40, reported beats both; a suspect id is not a witness', () => {
    assert.equal(M.witnessMoodOf({ w_influence: 0 }, 'w'), null);
    assert.equal(M.witnessMoodOf({ w_wary: true }, 'w'), 'wary');
    assert.equal(M.witnessMoodOf({ w_influence: -40 }, 'w'), 'refuses');
    assert.equal(M.witnessMoodOf({ w_influence: -60, w_reported: true }, 'w'), 'reported');
    const mk = (g) => build(FA, [], { globals: g, mutate: (s) => { s.deduction.witnesses = ['kw']; s.people = [...s.people, { id: 'kw', name: 'Kwame', role: 'Barman' }]; } });
    assert.deepEqual(mk({}).witnesses, []);
    const w = mk({ kw_influence: -45 }).witnesses;
    assert.equal(w.length, 1);
    assert.equal(w[0].mood.word, 'Refuses');
});

test('leads: a held lead lists; one whose cell is held is tagged and sorts last; an unheld lead is not listed', () => {
    const lead = (id, cellId) => ({ text: `Lead ${id}`, label: `Lead ${id}`, subject: 'ded_a_okafor', source: 'ask_about', leadFor: cellId });
    const mutate = (social) => {
        social.intelFacts.l_one = lead('one', 'a_okafor_pass');
        social.intelFacts.l_two = lead('two', 'a_okafor_want');
        social.intelFacts.l_three = lead('three', 'a_okafor_carry_1');
    };
    const m = build(FA, ['a_okafor_pass', 'l_one', 'l_two'], { mutate });
    assert.deepEqual(m.leads.map((l) => l.fact), ['l_two', 'l_one']);
    assert.equal(m.leads[0].have, false);
    assert.equal(m.leads[0].tag, null);
    assert.equal(m.leads[1].have, true);
    assert.equal(m.leads[1].tag, 'Already in your casebook');
    assert.equal(build(FA, [], { mutate }).leads.length, 0);
});

// ---------------------------------------------------------------- the debrief

const D = await import(pathToFileURL(join(dir, 'systems/social-deduction.js')).href);
const HELD_B = ['b_okoro_grievance', 'b_lindqvist_grievance', 'b_haddad_grievance', 'b_morgan_grievance', 'b_okoro_device'];

// What the server stores at the verdict, then the reveal-merged social for the debrief (every cell shown).
function debriefB(extraGlobals, mutate) {
    const fx = clone(FX.B);
    const stored = (s, outcome) => {
        const ev = D.evaluateSuspect(s, HELD_B, fx.deduction, fx.intelFacts);
        const decided = ev.status !== 'undetermined';
        return { decided, deciders: decided ? D.heldDeciders(s, HELD_B, fx.deduction, fx.intelFacts) : [], settling: decided ? [] : D.settlingFacts(s, HELD_B, fx.deduction, fx.intelFacts), byCount: ev.byCount, outcome };
    };
    const social = { deduction: fx.deduction, people: fx.people, intelFacts: fx.intelFacts };
    social.deduction.reveal = { ...fx.reveal, suspects: {
        ded_b_okoro: stored('ded_b_okoro', 'right_guilty'), ded_b_lindqvist: stored('ded_b_lindqvist', 'wrong_guilty'),
        ded_b_haddad: stored('ded_b_haddad', 'right_clear'), ded_b_morgan: stored('ded_b_morgan', 'right_clear')
    } };
    if (mutate) mutate(social);
    const globals = { ...(extraGlobals || {}) };
    for (const f of HELD_B) globals[`se_intel_${f}`] = true;
    return M.buildDebriefModel(social, globals, {
        verdicts: { ded_b_okoro: { value: 'guilty', kind: 'final' }, ded_b_lindqvist: { value: 'guilty', kind: 'final' } },
        outcomes: { ded_b_okoro: 'right_guilty', ded_b_lindqvist: 'wrong_guilty', ded_b_haddad: 'right_clear', ded_b_morgan: 'right_clear' },
        disclosed: true, closed: true
    });
}
// The server snapshots, at the call, one fact id that was out of reach and would have settled it (`outOfReach`).
const withReach = (fact) => (social) => { social.deduction.reveal.suspects.ded_b_lindqvist.outOfReach = fact; };

test('debrief: a call made while a settling clue was out of reach says so, once, with that clue named', () => {
    const open = debriefB({});
    assert.equal(open.cards.find((c) => c.id === 'ded_b_lindqvist').outOfReachLine, null);
    const fact = 'b_lindqvist_access';
    const d = debriefB({}, withReach(fact));
    const lind = d.cards.find((c) => c.id === 'ded_b_lindqvist');
    assert.ok(lind.settling && lind.settling.length >= 1);
    assert.match(lind.outOfReachLine, /^You called this with the Lindqvist: .+ card out of reach\.$/);
    assert.ok(d.cards.filter((c) => c.id !== 'ded_b_lindqvist').every((c) => c.outOfReachLine === null));
});

test('debrief (M2): no line without a real call, and none when the clue only faded after the call', () => {
    const fact = 'b_lindqvist_access';
    // a closure now, with no snapshot in the record: the cell went out of reach after the call (its own tamper faded it)
    const faded = debriefB({ [`deduction_faded_${fact}`]: true, gate_y: true }, (social) => { for (const r of social.intelFacts[fact].deduction.routes) r.closedBy = ['gate_x', 'gate_y']; });
    assert.equal(faded.cards.find((c) => c.id === 'ded_b_lindqvist').outOfReachLine, null, 'a fade after the call does not count against it');
    // a snapshot on a verdict that was never a call (kind none) is not read
    const fx = clone(FX.B);
    const social = { deduction: fx.deduction, people: fx.people, intelFacts: fx.intelFacts };
    social.deduction.reveal = { ...fx.reveal, suspects: { ded_b_lindqvist: { decided: false, deciders: [], settling: [fact], byCount: [], outOfReach: fact, outcome: 'missed_guilty' } } };
    const globals = {};
    for (const f of HELD_B) globals[`se_intel_${f}`] = true;
    const d = M.buildDebriefModel(social, globals, { verdicts: { ded_b_lindqvist: { value: 'clear', kind: 'none' } }, outcomes: { ded_b_lindqvist: 'missed_guilty' }, disclosed: true, closed: true });
    assert.equal(d.cards.find((c) => c.id === 'ded_b_lindqvist').outOfReachLine, null, 'no call, no line');
    // the right call (right_clear with no call) shows no line either
    const none = debriefB({}, (soc) => { soc.deduction.reveal.suspects.ded_b_haddad.outOfReach = fact; });
    assert.equal(none.cards.find((c) => c.id === 'ded_b_haddad').outOfReachLine, null);
});

test('debrief: a settling clue that is still in reach adds no line', () => {
    const d = debriefB({}, (social) => { for (const r of social.intelFacts.b_lindqvist_access.deduction.routes) r.closedBy = 'gate_x'; });
    assert.equal(d.cards.find((c) => c.id === 'ded_b_lindqvist').outOfReachLine, null);
});

// ---- EH1 "gone quiet": the server's `quiet` list marks an unheld cell; no counts, no route names ----------------------
const iconTile = (m, state) => m.iconBoard.rows.find((r) => r.suspect === 'ded_a_okafor').tiles.find((t) => t.state === state);

test('a cell in the case view quiet list is a gone-quiet tile, cell line and card sentence, with no digit added', () => {
    const fact = 'a_okafor_pass';
    const base = build(FA, []);
    const m = build(FA, [], { cv: { quiet: [fact] } });
    assert.equal(cell(m, fact).quiet, true);
    assert.equal(cell(m, fact).state, 'hidden');
    assert.equal(cell(m, fact).text, 'Gone quiet');
    assert.match(cell(m, fact).aria, /: Gone quiet$/);
    assert.match(okafor(m).progressLine, /\. A source has gone quiet\.$/);
    assert.equal(okafor(m).progressLine.replace(' A source has gone quiet.', ''), okafor(base).progressLine, 'only the sentence is added');
    const tile = iconTile(m, 'quiet');
    assert.ok(tile, 'one tile is quiet');
    assert.equal(tile.short, 'Gone quiet');
    assert.equal(tile.aria, `${tile.aria.split(':')[0]}: not found yet. You can still find it, though one way has closed.`);
    assert.match(tile.aria, /^[^:]+: not found yet\./, 'the slot label stays in front');
    assert.equal(tile.alt, tile.aria);
    assert.equal(m.reachLine, null, 'the footer does not count quiet cells');
    assert.ok(m.suspects.filter((s) => s.id !== 'ded_a_okafor').every((s) => !/quiet/.test(s.progressLine)));
});

test('quietText from the case view is the gone-quiet tile text; the scenario tileQuiet override still serves a tile without one', () => {
    const fact = 'a_okafor_pass';
    const why = 'Gwen will not help you with this now.';
    const tile = iconTile(build(FA, [], { cv: { quiet: [fact], quietText: { [fact]: `  ${why}  ` } } }), 'quiet');
    assert.equal(tile.aria, `${tile.aria.split(':')[0]}: not found yet. ${why} You can still find it another way.`);
    assert.equal(tile.alt, tile.aria);
    assert.equal(tile.short, 'Gone quiet');
    const override = (social) => { social.deduction.strings = { ...(social.deduction.strings || {}), tileQuiet: '<slot label>: override.' }; };
    assert.match(iconTile(build(FA, [], { mutate: override, cv: { quiet: [fact] } }), 'quiet').aria, /: override\.$/);
    assert.ok(iconTile(build(FA, [], { mutate: override, cv: { quiet: [fact], quietText: { [fact]: why } } }), 'quiet').aria.includes(why));
    // not a non-empty string, or for another cell, or a cell that is not quiet: the plain tile or no quiet tile
    for (const quietText of [{ [fact]: 7 }, { [fact]: '   ' }, { other: why }, null, 'text']) {
        const t = iconTile(build(FA, [], { cv: { quiet: [fact], quietText } }), 'quiet');
        assert.match(t.aria, /one way has closed\.$/, JSON.stringify(quietText));
    }
    const unlisted = build(FA, [], { cv: { quietText: { [fact]: why } } });
    assert.ok(!JSON.stringify(unlisted.iconBoard).includes(why));
});

test('a cell in the server closedCells list is out of reach, never quiet, even when it is also listed quiet', () => {
    const fact = 'a_okafor_pass';
    const m = build(FA, [], { cv: { quiet: [fact], closedCells: [fact] } });
    assert.equal(cell(m, fact).quiet, false);
    assert.equal(cell(m, fact).outOfReach, true);
    assert.equal(cell(m, fact).text, 'Out of reach');
    assert.ok(!iconTile(m, 'quiet'));
    assert.equal(iconTile(m, 'out').short, 'Out of reach');
    assert.match(m.reachLine, /Out of reach: 1/);
    assert.ok(!/quiet/.test(okafor(m).progressLine));
});

test('quiet loses to found, destroyed and out of reach', () => {
    const fact = 'a_okafor_pass';
    const held = build(FA, [fact], { cv: { quiet: [fact] } });
    assert.equal(cell(held, fact).state, 'shown');
    assert.ok(!iconTile(held, 'quiet'), 'a held cell is found, not quiet');
    assert.doesNotMatch(okafor(held).progressLine, /quiet/);
    const gone = build(FA, [], { globals: { [`deduction_faded_${fact}`]: true }, cv: { quiet: [fact] } });
    assert.equal(cell(gone, fact).state, 'destroyed');
    assert.ok(!iconTile(gone, 'quiet'));
    const out = build(FA, [], { globals: { gate_x: true }, mutate: close(fact), cv: { quiet: [fact] } });
    assert.equal(cell(out, fact).text, 'Out of reach');
    assert.ok(iconTile(out, 'out') && !iconTile(out, 'quiet'));
    assert.doesNotMatch(okafor(out).progressLine, /quiet/);
});

test('a quiet entry that is not a string, or not a cell, marks nothing; a second entry changes nothing on screen', () => {
    const fact = 'a_okafor_pass';
    const bad = build(FA, [], { cv: { quiet: [7, null, { a: 1 }, 'not_a_cell'] } });
    assert.ok(!iconTile(bad, 'quiet'));
    assert.doesNotMatch(okafor(bad).progressLine, /quiet/);
    assert.doesNotThrow(() => build(FA, [], { cv: { quiet: 'a_okafor_pass' } }));
    assert.ok(!iconTile(build(FA, [], { cv: { quiet: 'a_okafor_pass' } }), 'quiet'), 'a string is not a list');
    const other = Object.keys(FX.A.intelFacts).find((f) => f !== fact && cell(build(FA, [], {}), f));
    const one = build(FA, [], { cv: { quiet: [fact] } });
    const two = build(FA, [], { cv: { quiet: [fact, ...(other ? [other] : [])] } });
    assert.equal(okafor(two).progressLine, okafor(one).progressLine, 'no count on the card');
});

test('mood: a wronged or beaten member shows no mood label, in the words model and whatever the influence flags say', () => {
    const base = { ded_a_okafor_influence: 10 };
    assert.equal(okafor(build(FA, [], { globals: base })).mood.id, 'friendly');
    const m = build(FA, [], { globals: { ...base, pq_ded_a_okafor_wronged: true } });
    assert.equal(okafor(m).mood, null);
    assert.equal(okafor(build(FA, [], { globals: { ...base, pq_ded_a_okafor_beaten: true } })).mood, null, 'beaten: no mood either');
    assert.equal(okafor(build(FA, [], { globals: { ...base, pq_ded_a_okafor_revealed: true } })).mood.id, 'friendly', 'revealed alone keeps it');
});

test('a hearsay source that is no person reads "Mythos", on the casebook and in the debrief, never the raw id', () => {
    const S = { hearsayHeard: 'Heard from <source>', hearsayLie: '<text> That was wrong.', mythosName: 'Mythos', hearsayPencil: 'Unconfirmed' };
    const ded = { suspects: ['s'], clues: { c: { slot: 'x' } } };
    const intel = { mythos_x: { text: 'A model said so.', hearsay: { suspect: 's', clue: 'c', source: 'mythos' } } };
    const ctx = { clues: ded.clues, cells: {} };
    const [item] = M.hearsayView(ded, intel, S, {}, new Set(['mythos_x']), ctx).s;
    assert.equal(item.sourceName, 'Mythos');
    assert.equal(item.heard, 'Heard from Mythos');
    // the debrief's wrong-hearsay list
    const d = debriefB({ se_intel_mythos_x: true }, (soc) => {
        const held = soc.deduction.clues;
        const truth = FX.B.intelFacts.b_okoro_grievance;
        const slot = held[truth.clue || truth.deduction.clue].slot;
        const other = Object.keys(held).find((c) => held[c].slot === slot && c !== (truth.clue || truth.deduction.clue));
        soc.intelFacts.mythos_x = { label: 'Note', text: 'A model said so.', hearsay: { suspect: 'ded_b_okoro', clue: other, slot, source: 'mythos' } };
    });
    assert.deepEqual(d.lies.filter((l) => l.fact === 'mythos_x').map((l) => l.sourceName), ['Mythos']);
});

// Review F1: a Mythos note on a clue another of the suspect's cells already gave must not ink before its own cell is held
test('a Mythos note is pencil until its own cell is held, right or wrong alike; then it settles', () => {
    const S = { hearsayHeard: 'Heard from <source>', mythosName: 'Mythos', hearsayPencil: 'Unconfirmed', hearsayInked: 'Confirmed', hearsayStruck: 'Wrong' };
    const ded = { suspects: ['s'], slots: [{ id: 'carry' }], clues: { book: { slot: 'carry' }, brolly: { slot: 'carry' } },
        skeleton: { c2: { suspect: 's', slot: 'carry' }, c3: { suspect: 's', slot: 'carry' } } };
    const view = (clue, held) => {
        const intel = { c2: { deduction: { suspect: 's', clue: 'book' } }, c3: { deduction: { suspect: 's', clue: 'book' } },
            mythos_c3: { text: 'Note.', hearsay: { suspect: 's', clue, slot: 'carry', source: 'mythos' } } };
        const set = new Set([...held, 'mythos_c3']);
        return M.hearsayView(ded, intel, S, {}, set, D.buildContext(set, ded, intel)).s[0];
    };
    const strip = ({ clue, label, ...rest }) => rest;
    const right = view('book', ['c2']);
    assert.equal(right.state, 'pencil');
    assert.deepEqual(strip(right), strip(view('brolly', ['c2'])));
    assert.equal(view('book', ['c2', 'c3']).state, 'inked');
    assert.equal(view('brolly', ['c2', 'c3']).state, 'struck');
    assert.equal(D.mythosUnchecked({ source: 'mythos', fact: 'mythos_c3' }, new Set(['c2'])), true);
    assert.equal(D.mythosUnchecked({ source: 'someone', fact: 'x' }, new Set()), false);
});
