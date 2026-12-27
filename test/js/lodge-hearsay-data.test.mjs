// PQ 7e: the lodge's hearsay as data. Ten cards in roleSets.hearsay (one per quest-only cell, the same set in every deal), each
// stating the cell's real value or its opposite; the deal picks which (hearsayTrue) and writes the text ending ", I heard.".
// The old fifteen fixed items and their four fixed lies are gone: the truth of a card is dealt now.
// Run with: bin/test-js test/js/lodge-hearsay-data.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import * as A from './helpers/lodge-route-audit.mjs';
import { rubySync } from './helpers/ruby-preload.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'lodge-hearsay-'));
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
const facts = sc.social.intelFacts;
const ix = A.indexScenario(sc);
const items = A.hearsayItems(ix);
const people = Object.fromEntries(sc.social.people.map((p) => [p.id, p]));
const solution = sc.social.deduction.solution;

const rs = sc.social.deduction.roleSets;
const cards = rs.hearsay;
// Two fixed hearsay entries (H2 Kwame, H9 Delphine): base intelFacts with a hearsay block, the same in every deal, not
// cards. Checked apart from the ten dealt cards, never folded into their count.
const FIXED = ['lodge_hs_kwame_wrona_terrace', 'lodge_hs_oduya_hargreaves_codex'];
const questOnly = Object.entries(rs.questOnly).flatMap(([m, slots]) => slots.map((s) => `${m}:${s}`)).sort();

test('ten hearsay cards, ids unique, each named lodge_hs_<source>_<subject>_<clue>, one per quest-only cell', () => {
    assert.equal(cards.length, 10);
    assert.equal(new Set(cards.map((c) => c.id)).size, 10);
    for (const c of cards) {
        assert.match(c.id, /^lodge_hs_[a-z]+_[a-z]+_[a-z_]+$/);
        assert.ok(facts[c.id], `${c.id} has a base intelFact (the deal overwrites its text)`);
        assert.equal(facts[c.id].deduction, undefined, `${c.id} has no deduction block`);
        assert.equal(sc.globalVariables[`se_intel_${c.id}`], false, `${c.id} has se_intel_ in globalVariables`);
        assert.equal(facts[c.id].subject, c.dealFrom.subject);
        assert.ok(people[facts[c.id].source], `${c.id} source is a social.people id`);
        assert.notEqual(facts[c.id].source, c.dealFrom.subject, `${c.id}: nobody tells you about themselves`);
    }
    assert.deepEqual(cards.map((c) => `${c.dealFrom.subject}:${c.dealFrom.slot}`).sort(), questOnly, 'one card on each quest-only cell');
    const hs = Object.keys(sc.globalVariables).filter((k) => k.startsWith('se_intel_lodge_hs_'));
    const cardIds = cards.map((c) => c.id);
    assert.deepEqual(hs.filter((k) => cardIds.includes(k.slice('se_intel_'.length))).length, 10, 'ten dealt cards have se_intel_ globals');
    assert.deepEqual(hs.filter((k) => !cardIds.includes(k.slice('se_intel_'.length))).sort(), FIXED.map((id) => `se_intel_${id}`).sort(),
        'two fixed entries, no stray se_intel_ hearsay globals');
    assert.equal(items.filter((i) => cardIds.includes(i.id)).length, 10, 'every card is a base intelFact with a hearsay block');
    assert.deepEqual(items.filter((i) => !cardIds.includes(i.id)).map((i) => i.id).sort(), [...FIXED].sort(),
        'the only other hearsay intelFacts are the two fixed entries');
    for (const id of FIXED) assert.ok(!cardIds.includes(id), `${id} is fixed, not a dealt card`);
});

test('reported speech: every dealt line, mark and clean, is one plain sentence ending ", I heard."', () => {
    for (const c of cards) {
        for (const kind of ['mark', 'clean']) {
            const t = c.text[kind];
            assert.match(t, /, I heard\.$/, `${c.id} ${kind}: ${t}`);
            assert.equal(t.split(', I heard.').length, 2, `${c.id} ${kind} ends once`);
            assert.doesNotMatch(t.replace(/(Prof|Mr|Ms)\.\s/g, ''), /[.!?]\s+[A-Z]/, `${c.id} ${kind} is one sentence`);
        }
        assert.notEqual(c.text.mark, c.text.clean, `${c.id}: the two wordings differ`);
        assert.ok(c.debriefText && c.debriefText.length > 10, `${c.id}: a debrief line for when the rumour was wrong`);
    }
});

test('the mark and the clean wording of a card do not tell the player which is true (same shape, neither names a tool of the deal)', () => {
    for (const c of cards) {
        for (const kind of ['mark', 'clean']) assert.doesNotMatch(c.text[kind], /\b(lie|lied|false|true|actually|really)\b/i, `${c.id} ${kind}`);
    }
});

test('both said values name the link on a slot M card (who followed it) and neither does on a slot O card', () => {
    for (const c of cards.filter((c) => c.dealFrom.slot === 'M' || c.dealFrom.slot === 'O')) {
        for (const kind of ['mark', 'clean']) {
            const check = c.dealFrom.slot === 'M' ? assert.match : assert.doesNotMatch;
            check(c.said[kind], /\blink\b/, `${c.id} said.${kind}`);
        }
    }
});

test('the dealt case is not in the base data: no solution, no graded hearsay', () => {
    for (const s of Object.values(solution)) assert.equal(s, null);
    for (const i of items) assert.equal(facts[i.id].deduction, undefined, i.id);
});

// Every card is granted by two ink grant tags, one in each branch of its dealt stance VAR ({<saysGlobal>: mark - else:
// clean}), so the line spoken is the side the deal recorded; no tag names a hearsay id the scenario does not have. The stance
// names are ink-only VARs that the engine sets before the first line: never scenario globals (a declared global's false
// default would be synced over the dealt value, and would ship at load). Every grant also sits under a hearsay_dealt gate,
// so with no stance known nothing is spoken or recorded.
test('all ten hearsay cards are granted once per stance, inside a branch on their own ink-only stance VAR, under hearsay_dealt', () => {
    const ids = cards.map((c) => c.id);
    const inkDir = join(root, 'scenarios/eh_lodge/ink');
    const grants = {};
    const declared = {};
    for (const f of readdirSync(inkDir).filter((f) => /\.ink$/.test(f))) {
        const src = readFileSync(join(inkDir, f), 'utf8');
        for (const m of src.matchAll(/^VAR (lodge_hs_mark_\w+|hearsay_dealt) = (\w+)/gm)) (declared[f] = declared[f] || {})[m[1]] = m[2];
        // A stack of multi-line conditionals: each entry holds the branch condition in force.
        const stack = [];
        for (const line of src.replace(/\/\/.*$/gm, '').split('\n')) {
            const open = line.match(/^\s*\{\s*([^{}]*?)\s*:?\s*$/);
            if (open) { stack.push({ cond: open[1] }); continue; }
            const branch = line.match(/^\s*-\s*([^>]*?):\s*$/);
            if (stack.length && branch) {
                const top = stack[stack.length - 1];
                top.cond = branch[1] === 'else' && /^lodge_hs_mark_/.test(top.cond) ? `${top.cond}:clean` : branch[1];
                continue;
            }
            if (stack.length && /^\s*\}\s*$/.test(line)) { stack.pop(); continue; }
            for (const m of line.matchAll(/#grant_fact:(lodge_hs_\w+)/g)) {
                const stance = [...stack].reverse().find((e) => /^lodge_hs_mark_\w+(:clean)?$/.test(e.cond));
                const gated = stack.some((e) => /(^|\band )hearsay_dealt\b/.test(e.cond));
                (grants[m[1]] = grants[m[1]] || []).push({
                    file: f,
                    side: stance ? (stance.cond.endsWith(':clean') ? stance.cond : `${stance.cond}:mark`) : 'none',
                    gated
                });
            }
        }
    }
    // The two fixed entries: one grant each, on no stance (the same line in every deal), not under hearsay_dealt
    for (const id of FIXED) {
        assert.deepEqual((grants[id] || []).map((g) => [g.side, g.gated]), [['none', false]], `${id}: one fixed grant, no stance, no hearsay_dealt gate`);
        delete grants[id];
    }
    for (const id of Object.keys(grants)) assert.ok(ids.includes(id), `${id} is not a hearsay card`);
    assert.deepEqual(Object.keys(grants).sort(), [...ids].sort(), 'every hearsay card is granted');
    for (const c of cards) {
        assert.equal(c.saysGlobal, `lodge_hs_mark_${c.id.replace(/^lodge_hs_/, '')}`, `${c.id}: saysGlobal named after the card`);
        assert.ok(!(c.saysGlobal in sc.globalVariables), `${c.id}: ${c.saysGlobal} is not a scenario global`);
        assert.deepEqual(grants[c.id].map((g) => g.side).sort(), [`${c.saysGlobal}:clean`, `${c.saysGlobal}:mark`], `${c.id}: one line per stance, true = mark`);
        for (const g of grants[c.id]) {
            assert.ok(g.gated, `${c.id} (${g.file}): grant sits under hearsay_dealt`);
            assert.equal(declared[g.file]?.[c.saysGlobal], 'false', `${c.id}: ${g.file} declares VAR ${c.saysGlobal} = false`);
            assert.equal(declared[g.file]?.hearsay_dealt, 'false', `${g.file} declares VAR hearsay_dealt = false`);
        }
    }
    assert.ok(!('hearsay_dealt' in sc.globalVariables), 'hearsay_dealt is not a scenario global');
});

test('an ungranted hearsay fact is a validator error (no hearsay warning or error on the lodge)', () => {
    const rb = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      j = JSON.parse(STDIN.read)
      one = ->(doc) { ValidateSocial.check(doc, repo_root: ${JSON.stringify(root)}, valid_item_types: nil, scenario_dir: ${JSON.stringify(join(root, 'scenarios/eh_lodge'))}) }
      puts JSON.generate(one.(j))`;
    const v = rubySync(['-e', rb], { input: r.stdout, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    assert.equal(v.status, 0, v.stderr);
    const issues = JSON.parse(v.stdout.trim().split('\n').pop());
    assert.deepEqual(issues.filter((i) => i.includes('lodge_hs_')), [], 'no hearsay warning or error');
    assert.deepEqual(issues.filter((i) => i.includes('is granted by nothing')), []);
});

test('the old truth rule is reworded in the lodge ink headers: confirmed sources and the narrator only', () => {
    const inkDir = join(root, 'scenarios/eh_lodge/ink');
    for (const f of readdirSync(inkDir).filter((f) => /^ded_l_.*\.ink$/.test(f))) {
        const src = readFileSync(join(inkDir, f), 'utf8');
        if (!/Truth rule/.test(src)) continue;
        assert.match(src, /Truth rule \(S12 as amended by MISTAKES_COST_INFO_PLAN 6\.1\): no confirmed source and no narrator line states anything false; hearsay is reported speech and may be false\./, f);
    }
});
