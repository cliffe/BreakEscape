// m06 deploy follow-up: a HaX save from before the has_<item> VARs existed (or taken before a give landed)
// restores them false while HaX still holds the item. The reopen must bring them up from the NPC's itemsHeld
// (the room payload, filtered by the server on npc_given_items) and re-evaluate the relay asks.
// Run with: node --test test/js/phone-has-resync-on-reopen.test.mjs

import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'phone-has-resync-test-'));
const copy = (src, name, fix = s => s) => writeFileSync(join(dir, name), fix(readFileSync(join(js, src), 'utf8')));
copy('systems/npc-los.js', 'npc-los.mjs');
copy('minigames/phone-chat/phone-chat-speaker.js', 'phone-chat-speaker.mjs');
copy('systems/ink/ink-engine.js', 'ink-engine.mjs');
copy('minigames/phone-chat/phone-chat-conversation.js', 'phone-chat-conversation.mjs',
    s => s.replace("'./phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'"));

globalThis.window = { gameState: { globalVariables: {} } };
globalThis.inkjs = createRequire(import.meta.url)(join(here, '../../public/break_escape/assets/vendor/ink.js'));
const { default: InkEngine } = await import(pathToFileURL(join(dir, 'ink-engine.mjs')).href);
const { default: PhoneChatConversation } = await import(pathToFileURL(join(dir, 'phone-chat-conversation.mjs')).href);

const load = p => JSON.parse(readFileSync(p, 'utf8').replace(/^﻿/, ''));
const m06 = load(join(here, '../../scenarios/m06_follow_the_money/ink/m06_phone_agent_0x99.json'));

const GLOBALS = { briefing_played: true, first_contact: false, guard_resolved: true, irina_ko: true,
    irina_badge_obtained: false, irina_badge_cloned: false, found_password_lists: false };
const syncGlobals = story => {
    for (const [k, v] of Object.entries(window.gameState.globalVariables)) {
        if (story.variablesState.GlobalVariableExistsWithName(k)) story.variablesState[k] = v;
    }
};
const hax = held => ({ id: 'hax', itemsHeld: held });
const make = async npc => {
    const conv = new PhoneChatConversation('hax', { getNPC: () => npc }, new InkEngine('hax'));
    await conv.loadStory(m06);
    return conv;
};
const RELAY = /office badge|Volkova's wordlist/;

test('a pre-S9 save (has_* false) with HaX holding the items gets the relay asks back after reopen', async () => {
    // the old save: the hub as it stood with has_* false
    globalThis.window = { gameState: { globalVariables: { ...GLOBALS } } };
    const old = await make(hax([]));
    syncGlobals(old.engine.story);
    old.engine.story.ChoosePathString('hub');
    while (old.engine.story.canContinue) old.engine.story.Continue();
    assert.ok(!old.engine.story.currentChoices.some(c => RELAY.test(c.text)), 'no relay asks while has_* is false');
    const saved = old.saveState();

    // after the reload: HaX holds a keycard and a text file, the restore overwrites the load-time sync
    globalThis.window = { gameState: { globalVariables: { ...GLOBALS } } };
    const conv = await make(hax([{ type: 'keycard' }, { type: 'text_file' }]));
    assert.equal(conv.engine.story.variablesState.has_keycard, true, 'load-time sync');
    conv.restoreState(saved);
    assert.equal(conv.engine.story.variablesState.has_keycard, false, 'restore puts the stale value back');
    const r = conv.reopenWithCurrentGlobals(syncGlobals, { homeKnot: 'start', force: false });
    assert.equal(conv.engine.story.variablesState.has_keycard, true);
    assert.equal(conv.engine.story.variablesState.has_text_file, true);
    const texts = conv.engine.story.currentChoices.map(c => c.text);
    assert.ok(texts.some(t => /office badge/.test(t)) && texts.some(t => /Volkova's wordlist/.test(t)),
        `renavigated=${r.renavigated} ${JSON.stringify(texts)}`);
});

test('a stale true is cleared when HaX no longer holds the item', async () => {
    globalThis.window = { gameState: { globalVariables: { ...GLOBALS } } };
    const full = await make(hax([{ type: 'keycard' }, { type: 'text_file' }]));
    syncGlobals(full.engine.story);
    full.engine.story.ChoosePathString('hub');
    while (full.engine.story.canContinue) full.engine.story.Continue();
    const saved = full.saveState();
    assert.ok(full.engine.story.currentChoices.some(c => RELAY.test(c.text)));

    globalThis.window = { gameState: { globalVariables: { ...GLOBALS } } };
    const conv = await make(hax([]));
    conv.restoreState(saved);
    conv.reopenWithCurrentGlobals(syncGlobals, { homeKnot: 'start', force: false });
    assert.equal(conv.engine.story.variablesState.has_keycard, false);
    assert.ok(!conv.engine.story.currentChoices.some(c => RELAY.test(c.text)));
});

// ---- B1/m1/m3: globals and ink-owned VARs are never touched by the resync ----
const m01 = load(join(here, '../../scenarios/m01_first_contact/ink/m01_phone_agent0x99.json'));
const helper = load(join(here, '../../scenarios/ink/helper-npc.json'));
const makeWith = async (story, npcId, npc) => {
    const conv = new PhoneChatConversation(npcId, { getNPC: () => npc }, new InkEngine(npcId));
    await conv.loadStory(story);
    return conv;
};
// the real observer's shape: a write to a scenario global lands in gameState (and would be queued for the server)
const observe = (story, writes) => {
    story.variablesState.variableChangedEvent = (n, v) => {
        const u = v?.valueObject ?? v;
        if (n in window.gameState.globalVariables && window.gameState.globalVariables[n] !== u) {
            writes.push([n, u]);
            window.gameState.globalVariables[n] = u;
        }
    };
};
const setGlobalsScenario = g => {
    globalThis.window = { gameState: { globalVariables: { ...g } },
        npcConversationStateManager: { isGlobalVariable: n => n in g,
            discoverGlobalVariables() {}, syncGlobalVariablesToStory() {}, observeGlobalVariableChanges() {} } };
};

test('m01: has_lockpick (a global) survives a HaX reopen and [Lockpicking guidance] is still offered', async () => {
    const G = { has_lockpick: true, derek_office_entered: false, lockpick_hint_given: false };
    const held = [{ type: 'lab-workstation' }];   // HaX never holds the lockpick
    setGlobalsScenario(G);
    const a = await makeWith(m01, 'agent_0x99', { id: 'agent_0x99', itemsHeld: held });
    syncGlobals(a.engine.story);
    a.engine.story.ChoosePathString('support_hub');
    while (a.engine.story.canContinue) a.engine.story.Continue();
    const LOCK = /Lockpicking guidance/;
    assert.ok(a.engine.story.currentChoices.some(c => LOCK.test(c.text)), 'first open offers it');
    const saved = a.saveState();

    const writes = [];
    const b = await makeWith(m01, 'agent_0x99', { id: 'agent_0x99', itemsHeld: held });
    syncGlobals(b.engine.story);
    b.restoreState(saved);
    observe(b.engine.story, writes);
    b.reopenWithCurrentGlobals(syncGlobals, { homeKnot: 'start' });
    b.syncItemsToInk();                       // the npc_items_changed path
    assert.deepEqual(writes, [], 'no global write');
    assert.equal(window.gameState.globalVariables.has_lockpick, true);
    assert.equal(b.engine.story.variablesState.has_lockpick, true);
    assert.ok(b.engine.story.currentChoices.some(c => LOCK.test(c.text)), 'reopen still offers it');
});

test('explicit-knot order: items first, globals second, so a global has_* wins', async () => {
    const G = { has_lockpick: true };
    setGlobalsScenario(G);
    const c = await makeWith(m01, 'agent_0x99', { id: 'agent_0x99', itemsHeld: [{ type: 'lab-workstation' }] });
    c.engine.story.variablesState.has_lockpick = false;   // a stale restored value
    c.syncItemsToInk();                                    // phone-chat-minigame.js explicit-knot path, as ordered there
    syncGlobals(c.engine.story);
    assert.equal(c.engine.story.variablesState.has_lockpick, true);
    const src = readFileSync(join(js, 'minigames/phone-chat/phone-chat-minigame.js'), 'utf8');
    const i = src.indexOf('this.conversation.syncItemsToInk();\n                window.npcConversationStateManager?.syncGlobalVariablesToStory');
    assert.ok(i > 0, 'the minigame syncs items before globals on the explicit-knot restore');
});

test('ink-assigned has_* VARs (helper-npc has_greeted) are left alone even if the NPC holds items', async () => {
    setGlobalsScenario({});
    const conv = await makeWith(helper, 'helper_npc', { id: 'helper_npc', itemsHeld: [{ type: 'lockpick' }] });
    const vs = conv.engine.story.variablesState;
    vs.has_greeted = true; vs.has_unlocked_ceo = true;
    conv.syncItemsToInk();
    assert.equal(vs.has_greeted, true);
    assert.equal(vs.has_unlocked_ceo, true);
});

test('the person-chat copy skips a global has_* (ded_a_marsh has_marsh_phone shape) and writes no global', async () => {
    const dir2 = mkdtempSync(join(tmpdir(), 'person-has-test-'));
    writeFileSync(join(dir2, 'ink-engine.mjs'), readFileSync(join(js, 'systems/ink/ink-engine.js'), 'utf8'));
    const pc = readFileSync(join(js, 'minigames/person-chat/person-chat-conversation.js'), 'utf8');
    const src = pc.match(/    syncItemsToInk\(\) \{[\s\S]*?\n    \}\n/)[0];
    assert.match(src, /isGlobalVariable/);
    assert.match(src, /getInkAssignedVarNames/);
    assert.match(src, /variableChangedEvent = null/);
});

test('getInkAssignedVarNames gives the same names for an object source and a string source', () => {
    const a = new InkEngine('obj'); a.loadStory(m06);
    const b = new InkEngine('str'); b.loadStory(JSON.stringify(m06));
    assert.deepEqual([...a.getInkAssignedVarNames()].sort(), [...b.getInkAssignedVarNames()].sort());
    // A broken regex or source would empty both sides and still deepEqual: pin known m06 ink-assigned VARs.
    for (const n of ['first_contact', 'fund_hint_level', 'password_hint_given']) {
        assert.ok(a.getInkAssignedVarNames().has(n), `object source finds ${n}`);
        assert.ok(b.getInkAssignedVarNames().has(n), `string source finds ${n}`);
    }
});

test('loading a different story into the same engine recomputes the ink-assigned names (no stale cache)', () => {
    const e = new InkEngine('reload'); e.loadStory(m06);
    assert.ok(e.getInkAssignedVarNames().has('first_contact'), 'first story has its names');
    e.loadStory(helper);
    const names = e.getInkAssignedVarNames();
    assert.ok(names.has('has_greeted'), 'second story (helper-npc) has its own names');
    assert.ok(!names.has('first_contact'), 'and none of the first story\'s: no stale cache');
    e.loadStory(JSON.stringify(m06));
    assert.ok(e.getInkAssignedVarNames().has('first_contact'), 'back to the first story: names return');
});
