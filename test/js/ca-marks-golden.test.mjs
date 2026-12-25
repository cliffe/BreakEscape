// Cyber Aware marks, pinned: every item x answer x tick pattern of the listed scenarios, scored by
// the real scoreTriage on the scenario data. A golden file per episode scenario in fixtures/ca-marks/,
// and one per check form, which both scenarios holding that form must match.
// Each answer reads "none right right+1wrong every-chip", "!" meaning a critical miss, "-" meaning
// the card has no wrong chip to add. A call with call-back numbers has one "ring:<id>" answer per
// number, rung first. Every set in a listed scenario must also be on choiceBands + falseClaimsCost.
// Add a scenario to the lists below, or accept a deliberate change of marks, with:
//   UPDATE_CA_MARKS=1 node test/js/ca-marks-golden.test.mjs    (prints each changed mark, old -> new)
// Run with: node test/js/ca-marks-golden.test.mjs
import { readFileSync, writeFileSync, mkdtempSync, cpSync, existsSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';

// THE SCENARIO LIST. A later episode goes in EPISODES.
const EPISODES = [
    'ca01_invoice_fraud', 'ca02_cv_lures', 'ca03_helpdesk_reset', 'ca04_exec_whaling', 'ca05_signin_pages',
    'ca06_texts_and_qr', 'ca07_voice_ceo', 'ca08_after_the_click', 'ca09_passwords', 'ca10_downloads_and_fake_checks',
    'ca11_misdirected_data', 'ca12_visitor_tailgater', 'ca13_ai_assistant', 'ca14_social_media', 'ca15_shadow_it', 'ca16_insider_risk',
    'ca18_credential_attacks_at_scale', 'ca19_malware_and_updates', 'ca20_remote_and_mobile_working'
];
const CHECK_TOPICS = ['data_conduct', 'executive', 'finance', 'general_v2', 'helpdesk', 'hr', 'mobile'];
const OTHERS = ['ca17_acceptable_use_defend', 'ca_annual_2027_defend']; // ca17 has no attack side

// Golden file name -> the scenarios that must match it. Form a is the start check of the "ab" order
// and the end check of the "ba" order; form b is the other two.
const GOLDEN = Object.fromEntries([
    ...[...EPISODES.flatMap((n) => [n, `${n}_defend`]), ...OTHERS].map((n) => [n, [n]]),
    ...CHECK_TOPICS.flatMap((t) => [
        [`${t}_form_a`, [`ca_pre_${t}_ab`, `ca_post_${t}_ba`]],
        [`${t}_form_b`, [`ca_pre_${t}_ba`, `ca_post_${t}_ab`]]
    ])
]);
const goldenOf = (name) => Object.keys(GOLDEN).find((g) => GOLDEN[g].includes(name));

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const goldenPath = (name) => join(here, 'fixtures/ca-marks', `${name}.json`);
const update = process.env.UPDATE_CA_MARKS === '1';

// The engine modules are ES modules in .js files: run them from a copy marked as such.
const dir = mkdtempSync(join(tmpdir(), 'ca-marks-golden-'));
after(() => rmSync(dir, { recursive: true, force: true }));
cpSync(join(root, 'public/break_escape/js'), dir, { recursive: true });
writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
const load = (rel) => import(pathToFileURL(join(dir, rel)).href);
const { scoreTriage } = await load('minigames/inbox-triage/triage-scoring.js');
const { chipIdsFor } = await load('minigames/inbox-triage/triage-flags.js');
const { episodeDefendSet } = await load('minigames/episode-runner/role-swap.js');

const scenario = (name) => JSON.parse(readFileSync(join(root, 'scenarios', name, 'scenario.json.erb'), 'utf8'));

// The sets as played: the defend set has its calls merged in.
function setsOf({ social }) {
    const episode = social.awarenessEpisode;
    return (social.triageSets || []).map((s) => (s.id === episode?.defend?.setId ? episodeDefendSet(episode, social) : s));
}

function answersFor(set, m) {
    const kind = m.kind || 'email';
    const plain = (...verdicts) => verdicts.map((v) => [v, { verdict: v }]);
    if (kind === 'choice') return m.choice.options.map((o) => [`choice:${o.id}`, { verdict: o.verdict }]);
    if (kind === 'push') return plain('trust', 'report', 'delete');
    if (kind === 'call') {
        const rings = (m.callback?.options || []).map((o) => [`ring:${o.id}`, { verdict: 'verify', rang: [o.id] }]);
        return [...plain('trust', 'report', 'delete'), ...(rings.length ? rings : plain('verify'))];
    }
    return plain('trust', 'report', 'delete', ...(set.verifyVerdict ? ['verify'] : []));
}

function tickPatterns(set, m) {
    const right = [...new Set(m.truth?.flags || [])];
    const accepted = [...right, ...(m.truth?.flagAlternatives || []).flat()];
    const chips = chipIdsFor(set, m.kind || 'email', m, {});
    const wrong = chips.find((c) => !accepted.includes(c));
    return [[], right, wrong ? [...right, wrong] : null, chips];
}

// { "set/item": { answer: "n r w e" } }
function marksOf(data) {
    const out = {};
    for (const set of setsOf(data)) {
        for (const m of set.messages) {
            const item = {};
            for (const [label, answer] of answersFor(set, m)) {
                item[label] = tickPatterns(set, m).map((flags) => {
                    if (!flags) return '-';
                    const per = scoreTriage({
                        messages: [m], answers: [{ id: m.id, ...answer, flags }],
                        profile: set.scoringProfile || 'awareness', scoring: set.scoring || null, bands: set.bands
                    }).perMessage[0];
                    return `${per.score}${per.critical ? '!' : ''}`;
                }).join(' ');
            }
            out[`${set.id}/${m.id}`] = item;
        }
    }
    return out;
}

const offSwitch = (data) => setsOf(data)
    .filter((s) => s.scoring?.choiceBands !== true || s.scoring?.falseClaimsCost !== true)
    .map((s) => s.id);

const PATTERNS = ['no ticks', 'right ticks', 'right + 1 wrong', 'every chip'];
function changes(golden, now) {
    const out = [];
    for (const item of new Set([...Object.keys(golden), ...Object.keys(now)])) {
        const was = golden[item] || {};
        const is = now[item] || {};
        for (const answer of new Set([...Object.keys(was), ...Object.keys(is)])) {
            const a = was[answer]?.split(' ') || [];
            const b = is[answer]?.split(' ') || [];
            PATTERNS.forEach((p, i) => {
                if (a[i] !== b[i]) out.push(`${item} ${answer}, ${p}: ${a[i] ?? '(none)'} -> ${b[i] ?? '(gone)'}`);
            });
        }
    }
    return out;
}

const readGolden = (name) => (existsSync(goldenPath(name)) ? JSON.parse(readFileSync(goldenPath(name), 'utf8')) : {});
const serialise = (marks) => `{\n${Object.entries(marks).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n}\n`;

for (const [golden, names] of Object.entries(GOLDEN)) {
    for (const name of names) {
        test(`${name}: every set is on choiceBands and falseClaimsCost`, () => {
            assert.deepEqual(offSwitch(scenario(name)), []);
        });
    }
    test(`${names.join(' and ')}: marks match the golden file`, () => {
        const marks = names.map((name) => [name, marksOf(scenario(name))]);
        if (update) {
            // One file for both: never write it while the two scenarios disagree.
            const [[first, now], ...rest] = marks;
            for (const [name, other] of rest) {
                const apart = changes(now, other);
                assert.equal(apart.length, 0, `${name} differs from ${first}, ${golden}.json not written:\n${apart.join('\n')}`);
            }
            const diff = changes(readGolden(golden), now);
            if (diff.length) {
                console.log(`${golden}: ${diff.length} mark(s) changed\n  ${diff.join('\n  ')}`);
                writeFileSync(goldenPath(golden), serialise(now));
            }
            return;
        }
        assert.ok(existsSync(goldenPath(golden)), `no golden file ${golden}.json: run with UPDATE_CA_MARKS=1`);
        const diff = marks.flatMap(([name, now]) => changes(readGolden(golden), now).map((line) => `${name} ${line}`));
        assert.equal(diff.length, 0, `marks changed (if meant, run with UPDATE_CA_MARKS=1):\n${diff.join('\n')}`);
    });
}

// The pin bites: each edit is made to a copy in memory, never to the files.
function mutated(name, setId, edit) {
    const data = scenario(name);
    edit(data.social.triageSets.find((s) => s.id === setId));
    return { data, diff: changes(readGolden(goldenOf(name)), marksOf(data)) };
}
const truthOf = (set, id) => set.messages.find((m) => m.id === id).truth;

test('a removed critical flag is caught', (t) => {
    const { diff } = mutated('ca05_signin_pages', 'e5_links_inbox', (s) => { delete truthOf(s, 'e5_sso_lookalike').critical; });
    assert.ok(diff.length > 0);
    t.diagnostic(`${diff.length} changes, e.g. ${diff[0]}`);
});

test('e8_colleague_slip losing its verdictPoints is caught', (t) => {
    const { diff } = mutated('ca08_after_the_click', 'e8_used_account', (s) => { delete truthOf(s, 'e8_colleague_slip').verdictPoints; });
    assert.ok(diff.length > 0);
    t.diagnostic(`${diff.length} changes, e.g. ${diff[0]}`);
});

test('a set with choiceBands off is caught', (t) => {
    const { data, diff } = mutated('ca02_cv_lures', 'e2_recruitment_inbox', (s) => { delete s.scoring.choiceBands; });
    assert.deepEqual(offSwitch(data), ['e2_recruitment_inbox']);
    assert.ok(diff.length > 0);
    t.diagnostic(`${diff.length} changes, e.g. ${diff[0]}`);
});
