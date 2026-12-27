// The lodge end screen's WHAT YOU USED section and Gwen line: absent when nothing was earned, and only the earned
// lines show. The authored block is cut out of the scenario file as plain JSON; the scenario is not rendered.
// Run with: node test/js/lodge-credits-what-you-used.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { expandCredits } from '../../public/break_escape/js/music/closing-sequence.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const raw = fs.readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');
const blocks = [...raw.matchAll(/\{ "section": "WHAT YOU USED", "lines": \[[^\]]*\] \}/g)].map((m) => [JSON.parse(m[0])]);
// Gwen's own line sits outside the section, in the winning end only: the lost end already names her once
const gwen = [...raw.matchAll(/\{ "text": "Gwen's desk PC[^\n]*?"globalVars\.pq_ded_l_steward_handed" \}/g)].map((m) => JSON.parse(m[0]));

const run = (credits, globalVars) => expandCredits(credits,
    // eslint-disable-next-line no-new-func
    (c) => new Function('globalVars', `return !!(${c});`)(globalVars)).map((l) => l.text);

test('both ending events carry the same block', () => {
    assert.equal(blocks.length, 2);
    assert.deepEqual(blocks[0], blocks[1]);
});

test('nothing earned: no header and no lines', () => {
    const unset = { lodge_se_bag: false, lodge_se_pin: false, lodge_vestry_print: '', lodge_siobhan_clone_done: false,
        pq_ded_l_steward_handed: false };
    assert.deepEqual(run([...blocks[0], ...gwen], unset), []);
    assert.deepEqual(run([...blocks[0], ...gwen], {}), []);
});

test('only the earned lines, in order', () => {
    const got = run(blocks[0], { lodge_se_bag: true, lodge_vestry_print: 'lodge_print_b' });
    assert.equal(got.length, 3);
    assert.equal(got[0], 'WHAT YOU USED');
    assert.match(got[1], /^You opened a member's bag/);
    assert.match(got[2], /^You lifted a print/);
    assert.equal(run(blocks[0], { lodge_se_pin: true, lodge_siobhan_clone_done: true }).length, 3);
});

test('Gwen shows without the section when only the errand was done', () => {
    assert.equal(gwen.length, 1);
    const got = run([...blocks[0], ...gwen], { pq_ded_l_steward_handed: true });
    assert.equal(got.length, 1);
    assert.match(got[0], /^Gwen's desk PC is still signed in/);
});

// The task "Accuse everyone in on it, and no innocent" completes only when nothing counts as a mistake; the grade is read
// off the scenario's own table so the two cannot drift apart.
const missed = [...raw.matchAll(/\{ "text": "Missed: accuse everyone in on it[^\n]*?\}/g)].map((m) => JSON.parse(m[0]));
const grades = JSON.parse(raw.match(/"grades": (\[[^\]]*\])/)[1]);
const fedAt = Number(raw.match(/"fedAt": (\d+)/)[1]);
const gradeFor = (mistakes) => (mistakes >= fedAt ? 'fed' : grades.find((g) => g.max >= mistakes).id);
const MISSED = 'Missed: accuse everyone in on it, and no innocent.';

test('both endings say the accusation task was missed, and only when it was', () => {
    assert.equal(missed.length, 2);
    const shown = (mistakes) => missed.map((l) => run([l], { lodge_grade: gradeFor(mistakes) }));
    assert.deepEqual(shown(3), [[MISSED], [MISSED]], 'accused nobody: three cultists still standing');
    assert.deepEqual(shown(1), [[MISSED], [MISSED]], 'every cultist and one innocent');
    assert.deepEqual(shown(fedAt), [[MISSED], [MISSED]], 'the lost ending');
    assert.deepEqual(shown(0), [[], []], 'every cultist and no innocent');
});
