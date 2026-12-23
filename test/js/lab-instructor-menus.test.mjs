// Lab instructors: lab_malware_metasploit, lab_intro_linux and lab_feeling_blu menus never run out or
// lose a topic, a goodbye ends the chat, answers stay in their topic, and lab_intro_linux gives the lockpicking room key by either route, at most once. Runs the real compiled ink through inkjs.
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

test('malware lab: the finish task ticks on "finished", never on "ready"', () => {
    const FINISH = 'complete_task:complete_instruction_task';
    for (const entry of ['start', 'intro_timed']) {
        const story = load('lab_malware_metasploit');
        const opening = jump(story, entry);
        assert.ok(opening.includes('complete_task:talk_to_instructor'), `${entry}: talking ticks the talk task`);
        assert.ok(!opening.includes(FINISH));
        assert.ok(!pick(story, READY).includes(FINISH), 'being ready is not being finished');
        assert.ok(pick(story, "I've finished the lab exercises").includes(FINISH));
        assert.ok(texts(story).includes(READY), 'the menu is still there afterwards');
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

// Main-menu choice: the topics in its group (null: the choice is itself a topic)
const TOPICS = {
    'Linux and Kali: what they are and why we use them': ['Learn about Linux basics and why it matters', 'Introduction to Kali Linux'],
    'Working at the command line': ['Essential command-line skills', 'Learn the vi editor', 'Piping between programs', 'Redirecting input and output'],
    'Networks and SSH': ['Basic Linux networking', 'Remote shell access with SSH'],
    'Attacking SSH with Hydra': null,
};

test('linux lab: every topic stays, in the main menu and its group, after a visit', () => {
    for (const [choice, topics] of Object.entries(TOPICS)) {
        for (const topic of topics || [null]) {
            const story = linux(false);
            pick(story, choice);
            if (topic) pick(story, topic);
            jump(story, 'linux_training_hub');
            for (const c of Object.keys(TOPICS)) assert.ok(texts(story).includes(c), `"${c}" gone after "${topic || choice}"`);
            if (!topic) continue;
            pick(story, choice);
            for (const t of topics) assert.ok(texts(story).includes(t), `"${t}" gone after "${topic}"`);
        }
    }
});

const LAST_HINTS = ["Go over the hints on commands again", "Go over the hints on connecting with SSH again", "Go over the hints on Hydra again", "Go over the hints on finding the flags again"];

test('linux lab: each finished ladder can be gone over again', () => {
    const story = linux(false);
    pick(story, "I'd like a hint");
    for (let step = 0; step < 30; step++) {
        const next = texts(story).find(t => !LAST_HINTS.includes(t) && !/^(Back to|That's all)/.test(t))
            || LAST_HINTS[step % LAST_HINTS.length];
        if (texts(story).includes(next)) pick(story, next);
        else pick(story, texts(story).find(t => LAST_HINTS.includes(t)));
    }
    assert.deepEqual(texts(story).filter(t => LAST_HINTS.includes(t)).sort(), [...LAST_HINTS].sort());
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
    assert.deepEqual(said(story, 'ctf_mode_hub'), ['What do you need?']);
});

test('feeling blu: "That\'s all for now" keeps a CTF player on the CTF menu', () => {
    const story = ctf();
    pick(story, "That's all for now");
    assert.ok(texts(story).includes('What tools should I start with?'));
});

test('feeling blu: the web tools submenu goes back to whichever menu it came from', () => {
    const story = ctf();
    pick(story, 'Tell me about the web security tools');
    pick(story, 'Back to main menu');
    assert.ok(texts(story).includes('What tools should I start with?'));
    pick(story, 'I want to switch to guided mode');
    pick(story, 'Scanning and web tools');
    pick(story, 'Dirb, Nikto and OWASP ZAP');
    pick(story, 'Back to main menu');
    assert.ok(texts(story).includes('Scanning and web tools'));
});

test('feeling blu: 300 random walks of 60 choices never run out', () => walks((rand) => {
    const story = load('lab_feeling_blu');
    jump(story, rand() < 0.5 ? 'start' : 'choose_path');
    return story;
}));

// ── The other lab instructors and the locksmiths ────────────────────────────
const inkStory = (lab, npc) => new Story(readFileSync(join(root, 'scenarios', lab, `ink/${npc}.json`), 'utf8').replace(/^﻿/, ''));
const locksmith = (lab) => ({
    name: `${lab} locksmith`, hubs: ['hub'], make: () => inkStory(lab, 'locksmith'), locks: true,
});
// hubs: the main menu knots, where walks stop. groups: menus of topics one step down from the main menu,
// which walks pass through to reach the topics themselves.
const instructor = (lab, hubs, entry = 'start', before, groups = []) => ({
    name: `${lab} ${hubs[0]}`, hubs, groups, make: () => inkStory(lab, 'instructor'), entry, before,
});
const BLU_GROUPS = ['recon_topics', 'exploit_topics', 'after_topics'];
const SWEPT = [
    instructor('lab_malware_metasploit', ['malware_hub', 'malware_hub_menu']),
    instructor('lab_intro_linux', ['linux_training_hub', 'linux_training_hub_menu'], 'start', undefined, ['background_topics', 'command_line_topics', 'network_topics']),
    instructor('lab_exploitation', ['exploitation_hub', 'exploitation_menu'], 'start', undefined, ['scanning_topics', 'exploit_topics', 'armitage_topics']),
    instructor('lab_post_exploitation', ['post_exploit_hub', 'post_exploit_menu'], 'start', undefined, ['foothold_topics', 'escalation_topics', 'meterpreter_topics']),
    instructor('lab_scanning', ['scanning_hub', 'scanning_menu'], 'start', undefined, ['live_host_topics', 'port_topics', 'service_topics', 'nmap_topics']),
    instructor('lab_vulnerabilities', ['vulnerability_hub', 'vulnerability_menu']),
    instructor('lab_vulnerability_analysis', ['vuln_scan_hub', 'vuln_scan_menu']),
    instructor('lab_encoding_encryption', ['crypto_hub', 'crypto_menu']),
    instructor('lab_feeling_blu', ['guided_mode_hub', 'ctf_mode_hub', 'guided_mode_menu', 'ctf_mode_menu'], 'choose_path', 'Guided mode - walk me through the techniques', BLU_GROUPS),
    instructor('lab_feeling_blu', ['ctf_mode_hub', 'guided_mode_hub', 'ctf_mode_menu', 'guided_mode_menu'], 'choose_path', 'Pure CTF mode - minimal guidance, maximum challenge', BLU_GROUPS),
    locksmith('lab_intro_linux'),
    locksmith('lab_vulnerabilities'),
];
const EXIT = /^That's (all|I need)/;
// Choices that go back a level, by the labels these labs use
const BACK = /^(Back\b|Got |Understood$|Makes sense$|Sounds powerful$|Clear walkthrough$|I've got the concept$|I'm ready to try it$|I'll learn the basics$|Thanks$)/;

function open(lab) {
    const story = lab.make();
    if (lab.locks) story.variablesState['has_lockpick'] = true;
    jump(story, lab.entry || 'start');
    if (lab.before) pick(story, lab.before);
    return story;
}
const atHub = (lab, story) => lab.hubs.some(h => story.state.currentChoices[0]?.sourcePath.split('.')[0] === h);
const atGroup = (lab, story) => (lab.groups || []).some(g => story.state.currentChoices[0]?.sourcePath.split('.')[0] === g);
function choose(story, i) {
    story.ChooseChoiceIndex(i);
    const lines = [];
    const tags = [];
    while (story.canContinue) {
        const line = story.Continue().trim();
        if (line) lines.push(line);
        tags.push(...(story.currentTags || []).map(t => t.trim()));
    }
    assert.ok(!story.hasError, String(story.currentErrors));
    return { lines, tags };
}
const SCORES = ['instructor_rapport', 'exploitation_mastery', 'post_exploit_mastery', 'scanning_ethics',
    'exploitation_ethics', 'vuln_scanning_mastery', 'ctf_mastery'];
const score = (story) => SCORES.reduce((sum, v) => sum + (Number(story.variablesState[v]) || 0), 0);

const knotOf = (story) => story.state.currentChoices[0].sourcePath.split('.')[0];

// Every menu reachable by choosing, keyed by what it offers
function menus(lab) {
    const story = open(lab);
    const seen = new Map();
    const queue = [story.state.ToJson()];
    while (queue.length) {
        const state = queue.shift();
        story.state.LoadJson(state);
        if (!story.currentChoices.length) continue;
        const offered = texts(story);
        const key = JSON.stringify([knotOf(story), offered]);
        if (seen.has(key)) continue;
        seen.set(key, state);
        for (let i = 0; i < offered.length; i++) {
            story.state.LoadJson(state);
            choose(story, i);
            queue.push(story.state.ToJson());
        }
    }
    return { story, states: [...seen.values()] };
}

// Per instructor: how many (menu, choice) pairs pay a reward when taken on the shortest fresh route to
// that menu, and the score points those choices pay in total. A gate that never opens lowers both.
const FIRST_VISIT = {
    'lab_exploitation exploitation_hub': { choices: 50, points: 270 },
    'lab_post_exploitation post_exploit_hub': { choices: 51, points: 275 },
    'lab_scanning scanning_hub': { choices: 62, points: 335 },
    'lab_vulnerabilities vulnerability_hub': { choices: 59, points: 301 },
    'lab_vulnerability_analysis vuln_scan_hub': { choices: 32, points: 180 },
    'lab_encoding_encryption crypto_hub': { choices: 26, points: 180 },
    'lab_feeling_blu guided_mode_hub': { choices: 32, points: 160 },
    'lab_feeling_blu ctf_mode_hub': { choices: 32, points: 160 },
    'lab_malware_metasploit malware_hub': { choices: 37, points: 306 },
    'lab_intro_linux linux_training_hub': { choices: 49, points: 438 },
};

for (const lab of SWEPT) {
    test(`${lab.name}: 300 random walks of 60 choices never run out`, () => walks(() => open(lab)));

    test(`${lab.name}: no reward or item tag is earned twice`, () => {
        for (const hasPick of lab.locks ? [true, false] : [true]) {
            const given = new Map();
            const count = (tags, step) => {
                // Malware re-sends its task tag on every "finished"; the server ignores the repeat
                const resent = lab.name.startsWith('lab_malware') ? 'complete_task:complete_instruction_task' : '';
                for (const t of tags.filter(t => /^(give_item|complete_task|unlock_task)/.test(t) && t !== resent)) {
                    given.set(t, (given.get(t) || 0) + 1);
                    assert.equal(given.get(t), 1, `step ${step}: ${t} again`);
                }
            };
            const story = lab.make();
            if (lab.locks) story.variablesState['has_lockpick'] = hasPick;
            // The locksmith hands the lockpick over in the opening lines, so count those too
            count(jump(story, lab.entry || 'start'), 'start');
            if (lab.before) pick(story, lab.before);
            const taken = new Map();
            let settled;
            for (let step = 0; step < 4000; step++) {
                assert.ok(story.currentChoices.length, `step ${step}: no choices`);
                const keys = texts(story).map(text => `${knotOf(story)}|${text}`);
                let i = 0;
                keys.forEach((k, n) => { if ((taken.get(k) || 0) < (taken.get(keys[i]) || 0)) i = n; });
                taken.set(keys[i], (taken.get(keys[i]) || 0) + 1);
                const { tags } = choose(story, i);
                count(tags, step);
                if (step === 3000) settled = score(story);
                if (step > 3000) {
                    assert.ok(!tags.includes('influence_increased'), `step ${step}: reward repeated by ${keys[i]}`);
                    assert.equal(score(story), settled, `step ${step}: score grew by ${keys[i]}`);
                }
            }
            if (lab.locks) assert.equal(given.get('give_item:lockpick') || 0, hasPick ? 1 : 0);
        }
    });

    if (!lab.locks) test(`${lab.name}: every reward can still be earned on a first visit`, () => {
        const { story, states } = menus(lab);
        const earned = new Map();
        for (const state of states) {
            story.state.LoadJson(state);
            const offered = texts(story);
            const knot = knotOf(story);
            offered.forEach((text, i) => {
                const key = `${knot}|${text}`;
                story.state.LoadJson(state);
                const before = score(story);
                const { tags } = choose(story, i);
                const points = score(story) - before;
                if (points || tags.includes('influence_increased')) earned.set(key, Math.max(points, earned.get(key) || 0));
            });
        }
        const points = [...earned.values()].reduce((a, b) => a + b, 0);
        assert.deepEqual({ choices: earned.size, points }, FIRST_VISIT[lab.name]);
    });

    test(`${lab.name}: every main-menu topic stays after a visit`, () => {
        const story = open(lab);
        const hub = lab.hubs[0];
        const start = story.state.ToJson();
        const offered = texts(story);
        const stay = offered.filter(t => !/^(Switch to CTF|I want to switch)/.test(t));
        offered.forEach((topic, i) => {
            if (EXIT.test(topic) || !stay.includes(topic)) return;
            story.state.LoadJson(start);
            choose(story, i);
            jump(story, hub);
            for (const t of stay) assert.ok(texts(story).includes(t), `"${t}" gone after "${topic}"`);
        });
    });

    if (!lab.locks) test(`${lab.name}: every submenu has a way back to the main menu`, () => {
        const { story, states } = menus(lab);
        for (const state of states) {
            story.state.LoadJson(state);
            if (atHub(lab, story)) continue;
            // A sub-topic may step back to its parent first, so allow a few levels
            for (let hop = 0; hop < 3 && !atHub(lab, story); hop++) {
                const main = texts(story).indexOf('Back to main menu');
                const i = main >= 0 ? main : texts(story).findIndex(t => BACK.test(t));
                assert.ok(i >= 0, `no way back from ${JSON.stringify(texts(story))}`);
                choose(story, i);
            }
            assert.ok(atHub(lab, story), `Back led to ${JSON.stringify(texts(story))}`);
        }
    });

    test(`${lab.name}: an answer does not replay the submenu introduction`, () => {
        const long = (lines) => lines.filter(l => l.length > 60);
        // Each topic's opening state and what was said on the way in. A group menu is passed through,
        // so its own introduction counts as part of each of its topics'.
        const story = open(lab);
        const start = story.state.ToJson();
        const entries = [];
        let groups = 0;
        texts(story).forEach((topic, i) => {
            if (EXIT.test(topic)) return;
            story.state.LoadJson(start);
            const intro = long(choose(story, i).lines);
            if (atHub(lab, story)) return;
            if (!atGroup(lab, story)) { entries.push({ topic, intro, state: story.state.ToJson() }); return; }
            groups++;
            const group = story.state.ToJson();
            texts(story).forEach((sub, j) => {
                if (EXIT.test(sub) || BACK.test(sub)) return;
                story.state.LoadJson(group);
                const more = long(choose(story, j).lines);
                if (atHub(lab, story) || atGroup(lab, story)) return;
                entries.push({ topic: `${topic} > ${sub}`, intro: [...intro, ...more], state: story.state.ToJson() });
            });
        });
        // every group menu met on the way must have given at least one topic to check
        assert.equal(new Set(entries.filter(e => e.topic.includes(' > ')).map(e => e.topic.split(' > ')[0])).size, groups, 'a group menu gave no topic to check');
        for (const { topic, intro, state: submenu } of entries) {
            story.state.LoadJson(submenu);
            const count = story.currentChoices.length;
            for (let j = 0; j < count; j++) {
                story.state.LoadJson(submenu);
                const answer = texts(story)[j];
                const { lines } = choose(story, j);
                if (atHub(lab, story)) continue;
                for (const l of intro) assert.ok(!lines.includes(l), `"${topic}" introduction replayed after "${answer}"`);
                // Back at the group: checked above, nothing deeper to walk
                if (atGroup(lab, story)) continue;
                // One level further down: answers that come back to the topic menu
                const deeper = story.state.ToJson();
                const more = story.currentChoices.length;
                for (let k = 0; k < more; k++) {
                    story.state.LoadJson(deeper);
                    const next = texts(story)[k];
                    const after = choose(story, k).lines;
                    if (atHub(lab, story)) continue;
                    for (const l of intro) assert.ok(!after.includes(l), `"${topic}" introduction replayed after "${answer}" then "${next}"`);
                }
            }
        }
    });

    if (lab.groups?.length) test(`${lab.name}: every group menu is reached from the main menu and leads back to it`, () => {
        const { story, states } = menus(lab);
        const reached = new Set();
        for (const state of states) {
            story.state.LoadJson(state);
            if (!atGroup(lab, story)) continue;
            reached.add(knotOf(story));
            for (const exit of ['Back to main menu', "That's all for now"]) assert.ok(texts(story).includes(exit), `${knotOf(story)}: no "${exit}"`);
            const group = knotOf(story);
            choose(story, texts(story).indexOf('Back to main menu'));
            assert.ok(atHub(lab, story), `${group}: "Back to main menu" does not reach the main menu`);
        }
        assert.deepEqual([...reached].sort(), [...lab.groups].sort());
    });
}

test('encoding lab: both exits say nothing after the goodbye, and the menu is still all there', () => {
    const lab = SWEPT.find(l => l.name.startsWith('lab_encoding_encryption'));
    const hubPrompt = (() => { const s = lab.make(); s.ChoosePathString('crypto_hub'); return s.Continue().trim(); })();
    for (const exit of ["That's all for now", "I'm ready for the practical challenges"]) {
        const story = open(lab);
        const menu = texts(story);
        const { lines, tags } = choose(story, menu.indexOf(exit));
        assert.ok(tags.includes('exit_conversation'), `${exit}: closes`);
        assert.ok(!lines.includes(hubPrompt), `${exit}: hub prompt after the goodbye`);
        if (exit.startsWith("That's")) assert.deepEqual(lines, []);
        assert.deepEqual(texts(story), menu);
    }
});

// The only words spoken on closing a chat from the main menu
const FAREWELL = {
    'lab_vulnerabilities vulnerability_hub': ['See you in the field, Agent.'],
    'lab_intro_linux linux_training_hub': ['See you in the field, Agent.'],
};
// Choices that move to another topic's menu on purpose
const LINKS = new Set([
    'Tell me about DES', 'Tell me about AES', 'Tell me about GPG', 'Tell me about the sudo vulnerability',
    'Tell me about creating a ping sweep script', 'Tell me about protocol analysis',
    'Tell me about reverse shells instead', 'What kinds of payloads are there?', 'Tell me more about msfconsole',
    'What about NAT and public IP addresses?', "What's a bind shell?", "What's a reverse shell?",
    'Tell me more about the causes',
    'What are the main types?', 'Tell me about payloads', 'Walk me through creating a Trojan', 'What about detection?',
    'Explain signature-based detection', 'Explain anomaly-based detection', 'Explain encoding', 'Explain template injection',
    'Show me the navigation commands', 'How do I work with files?', 'How do I get help when stuck?',
    'I want to see the full command reference', 'Can I have a command reference card?', 'Show me file manipulation commands', "Let's talk about attacking SSH",
]);

for (const lab of SWEPT.filter(l => !l.locks)) {
    test(`${lab.name}: a goodbye is the last thing said`, () => {
        const { story, states } = menus(lab);
        const prompts = new Set(lab.hubs.filter(h => h.endsWith('_hub')).flatMap(h => said(open(lab), h)));
        let closed = 0;
        for (const state of states) {
            story.state.LoadJson(state);
            const offered = texts(story);
            offered.forEach((text, i) => {
                story.state.LoadJson(state);
                const { lines, tags } = choose(story, i);
                if (!tags.includes('exit_conversation')) return;
                closed++;
                for (const l of lines) assert.ok(!prompts.has(l), `"${text}": menu prompt after the goodbye`);
                // Linux puts a line of praise in front of its farewell once rapport is high
                if (EXIT.test(text)) assert.deepEqual(lines.map(l => l.replace(/^You've demonstrated.*?(?=See you)/, '')), FAREWELL[lab.name] || [], `"${text}"`);
                assert.ok(story.currentChoices.length, `"${text}": nothing to resume on`);
            });
        }
        assert.ok(closed > 0, 'no way to close the chat');
    });

    test(`${lab.name}: after answering a topic question the choices are that topic's own`, () => {
        const { story, states } = menus(lab);
        for (const state of states) {
            story.state.LoadJson(state);
            // A group menu's choices all move to a topic on purpose
            if (atHub(lab, story) || atGroup(lab, story)) continue;
            const knot = knotOf(story);
            texts(story).forEach((text, i) => {
                if (BACK.test(text) || LINKS.has(text)) return;
                story.state.LoadJson(state);
                const { tags } = choose(story, i);
                if (tags.includes('exit_conversation')) return;
                assert.equal(knotOf(story), knot, `"${text}" left ${knot} for ${knotOf(story)}`);
            });
        }
    });
}

// lab_vulnerabilities: every exercise's commands wait behind a nudge. [menu, first choice, the choice that gives the commands]
const VULN_NUDGES = [
    ['local_exploits_menu', 'Walk me through creating a malicious PDF', "I'm still stuck on the PDF. Show me the commands"],
    ['local_exploits_menu', 'How do I set up the handler to receive the connection?', "I'm still stuck on the handler. Show me the commands"],
    ['local_exploits_menu', 'How would I deliver this PDF to a victim?', "I'm still stuck on delivering it. Show me the commands"],
    ['remote_exploits_menu', 'How do I exploit Distcc with Metasploit?', "I'm still stuck on Distcc. Show me the commands"],
    ['remote_exploits_menu', 'How can I make the shell more usable?', "I'm still stuck on the shell. Show me the command"],
    ['commands_reference_menu', 'Show me bind shell commands', "I'm still stuck. Show me the bind shell commands"],
    ['commands_reference_menu', 'Show me reverse shell commands', "I'm still stuck. Show me the reverse shell commands"],
    ['commands_reference_menu', 'Show me the Adobe PDF exploit commands', "I'm still stuck. Show me the Adobe PDF exploit commands"],
    ['commands_reference_menu', 'Show me the Distcc exploit commands', "I'm still stuck. Show me the Distcc exploit commands"],
    ['commands_reference_menu', 'Show me web server setup for hosting payloads', "I'm still stuck. Show me the web server commands"],
];
const COMMAND = /\b(use exploit|exploit\/|set [A-Z]|msfvenom|sudo|service apache|\/var\/www|nc(\.exe)? |python3? -c|cp )/;

test('vulnerabilities lab: each exercise gives a nudge first, and its commands only when asked again', () => {
    for (const [menu, first, full] of VULN_NUDGES) {
        const story = load('lab_vulnerabilities');
        jump(story, menu);
        const at = texts(story).indexOf(first);
        assert.ok(at >= 0, `${menu}: ${first}`);
        assert.ok(!texts(story).includes(full), `${full}: not offered before the nudge`);
        const nudge = choose(story, at).lines.join('\n');
        assert.ok(nudge.length > 0 && !COMMAND.test(nudge), `${first}: a nudge with no command in it`);
        assert.ok(!texts(story).includes(first), `${first}: replaced by the full answer`);
        const next = texts(story).indexOf(full);
        assert.ok(next >= 0, `${full}: offered after the nudge`);
        assert.match(choose(story, next).lines.join('\n'), COMMAND, `${full}: gives the commands`);
        assert.ok(texts(story).includes(full), `${full}: can be read again`);
    }
});

test('vulnerabilities lab: opening the command reference reads out no commands', () => {
    assert.doesNotMatch(said(load('lab_vulnerabilities'), 'commands_reference').join('\n'), COMMAND);
});

test('vulnerabilities lab: a nudge counts in both menus that cover its exercise', () => {
    const story = load('lab_vulnerabilities');
    jump(story, 'remote_exploits_menu');
    pick(story, 'How do I exploit Distcc with Metasploit?');
    jump(story, 'commands_reference_menu');
    assert.ok(texts(story).includes("I'm still stuck. Show me the Distcc exploit commands"));
    assert.ok(!texts(story).includes('Show me the Distcc exploit commands'));
});

test('vulnerabilities lab: the only flag mentioned is the Linux one', () => {
    const json = readFileSync(join(root, 'scenarios/lab_vulnerabilities/ink/instructor.json'), 'utf8');
    assert.doesNotMatch(json, /type flag|PDF exploit, the flag/);
});

test('encoding lab: DES and AES answers stay on their own questions, with a way to the symmetric menu', () => {
    for (const [ask, question] of [['Tell me about DES', 'Why is 56-bit insufficient?'], ['Tell me about AES', "What's CBC mode?"]]) {
        const story = inkStory('lab_encoding_encryption', 'instructor');
        jump(story, 'crypto_hub');
        pick(story, 'Symmetric key encryption');
        pick(story, ask);
        const own = texts(story);
        pick(story, question);
        // Answered questions are once only
        assert.deepEqual(texts(story), own.filter(t => t !== question));
        pick(story, 'Back to symmetric encryption');
        assert.ok(texts(story).includes('Tell me about DES') && texts(story).includes('Tell me about AES'));
    }
});

// Work through every hint, then keep asking: as many parts must still be offered as at the start.
for (const lab of ['lab_intro_linux', 'lab_encoding_encryption', 'lab_exploitation', 'lab_feeling_blu', 'lab_post_exploitation', 'lab_scanning', 'lab_vulnerabilities', 'lab_vulnerability_analysis']) {
    test(`${lab}: each finished hint ladder stays on offer`, () => {
        const story = load(lab);
        jump(story, 'challenge_tips_menu');
        const hints = () => texts(story).filter(t => !/^(Back to|That's all)/.test(t));
        const parts = hints().length;
        assert.ok(parts > 1, 'a menu of parts');
        const taken = new Map();
        for (let step = 0; step < 60; step++) {
            assert.equal(hints().length, parts, `step ${step}: offered ${JSON.stringify(hints())}`);
            const next = hints().sort((a, b) => (taken.get(a) || 0) - (taken.get(b) || 0))[0];
            taken.set(next, (taken.get(next) || 0) + 1);
            pick(story, next);
        }
        // lab_vulnerabilities has no ladders: each of its parts is one answer
        const rest = hints().filter(t => /^(I'm still stuck|Go over the hints)/.test(t));
        if (lab !== 'lab_vulnerabilities') assert.ok(rest.length > 1, 'some ladders');
        assert.deepEqual(rest.filter(t => /still stuck/.test(t)), [], 'a hint already given in full is offered as a repeat');
    });
}
