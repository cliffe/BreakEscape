// BL1 item 1: a reload while a text thread types a reply out. The reply's lines go to the
// thread (unread) and the story position is saved before typing starts, so the reload
// rebuilds the whole reply and the next choices; each line is marked read as it types,
// never written twice. Real NPCManager export/restore; the minigame's real methods.
import './helpers/phaser-alive-fs.mjs';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'phone-midtyping-test-'));
const copy = (src, name, fix = s => s) => writeFileSync(join(dir, name), fix(readFileSync(join(js, src), 'utf8')));
copy('systems/npc-los.js', 'npc-los.mjs');
copy('systems/talk-busy.js', 'talk-busy.mjs');
copy('systems/timed-text-hold.js', 'timed-text-hold.mjs');
copy('minigames/phone-chat/phone-chat-speaker.js', 'phone-chat-speaker.mjs');
copy('systems/npc-manager.js', 'npc-manager.mjs', s => s.replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
    .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'"));

globalThis.window = { gameState: { globalVariables: {} } };
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);
globalThis.__midtyping = await import(pathToFileURL(join(dir, 'phone-chat-speaker.mjs')).href);

const dataUrl = (s) => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
const header = `
const { classifyPhoneLine } = globalThis.__midtyping;
class MinigameScene { constructor(c, p) { this.container = c; this.params = p; } }
const whenSessionOverlayClosed = () => Promise.resolve(), isVoicedCall = () => false;
`;
const src = readFileSync(join(js, 'minigames/phone-chat/phone-chat-minigame.js'), 'utf8').replace(/^import [\s\S]*?;\s*$/gm, '');
const { PhoneChatMinigame } = await import(dataUrl(header + src));

const REPLY = ['First part.', 'You: I see.', 'Third part.'];
const AFTER = '{"at":"after-the-batch"}';

function makeDispatcher() {
    return { on() {}, off() {}, emit() {} };
}
function manager() {
    const m = new NPCManager(makeDispatcher(), null);
    m.registerNPC({ id: 'hax', npcType: 'phone', storyPath: 'hax.json', currentKnot: 'start' });
    m.addMessage('hax', 'player', 'Earlier choice');
    m.getNPC('hax').storyState = '{"at":"before"}';
    return m;
}
function minigame(mgr, { callMode = false } = {}) {
    const m = Object.create(PhoneChatMinigame.prototype);
    m.npcManager = mgr;
    m.currentNPCId = 'hax';
    m.conversation = { saveState: () => AFTER };
    m.params = {};
    m.phoneId = 'player_phone';
    m.isConversationActive = true;
    m._typeoutRun = 1;
    m.ui = { isCallMode: callMode, addMessage: () => Promise.resolve(true), showTypingIndicator() {}, hideTypingIndicator() {}, scrollToBottom() {} };
    m.history = { addMessage: (type, text, meta) => mgr.addMessage('hax', type, text, meta) };
    m._pace = async () => {};
    m._pendingNpcMessages = [...REPLY];
    return m;
}
// One line of the batch loop: type it, then take it off the pending list
async function typeLine(m, i) {
    assert.equal(await m._showStoryLine(REPLY[i], 0), true);
    m._pendingNpcMessages.shift();
}
const rows = (mgr) => mgr.getConversationHistory('hax').map(r => [r.type, r.text, r.read]);
function reload(mgr) {
    const saved = JSON.parse(JSON.stringify(mgr.exportPhoneState()));
    const after = new NPCManager(makeDispatcher(), null);
    after.restorePhoneState(saved);
    after.registerNPC({ id: 'hax', npcType: 'phone', storyPath: 'hax.json', currentKnot: 'start' });
    return after;
}

test('killed after the first of three lines: the reload has the whole reply once and the next position', async () => {
    globalThis.window = { gameState: { globalVariables: {} } };
    const mgr = manager();
    const m = minigame(mgr);
    m._writeAhead('hax', m.conversation);
    await typeLine(m, 0);
    const after = reload(mgr);   // the tab dies here
    assert.deepEqual(rows(after), [
        ['player', 'Earlier choice', true],
        ['npc', 'First part.', true],
        ['player', 'I see.', true],
        ['npc', 'Third part.', false],
    ]);
    assert.equal(after.getNPC('hax').storyState, AFTER, 'the taken choice is not offered again');
});

test('killed before any line typed: every line is there, unread', () => {
    const mgr = manager();
    const m = minigame(mgr);
    m._writeAhead('hax', m.conversation);
    const after = reload(mgr);
    assert.deepEqual(rows(after).slice(1).map(r => r[2]), [false, true, false]);
    assert.equal(after.getNPC('hax').storyState, AFTER);
});

test('a reply typed in full: each line once, all read, timestamps kept, badge refreshed', async () => {
    let badge = 0;
    globalThis.window = { gameState: { globalVariables: {} }, updatePhoneBadge: () => { badge++; } };
    const mgr = manager();
    const m = minigame(mgr);
    m._writeAhead('hax', m.conversation);
    const stamps = mgr.getConversationHistory('hax').map(r => r.timestamp);
    for (let i = 0; i < REPLY.length; i++) await typeLine(m, i);
    m._pendingNpcMessages = [];
    m._endWriteAhead();
    assert.deepEqual(rows(mgr), [['player', 'Earlier choice', true], ['npc', 'First part.', true], ['player', 'I see.', true], ['npc', 'Third part.', true]]);
    assert.deepEqual(mgr.getConversationHistory('hax').map(r => r.timestamp), stamps);
    assert.equal(badge, 1);
});

test('closed mid-typing: the flush writes nothing twice and the typed line is read', async () => {
    globalThis.window = { gameState: { globalVariables: {} } };
    const mgr = manager();
    const m = minigame(mgr);
    m._writeAhead('hax', m.conversation);
    await typeLine(m, 0);
    m._flushPendingMessages();   // close while line 2 types
    m._markFlushedRowHeard('hax', 'First part.');
    assert.deepEqual(rows(mgr).map(r => r[1]), ['Earlier choice', 'First part.', 'I see.', 'Third part.']);
    assert.equal(mgr.getNPC('hax').storyState, AFTER);
    assert.equal(m._aheadRows, null);
});

test('a timed text delivered mid-typing stays, after the reply', async () => {
    globalThis.window = { gameState: { globalVariables: {} } };
    const mgr = manager();
    const m = minigame(mgr);
    m._writeAhead('hax', m.conversation);
    await typeLine(m, 0);
    mgr.addMessage('hax', 'npc', 'Timed news', { timed: true });
    await typeLine(m, 1);
    await typeLine(m, 2);
    m._endWriteAhead();
    assert.deepEqual(rows(reload(mgr)).slice(1), [['npc', 'First part.', true], ['player', 'I see.', true], ['npc', 'Third part.', true], ['npc', 'Timed news', false]]);
});

test('calls are not written ahead', async () => {
    globalThis.window = { gameState: { globalVariables: {} } };
    for (const setup of [(m) => { m.ui.isCallMode = true; }, (m) => { m.params.ringerCall = { knot: 'call' }; }, (m) => { m._pretext = {}; }]) {
        const mgr = manager();
        const m = minigame(mgr);
        setup(m);
        m._writeAhead('hax', m.conversation);
        assert.equal(m._aheadRows, null);
        assert.equal(mgr.getConversationHistory('hax').length, 1);
        assert.equal(mgr.getNPC('hax').storyState, '{"at":"before"}');
    }
});
