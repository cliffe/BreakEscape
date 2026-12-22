// m03's carried-over recap of m02 (HaX, st_catherines_connection) must state the same
// death counts as m02's credits, in the order m02's debrief uses, with each line's
// route-specific claims pinned against m02's own text. Reads files only.
// Run with: node test/js/m02-carryover-counts.test.mjs
// Override inputs (to run against mutated copies): M02_SCENARIO, M02_DEBRIEF, M03_BRIEFING.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (env, rel) => readFileSync(process.env[env] || join(root, rel), 'utf8');
const m02 = read('M02_SCENARIO', 'scenarios/m02_ransomed_trust/scenario.json.erb');
const debrief = read('M02_DEBRIEF', 'scenarios/m02_ransomed_trust/ink/m02_closing_debrief.ink');
const m03 = read('M03_BRIEFING', 'scenarios/m03_ghost_in_the_machine/ink/m03_opening_briefing.ink');

const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };

// m02's credits: { n, cond } for each PATIENT DEATHS entry.
const credits = [...m02.matchAll(/"text": "PATIENT DEATHS: (\d+) \([^"]*"[^\n]*?"condition": "([^"]*)"/g)]
    .map((m) => ({ n: Number(m[1]), cond: m[2] }));

// m03's recap lines by flag, in knot order. The slice ends at the next knot header.
const start = m03.indexOf('=== st_catherines_connection ===');
assert.ok(start >= 0, 'knot missing');
const rest = m03.slice(start + 10);
const end = rest.search(/\n===/);
const knot = end < 0 ? rest : rest.slice(0, end);
const order = [];
const recap = {};
for (const m of knot.matchAll(/^- (m02_\w+):\n\s+Agent HaX: (.*)$/gm)) { order.push(m[1]); recap[m[1]] = m[2]; }

// The figure a line states: "One died", "at least three died", "at least four people died".
function stated(line) {
    const m = line.match(/(at least )?\b(one|two|three|four|five|six)\b( people)? died/i);
    assert.ok(m, `no death count in: ${line}`);
    return { n: WORDS[m[2].toLowerCase()], atLeast: !!m[1] };
}

test('credits parse', () => {
    assert.equal(credits.length, 6);
});

test('branch order matches m02 patient_outcomes (paid, keys, combined, bagged, completed)', () => {
    assert.deepEqual(order, [
        'm02_paid_ransom', 'm02_ghost_keys_used', 'm02_ward_recovering',
        'm02_bed4_manually_stabilised', 'm02_completed',
    ]);
    // m02's debrief tests paid, then keys, then the combined route, then the offline outcomes.
    const d = debrief.slice(debrief.indexOf('=== patient_outcomes ==='));
    const pos = [/paid_ransom/, /ghost_keys_used/, /ward_recovering/, /bed4_manually_stabilised/].map((re) => d.search(re));
    assert.ok(pos.every((p) => p >= 0), `debrief flags missing: ${pos}`);
    assert.deepEqual([...pos].sort((a, b) => a - b), pos, 'm02 debrief order changed');
});

test('each line opens with its own route', () => {
    assert.match(recap.m02_paid_ransom, /^You paid the ransom/);
    assert.match(recap.m02_ghost_keys_used, /^You took Ghost's keys/);
    assert.match(recap.m02_ward_recovering, /^You ran the combined restore/);
    assert.match(recap.m02_bed4_manually_stabilised, /^You restored from the offline keys and bagged Mr Pryce/);
    assert.match(recap.m02_completed, /^You restored from the offline keys\.(?!.*bagged)/);
});

test('paid and Ghost-keys routes match the credits figure', () => {
    const c = credits.find((e) => e.cond === 'globalVars.ghost_keys_used || globalVars.paid_ransom');
    assert.ok(c);
    assert.deepEqual(stated(recap.m02_paid_ransom), { n: c.n, atLeast: false });
    assert.deepEqual(stated(recap.m02_ghost_keys_used), { n: c.n, atLeast: false });
});

test('"inside the hour" is claimed only where m02 says it', () => {
    assert.match(recap.m02_paid_ransom, /inside the hour/);
    assert.match(recap.m02_ghost_keys_used, /inside the hour/);
    assert.match(debrief, /Dr Kim paid, on your word\. Monitoring was back inside the hour/);
    assert.match(debrief, /Ghost's keys\. The wards were back inside the hour/);
    for (const k of ['m02_ward_recovering', 'm02_bed4_manually_stabilised', 'm02_completed']) {
        assert.doesNotMatch(recap[k], /inside the hour/);
    }
});

test('combined restore matches the credits figure and "both critical"', () => {
    const c = credits.find((e) => e.cond.startsWith('globalVars.ward_recovering && !globalVars.paid_ransom'));
    assert.ok(c);
    assert.deepEqual(stated(recap.m02_ward_recovering), { n: c.n, atLeast: false });
    assert.match(recap.m02_ward_recovering, /both critical before it started/);
    assert.match(debrief, /Two died, both of them critical long before/);
    assert.match(recap.m02_ward_recovering, /paid Ghost nothing/);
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

test('offline recap hours match m02 (scenario message and debrief)', () => {
    const a = m02.match(/restore without paying, and it's slow: (\w+) hours/);
    const b = debrief.match(/Offline keys alone took (\w+) hours/);
    assert.ok(a && b, 'm02 hours text not found');
    const hours = WORDS[a[1].toLowerCase()];
    assert.ok(hours, a[1]);
    assert.equal(WORDS[b[1].toLowerCase()], hours, 'm02 scenario and debrief disagree');
    for (const k of ['m02_bed4_manually_stabilised', 'm02_completed']) {
        const m = recap[k].match(/\b(\w+) (?:more )?hours/);
        assert.ok(m && WORDS[m[1].toLowerCase()] === hours, recap[k]);
    }
});
