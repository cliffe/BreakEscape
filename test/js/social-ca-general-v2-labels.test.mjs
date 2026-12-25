// Owner form v38, CA-check-small-points (points 2 and 4): the general_v2 start/end check sets carry
// plainer office-staff wording. The weakest-skills line reads "Fake-page signs", and the sign-in prompt's
// review card and result row no longer say "An MFA prompt you didn't trigger" (a message-level
// factorStrings override feeds the red-flag sentence, not just the chip). The CEO-video phish gives
// a sensible reason for the "pushing me to hurry" false tick instead of the flat generic line.
// Wording only: no mark change (proved separately by the scorer, and the pinned-render golden is
// unchanged).
// Run with: node test/js/social-ca-general-v2-labels.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'ca-genv2-labels-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['minigames/inbox-triage/triage-flags.js', 'minigames/inbox-triage/triage-scoring.js', 'systems/phish-rules.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
const F = await import(pathToFileURL(join(dir, 'minigames/inbox-triage/triage-flags.js')));

// Each general_v2 shell carries exactly one form; A holds gva_*, B holds gvb_*.
const SHELLS = ['ca_pre_general_v2_ab', 'ca_post_general_v2_ba', 'ca_post_general_v2_ab', 'ca_pre_general_v2_ba'];
// The sign-in prompt (push) item differs by form: gva_push_0238 in form A, gvb_push_sunday in form B.
const PUSH_ID = {
    ca_pre_general_v2_ab: 'gva_push_0238',
    ca_post_general_v2_ba: 'gva_push_0238',
    ca_post_general_v2_ab: 'gvb_push_sunday',
    ca_pre_general_v2_ba: 'gvb_push_sunday',
};
// Each form's page can be caught by the padlock or by what it asks you to do (Windows+R in A, a download
// in B), so the row has a name that is true of either.
const PAGE_SKILL = {
    ca_pre_general_v2_ab: 'Fake-page signs',
    ca_post_general_v2_ba: 'Fake-page signs',
    ca_post_general_v2_ab: 'Fake-page signs',
    ca_pre_general_v2_ba: 'Fake-page signs',
};
const PUSH_REDFLAG = "A sign-in approval request you didn't start";
const load = (name) => {
    const j = JSON.parse(readFileSync(join(root, 'scenarios', name, 'scenario.json.erb'), 'utf8'));
    return (j.social || j).triageSets[0];
};
const sets = Object.fromEntries(SHELLS.map((n) => [n, load(n)]));
const msg = (set, id) => set.messages.find((m) => m.id === id);

for (const name of SHELLS) {
    const set = sets[name];

    test(`${name}: skillNames and flagChips overrides carry the plainer office words`, () => {
        assert.equal(set.skillNames.unrequested_mfa_push, 'Sign-in approval requests');
        assert.equal(set.skillNames.padlock_myth, PAGE_SKILL[name]);
        assert.equal(set.flagChips.unrequested_mfa_push, PUSH_REDFLAG);
    });

    test(`${name}: the player sees the plain words, and no "MFA prompt"/"Padlock myth" trainer label`, () => {
        // Result-step breakdown label (skillName) and the tick chip (chipLabel) read the set overrides.
        assert.equal(F.skillName('unrequested_mfa_push', set), 'Sign-in approval requests');
        assert.equal(F.skillName('padlock_myth', set), PAGE_SKILL[name]);
        assert.equal(F.chipLabel(set, 'unrequested_mfa_push'), PUSH_REDFLAG);
        for (const s of [F.skillName('unrequested_mfa_push', set), F.skillName('padlock_myth', set),
            F.chipLabel(set, 'unrequested_mfa_push'), F.chipLabel(set, 'padlock_myth')]) {
            assert.doesNotMatch(s, /MFA prompt/i);
            assert.doesNotMatch(s, /padlock myth/i);
        }
    });

    test(`${name}: the sign-in prompt's review card and result row drop "An MFA prompt you didn't trigger"`, () => {
        // The red-flag sentence (review card "Caught: ..." and the result breakdown row) comes from
        // redFlagString, which reads the message-level factorStrings override before CHANNEL_TELLS.
        const push = msg(set, PUSH_ID[name]);
        assert.ok(push, `${PUSH_ID[name]} present`);
        assert.equal(push.factorStrings.unrequested_mfa_push.redFlag, PUSH_REDFLAG);
        const rendered = F.redFlagString('unrequested_mfa_push', push, set);
        assert.equal(rendered, PUSH_REDFLAG);
        assert.doesNotMatch(rendered, /MFA prompt/i);
        // Scored flag is untouched: the override only renames what the learner reads.
        assert.deepEqual(push.truth.flags, ['unrequested_mfa_push']);
    });
}

test('the overrides, not the engine defaults, do the renaming (no set still says the old words)', () => {
    // Without a set the shared library keeps the old trainer words, so the fix lives in the check files.
    assert.equal(F.skillName('unrequested_mfa_push'), 'MFA prompts');
    assert.equal(F.skillName('padlock_myth'), 'Padlock myth');
    assert.equal(F.chipLabel({}, 'unrequested_mfa_push'), "A sign-in approval request you didn't start");
});

for (const name of ['ca_pre_general_v2_ab', 'ca_post_general_v2_ba']) {
    test(`${name}: the CEO-video phish explains the "pushing me to hurry" tick`, () => {
        const t = msg(sets[name], 'gva_ceo_video').truth;
        assert.equal(t.isPhish, true);
        // A per-flag whyFine line so the false tick no longer falls back to the flat generic reason.
        // No longer calls the push "a gentle nudge"; it credits the instinct and names the real tells.
        assert.equal(
            t.whyFine.urgencyCalibrated,
            "Fair to notice: a push to sign in by a deadline is always a reason to slow down. Here it is mild, and a real manager might say 'today' too, so it isn't what proves this one fake. The personal mailgrove.example address and a link that really goes to quayholt-briefing.example do."
        );
        assert.doesNotMatch(t.whyFine.urgencyCalibrated, /gentle nudge/i);
        // urgency stays off the scored flags (parity and marks must not move).
        assert.deepEqual(t.flags, ['senderTrust', 'linkCredible']);
        assert.ok(!t.flags.includes('urgencyCalibrated'));
    });
}
