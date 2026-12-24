// Owner v51, CA start/end role checks (stacked on #862's general_v2 fix).
//  - Item 1: six more look-alike phish credit the look-alike domain as an alternative to the authored
//    link/sender tell. truth.flagAlternatives groups the two into one scoring unit, so the honest answer
//    that ticks the look-alike domain instead of the authored flag no longer loses 20 (finance/HR) or
//    40 (executive, single authored flag). Since wrong ticks cost marks (owner v51) the ungrouped answer is the
//    verdict floor, 60, on all of them. No other mark may move; forms stay in parity.
//  - Item 3: the helpdesk checks label the MFA-push skill "Sign-in approval requests" via the set-level
//    skillNames override (display only; no mark moves).
//  - Item 4: four HR wording fixes are present in the shipped copies (the two fake attachments are .doc,
//    the genuine applicant attachments stay .docx) and move no mark.
// Run with: node test/js/social-ca-role-check-marks.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');

const dir = mkdtempSync(join(tmpdir(), 'ca-role-marks-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['minigames/inbox-triage/triage-scoring.js', 'minigames/inbox-triage/triage-flags.js', 'systems/phish-rules.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
const { scoreTriage } = await import(pathToFileURL(join(dir, 'minigames/inbox-triage/triage-scoring.js')));
const { skillName } = await import(pathToFileURL(join(dir, 'minigames/inbox-triage/triage-flags.js')));

const raw = (name) => readFileSync(join(root, 'scenarios', name, 'scenario.json.erb'), 'utf8');
const sets = (name) => { const j = JSON.parse(raw(name)); return (j.social || j).triageSets || []; };
const setWith = (name, id) => sets(name).find((s) => s.messages?.some((m) => m.id === id)) || sets(name)[0];
const isPhish = (m) => m.truth?.isPhish === true;

const stripAlt = (set, id) => {
    const copy = JSON.parse(JSON.stringify(set));
    delete copy.messages.find((x) => x.id === id).truth.flagAlternatives;
    return copy;
};

// Score the target message, answering every other message correctly so only the target varies.
function msgScore(set, id, verdict, flags) {
    const answers = set.messages.map((m) => ({
        id: m.id,
        verdict: m.id === id ? verdict : (isPhish(m) ? 'report' : 'trust'),
        flags: m.id === id ? flags : [],
    }));
    const s = scoreTriage({ messages: set.messages, answers, profile: 'awareness', scoring: set.scoring || null });
    return s.perMessage.find((p) => p.id === id).score;
}
function roundPercent(set, mk) {
    const answers = set.messages.map(mk);
    const s = scoreTriage({ messages: set.messages, answers, profile: 'awareness', scoring: set.scoring || null });
    const pm = s.perMessage;
    return Math.round(pm.reduce((a, b) => a + (b.score || 0), 0) / (pm.length * 100) * 100);
}

// ---- Item 1: six role look-alike phish --------------------------------------------------------------
// shell -> [target id, the form A twin shell with the same message] (A twins share a scenario copy).
const ROLE = [
    ['ca_pre_finance_ab', 'fa_invoice_share'],
    ['ca_post_finance_ba', 'fa_invoice_share'],
    ['ca_post_finance_ab', 'fb_bank_portal'],
    ['ca_pre_finance_ba', 'fb_bank_portal'],
    ['ca_pre_executive_ab', 'ea_speaker_portal'],
    ['ca_post_executive_ba', 'ea_speaker_portal'],
    ['ca_post_executive_ab', 'eb_travel_portal'],
    ['ca_pre_executive_ba', 'eb_travel_portal'],
    ['ca_pre_hr_ab', 'ha_careers_missing'],
    ['ca_post_hr_ba', 'ha_careers_missing'],
    ['ca_post_hr_ab', 'hb_shortlist_missing'],
    ['ca_pre_hr_ba', 'hb_shortlist_missing'],
];

for (const [name, id] of ROLE) {
    const after = setWith(name, id);
    const before = stripAlt(after, id);
    const t = after.messages.find((m) => m.id === id).truth;
    const G = (t.flagAlternatives || [])[0] || [];
    const F = t.flags || [];
    const mA = G.find((x) => F.includes(x));   // the authored member of the group
    const mB = G.find((x) => !F.includes(x));  // the alternative (the honest other tell)
    const altAnswer = F.map((x) => (x === mA ? mB : x));
    const bothAnswer = [...F, mB];
    const noTell = F.filter((x) => x !== mA);
    const altBefore = 60; // ungrouped, the alternative is a wrong tick (owner v51): verdict floor

    test(`${name}/${id}: the look-alike tell is grouped as one alternative scoring unit`, () => {
        assert.equal(t.isPhish, true);
        assert.equal(G.length, 2, 'the group has exactly two members');
        assert.equal([mA, mB].filter(Boolean).length, 2, 'exactly one member is authored, one is the alternative');
        assert.ok(G.includes('lookalike_domain'), 'the look-alike domain is one member');
    });
    test(`${name}/${id}: the honest alternative tick now scores 100 (ungrouped: ${altBefore})`, () => {
        assert.equal(msgScore(before, id, 'report', altAnswer), altBefore);
        assert.equal(msgScore(after, id, 'report', altAnswer), 100);
    });
    test(`${name}/${id}: the authored tick still scores 100`, () => {
        assert.equal(msgScore(before, id, 'report', F), 100);
        assert.equal(msgScore(after, id, 'report', F), 100);
    });
    test(`${name}/${id}: ticking both members stays 100 (no double count)`, () => {
        assert.equal(msgScore(after, id, 'report', bothAnswer), 100);
    });
    test(`${name}/${id}: missing the tell entirely is unchanged before vs after`, () => {
        assert.equal(msgScore(after, id, 'report', noTell), msgScore(before, id, 'report', noTell));
        assert.equal(msgScore(after, id, 'report', []), 60);
        assert.equal(msgScore(before, id, 'report', []), 60);
    });
    test(`${name}/${id}: no other message's mark moves`, () => {
        for (const m of after.messages) {
            if (m.id === id) continue;
            const flags = isPhish(m) ? (m.truth.flags || []) : [];
            const verdict = isPhish(m) ? 'report' : 'trust';
            assert.equal(msgScore(after, m.id, verdict, flags), msgScore(before, m.id, verdict, flags), `message ${m.id} moved`);
        }
    });
}

test('A/B parity: the honest look-alike answer scores 100 on both forms of each role', () => {
    const mk = (set, targetId, mB) => (m) => {
        if (!isPhish(m)) return { id: m.id, verdict: 'trust', flags: [] };
        const base = m.truth.flags || [];
        const flags = m.id === targetId ? base.map((x) => (G1(set, targetId).includes(x) && base.includes(x) && x !== mB ? mB : x)) : base;
        return { id: m.id, verdict: 'report', flags };
    };
    const G1 = (set, id) => (set.messages.find((m) => m.id === id).truth.flagAlternatives || [])[0] || [];
    for (const role of [['ca_pre_finance_ab', 'fa_invoice_share', 'ca_post_finance_ba'],
                        ['ca_pre_executive_ab', 'ea_speaker_portal', 'ca_post_executive_ba'],
                        ['ca_pre_hr_ab', 'ha_careers_missing', 'ca_post_hr_ba']]) {
        const [a, id, aTwin] = role;
        for (const shell of [a, aTwin]) {
            const set = setWith(shell, id);
            const G = G1(set, id);
            const F = set.messages.find((m) => m.id === id).truth.flags;
            const mB = G.find((x) => !F.includes(x));
            assert.equal(roundPercent(set, mk(set, id, mB)), 100, `${shell} honest alternative != 100`);
        }
    }
});

// ---- Item 3: helpdesk MFA-push skill label ----------------------------------------------------------
for (const name of ['ca_pre_helpdesk_ab', 'ca_post_helpdesk_ba', 'ca_pre_helpdesk_ba', 'ca_post_helpdesk_ab']) {
    test(`${name}: the MFA-push skill is labelled "Sign-in approval requests"`, () => {
        const set = sets(name).find((s) => s.skillNames && 'unrequested_mfa_push' in s.skillNames)
                 || sets(name).find((s) => s.messages?.some((m) => (m.truth?.flags || []).includes('unrequested_mfa_push')));
        assert.ok(set, 'a helpdesk set scores the MFA push');
        assert.equal(set.skillNames.unrequested_mfa_push, 'Sign-in approval requests');
        assert.equal(skillName('unrequested_mfa_push', set), 'Sign-in approval requests');
        // The override is display only: dropping it leaves every mark unchanged.
        const bare = JSON.parse(JSON.stringify(set)); delete bare.skillNames;
        for (const m of set.messages) {
            const flags = isPhish(m) ? (m.truth.flags || []) : [];
            const verdict = isPhish(m) ? 'report' : 'trust';
            assert.equal(msgScore(set, m.id, verdict, flags), msgScore(bare, m.id, verdict, flags), `${m.id} moved`);
        }
    });
}

// ---- Item 4: HR wording fixes -----------------------------------------------------------------------
const HR_A = ['ca_pre_hr_ab', 'ca_post_hr_ba'];
const HR_B = ['ca_pre_hr_ba', 'ca_post_hr_ab'];
for (const name of HR_A) {
    test(`${name} (HR form A): the four wording fixes are present and the fake CV is .doc`, () => {
        const s = raw(name);
        assert.ok(s.includes('CV_2026.doc"') || s.includes('CV_2026.doc\\'), 'fake CV renamed to .doc');
        assert.ok(!s.includes('CV_2026.docx'), 'no .docx fake CV remains');
        assert.ok(s.includes('Zsofia_Szabo_CV.docx'), 'the genuine applicant CV stays .docx');
        assert.ok(s.includes('Wednesday and Thursday afternoons next week'), 'room-booking dates fixed');
        assert.ok(!s.includes('Tuesday and Wednesday afternoons next week'), 'old dates gone');
        assert.ok(s.includes('A named job, a named person,'), 'whyFine wording fixed');
        assert.ok(!s.includes('A named job, your name,'), 'old whyFine wording gone');
        assert.ok(s.includes('Reporting a real one scores a little less, because a colleague has to check it.'), 'brief wording fixed');
        assert.ok(!s.includes("though a real one does take a colleague"), 'old brief wording gone');
    });
}
for (const name of HR_B) {
    test(`${name} (HR form B): the fake reference form is .doc and the brief is fixed`, () => {
        const s = raw(name);
        assert.ok(s.includes('Reference_form.doc"') || s.includes('Reference_form.doc\\'), 'fake reference form renamed to .doc');
        assert.ok(!s.includes('Reference_form.docx'), 'no .docx fake reference form remains');
        assert.ok(s.includes('Reference_Bethany_Hirst.docx'), 'the genuine reference stays .docx');
        assert.ok(s.includes('Reporting a real one scores a little less, because a colleague has to check it.'), 'brief wording fixed');
        assert.ok(!s.includes("though a real one does take a colleague"), 'old brief wording gone');
    });
}
