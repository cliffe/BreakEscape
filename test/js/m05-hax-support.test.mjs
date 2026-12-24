// HaX support line: never a wrong next step, never a stale offer.
// Run with: node test/js/m05-hax-support.test.mjs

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
const json = readFileSync(join(root, 'scenarios/m05_insider_trading/ink/m05_phone_agent_0x99.json'), 'utf8').replace(/^﻿/, '');

// Plays one knot up to its first choice.
function say(knot, vars) {
    const s = new Story(json);
    for (const [k, v] of Object.entries(vars || {})) s.variablesState[k] = v;
    s.ChoosePathString(knot);
    let out = '';
    while (s.canContinue) out += s.Continue();
    return out;
}

const both = /Ask him for the server-room password, and for an office spare/;
const spareOnly = /He'll give you an office spare once you've got grounds to search one/;

test('Patricia KO relay: password still wanted', () => {
    for (const office_card_obtained of [false, true]) {
        const out = say('on_patricia_ko_relay', { office_card_obtained });
        assert.match(out, both);
        assert.doesNotMatch(out, spareOnly);
    }
});

test('Patricia KO relay: password held, only the spare to come', () => {
    const out = say('on_patricia_ko_relay', { server_password_obtained: true });
    assert.match(out, spareOnly);
    assert.doesNotMatch(out, both);
});

test('Patricia KO relay: nothing to ask Owen for', () => {
    for (const vars of [{ owen_ko: true }, { server_password_obtained: true, office_card_obtained: true }]) {
        const out = say('on_patricia_ko_relay', vars);
        assert.match(out, /I've printed you a contractor pass/);
        assert.doesNotMatch(out, /Owen/);
    }
});

test('front-door reason: with a motive, HaX asks only for the exfil proof', () => {
    const out = say('hax_log_reason_right', { found_medical_bills: true });
    assert.match(out, /Now get me proof it's leaving\./);
    assert.doesNotMatch(out, /find me why/);
});

test('front-door reason: the other two branches are unchanged', () => {
    assert.match(say('hax_log_reason_right', {}), /Now find me why, and proof it's leaving\./);
    assert.match(say('hax_log_reason_right', { flag3_submitted: true }), /staged the portal manifest\. Now find me why\./);
});

test('flag 3 news: offers the sudo guide only while it is not yet given', () => {
    const vars = { flag1_submitted: true, flag2_submitted: true, flag3_submitted: true };
    const before = say('flag_news', vars);
    assert.match(before, /Ask me for the sudo guide\./);
    assert.doesNotMatch(before, /in your kit/);
    const after = say('flag_news', { ...vars, privesc_guide_hint_given: true });
    assert.match(after, /The sudo guide's in your kit\./);
    assert.doesNotMatch(after, /Ask me for the sudo guide/);
});

test('status after accusing Halloran: her desk only when she cannot answer', () => {
    const vars = { patricia_phone_available: true, halloran_accused: true };
    const up = say('report_progress', vars);
    assert.match(up, /Check it holds\. Where was she on the twenty-third\?/);
    assert.doesNotMatch(up, /Her desk/);
    const down = say('report_progress', { ...vars, halloran_ko: true });
    assert.match(down, /Check it holds\. Her desk in the lab may show where she was on the twenty-third\./);
    assert.doesNotMatch(down, /Where was she/);
});

test('status after accusing Halloran: no alibi nudge once the alibi is held', () => {
    const out = say('report_progress', { patricia_phone_available: true, halloran_accused: true, halloran_ko: true, found_halloran_alibi: true });
    assert.doesNotMatch(out, /Check it holds/);
});
