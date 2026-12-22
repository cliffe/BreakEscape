// Play companion slice 1: companion/context.js. A filled password or PIN field never reaches the
// context, a minigame off the allowlist gives only { id, title }, event log entries lose their
// data, console errors are masked, and globals and inventory are never copied.
// Run with: node test/js/companion-context.test.mjs   (or bin/test-js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { stripUrlQueries } from '../../public/break_escape/js/companion/redact.js';
import {
    buildContext, minigameContext, beatEvents, installErrorRing, resetConversation, noteDialogue,
    pictureAllowed, fitContext, TEXT_ALLOW
} from '../../public/break_escape/js/companion/context.js';

const PASSWORD = 'Zq7-made-up-pass';
const PIN = '4821';
const GLOBAL_SECRET = 'made-up-global-value';
const ITEM_SECRET = 'made-up-item-name';

/** A window with a minigame container holding real inputs, and a bridge shaped like the real one. */
function fakeGame({ minigameId, title = 'Screen', text = '', dialogue = null }) {
    const dom = new JSDOM('<!doctype html><body><div id="mg"><p class="txt"></p><input type="password" id="pw"><input id="pin"></div></body>');
    const win = dom.window;
    const doc = win.document;
    doc.querySelector('.txt').textContent = text;
    doc.getElementById('pw').value = PASSWORD;
    doc.getElementById('pin').value = PIN;
    const root = doc.getElementById('mg');
    // Same shape as systems/test-bridge: text is the container's rendered text (inputs' values are
    // not text), fields carry the values, exactly what context.js must never copy.
    const mgState = () => ({
        id: minigameId, title, available: true,
        text: root.textContent.trim(),
        fields: Array.from(root.querySelectorAll('input')).map((el, i) => ({ index: i, type: el.type, value: el.value })),
        controls: [{ index: 0, label: 'Submit ' + PIN }],
        ...(dialogue ? { dialogue } : {})
    });
    win.__test = {
        getState: () => ({
            scenario: 'test_play_companion',
            room: 'reception',
            player: { x: 100.5, y: 200, direction: 'up', hp: 3 },
            activeMinigame: minigameId ? { id: minigameId, title, type: 'X', isActive: true } : null,
            nearby: [
                { id: 'far_desk', kind: 'object', distance: 90, name: 'Desk' },
                { id: 'door:reception->office', kind: 'door', distance: 10, state: { locked: true } }
            ],
            dialogue,
            objectives: { aims: [
                { id: 'aim_a', title: 'Get in', status: 'active', tasks: [
                    { id: 't1', title: 'Talk to the receptionist', status: 'active' },
                    { id: 't0', title: 'Arrive', status: 'completed' }] },
                { id: 'aim_done', title: 'Done', status: 'completed', tasks: [] }
            ] },
            globals: { secret_var: GLOBAL_SECRET },
            inventory: [{ name: ITEM_SECRET }]
        }),
        minigame: { getState: mgState },
        peekLog: () => [
            { kind: 'event', event: 'room_entered', data: { roomId: 'reception', note: 'private words' } },
            { kind: 'event', event: 'global_variable_changed:door_code', data: { value: PIN } },
            { kind: 'event', event: 'item_picked_up', data: { name: ITEM_SECRET } },
            { kind: 'action', action: 'minigame.type', detail: { text: PIN } },
            { kind: 'event', event: 'minigame_completed', data: { minigameId: 'pin', code: PIN, id: 'has space no' } }
        ]
    };
    return win;
}

test('a keypad (off the allowlist) gives only id and title: its text, fields and controls never appear', () => {
    const win = fakeGame({ minigameId: 'pin', title: 'Door keypad', text: 'Enter code. Last tried ' + PIN });
    const ctx = buildContext(win);
    assert.deepEqual(ctx.minigame, { id: 'pin', title: 'Door keypad' });
    const json = JSON.stringify(ctx);
    assert.equal(json.includes(PIN), false, 'the PIN appears nowhere');
    assert.equal(json.includes(PASSWORD), false, 'the password appears nowhere');
});

test('filled password and PIN fields stay out even on an allowlisted minigame', () => {
    const win = fakeGame({ minigameId: 'notes', title: 'Notes', text: 'Shopping list' });
    const ctx = buildContext(win);
    assert.equal(ctx.minigame.text, 'Shopping list');
    const json = JSON.stringify(ctx);
    assert.equal(json.includes(PASSWORD), false);
    assert.equal(json.includes(PIN), false);
    assert.equal('fields' in ctx.minigame, false);
    assert.equal('controls' in ctx.minigame, false);
});

test('allowlisted text is masked: digit runs and flag shapes', () => {
    const win = fakeGame({ minigameId: 'text-file', title: 'memo.txt', text: 'Code is 9931 and flag{made_up_q}' });
    const ctx = buildContext(win);
    assert.equal(ctx.minigame.text, 'Code is [code] and [masked]');
});

test('globals and inventory are never copied', () => {
    const ctx = buildContext(fakeGame({ minigameId: null }));
    const json = JSON.stringify(ctx);
    assert.equal(json.includes(GLOBAL_SECRET), false);
    assert.equal(json.includes(ITEM_SECRET), false);
    assert.equal('globals' in ctx, false);
    assert.equal('inventory' in ctx, false);
});

test('room, position, facing, nearest by distance, active aims and tasks, viewport, driver', () => {
    const ctx = buildContext(fakeGame({ minigameId: null }));
    assert.equal(ctx.room, 'reception');
    assert.deepEqual(ctx.position, { x: 100.5, y: 200 });
    assert.equal(ctx.facing, 'up');
    assert.deepEqual(ctx.nearest, [{ id: 'door:reception->office', kind: 'door' }, { id: 'far_desk', kind: 'object' }]);
    assert.deepEqual(ctx.objectives, [{ id: 'aim_a', title: 'Get in', tasks: [{ id: 't1', title: 'Talk to the receptionist' }] }]);
    assert.equal(ctx.driver, 'owner');
    assert.equal(ctx.scenario, 'test_play_companion');
    assert.ok(ctx.viewport && 'w' in ctx.viewport);
    assert.equal(ctx.minigame, null);
});

test('events: beats only, name and id fields, never data', () => {
    const ev = buildContext(fakeGame({ minigameId: null })).events;
    assert.deepEqual(ev, [
        { event: 'room_entered', roomId: 'reception' },
        { event: 'minigame_completed', minigameId: 'pin' }
    ]);
    assert.equal(beatEvents(null).length, 0);
    const many = Array.from({ length: 50 }, (_, i) => ({ kind: 'event', event: 'room_entered', data: { roomId: 'r' + i } }));
    assert.equal(beatEvents(many).length, 20);
    assert.equal(beatEvents(many)[19].roomId, 'r49');
});

test('conversation: last 6 lines kept across polls, choices on screen, flags and digit runs masked', () => {
    resetConversation();
    for (let i = 1; i <= 8; i++) noteDialogue({ npcId: 'receptionist', speaker: 'Ama', text: 'Line ' + i });
    noteDialogue({ npcId: 'receptionist', speaker: 'Ama', text: 'Line 8' }); // the same line polled twice
    const dialogue = { npcId: 'receptionist', speaker: 'Ama', text: 'Since 1998, flag{made_up}', choices: [{ text: 'Ask about the door' }] };
    const ctx = buildContext(fakeGame({ minigameId: 'person-chat', title: 'Ama', text: 'chat text', dialogue }));
    assert.equal(ctx.conversation.npc, 'receptionist');
    assert.deepEqual(ctx.conversation.lines.map(l => l.text), ['Line 4', 'Line 5', 'Line 6', 'Line 7', 'Line 8', 'Since [code], [masked]']);
    assert.deepEqual(ctx.conversation.choices, ['Ask about the door']);
    // A new NPC starts a new list
    noteDialogue({ npcId: 'guard', speaker: 'Guard', text: 'Halt' });
    const c2 = buildContext(fakeGame({ minigameId: 'person-chat', dialogue: { npcId: 'guard', speaker: 'Guard', text: 'Halt', choices: [] } }));
    assert.deepEqual(c2.conversation.lines.map(l => l.text), ['Halt']);
});

test('console errors: last 10, masked, 200 chars; the original console.error still runs', () => {
    const calls = [];
    const listeners = {};
    const win = { console: { error: (...a) => calls.push(a) }, addEventListener: (t, f) => { listeners[t] = f; } };
    assert.equal(installErrorRing(win), true);
    assert.equal(installErrorRing(win), false, 'installed once');
    for (let i = 0; i < 12; i++) win.console.error('boom ' + i + ' code 55555 ' + 'x'.repeat(300));
    listeners.error({ message: 'uncaught flag{made_up_e}' });
    assert.equal(calls.length, 12);
    const ctx = buildContext({ __test: null });
    assert.equal(ctx.errors.length, 10);
    assert.ok(ctx.errors.every(e => e.length <= 200));
    assert.equal(JSON.stringify(ctx.errors).includes('55555'), false);
    assert.equal(ctx.errors[9], 'uncaught [masked]');
});

test('no picture over a minigame off the allowlist', () => {
    assert.equal(pictureAllowed(fakeGame({ minigameId: 'pin' })), false);
    assert.equal(pictureAllowed(fakeGame({ minigameId: 'notes' })), true);
    assert.equal(pictureAllowed(fakeGame({ minigameId: null })), true);
    assert.deepEqual([...TEXT_ALLOW].sort(), ['container', 'notes', 'person-chat', 'phone-chat', 'text-file']);
});

test('minigameContext with no summary is null; a bridge that throws gives an empty context, not a crash', () => {
    assert.equal(minigameContext(null, null), null);
    const ctx = buildContext({ __test: { getState() { throw new Error('x'); }, peekLog() { throw new Error('y'); } } });
    assert.equal(ctx.room, null);
    assert.deepEqual(ctx.events, []);
});

test('fitContext drops the bulky parts first and stays under the cap', () => {
    const big = { room: 'r', minigame: { id: 'notes', title: 't', text: 'y'.repeat(5000) }, errors: ['e'.repeat(200)], events: Array.from({ length: 2000 }, () => ({ event: 'room_entered', roomId: 'x' })) };
    const out = fitContext(big, 8000);
    assert.ok(JSON.stringify(out).length <= 8000);
    assert.equal(out.room, 'r');
    assert.equal(out.trimmed, true);
    assert.equal(fitContext({ room: 'r' }, 8000).trimmed, undefined);
});

test('chat text masks codes as well as flags: lines, speaker and choices', () => {
    resetConversation();
    const dialogue = { npcId: 'guard', speaker: 'Guard 90210', text: 'The code is 55555', choices: [{ text: 'Try 77777' }] };
    const ctx = buildContext(fakeGame({ minigameId: 'person-chat', dialogue }));
    assert.deepEqual(ctx.conversation.lines, [{ speaker: 'Guard [code]', text: 'The code is [code]' }]);
    assert.deepEqual(ctx.conversation.choices, ['Try [code]']);
});

test('URLs in error text lose their query and fragment', () => {
    assert.equal(stripUrlQueries('GET https://vm.example/console?ticket=abc&x=1 failed'), 'GET https://vm.example/console failed');
    assert.equal(stripUrlQueries('load /assets/a.png?sig=zz#frag (404)'), 'load /assets/a.png (404)');
    assert.equal(stripUrlQueries("at 'wss://h.example/s#key' then"), "at 'wss://h.example/s' then");
    assert.equal(stripUrlQueries('what? item #3 of /x/y'), 'what? item #3 of /x/y');
    const listeners = {};
    installErrorRing({ console: { error() {} }, addEventListener: (type, f) => { listeners[type] = f; } });
    listeners.error({ message: 'fetch https://h.example/a?token=madeupvalue failed' });
    const last = buildContext({ __test: null }).errors.at(-1);
    assert.equal(last, 'fetch https://h.example/a failed');
});
