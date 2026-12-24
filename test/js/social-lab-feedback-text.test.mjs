// The Social Engineering lab's feedback on the recon pages, the case file and the look-alike page:
// every line that wears a Pin label says why when it has nothing to pin, the case file names the one
// fact still missing about Sofia, and the page score doesn't speak of an email not yet written.
// Run with: node test/js/social-lab-feedback-text.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const erb = readFileSync(join(here, '../../scenarios/lab_social_engineering/scenario.json.erb'), 'utf8');
const { social } = JSON.parse(erb.replace(/<%#[\s\S]*?%>/g, ''));

const pinnable = [
    ...social.osint.sites.flatMap((s) => [
        ...(s.pages || []).flatMap((p) => p.blocks), ...(s.profiles || []).flatMap((p) => p.posts), ...(s.fields || [])]),
    ...social.osint.tools.flatMap((t) => t.results)
];

test('a line with nothing to pin says why', () => {
    assert.equal(social.osint.pinHints, true);
    assert.ok(pinnable.length > 20);
    const silent = pinnable.filter((b) => !b.fact && !b.note).map((b) => b.id);
    assert.deepEqual(silent, []);
});

test('the PDF path shows the same sign-in name as its author, so it credits the same fact', () => {
    const fields = Object.fromEntries(social.osint.sites.find((s) => s.id === 'deck').fields.map((f) => [f.id, f]));
    assert.equal(fields.f_path.fact, fields.f_author.fact);
    assert.equal(fields.f_path.alsoAwards, true);
    assert.ok(fields.f_path.value.includes(fields.f_author.value));
});

test('Sofia is ready on the same two facts, each with a line of its own', () => {
    const slots = social.intelBoard.readinessSlots.lord;
    assert.deepEqual(slots.flatMap((s) => s.needsIntel).sort(), ['lord_intern', 'lord_portal']);
    for (const s of slots) {
        assert.equal(s.needsIntel.length, 1);
        assert.ok(s.gapString && s.goalString && s.doneString);
    }
});

test('the page score does not mention the email', () => {
    const { strings } = social.landingPages.find((p) => p.id === 'payroll_login');
    for (const k of ['purposePass', 'purposePartial', 'purposeFail']) {
        assert.ok(strings[k], k);
        assert.doesNotMatch(strings[k], /email/i, k);
    }
    // Only the placeholders the page model fills
    for (const v of Object.values(strings)) assert.deepEqual((v.match(/\{\w+\}/g) || []).filter((x) => !['{firstName}', '{shown}', '{real}', '{linkText}'].includes(x)), []);
});
