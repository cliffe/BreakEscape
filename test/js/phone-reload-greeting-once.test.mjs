// MI2 (game 28434/28435): a reload while a phone call is live moves the thread back to the contact's
// home knot (NPCManager._resumeMidCallStory -> PhoneChatConversation.resetToHome). That reset leaves the
// story at the top of the home knot, unplayed, so the thread's next open continued it and posted the
// home greeting a second time. After the reset the story must rest on the home knot's choices when the
// thread already shows the greeting, and must still show a greeting the player has never seen.
// Real NPCManager (harness), real ink, real PhoneChatConversation.
import './helpers/phaser-alive-fs.mjs';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld } from './phone-ring-harness.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'reload-greeting-'));
const copy = (src, name, fix = (s) => s) => writeFileSync(join(dir, name), fix(readFileSync(join(js, src), 'utf8')));
copy('minigames/phone-chat/phone-chat-speaker.js', 'phone-chat-speaker.mjs');
copy('systems/ink/ink-engine.js', 'ink-engine.mjs');
copy('minigames/phone-chat/phone-chat-conversation.js', 'phone-chat-conversation.mjs',
    (s) => s.replace("'./phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'"));
globalThis.inkjs = createRequire(import.meta.url)(join(here, '../../public/break_escape/assets/vendor/ink.js'));
const { default: InkEngine } = await import(pathToFileURL(join(dir, 'ink-engine.mjs')).href);
const { default: PhoneChatConversation } = await import(pathToFileURL(join(dir, 'phone-chat-conversation.mjs')).href);
const json = JSON.parse(readFileSync(join(here, 'fixtures/phone_voicemail.json'), 'utf8').replace(/^﻿/, ''));

const base = {
    id: 'caller', displayName: 'Caller One', storyJSON: json, currentKnot: 'ring_talk', homeKnot: 'start',
    call: { knot: 'ring_talk' },
};

/** A world after a reload: the story saved on the call's choices, the thread's rows as given. */
async function reloaded(rows) {
    const w = makeWorld({ npcs: [{ ...base }] });
    const conv = new PhoneChatConversation('caller', w.nm, new InkEngine('caller'));
    await conv.loadStory(json);
    conv.goToKnot('ring_talk');
    conv.continue();
    const npc = w.nm.getNPC('caller');
    npc.storyState = conv.saveState();
    npc.currentKnot = 'ring_talk';
    for (const [type, text] of rows) w.nm.addMessage('caller', type, text);
    // The real _resumeMidCallStory; only the module import path of its reset is pointed at the copies
    w.nm._resetStoryToHome = (n) => PhoneChatConversation.resetToHome(n, w.nm, new InkEngine('caller'));
    return w;
}

/** What the thread's next open would add: the lines the story prints from the saved position. */
async function nextOpenPrints(w) {
    const conv = new PhoneChatConversation('caller', w.nm, new InkEngine('caller'));
    await conv.loadStory(json);
    assert.equal(conv.restoreState(w.nm.getNPC('caller').storyState), true);
    const lines = [];
    while (conv.engine.story.canContinue) lines.push(conv.continue().text.trim());
    return { lines, choices: conv.engine.story.currentChoices.map((c) => c.text) };
}

const settle = () => new Promise((r) => setImmediate(r));

test('a reload mid-call keeps the home greeting once: the next open prints no second copy', async () => {
    const w = await reloaded([['npc', 'Home line one.'], ['call', 'Call'], ['npc', 'Go ahead.']]);
    try {
        w.nm._resumeMidCallStory(w.nm.getNPC('caller'));
        await settle();
        const npc = w.nm.getNPC('caller');
        assert.equal(npc.currentKnot, 'start');
        const { lines, choices } = await nextOpenPrints(w);
        assert.deepEqual(lines, [], 'the greeting is not printed again');
        assert.deepEqual(choices, ['Anything new?', 'Bye.'], 'the thread rests on the home hub, no call choices');
        const greetings = w.nm.getConversationHistory('caller').filter((m) => m.text === 'Home line one.');
        assert.equal(greetings.length, 1);
    } finally { w.restore(); }
});

test('a greeting the player has never seen (the first event was a call) still shows on the next open', async () => {
    const w = await reloaded([['call', 'Call'], ['npc', 'Go ahead.']]);
    try {
        w.nm._resumeMidCallStory(w.nm.getNPC('caller'));
        await settle();
        const { lines } = await nextOpenPrints(w);
        assert.deepEqual(lines, ['Home line one.'], 'an unseen greeting is not hidden');
    } finally { w.restore(); }
});

test('the reset returns true and rewrites the saved story to the home knot', async () => {
    const w = await reloaded([['npc', 'Home line one.'], ['call', 'Call'], ['npc', 'Go ahead.']]);
    try {
        const npc = w.nm.getNPC('caller');
        const saved = npc.storyState;
        assert.equal(await PhoneChatConversation.resetToHome(npc, w.nm, new InkEngine('caller')), true);
        assert.notEqual(npc.storyState, saved, 'the saved story was rewritten');
        assert.equal(npc.currentKnot, 'start');
    } finally { w.restore(); }
});

test('a home knot that is a call knot is never settled, even when the thread shows its lines', async () => {
    // A home router that runs into a call's own knot must not be treated as the home hub: settling there
    // would leave the call's choices on the thread as texts. Here the home knot is the call knot itself.
    const w = await reloaded([['call', 'Call'], ['npc', 'Go ahead.']]);
    try {
        const npc = w.nm.getNPC('caller');
        npc.homeKnot = 'ring_talk';
        const { lines: callLines } = await (async () => {
            const conv = new PhoneChatConversation('caller', w.nm, new InkEngine('caller'));
            await conv.loadStory(json);
            conv.goToKnot('ring_talk');
            const out = [];
            while (conv.engine.story.canContinue) out.push(conv.continue().text.trim());
            return { lines: out };
        })();
        for (const line of callLines) w.nm.addMessage('caller', 'npc', line);
        assert.equal(await PhoneChatConversation.resetToHome(npc, w.nm, new InkEngine('caller')), true);
        const { lines } = await nextOpenPrints(w);
        assert.ok(lines.length > 0, 'the call knot is left unsettled, so its lines come at the next open');
    } finally { w.restore(); }
});
