// m06: HaX offers the fingerprint field guide once the signing case has been tried, one time only.
// Run with: node --test test/js/m06-fingerprint-guide.test.mjs

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(import.meta.url);
const inkjs = require(join(root, 'public/break_escape/assets/vendor/ink.js'));
const Story = inkjs.Story || (inkjs.default && inkjs.default.Story);
const base = join(root, 'scenarios/m06_follow_the_money');
const phone = readFileSync(join(base, 'ink/m06_phone_agent_0x99.json'), 'utf8').replace(/^\uFEFF/, '');
const erb = readFileSync(join(base, 'scenario.json.erb'), 'utf8');

function runTo(s) {
    const tags = [];
    while (s.canContinue) { s.Continue(); tags.push(...(s.currentTags || [])); }
    return tags;
}
const find = (s, re) => s.currentChoices.findIndex((c) => re.test(c.text));
function pick(s, re) {
    const i = find(s, re);
    assert.ok(i >= 0, 'choice present: ' + re);
    s.ChooseChoiceIndex(i);
    return runTo(s);
}

// The phone hub as the game opens it, with the synced globals in `vars`.
function hub(vars) {
    const s = new Story(phone);
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    s.ChoosePathString('hub');
    runTo(s);
    return s;
}

const direct = /^Send me the fingerprint guide\.$/;
// Enough higher topics live at once to push the general guide choice past the four-topic cap.
const busy = {
    signing_case_tried: true, entered_data_center: true, blockchain_debrief_available: true,
    flag1_submitted: true, flag4_submitted: true,
};

test('no fingerprint guide before the signing case has been tried', () => {
    assert.equal(find(hub({}), /Send me a field guide/), -1);
    assert.equal(find(hub({}), direct), -1);
});

test('once tried, the direct choice gives the item and then drops', () => {
    const s = hub({ signing_case_tried: true });
    assert.equal(find(s, /Send me a field guide/), -1, 'no second route to the same guide');
    const tags = pick(s, direct);
    assert.ok(tags.includes('give_item:lab-workstation:safetynet_field_guide_fingerprints'), 'item given');
    assert.ok(tags.includes('set_variable:fingerprint_guide_hint_given=true'), 'taken state saved to the game');
    assert.equal(find(s, direct), -1, 'sent once');
    assert.equal(find(s, /Send me a field guide/), -1, 'nothing left to send');
});

test('a busy hub still shows the direct choice near the top', () => {
    const s = hub(busy);
    assert.equal(find(s, /Send me a field guide/), -1, 'the general choice is capped out here');
    const at = find(s, direct);
    assert.ok(at >= 0 && at < 3, 'within the first three replies, got index ' + at);
});

test('once the record is found, an unsent guide stays in the guide menu', () => {
    const s = hub({ signing_case_tried: true, signing_record_found: true });
    assert.equal(find(s, direct), -1);
    pick(s, /Send me a field guide/);
    assert.ok(find(s, /^Fingerprints\.$/) >= 0);
});

test('after a reload the taken guide is not offered again', () => {
    const s = hub({ signing_case_tried: true, fingerprint_guide_hint_given: true });
    assert.equal(find(s, /Send me a field guide/), -1);
    assert.equal(find(s, direct), -1);
});

test('the scenario declares the global and holds the item', () => {
    assert.ok(erb.includes('"fingerprint_guide_hint_given": false'));
    assert.ok(erb.includes('"id": "safetynet_field_guide_fingerprints"'));
});
