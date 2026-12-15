// m04 blind-playtest minors (BP-5, BP-6), tmp/handover/playtesters/blind_m04_main.md:
//   BP-5 Vance's "A few more questions about the facility." (cover route) is once-only.
//   BP-6 the Relay card task reads in plain words, not "off the cell".
// Run with: node --test test/js/m04-blind-minors.test.mjs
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
const dir = join(root, 'scenarios/m04_critical_failure');
const erb = readFileSync(join(dir, 'scenario.json.erb'), 'utf8');
const ink = (n) => readFileSync(join(dir, 'ink', n + '.json'), 'utf8').replace(/^﻿/, '');

const MORE = /^A few more questions/;

test('BP-5: "A few more questions" can be asked once, then it is gone', () => {
    const s = new Story(ink('m04_npc_robert_vance'));
    s.variablesState.vance_met = true;
    s.variablesState.vance_is_ally = false;
    s.ChoosePathString('vance_hub');
    const run = () => { let t = ''; while (s.canContinue) t += s.Continue(); return t; };
    run();
    let idx = s.currentChoices.findIndex((c) => MORE.test(c.text));
    assert.ok(idx >= 0, 'offered the first time');
    s.ChooseChoiceIndex(idx);
    const answer = run();
    assert.match(answer, /Three banks, nine on the module swap/);
    idx = s.currentChoices.findIndex((c) => MORE.test(c.text));
    assert.equal(idx, -1, 'not offered again, so the line cannot loop');
    assert.ok(s.currentChoices.some((c) => /That's all for now/.test(c.text)), 'the hub still has a way out');
});

test('BP-6: the Relay card task says whose card and what it is', () => {
    const m = erb.match(/"taskId": "neutralize_operative_relay",\s*"title": "([^"]+)"/);
    assert.ok(m, 'task found');
    assert.match(m[1], /Relay/);
    assert.match(m[1], /Level 2 card/); // S3-26 shortened the title
    assert.doesNotMatch(m[1], /\bcell\b/i);
});
