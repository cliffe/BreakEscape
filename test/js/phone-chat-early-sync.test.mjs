// BL1 item 2: a saved phone story asks for an early sync (state-sync requestSoon), so a
// chat finished just before the tab dies reaches the server. Throttled to one request per
// PHONE_SYNC_GAP_MS; a save inside the gap sends one trailing request at its end.
import './helpers/phaser-alive-fs.mjs';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const chat = join(here, '../../public/break_escape/js/minigames/phone-chat');
const dataUrl = (s) => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
const header = `
class MinigameScene { constructor(c, p) { this.container = c; this.params = p; } }
function noop() {}
`;
const src = readFileSync(join(chat, 'phone-chat-minigame.js'), 'utf8').replace(/^import [\s\S]*?;\s*$/gm, '');
const mod = await import(dataUrl(header + src));
const { PhoneChatMinigame, requestPhoneSync, resetPhoneSyncThrottle, PHONE_SYNC_GAP_MS } = mod;

function fakeTimers() {
    let timers = [];
    const realSet = globalThis.setTimeout; const realClear = globalThis.clearTimeout;
    globalThis.setTimeout = (fn, ms) => { const t = { fn, ms }; timers.push(t); return t; };
    globalThis.clearTimeout = (t) => { timers = timers.filter((x) => x !== t); };
    return {
        pending: () => timers.length,
        fire: () => { const t = timers.shift(); t.fn(); return t.ms; },
        restore: () => { globalThis.setTimeout = realSet; globalThis.clearTimeout = realClear; },
    };
}

test('saves inside the gap make one trailing request, not one each', () => {
    resetPhoneSyncThrottle();
    let calls = 0;
    globalThis.window = { stateSync: { requestSoon: () => { calls++; } } };
    const t = fakeTimers();
    try {
        requestPhoneSync(1000);
        assert.equal(calls, 1, 'the first save asks at once');
        requestPhoneSync(1500); requestPhoneSync(2000); requestPhoneSync(4000);
        assert.equal(calls, 1, 'saves inside the gap wait');
        assert.equal(t.pending(), 1, 'one trailing request');
        assert.equal(t.fire(), PHONE_SYNC_GAP_MS - 500, 'sent when the gap ends');
        assert.equal(calls, 2);
    } finally { t.restore(); resetPhoneSyncThrottle(); }
});

test('saves further apart than the gap each ask at once; no stateSync is a no-op', () => {
    resetPhoneSyncThrottle();
    let calls = 0;
    globalThis.window = { stateSync: { requestSoon: () => { calls++; } } };
    requestPhoneSync(0);
    requestPhoneSync(PHONE_SYNC_GAP_MS);
    requestPhoneSync(2 * PHONE_SYNC_GAP_MS + 1);
    assert.equal(calls, 3);
    resetPhoneSyncThrottle();
    globalThis.window = {};
    assert.doesNotThrow(() => requestPhoneSync(0));
});

test('_saveStoryStateFor asks for the sync once the story state is on the NPC', () => {
    resetPhoneSyncThrottle();
    const npc = {};
    let seen = null;
    globalThis.window = { stateSync: { requestSoon: () => { seen = npc.storyState; } } };
    const m = Object.create(PhoneChatMinigame.prototype);
    m.npcManager = { getNPC: () => npc };
    m._saveStoryStateFor('a', { saveState: () => '{"s":1}' });
    assert.equal(seen, '{"s":1}');
    m._saveStoryStateFor(null, { saveState: () => 'x' });
    resetPhoneSyncThrottle();
});
