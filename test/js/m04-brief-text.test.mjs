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
    "Voltage has his hand on the trigger, and the shutdown only holds once he's dealt with. I want him breathing. He knows things.",
    "Grid control will release the load once Nightshade has his reading, you've shown how they got in, and the site is secure.",
];
const GONE = [
    "physics doesn't lie", 'Voltage alive, if you can', 'Take Voltage if you can', 'Find Vance first',
    'walks the inverter room', 'If it comes to a fight, keep your head', "count on quiet lasting",
    'What\'s the target?', 'A grid battery site, and ENTROPY are inside it', 'routine audit that came early', 'Three operatives on site', 'the one the directive named', 'your cover goes with his',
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
// Friction trim (16 Dec): three once-only topics, then orders and a required stance choice.
const ALL_TOPICS = [/What happens if it fires/, /Who's running it on site/, /something bigger/, /What are my orders/, /Stop the trigger/];
const NO_TOPICS = [/What are my orders/, /Stop the trigger/];
const TRIGGER_FIRST = [/What are my orders/, /The trigger first/];

// Count choice screens (each time the story stops with choices) on a path.
function screens(prefer) {
    const s = new Story(raw); s.ChoosePathString('start');
    let n = 0;
    for (let i = 0; i < 200; i++) {
        while (s.canContinue) s.Continue();
        if (!s.currentChoices.length) break;
        n++;
        let idx = 0;
        for (const p of prefer) {
            const f = s.currentChoices.findIndex((c) => p.test(c.text));
            if (f >= 0) { idx = f; break; }
        }
        s.ChooseChoiceIndex(idx);
    }
    return n;
}

test('the three new lines each appear once when every topic is asked', () => {
    const t = play(ALL_TOPICS);
    for (const l of NEW_LINES) assert.equal(count(t, l), 1, l);
});

test('the orders hold the new Vance and reading lines on every path', () => {
    for (const prefer of [ALL_TOPICS, NO_TOPICS, TRIGGER_FIRST]) {
        const t = play(prefer);
        assert.equal(count(t, 'Find Robert Vance. He runs the site and knows its systems, but he doesn\'t know about ENTROPY. Read him before you tell him anything.'), 1);
        assert.equal(count(t, 'Then get Nightshade his reading in Hall 1.'), 1);
        assert.equal(count(t, "Grid control will release the load once Nightshade has his reading, you've shown how they got in, and the site is secure."), 1);
        assert.equal(count(t, "Voltage has his hand on the trigger, and the shutdown only holds once he's dealt with. I want him breathing. He knows things."), 1);
    }
});

test('none of the deleted or re-worded lines survive on any path', () => {
    for (const prefer of [ALL_TOPICS, NO_TOPICS, TRIGGER_FIRST]) {
        const t = play(prefer);
        for (const g of GONE) assert.ok(!t.includes(g), g);
    }
});

test('the briefing is at most five choice screens and two at least', () => {
    assert.equal(screens(ALL_TOPICS), 5);
    assert.equal(screens(NO_TOPICS), 2);
    assert.equal(screens(TRIGGER_FIRST), 2);
});

test('the opening has no choice and the topics are once-only', () => {
    const s = new Story(raw); s.ChoosePathString('start');
    while (s.canContinue) s.Continue();
    assert.deepEqual(s.currentChoices.map((c) => c.text), [
        'What happens if it fires?', "Who's running it on site?",
        'Is this part of something bigger?', "I've got what I need. What are my orders?",
    ]);
    s.ChooseChoiceIndex(0);
    while (s.canContinue) s.Continue();
    assert.equal(s.currentChoices.length, 3);
});

test('the stance choice is required and sets promised_voltage_alive only for the promise', () => {
    const run = (stance) => {
        const s = new Story(raw); s.ChoosePathString('start');
        const tags = [];
        for (let i = 0; i < 50; i++) {
            while (s.canContinue) { s.Continue(); tags.push(...(s.currentTags || [])); }
            if (!s.currentChoices.length) break;
            const idx = s.currentChoices.findIndex((c) => stance.test(c.text) || /What are my orders/.test(c.text));
            s.ChooseChoiceIndex(idx >= 0 ? idx : 0);
        }
        return tags;
    };
    assert.ok(run(/Stop the trigger/).includes('set_global:promised_voltage_alive:true'));
    assert.ok(!run(/The trigger first/).includes('set_global:promised_voltage_alive:true'));
});

test('blackout_named is set by the site topic', () => {
    const s = new Story(raw); s.ChoosePathString('start');
    while (s.canContinue) s.Continue();
    s.ChooseChoiceIndex(1);
    const tags = [];
    while (s.canContinue) { s.Continue(); tags.push(...(s.currentTags || [])); }
    assert.ok(tags.includes('set_global:blackout_named:true'));
});

test('closing lines', () => {
    const t = play(ALL_TOPICS);
    assert.match(t, /Good luck\.\n/);
    assert.match(t, /Stay alert\. They're expecting somebody\./);
    assert.match(t, /Relay walks Hall 2\./);
    assert.match(t, /Attacks across the region/);
    assert.match(t, /No backup\. Brief the local police and we brief ENTROPY\. I'm on the phone the whole way\. Call me\./);
});
