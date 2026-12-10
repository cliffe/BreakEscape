// MISTAKES_COST_INFO_PLAN slice C: the fifteen eh_lodge hearsay items (plan 6.2) as data. Nothing grants them until slice F.
// Slice F will name these ids in the inks; the pinning test for the osint.rb downgrade goes then (see the plan's slice F checklist).
// Run with: bin/test-js test/js/lodge-hearsay-data.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import * as A from './helpers/lodge-route-audit.mjs';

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
const r = spawnSync('ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
    { input: readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
assert.equal(r.status, 0, r.stderr);
const sc = JSON.parse(r.stdout);
const facts = sc.social.intelFacts;
const ix = A.indexScenario(sc);
const items = A.hearsayItems(ix);
const people = Object.fromEntries(sc.social.people.map((p) => [p.id, p]));
const solution = sc.social.deduction.solution;
const guilty = (s) => !!solution[s];

// Plan 6.2: id -> false? (the four lies)
const LIES = {
    lodge_hs_quayle_oduya_own_name: 'lodge_oduya_online',      // H6, a cultist covering a cultist
    lodge_hs_menon_wrona_vestry: 'lodge_wrona_where',          // H8, an honest mistake
    lodge_hs_oduya_hargreaves_deepone: 'lodge_hargreaves_online', // H10, a cultist framing an innocent
    lodge_hs_hargreaves_menon_codex: 'lodge_menon_have_1',     // H13, an honest mistake
};

test('fifteen hearsay items, ids unique, each named lodge_hs_<source>_<subject>_<clue>, none graded', () => {
    assert.equal(items.length, 15);
    assert.equal(new Set(items.map((i) => i.id)).size, 15);
    for (const i of items) {
        assert.match(i.id, /^lodge_hs_[a-z]+_[a-z]+_[a-z_]+$/);
        assert.equal(facts[i.id].deduction, undefined, `${i.id} has no deduction block`);
        assert.equal(sc.globalVariables[`se_intel_${i.id}`], false, `${i.id} has se_intel_ in globalVariables`);
        assert.equal(facts[i.id].subject, i.suspect);
        assert.equal(facts[i.id].source, i.source);
        assert.ok(people[i.source], `${i.id} source is a social.people id`);
        assert.notEqual(i.source, i.suspect, `${i.id}: nobody tells you about themselves`);
    }
    const hs = Object.keys(sc.globalVariables).filter((k) => k.startsWith('se_intel_lodge_hs_'));
    assert.equal(hs.length, 15, 'no stray se_intel_ hearsay globals');
});

test('reported speech: text and label open with the source and a reporting verb, one sentence', () => {
    for (const i of items) {
        const first = people[i.source].name.replace(/^Prof\.\s+/, '').split(' ');
        const names = [first[0], first.slice(0, 2).join(' '), people[i.source].name];
        for (const field of ['text', 'label']) {
            const t = facts[i.id][field];
            assert.ok(names.some((n) => t.startsWith(`${n} says`) || t.startsWith(`Prof. ${n} says`)), `${i.id} ${field}: ${t}`);
            assert.doesNotMatch(t.replace(/Prof\.\s/g, ''), /[.!?]\s+[A-Z]/, `${i.id} ${field} is one sentence`);
        }
    }
});

test('exactly four items are false, found by the evaluator on the full truth; they split two cultists, two innocents', () => {
    const ctx = D.buildContext(ix.cells.map((c) => c.id), ix.ded, ix.facts);
    const lies = items.filter((i) => D.evalRule({ has: i.clue }, i.suspect, ctx) === 'F');
    assert.deepEqual(lies.map((i) => i.id).sort(), Object.keys(LIES).sort());
    const byCamp = lies.map((i) => guilty(i.source));
    assert.equal(byCamp.filter(Boolean).length, 2, 'two lies from cultists');
    assert.equal(byCamp.filter((x) => !x).length, 2, 'two honest errors from innocents');
    // a caught lie is not a guilt tell: each camp also tells true items
    for (const camp of [true, false]) {
        const sayers = items.filter((i) => guilty(i.source) === camp);
        assert.ok(sayers.some((i) => !LIES[i.id]), `the ${camp ? 'cultist' : 'innocent'} camp also says something true`);
    }
    // every true item is T on the full truth
    for (const i of items.filter((i) => !LIES[i.id])) assert.equal(D.evalRule({ has: i.clue }, i.suspect, ctx), 'T', i.id);
    // the lies carry a debrief line; the true items do not
    for (const i of items) assert.equal(!!facts[i.id].debriefText, !!LIES[i.id], i.id);
});

test('each lie\'s debriefText states the true clue of the correcting cell, matching the inks (MCI C R1 M1)', () => {
    const must = {
        lodge_hs_quayle_oduya_own_name: [/DeepOne/, /Delphine posts as DeepOne/],
        lodge_hs_menon_wrona_vestry: [/terrace/, /out on the terrace/],
        lodge_hs_oduya_hargreaves_deepone: [/own name/, /Delphine was the one posting as DeepOne, on Ravi's login/],
        lodge_hs_hargreaves_menon_codex: [/doesn't/, /Mei Lin was mistaken/, /officers' page/],
    };
    for (const [id, pats] of Object.entries(must)) for (const p of pats) assert.match(facts[id].debriefText, p, id);
    assert.doesNotMatch(facts.lodge_hs_oduya_hargreaves_deepone.debriefText, /account was Delphine's own/);
});

test('parity: three items about each suspect, and the four lies are about four different suspects', () => {
    for (const s of ix.ded.suspects) assert.equal(items.filter((i) => i.suspect === s).length, 3, s);
    const subjLies = Object.keys(LIES).map((id) => items.find((i) => i.id === id).suspect);
    assert.equal(new Set(subjLies).size, 4, 'four lies about four different suspects');
});

test('every lie has a talk-free correcting cell, and stays contradicted in the moderate and severe hands', () => {
    const tampers = A.tamperHands(ix);
    const cl = A.closures(ix);
    const hands = [A.makeHand('both', tampers.both, cl.find((c) => c.id === 'all_talk'))];
    for (const c of cl.filter((c) => c.tier === 'pair')) hands.push(A.makeHand('both', tampers.both, c));
    for (const [id, cell] of Object.entries(LIES)) {
        const item = items.find((i) => i.id === id);
        for (const h of hands) {
            const talkFree = A.factOptions(ix, cell, h).filter((o) => o.route.via !== 'npc');
            assert.ok(A.factOptions(ix, cell, h).length > 0 || h.tier !== 'all', `${id}: ${cell} reachable in ${h.id}`);
            const res = A.contradictable(ix, D, item, h);
            assert.ok(res.false && res.ok, `${id} contradictable in ${h.id}`);
            if (h.tier === 'all') assert.ok(talkFree.length > 0, `${id}: ${cell} has a route with no talk in ${h.id}`);
        }
        // the check bites: with nothing reachable the lie is not contradicted
        const ctx0 = D.buildContext([], ix.ded, ix.facts);
        assert.notEqual(D.evalRule({ has: item.clue }, item.suspect, ctx0), 'F', `${id} is not trivially false`);
    }
});

test('H8 and H10 name slice H corrections: the bar receipt and the forum printout are routes on their cells', () => {
    const routes = (cell) => ix.cells.find((c) => c.id === cell).routes.map((r) => r.id);
    assert.ok(routes('lodge_wrona_where').includes('t_lodge_32'), 'bar receipt');
    assert.ok(routes('lodge_hargreaves_online').includes('t_lodge_31'), 'forum printout');
});

// Slice F deletes this test and the osint.rb downgrade it pins (MISTAKES_COST_INFO_PLAN slice F checklist).
test('hearsay grants are only the F slices already built (F1: Quayle H6, Hargreaves H12 and H13; F2: Menon H7 and H8, Oduya H9 and H10); slice F3 restores all-fifteen-or-none', () => {
    const ids = items.map((i) => i.id);
    const inkDir = join(root, 'scenarios/eh_lodge/ink');
    // only `#grant_fact:<id>` tags in the ink source count (a VAR declaration or compiled json does not); data grants are grant_fact actions
    const granted = new Set();
    for (const f of readdirSync(inkDir).filter((f) => /\.ink$/.test(f))) {
        for (const m of readFileSync(join(inkDir, f), 'utf8').matchAll(/#grant_fact:(lodge_hs_\w+)/g)) granted.add(m[1]);
    }
    const dataGrants = JSON.stringify({ triggers: sc.triggers, rooms: sc.rooms, mappings: sc.eventMappings });
    for (const m of dataGrants.matchAll(/"fact":\s*"(lodge_hs_\w+)"/g)) granted.add(m[1]);
    for (const id of granted) assert.ok(ids.includes(id), `${id} is not a hearsay item`);
    // Exactly the F slices built so far (F1 and F2: H6 to H10, H12, H13). Extend this set as F3 lands; F3 makes it all fifteen.
    const BUILT = ['lodge_hs_hargreaves_menon_codex', 'lodge_hs_hargreaves_menon_deepone', 'lodge_hs_menon_wrona_flask', 'lodge_hs_menon_wrona_vestry', 'lodge_hs_oduya_hargreaves_codex', 'lodge_hs_oduya_hargreaves_deepone', 'lodge_hs_quayle_oduya_own_name'];
    assert.deepEqual([...granted].sort(), BUILT, 'hearsay granted must equal the built F slices exactly');
});

test('pinning the osint.rb downgrade: ungranted eh_lodge hearsay warns, never errors (slice F reverts the downgrade and deletes this)', () => {
    const rb = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      j = JSON.parse(STDIN.read)
      one = ->(doc) { ValidateSocial.check(doc, repo_root: ${JSON.stringify(root)}, valid_item_types: nil, scenario_dir: ${JSON.stringify(join(root, 'scenarios/eh_lodge'))}) }
      plain = Marshal.load(Marshal.dump(j))
      plain['social']['intelFacts']['lodge_hs_kwame_quayle_tattoo'].delete('hearsay')
      puts JSON.generate([one.(j), one.(plain)])`;
    const v = spawnSync('ruby', ['-e', rb], { input: r.stdout, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    assert.equal(v.status, 0, v.stderr);
    const [issues, plainIssues] = JSON.parse(v.stdout.trim().split('\n').pop());
    const isErr = (i) => i.startsWith('\u274c');
    const hs = (i) => i.includes('lodge_hs_');
    assert.equal(issues.filter((i) => hs(i) && i.includes('hearsay that nothing grants yet') && !isErr(i)).length, 15, 'fifteen warnings');
    assert.deepEqual(issues.filter((i) => hs(i) && isErr(i)), [], 'no hearsay error');
    assert.deepEqual(issues.filter((i) => i.includes('is granted by nothing')), [], 'no granted-by-nothing error on the scenario');
    // the downgrade is scoped to hearsay: the same fact without its hearsay block is still an error
    assert.ok(plainIssues.some((i) => isErr(i) && i.includes("'lodge_hs_kwame_quayle_tattoo' is granted by nothing")), 'a plain ungranted fact still errors');
});

test('the old truth rule is reworded in the lodge ink headers: confirmed sources and the narrator only', () => {
    const inkDir = join(root, 'scenarios/eh_lodge/ink');
    for (const f of readdirSync(inkDir).filter((f) => /^ded_l_.*\.ink$/.test(f))) {
        const src = readFileSync(join(inkDir, f), 'utf8');
        if (!/Truth rule/.test(src)) continue;
        assert.match(src, /Truth rule \(S12 as amended by MISTAKES_COST_INFO_PLAN 6\.1\): no confirmed source and no narrator line states anything false; hearsay is reported speech and may be false\./, f);
    }
});

test('D2: no lie is corrected only from its own speaker\'s container (a caught lie is not a guilt tell)', () => {
    // Explicit liar -> that liar's own bag (a container id, not a substring match).
    const LIAR = { lodge_hs_quayle_oduya_own_name: 'lodge_quayle_handbag', lodge_hs_menon_wrona_vestry: 'lodge_menon_bag',
        lodge_hs_oduya_hargreaves_deepone: 'lodge_oduya_briefcase', lodge_hs_hargreaves_menon_codex: 'lodge_hargreaves_tote' };
    for (const [id, cont] of Object.entries(LIAR)) assert.ok(ix.containers.has(cont), `${id}: container ${cont} exists`);
    const tampers = A.tamperHands(ix);
    const severe = A.makeHand('both', tampers.both, A.closures(ix).find((c) => c.id === 'all_talk'));
    for (const [id, cell] of Object.entries(LIES)) {
        const ownedByLiar = (route) => {
            if (route.via !== 'trigger') return false;
            const t = ix.triggers.get(route.id);
            const c = t && t.where && t.where.itemId ? ix.containers.get(t.where.itemId) : null;
            return !!c && c.obj === LIAR[id];
        };
        const others = A.factOptions(ix, cell, severe).filter((o) => o.route.via !== 'npc' && !ownedByLiar(o.route));
        assert.ok(others.length > 0, `${id}: ${cell} has a talk-free route outside ${LIAR[id]} (severe hand)`);
    }
});
