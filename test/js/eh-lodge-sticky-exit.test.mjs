// eh_lodge chats: most choices are once-only (`*`) and a few stay sticky (`+`).
// For each story, play from start picking every choice not yet picked until only
// repeats are left, asserting every stop offers a choice or ends, and that the last
// menu still has a way out (a choice whose reply closes the chat, or the story ends).
// Each story is walked four ways: fresh, gone cold, quest ready, and with hearsay dealt.
// Every price menu ("Not yet" / "Ask anyway") must also still offer "Not yet" after it has been picked.
// Plain node: node test/js/eh-lodge-sticky-exit.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const here = dirname(fileURLToPath(import.meta.url));
const { Story } = createRequire(import.meta.url)(join(here, '../../public/break_escape/assets/vendor/ink.js'));
const inkDir = join(here, '../../scenarios/eh_lodge/ink');
const STORIES = ['ded_l_barman', 'ded_l_eddie', 'ded_l_hargreaves', 'ded_l_menon', 'ded_l_netmender', 'ded_l_oduya',
    'ded_l_quayle', 'ded_l_secretary', 'ded_l_steward', 'ded_l_tide_caller', 'ded_l_wrona', 'tide_sleeper'];

function load(name) {
    const story = new Story(readFileSync(join(inkDir, `${name}.json`), 'utf8').replace(/^\uFEFF/, ''));
    story.allowExternalFunctionFallbacks = true;
    return story;
}

let lastText = '';

// Run to the next choice point; true if an #exit_conversation tag was seen.
function run(story) {
    let exit = false;
    lastText = '';
    while (story.canContinue) {
        lastText = story.Continue();
        if ((story.currentTags || []).some((t) => t.trim() === 'exit_conversation')) exit = true;
    }
    return exit;
}

// Does picking choice i close the chat (exit tag) or end the story?
function leaves(story, i) {
    const saved = story.state.ToJson();
    story.ChooseChoiceIndex(i);
    const out = run(story) || story.currentChoices.length === 0;
    story.state.LoadJson(saved);
    return out;
}

// Globals to switch on before the walk, by the names each story declares.
const PRESETS = {
    fresh: () => false,
    cold: (v) => /_cold$/.test(v),
    ready: (v) => /_ready$/.test(v),
    hearsay: (v) => v === 'hearsay_dealt',
};

function source(name) {
    return readFileSync(join(inkDir, `${name}.ink`), 'utf8');
}

function boolVars(name) {
    return [...source(name).matchAll(/^VAR\s+(\w+)\s*=\s*(?:true|false)\b/gm)].map((m) => m[1]);
}

// The knots (or knot.stitch) whose own text offers a "Not yet" choice.
function priceMenus(name) {
    const found = [];
    let knot = '';
    let stitch = '';
    for (const line of source(name).split(/\r?\n/)) {
        const k = line.match(/^\s*={2,}\s*(\w+)/);
        const s = line.match(/^\s*=\s*(\w+)/);
        if (k) { knot = k[1]; stitch = ''; } else if (s) stitch = `.${s[1]}`;
        if (/^\s*[*+].*\[Not yet/.test(line)) found.push(knot + stitch);
    }
    return [...new Set(found)];
}

let failures = 0;
let menus = 0;
for (const name of STORIES) for (const [preset, wants] of Object.entries(PRESETS)) {
    const on = boolVars(name).filter(wants);
    if (preset !== 'fresh' && on.length === 0) continue; // nothing to switch on in this story
    try {
        const story = load(name);
        for (const v of on) story.variablesState[v] = true;
        story.ChoosePathString('start');
        let closed = run(story);
        const picked = new Set();
        let steps = 0;
        for (; steps < 400; steps++) {
            const choices = story.currentChoices;
            if (choices.length === 0) {
                // No choices left is only right when the chat closed or the story ended on purpose.
                assert.ok(closed, `${name}: stopped with no choices and no exit, after "${lastText.trim()}"`);
                break;
            }
            const key = (c) => `${c.sourcePath}|${c.text}`;
            const fresh = choices.findIndex((c) => !picked.has(key(c)));
            if (fresh === -1) {
                // Only repeats left: one of them must still let the player leave.
                assert.ok(choices.some((_, i) => leaves(story, i)),
                    `${name}: no way out among [${choices.map((c) => c.text).join(' | ')}]`);
                break;
            }
            picked.add(key(choices[fresh]));
            story.ChooseChoiceIndex(fresh);
            closed = run(story);
        }
        assert.ok(steps < 400, `${name}: did not settle in 400 picks`);
        console.log(`ok ${name}, ${preset} (${picked.size} picks)`);
    } catch (e) {
        failures++;
        console.error(`FAIL ${name}, ${preset}: ${e.message}`);
    }
}

for (const name of STORIES) for (const knot of priceMenus(name)) {
    try {
        const story = load(name);
        story.ChoosePathString('start');
        run(story);
        for (const visit of [1, 2, 3]) {
            story.ChoosePathString(knot);
            run(story);
            const i = story.currentChoices.findIndex((c) => /^Not yet/.test(c.text));
            assert.ok(i >= 0, `"Not yet" is missing on visit ${visit}`);
            story.ChooseChoiceIndex(i);
            run(story);
        }
        menus++;
    } catch (e) {
        failures++;
        console.error(`FAIL ${name}, ${knot}: ${e.message}`);
    }
}
assert.ok(menus + failures > 0, 'found no price menus to check');
console.log(`ok ${menus} price menus keep "Not yet"`);
if (failures) process.exit(1);
console.log('eh-lodge-sticky-exit: all stories keep a way out');
