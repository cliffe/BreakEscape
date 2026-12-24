// A person with no conversation never opens the chat (interaction-reach.js): a line of theirs, or no talk at all.
//   node test/js/npc-no-conversation.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

const root = '../../public/break_escape/js/';
const reach = await import(root + 'systems/interaction-reach.js');
const { tapPickList } = await import(root + 'systems/tap-pick.js');
const { npcHasConversation, npcSpokenLines, npcTalkMute, npcTalkBlocked, talkWithoutConversation, SPOKEN_TAP_GAP_MS } = reach;

function world(npc, extra = {}) {
    const barks = [];
    globalThis.window = {
        npcManager: { getNPC: id => (id === npc.id ? npc : null), conversationHistory: new Map() },
        barkSystem: { showBark: p => barks.push(p) },
        ...extra
    };
    return barks;
}
const person = (fields = {}) => ({ id: 'jo', displayName: 'Jo', npcType: 'person', ...fields });
const sprite = { npcId: 'jo' };

test('no story and no lines: talk is not offered and nothing is said', () => {
    const barks = world(person());
    assert.equal(npcTalkMute('jo'), true);
    assert.equal(npcTalkBlocked(sprite), true, 'no talk icon');
    assert.equal(talkWithoutConversation('jo'), true, 'the chat does not open');
    assert.equal(barks.length, 0);
});

test('no story but lines: talk is offered, and a tap says one without opening the chat', () => {
    const npc = person({ voice: { name: 'x' }, chatter: { kettle: { lines: ['One', 'Two'] } } });
    const barks = world(npc);
    assert.equal(npcTalkBlocked(sprite), false);
    assert.equal(talkWithoutConversation('jo', 1000), true);
    assert.equal(talkWithoutConversation('jo', 1001), true, 'a double tap says nothing more');
    assert.equal(talkWithoutConversation('jo', 1000 + SPOKEN_TAP_GAP_MS), true);
    assert.deepEqual(barks.map(b => b.message), ['One', 'Two']);
    assert.equal(barks[0].useTTS, true);
    assert.equal(barks[0].openPhone, false);
});

test('where lines come from: own chatter first, then what was said; never an unfired bark or text', () => {
    const npc = person({ eventMappings: [{ eventPattern: 'a', bark: 'Barked' }], timedMessages: [{ text: 'Texted' }] });
    world(npc);
    assert.deepEqual(npcSpokenLines(npc), []);
    assert.equal(npcTalkMute('jo'), true);
    window.npcManager.conversationHistory.set('jo', [{ type: 'npc', text: 'Said' }]);
    assert.deepEqual(npcSpokenLines(npc), ['Said']);
    npc.chatter = { coffee: ['Chat'] };
    assert.deepEqual(npcSpokenLines(npc), ['Chat']);
});

test('chatter: own pools only; situational topics and shut gates are left out', () => {
    const situational = ['grumble', 'grumble_off', 'cake', 'station_fail', 'work_fail', 'work_fail_printer', 'usb_refused',
        'wk_borrow', 'login_aloud', 'social_blocked', 'news', 'phone', 'phone_message'];
    const npc = person({ needs: {}, chatter: {
        ...Object.fromEntries(situational.map(t => [t, ['not now']])),
        gated: { requireGlobal: 'open', lines: ['Later'] }
    } });
    world(npc, { gameScenario: { chatter: { coffee: ['Shared'] } }, gameState: { globalVariables: {} } });
    assert.deepEqual(npcSpokenLines(npc), []);
    window.gameState.globalVariables.open = true;
    assert.deepEqual(npcSpokenLines(npc), ['Later']);
});

test('a story attached later is seen at the moment of the tap', () => {
    const npc = person();
    world(npc);
    assert.equal(talkWithoutConversation('jo'), true);
    for (const key of ['storyPath', 'storyJSON', 'callId']) {
        npc[key] = 'x';
        assert.equal(npcHasConversation(npc), true, key);
        assert.equal(npcTalkBlocked(sprite), false, key);
        assert.equal(talkWithoutConversation('jo'), false, key);
        delete npc[key];
    }
});

test('a story that will fail to load still goes to the chat, which shows the error', () => {
    const barks = world(person({ storyPath: 'scenarios/nowhere/missing.json', chatter: { t: ['Chat'] } }));
    assert.equal(talkWithoutConversation('jo'), false);
    assert.equal(barks.length, 0);
});

test('a mute person leaves the tap list; the object beside them stays', () => {
    const list = [{ isNpc: true, noTalk: true, underTap: true }, { isObject: true, onObjectPixels: true, underTap: true }];
    assert.deepEqual(tapPickList(list, []), [list[1]]);
});

test('E and its prompt pass over a mute person', () => {
    const npc = person();
    world(npc);
    const player = { x: 0, y: 0, direction: 'down' };
    const rooms = { r: { npcSprites: [{ npcId: 'jo', _isNPC: true, active: true, visible: true, x: 0, y: 20 }] } };
    const deps = { rooms, range: 64, rangeSq: 4096, npcReachDistSq: (p, s, d) => d, lineClear: () => true };
    assert.equal(reach.pickInteractable(player, deps), null);
    npc.storyPath = 'x';
    assert.equal(reach.pickInteractable(player, deps)?.kind, 'npc');
});

test('a hostile or knocked-out person is never mute, and E still picks the hostile one', () => {
    const npc = person();
    const state = { hostile: true, ko: false };
    world(npc, { npcHostileSystem: { isNPCHostile: () => state.hostile, isNPCKO: () => state.ko } });
    const player = { x: 0, y: 0, direction: 'down' };
    const rooms = { r: { npcSprites: [{ npcId: 'jo', _isNPC: true, active: true, visible: true, x: 0, y: 20 }] } };
    const deps = { rooms, range: 64, rangeSq: 4096, npcReachDistSq: (p, s, d) => d, lineClear: () => true };
    assert.equal(npcTalkMute('jo'), false);
    assert.equal(reach.pickInteractable(player, deps)?.kind, 'npc');
    state.hostile = false;
    assert.equal(reach.pickInteractable(player, deps), null, 'calmed: mute again');
    state.ko = true;
    assert.equal(npcTalkMute('jo'), false, 'knocked out: as before');
    assert.equal(reach.pickInteractable(player, deps), null);
});
