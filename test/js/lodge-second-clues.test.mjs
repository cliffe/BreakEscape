// MISTAKES_COST_INFO_PLAN slice D: the second clues (tidemark_degree, restricted_loan) in eh_lodge.
// Half-profile parity, either clue settles the part, 20 cells, the new routes and the closing line.
// Run with: bin/test-js test/js/lodge-second-clues.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'lodge-second-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['systems/social-deduction.js', 'systems/deduction-strings.js', 'utils/global-condition.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
const D = await import(pathToFileURL(join(dir, 'systems/social-deduction.js')).href);
const r = spawnSync('ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
    { input: readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
assert.equal(r.status, 0, r.stderr);
const sc = JSON.parse(r.stdout);
const ded = sc.social.deduction;
const facts = sc.social.intelFacts;
const cells = D.cellsOf(ded, facts);
const cellOf = (s, clue) => cells.filter((c) => c.suspect === `ded_l_${s}` && c.clue === clue).map((c) => c.id);
const profileOf = (id) => ded.profiles.find((p) => p.id === id);

test('20 cells are counted, three of them new', () => {
    assert.equal(cells.length, 20);
    const per = {};
    for (const c of cells) per[c.suspect] = (per[c.suspect] || 0) + (ded.clues[c.clue].slot === 'have' ? 1 : 0);
    assert.deepEqual(
        { quayle: per.ded_l_quayle, menon: per.ded_l_menon, oduya: per.ded_l_oduya, wrona: per.ded_l_wrona, hargreaves: per.ded_l_hargreaves },
        { quayle: 3, menon: 1, oduya: 2, wrona: 2, hargreaves: 2 });
});

test('the clue kinds: both in the have slot, counts match the holders, icons exist', () => {
    const deg = ded.clues.tidemark_degree;
    const loan = ded.clues.restricted_loan;
    assert.equal(deg.slot, 'have');
    assert.equal(loan.slot, 'have');
    assert.equal(deg.count, cellOf('quayle', 'tidemark_degree').length);
    assert.equal(loan.count, cellOf('oduya', 'restricted_loan').length + cellOf('hargreaves', 'restricted_loan').length);
    assert.equal(deg.count, 1);
    assert.equal(loan.count, 2);
    for (const c of [deg, loan]) {
        assert.ok(existsSync(join(root, `public/break_escape/assets/icons/deduction/${c.icon}.png`)), c.icon);
        assert.ok(c.short.length <= 16);
    }
});

test('the profiles take either clue (any profiles) and the key says so', () => {
    assert.deepEqual(profileOf('scribe').rule, { all: [{ has: 'posts_as_deepone' }, { any: [{ has: 'codex_leaf' }, { has: 'restricted_loan' }] }] });
    assert.deepEqual(profileOf('tidemarked').rule, { all: [{ any: [{ has: 'wave_tattoo' }, { has: 'tidemark_degree' }] }, { has: 'at_vestry' }] });
    for (const id of ['scribe', 'tidemarked']) {
        const p = profileOf(id);
        assert.equal(p.parts.items.length, 2);
        assert.match(p.parts.items[1] + p.parts.items[0], /restricted shelf|Tidemark degree/);
        assert.ok(sc.scenario_brief.includes(p.text), `${id}: the brief carries the profile text`);
    }
});

test('either clue settles the part: Quayle is Tidemarked with the tattoo or the degree, Oduya a Scribe with the leaf or the loan', () => {
    const held = (...ids) => ids;
    const where = 'lodge_quayle_where';
    const tattoo = 'lodge_quayle_have_1';
    const degree = 'lodge_quayle_have_3';
    const tide = (h) => D.evaluateSuspect('ded_l_quayle', h, ded, facts).profiles.tidemarked;
    assert.equal(tide(held(where, tattoo)), 'T');
    assert.equal(tide(held(where, degree)), 'T');
    assert.notEqual(tide(held(tattoo)), 'T');
    assert.notEqual(tide(held(degree)), 'T');
    const scribe = (h) => D.evaluateSuspect('ded_l_oduya', h, ded, facts).profiles.scribe;
    assert.equal(scribe(held('lodge_oduya_online', 'lodge_oduya_have_1')), 'T');
    assert.equal(scribe(held('lodge_oduya_online', 'lodge_oduya_have_2')), 'T');
    assert.notEqual(scribe(held('lodge_oduya_have_2')), 'T');
    assert.notEqual(scribe(held('lodge_oduya_online')), 'T');
});

test('half-profile parity: each innocent holds half of a guilty profile, and the new clues keep it', () => {
    const clues = (s) => new Set(cells.filter((c) => c.suspect === `ded_l_${s}`).map((c) => c.clue));
    const truthOf = D.truth(ded, facts);
    assert.deepEqual(['quayle', 'oduya'].map((s) => truthOf[`ded_l_${s}`].status), ['guilty', 'guilty']);
    // Tidemarked: the tattoo half is held by Quayle (guilty, with the vestry) and Wrona (the red herring, on the terrace)
    assert.ok(clues('quayle').has('wave_tattoo') && clues('quayle').has('tidemark_degree') && clues('quayle').has('at_vestry'));
    assert.ok(clues('wrona').has('wave_tattoo') && !clues('wrona').has('at_vestry') && !clues('wrona').has('tidemark_degree'));
    // Scribe: the Codex half is held by Oduya (guilty, posts as DeepOne) and Hargreaves (the red herring, own name)
    assert.ok(clues('oduya').has('posts_as_deepone') && clues('oduya').has('codex_leaf') && clues('oduya').has('restricted_loan'));
    assert.ok(clues('hargreaves').has('codex_leaf') && clues('hargreaves').has('restricted_loan') && !clues('hargreaves').has('posts_as_deepone'));
    // the halves are real halves: Wrona and Hargreaves hold one part of a profile and are still clear
    assert.equal(truthOf.ded_l_wrona.status, 'clear');
    assert.equal(truthOf.ded_l_hargreaves.status, 'clear');
    assert.equal(truthOf.ded_l_menon.status, 'clear');
    // every guilty profile is satisfiable and no guilty set is decided by the new clue alone
    for (const id of ['scribe', 'tidemarked']) assert.ok(D.profileSatisfiable(profileOf(id), ded, facts), id);
});

test('routes: the member file, the register in a locked drawer and the slip in Hargreaves\'s tote', () => {
    const rooms = sc.rooms;
    const find = (id) => { for (const rm of Object.values(rooms)) for (const o of rm.objects || []) { if (o.id === id) return o; for (const c of o.contents || []) if (c.id === id) return { ...c, parent: o }; } return null; };
    const file = find('lodge_item_36');
    assert.equal(file.parent.id, 'lodge_siobhan_pc');
    assert.match(file.text, /Tidemark degree/);
    const reg = find('lodge_item_37');
    assert.equal(reg.parent.id, 'lodge_library_drawer');
    assert.equal(reg.parent.locked, true);
    assert.match(reg.text, /Hargreaves/);
    assert.match(reg.text, /Oduya/);
    const slip = find('lodge_item_38');
    assert.equal(slip.parent.id, 'lodge_hargreaves_tote');
    assert.match(slip.text, /Issued next to: D\. Oduya, 12 Nov/);
    const grants = (item) => sc.triggers.filter((t) => t.where && t.where.itemId === item).flatMap((t) => t.actions.map((a) => a.fact)).sort();
    assert.deepEqual(grants('lodge_item_36'), ['lodge_quayle_have_3']);
    assert.deepEqual(grants('lodge_item_37'), ['lodge_hargreaves_have_2', 'lodge_oduya_have_2']);
    assert.deepEqual(grants('lodge_item_38'), ['lodge_hargreaves_have_2', 'lodge_oduya_have_2']);
    for (const f of ['lodge_quayle_have_3', 'lodge_oduya_have_2', 'lodge_hargreaves_have_2']) assert.equal(sc.globalVariables[`se_intel_${f}`], false, f);
});

test('the closing line names the new clues, and the tamper list is unchanged', () => {
    assert.match(ded.debrief.closingLine, /degree/);
    assert.match(ded.debrief.closingLine, /loan/);
    const tamper = sc.triggers.find((t) => t.id === 't_lodge_word_out').actions.find((a) => a.type === 'deduction_tamper');
    assert.equal(tamper.facts.length, 4);
});
