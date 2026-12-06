// m03's carried-over recap of m02 (HaX, st_catherines_connection) must state the same
// death counts as m02's credits. Reads both files; no engine imports.
// Run with: node test/js/m02-carryover-counts.test.mjs

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const m02 = readFileSync(join(root, 'scenarios/m02_ransomed_trust/scenario.json.erb'), 'utf8');
const m03 = readFileSync(join(root, 'scenarios/m03_ghost_in_the_machine/ink/m03_opening_briefing.ink'), 'utf8');

const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8 };

// m02's credits: { n, cond } for each PATIENT DEATHS entry.
const credits = [...m02.matchAll(/"text": "PATIENT DEATHS: (\d+) \([^"]*"[^\n]*?"condition": "([^"]*)"/g)]
    .map((m) => ({ n: Number(m[1]), cond: m[2] }));

// m03's recap lines by flag.
const knot = m03.slice(m03.indexOf('=== st_catherines_connection ==='));
const recap = {};
for (const m of knot.matchAll(/^- (m02_\w+):\n\s+Agent HaX: (.*)$/gm)) recap[m[1]] = m[2];

// The figure a line states: "One died", "At least three died", "at least four people died".
function stated(line) {
    const m = line.match(/(at least )?\b(one|two|three|four|five|six)\b( people)? died/i);
    assert.ok(m, `no death count in: ${line}`);
    return { n: WORDS[m[2].toLowerCase()], atLeast: !!m[1] };
}

test('credits parse', () => {
    assert.equal(credits.length, 6);
});

test('paid and Ghost-keys routes match the credits figure', () => {
    const c = credits.find((e) => e.cond === 'globalVars.ghost_keys_used || globalVars.paid_ransom');
    assert.ok(c);
    assert.deepEqual(stated(recap.m02_paid_ransom), { n: c.n, atLeast: false });
    assert.deepEqual(stated(recap.m02_ghost_keys_used), { n: c.n, atLeast: false });
});

test('combined restore matches the credits figure', () => {
    const c = credits.find((e) => e.cond.startsWith('globalVars.ward_recovering && !globalVars.paid_ransom'));
    assert.ok(c);
    assert.deepEqual(stated(recap.m02_ward_recovering), { n: c.n, atLeast: false });
});

test('offline route says "at least" the lowest credits figure, true with or without Mrs Hargreaves', () => {
    const offline = credits.filter((e) => e.cond.startsWith('!globalVars.paid_ransom && !globalVars.ward_recovering'));
    const bagged = offline.filter((e) => /&& globalVars\.bed4_manually_stabilised/.test(e.cond));
    const unbagged = offline.filter((e) => /&& !globalVars\.bed4_manually_stabilised/.test(e.cond));
    assert.equal(bagged.length, 2);
    assert.equal(unbagged.length, 2);
    const baggedLine = stated(recap.m02_bed4_manually_stabilised);
    const unbaggedLine = stated(recap.m02_completed);
    assert.equal(baggedLine.atLeast, true);
    assert.equal(unbaggedLine.atLeast, true);
    assert.equal(baggedLine.n, Math.min(...bagged.map((e) => e.n)));
    assert.equal(unbaggedLine.n, Math.min(...unbagged.map((e) => e.n)));
});

test('offline recap names the hours on paper as m02 does (eight)', () => {
    for (const k of ['m02_bed4_manually_stabilised', 'm02_completed']) {
        const m = recap[k].match(/\b(\w+) hours/);
        assert.ok(m && WORDS[m[1].toLowerCase()] === 8, recap[k]);
    }
    assert.match(m02, /etaHours/);
});
