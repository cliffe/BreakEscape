// m10 leg-2 minors (item 10): every player choice that starts a fight says so in its own text,
// as m04 does (test/js/m04-blind-fixes.test.mjs, "(Fight him.)"). Choice text is not voiced.
// Reads the ink source: a choice whose body carries #hostile: or goes -> fight must end "(Fight him.)",
// "(Fight her.)" or "(Fight them.)". The calm options (talk past, Back off, Wave the team up) must not.
// Run with: node --test test/js/m10-hostile-choice-cues.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const ink = (n) => readFileSync(join(here, `../../scenarios/m10_full_disclosure/ink/m10_${n}.ink`), 'utf8').split('\n');

// Choices as { knot, label, body } for top-level "+" choices.
function choices(lines) {
    const out = [];
    let knot = '';
    let cur = null;
    for (const line of lines) {
        const k = line.match(/^===\s*(\w+)/);
        if (k) { knot = k[1]; cur = null; continue; }
        const c = line.match(/^\+\s*(?:\{[^}]*\}\s*)?\[(.*)\]\s*$/);
        if (c) { cur = { knot, label: c[1], body: '' }; out.push(cur); continue; }
        if (/^\S/.test(line) && !/^\s/.test(line)) cur = null; // top-level text ends a choice body
        if (cur) cur.body += line + '\n';
    }
    return out;
}
const startsFight = (c) => c.knot !== 'fight' && /#hostile:|->\s*fight\b/.test(c.body);

test('guards: every choice that starts a fight ends with a Fight cue; no calm choice does', () => {
    const cs = choices(ink('guards'));
    const fights = cs.filter(startsFight);
    assert.ok(fights.length >= 15, `found ${fights.length} fight choices`);
    for (const c of fights) assert.match(c.label, /\(Fight (him|her|them)\.\)$/, `${c.knot}: ${c.label}`);
    for (const c of cs.filter((x) => !startsFight(x))) assert.ok(!/fight/i.test(c.label), `${c.knot}: ${c.label}`);
});

test('guards: the cue matches the guard (duty_b, hall_b and farah are women)', () => {
    const cs = choices(ink('guards'));
    for (const knot of ['duty_b', 'hall_b_warn', 'hall_b_final', 'hall_b_recalled', 'farah']) {
        for (const c of cs.filter((x) => x.knot === knot && startsFight(x))) assert.match(c.label, /\(Fight her\.\)$/, `${knot}: ${c.label}`);
    }
    for (const knot of ['tunnel', 'kettle', 'duty_warn', 'duty_final', 'workshop', 'hall_a_warn', 'hall_a_final', 'hall_a_recalled', 'monitor']) {
        for (const c of cs.filter((x) => x.knot === knot && startsFight(x))) assert.match(c.label, /\(Fight him\.\)$/, `${knot}: ${c.label}`);
    }
});

test('Fonoti and Voltage: the defiant and the force choices carry the cue; the talking ones do not', () => {
    const f = choices(ink('fonoti')).filter((c) => c.knot === 'challenge');
    assert.match(f.find((c) => /answer to you/.test(c.label)).label, /\(Fight him\.\)$/);
    assert.ok(!/fight/i.test(f.find((c) => /Shift change/.test(c.label)).label));
    const v = choices(ink('voltage')).filter(startsFight);
    assert.equal(v.length, 1);
    assert.match(v[0].label, /^Step away from the board\. Now\. \(Fight him\.\)$/);
});

test('Victoria: the failed talk-down is not labelled (it would give the answer away)', () => {
    const c = choices(ink('victoria')).find((x) => /You don't want to do this, Victoria/.test(x.label));
    assert.ok(c && /#hostile:victoria_threat/.test(c.body));
    assert.ok(!/fight/i.test(c.label));
});

// Other m10 leg-2 minors, pinned in the scenario source.
const ERB = readFileSync(join(here, '../../scenarios/m10_full_disclosure/scenario.json.erb'), 'utf8');

test('HaX "Everything below is still open" is once only, not on every reload spawn', () => {
    const line = ERB.split('\n').find((l) => l.includes('Everything below is still open'));
    assert.match(line, /"onceOnly": true/);
    assert.ok(!/"cooldown"/.test(line));
});

test('the decode task closes when the model terminal accepts the password, the last of the pre-W8 appends in HaX\'s list', () => {
    const lines = ERB.split('\n');
    const i = lines.findIndex((l) => l.includes('"item_unlocked"') && l.includes("model_terminal") && l.includes('decode_the_margin'));
    assert.ok(i > 0);
    assert.match(lines[i], /"onceOnly": true/);
    // The W8 (S1w) release-batch mappings were appended after it; decode is the last of the earlier appends.
    const next = lines.slice(i + 1).find((l) => /"eventPattern"/.test(l));
    assert.match(next, /"eventPattern": "global_variable_changed:release_fired"/);
});
