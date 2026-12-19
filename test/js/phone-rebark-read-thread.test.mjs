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

const TEXT = 'New lead on the vault.';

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
    w.arrive('hax', 'First.');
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
