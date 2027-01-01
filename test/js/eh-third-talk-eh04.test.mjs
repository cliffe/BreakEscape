// eh04: nobody runs out of things to say. Each compiled ink is talked to over and over (seeded random
// walks, scenario globals moving on between talks) and must never stop with nothing to pick, unless the
// stop closes the chat itself (#exit_conversation). Prints no dialogue.
//
//   node test/js/eh-third-talk-eh04.test.mjs        (EH_INK_DIR=<dir> points it at other compiled ink)
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '../..');
const inkjs = createRequire(import.meta.url)(join(REPO, 'public/break_escape/assets/vendor/ink.js'));
const DIR = resolve(process.env.EH_INK_DIR || join(REPO, 'scenarios/eh04_rlyeh/ink'));

const WALKS = 400, TALKS = 8, PICKS = 14;
// Entry knots besides `start`: the hub, the npc_ko follow-up, and the opening chat on handler_here.
const ENTRIES = ['hub', 'ko_scene', 'opening'];
// Scenario globals the world can move while a chat is closed; everything else is ink-local.
const GLOBAL = /^(pq_|se_intel_|r_|hearsay_dealt$|rlyeh_|v_cthulhu_down$|v_turned$|cap_rules_told$|kit_card_copied$)/;
const STRINGS = {
    rlyeh_grade: ['best', 'middle', 'full', 'fed'],
    rlyeh_lost_ids: ['karimi', 'bell,ito', 'brooks,solheim'],
    refused: ['kept', 'finale', 'accused'],
};

let seed = 1;
const rand = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const pick = a => a[Math.floor(rand() * a.length)];

/** Continue to the next stop; true when something on the way closes the chat. */
function run(story) {
    let closed = false;
    for (let i = 0; story.canContinue; i++) {
        assert.ok(i < 200, 'story does not stop');
        story.Continue();
        if ((story.currentTags || []).some(t => /^exit_conversation\b/.test(t.trim()))) closed = true;
    }
    return closed;
}

/** The knot (or knot.stitch) that owns the resting choices. */
function owner(story) {
    const path = story.currentChoices[0]?.sourcePath || '';
    const [knot, stitch] = path.split('.');
    const k = story.mainContentContainer.namedContent.get(knot);
    return stitch && k?.namedOnlyContent?.has(stitch) ? `${knot}.${stitch}` : knot;
}

function moveWorld(story, names) {
    const n = Math.floor(rand() * 5);
    for (let i = 0; i < n && names.length; i++) {
        const g = pick(names), v = story.variablesState[g];
        if (typeof v === 'boolean') story.variablesState[g] = true;
        else if (typeof v === 'number') story.variablesState[g] = v + 1;
        else if (typeof v === 'string') {
            const values = STRINGS[g] || (g.endsWith('_refused') ? STRINGS.refused : null);
            if (values) story.variablesState[g] = pick(values);
        }
    }
}

const files = readdirSync(DIR).filter(f => f.endsWith('.json') && existsSync(join(DIR, f.replace(/\.json$/, '.ink')))).sort();
assert.ok(files.length, `no compiled ink in ${DIR}`);
const failures = [];

for (const file of files) {
    const json = readFileSync(join(DIR, file), 'utf8').replace(/^﻿/, '');
    const source = readFileSync(join(DIR, file.replace(/\.json$/, '.ink')), 'utf8');
    const names = [...source.matchAll(/^VAR\s+(\w+)/gm)].map(m => m[1]).filter(n => GLOBAL.test(n));
    const knots = new inkjs.Story(json).mainContentContainer.namedContent;
    const entries = ['start', ...ENTRIES.filter(k => knots.has(k))];
    const npc = file.replace(/\.json$/, '');
    seed = 12345;

    let fail = null;
    for (let w = 0; w < WALKS && !fail; w++) {
        const story = new inkjs.Story(json);
        const errors = [];
        story.onError = m => errors.push(m);
        for (let talk = 1; talk <= TALKS && !fail; talk++) {
            // How the talk opens: as left (closed with X or reloaded), the knot that owns the menu, or an entry knot.
            let how = 'start';
            if (talk > 1) {
                moveWorld(story, names);
                const r = rand();
                if (story.currentChoices.length && r < 0.4) how = null;
                else if (story.currentChoices.length && r < 0.7) how = owner(story);
                else how = pick(entries);
            }
            const stuck = closed => errors.length || (!closed && !story.currentChoices.length);
            let at = how || owner(story), closed = false;
            try {
                if (how) { story.ChoosePathString(how); closed = run(story); }
                for (let p = 0; !stuck(closed) && !closed && p < PICKS; p++) {
                    at = owner(story);
                    story.ChooseChoiceIndex(Math.floor(rand() * story.currentChoices.length));
                    closed = run(story);
                }
                if (stuck(closed)) fail = { talk, knot: at, why: errors.length ? 'ink error' : 'no choices' };
            } catch (e) {
                fail = { talk, knot: at, why: 'threw' };
            }
        }
    }
    if (fail) failures.push(`${npc} @${fail.knot}: ${fail.why} on talk ${fail.talk}`);
}

assert.deepEqual(failures, [], `dead ends:\n  ${failures.join('\n  ')}`);
console.log(`eh04 third talk: ${files.length} inks, ${WALKS} walks of ${TALKS} talks each, no dead ends`);
