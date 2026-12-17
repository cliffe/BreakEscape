// m06 confirm minors: Dani's optional task stays reachable, hub siblings stay on the hub,
// and HaX's fund call closes the freeze/watch choice once the fund is decided.
// Run with: node test/js/m06-confirm-minors.test.mjs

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
const dir = join(root, 'scenarios/m06_follow_the_money/ink');
const load = (n) => readFileSync(join(dir, n), 'utf8').replace(/^﻿/, '');

// Drive a story: run to the next choice point, collecting text and tags.
function runTo(s) {
    let text = '';
    const tags = [];
    while (s.canContinue) { text += s.Continue(); tags.push(...(s.currentTags || [])); }
    return { text, tags };
}
function pick(s, re) {
    const i = s.currentChoices.findIndex((c) => re.test(c.text));
    assert.ok(i >= 0, 'choice present: ' + re + ' in [' + s.currentChoices.map((c) => c.text).join(' | ') + ']');
    s.ChooseChoiceIndex(i);
    return runTo(s);
}
const has = (s, re) => s.currentChoices.some((c) => re.test(c.text));

function dani() {
    const s = new Story(load('m06_npc_trader.json'));
    s.ChoosePathString('start');
    runTo(s);
    return s;
}

test('trader: Monero then mixing leaves the launder question on the hub, and it completes the task', () => {
    const s = dani();
    pick(s, /standard audit/);
    pick(s, /Monero/);
    pick(s, /How does the mixing work/);
    assert.ok(has(s, /Is this place being used to launder/), 'launder option kept on the hub');
    pick(s, /Is this place being used to launder/);
    pick(s, /noticed something/);
    assert.ok(s.variablesState['trader_flagged'] === true, 'flag set');
    assert.ok(!has(s, /Is this place being used to launder/), 'gone once taken through');
});

test('trader: the complete_task tag fires on the flagged-wallets knot', () => {
    const s = dani();
    pick(s, /standard audit/);
    pick(s, /Monero/);
    pick(s, /launder/);
    const r = pick(s, /noticed something/);
    assert.ok(r.tags.some((t) => /complete_task:question_the_trader/.test(t)), 'task tag emitted');
});

test('trader: the wallet tip is reachable in three picks and the tag rides the ENTROPY line', () => {
    const s = dani();
    pick(s, /standard audit/);
    pick(s, /Is this place being used to launder/);
    assert.ok(has(s, /You've noticed something/), 'tip stays on the hub after the launder answer');
    s.ChooseChoiceIndex(s.currentChoices.findIndex((c) => /noticed something/.test(c.text)));
    let tagged = null;
    while (s.canContinue) {
        const line = s.Continue();
        if ((s.currentTags || []).some((t) => /complete_task:question_the_trader/.test(t))) tagged = line;
    }
    assert.ok(tagged && /ENTROPY/.test(tagged), 'task tag rides the ENTROPY line');
    assert.ok(!has(s, /noticed something/), 'tip gone once heard');
    assert.ok(has(s, /That's all, thanks/), 'sticky exit kept');
});

test('trader: single-answer topics return straight to the hub (no one-option sub-menus)', () => {
    const s = dani();
    pick(s, /What does this place actually do/);
    pick(s, /How much goes through/);
    assert.ok(has(s, /Is that Monero surge suspicious/), 'reporting question now on the hub');
    pick(s, /Is that Monero surge suspicious/);
    assert.ok(!has(s, /Is that Monero surge suspicious/), 'taken, gone');
    assert.ok(has(s, /That's all, thanks/), 'sticky exit kept');
});

test('trader: the privacy-coin route does not hide the Monero question', () => {
    const s = dani();
    pick(s, /What does this place actually do/);
    pick(s, /privacy coins/);
    pick(s, /religion/);
    assert.ok(has(s, /Why is so much of this in Monero/), 'Monero question still on the hub');
    assert.ok(has(s, /Privacy also hides crime/), 'untaken sibling kept');
    assert.ok(!has(s, /religion/), 'taken sibling gone');
});

test('analyst: forensics and pattern siblings stay on the hub', () => {
    const s2 = new Story(load('m06_npc_analyst.json'));
    s2.ChoosePathString('start');
    runTo(s2);
    pick(s2, /What transactions/);
    pick(s2, /Show me/);
    pick(s2, /reported this/);
    assert.ok(has(s2, /forensics side/), 'hub reached');
    pick(s2, /forensics side/);
    pick(s2, /Monero/);
    pick(s2, /logs can see/);
    assert.ok(has(s2, /What patterns indicate illegal activity/), 'untaken forensics sibling kept');
    assert.ok(!has(s2, /Can you trace privacy coins/), 'taken forensics sibling gone');
    assert.ok(!has(s2, /Has anything in the flow/), 'S7: the pattern walk-through already happened, duplicate route hidden');
    pick(s2, /What do you think it means/);
    assert.ok(has(s2, /Can you identify the source wallets/), 'untaken pattern sibling kept');
});

test('HaX fund call: freeze or watch is closed once the fund is decided', () => {
    const open = new Story(load('m06_phone_agent_0x99.json'));
    open.ChoosePathString('on_architects_fund_discovered');
    let t = runTo(open).text;
    assert.ok(/still in the wallet/.test(t), 'undecided: the pending line plays');
    t += pick(open, /advances already went/).text;
    assert.ok(/Which leaves you a choice/.test(t), 'undecided: the choice is offered');

    const done = new Story(load('m06_phone_agent_0x99.json'));
    done.variablesState['assets_decided'] = true;
    done.ChoosePathString('on_architects_fund_discovered');
    let d = runTo(done).text;
    assert.ok(!/still in the wallet/.test(d), 'decided: no pending line');
    d += pick(done, /advances already went/).text;
    assert.ok(!/Which leaves you a choice|Freeze it|Or watch it/.test(d), 'decided: no freeze or watch offer');
    assert.ok(!/only touches what hasn/.test(d), 'decided: no open-decision line');
    assert.ok(done.currentChoices.length === 0, 'decided: no choices left');
});

// Blind-playtest minors (round 2): the scenario text and placement pins.
test('m06 checklist names the year by the Rev. line; brochure sits within reach; tracer links persist', () => {
    const erb = readFileSync(join(root, 'scenarios/m06_follow_the_money/scenario.json.erb'), 'utf8');
    assert.match(erb, /year of this revision/);
    // The wordlist grant is one trust threshold now: the old repeat-ask flag is gone from scenario and ink.
    assert.doesNotMatch(erb, /asked_passwords/);
    assert.doesNotMatch(readFileSync(join(root, 'scenarios/m06_follow_the_money/ink/m06_npc_irina_volkova.ink'), 'utf8'), /asked_passwords/);
    assert.doesNotMatch(erb, /<crypto term, lowercase> \+ <four-digit current year>/);
    const b = erb.slice(erb.indexOf('"hashchain_brochure"'));
    assert.match(b.slice(0, 1500), /"position":\s*\{\s*"x":\s*4\.4,\s*"y":\s*2\.5\s*\}/);
    // onMatched keys must be the deposit ids, and each global sits inside globalVariables.
    const om = erb.match(/"onMatched"\s*=>\s*\{([^}]*)\}/);
    assert.ok(om, 'onMatched present');
    const pairs = [...om[1].matchAll(/"(\w+)"\s*=>\s*"(\w+)"/g)].map(m => [m[1], m[2]]);
    assert.deepEqual(pairs, [['dep_ransom', 'tracer_matched_ransom'], ['dep_zeroday', 'tracer_matched_zeroday'], ['dep_social', 'tracer_matched_social']]);
    const depIds = [...erb.slice(erb.indexOf('"deposits" =>')).slice(0, 2500).matchAll(/"id" => "(dep_\w+)"/g)].map(m => m[1]);
    assert.deepEqual(depIds.slice(0, 3), pairs.map(p => p[0]));
    const gv = erb.slice(erb.indexOf('"globalVariables"'));
    const gvBlock = gv.slice(0, gv.indexOf('\n  },'));
    for (const [, g] of pairs) assert.match(gvBlock, new RegExp('"' + g + '":\\s*false'), g + ' declared in globalVariables');
});
