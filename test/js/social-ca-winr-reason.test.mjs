// Owner v51, CA-winr-reason (a): the fake "Verify you are human" page in general_v2 form A offers
// "Asks me to press Windows+R and paste" as a reason and counts it as correct. It is grouped with the
// padlock sign, so the page still has two scored signs and no answer scores less than before.
// Form B's fake update page offers "Asks me to download and run something" on the same terms, so both
// forms have the same number of ways to earn that mark.
// Run with: node test/js/social-ca-winr-reason.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'ca-winr-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['minigames/inbox-triage/triage-scoring.js', 'minigames/inbox-triage/triage-flags.js', 'systems/phish-rules.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
const { scoreTriage } = await import(pathToFileURL(join(dir, 'minigames/inbox-triage/triage-scoring.js')));
const F = await import(pathToFileURL(join(dir, 'minigames/inbox-triage/triage-flags.js')));

const FORMS = [
    { id: 'gva_verify_human', reason: 'winr_paste', label: 'Asks me to press Windows+R and paste', says: 'No real check asks you', padlockSays: 'The padlock shows', shells: ['ca_pre_general_v2_ab', 'ca_post_general_v2_ba'] },
    { id: 'gvb_flash_update', reason: 'download_run', label: 'Asks me to download and run something', says: 'you must run its download', padlockSays: 'A padlock only means', shells: ['ca_pre_general_v2_ba', 'ca_post_general_v2_ab'] },
];
const parse = (name) => { const j = JSON.parse(readFileSync(join(root, 'scenarios', name, 'scenario.json.erb'), 'utf8')); return (j.social || j).triageSets || []; };
const kindOf = (m) => m.kind || 'email';

function scoreFor(ID, set, verdict, flags) {
    const answers = set.messages.map((m) => ({
        id: m.id,
        verdict: m.id === ID ? verdict : (m.truth.isPhish ? 'report' : 'trust'),
        flags: m.id === ID ? flags : (m.truth.flags || []),
    }));
    return scoreTriage({ messages: set.messages, answers, profile: 'awareness', scoring: set.scoring || null });
}

for (const { id: ID, reason: REASON, label: LABEL, says: SAYS, padlockSays, name } of FORMS.flatMap((f) => f.shells.map((name) => ({ ...f, name })))) {
    const score = (st, verdict, flags) => scoreFor(ID, st, verdict, flags);
    const mark = (s) => s.perMessage.find((p) => p.id === ID).score;
    const set = parse(name)[0];
    const page = set.messages.find((m) => m.id === ID);
    const before = JSON.parse(JSON.stringify(set));
    const old = before.messages.find((m) => m.id === ID).truth;
    old.flags = ['lookalike_domain', 'padlock_myth'];
    delete old.flagAlternatives;

    test(`${name}: ${LABEL}: the reason is offered on the fake page and on no other message`, () => {
        assert.ok(F.chipIdsFor(set, 'page', page).includes(REASON));
        assert.equal(F.chipLabel(set, REASON), LABEL);
        for (const m of set.messages) if (m.id !== ID) assert.ok(!F.chipIdsFor(set, kindOf(m), m).includes(REASON), m.id);
        // Every other message offers exactly the ticks it did before the reason was added.
        const plain = { ...set, channelTells: set.channelTells.filter((id) => id !== REASON) };
        for (const m of set.messages) if (m.id !== ID) assert.deepEqual(F.chipIdsFor(set, kindOf(m), m), F.chipIdsFor(plain, kindOf(m), m), m.id);
    });

    test(`${name}: the new reason earns the same as the padlock; with the look-alike it is full marks`, () => {
        assert.equal(mark(score(set, 'report', [REASON])), 80);
        assert.equal(mark(score(set, 'report', ['lookalike_domain', REASON])), 100);
        // Without the reason grouped it is a wrong tick, which costs marks in the checks (owner v51).
        assert.equal(mark(score(before, 'report', ['lookalike_domain', REASON])), 60);
        assert.equal(mark(score(set, 'report', ['lookalike_domain', 'padlock_myth', REASON])), 100);
    });

    test(`${name}: no answer that was possible before scores differently, on any verdict`, () => {
        for (const v of ['report', 'verify', 'delete', 'trust']) {
            for (const flags of [[], ['lookalike_domain'], ['padlock_myth'], ['lookalike_domain', 'padlock_myth'], ['unrequested_mfa_push']]) {
                const a = score(before, v, flags); const b = score(set, v, flags);
                assert.equal(mark(b), mark(a), `${v} ${flags}`);
                assert.equal(b.percent, a.percent, `${v} ${flags} round`);
            }
        }
    });

    test(`${name}: the page still counts as two signs, and the results row name is true of either tick`, () => {
        const s = score(set, 'report', [REASON]);
        assert.equal(s.perMessage.find((p) => p.id === ID).units.length, 2);
        // The skills list credits the sign the learner ticked, not the group's first one.
        assert.deepEqual(s.perFactor[REASON], { caught: 1, missed: 0 });
        assert.equal(s.perFactor.padlock_myth, undefined);
        assert.ok(F.skillName(REASON, set));
        assert.equal(F.skillName('padlock_myth', set), 'Fake-page signs');
    });

    test(`${name}: ticking both shows the second sign's own note, and never calls two signs the same tell`, () => {
        for (const [id, first, says] of [[REASON, 'padlock_myth', SAYS], ['padlock_myth', REASON, padlockSays]]) {
            const line = F.alsoTickedText(set, page.truth, id, first);
            assert.ok(line.startsWith(F.chipLabel(set, id)), line);
            assert.ok(line.includes(says), line);
            assert.ok(line.endsWith(' Either one of these two was enough.'), line);
            assert.ok(!line.includes('full marks'), line);
            assert.ok(!line.includes('same tell'), line);
        }
    });
}

test('every other either-tick group keeps its wording, and both cards use the shared line', () => {
    assert.equal(F.alsoTickedText({ flagChips: { a: 'Sign A', b: 'Sign B' } }, { flagAlternatives: [['a', 'b']] }, 'b', 'a'),
        "Sign B. This names the same tell as 'Sign A', so it is covered by that tick and not counted twice.");
    for (const rel of ['minigames/inbox-triage/inbox-triage-minigame.js', 'minigames/episode-runner/debrief-view.js']) {
        const src = readFileSync(join(js, rel), 'utf8');
        assert.ok(/alsoTickedText\((this\.)?set, (rec\.)?truth, /.test(src), rel);
        assert.ok(!src.includes('names the same tell'), rel);
    }
});

for (const { id: ID, shells } of FORMS) test(`the planning source parses, and ${ID} matches both shipped copies`, () => {
    const src = JSON.parse(readFileSync(join(root, 'planning_notes/phishing_and_social_engineering/awareness/checks_v2/general_v2.json'), 'utf8'));
    const find = (o) => {
        if (!o || typeof o !== 'object') return null;
        if (o.id === ID) return o;
        for (const v of Object.values(o)) { const hit = find(v); if (hit) return hit; }
        return null;
    };
    const page = find(src);
    assert.ok(page);
    for (const name of shells) {
        assert.deepEqual(parse(name)[0].messages.find((m) => m.id === ID).truth, page.truth, name);
    }
});
