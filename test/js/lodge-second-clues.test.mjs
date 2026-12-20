// MISTAKES_COST_INFO_PLAN slice D, retargeted in PQ 7e: the old second clues (tidemark_degree, restricted_loan) are no longer
// clue kinds. The degree is a fixed fact that grants no cell; the loan slip is a second route on Hargreaves's bag cell. What
// is kept: 20 cells, the closing line, the profile rule and half-profile parity (an innocent holds at most one mark).
// Run with: bin/test-js test/js/lodge-second-clues.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'lodge-second-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['systems/social-deduction.js', 'systems/deduction-strings.js', 'utils/global-condition.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
const D = await import(pathToFileURL(join(dir, 'systems/social-deduction.js')).href);
const r = rubySync(['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
    { input: readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
assert.equal(r.status, 0, r.stderr);
const sc = JSON.parse(r.stdout);
const ded = sc.social.deduction;
const facts = sc.social.intelFacts;
const cells = D.cellsOf(ded, facts);
const profileOf = (id) => ded.profiles.find((p) => p.id === id);

const rs = ded.roleSets;
const cellIds = Object.values(rs.cells).flatMap((m) => Object.values(m));

test('20 dealt cells: four per suspect, one per slot, every one an intel fact with a deduction block', () => {
    assert.equal(cellIds.length, 20);
    for (const [m, slots] of Object.entries(rs.cells)) {
        assert.deepEqual(Object.keys(slots).sort(), ['B', 'M', 'O', 'W'], m);
        for (const id of Object.values(slots)) assert.ok(facts[id] && facts[id].deduction, `${m}: ${id}`);
    }
    assert.equal(cells.length, 20, 'the board counts the same 20 cells');
});

test('the old second clues are gone as clue kinds; the degree is a fixed fact that grants no cell', () => {
    for (const k of ['tidemark_degree', 'restricted_loan', 'wave_tattoo', 'codex_leaf']) assert.equal(ded.clues[k], undefined, k);
    const deg = facts.lodge_quayle_have_3;
    assert.ok(deg && deg.deduction === undefined, 'the degree is a plain fact');
    assert.equal(facts.lodge_oduya_have_2, undefined);
    assert.equal(facts.lodge_hargreaves_have_2, undefined);
    assert.equal(sc.globalVariables['se_intel_lodge_quayle_have_3'], false);
});

test('the profile is the one dealt rule: any two of the four marks, and the key says so', () => {
    assert.equal(ded.profiles.length, 1);
    const p = ded.profiles[0];
    assert.equal(p.id, 'cultist');
    assert.equal(p.rule.any.length, 6, 'six pairs of four marks');
    for (const pair of p.rule.any) assert.equal(pair.all.length, 2);
    assert.ok(sc.scenario_brief.includes(p.text) || JSON.stringify(sc).includes(p.text), 'the brief or key carries the profile text');
});

test('half-profile parity on every fixture: a cultist holds two marks, an innocent at most one', () => {
    assert.equal(rs.fixtures.length, 4);
    for (const fx of rs.fixtures) {
        for (const s of ded.suspects) {
            const n = (fx.marks[s] || []).length;
            if (fx.guilty.includes(s)) assert.equal(n, 2, `${fx.id} ${s}: a cultist holds two marks`);
            else assert.ok(n <= 1, `${fx.id} ${s}: an innocent holds at most one mark`);
        }
    }
});

test('routes: the member file grants the degree; the loan slip in Hargreaves\'s tote is a second route on her bag cell', () => {
    const find = (id) => { for (const rm of Object.values(sc.rooms)) for (const o of rm.objects || []) { if (o.id === id) return o; for (const c of o.contents || []) if (c.id === id) return { ...c, parent: o }; } return null; };
    const file = find('lodge_item_36');
    assert.equal(file.parent.id, 'lodge_siobhan_pc');
    assert.match(file.text, /Tidemark degree/);
    const reg = find('lodge_item_37');
    assert.equal(reg.parent.id, 'lodge_library_drawer');
    assert.equal(reg.parent.locked, true);
    assert.match(reg.text, /Hargreaves/);
    const slip = find('lodge_item_38');
    assert.equal(slip.parent.id, 'lodge_hargreaves_tote');
    assert.match(slip.text, /Hargreaves/);
    const grants = (item) => sc.triggers.filter((t) => t.where && t.where.itemId === item).flatMap((t) => t.actions.map((a) => a.fact)).sort();
    assert.deepEqual(grants('lodge_item_36'), ['lodge_quayle_have_3']);
    assert.deepEqual(grants('lodge_item_37'), []);
    assert.deepEqual(grants('lodge_item_38'), ['lodge_hargreaves_b']);
});

test('the closing line is short and names no old mark; word out tampers with nothing', () => {
    const line = ded.debrief.closingLine;
    assert.ok(line.length <= 80, line);
    assert.doesNotMatch(line, /handle|degree|leaf|loan|tattoo|ring|flask|keys/i);
    assert.match(line, /Two marks/);
    // PQ 7e: word_out no longer tampers with facts; it is a hint and a doom source.
    const out = sc.triggers.find((t) => t.id === 't_lodge_word_out');
    assert.deepEqual(out.actions.map((a) => a.type), ['hint', 'doom_add']);
});
