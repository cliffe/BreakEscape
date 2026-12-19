// m03 person-chat reload: Ffion's layout topic and Victoria's clone-check
// influence choices must not replay after a page reload. The engine saves
// scalar npcInkVariables only; visit counts and spent `*` state are lost.
// Run with: node test/js/m03-reload-replay.test.mjs
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const require = createRequire(import.meta.url);
const inkjs = require(join(root, 'public/break_escape/assets/vendor/ink.js'));
const src = readFileSync(join(root, 'public/break_escape/js/systems/npc-conversation-state.js'), 'utf8');

globalThis.window = {
    gameState: {
        globalVariables: {
            victoria_influence: 0, victoria_trusts_player: false, victoria_suspicious: 0,
            victoria_card_cloned: false, victoria_fate: '', night_confrontation_ready: false,
            clone_call_done: false, receptionist_ko: false, ffion_said_zero_day: false,
            mission_phase: '', conference_reader_tried: false, cloner_explained: false,
            reception_badge_cloned: false
        }
    }
};

const managerLog = console.log;
console.log = () => {};
const Manager = (await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'))).default;
console.log = managerLog;
const freshManager = () => new Manager.constructor();

const FFION = 'scenarios/m03_ghost_in_the_machine/ink/m03_npc_ffion_rees.json';
const VIC = 'scenarios/m03_ghost_in_the_machine/ink/m03_npc_victoria.json';
const FFION_GLOBALS = ['mission_phase', 'conference_reader_tried', 'cloner_explained', 'reception_badge_cloned', 'sterling_collected'];
const VIC_GLOBALS = ['victoria_influence', 'victoria_trusts_player', 'victoria_suspicious', 'victoria_card_cloned',
    'victoria_fate', 'night_confrontation_ready', 'clone_call_done', 'receptionist_ko', 'ffion_said_zero_day',
    'victoria_test_answer', 'cloner_glimpsed', 'cloner_deflection'];

function load(rel) {
    const story = new inkjs.Story(readFileSync(join(root, rel), 'utf8').replace(/^\uFEFF/, ''));
    try { story.BindExternalFunction('player_name', () => 'Agent'); } catch (e) { /* none */ }
    return story;
}
function pump(s) {
    const lines = [];
    while (s.canContinue) { const t = s.Continue().trim(); if (t) lines.push(t); }
    return lines;
}
function pick(s, text) {
    const c = s.currentChoices.find(x => x.text.includes(text));
    assert.ok(c, `choice "${text}" missing; have ${JSON.stringify(s.currentChoices.map(x => x.text))}`);
    s.ChooseChoiceIndex(c.index);
    return pump(s);
}
function choices(s) { return s.currentChoices.map(c => c.text); }
function start(s) { s.ChoosePathString('start'); return pump(s); }

// Page reload: save as the engine does, export scalars, rebuild, restore, start.
function pageReload(npcId, rel, story, globalNames) {
    const before = freshManager();
    before.saveNPCState(npcId, story);
    const exported = JSON.parse(JSON.stringify(before.exportNpcInkVariables()));
    const globals = {};
    for (const n of globalNames) {
        if (story.variablesState.GlobalVariableExistsWithName(n)) globals[n] = story.variablesState.$(n);
    }
    const after = freshManager();
    after.importNpcInkVariables(exported);
    const reloaded = load(rel);
    for (const [k, v] of Object.entries(globals)) {
        if (reloaded.variablesState.GlobalVariableExistsWithName(k)) reloaded.variablesState.$(k, v);
    }
    assert.equal(after.restoreNPCState(npcId, reloaded), 'variables-only');
    for (const [k, v] of Object.entries(globals)) {
        if (reloaded.variablesState.GlobalVariableExistsWithName(k)) reloaded.variablesState.$(k, v);
    }
    start(reloaded);
    return reloaded;
}

function ffionAtHub() {
    const s = load(FFION);
    start(s);
    pick(s, 'Where do I sign?');
    pick(s, "I've done freelance pen testing");
    return s;
}

function victoriaReadyToClone() {
    const s = load(VIC);
    s.variablesState.$('recruitment_discussed', true);
    s.variablesState.$('victoria_influence', 20);
    s.variablesState.$('topic_zero_day_philosophy', true);
    s.variablesState.$('topic_ethics', true);
    s.variablesState.$('victoria_test_answer', 'sold');
    s.ChoosePathString('hub');
    pump(s);
    pick(s, 'Step to the whiteboard');
    return s;
}

test('Ffion layout: after the topic, a reload does not re-offer it or raise influence again', () => {
    const s = ffionAtHub();
    pick(s, "What's Ms. Sterling like?");
    pick(s, 'She sounds like hard work.');
    pick(s, 'Who else works here?');
    pick(s, 'What kind of consulting work does Danny do?');
    assert.ok(s.variablesState.$('receptionist_influence') >= 15);
    assert.ok(choices(s).some(c => c.includes('building laid out')), 'layout offered once influence unlocks it');
    pick(s, "How's the building laid out?");
    pick(s, 'Is anyone here after business hours?');
    const inf = s.variablesState.$('receptionist_influence');
    const reloaded = pageReload('ffion_rees', FFION, s, FFION_GLOBALS);
    assert.equal(reloaded.variablesState.$('receptionist_influence'), inf);
    assert.ok(!choices(reloaded).some(c => c.includes('building laid out')),
        `layout re-offered after reload: ${JSON.stringify(choices(reloaded))}`);
    assert.ok(choices(reloaded).some(c => c.includes("Thanks. I'll head through.")), 'hub still has an exit');
});

test('Ffion layout: a mid-topic reload does not re-offer layout or the inner influence choices', () => {
    const s = ffionAtHub();
    pick(s, "What's Ms. Sterling like?");
    pick(s, 'Good to know.');
    pick(s, 'Who else works here?');
    pick(s, "I'll look out for him.");
    pick(s, "How's the building laid out?");
    const inf = s.variablesState.$('receptionist_influence');
    const reloaded = pageReload('ffion_rees', FFION, s, FFION_GLOBALS);
    assert.equal(reloaded.variablesState.$('receptionist_influence'), inf);
    assert.ok(!choices(reloaded).some(c => c.includes('building laid out')));
    assert.ok(!choices(reloaded).some(c => c.includes('after business hours')));
});

test('Victoria clone_check_1: a mid-read reload does not offer the influence choice again', () => {
    const s = victoriaReadyToClone();
    pick(s, 'More realistic than most');
    pick(s, 'more complex than pure technical work');
    const inf = s.variablesState.$('victoria_influence');
    const reloaded = pageReload('victoria_sterling', VIC, s, VIC_GLOBALS);
    assert.equal(reloaded.variablesState.$('victoria_influence'), inf);
    assert.ok(choices(reloaded).some(c => c.includes('Keep her talking about the lab')),
        'mid-read hub still offers the distraction');
    pick(reloaded, 'Keep her talking about the lab');
    pick(reloaded, 'What do the students find hardest?');
    assert.ok(!choices(reloaded).some(c => c.includes('more complex than pure technical work')),
        `check_1 influence choice re-offered: ${JSON.stringify(choices(reloaded))}`);
    assert.equal(reloaded.variablesState.$('victoria_influence'), inf);
    assert.ok(choices(reloaded).length > 0, 'clone_check_2 still offers choices');
});

test('Victoria clone_check_2: flattery cannot raise influence twice after a mid-read reload', () => {
    const s = victoriaReadyToClone();
    pick(s, 'What do the students find hardest?');
    pick(s, 'determine pricing');
    pick(s, "Knowing who'll pay for it is rarer");
    const inf = s.variablesState.$('victoria_influence');
    // Reload after the flattery pick: the read has completed, so the hub must not
    // reopen the clone checks. Then a second story that stops on the check_2 menu
    // is covered by the next test's first-take path; here we also replay the
    // mid-check_2 save by restoring from a story that has already taken flattery
    // once influence has risen.
    const reloaded = pageReload('victoria_sterling', VIC, s, VIC_GLOBALS);
    assert.equal(reloaded.variablesState.$('victoria_influence'), inf);
    assert.ok(!choices(reloaded).some(c => c.includes("Knowing who'll pay")),
        `flattery re-offered: ${JSON.stringify(choices(reloaded))}`);
    if (choices(reloaded).some(c => c.includes('Keep her talking about the lab'))) {
        pick(reloaded, 'Keep her talking about the lab');
        if (choices(reloaded).some(c => c.includes('find hardest'))) pick(reloaded, 'What do the students find hardest?');
        if (choices(reloaded).some(c => c.includes('determine pricing'))) pick(reloaded, 'determine pricing');
        assert.ok(!choices(reloaded).some(c => c.includes("Knowing who'll pay")),
            `flattery re-offered mid-read: ${JSON.stringify(choices(reloaded))}`);
        assert.equal(reloaded.variablesState.$('victoria_influence'), inf);
    }
});

test('Victoria clone_check_2: reload on the check_2 menu does not farm flattery', () => {
    const s = victoriaReadyToClone();
    pick(s, 'What do the students find hardest?');
    pick(s, 'determine pricing');
    assert.ok(choices(s).some(c => c.includes("Knowing who'll pay for it is rarer")));
    pick(s, "Knowing who'll pay for it is rarer");
    const afterFirst = s.variablesState.$('victoria_influence');
    // Rebuild the mid-check_2 state: take the read up to the check_2 menu, save, reload.
    const mid = victoriaReadyToClone();
    pick(mid, 'What do the students find hardest?');
    pick(mid, 'determine pricing');
    const infAtMenu = mid.variablesState.$('victoria_influence');
    const reloaded = pageReload('victoria_sterling', VIC, mid, VIC_GLOBALS);
    pick(reloaded, 'Keep her talking about the lab');
    pick(reloaded, 'What do the students find hardest?');
    assert.ok(choices(reloaded).some(c => c.includes("Knowing who'll pay for it is rarer")),
        'first take of check_2 must still be offered');
    pick(reloaded, "Knowing who'll pay for it is rarer");
    assert.equal(reloaded.variablesState.$('victoria_influence'), infAtMenu + 10);
    const again = pageReload('victoria_sterling', VIC, reloaded, VIC_GLOBALS);
    assert.equal(again.variablesState.$('victoria_influence'), infAtMenu + 10);
    if (choices(again).some(c => c.includes('Keep her talking about the lab'))) {
        pick(again, 'Keep her talking about the lab');
        if (choices(again).some(c => c.includes('find hardest'))) pick(again, 'What do the students find hardest?');
        if (choices(again).some(c => c.includes('determine pricing'))) pick(again, 'determine pricing');
        assert.ok(!choices(again).some(c => c.includes("Knowing who'll pay")));
    }
    assert.equal(again.variablesState.$('victoria_influence'), afterFirst);
});

test('Victoria clone_check_2: reload before the check_2 pick still offers the first take, not check_1 again', () => {
    const s = victoriaReadyToClone();
    pick(s, 'What do the students find hardest?');
    pick(s, 'more complex than pure technical work');
    const inf = s.variablesState.$('victoria_influence');
    const reloaded = pageReload('victoria_sterling', VIC, s, VIC_GLOBALS);
    pick(reloaded, 'Keep her talking about the lab');
    pick(reloaded, 'What do the students find hardest?');
    assert.ok(!choices(reloaded).some(c => c.includes('more complex than pure technical work')));
    assert.ok(choices(reloaded).some(c => c.includes("Knowing who'll pay for it is rarer")),
        `check_2 first take missing: ${JSON.stringify(choices(reloaded))}`);
    pick(reloaded, "Knowing who'll pay for it is rarer");
    assert.equal(reloaded.variablesState.$('victoria_influence'), inf + 10);
});
