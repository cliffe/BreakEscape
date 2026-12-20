// m08 live walkthrough (game 24989): the HaX suite topic must stay on offer when
// every flag is in and the mole was named after wrong calls (named_on_evidence
// false), so the player always has an opt-in route to the safe's service number.
// Run with: node --test test/js/m08-suite-pointer.test.mjs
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
const dir = join(root, 'scenarios/m08_the_mole');
const read = (p) => readFileSync(join(dir, p), 'utf8').replace(/^﻿/, '');
const PHONE = read('ink/m08_phone_agent_0x99.json');
const TOPIC = /How do I get into the interrogation suite/;

function hubChoices(vars) {
    const s = new Story(PHONE);
    Object.assign(s.variablesState, vars);
    s.ChoosePathString('hub');
    while (s.canContinue) s.Continue();
    return { s, texts: s.currentChoices.map(c => c.text) };
}

test('suite topic shows with all flags in, mole named after wrong calls, code unread', () => {
    const { s, texts } = hubChoices({
        mole_identified: true, all_flags_submitted: true,
        named_on_evidence: false, suite_code_found: false, fate_decided: false,
    });
    const i = texts.findIndex(t => TOPIC.test(t));
    assert.ok(i >= 0, 'topic missing: ' + JSON.stringify(texts));
    s.ChooseChoiceIndex(i);
    const out = [];
    while (s.canContinue) out.push(s.Continue().trim());
    assert.match(out.join('\n'), /service number/);
    assert.match(out.join('\n'), /printout/);
});

test('suite topic still retires once the code is read aloud, the card is taken or the fate is set', () => {
    const base = { mole_identified: true, all_flags_submitted: true };
    assert.ok(!hubChoices({ ...base, named_on_evidence: true }).texts.some(t => TOPIC.test(t)));
    assert.ok(!hubChoices({ ...base, suite_code_found: true }).texts.some(t => TOPIC.test(t)));
    assert.ok(!hubChoices({ ...base, fate_decided: true }).texts.some(t => TOPIC.test(t)));
    assert.ok(!hubChoices({ mole_identified: false, all_flags_submitted: true }).texts.some(t => TOPIC.test(t)));
});

test('suite topic also shows before the flags are all in', () => {
    assert.ok(hubChoices({ mole_identified: true, all_flags_submitted: false }).texts.some(t => TOPIC.test(t)));
});

test('HaX chain-in text no longer says to walk straight in', () => {
    const erb = read('scenario.json.erb');
    assert.doesNotMatch(erb, /south of the Crypto Lab\. Finish it\./);
    assert.match(erb, /behind a keypad\."/); // R2 slice 2 (m5): the way-in text is its own guarded mapping
    assert.match(erb, /"message": "Ask me if you need the way in\."/);
    const ink = read('ink/m08_phone_agent_0x99.ink');
    assert.match(ink, /Get the suite open first\./);
});
