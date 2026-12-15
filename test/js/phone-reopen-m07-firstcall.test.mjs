// m07 HaX: a first call left unanswered must not pin the thread on the first-call menu (S67 diag 2).
// Run with: node --test test/js/phone-reopen-m07-firstcall.test.mjs

import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'phone-reopen-m07-firstcall-'));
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
const newJson = load(join(here, '../../scenarios/m07_architects_gambit/ink/m07_phone_agent_0x99.json'));
// m07_phone_agent_0x99.json as committed at 20a495720, before the submenu choices moved into `= menu`

const syncGlobals = story => {
    for (const [k, v] of Object.entries(window.gameState.globalVariables)) {
        if (story.variablesState.GlobalVariableExistsWithName(k)) story.variablesState[k] = v;
    }
};

const GL = { team_assigned: true, team_assignment: 'trojan_horse' };

// Open the first call with the player doing nothing, save, then reopen under later globals.
const reopenAfter = async later => {
    globalThis.window = { gameState: { globalVariables: { ...GL } } };
    const first = new PhoneChatConversation('hax', { getNPC: () => null }, new InkEngine('hax'));
    await first.loadStory(newJson);
    syncGlobals(first.engine.story);
    const s = first.engine.story;
    s.ChoosePathString('start');
    while (s.canContinue) s.Continue();
    const firstChoices = s.currentChoices.map(c => c.text);
    const saved = first.saveState();

    globalThis.window = { gameState: { globalVariables: { ...GL, ...later } } };
    const conv = new PhoneChatConversation('hax', { getNPC: () => null }, new InkEngine('hax'));
    await conv.loadStory(newJson);
    conv.restoreState(saved);
    const out = conv.reopenWithCurrentGlobals(syncGlobals, { homeKnot: 'start' });
    return { firstChoices, out, texts: conv.engine.story.currentChoices.map(c => c.text) };
};

test('S67: the first call still offers layout, clock and Understood on a fresh open', async () => {
    const r = await reopenAfter({});
    assert.deepEqual(r.firstChoices, ['Walk me through the layout.', "What's the clock?", "Understood. Let's go."]);
});

test('S67: an unanswered first call reopens on the hub once the server hall is reached', async () => {
    const r = await reopenAfter({ server_hall_reached: true });
    assert.ok(r.texts.includes('Where do I stand?'), `got ${JSON.stringify(r.texts)}`);
    assert.ok(!r.texts.includes("What's the clock?"), `got ${JSON.stringify(r.texts)}`);
});

test('S67: after the grid is held and the feeders closed, the unanswered first call reopens with "Bring me in."', async () => {
    const r = await reopenAfter({ server_hall_reached: true, flag4_submitted: true, grid_saved: true,
        mercer_sabotage_started: true, mercer_sabotage_reversed: true, endgame_clear: true });
    assert.ok(r.texts.includes('Where do I stand?'), `got ${JSON.stringify(r.texts)}`);
    assert.ok(r.texts.includes('Bring me in.'), `got ${JSON.stringify(r.texts)}`);
});
