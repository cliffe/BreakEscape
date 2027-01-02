// A phone contact's `shownName`: every surface that draws the name shows it until the story global is
// true, then the real displayName. The real NPCManager and ringer (phone-ring-harness) and the real
// phone, bark, history and notification modules on jsdom.
// Run with: node test/js/phone-shown-name-surfaces.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { makeWorld, endCall, jsRoot } from './phone-ring-harness.mjs';

const inert = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : inert()), apply: () => inert(), set: () => true });
globalThis.AudioContext = window.AudioContext = function AudioContext() { return inert(); };
globalThis.Audio = window.Audio = function Audio() { return inert(); };
globalThis.requestAnimationFrame = window.requestAnimationFrame = (f) => setTimeout(f, 0);
const imp = (rel) => import(pathToFileURL(join(jsRoot, rel)).href);
// Every import stays above the first test(): node:test runs the tests already registered while a later
// top-level await is still loading, with their fake clock and framework in place. A slow load (a busy machine)
// then overlaps a test. person-chat registers with window.MinigameFramework on import, so it must load while
// there is none, which is the case here.
const { default: PhoneChatUI } = await imp('minigames/phone-chat/phone-chat-ui.js');
const { default: PhoneChatHistory } = await imp('minigames/phone-chat/phone-chat-history.js');
const { PhoneChatMinigame } = await imp('minigames/phone-chat/phone-chat-minigame.js');
const { default: NPCBarkSystem } = await imp('systems/npc-barks.js');
const { PersonChatMinigame } = await imp('minigames/person-chat/person-chat-minigame.js');
const { callLaunch } = await imp('minigames/pretext-prep/pretext-card.js');
const { processGameActionTags } = await imp('minigames/helpers/chat-helpers.js');
const { getInfluenceMessage } = await imp('minigames/helpers/influence-message.js');

const REAL = 'Victor Hale';
const SHOWN = 'Unknown number';
const UNTIL = 'test_named';
const victor = (extra = {}) => ({ id: 'victor', displayName: REAL, avatar: 'victor.png', shownName: { name: SHOWN, until: UNTIL }, ...extra });
const cfg = (extra = {}) => ({ handlerIndex: 0, knot: 'ring_call', conversationMode: 'phone-chat', ring: true, once: true, cooldown: 0, ...extra });

/** A world with the listener registered (the harness skips registerNPC) and toasts recorded. */
function world({ npc = victor(), named = false } = {}) {
    const w = makeWorld({ npcs: [npc] });
    w.win.gameState.globalVariables[UNTIL] = named;
    w.nm._watchShownName(w.nm.getNPC(npc.id));
    w.toasts = [];
    w.win.showNotification = (message, type, title, duration, opts) => w.toasts.push({ message, type, title, duration, opts });
    return w;
}
const reveal = (w) => {
    w.win.gameState.globalVariables[UNTIL] = true;
    w.dispatcher.emit(`global_variable_changed:${UNTIL}`, { value: true });
};
const ring = async (w, extra, id = 'victor') => { w.nm._handleEventMapping(id, 'room_entered', cfg(extra), {}); await w.advance(300); };
const text = (sel) => document.querySelector(sel)?.textContent;
const attr = (sel, name) => document.querySelector(sel)?.getAttribute(name);
const layerText = () => document.querySelector('#phone-ring-layer')?.textContent || '';
const openPanel = (w, type) => { w.fw.currentMinigame = { _sceneType: type, params: {}, _ending: false }; w.win.phoneRinger.onMinigameStarted?.(type, {}); };
const noRealName = (s, what) => assert.ok(!s.includes(REAL), `${what} shows the real name: ${s}`);

// ---- 1. the ringer -------------------------------------------------------------------------------------

test('ringing: the banner, its Answer label and its picture use the shown name', async () => {
    const w = world();
    try {
        await ring(w);
        assert.equal(text('.incoming-call-name'), SHOWN);
        assert.equal(attr('.incoming-call-answer', 'aria-label'), `Answer call from ${SHOWN}`);
        assert.equal(document.querySelector('.incoming-call-avatar img'), null, 'the face is hidden with the name');
        noRealName(document.querySelector('#phone-ring-layer').innerHTML, 'the ring layer');
    } finally { w.restore(); }
});

test('answered: the call opens under the shown name', async () => {
    const w = world();
    try {
        await ring(w);
        w.click('.incoming-call-answer');
        await w.advance(2000);
        assert.equal(w.calls.started.find((c) => c.type === 'phone-chat').params.title, SHOWN);
    } finally { w.restore(); }
});

test('a withheld ring still says "No caller ID" and its pill "Caller"', async () => {
    const w = world();
    try {
        await ring(w, { ring: { withheld: true } });
        assert.equal(text('.incoming-call-name'), 'No caller ID');
        assert.equal(attr('.incoming-call-answer', 'aria-label'), 'Answer call from No caller ID');
        noRealName(layerText(), 'the withheld banner');
        assert.ok(!layerText().includes(SHOWN));
    } finally { w.restore(); }
    const w2 = world();
    try {
        openPanel(w2, 'person-chat');
        await ring(w2, { ring: { withheld: true } });
        assert.equal(text('.incoming-call-waiting .incoming-call-status'), 'Caller · call waiting');
    } finally { w2.restore(); }
});

test('a withheld ring once the story has named the contact: real name and face on the banner, real name on the pill', async () => {
    const w = world({ named: true });
    try {
        await ring(w, { ring: { withheld: true } });
        assert.equal(text('.incoming-call-name'), REAL);
        assert.equal(attr('.incoming-call-answer', 'aria-label'), `Answer call from ${REAL}`);
        assert.ok(document.querySelector('.incoming-call-avatar img'), 'the face shows with the name');
    } finally { w.restore(); }
    const w2 = world();
    try {
        openPanel(w2, 'person-chat');
        await ring(w2, { ring: { withheld: true } });
        assert.equal(text('.incoming-call-waiting .incoming-call-status'), 'Caller · call waiting');
        reveal(w2);
        await w2.advance(100);
        assert.equal(text('.incoming-call-waiting .incoming-call-status'), `${REAL} · call waiting`);
    } finally { w2.restore(); }
});

test('a withheld ring while it is ringing: the banner takes the name when the story gives it', async () => {
    const w = world();
    try {
        await ring(w, { ring: { withheld: true } });
        assert.equal(text('.incoming-call-name'), 'No caller ID');
        reveal(w);
        await w.advance(100);
        assert.equal(text('.incoming-call-name'), REAL);
    } finally { w.restore(); }
});

test('a withheld ring from a contact without shownName never shows the name, nor does its row', async () => {
    const w = world({ npc: victor({ shownName: undefined }), named: true });
    try {
        await ring(w, { ring: { withheld: true } });
        assert.equal(text('.incoming-call-name'), 'No caller ID');
        noRealName(document.querySelector('#phone-ring-layer').innerHTML, 'the ring layer');
        assert.equal(w.nm.addCallRow('victor', 'missed', { withheld: true }).text, 'Missed call: No caller ID');
        assert.equal(w.nm.addCallRow('victor', 'incoming', { withheld: true, seconds: 5 }).text, 'Call: No caller ID');
    } finally { w.restore(); }
});

test('withheld call rows: no caller ID until the story names them, the ordinary words after; old rows stay', async () => {
    const w = world();
    try {
        const old = w.nm.addCallRow('victor', 'missed', { withheld: true });
        assert.equal(old.text, 'Missed call: No caller ID');
        reveal(w);
        assert.equal(w.nm.addCallRow('victor', 'missed', { withheld: true }).text, 'Missed call');
        assert.equal(w.nm.addCallRow('victor', 'incoming', { withheld: true, seconds: 65 }).text, 'Incoming call, 1:05');
        assert.equal(old.text, 'Missed call: No caller ID');
    } finally { w.restore(); }
});

test('a call waiting while a panel is open: the pill uses the shown name, then the real one', async () => {
    const w = world();
    try {
        openPanel(w, 'person-chat');
        await ring(w);
        assert.equal(text('.incoming-call-waiting .incoming-call-status'), `${SHOWN} · call waiting`);
        noRealName(layerText(), 'the pill');
        reveal(w);
        await w.advance(100);
        assert.equal(text('.incoming-call-waiting .incoming-call-status'), `${REAL} · call waiting`);
    } finally { w.restore(); }
});

// ---- 1b. the ringer's toasts ------------------------------------------------------------------------------

/** The toast names the shown name now, and its refresh names the real one after the reveal. */
function namedToast(w, t, build) {
    assert.ok(t, `no toast; got ${JSON.stringify(w.toasts.map((x) => x.message))}`);
    assert.equal(t.message, build(SHOWN));
    assert.equal(t.opts.refresh().message, build(SHOWN), 'refresh before the reveal');
    reveal(w);
    assert.equal(t.opts.refresh().message, build(REAL), 'refresh after the reveal');
}

test('the fight toast: shown name, refresh, and staleIf matched on the shown name', async () => {
    const w = world();
    try {
        w.win.playerInCombat = () => true;
        await ring(w);
        const t = w.toasts.find((x) => /is calling/.test(x.message));
        assert.equal(t?.opts.staleIf(), false, 'still queued');
        namedToast(w, t, (n) => `${n} is calling. It rings when the fight is over.`);
    } finally { w.restore(); }
});

test('the rang-off toast and the missed row: shown name in the toast, no name in the row', async () => {
    const w = world();
    try {
        openPanel(w, 'lockpick');
        await ring(w);
        w.click('.incoming-call-answer');
        await w.advance(1000);
        assert.equal(text('.incoming-call-hold .incoming-call-status'), `${SHOWN} · on hold · close this to talk`);
        await w.advance(100000);
        const t = w.toasts.find((x) => /rang off/.test(x.message));
        noRealName(JSON.stringify(w.nm.conversationHistory.get('victor') || []), 'the thread rows');
        namedToast(w, t, (n) => `${n} rang off. Call back from the thread.`);
    } finally { w.restore(); }
});

test('the call-ended-early toast: shown name and refresh', async () => {
    const w = world();
    try {
        await ring(w);
        w.click('.incoming-call-answer');
        await w.advance(2000);
        endCall(w, { _endedByCall: true, _hungUpEarly: true });
        await w.advance(500);
        const t = w.toasts.find((x) => /Call ended early/.test(x.message));
        namedToast(w, t, (n) => `Call ended early. Call ${n} back from the phone.`);
    } finally { w.restore(); }
});

test('the missed-call toast of a declined or rung-out call: shown name, refresh, and gone once the call is not owed', async () => {
    for (const how of ['decline', 'ring out']) {
        const w = world();
        try {
            await ring(w);
            if (how === 'decline') w.win.phoneRinger.decline('victor');
            else await w.advance(40000);
            const t = w.toasts.find((x) => /Missed call from/.test(x.message));
            assert.equal(t?.opts.action.label, 'Call back', how);
            assert.equal(t.opts.staleIf(), false, how);
            namedToast(w, t, (n) => `Missed call from ${n}.`);
            assert.equal(t.opts.staleIf(), false, `${how}: the reveal alone does not drop it`);
            w.win.phoneRinger.clearStaleCallback('victor');
            assert.equal(t.opts.staleIf(), true, how);
        } finally { w.restore(); }
    }
});

test('the missed-call toast after a reload: shown name and refresh; the callback button label too', async () => {
    const first = world();
    let saved;
    try {
        await ring(first);
        saved = JSON.parse(JSON.stringify(first.nm.exportPhoneState()));
    } finally { first.restore(); }
    const w = world();
    try {
        w.nm.restorePhoneState(saved);
        w.dispatcher.emit('game_loaded', {});
        await w.advance(500);
        const t = w.toasts.find((x) => /Missed call from/.test(x.message));
        const phone = { _sceneType: 'phone-chat', _ending: false, phoneId: 'player_phone', gameState: { isActive: true },
            params: { phoneId: 'player_phone' }, currentNPCId: 'victor', showIncomingCall() {}, hideIncomingCall() {}, _refreshCallButton() {} };
        w.fw.currentMinigame = phone;
        w.win.phoneRinger.registerPhone(phone);
        const button = () => w.ringer.callButtonFor('victor', phone);
        assert.equal(button()?.ariaLabel, `Call ${SHOWN} back`);
        namedToast(w, t, (n) => `Missed call from ${n}.`);
        assert.equal(button().ariaLabel, `Call ${REAL} back`);
    } finally { w.restore(); }
});

test('the voicemail toast: shown name and refresh; withheld names nobody', async () => {
    const w = world();
    try {
        w.nm._voicemailDeps = async () => ({ Conversation: { runVoicemail: async () => ({ ran: true }) }, InkEngine: class {}, processGameActionTags() {} });
        await w.nm.runVoicemail('victor', 'ring_vm', { withheld: true });
        assert.equal(w.toasts.at(-1).message, 'New voicemail');
        assert.equal(w.toasts.at(-1).opts?.refresh?.().message ?? 'New voicemail', 'New voicemail');
        await w.nm.runVoicemail('victor', 'ring_vm');
        namedToast(w, w.toasts.at(-1), (n) => `New voicemail from ${n}`);
        await w.nm.runVoicemail('victor', 'ring_vm', { withheld: true });
        assert.equal(w.toasts.at(-1).message, `New voicemail from ${REAL}`, 'named by now, so the toast says who');
    } finally { w.restore(); }
});

// ---- 2. the phone screens, barks, notes and the text export ------------------------------------------------

const omar = { id: 'omar', displayName: 'Omar Said' };

/** A world with a second contact and a line in each thread. */
function phoneWorld(opts = {}) {
    const w = world(opts);
    w.nm.npcs.set('omar', { npcType: 'phone', phoneId: 'player_phone', currentKnot: 'start', homeKnot: 'start', ...omar });
    w.nm.conversationHistory.set('victor', [{ type: 'npc', text: 'Are you there?', timestamp: 1, read: true }]);
    w.nm.conversationHistory.set('omar', [{ type: 'npc', text: 'victor: I am on the line too.', timestamp: 2, read: true }]);
    return w;
}
function makeUI(w, params = {}) {
    const host = document.body.appendChild(document.createElement('div'));
    const ui = new PhoneChatUI(host, { phoneId: 'player_phone', ...params }, w.nm);
    ui.render();
    return ui;
}
const q = (ui, sel) => ui.container.querySelector(sel);
const rowOf = (ui, id) => q(ui, `[data-npc-id="${id}"]`);
const threadName = (ui) => q(ui, '.npc-name')?.textContent;
const regionLabel = (ui) => ui.container.querySelector('[aria-label^="Conversation with"]')?.getAttribute('aria-label');

test('the contact list row uses the shown name and hides the face', () => {
    const w = phoneWorld();
    try {
        const ui = makeUI(w);
        ui.showContactList('player_phone');
        const row = rowOf(ui, 'victor');
        assert.ok(row.textContent.includes(SHOWN), row.textContent);
        noRealName(row.outerHTML, 'the contact row');
        assert.equal(row.querySelector('img'), null, 'the face is hidden with the name');
        assert.ok(rowOf(ui, 'omar').textContent.includes('Omar Said'));
    } finally { w.restore(); }
});

test("the row preview names a hidden contact by the shown name in another contact's row, and the real one once named", () => {
    for (const prefix of ['victor', REAL]) {
        const w = phoneWorld();
        try {
            w.nm.conversationHistory.set('omar', [{ type: 'npc', text: `${prefix}: On the line.`, timestamp: 2, read: true }]);
            const ui = makeUI(w);
            ui.showContactList('player_phone');
            const preview = () => rowOf(ui, 'omar').querySelector('.contact-last-message').textContent.trim();
            assert.equal(preview(), `${SHOWN}: On the line.`, `prefix ${prefix}`);
            noRealName(rowOf(ui, 'omar').outerHTML, "another contact's row");
            w.win.gameState.globalVariables[UNTIL] = true;
            assert.ok(ui.refreshContactList());
            assert.equal(preview(), `${REAL}: On the line.`, `prefix ${prefix}`);
        } finally { w.restore(); }
    }
});

test('a voicemail row preview drops the "voice:" marker; the player\'s own words are left alone', () => {
    const w = phoneWorld();
    try {
        const ui = makeUI(w);
        const omarNpc = w.nm.getNPC('omar');
        assert.equal(ui.previewText({ type: 'npc', text: 'voice: Call me back.' }, omarNpc), 'Call me back.');
        assert.equal(ui.previewText({ type: 'player', text: 'victor: who is that?' }, omarNpc), 'You: victor: who is that?');
        assert.equal(ui.previewText({ type: 'npc', text: 'Note: bring the badge.' }, omarNpc), 'Note: bring the badge.');
    } finally { w.restore(); }
});

test('the thread header and region label use the shown name and hide the face; the real ones once named', () => {
    const w = phoneWorld();
    try {
        const ui = makeUI(w);
        ui.showConversation('victor');
        assert.equal(threadName(ui), SHOWN);
        assert.equal(regionLabel(ui), `Conversation with ${SHOWN}`);
        assert.equal(q(ui, 'img.conversation-avatar'), null);
        noRealName(ui.container.innerHTML, 'the open thread');
    } finally { w.restore(); }
    const w2 = phoneWorld({ named: true });
    try {
        const ui = makeUI(w2);
        ui.showConversation('victor');
        assert.equal(threadName(ui), REAL);
        assert.equal(regionLabel(ui), `Conversation with ${REAL}`);
        assert.equal(q(ui, 'img.conversation-avatar')?.alt, REAL);
    } finally { w2.restore(); }
});

test('a hidden contact speaking in another thread is labelled by the shown name', async () => {
    const w = phoneWorld();
    try {
        const ui = makeUI(w);
        ui.showConversation('omar');
        // The minigame draws the stored rows; the ui draws one at a time
        ui.addMessage('npc', w.nm.conversationHistory.get('omar')[0].text);
        await w.advance(100);
        assert.equal(q(ui, '.message-sender')?.textContent.replace(/:$/, ''), SHOWN);
        noRealName(ui.container.innerHTML, "another contact's thread");
    } finally { w.restore(); }
});

test('a line prefixed with the hidden contact\'s real name is labelled by the shown name, in a thread and on a call', async () => {
    const line = `${REAL}: Hello there.`;
    for (const voiced of [false, true]) {
        const w = phoneWorld();
        try {
            const ui = makeUI(w, voiced ? { voiced: true, npcId: 'omar' } : {});
            ui.showConversation('omar');
            ui.addMessage('npc', line);
            await w.advance(100);
            const who = q(ui, voiced ? '.call-subtitle-speaker' : '.message-sender');
            assert.equal(who?.textContent.replace(/:$/, ''), SHOWN);
            if (voiced) assert.equal(threadName(ui), SHOWN, 'the on-the-line header');
            noRealName(ui.container.innerHTML, voiced ? "another contact's call" : "another contact's thread");
        } finally { w.restore(); }
    }
});

test('the call screen: header and subtitle speaker use the shown name', async () => {
    const w = phoneWorld();
    try {
        const ui = makeUI(w, { voiced: true });
        ui.showConversation('victor');
        ui.addMessage('npc', 'Listen to me.');
        await w.advance(100);
        assert.equal(threadName(ui), SHOWN);
        assert.ok(ui.container.textContent.includes('Listen to me.'), 'the subtitle drew');
        assert.ok(ui.container.textContent.includes(SHOWN));
        noRealName(ui.container.innerHTML, 'the call screen');
    } finally { w.restore(); }
});

test('a bark queued before the story names the contact shows the real name when it is drawn, and not before', async () => {
    for (const named of [false, true]) {
        const w = phoneWorld();
        try {
            const barks = new NPCBarkSystem(w.nm);
            w.win.currentConversationMinigameType = 'person-chat';
            barks.showBark({ npcId: 'victor', npcName: REAL, message: 'Pick up.', avatar: 'victor.png' });
            assert.equal(barks.deferredBarkQueue.length, 1, 'held behind the chat');
            if (named) reveal(w);
            delete w.win.currentConversationMinigameType;
            const drained = barks.drainDeferredBarks();
            await w.advance(3000);
            await drained;
            const el = document.querySelector('.npc-bark');
            assert.equal(el?.querySelector('.npc-bark-text').textContent, `${named ? REAL : SHOWN}: Pick up.`);
            const img = el.querySelector('img.npc-bark-avatar');
            if (named) assert.equal(img?.alt, REAL);
            else { assert.equal(img, null, 'no face while the name is hidden'); noRealName(el.outerHTML, 'the bark'); }
        } finally { delete w.win.currentConversationMinigameType; w.restore(); }
    }
});

/** A phone-chat minigame reduced to what the two "Save to notes" methods read. */
function saver(w, ui, thread) {
    const mg = Object.create(PhoneChatMinigame.prototype);
    Object.assign(mg, { npcManager: w.nm, ui, params: ui.params, phoneId: 'player_phone', currentNPCId: thread,
        history: thread ? new PhoneChatHistory(thread, w.nm) : null });
    const notes = [];
    w.win.startNotesMinigame = (item) => notes.push(item);
    return { mg, notes };
}
const noteText = (note) => JSON.stringify(note.scenarioData || note);

test('"Save to notes" from the list and from the thread keep the name as shown when saved', () => {
    const w = phoneWorld();
    try {
        const ui = makeUI(w);
        ui.showConversation('victor');
        const list = saver(w, ui, null);
        list.mg.saveContactListToNotepad();
        assert.ok(noteText(list.notes[0]).includes(`• ${SHOWN}`), noteText(list.notes[0]));
        noRealName(noteText(list.notes[0]), 'the contacts note');
        const thread = saver(w, ui, 'victor');
        thread.mg.saveConversationToNotepad();
        const note = thread.notes[0];
        const before = noteText(note);
        assert.ok(before.includes(`CONVERSATION WITH ${SHOWN.toUpperCase()}`), before);
        assert.ok(before.includes(`${SHOWN}: Are you there?`), before);
        assert.ok(before.includes(`Chat: ${SHOWN}`), before);
        noRealName(before, 'the thread note');
        reveal(w);
        assert.equal(noteText(note), before, 'a note saved before the reveal keeps the shown name');
        thread.mg.saveConversationToNotepad();
        assert.ok(noteText(thread.notes[1]).includes(`${REAL}: Are you there?`));
    } finally { w.restore(); }
});

test('the thread text export uses the shown name, then the real one', () => {
    const w = phoneWorld();
    try {
        const history = new PhoneChatHistory('victor', w.nm);
        const before = history.exportAsText(false);
        assert.ok(before.startsWith(`Conversation with ${SHOWN}\n`), before);
        noRealName(before, 'the export');
        reveal(w);
        assert.ok(history.exportAsText(false).startsWith(`Conversation with ${REAL}\n`));
    } finally { w.restore(); }
});

// ---- 3. the story names the contact while something is open, the listener, and a reload --------------------

/** An open phone-chat on the framework, as far as NPCManager's repaint reads it. */
const openChat = (w, ui, extra = {}) => { w.fw.currentMinigame = { _sceneType: 'phone-chat', _ending: false, params: ui.params, ui, ...extra }; };

test('named with the thread open: header, region label and face redraw', () => {
    const w = phoneWorld();
    try {
        const ui = makeUI(w);
        ui.showConversation('victor');
        openChat(w, ui);
        assert.equal(threadName(ui), SHOWN);
        reveal(w);
        assert.equal(threadName(ui), REAL);
        assert.equal(regionLabel(ui), `Conversation with ${REAL}`);
        assert.equal(q(ui, 'img.conversation-avatar')?.alt, REAL);
        assert.equal(ui.container.querySelectorAll('.npc-name').length, 1, 'redrawn, not added');
    } finally { w.restore(); }
});

test('named during a call: the call header and the phone title redraw', () => {
    const w = phoneWorld();
    try {
        const ui = makeUI(w, { voiced: true, npcId: 'victor', title: SHOWN });
        ui.showConversation('victor');
        const headerElement = document.body.appendChild(document.createElement('div'));
        headerElement.innerHTML = `<h3>${SHOWN}</h3>`;
        const mg = Object.assign(Object.create(PhoneChatMinigame.prototype),
            { npcManager: w.nm, ui, params: ui.params, headerElement, _sceneType: 'phone-chat', _ending: false });
        w.fw.currentMinigame = mg;
        reveal(w);
        assert.equal(threadName(ui), REAL);
        assert.equal(headerElement.querySelector('h3').textContent, REAL);
        assert.equal(mg.params.title, REAL, 'the note footer reads the title');
    } finally { w.restore(); }
});

test('named with the contact list open: the row redraws', async () => {
    const w = phoneWorld();
    try {
        const ui = makeUI(w);
        ui.showContactList('player_phone');
        openChat(w, ui);
        assert.ok(rowOf(ui, 'victor').textContent.includes(SHOWN));
        reveal(w);
        await w.advance(100);
        assert.ok(rowOf(ui, 'victor').textContent.includes(REAL), rowOf(ui, 'victor').textContent);
        assert.ok(!rowOf(ui, 'victor').textContent.includes(SHOWN));
        assert.ok(rowOf(ui, 'victor').querySelector('img'), 'the row has its face');
    } finally { w.restore(); }
});

test('named with the banner ringing: name, Answer label and face redraw', async () => {
    const w = world();
    try {
        await ring(w);
        assert.equal(text('.incoming-call-name'), SHOWN);
        reveal(w);
        await w.advance(50);
        assert.equal(text('.incoming-call-name'), REAL);
        assert.equal(attr('.incoming-call-answer', 'aria-label'), `Answer call from ${REAL}`);
        assert.ok(document.querySelector('.incoming-call-avatar img'), 'the face shows');
    } finally { w.restore(); }
});

/** The contact list open as the ringer's registered phone, so a call for it rings inside it. */
function phoneOpen(w) {
    const ui = makeUI(w);
    ui.showContactList('player_phone');
    const phone = { ui, params: { phoneId: 'player_phone' }, _sceneType: 'phone-chat', _ending: false, gameState: { isActive: true },
        showIncomingCall: (view) => ui.showIncomingCall(view), hideIncomingCall: () => ui.hideIncomingCall() };
    w.fw.currentMinigame = phone;
    w.win.phoneRinger.registerPhone(phone);
    return ui;
}
const panelOf = (ui) => q(ui, '.phone-incoming-call');
const panelName = (ui) => q(ui, '.phone-incoming-call-name')?.textContent;

test('a withheld ring inside the open phone: "No caller ID", no face, in the panel and its label', async () => {
    const w = phoneWorld();
    try {
        const ui = phoneOpen(w);
        await ring(w, { ring: { withheld: true } });
        assert.equal(panelName(ui), 'No caller ID');
        assert.match(panelOf(ui).getAttribute('aria-label'), /No caller ID/);
        assert.equal(panelOf(ui).querySelector('img'), null, 'the face is hidden');
        noRealName(panelOf(ui).outerHTML, 'the in-phone panel');
        assert.ok(!panelOf(ui).outerHTML.includes(SHOWN), 'the shown name does not give the caller away either');
        assert.equal(document.querySelector('.incoming-call'), null, 'no second banner outside the phone');
    } finally { w.restore(); }
});

test('a withheld ring inside the open phone once the story has named the contact: real name and face', async () => {
    const w = phoneWorld({ named: true });
    try {
        const ui = phoneOpen(w);
        await ring(w, { ring: { withheld: true } });
        assert.equal(panelName(ui), REAL);
        assert.ok(panelOf(ui).getAttribute('aria-label').includes(REAL));
        assert.ok(panelOf(ui).querySelector('img'), 'the face shows with the name');
        assert.ok(!panelOf(ui).outerHTML.includes('No caller ID'));
    } finally { w.restore(); }
});

test('registerNPC sets the listener, once per global, and only for a truthy change', () => {
    const w = makeWorld();
    try {
        const painted = [];
        w.nm._repaintShownNames = (g) => painted.push(g);
        w.nm.registerNPC(victor({ npcType: 'phone', phoneId: 'player_phone' }));
        w.nm.registerNPC(victor({ id: 'second', npcType: 'phone', phoneId: 'player_phone' }));
        w.dispatcher.emit(`global_variable_changed:${UNTIL}`, { value: false });
        assert.deepEqual(painted, []);
        w.dispatcher.emit(`global_variable_changed:${UNTIL}`, { value: true });
        assert.deepEqual(painted, [UNTIL]);
    } finally { w.restore(); }
});

test('reload: a fresh world draws the shown name before the story named the contact, the real one after, old rows too', async () => {
    const first = phoneWorld();
    let saved;
    try {
        await ring(first);
        first.click('.incoming-call-decline');
        await first.advance(100);
        saved = JSON.parse(JSON.stringify(first.nm.exportPhoneState()));
    } finally { first.restore(); }
    const savedText = JSON.stringify(saved);
    noRealName(savedText, 'the saved state');
    assert.ok(!savedText.includes(SHOWN), 'no name is stored');
    for (const named of [false, true]) {
        const w = phoneWorld({ named });
        try {
            w.nm.conversationHistory.clear();   // a fresh page holds no rows of its own
            w.nm.restorePhoneState(saved);
            const rows = w.nm.getConversationHistory('victor');
            assert.ok(rows.some((m) => m.type === 'call'), 'the old call row came back');
            const name = named ? REAL : SHOWN;
            const ui = makeUI(w);
            ui.showContactList('player_phone');
            assert.ok(rowOf(ui, 'victor').textContent.includes(name));
            ui.showConversation('victor');
            assert.equal(threadName(ui), name);
            const note = saver(w, ui, 'victor');
            note.mg.saveConversationToNotepad();
            assert.ok(noteText(note.notes[0]).includes(`${name}: Are you there?`), noteText(note.notes[0]));
            assert.ok(new PhoneChatHistory('victor', w.nm).exportAsText(false).startsWith(`Conversation with ${name}\n`));
            if (!named) noRealName(ui.container.innerHTML, 'the reloaded thread');
        } finally { w.restore(); }
    }
});

// ---- 4. no setting: nothing changes; and the displayName reads are pinned ----------------------------------

const plain = { id: 'victor', displayName: REAL, avatar: 'victor.png' };
const plainWorld = () => phoneWorld({ npc: plain });

test('no shownName: every surface draws displayName, with the face', async () => {
    const w = plainWorld();
    try {
        await ring(w);
        assert.equal(text('.incoming-call-name'), REAL);
        assert.equal(attr('.incoming-call-answer', 'aria-label'), `Answer call from ${REAL}`);
        assert.ok(document.querySelector('.incoming-call-avatar img'));
    } finally { w.restore(); }
    const w2 = plainWorld();
    try {
        openPanel(w2, 'person-chat');
        await ring(w2);
        assert.equal(text('.incoming-call-waiting .incoming-call-status'), `${REAL} · call waiting`);
    } finally { w2.restore(); }
    const w3 = plainWorld();
    try {
        const ui = makeUI(w3);
        ui.showContactList('player_phone');
        assert.equal(rowOf(ui, 'victor').querySelector('.contact-name').textContent, REAL);
        ui.showConversation('victor');
        assert.equal(threadName(ui), REAL);
        assert.equal(regionLabel(ui), `Conversation with ${REAL}`);
        assert.equal(q(ui, 'img.conversation-avatar')?.alt, REAL);
        assert.ok(new PhoneChatHistory('victor', w3.nm).exportAsText(false).startsWith(`Conversation with ${REAL}\n`));
        const note = saver(w3, ui, 'victor');
        note.mg.saveConversationToNotepad();
        assert.ok(noteText(note.notes[0]).includes(`CONVERSATION WITH ${REAL.toUpperCase()}`));
        assert.ok(noteText(note.notes[0]).includes(`Chat: ${REAL}`));
        const barks = new NPCBarkSystem(w3.nm);
        barks.showBark({ npcId: 'victor', npcName: REAL, message: 'Pick up.', avatar: 'victor.png' });
        await w3.advance(100);
        const el = document.querySelector('.npc-bark');
        assert.equal(el.querySelector('.npc-bark-text').textContent, `${REAL}: Pick up.`);
        assert.equal(el.querySelector('img.npc-bark-avatar').alt, REAL);
    } finally { w3.restore(); }
});

test('no shownName: toasts carry the same words and no new options', async () => {
    const only = (w, re) => w.toasts.find((t) => re.test(t.message));
    const w = plainWorld();
    try {
        w.nm._voicemailDeps = async () => ({ Conversation: { runVoicemail: async () => ({ ran: true }) }, InkEngine: class {}, processGameActionTags() {} });
        await w.nm.runVoicemail('victor', 'ring_vm');
        const vm = w.toasts.at(-1);
        assert.deepEqual([vm.message, vm.duration, vm.opts], [`New voicemail from ${REAL}`, undefined, undefined]);
        openPanel(w, 'lockpick');
        await ring(w);
        w.click('.incoming-call-answer');
        await w.advance(100000);
        const off = only(w, /rang off/);
        assert.deepEqual([off.message, off.duration, off.opts], [`${REAL} rang off. Call back from the thread.`, undefined, undefined]);
    } finally { w.restore(); }
    const w2 = plainWorld();
    try {
        w2.win.playerInCombat = () => true;
        await ring(w2);
        const t = only(w2, /is calling/);
        assert.equal(t.message, `${REAL} is calling. It rings when the fight is over.`);
        assert.deepEqual(Object.keys(t.opts), ['staleIf']);
    } finally { w2.restore(); }
    const w3 = plainWorld();
    let saved;
    try {
        await ring(w3);
        saved = JSON.parse(JSON.stringify(w3.nm.exportPhoneState()));
        w3.click('.incoming-call-answer');
        await w3.advance(2000);
        endCall(w3, { _endedByCall: true, _hungUpEarly: true });
        await w3.advance(500);
        const t = only(w3, /Call ended early/);
        assert.equal(t.message, `Call ended early. Call ${REAL} back from the phone.`);
        assert.deepEqual(Object.keys(t.opts).sort(), ['action', 'staleIf']);
    } finally { w3.restore(); }
    const w4 = plainWorld();
    try {
        w4.nm.restorePhoneState(saved);
        w4.dispatcher.emit('game_loaded', {});
        await w4.advance(500);
        const t = only(w4, /Missed call/);
        assert.equal(t.message, `Missed call from ${REAL}.`);
        assert.deepEqual(Object.keys(t.opts).sort(), ['action', 'staleIf', 'untilClose']);
    } finally { w4.restore(); }
});

// ---- what a reveal redraws ---------------------------------------------------------------------------------------

test('named mid-call: the lines already subtitled take the real name, for the caller and a third party', async () => {
    const w = phoneWorld();
    try {
        const ui = makeUI(w, { voiced: true, npcId: 'victor' });
        ui.showConversation('victor');
        openChat(w, ui);
        ui.addMessage('npc', 'Listen to me.');
        await w.advance(100);
        reveal(w);
        assert.equal(q(ui, '.call-subtitle-speaker').textContent, `${REAL}:`);
    } finally { w.restore(); }
    const w2 = phoneWorld();
    try {
        const ui = makeUI(w2, { voiced: true, npcId: 'omar' });
        ui.showConversation('omar');
        openChat(w2, ui);
        ui.addMessage('npc', `victor: I am here.`);
        await w2.advance(100);
        assert.equal(threadName(ui), SHOWN, 'on the line');
        reveal(w2);
        assert.equal(q(ui, '.call-subtitle-speaker').textContent, `${REAL}:`);
        assert.equal(threadName(ui), REAL, 'the on-the-line header');
    } finally { w2.restore(); }
});

test('named with another thread open: its speaker label for them takes the real name', async () => {
    const w = phoneWorld();
    try {
        const ui = makeUI(w);
        ui.showConversation('omar');
        openChat(w, ui);
        ui.addMessage('npc', 'victor: I am here.');
        await w.advance(100);
        reveal(w);
        assert.equal(q(ui, '.message-sender').textContent, REAL);
        assert.equal(threadName(ui), 'Omar Said');
    } finally { w.restore(); }
});

test('named mid-call while a third party is speaking: they keep the header', async () => {
    const w = phoneWorld();
    try {
        const ui = makeUI(w, { voiced: true, npcId: 'victor' });
        ui.showConversation('victor');
        openChat(w, ui);
        ui.addMessage('npc', 'Omar Said: Hang up.');
        await w.advance(100);
        assert.equal(threadName(ui), 'Omar Said');
        reveal(w);
        assert.equal(threadName(ui), 'Omar Said', 'still on the line');
        ui.addMessage('npc', 'As I was saying.');
        await w.advance(100);
        assert.equal(threadName(ui), REAL);
    } finally { w.restore(); }
});

test('third party gone with the thread reopened: the reveal does not put them back over the header', async () => {
    const w = phoneWorld();
    try {
        const ui = makeUI(w, { voiced: true, npcId: 'victor' });
        ui.showConversation('victor');
        openChat(w, ui);
        ui.addMessage('npc', 'Omar Said: Hang up.');
        await w.advance(100);
        ui.showConversation('victor');
        reveal(w);
        assert.equal(threadName(ui), REAL);
    } finally { w.restore(); }
});

test('a padded shownName: the video portrait label and status bar peer still redraw', () => {
    const w = world({ npc: victor({ shownName: { name: `  ${SHOWN} `, until: UNTIL } }) });
    try {
        const headerElement = document.body.appendChild(document.createElement('div'));
        const root = document.body.appendChild(document.createElement('div'));
        root.innerHTML = `<span class="person-chat-vc-peer">${SHOWN}</span>`;
        const portraitLabel = Object.assign(document.createElement('div'), { textContent: SHOWN });
        w.fw.currentMinigame = Object.assign(Object.create(PersonChatMinigame.prototype),
            { npcManager: w.nm, npc: w.nm.getNPC('victor'), headerElement, ui: { elements: { root, portraitLabel } }, params: {}, _ending: false });
        reveal(w);
        assert.equal(root.textContent, REAL);
        assert.equal(portraitLabel.textContent, REAL);
    } finally { w.restore(); }
});

test('named during a video call: the status bar peer redraws', () => {
    const w = world();
    try {
        const headerElement = document.body.appendChild(document.createElement('div'));
        headerElement.innerHTML = '<h3></h3><p></p>';
        const root = document.body.appendChild(document.createElement('div'));
        root.innerHTML = `<span class="person-chat-vc-peer">${SHOWN}</span>`;
        w.fw.currentMinigame = Object.assign(Object.create(PersonChatMinigame.prototype),
            { npcManager: w.nm, npc: w.nm.getNPC('victor'), headerElement, ui: { elements: { root } }, params: {}, _ending: false });
        reveal(w);
        assert.equal(root.textContent, REAL);
    } finally { w.restore(); }
});

test('the bark-opened inline phone header redraws', () => {
    const w = world();
    try {
        new NPCBarkSystem(w.nm).createInlinePhoneUI({ npcId: 'victor', npcName: REAL });
        const span = document.querySelector('[data-shown-name-of] , #phone-close').parentElement.querySelector('span');
        assert.equal(span.textContent, SHOWN);
        reveal(w);
        assert.equal(span.textContent, REAL);
    } finally { w.restore(); }
});

test('a pretext call to a hidden contact is titled with the shown name', () => {
    for (const named of [false, true]) {
        const w = world({ named });
        try {
            w.win.npcManager = w.nm;
            const { params } = callLaunch({ callId: 'c' }, w.nm.getNPC('victor'), 'victor', {});
            assert.equal(params.title, named ? REAL : SHOWN);
        } finally { w.restore(); }
    }
});

// ---- the ways in that still draw the real name (once engine faults) ----------------------------

test('a scripted message held during a fight names the contact by the shown name', () => {
        const w = world();
        try {
            w.nm._toastHeld('victor', 'message');
            noRealName(w.toasts.at(-1).message, 'the held-message toast');
        } finally { w.restore(); }
    });

test('a call opened by an event mapping without a ring titles the phone with the shown name', async () => {
        const w = world();
        try {
            w.nm._handleEventMapping('victor', 'room_entered', cfg({ ring: false }), {});
            await w.advance(2000);
            const started = w.calls.started.find((c) => c.type === 'phone-chat');
            assert.ok(started, 'the phone opened');
            noRealName(String(started.params.title), 'the phone header title');
        } finally { w.restore(); }
    });

test('a timed video call from a phone contact is titled with the shown name', async () => {
        const w = world();
        try {
            w.nm._deliverTimedConversation({ npcId: 'victor', targetKnot: 'ring_call', videoCall: true });
            await w.advance(2000);
            const started = w.calls.started.find((c) => c.type === 'person-chat');
            assert.ok(started, 'the video call opened');
            noRealName(String(started.params.title), 'the video call title');
        } finally { w.restore(); }
    });

// ---- influence tags ---------------------------------------------------------------------------------------------


test('influence popups and toasts name the hidden contact by the shown name, then the real one', async () => {
    const raf = globalThis.requestAnimationFrame;
    globalThis.requestAnimationFrame = (cb) => cb();
    // showInfluencePopup keeps its container between calls, so record the popups as they are added
    const popups = [];
    const prepend = window.Element.prototype.prepend;
    window.Element.prototype.prepend = function (n) { popups.push(n.textContent); return prepend.call(this, n); };
    for (const named of [false, true]) {
        const w = world({ named });
        try {
            w.win.currentConversationNPCId = 'victor';
            w.win.NPCGameBridge = {};
            const want = named ? REAL : SHOWN;
            for (const [tag, sign] of [['influence_increased', '+'], ['influence_decreased', '-']]) {
                popups.length = 0;
                const results = await processGameActionTags([tag], null, { npcId: 'victor' });
                assert.ok(JSON.stringify(results).includes(`${sign} Influence: ${want}`), JSON.stringify(results));
                assert.deepEqual(popups, [`${sign} Influence: ${want}`], `the ${tag} popup`);
            }
            assert.equal(getInfluenceMessage('influence_gained', 1, 'gained', w.nm.getNPC('victor')), `${want} appreciates that`);
        } finally { delete w.win.currentConversationNPCId; w.restore(); }
    }
    globalThis.requestAnimationFrame = raf;
    window.Element.prototype.prepend = prepend;
});

test('the held toast in every form: shown name, refresh, and staleIf still matching after the reveal', () => {
    for (const [kind, what] of [['call', 'is calling'], ['message', 'sent a message'], ['talk', 'wants to talk to you']]) {
        const w = world();
        try {
            w.nm._scriptedCallQueue.push({ npcId: 'victor', combatHeld: true, heldToastKind: kind });
            w.nm._toastHeld('victor', kind);
            const t = w.toasts.at(-1);
            assert.ok(t.message.startsWith(`${SHOWN} ${what}.`), t.message);
            reveal(w);
            assert.equal(t.opts.staleIf(), false, 'still queued after the reveal');
            assert.ok(t.opts.refresh().message.startsWith(`${REAL} ${what}.`), t.opts.refresh().message);
            w.nm._scriptedCallQueue.length = 0;
            assert.equal(t.opts.staleIf(), true, 'gone once it opens');
        } finally { w.restore(); }
    }
});

test('named during a timed video call: its title redraws', () => {
    const w = world();
    try {
        const headerElement = document.body.appendChild(document.createElement('div'));
        headerElement.innerHTML = `<h3>🎭 ${SHOWN}</h3><p></p>`;
        const mg = Object.assign(Object.create(PersonChatMinigame.prototype),
            { npcManager: w.nm, npc: w.nm.getNPC('victor'), headerElement, ui: { elements: {} }, title: SHOWN, params: { title: SHOWN }, _ending: false });
        w.fw.currentMinigame = mg;
        reveal(w);
        assert.equal(headerElement.querySelector('h3').textContent, `🎭 ${REAL}`);
        assert.equal(mg.params.title, REAL);
    } finally { w.restore(); }
});

test('the items list of a hidden contact is titled with the shown name', async () => {
    const w = world({ npc: victor({ itemsHeld: [{ type: 'key', name: 'Key' }] }) });
    try {
        w.win.npcManager = w.nm;
        const opened = [];
        w.win.startContainerMinigame = (...args) => opened.push(args);
        const { NPCGameBridge } = await imp('systems/npc-game-bridge.js');
        new NPCGameBridge().showNPCInventory('victor');
        assert.equal(opened.length, 1);
        const [container, , , , context] = opened[0];
        assert.equal(context.npcDisplayName, SHOWN);
        assert.equal(container.scenarioData.name, `${SHOWN}'s Items`);
        noRealName(JSON.stringify(container.scenarioData), 'the items list');
    } finally { w.restore(); }
});

test('a reply email and a pretext episode call name a hidden contact by the shown name', async () => {
    const w = world();
    try {
        w.win.npcManager = w.nm;
        const npc = w.nm.getNPC('victor');
        const { MailRunner } = await imp('systems/mail-runner.js');
        assert.equal(MailRunner.prototype._senderFor.call({ _getNpc: () => npc }, { npcId: 'victor' }).name, SHOWN);
        const { openBookLaunch } = await imp('minigames/episode-runner/episode-model.js');
        assert.equal(openBookLaunch({}, {}, npc, 'victor', {}).params.title, SHOWN);
    } finally { w.restore(); }
});

// ---- the pinned reads --------------------------------------------------------------------------------------------

/** Every code line that reads or writes displayName, without comments and console logs. */
const displayNameLines = (rel) => readFileSync(join(jsRoot, rel), 'utf8').split('\n')
    .map((l) => l.trim().replace(/\s+\/\/ .*$/, ''))
    .filter((l) => /\bdisplayName\b/.test(l) && !/^(\/\/|\*|\/\*)/.test(l) && !/\bconsole\./.test(l));

// A new line here is a new way for a real name to reach the player: draw it through the contact's
// shown name (or be sure it only matches), then add it to the list.
const PINNED = {
    'systems/ask-cue.js': [
        'const name = (rec?.shownName && w.npcManager.contactShownName?.(rec)) || rec?.displayName || npcId;',
    ],
    'systems/mail-runner.js': [
        'const name = (record?.shownName && globalThis.window?.npcManager?.contactShownName?.(record)) || (record && (record.displayName || record.name)) || job.character || job.npcId;',
        'from: { name: account ? (account.displayName || account.address || \'\') : \'\', address: this._accountAddress(acct) },',
        'from: { name: (contact && contact.name) || (record?.shownName && globalThis.window?.npcManager?.contactShownName?.(record)) || (record && (record.displayName || record.name)) || job.npcId, address: contactAddress(contact) },',
    ],
    'systems/social-feed.js': [
        'const name = (rec?.shownName && w.npcManager?.contactShownName?.(rec)) || (rec && (rec.displayName || rec.name));',
    ],
    'ui/lock-step-pane.js': [
        'const name = (rec?.shownName && m.contactShownName?.(rec)) || (rec && (rec.displayName || rec.name));',
    ],
    'minigames/episode-runner/episode-model.js': [
        'if (isStr(npc.displayName)) params.title = npc.displayName;',
    ],
    'systems/npc-game-bridge.js': [
        'const ownerName = (npc.shownName && window.npcManager?.contactShownName?.(npc)) || npc.displayName;',
    ],
    'minigames/person-chat/person-chat-portraits.js': [
        '(this.npc.shownName && globalThis.window?.npcManager?.contactShownName?.(this.npc)) || this.npc.displayName || this.npc.id,',
    ],
    'minigames/pretext-prep/pretext-card.js': [
        'const characterName = isStr(character?.displayName) ? character.displayName : \'\';',
        'if (isStr(npc.displayName)) params.title = npc.displayName;',
    ],
    'minigames/helpers/chat-helpers.js': [
        'const displayName = (npc?.shownName && window.npcManager.contactShownName?.(npc)) || npc?.displayName || npc?.name || npcId;',
        'result.message = `+ Influence: ${displayName}`;',
        'if (!hasInfluenceNumber(npcId)) showInfluencePopup(displayName, \'increased\');',
        'const displayName = (npc?.shownName && window.npcManager.contactShownName?.(npc)) || npc?.displayName || npc?.name || npcId;',
        'result.message = `- Influence: ${displayName}`;',
        'if (!hasInfluenceNumber(npcId)) showInfluencePopup(displayName, \'decreased\');',
    ],
    'minigames/helpers/influence-message.js': [
        'const name = (npc?.shownName && globalThis.window?.npcManager?.contactShownName?.(npc)) || npc?.displayName;',
    ],
    'minigames/phone-chat/phone-chat-history.js': [
        'const npcName = shown ? this.npcManager.contactShownName(npc) : (npc?.displayName || this.npcId);',
    ],
    'minigames/phone-chat/phone-chat-minigame.js': [
        'return npc.shownName && typeof fn === \'function\' ? fn.call(this.npcManager, npc) : (npc.displayName || npc.id);',
    ],
    'minigames/phone-chat/phone-chat-ui.js': [
        'speakerNpc = Array.from(npcs.values()).find(n => String(n?.displayName || \'\').toLowerCase() === want) || null;',
        'return npc.shownName && typeof fn === \'function\' ? fn.call(this.npcManager, npc) : (npc.displayName || npc.id);',
        '.filter(n => String(n?.displayName || \'\').trim().toLowerCase() === want);',
        'return Array.from(npcs.values()).map(n => n?.displayName).filter(Boolean);',
    ],
    'minigames/phone-chat/phone-call-ui.js': [
        'return { speaker: shownName || contact?.displayName || contact?.id || null, text: body };',
    ],
    'minigames/phone-chat/phone-ringer-dom.js': [
        'return npc?.shownName && typeof m?.contactShownName === \'function\' ? m.contactShownName(npc) : (npc?.displayName || id);',
        'displayName: (npcId) => { const npc = nm()?.getNPC?.(npcId); return npc ? (shownName(npc, null) || null) : null; },',
    ],
    'minigames/phone-chat/phone-ringer.js': [
        'const name = call(\'displayName\', o.npcId);',
        'const name = call(\'displayName\', o.npcId);',
        'const name = call(\'displayName\', o.npcId);',
        'const name = rec.withheld ? null : call(\'displayName\', npcId);',
    ],
    'systems/npc-barks.js': [
        'const contact = (this.npcManager || window.npcManager)?.getNPC?.(payload.npcId) || { id: payload.npcId, displayName: payload.npcName };',
        'const contact = manager.getNPC?.(payload.npcId) || { id: payload.npcId, displayName: payload.npcName };',
        '|| { id: payload?.npcId, displayName: payload?.npcName };',
        'const contact = (npcId && this.npcManager?.getNPC?.(npcId)) || { id: npcId, displayName: npcName };',
        'const displayName = shownSender || npcName || npcId || \'NPC\';',
        'textSpan.textContent = `${displayName}: ${displayDashes(followUp ? `${text} ${followUp}` : text)}`;',
        'npcName: (npcData?.shownName && manager.contactShownName?.(npcData)) || npcName || (npcData && npcData.displayName) || npcId,',
    ],
    'systems/npc-manager.js': [
        'if (id !== \'player\' && character?.displayName && character.displayName.toLowerCase() === normalized) {',
        'if (own && id !== ownNpcId && own.displayName &&',
        'own.displayName.toLowerCase() === normalized) {',
        'displayName: realId,',
        'const name = opts.withheld && !this.contactNamed(npc) ? null : (contactShownNameGlobal(npc) ? this.contactShownName(npc) : npc.displayName);',
        'return (npc?.shownName && this.contactShownName(npc)) || npc?.displayName || id;',
        'npcName: npc.displayName,',
        'title: (npc.shownName && this.contactShownName(npc)) || npc.displayName || \'Phone\',',
        'npcName: npc.displayName,',
        'npcName: npc.displayName,',
        'title: (npc.shownName && this.contactShownName(npc)) || npc.displayName || conversation.npcId,',
    ],
    'minigames/person-chat/person-chat-ui.js': [
        'return character.displayName;',
        'displayName: this.playerData.displayName || \'You\',',
        'const displayName = this._shownName(character) || (characterId === \'player\' ? \'You\' :',
        'this.elements.portraitLabel.textContent = displayName;',
        'this.elements.speakerName.textContent = displayName;',
        'displayName: character.displayName || \'Agent 0x00\',',
    ],
    'minigames/person-chat/person-chat-minigame.js': [
        ': { id: \'player\', displayName: \'Agent 0x00\', spriteSheet: \'hacker\' };',
        'const keys = [\'displayName\', \'spriteSheet\', \'spriteTalk\', \'spriteVisemes\', \'spriteGestures\'];',
        'this.title = this.npcManager?.contactShownName ? this.npcManager.contactShownName(this.npc) : this.npc.displayName;',
        'const name = this.npcManager?.contactShownName ? this.npcManager.contactShownName(this.npc) : this.npc.displayName;',
        'const shownNpc = this.npc?.shownName && this.npcManager?.contactShownName ? this.npcManager.contactShownName(this.npc) : this.npc.displayName;',
        'if (id !== \'player\' && character.displayName && character.displayName.toLowerCase() === normalized) {',
        'npcName: this.npc.displayName,',
        'const isOwnNpcByName = parsedSpeaker && this.npc?.displayName &&',
        'parsedSpeaker.displayName === this.npc.displayName;',
    ],
};

test('the displayName reads in the files that draw a contact are the ones reviewed', () => {
    for (const [rel, lines] of Object.entries(PINNED)) assert.deepEqual(displayNameLines(rel), lines, rel);
    assert.equal(Object.keys(PINNED).length, 20);
});
