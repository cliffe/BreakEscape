// m02 story round-2 build review fixes: phone calls resumed through the engine's real reopenWithCurrentGlobals,
// plus pins for the guards the review asked for. Pinned by text, not line number.
// Run with: node --test test/js/m02-r2-fixes.test.mjs
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const INKDIR = join(root, 'scenarios/m02_ransomed_trust/ink');
const tmp = mkdtempSync(join(tmpdir(), 'm02-r2-'));
writeFileSync(join(tmp, 'ink-engine.mjs'), readFileSync(join(js, 'systems/ink/ink-engine.js'), 'utf8'));
writeFileSync(join(tmp, 'phone-chat-speaker.mjs'), readFileSync(join(js, 'minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(tmp, 'pcc.mjs'), readFileSync(join(js, 'minigames/phone-chat/phone-chat-conversation.js'), 'utf8')
    .replace("'./phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'"));
globalThis.window = { gameState: { globalVariables: {} } };
globalThis.inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const quiet = console.log;
console.log = () => {};
const { default: InkEngine } = await import(pathToFileURL(join(tmp, 'ink-engine.mjs')).href);
const { default: PCC } = await import(pathToFileURL(join(tmp, 'pcc.mjs')).href);
console.log = quiet;

const load = f => JSON.parse(readFileSync(join(INKDIR, f), 'utf8').replace(/^﻿/, ''));
const GHOST = load('m02_phone_ghost.json');
const HAX = load('m02_phone_agent0x99.json');
const newConv = async json => { const c = new PCC('npc', { getNPC: () => null }, new InkEngine('npc')); await c.loadStory(json); return c; };
const syncFn = story => { for (const [k, v] of Object.entries(window.gameState.globalVariables)) if (story.variablesState.GlobalVariableExistsWithName(k)) story.variablesState[k] = v; };

// Rest a call at `knot` with `before` globals, change to `after`, reopen as the phone does.
async function resume(json, knot, before, after, { picks = [] } = {}) {
    window.gameState.globalVariables = { ...before };
    const c = await newConv(json);
    syncFn(c.engine.story);
    c.engine.story.ChoosePathString(knot);
    const run = s => { while (s.canContinue) s.Continue(); };
    run(c.engine.story);
    for (const p of picks) {
        const i = c.engine.story.currentChoices.findIndex(ch => ch.text.includes(p));
        assert.ok(i >= 0, `no choice "${p}"`);
        c.engine.story.ChooseChoiceIndex(i); run(c.engine.story);
    }
    const saved = c.engine.story.state.ToJson();
    window.gameState.globalVariables = { ...before, ...after };
    const c2 = await newConv(json);
    c2.restoreState(saved);
    const out = c2.reopenWithCurrentGlobals(syncFn);
    return { out, choices: c2.engine.story.currentChoices.map(x => x.text) };
}

test('Ghost: a call resting on the terms menu, resumed after the decision, no longer offers the deal', async () => {
    const r = await resume(GHOST, 'ghost_states_terms', {}, { ransom_decision_made: true, paid_ransom: true });
    assert.ok(!r.choices.some(c => c.includes('I accept')), r.choices.join('|'));
});

test('Ghost: the demand menu, resumed after the decision, does not carry on inside the first call', async () => {
    const r = await resume(GHOST, 'ransom_demand', {}, { ransom_decision_made: true, paid_ransom: true });
    assert.ok(!r.choices.some(c => c.includes("We don't fund")), r.choices.join('|'));
    assert.doesNotMatch(JSON.stringify(r.out), /Or they don't pay/);
});

test('Ghost: the return call names the strike while it is live, and not otherwise', async () => {
    const lines = async globals => {
        window.gameState.globalVariables = globals;
        const c = await newConv(GHOST);
        syncFn(c.engine.story);
        c.engine.story.ChoosePathString('mid_mission_contact');
        const out = []; while (c.engine.story.canContinue) out.push(c.engine.story.Continue().trim());
        return out.join('\n');
    };
    assert.match(await lines({ bed2_crisis_live: true }), /less than three minutes and you rang me\. Ward 3\./);
    assert.doesNotMatch(await lines({ bed2_crisis_live: false }), /less than three minutes/);
});

test('Ghost ink pins: ghost_introduction guard, and the paid line no longer promises monitors before the next obs round', () => {
    const INK = readFileSync(join(INKDIR, 'm02_phone_ghost.ink'), 'utf8');
    assert.match(INK, /=== ghost_introduction ===\n\{ransom_decision_made:\n\s+-> post_decision_contact\n\}/);
    assert.doesNotMatch(INK, /next obs round/);
    assert.match(INK, /Paid\. The keys are already on their way\. Their monitors will be back within the half hour\./);
});

test('HaX: the PIN ladder, resumed after the decision, hands back to the hub', async () => {
    const r = await resume(HAX, 'hint_pin_safe', { flag_database_submitted: true }, { ransom_decision_made: true });
    assert.ok(!r.choices.some(c => c.includes('Narrow it down')), r.choices.join('|'));
    assert.ok(!r.choices.some(c => c.includes('offline backup keys')), r.choices.join('|'));
});

test('HaX hub pins: offline keys and encoding topics retire at the decision; Ghost reaction at flag 4; the decision recap waits out Bed 4', () => {
    const INK = readFileSync(join(INKDIR, 'm02_phone_agent0x99.ink'), 'utf8');
    assert.match(INK, /\+ \{flag_database_submitted and not offline_keys_recovered and not ransom_decision_made and not pin_hint_plaque_given\} \[I need the offline backup keys\]/); // R4 m8: gone once the PIN ladder is given
    assert.match(INK, /=== hint_pin_safe_choices ===\n\{offline_keys_recovered or ransom_decision_made:/);
    assert.match(INK, /\{ghost_contacted_player and not ghost_reaction_discussed and not flag_ghost_log_submitted\}/);
    assert.match(INK, /\{ransom_decision_made and not mission_complete and not bed2_crisis_live and not \(slow_path_window_open and not bed4_manually_stabilised and not patient_bed4_deceased\)\}/);
});

test('HaX: a lockpick hint left open early comes back to the hub once the SSH flag is in', async () => {
    const r = await resume(HAX, 'hint_lockpick', {}, { flag_ssh_submitted: true });
    assert.ok(!r.choices.some(c => c.includes('IT department door') || c.includes("Gary won't play")), r.choices.join('|'));
});
