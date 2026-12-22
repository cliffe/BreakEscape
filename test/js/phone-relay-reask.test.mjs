// S9 recheck (review m1/M1/M2): the relay re-ask on the real m03 and m04 phone json, reached the way the engine
// reaches it (restore a saved story, then reopenWithCurrentGlobals), not through `start`.
// Run with: node --test test/js/phone-relay-reask.test.mjs

import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'phone-relay-reask-test-'));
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

const load = p => JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, ''));
const m03 = load(join(here, '../../scenarios/m03_ghost_in_the_machine/ink/m03_phone_agent0x99.json'));
const m04 = load(join(here, '../../scenarios/m04_critical_failure/ink/m04_phone_agent0x99.json'));

const syncGlobals = story => {
    for (const [k, v] of Object.entries(window.gameState.globalVariables)) {
        if (story.variablesState.GlobalVariableExistsWithName(k)) story.variablesState[k] = v;
    }
};
const fresh = async (json, globals) => {
    globalThis.window = { gameState: { globalVariables: { ...globals } } };
    const conv = new PhoneChatConversation('hax', { getNPC: () => null }, new InkEngine('hax'));
    await conv.loadStory(json);
    syncGlobals(conv.engine.story);
    return conv;
};
const run = (conv, knot) => {
    const story = conv.engine.story;
    story.ChoosePathString(knot);
    while (story.canContinue) story.Continue();
    return story.currentChoices.map(c => c.text);
};

test('m03: the resend is offered after the KO phase flip (mission_phase is act2_infiltration)', async () => {
    const conv = await fresh(m03, { briefing_played: true, victoria_ko: true, victoria_fate: 'ko',
        mission_phase: 'act2_infiltration', has_keycard: true, relay_card_received: false });
    assert.ok(run(conv, 'hub').some(t => /never reached my kit/.test(t)));
});

test('m03: report_progress does not claim the card when no give ran, and does after one', async () => {
    const g = { briefing_played: true, victoria_ko: true, victoria_fate: 'ko', mission_phase: 'act2_infiltration', has_keycard: true };
    const say = async globals => {
        const conv = await fresh(m03, { ...g, ...globals });
        const story = conv.engine.story;
        story.ChoosePathString('report_progress');
        let out = '';
        while (story.canContinue) out += story.Continue();
        return out;
    };
    assert.doesNotMatch(await say({}), /is in your kit/);
    assert.match(await say({ relay_card_sent: true, has_keycard: false }), /is in your kit/);
});

test('m04: a refused give leaves the re-ask for the reopen (saved story restored, latch cleared by room_entered)', async () => {
    const g = { briefing_played: true, guard_admitted: true, vance_met: true, vance_spoken: true, greeted: true,
        operative_relay_defeated: true, has_keycard: true, relay_card_received: false, relay_card_sent: false };
    const conv = await fresh(m04, g);
    const hub = run(conv, 'on_relay_ko_card');
    assert.ok(!hub.some(t => /never reached my kit/.test(t)), `hidden straight after the relay: ${JSON.stringify(hub)}`);
    assert.equal(conv.engine.story.variablesState.relay_card_sent, true);
    const saved = conv.saveState();

    // reopen with the latch still set (same room, give in flight): still hidden
    globalThis.window = { gameState: { globalVariables: { ...g, relay_card_sent: true } } };
    const same = new PhoneChatConversation('hax', { getNPC: () => null }, new InkEngine('hax'));
    await same.loadStory(m04);
    same.restoreState(saved);
    same.reopenWithCurrentGlobals(syncGlobals, { homeKnot: 'start', force: false });
    assert.ok(!same.engine.story.currentChoices.some(c => /never reached my kit/.test(c.text)));

    // the room changed, the give never landed: the mapping cleared the latch, so the re-ask is back
    globalThis.window = { gameState: { globalVariables: { ...g, relay_card_sent: false } } };
    const later = new PhoneChatConversation('hax', { getNPC: () => null }, new InkEngine('hax'));
    await later.loadStory(m04);
    later.restoreState(saved);
    later.reopenWithCurrentGlobals(syncGlobals, { homeKnot: 'start', force: false });
    const texts = later.engine.story.currentChoices.map(c => c.text);
    assert.ok(texts.some(t => /never reached my kit/.test(t)), JSON.stringify(texts));
});

test('m04 (PX m3): no resend after the hunter KO, and the hub is never empty', async () => {
    const g = { briefing_played: true, guard_admitted: true, vance_met: true, vance_spoken: true, greeted: true,
        operative_relay_defeated: true, has_keycard: true, relay_card_received: false, relay_card_sent: false };
    const before = run(await fresh(m04, g), 'support_hub');
    assert.ok(before.some(t => /never reached my kit/.test(t)), `offered when the bay Relay fell: ${JSON.stringify(before)}`);
    const after = run(await fresh(m04, { ...g, relay_hunter_ko: true }), 'support_hub');
    assert.ok(!after.some(t => /never reached my kit/.test(t)), JSON.stringify(after));
    assert.ok(after.length >= 1, 'hub still has options');
});
