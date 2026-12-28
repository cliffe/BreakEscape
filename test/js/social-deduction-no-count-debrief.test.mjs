// The debrief of a case whose clues author no count (the dealt lodge's shape, from the shared "No counts" conformance
// case): a call made on a guess is never told as "you already held it", "misread" or "you had worked it out"; a right
// guess gets early credit; a call made against evidence the player did hold still gets the blame line.
// Run with: bin/test-js test/js/social-deduction-no-count-debrief.test.mjs
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'social-deduction-no-count-debrief-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['systems/social-deduction.js', 'systems/deduction-strings.js', 'utils/global-condition.js', 'utils/parse-literal.js', 'minigames/intel-board/deduction-model.js', 'minigames/intel-board/casebook-entries.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
const M = await import(pathToFileURL(join(dir, 'minigames/intel-board/deduction-model.js')).href);
const D = await import(pathToFileURL(join(dir, 'systems/social-deduction.js')).href);
const STR = await import(pathToFileURL(join(dir, 'systems/deduction-strings.js')).href);
const S = STR.deductionStrings({});
const CASE = JSON.parse(readFileSync(join(here, 'fixtures/social_deduction/conformance.json'), 'utf8')).find((c) => c.name.startsWith('No counts'));
const clone = (o) => JSON.parse(JSON.stringify(o));

// The debrief after a close: `held` at every call, `ko` the members knocked out; everyone else is left unnamed.
// Each stored verdict is built as the server's store_deduction_verdict! builds it.
function debrief(held, ko = []) {
    const { deduction, intelFacts } = clone(CASE);
    const truth = D.truth(deduction, intelFacts);
    const verdicts = {};
    const suspects = {};
    for (const s of deduction.suspects) {
        const value = ko.includes(s) ? 'guilty' : 'clear';
        const ev = D.evaluateSuspect(s, held, deduction, intelFacts);
        const decided = ev.status !== D.STATUS.OPEN;
        verdicts[s] = { value, kind: ko.includes(s) ? 'ko' : 'none' };
        suspects[s] = {
            outcome: D.gradeVerdict(value, truth[s].status), decided,
            deciders: decided ? D.heldDeciders(s, held, deduction, intelFacts) : [],
            settling: decided ? [] : D.settlingFacts(s, held, deduction, intelFacts),
            byCount: ev.byCount
        };
    }
    deduction.reveal = { suspects };
    const globals = Object.fromEntries(held.map((f) => [`se_intel_${f}`, true]));
    const m = M.buildDebriefModel({ deduction, intelFacts, people: {} }, globals, { closed: true, disclosed: true, verdicts }, {});
    return { m, card: (s) => m.cards.find((c) => c.id === s) };
}

const noFalseBlame = (m) => {
    for (const c of m.cards) assert.equal(c.alreadyHeld, null, c.id);
    assert.ok(!['misread', 'notActed'].includes(m.noBlame), m.noBlame);
    assert.ok(![S.noBlameRuleMisread, S.noBlameWorkedOut].includes(m.noBlameLine));
};

test('an innocent knocked out on a guess: no "already held" or "misread"; the clue that would have settled it is shown', () => {
    const { m, card } = debrief(['n_a_w'], ['n_b']);
    assert.equal(card('n_b').outcome, 'wrong_guilty');
    noFalseBlame(m);
    assert.ok(card('n_b').settling.length > 0);
    assert.equal(card('n_b').earlyLine, S.earlyWrongGuilty);
});

test('a right early knock-out on one mark gets early credit', () => {
    const { m, card } = debrief(['n_a_w'], ['n_a']);
    const c = card('n_a');
    assert.equal(c.outcome, 'right_guilty');
    assert.equal(c.early, true);
    assert.equal(c.earlyLine, STR.fillString(S.earlyRight, { label: c.settling[0].label, place: c.settling[0].place }));
    assert.equal(c.settling[0].label, 'n_a o');
    assert.equal(m.summary.early, 1);
    assert.ok(m.summary.line.includes(STR.fillString(S.summaryEarly, { early: 1 })));
    noFalseBlame(m);
    assert.equal(m.noBlame, 'early');
});

test('cultists left unnamed on one mark each: nobody is told they had worked it out', () => {
    const { m, card } = debrief(['n_a_w', 'n_d_w']);
    assert.equal(card('n_a').outcome, 'missed_guilty');
    assert.equal(card('n_d').outcome, 'missed_guilty');
    noFalseBlame(m);
    assert.equal(m.noBlame, 'missed');
});

test('control: a cultist left unnamed with both marks held is told they had worked it out', () => {
    const { m, card } = debrief(['n_d_w', 'n_d_o']);
    assert.deepEqual([...card('n_d').alreadyHeld.labels].sort(), ['n_d o', 'n_d w']);
    assert.equal(card('n_a').alreadyHeld, null);
    assert.equal(m.noBlame, 'notActed');
    assert.equal(m.noBlameLine, S.noBlameWorkedOut);
});

test('control: an innocent knocked out with three clean tiles held reads as misread', () => {
    const { m, card } = debrief(['n_c_w', 'n_c_o', 'n_c_b'], ['n_c']);
    assert.deepEqual([...card('n_c').alreadyHeld.labels].sort(), ['n_c b', 'n_c o', 'n_c w']);
    assert.equal(m.noBlame, 'misread');
    assert.equal(m.noBlameLine, S.noBlameRuleMisread);
});
