// The board of a quests case whose clues author no count (the dealt lodge's shape, from the shared "No counts"
// conformance case): one held tile leaves every other member open, and nothing is ruled out on a clue never found.
// Run with: bin/test-js test/js/social-deduction-no-count-board.test.mjs
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'social-deduction-no-count-board-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['systems/social-deduction.js', 'systems/deduction-strings.js', 'utils/global-condition.js', 'utils/parse-literal.js', 'minigames/intel-board/deduction-model.js', 'minigames/intel-board/casebook-entries.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
const M = await import(pathToFileURL(join(dir, 'minigames/intel-board/deduction-model.js')).href);
const CASE = JSON.parse(readFileSync(join(here, 'fixtures/social_deduction/conformance.json'), 'utf8')).find((c) => c.name.startsWith('No counts'));
const clone = (o) => JSON.parse(JSON.stringify(o));
const HELD = 'n_a_w';
const OTHERS = ['n_b', 'n_c', 'n_d'];

// The browser's public view: the skeleton names every cell's suspect and slot, intelFacts holds only what was found.
// One hearsay line about n_b's mark, which the player has heard but has no tile for.
function build({ nudge = false, opts } = {}) {
    const { deduction, intelFacts } = clone(CASE);
    delete deduction.solution;
    deduction.boardView = 'icons';
    deduction.nudge = nudge;
    deduction.quests = Object.fromEntries(deduction.suspects.map((s) => [s, {}]));
    deduction.skeleton = Object.fromEntries(Object.entries(intelFacts).map(([f, e]) => [f, { suspect: e.deduction.suspect, slot: deduction.clues[e.deduction.clue].slot }]));
    for (const [c, def] of Object.entries(deduction.clues)) def.icon = `ic-${c}`;
    deduction.slots.forEach((y, i) => { y.icon = `slot-${i}`; y.short = `s${i}`; });
    const social = { deduction, people: {}, intelFacts: {
        [HELD]: intelFacts[HELD],
        hs_b: { label: 'Heard about n_b', text: 'Heard.', hearsay: { suspect: 'n_b', clue: 'b_mark', source: 'x' } }
    } };
    return M.buildDeductionModel(social, { [`se_intel_${HELD}`]: true, se_intel_hs_b: true }, {}, opts || {});
}

test('one held tile leaves every member open: no nudge, no ready chip, no by-count settling', () => {
    for (const nudge of [false, undefined]) {
        const m = build({ nudge });
        assert.equal(m.boardView, 'icons');
        for (const x of m.suspects) assert.equal(x.decidable, false, x.id);
        assert.equal(m.nudgeSummary, null);
        assert.equal(m.iconBoard.ready, null);
    }
});

test('clues never found are drawn as unknown, and hearsay about one stays pencilled', () => {
    const m = build();
    for (const r of m.iconBoard.rows) {
        for (const t of r.tiles) if (!(r.suspect === 'n_a' && t.slot === 'W')) assert.equal(t.state, 'unknown', `${r.suspect} ${t.slot}`);
        assert.equal(r.result, null);
    }
    const heard = m.iconBoard.rows.find((r) => r.suspect === 'n_b').hearsay;
    assert.deepEqual(heard.map((h) => h.state), ['pencil']);
});

test('a wrong call on a member with no tiles shows the line as unknown, with no ruled-out or by-count leaf', () => {
    for (const s of OTHERS) {
        const m = build({ opts: { lastVerdicts: { [s]: { outcome: 'wrong_guilty', heldAtCall: [HELD] } } } });
        const r = m.iconBoard.rows.find((x) => x.suspect === s).result;
        assert.equal(r.case, 'c', s);
        assert.ok(r.leaves.length > 0, s);
        for (const l of r.leaves) assert.deepEqual([l.value, l.byCount], ['U', false], `${s} ${l.term.clue}`);
    }
});
