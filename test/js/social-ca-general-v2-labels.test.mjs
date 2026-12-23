// Owner form v38, CA-check-small-points (points 2 and 4): the general_v2 start/end check sets carry
// plainer office-staff wording. The result breakdown and the tick chip no longer say "MFA prompt"
// or "Padlock myth", and the CEO-video phish gives a sensible reason for the "pushing me to hurry"
// false tick instead of the flat generic line. Wording only: no mark change (proved separately by
// the scorer, and the pinned-render golden is unchanged).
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
for (const rel of ['minigames/inbox-triage/triage-flags.js', 'systems/phish-rules.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
const F = await import(pathToFileURL(join(dir, 'minigames/inbox-triage/triage-flags.js')));

// Each general_v2 shell carries exactly one form; A holds gva_*, B holds gvb_*.
const SHELLS = ['ca_pre_general_v2_ab', 'ca_post_general_v2_ba', 'ca_post_general_v2_ab', 'ca_pre_general_v2_ba'];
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
        assert.equal(set.skillNames.padlock_myth, 'What a padlock proves');
        assert.equal(set.flagChips.unrequested_mfa_push, "A sign-in approval request you didn't start");
    });

    test(`${name}: the player sees the plain words, and no "MFA prompt"/"Padlock myth" trainer label`, () => {
        // Result-step breakdown label (skillName) and the tick chip (chipLabel) read the set overrides.
        assert.equal(F.skillName('unrequested_mfa_push', set), 'Sign-in approval requests');
        assert.equal(F.skillName('padlock_myth', set), 'What a padlock proves');
        assert.equal(F.chipLabel(set, 'unrequested_mfa_push'), "A sign-in approval request you didn't start");
        for (const s of [F.skillName('unrequested_mfa_push', set), F.skillName('padlock_myth', set),
            F.chipLabel(set, 'unrequested_mfa_push'), F.chipLabel(set, 'padlock_myth')]) {
            assert.doesNotMatch(s, /MFA prompt/i);
            assert.doesNotMatch(s, /padlock myth/i);
        }
    });
}

test('the overrides, not the engine defaults, do the renaming (no set still says the old words)', () => {
    // Without a set the shared library keeps the old trainer words, so the fix lives in the check files.
    assert.equal(F.skillName('unrequested_mfa_push'), 'MFA prompts');
    assert.equal(F.skillName('padlock_myth'), 'Padlock myth');
    assert.equal(F.chipLabel({}, 'unrequested_mfa_push'), "An MFA prompt you didn't trigger");
});

for (const name of ['ca_pre_general_v2_ab', 'ca_post_general_v2_ba']) {
    test(`${name}: the CEO-video phish explains the "pushing me to hurry" tick`, () => {
        const t = msg(sets[name], 'gva_ceo_video').truth;
        assert.equal(t.isPhish, true);
        // A per-flag whyFine line so the false tick no longer falls back to the flat generic reason.
        assert.ok(t.whyFine && typeof t.whyFine.urgencyCalibrated === 'string' && t.whyFine.urgencyCalibrated.length > 20);
        // urgency stays off the scored flags (parity and marks must not move).
        assert.deepEqual(t.flags, ['senderTrust', 'linkCredible']);
        assert.ok(!t.flags.includes('urgencyCalibrated'));
    });
}
