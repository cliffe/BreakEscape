// Owner form v38, CA-marks (b): the general_v2 start/end checks must give full marks when the player
// reports the CEO-video phish (form A, gva_ceo_video) or the AI-assistant phish (form B, gvb_ai_assistant)
// and ticks the look-alike domain instead of the authored "link looks credible" flag. Both describe the
// same tell, so truth.flagAlternatives groups them into one scoring unit: either tick now credits it.
// Ungrouped, that honest answer scores 60: the look-alike tick is then a wrong tick, which costs marks in the
// checks (owner v51) and cancels the one tell caught. Grouped, it scores 100.
// The fix must not move any other mark, and form A and form B must stay in parity.
// Run with: node test/js/social-ca-general-v2-email-marks.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');

// Copy only the scorer and its imports into a module dir so plain `node` can load it.
const dir = mkdtempSync(join(tmpdir(), 'ca-genv2-marks-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['minigames/inbox-triage/triage-scoring.js', 'minigames/inbox-triage/triage-flags.js', 'systems/phish-rules.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
const { scoreTriage } = await import(pathToFileURL(join(dir, 'minigames/inbox-triage/triage-scoring.js')));

// Shell -> the phish id that gained flagAlternatives. A holds gva_*, B holds gvb_*.
const TARGET = {
    ca_pre_general_v2_ab: 'gva_ceo_video',
    ca_post_general_v2_ba: 'gva_ceo_video',
    ca_post_general_v2_ab: 'gvb_ai_assistant',
    ca_pre_general_v2_ba: 'gvb_ai_assistant',
};
const load = (name) => {
    const j = JSON.parse(readFileSync(join(root, 'scenarios', name, 'scenario.json.erb'), 'utf8'));
    return (j.social || j).triageSets[0];
};
const isPhish = (m) => m.truth?.isPhish === true;

// "Before" = the same set with the alternative grouping removed from the target message.
const stripAlt = (set, id) => {
    const copy = JSON.parse(JSON.stringify(set));
    const m = copy.messages.find((x) => x.id === id);
    delete m.truth.flagAlternatives;
    return copy;
};

// Score one message, answering every other message correctly so only the target varies.
function msgScore(set, id, verdict, flags) {
    const answers = set.messages.map((m) => ({
        id: m.id,
        verdict: m.id === id ? verdict : (isPhish(m) ? 'report' : 'trust'),
        flags: m.id === id ? flags : [],
    }));
    const s = scoreTriage({ messages: set.messages, answers, profile: 'awareness', scoring: set.scoring || null });
    return s.perMessage.find((p) => p.id === id).score;
}

// Round percent for a whole answer sheet built by mk(message).
function roundPercent(set, mk) {
    const answers = set.messages.map(mk);
    const s = scoreTriage({ messages: set.messages, answers, profile: 'awareness', scoring: set.scoring || null });
    const pm = s.perMessage;
    return Math.round(pm.reduce((a, b) => a + (b.score || 0), 0) / (pm.length * 100) * 100);
}

for (const [name, id] of Object.entries(TARGET)) {
    const after = load(name);
    const before = stripAlt(after, id);

    test(`${name}: ${id} has the look-alike domain grouped as an alternative tell`, () => {
        const t = after.messages.find((m) => m.id === id).truth;
        assert.equal(t.isPhish, true);
        assert.deepEqual(t.flags, ['senderTrust', 'linkCredible']);
        assert.deepEqual(t.flagAlternatives, [['linkCredible', 'lookalike_domain']]);
    });

    test(`${name}: reporting + the look-alike domain now scores 100 (ungrouped: 60)`, () => {
        assert.equal(msgScore(before, id, 'report', ['senderTrust', 'lookalike_domain']), 60);
        assert.equal(msgScore(after, id, 'report', ['senderTrust', 'lookalike_domain']), 100);
    });

    test(`${name}: the authored link tick still scores 100`, () => {
        assert.equal(msgScore(before, id, 'report', ['senderTrust', 'linkCredible']), 100);
        assert.equal(msgScore(after, id, 'report', ['senderTrust', 'linkCredible']), 100);
    });

    test(`${name}: ticking all three stays 100 (alternate never double-counts)`, () => {
        assert.equal(msgScore(after, id, 'report', ['senderTrust', 'linkCredible', 'lookalike_domain']), 100);
    });

    test(`${name}: reporting with no tells still scores 60 (verdict only)`, () => {
        assert.equal(msgScore(before, id, 'report', []), 60);
        assert.equal(msgScore(after, id, 'report', []), 60);
    });

    test(`${name}: every other message scores the same before and after`, () => {
        for (const m of after.messages) {
            if (m.id === id) continue;
            const flags = isPhish(m) ? (m.truth.flags || []) : [];
            const verdict = isPhish(m) ? 'report' : 'trust';
            assert.equal(
                msgScore(after, m.id, verdict, flags),
                msgScore(before, m.id, verdict, flags),
                `message ${m.id} mark moved`,
            );
        }
    });
}

test('A/B parity: the honest look-alike answer scores the same round percent on both forms', () => {
    const mk = (targetId) => (m) => {
        if (!isPhish(m)) return { id: m.id, verdict: 'trust', flags: [] };
        const flags = m.id === targetId ? ['senderTrust', 'lookalike_domain'] : (m.truth.flags || []);
        return { id: m.id, verdict: 'report', flags };
    };
    const formA = roundPercent(load('ca_pre_general_v2_ab'), mk('gva_ceo_video'));
    const formB = roundPercent(load('ca_post_general_v2_ab'), mk('gvb_ai_assistant'));
    assert.equal(formA, 100);
    assert.equal(formA, formB);
});
