// Lab instructors: lab_malware_metasploit, lab_intro_linux and lab_feeling_blu menus never run out or
// lose a topic, and lab_intro_linux gives the lockpicking room key by either route, at most once. Runs the real compiled ink through inkjs.
// Run with: node test/js/lab-instructor-menus.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const load = (lab) => new Story(readFileSync(join(root, 'scenarios', lab, 'ink/instructor.json'), 'utf8').replace(/^﻿/, ''));

function run(story) {
    const tags = [];
    while (story.canContinue) { story.Continue(); tags.push(...(story.currentTags || []).map(t => t.trim())); }
    assert.ok(!story.hasError, String(story.currentErrors));
    return tags;
}
const jump = (story, knot) => { story.ChoosePathString(knot); return run(story); };
const texts = (story) => story.currentChoices.map(c => c.text);
function pick(story, text) {
    const i = texts(story).indexOf(text);
    assert.ok(i >= 0, `choice "${text}" offered, got ${JSON.stringify(texts(story))}`);
    story.ChooseChoiceIndex(i);
    return run(story);
}
function seeded(seed) {
    return () => (seed = (seed * 48271) % 2147483647) / 2147483647;
}

const READY = "I'm ready for the lab exercises";

// Every choice here is sticky, so what is offered depends only on where the story is.
const readyMemo = new Set();
function assertReadyReachable(story) {
    const key = JSON.stringify(texts(story));
    if (readyMemo.has(key)) return;
    const start = story.state.ToJson();
    const seen = new Set();
    const queue = [start];
    let found = false;
    while (queue.length && !found) {
        story.state.LoadJson(queue.shift());
        const sig = JSON.stringify(texts(story));
        if (seen.has(sig)) continue;
        seen.add(sig);
        if (texts(story).includes(READY)) { found = true; break; }
        const here = story.state.ToJson();
        const offered = texts(story).length;
        for (let i = 0; i < offered; i++) {
            story.state.LoadJson(here);
            story.ChooseChoiceIndex(i);
            run(story);
            queue.push(story.state.ToJson());
        }
    }
    story.state.LoadJson(start);
    assert.ok(found, `"ready" unreachable from ${key}`);
    readyMemo.add(key);
}

test('malware lab: 300 random walks of 60 choices never run out, and "ready" stays reachable', () => {
    for (let seed = 1; seed <= 300; seed++) {
        const rand = seeded(seed * 7919);
        const story = load('lab_malware_metasploit');
        jump(story, 'start');
        for (let step = 0; step < 60; step++) {
            assert.ok(story.currentChoices.length > 0, `seed ${seed} step ${step}: no choices`);
            assertReadyReachable(story);
            story.ChooseChoiceIndex(Math.floor(rand() * story.currentChoices.length));
            run(story);
        }
        assert.ok(story.currentChoices.length > 0, `seed ${seed}: ended with no choices`);
    }
});

test('malware lab: asking again repeats no reward or influence tag', () => {
    const story = load('lab_malware_metasploit');
    jump(story, 'start');
    const ask = () => pick(story, 'Why is it legal to distribute?').filter(t => t === 'influence_increased').length;
    assert.ok(pick(story, 'Introduction to Metasploit Framework').includes('influence_increased'));
    assert.ok(ask() > 0);
    const rapport = story.variablesState['instructor_rapport'];
    assert.equal(ask(), 0);
    assert.equal(story.variablesState['instructor_rapport'], rapport);
    assert.equal(story.variablesState['ethical_awareness'], 10);
});

const KEY_CHOICE = 'Can I have the key to the lockpicking room?';
const gives = (tags) => tags.filter(t => t === 'give_item:key').length;

// As in game: has_key mirrors the instructor's itemsHeld, vm_lab_flags_done is the scenario global.
function linux(flagsDone) {
    const story = load('lab_intro_linux');
    story.variablesState['has_key'] = true;
    story.variablesState['vm_lab_flags_done'] = flagsDone;
    jump(story, 'start');
    return story;
}

test('malware lab: no choice repeats a reward once every choice has been taken', () => {
    const story = load('lab_malware_metasploit');
    jump(story, 'start');
    const taken = new Map();
    // Always take the least-used choice offered, which works through every topic many times
    for (let step = 0; step < 1500; step++) {
        const keys = texts(story).map(text => `${story.state.currentChoices[0].sourcePath.split('.')[0]}|${text}`);
        let i = 0;
        keys.forEach((k, n) => { if ((taken.get(k) || 0) < (taken.get(keys[i]) || 0)) i = n; });
        taken.set(keys[i], (taken.get(keys[i]) || 0) + 1);
        story.ChooseChoiceIndex(i);
        const tags = run(story);
        if (step >= 1000) assert.ok(!tags.includes('influence_increased'), `step ${step}: reward repeated by ${keys[i]}`);
    }
});

test('linux lab: no key choice before the flags are done', () => {
    assert.ok(!texts(linux(false)).includes(KEY_CHOICE));
});

test('linux lab: the congratulations chat gives the key, and the hub does not offer it again', () => {
    const story = linux(true);
    assert.equal(gives(jump(story, 'flags_completed_congrats')), 1);
    story.variablesState['has_key'] = false;
    pick(story, 'Back to main menu');
    assert.ok(!texts(story).includes(KEY_CHOICE));
    assert.equal(gives(jump(story, 'flags_completed_congrats')), 0);
});

test('linux lab: a lost congratulations chat leaves the key collectable from the hub, once', () => {
    const story = linux(true);
    assert.equal(gives(pick(story, KEY_CHOICE)), 1);
    story.variablesState['has_key'] = false;
    pick(story, 'Thanks');
    assert.ok(!texts(story).includes(KEY_CHOICE));
    assert.equal(gives(jump(story, 'flags_completed_congrats')), 0);
});

test('linux lab: random walks with the event at any point never give the key twice', () => {
    for (let seed = 1; seed <= 100; seed++) {
        const rand = seeded(seed * 104729);
        const story = linux(false);
        const eventAt = Math.floor(rand() * 30);
        const eventChatLost = rand() < 0.5;
        let given = 0;
        const took = (tags) => {
            given += gives(tags);
            if (gives(tags)) story.variablesState['has_key'] = false;
        };
        for (let step = 0; step < 60; step++) {
            if (step === eventAt) {
                story.variablesState['vm_lab_flags_done'] = true;
                took(jump(story, eventChatLost ? 'linux_training_hub' : 'flags_completed_congrats'));
            }
            assert.ok(story.currentChoices.length > 0, `seed ${seed} step ${step}: no choices`);
            const offered = texts(story).indexOf(KEY_CHOICE);
            const i = offered >= 0 && rand() < 0.3 ? offered : Math.floor(rand() * story.currentChoices.length);
            story.ChooseChoiceIndex(i);
            took(run(story));
        }
        assert.ok(given <= 1, `seed ${seed}: key given ${given} times`);
    }
});

test('linux lab: finishing the flags aim sets vm_lab_flags_done', () => {
    const erb = readFileSync(join(root, 'scenarios/lab_intro_linux/scenario.json.erb'), 'utf8');
    assert.match(erb, /"eventPattern": "objective_aim_completed:complete_vm_lab",\s*"setGlobal": \{ "vm_lab_flags_done": true \}/);
    assert.match(erb, /"vm_lab_flags_done": false/);
});

const TOPICS = ['Learn about Linux basics and why it matters', 'Essential command-line skills', 'Learn the vi editor',
    'Piping between programs', 'Redirecting input and output', 'Basic Linux networking', 'Introduction to Kali Linux',
    'Remote shell access with SSH', 'Attacking SSH with Hydra'];

test('linux lab: every main-menu topic stays after a visit', () => {
    for (const topic of TOPICS) {
        const story = linux(false);
        pick(story, topic);
        jump(story, 'linux_training_hub');
        for (const t of TOPICS) assert.ok(texts(story).includes(t), `"${t}" gone after "${topic}"`);
    }
});

// Always take the least-used choice offered; after plenty of laps no reward may still be firing.
function assertNoRepeatReward(story) {
    const taken = new Map();
    for (let step = 0; step < 4000; step++) {
        const here = story.state.currentChoices[0].sourcePath.split('.')[0];
        const keys = texts(story).map(text => `${here}|${text}`);
        let i = 0;
        keys.forEach((k, n) => { if ((taken.get(k) || 0) < (taken.get(keys[i]) || 0)) i = n; });
        taken.set(keys[i], (taken.get(keys[i]) || 0) + 1);
        story.ChooseChoiceIndex(i);
        const tags = run(story);
        if (step >= 3000) assert.ok(!tags.some(t => t === 'influence_increased'), `step ${step}: reward repeated by ${keys[i]}`);
    }
}

test('linux lab: topics can be revisited without repeating a reward', () => assertNoRepeatReward(linux(false)));

function walks(make) {
    for (let seed = 1; seed <= 300; seed++) {
        const rand = seeded(seed * 7919);
        const story = make(rand);
        for (let step = 0; step < 60; step++) {
            assert.ok(story.currentChoices.length > 0, `seed ${seed} step ${step}: no choices`);
            story.ChooseChoiceIndex(Math.floor(rand() * story.currentChoices.length));
            run(story);
        }
    }
}

test('linux lab: 300 random walks of 60 choices never run out', () => walks(() => linux(false)));

function ctf() {
    const story = load('lab_feeling_blu');
    jump(story, 'choose_path');
    pick(story, 'Pure CTF mode - minimal guidance, maximum challenge');
    return story;
}
const said = (story, knot) => {
    story.ChoosePathString(knot);
    const lines = [];
    while (story.canContinue) { const l = story.Continue().trim(); if (l) lines.push(l); }
    return lines;
};

test('feeling blu: the CTF introduction is said once, and a return is not bare', () => {
    const story = ctf();
    assert.deepEqual(said(story, 'ctf_mode_hub'), ['Target: A web server running on your victim VM.']);
});

test('feeling blu: "That\'s all for now" keeps a CTF player on the CTF menu', () => {
    const story = ctf();
    pick(story, "That's all for now");
    assert.ok(texts(story).includes('What tools should I start with?'));
});

test('feeling blu: the web tools submenu goes back to whichever menu it came from', () => {
    const story = ctf();
    pick(story, 'Tell me about the web security tools');
    pick(story, 'Back to the challenge menu');
    assert.ok(texts(story).includes('What tools should I start with?'));
    pick(story, 'I want to switch to guided mode');
    pick(story, 'Tell me about web security tools first');
    pick(story, 'Back to the challenge menu');
    assert.ok(texts(story).includes('Show me the complete solution'));
});

test('feeling blu: 300 random walks of 60 choices never run out', () => walks((rand) => {
    const story = load('lab_feeling_blu');
    jump(story, rand() < 0.5 ? 'start' : 'choose_path');
    return story;
}));
