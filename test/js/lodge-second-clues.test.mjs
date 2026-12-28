// What is left of the old second-clue slice under the topic clues: 25 cells, the gone clue kinds, the three profile
// lines, the Hargreaves loan slip, the closing line and the word-out actions.
// Run with: bin/test-js test/js/lodge-second-clues.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const r = rubySync(['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
    { input: readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
assert.equal(r.status, 0, r.stderr);
const sc = JSON.parse(r.stdout);
const ded = sc.social.deduction;
const facts = sc.social.intelFacts;
test('25 dealt cells: five per member, one per topic slot, every one an intel fact with a deduction block', () => {
    const ids = Object.keys(facts).filter((id) => id.startsWith('tc_ded_l_'));
    assert.equal(ids.length, 25);
    for (const m of ['quayle', 'menon', 'oduya', 'wrona', 'hargreaves']) {
        for (const t of ['location_0', 'interests_0', 'interests_1', 'belongings_0', 'belongings_1']) assert.ok(facts[`tc_ded_l_${m}_${t}`]?.deduction, `${m} ${t}`);
    }
});

test('the old second clues are gone, as clue kinds and as facts', () => {
    for (const k of ['tidemark_degree', 'restricted_loan', 'wave_tattoo', 'codex_leaf']) assert.equal(ded.clues?.[k], undefined, k);
    for (const id of ['lodge_quayle_have_3', 'lodge_oduya_have_2', 'lodge_hargreaves_have_2']) assert.equal(facts[id], undefined, id);
});

test('the profile is three lines, each with a rule and its text in the scenario', () => {
    assert.deepEqual(ded.profiles.map((p) => p.id), ['line1', 'line2', 'line3']);
    for (const p of ded.profiles) {
        assert.equal(Object.keys(p.rule).length, 1, p.id);
        assert.ok(p.text && JSON.stringify(sc).includes(JSON.stringify(p.text).slice(1, -1)), `${p.id}: text`);
    }
});

test('routes: the register grants nothing; the loan slip in Hargreaves\'s tote is a second route on her bag cell', () => {
    const find = (id) => { for (const rm of Object.values(sc.rooms)) for (const o of rm.objects || []) { if (o.id === id) return o; for (const c of o.contents || []) if (c.id === id) return { ...c, parent: o }; } return null; };
    const reg = find('lodge_item_37');
    assert.equal(reg.parent.id, 'lodge_library_drawer');
    assert.equal(reg.parent.locked, true);
    assert.match(reg.text, /Hargreaves/);
    const slip = find('lodge_item_38');
    assert.equal(slip.parent.id, 'lodge_hargreaves_tote');
    assert.match(slip.text, /Hargreaves/);
    const grants = (item) => sc.triggers.filter((t) => t.where && t.where.itemId === item).flatMap((t) => t.actions.map((a) => a.fact)).sort();
    assert.deepEqual(grants('lodge_item_37'), []);
    assert.deepEqual(grants('lodge_item_38'), ['lodge_hargreaves_b']);
});

test('the closing line is short and names no old mark; word out tampers with nothing', () => {
    const line = ded.debrief.closingLine;
    assert.ok(line.length <= 80, line);
    assert.doesNotMatch(line, /handle|degree|leaf|loan|tattoo|ring|flask|keys/i);
    assert.match(line, /Two signs/);
    // PQ 7e: word_out no longer tampers with facts; it is a hint and a doom source.
    const out = sc.triggers.find((t) => t.id === 't_lodge_word_out');
    assert.deepEqual(out.actions.map((a) => a.type), ['hint', 'doom_add']);
});
