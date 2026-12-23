// m05 lines that must be true for what this player has done: no naming or office asks once
// Torres' fate is decided, Owen points at Security when Patricia is down, and Owen only says
// "like I said" about David when he has named him.
// Run with: node test/js/m05-stale-offers.test.mjs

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
const dir = join(root, 'scenarios/m05_insider_trading/ink');

function open(file, knot, vars) {
    const s = new Story(readFileSync(join(dir, file + '.json'), 'utf8').replace(/^\uFEFF/, ''));
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    s.ChoosePathString(knot);
    const out = drain(s);
    return { s, out, choices: () => s.currentChoices.map((c) => c.text) };
}

function drain(s) {
    let out = '';
    while (s.canContinue) out += s.Continue();
    return out;
}

function pick({ s }, pattern) {
    const i = s.currentChoices.findIndex((c) => pattern.test(c.text));
    assert.ok(i >= 0, `no choice ${pattern}: ${s.currentChoices.map((c) => c.text).join(' | ')}`);
    s.ChooseChoiceIndex(i);
    return drain(s);
}

const fates = ['arrest', 'combat_nonlethal', 'combat_lethal', 'public_exposure', 'turn_double_agent'];
const phone = { patricia_phone_available: true };

const asks = [
    ['m05_npc_patricia_morgan', 'hub', /I think I know who it is/, {}],
    ['m05_npc_patricia_morgan', 'request_authorization', /I need into David Torres' office/, { torres_suspected: true }],
    ['m05_npc_patricia_morgan', 'request_authorization', /I need a look inside someone's office/, {}],
    ['m05_phone_patricia', 'hub', /I know who it is/, phone],
    ['m05_phone_patricia', 'hub', /I need into David Torres' office/, { ...phone, torres_suspected: true }],
];

for (const [file, knot, ask, vars] of asks) {
    test(`${file}: ${ask.source} is offered before the fate and not after it`, () => {
        assert.ok(open(file, knot, vars).choices().some((c) => ask.test(c)), 'offered while open');
        for (const final_choice of fates) {
            const after = open(file, knot, { ...vars, final_choice }).choices();
            assert.ok(after.length, 'something is still on the menu');
            assert.ok(!after.some((c) => ask.test(c)), `${final_choice}: ${after.join(' | ')}`);
        }
    });
}

const owen = (knot, vars) => open('m05_npc_owen_gallagher', knot, vars);

test('Owen office spare: Security, not Patricia, when she is down', () => {
    const down = pick(owen('hub', { patricia_ko: true }), /spare cards for the offices/);
    assert.match(down, /They need Security's say-so\. Get your own people a name that stands up, and if Security messages me, the card's yours\./);
    assert.doesNotMatch(down, /Patricia/);
    const up = pick(owen('hub', {}), /spare cards for the offices/);
    assert.match(up, /They need Patricia\.[\s\S]*Tell Patricia who you think it is/);
    assert.doesNotMatch(up, /Security/);
});

test('Owen logs the clone to Security when Patricia is down', () => {
    const vars = { server_badge_obtained: true };
    const down = pick(owen('owen_clone_debrief', { ...vars, patricia_ko: true }), /^Log it/);
    assert.match(down, /It goes to Security tonight\. They'll want a word\./);
    assert.doesNotMatch(down, /Patricia/);
    const up = pick(owen('owen_clone_debrief', vars), /^Log it/);
    assert.match(up, /It goes to Patricia tonight\. She'll want a word\./);
});

test('Owen on the hallway once he has named David: no claim that he meant him already', () => {
    const named = owen('ask_torres', { owen_influence: 20, owen_named_torres: true }).out;
    assert.match(named, /And there's David, like I said\. He's in the hallway at night more than I am\./);
    assert.doesNotMatch(named, /That's who I meant/);
    const unnamed = owen('ask_torres', { owen_influence: 20 }).out;
    assert.match(unnamed, /I saw someone from crypto in the server hallway/);
    assert.doesNotMatch(unnamed, /David/);
});

// HaX's relay sets both authorisations when Patricia is knocked out.
const relayed = { patricia_ko: true, patricia_authorised_office: true, patricia_authorised_server: true };

test('Owen password prompt: Security, not Patricia, when she is down', () => {
    const down = owen('request_password', relayed).out;
    assert.match(down, /Give me a reason I can write in the log\. Or get Security to put their name to it\./);
    assert.doesNotMatch(down, /Patricia/);
    assert.match(owen('request_password', {}).out, /Or get Patricia to put her name to it\./);
});

test('Owen keeps the cover story from Security when Patricia is down', () => {
    const vars = { server_badge_obtained: true };
    const down = pick(owen('owen_clone_debrief', { ...vars, ...relayed }), /selling QDC's keys/);
    assert.match(down, /I want to know before Security does\./);
    assert.doesNotMatch(down, /Patricia/);
    assert.match(pick(owen('owen_clone_debrief', vars), /selling QDC's keys/), /I want to know before Patricia does\./);
});
