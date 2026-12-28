// Hearsay engine (mistakes-cost plan slice B): a hearsay fact has a `hearsay` block and no `deduction`, so the evaluator
// never reads it; the board shows it as pencil (T/F/U unknown), inked (a confirmed cell backs it) or struck (a confirmed
// cell contradicts it), by the same rule for a guilty and an innocent subject; the debrief names the lies held.
// Run with: bin/test-js test/js/social-deduction-hearsay.test.mjs
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'social-deduction-hearsay-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['systems/social-deduction.js', 'systems/deduction-strings.js', 'utils/global-condition.js', 'utils/parse-literal.js', 'minigames/intel-board/deduction-model.js', 'minigames/intel-board/casebook-entries.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
const M = await import(pathToFileURL(join(dir, 'minigames/intel-board/deduction-model.js')).href);
const D = await import(pathToFileURL(join(dir, 'systems/social-deduction.js')).href);

// the shared focused scenario: its ERB is one comment line, then plain JSON
const scen = JSON.parse(readFileSync(join(root, 'scenarios/test_mistakes_cost_info/scenario.json.erb'), 'utf8').replace(/^<%#.*%>\n/, ''));
const social = scen.social;
const ded = social.deduction;
const intel = social.intelFacts;
const ADA = 'mci_ada';
const BEN = 'mci_ben';
const g = (...ids) => Object.fromEntries(ids.map((i) => [`se_intel_${i}`, true]));
const H_TRUE = 'mci_hs_ada_tattoo'; // Ben says Ada has the tattoo
const H_FALSE = 'mci_hs_ben_hall'; // Ada says Ben was in the hall
const states = (globals, suspect) => Object.fromEntries(M.buildDeductionModel(social, globals, {}).suspects.find((s) => s.id === suspect).hearsay.map((x) => [x.fact, x.state]));
const rowOf = (globals, suspect) => M.buildDeductionModel(social, globals, {}).suspects.find((s) => s.id === suspect);

test('the fixture: two hearsay facts with no deduction block; five-plus cells are untouched', () => {
    const hs = D.hearsayOf(ded, intel);
    assert.deepEqual(hs.map((x) => x.fact).sort(), [H_FALSE, H_TRUE].sort());
    for (const x of hs) assert.equal(intel[x.fact].deduction, undefined);
    assert.ok(D.cellsOf(ded, intel).every((c) => !c.fact.includes('_hs_')));
});

test('the evaluator ignores hearsay: cellsOf, evaluateAll and the truth are identical with or without the facts', () => {
    const noHs = JSON.parse(JSON.stringify(intel));
    delete noHs[H_TRUE]; delete noHs[H_FALSE];
    assert.deepEqual(D.cellsOf(ded, intel), D.cellsOf(ded, noHs));
    const cells = D.cellsOf(ded, intel).map((c) => c.fact);
    const withHs = D.evaluateAll(new Set([...cells.slice(0, 3), H_TRUE, H_FALSE]), ded, intel);
    const without = D.evaluateAll(new Set(cells.slice(0, 3)), ded, noHs);
    assert.deepEqual(withHs, without);
    assert.deepEqual(D.truth(ded, intel), D.truth(ded, noHs));
});

test('holding hearsay alone moves nothing on the board: no found cell, no progress, results unchanged', () => {
    const bare = M.buildDeductionModel(social, {}, {});
    const heard = M.buildDeductionModel(social, g(H_TRUE, H_FALSE), {});
    assert.deepEqual(heard.progress, bare.progress);
    for (const s of bare.suspects) {
        const h = heard.suspects.find((x) => x.id === s.id);
        assert.deepEqual(h.result, s.result);
    }
});

test('T/F/U: pencil until a confirmed cell speaks, inked when one confirms, struck when one contradicts', () => {
    // nothing confirmed yet: both pencil
    assert.deepEqual(states(g(H_TRUE, H_FALSE), ADA), { [H_TRUE]: 'pencil' });
    assert.deepEqual(states(g(H_TRUE, H_FALSE), BEN), { [H_FALSE]: 'pencil' });
    // Ben confirmed on the terrace: "Ben was in the hall" is struck; Ada's tattoo is still pencil
    const terrace = g(H_TRUE, H_FALSE, 'mci_ben_where');
    assert.equal(states(terrace, BEN)[H_FALSE], 'struck');
    assert.equal(states(terrace, ADA)[H_TRUE], 'pencil');
    // Ada's tattoo cell confirmed: the true item is inked
    assert.equal(states(g(H_TRUE, H_FALSE, 'mci_ada_sign_1'), ADA)[H_TRUE], 'inked');
    // unheard hearsay is not listed
    assert.deepEqual(states(g('mci_ben_where'), BEN), {});
});

test('parity: the same rule reads a guilty and an innocent subject (Ada is the thief, Ben is not)', () => {
    assert.equal(D.truth(ded, intel)[ADA].matched, 'thief');
    assert.equal(D.truth(ded, intel)[BEN].matched, null);
    // a confirming cell inks, a contradicting cell strikes, for both
    assert.equal(states(g(H_TRUE, 'mci_ada_sign_1'), ADA)[H_TRUE], 'inked');
    assert.equal(states(g(H_FALSE, 'mci_ben_where'), BEN)[H_FALSE], 'struck');
    // and neither reads the solution: change the solution, the states do not move
    const flipped = JSON.parse(JSON.stringify(social));
    flipped.deduction.solution = { [ADA]: null, [BEN]: 'thief' };
    const gl = g(H_TRUE, H_FALSE, 'mci_ben_where', 'mci_ada_sign_1');
    const a = M.buildDeductionModel(social, gl, {}).suspects.map((s) => s.hearsay.map((x) => x.state));
    const b = M.buildDeductionModel(flipped, gl, {}).suspects.map((s) => s.hearsay.map((x) => x.state));
    assert.deepEqual(a, b);
});

test('the pencil is worded as reported speech with its source, and carries an aria label', () => {
    const x = rowOf(g(H_FALSE), BEN).hearsay[0];
    assert.equal(x.sourceName, 'Ada Quill');
    assert.match(x.heard, /Ada Quill/);
    assert.match(x.aria, /Ada Quill says Ben Rowe was in the hall/);
    assert.equal(x.stateWord, 'Unconfirmed');
});

test('icon rows carry the hearsay for the slot, with the clue icon', () => {
    const m = M.buildDeductionModel(social, g(H_FALSE, 'mci_ben_where'), {});
    const row = m.iconBoard.rows.find((r) => r.suspect === BEN || r.id === BEN);
    assert.ok(row, 'a Ben row');
    assert.equal(row.hearsay[0].slot, 'where');
    assert.equal(row.hearsay[0].icon, 'hall');
    assert.equal(row.hearsay[0].state, 'struck');
});

test('the debrief names a held lie once the full truth contradicts it, and not a held truth or an unheard item', () => {
    const closed = { closed: true };
    const d1 = M.buildDebriefModel(social, g(H_TRUE, H_FALSE), closed);
    assert.deepEqual(d1.lies.map((l) => l.fact), [H_FALSE]);
    assert.match(d1.lies[0].line, /Ada Quill says Ben Rowe was in the hall all evening\. That was wrong\./);
    assert.equal(d1.lies[0].sourceName, 'Ada Quill');
    assert.deepEqual(M.buildDebriefModel(social, g(H_TRUE), closed).lies, []);
    assert.deepEqual(M.buildDebriefModel(social, {}, closed).lies, []);
});

// Hearsay deal (eh1/hearsay-deal): a claim is settled only by a tile the player holds for its own suspect and slot, never
// by clue counts; a dealt card (`says`, `markClue`) reads the slot's mark clue; an older save's card (no `says`) its own clue.
const dealt = (says) => {
    const s = JSON.parse(JSON.stringify(social));
    // Ben's where cell is on_terrace; treat on_terrace as the slot's "mark" for this check
    Object.assign(s.intelFacts[H_FALSE].hearsay, { says, markClue: 'on_terrace' });
    return s;
};
const statesOf = (soc, globals, suspect) => Object.fromEntries(M.buildDeductionModel(soc, globals, {}).suspects.find((x) => x.id === suspect).hearsay.map((x) => [x.fact, x.state]));

test('counts never settle a claim early: holding Ada in the hall (count 1) leaves "Ben was in the hall" pencilled', () => {
    assert.equal(states(g(H_FALSE, 'mci_ada_where'), BEN)[H_FALSE], 'pencil');
    assert.equal(D.hearsayState(D.hearsayOf(ded, intel).find((x) => x.fact === H_FALSE), D.buildContext(new Set(['mci_ada_where']), ded, intel)), 'U');
});

test('a dealt card: true and false claims read the same until a tile for the slot is held, then inked or struck', () => {
    const mark = dealt('mark'); // true: Ben was on the terrace
    const clean = dealt('clean'); // false
    for (const soc of [mark, clean]) {
        const item = D.hearsayOf(soc.deduction, soc.intelFacts).find((x) => x.fact === H_FALSE);
        assert.equal(item.markClue, 'on_terrace');
        assert.equal(statesOf(soc, g(H_FALSE), BEN)[H_FALSE], 'pencil');
        assert.equal(statesOf(soc, g(H_FALSE, 'mci_ada_where', 'mci_ada_sign_1'), BEN)[H_FALSE], 'pencil', 'other members\' tiles settle nothing');
    }
    const rowA = M.buildDeductionModel(mark, g(H_FALSE), {}).suspects.find((x) => x.id === BEN).hearsay[0];
    const rowB = M.buildDeductionModel(clean, g(H_FALSE), {}).suspects.find((x) => x.id === BEN).hearsay[0];
    assert.deepEqual([rowA.state, rowA.stateWord, rowA.label], [rowB.state, rowB.stateWord, rowB.label], 'same state, word and label before the tile');
    assert.equal(statesOf(mark, g(H_FALSE, 'mci_ben_where'), BEN)[H_FALSE], 'inked');
    assert.equal(statesOf(clean, g(H_FALSE, 'mci_ben_where'), BEN)[H_FALSE], 'struck');
    assert.equal(rowB.says, 'clean', 'the stance reaches the view (the icon view shows the slot icon for a clean claim)');
});

test('a cell withheld from the client (not earned) is unknown, not empty: the claim stays pencilled', () => {
    for (const soc of [dealt('mark'), dealt('clean'), JSON.parse(JSON.stringify(social))]) {
        delete soc.intelFacts.mci_ben_where;
        assert.equal(statesOf(soc, g(H_FALSE), BEN)[H_FALSE], 'pencil');
    }
});

test('an older save: no says (or a markClue of another slot) falls back to the card\'s own clue, settled by a held tile only', () => {
    const odd = JSON.parse(JSON.stringify(social));
    Object.assign(odd.intelFacts[H_FALSE].hearsay, { says: 'mark', markClue: 'tattoo' });
    const item = D.hearsayOf(odd.deduction, odd.intelFacts).find((x) => x.fact === H_FALSE);
    assert.equal(item.says, undefined);
    assert.equal(statesOf(odd, g(H_FALSE), BEN)[H_FALSE], 'pencil');
    assert.equal(statesOf(odd, g(H_FALSE, 'mci_ben_where'), BEN)[H_FALSE], 'struck');
});
