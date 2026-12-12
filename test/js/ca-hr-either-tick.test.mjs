// The four HR check shells: on the protected CV / reference message, ticking either of
// enable_content_prompt and attachmentPlausible counts as the one required tick (flagAlternatives).
// Run with: bin/test-js test/js/ca-hr-either-tick.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const { scoreTriage } = await import(pathToFileURL(join(root, 'public/break_escape/js/minigames/inbox-triage/triage-scoring.js')).href);

const SHELLS = {
    ca_pre_hr_ab: 'ha_protected_cv',
    ca_pre_hr_ba: 'hb_protected_reference',
    ca_post_hr_ab: 'hb_protected_reference',
    ca_post_hr_ba: 'ha_protected_cv',
};

for (const [shell, id] of Object.entries(SHELLS)) {
    test(`${shell}: either tick (or both) on ${id} scores the same and is no false claim`, () => {
        const sc = JSON.parse(readFileSync(join(root, 'scenarios', shell, 'scenario.json.erb'), 'utf8'));
        const set = sc.social.triageSets.find((s) => s.messages.some((m) => m.id === id));
        const msg = set.messages.find((m) => m.id === id);
        assert.deepEqual(msg.truth.flagAlternatives, [['enable_content_prompt', 'attachmentPlausible']]);
        const results = ['enable_content_prompt', 'attachmentPlausible', 'both'].map((pick) => {
            const ticks = pick === 'both' ? ['enable_content_prompt', 'attachmentPlausible'] : [pick];
            const flags = [...ticks, ...msg.truth.flags.filter((f) => f !== 'enable_content_prompt')];
            const r = scoreTriage({
                messages: set.messages, answers: [{ id, verdict: 'report', flags }],
                profile: set.scoringProfile, scoring: set.scoring,
            });
            const pm = r.perMessage.find((m) => m.id === id);
            assert.equal(pm.falseClaims.length, 0, `${pick}: no false claim`);
            assert.equal(pm.missed.length, 0, `${pick}: nothing missed`);
            return pm.score;
        });
        assert.equal(results[0], results[1]);
        assert.equal(results[1], results[2]);
        assert.ok(results[0] > 0);
    });
}
