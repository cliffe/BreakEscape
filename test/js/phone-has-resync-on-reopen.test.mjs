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
