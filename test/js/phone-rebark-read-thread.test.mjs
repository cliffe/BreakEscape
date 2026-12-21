// A held phone text is dropped at release once the player has read its thread (m07 R2 PX:
// a text shown in the open thread barked again after the phone closed). Keyed to the
// history row; a text the player has not seen still barks.
// Run with: node --test test/js/phone-rebark-read-thread.test.mjs
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'phone-rebark-'));
writeFileSync(join(dir, 'overlay-open.mjs'), readFileSync(join(js, 'utils/overlay-open.js'), 'utf8'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'), readFileSync(join(js, 'minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(dir, 'policy.mjs'), readFileSync(join(js, 'systems/bark-release-policy.js'), 'utf8'));
writeFileSync(join(dir, 'npc-barks.mjs'), `
import { phoneBarkText } from './phone-chat-speaker.mjs';
import { workstationPopupOpen, phoneThreadOpenFor, openPhoneThread, threadTextKey } from './overlay-open.mjs';
import { releaseHeldBarks as realRelease } from './policy.mjs';
const releaseHeldBarks = (q, o) => realRelease(q, { ...o, gapMs: 1, voiceCapMs: 5, pauseMs: 0 });
const ASSETS_PATH = '', displayDashes = (s) => s, HELD_BARK_VOICE_CAP_MS = 30000;
const dialogLayerOpen = () => false, barkSource = ({ npcType }) => (npcType === 'person' ? 'speech' : 'phone');
const arrowDirection = () => null, startHudLanes = () => {}, applyHeadshotBox = () => {};
const barkLifetimeMs = () => 0, barksToTrim = () => 0, BARK_RESUME_MIN_MS = 0, barkMaxVisible = () => 3;
const inventoryBlockedByForcedMinigame = () => false;
class TTSManager {}
` + readFileSync(join(js, 'systems/npc-barks.js'), 'utf8').replace(/^import [\s\S]*?;\s*$/gm, '').replace('export default class', 'export class'));
for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
globalThis.window = {};
globalThis.document = { getElementById: () => null };
const { NPCBarkSystem } = await import(pathToFileURL(join(dir, 'npc-barks.mjs')).href);

const phoneSrc = readFileSync(join(js, 'minigames/phone-chat/phone-chat-minigame.js'), 'utf8');
const drawMatch = phoneSrc.match(/\n    _drawOpenedHistory\(history, \{ conversationHistory, wasPreloadedFirstOpen, explicitStartKnot, callScreenOnly, conversation \}\) \{\n([\s\S]*?)\n    \}\n/);
assert.ok(drawMatch, '_drawOpenedHistory found');
const drawOpenedHistory = new Function('isVoicedCall', `return function (history, { conversationHistory, wasPreloadedFirstOpen, explicitStartKnot, callScreenOnly, conversation }) {\n${drawMatch[1]}\n};`)(() => false);

const TEXT = 'New lead on the vault.';

function drawCallScreen(rows) {
    const history = {
        markAllRead() {
            for (const r of rows) {
                if (!r.read && (r.type === 'npc' || r.type === 'call')) r.read = true;
            }
        },
    };
    const mg = {
        params: { ringerCall: true },
        ui: { isTerminalTheme: false, addMessages() { throw new Error('call screen must not draw history'); } },
        conversation: {},
        history,
        phoneId: 'player_phone',
        _terminalSpeaks() { return false; },
    };
    drawOpenedHistory.call(mg, rows, {
        conversationHistory: rows, wasPreloadedFirstOpen: false, explicitStartKnot: null,
        callScreenOnly: true, conversation: mg.conversation,
    });
}

function world() {
    const rows = { hax: [], bob: [] };
    const npcs = { hax: { id: 'hax', npcType: 'phone' }, bob: { id: 'bob', npcType: 'phone' } };
    const mgr = { getNPC: (id) => npcs[id], conversationHistory: new Map(Object.entries(rows)) };
    const shown = [];
    const bark = Object.create(NPCBarkSystem.prototype);
    Object.assign(bark, { container: {}, barkQueue: [], deferredBarkQueue: [], isDrainingDeferred: false, npcManager: mgr,
        _refreshPhoneUnread() {}, _watchDialogHold() {}, _noteBark() {}, _dropStaleVisibleBarks() {},
        _processBarkQueue() { while (this.barkQueue.length) shown.push(this.barkQueue.shift()); },
        _renderBark(p) { shown.push(p); return null; }, _nextRender: () => 1, _trackReaction() {}, _voiceEnd: async () => {} });
    let held = false;
    window.MinigameFramework = { isOpen: () => false, holdsBarks: () => held, currentMinigame: null };
    const w = {
        bark, shown, rows,
        hold(v) { held = v; },
        // the timed-message path: history row first, then the bark
        arrive(npcId, text = TEXT) {
            const row = { type: 'npc', text, read: false };
            rows[npcId].push(row);
            bark.showBark({ npcId, message: text });
            return row;
        },
        openThread(npcId) { for (const r of rows[npcId]) r.read = true; },   // markAllRead
        async release() { held = false; await bark.drainDeferredBarks(); },
    };
    return w;
}

test('arrives held, thread opened and read, then closed: no bark', async () => {
    const w = world();
    w.hold(true);
    w.arrive('hax');
    assert.equal(w.bark.deferredBarkQueue.length, 1);
    w.openThread('hax');
    await w.release();
    assert.equal(w.shown.length, 0);
});

test('arrives with the phone closed: bark shows', () => {
    const w = world();
    w.arrive('hax');
    assert.equal(w.shown.length, 1);
});

test('held, thread never read: bark fires on release', async () => {
    const w = world();
    w.hold(true);
    w.arrive('hax');
    await w.release();
    assert.equal(w.shown.length, 1);
});

test('different contact read: the held bark still fires; the same contact read: dropped', async () => {
    const w = world();
    w.hold(true);
    w.arrive('hax');
    w.rows.bob.push({ type: 'npc', text: 'other', read: false });
    w.openThread('bob');
    await w.release();
    assert.equal(w.shown.length, 1);
    const v = world();
    v.hold(true);
    v.arrive('hax');
    v.openThread('hax');
    await v.release();
    assert.equal(v.shown.length, 0);
});

test('a bark released mid-drain after the thread was read is dropped', async () => {
    const w = world();
    w.hold(true);
    w.arrive('bob', 'First.');   // another contact: one NPC's older held text is dropped for its newest
    const second = w.arrive('hax', 'Second.');
    w.hold(false);
    const first = w.bark.deferredBarkQueue[0]._threadRow;
    const p = w.bark.drainDeferredBarks();
    second.read = true;   // the player read the thread while the first bark was showing
    await p;
    assert.equal(first.read, false);
    assert.deepEqual(w.shown.map(x => x.message), ['First.']);
});

test('identical texts sent at different times are tracked per message', async () => {
    const w = world();
    w.hold(true);
    const r1 = w.arrive('hax');
    w.openThread('hax');   // r1 read
    const r2 = w.arrive('hax');   // same words, new row, unread
    assert.notEqual(r1, r2);
    await w.release();
    assert.deepEqual(w.shown.map(x => x._threadRow), [r2]);
});

test('ringer call screen does not mark the thread read; a held text still barks after the call', async () => {
    const w = world();
    w.hold(true);
    const row = w.arrive('hax');
    drawCallScreen(w.rows.hax);
    assert.equal(row.read, false, 'call screen left the held text unread');
    await w.release();
    assert.equal(w.shown.length, 1);
    assert.equal(w.shown[0]._threadRow, row);
});

test('a bark dropped as already shown on a ringer call screen leaves that contact\'s texts unread', () => {
    const w = world();
    const row = { type: 'npc', text: 'Earlier text.', read: false };
    w.rows.hax.push(row);
    window.MinigameFramework.currentMinigame = { _sceneType: 'phone-chat', currentNPCId: 'hax', params: { ringerCall: { direction: 'incoming' } } };
    try {
        w.bark._markThreadRead('hax');
        assert.equal(row.read, false, 'call screen draws no history, so nothing is marked read');
        window.MinigameFramework.currentMinigame = { _sceneType: 'phone-chat', currentNPCId: 'hax', params: {} };
        w.bark._markThreadRead('hax');
        assert.equal(row.read, true, 'an open plain thread still marks read');
    } finally {
        window.MinigameFramework.currentMinigame = null;
    }
});

test('a text waiting in barkQueue is dropped after its thread is read', async () => {
    const w = world();
    const process = NPCBarkSystem.prototype._processBarkQueue;
    w.bark._processBarkQueue = function () {};
    w.bark._renderBark = async function (p) {
        if (typeof p.stillValid === 'function' && !p.continuation) {
            let ok = true;
            try { ok = p.stillValid() !== false; } catch (e) { ok = true; }
            if (!ok) return null;
        }
        w.shown.push(p);
        return null;
    };
    Object.assign(w.bark, { activeBarkCount: 0, maxSimultaneousBarks: 5, isProcessingQueue: false, silenced: false });
    const row = w.arrive('hax');
    assert.equal(w.bark.barkQueue.length, 1);
    assert.equal(w.bark.barkQueue[0]._threadRow, row);
    assert.equal(w.shown.length, 0);
    w.openThread('hax');
    await process.call(w.bark);
    assert.equal(w.shown.length, 0);

    // claimed still gives each queued identical text its own row
    const q = world();
    q.bark._processBarkQueue = function () {};
    const r1 = { type: 'npc', text: TEXT, read: false };
    const r2 = { type: 'npc', text: TEXT, read: false };
    q.rows.hax.push(r1, r2);
    q.bark.showBark({ npcId: 'hax', message: TEXT });
    q.bark.showBark({ npcId: 'hax', message: TEXT });
    assert.equal(q.bark.barkQueue.length, 2);
    assert.notEqual(q.bark.barkQueue[0]._threadRow, q.bark.barkQueue[1]._threadRow);
});

test('two held identical texts: reading the thread drops both; reading one bound row drops only that one', async () => {
    // Both rows already in the thread, then two barks: claimed is what keeps them apart.
    function holdTwoIdentical(w) {
        w.hold(true);
        const r1 = { type: 'npc', text: TEXT, read: false };
        const r2 = { type: 'npc', text: TEXT, read: false };
        w.rows.hax.push(r1, r2);
        w.bark.showBark({ npcId: 'hax', message: TEXT });
        w.bark.showBark({ npcId: 'hax', message: TEXT });
        return [r1, r2];
    }

    const both = world();
    holdTwoIdentical(both);
    const bound = both.bark.deferredBarkQueue.map(p => p._threadRow);
    assert.equal(bound.length, 2);
    assert.notEqual(bound[0], bound[1], 'each identical text claimed its own row');
    both.openThread('hax');
    await both.release();
    assert.equal(both.shown.length, 0);

    const one = world();
    holdTwoIdentical(one);
    const [p1, p2] = one.bark.deferredBarkQueue;
    assert.ok(p1._threadRow && p2._threadRow);
    assert.notEqual(p1._threadRow, p2._threadRow);
    p1._threadRow.read = true;
    await one.release();
    assert.deepEqual(one.shown.map(x => x._threadRow), [p2._threadRow]);
});
