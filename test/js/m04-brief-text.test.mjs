// m04 S4: the opening briefing text (PLAN/S4_brief.md S4-01 to S4-14).
// Run with: node --test test/js/m04-brief-text.test.mjs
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
const raw = readFileSync(join(root, 'scenarios/m04_critical_failure/ink/m04_opening_briefing.json'), 'utf8').replace(/^﻿/, '');

const NEW_LINES = [
    "Someone inside has already let them in, and I can't say who. Keep your cover tight until you know.",
    "Whoever cut the interlocks only wins at eight o'clock if the trigger holder is still there. Stop him, then the shutdown works.",
    'Grid control will release the load once Nightshade has his reading and the site is secure.',
];
const GONE = [
    "physics doesn't lie", 'Voltage alive, if you can', 'Take Voltage if you can', 'Find Vance first',
    'walks the inverter room', 'If it comes to a fight, keep your head', "count on quiet lasting",
    'What\'s the target?', 'the one the directive named', 'your cover goes with his',
];

// Walk the brief, taking the first choice whose text matches one of `prefer` (else the first).
function play(prefer) {
    const s = new Story(raw); s.ChoosePathString('start');
    let text = '';
    for (let i = 0; i < 200; i++) {
        while (s.canContinue) text += s.Continue() + '\n';
        if (!s.currentChoices.length) break;
        let idx = 0;
        for (const p of prefer) {
            const f = s.currentChoices.findIndex((c) => p.test(c.text));
            if (f >= 0) { idx = f; break; }
        }
        text += `[choice] ${s.currentChoices[idx].text}\n`;
        s.ChooseChoiceIndex(idx);
    }
    return text;
}
const count = (t, f) => t.split(f).length - 1;
const ORDERS = [/What are my orders/, /Then Voltage is our way/, /Got it/];
const THROUGH = [/timeline/, /combat|Four of them/, /Stop the trigger/, /orders/, /Voltage is our way/, /Got it/];

test('the three new lines each appear once on the orders path', () => {
    const t = play(ORDERS);
    for (const l of NEW_LINES) assert.equal(count(t, l), 1, l);
});

test('none of the deleted or re-worded lines survive on any path', () => {
    for (const prefer of [ORDERS, THROUGH, [/timeline/, /Four of them/, /Stop the trigger/, /orders/, /What if I need backup/, /Solo/]]) {
        const t = play(prefer);
        for (const g of GONE) assert.ok(!t.includes(g), g);
    }
});

test('choice text and the promise route', () => {
    const s = new Story(raw); s.ChoosePathString('start');
    while (s.canContinue) s.Continue();
    assert.ok(s.currentChoices.some((c) => c.text === "I'm ready. Go."));
    const t = play(THROUGH);
    assert.match(t, /Good luck\.\n/);
    assert.match(t, /Stay alert\. They're expecting somebody\./);
    assert.match(t, /Relay walks Hall 2\./);
    assert.match(t, /Attacks across the region/);
});
