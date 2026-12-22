// A bark mapping's once-only count is spent when the bark is shown and given back when a held bark is
// dropped unheard (stale on release, overflow-with-copy counts as delivered), so a line meant to be
// heard once is never burned. Mixed mappings (bark + other effects) owe the bark only.
// Run with: node test/js/bark-once-on-show.test.mjs

import './helpers/phaser-alive-fs.mjs';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const sys = join(here, '../../public/break_escape/js/systems');
const dir = mkdtempSync(join(tmpdir(), 'bark-once-test-'));
writeFileSync(join(dir, 'npc-los.mjs'), readFileSync(join(sys, 'npc-los.js'), 'utf8'));
writeFileSync(join(dir, 'talk-busy.mjs'), readFileSync(join(sys, 'talk-busy.js'), 'utf8'));
writeFileSync(join(dir, 'timed-text-hold.mjs'), readFileSync(join(sys, 'timed-text-hold.js'), 'utf8'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'),
    readFileSync(join(sys, '../minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(dir, 'npc-manager.mjs'),
    readFileSync(join(sys, 'npc-manager.js'), 'utf8').replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
        .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'")
        .replace("'../utils/parse-literal.js'", `'${pathToFileURL(join(sys, '../utils/parse-literal.js')).href}'`));

// npc-barks.js with its imports stubbed, for _dropStaleVisibleBarks only.
writeFileSync(join(dir, 'npc-barks.mjs'), `
const ASSETS_PATH = '', overlayDepth = () => 0, displayDashes = (s) => s, releaseHeldBarks = () => {}, HELD_BARK_VOICE_CAP_MS = 30000;
const workstationPopupOpen = () => false, phoneThreadOpenFor = () => false, openPhoneThread = () => null, threadTextKey = () => '';
const dialogLayerOpen = () => false;   // ui/hud-lanes.js (review R1 M1: dialogs hold barks)
const barkLifetimeMs = () => 0, barksToTrim = () => 0, BARK_RESUME_MIN_MS = 0, inventoryBlockedByForcedMinigame = () => false;
const phoneBarkText = (s) => s;
class TTSManager {}
` + readFileSync(join(sys, 'npc-barks.js'), 'utf8').replace(/^import [\s\S]*?;\s*$/gm, '').replace('export default class', 'export class'));

globalThis.window = { gameState: { globalVariables: {} } };
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);
const { NPCBarkSystem } = await import(pathToFileURL(join(dir, 'npc-barks.mjs')).href);


function makeDispatcher() {
    const listeners = new Map();
    return {
        on(name, cb) { listeners.set(name, [...(listeners.get(name) || []), cb]); },
        off(name, cb) { listeners.set(name, (listeners.get(name) || []).filter(f => f !== cb)); },
        emit(name, data) { (listeners.get(name) || []).slice().forEach(cb => cb(data)); }
    };
}

// A bark system with the real lifecycle methods and a hold queue standing in for the popup hold
function setup(mapping, { held = false, globals = {} } = {}) {
    const bs = Object.create(NPCBarkSystem.prototype);
    bs.held = held; bs.queue = []; bs.shown = [];
    bs.showBark = function (p) {
        this._takeLifecycle(p);
        if (this.held) { this.queue.push(p); return; }
        this._lifeEnd(p, 'shown'); this.shown.push(p.message);
    };
    // Release: stale ones are dropped through stillValid, as bark-release-policy does
    bs.release = function () {
        this.held = false;
        for (const p of this.queue.splice(0)) {
            if (typeof p.stillValid === 'function' && p.stillValid() === false) continue;
            this._lifeEnd(p, 'shown'); this.shown.push(p.message);
        }
    };
    window.gameState.globalVariables = { ...globals };
    const disp = makeDispatcher();
    const m = new NPCManager(disp, bs);
    m.npcs.set('guard', { id: 'guard', npcType: 'person', displayName: 'Guard', roomId: 'hall' });
    m._setupEventMappings('guard', [mapping]);
    const key = 'guard:ping:0';
    return { m, bs, disp, key, fire: () => disp.emit('ping', {}) };
}

const once = { eventPattern: 'ping', onceOnly: true, bark: 'Stand clear.', cooldown: 0, condition: 'globalVars.armed' };
const armed = { armed: true };
// the mapping's condition reads window.gameState.globalVariables through globalVars
const gv = () => window.gameState.globalVariables;

test('shown at once: count spent and saved, as before', () => {
    const t = setup(once, { globals: armed });
    t.fire();
    assert.deepEqual(t.bs.shown, ['Stand clear.']);
    assert.equal(t.m.triggeredEvents.get(t.key).count, 1);
    assert.deepEqual(t.m.exportTriggeredEvents(), { [t.key]: 1 });
    t.fire();
    assert.equal(t.bs.shown.length, 1, 'once only');
});

test('held then shown: committed and saved only after the release', () => {
    const t = setup(once, { held: true, globals: armed });
    t.fire();
    assert.equal(t.m.triggeredEvents.get(t.key).count, 1);
    assert.deepEqual(t.m.exportTriggeredEvents(), {}, 'not saved while held');
    t.bs.release();
    assert.deepEqual(t.bs.shown, ['Stand clear.']);
    assert.deepEqual(t.m.exportTriggeredEvents(), { [t.key]: 1 });
    t.fire();
    assert.equal(t.bs.shown.length, 1);
});

test('held then dropped stale: the flag is released and the next event fires again', () => {
    const t = setup(once, { held: true, globals: armed });
    t.fire();
    gv().armed = false;              // the condition no longer holds on release
    t.bs.release();
    assert.deepEqual(t.bs.shown, []);
    assert.equal(t.m.triggeredEvents.get(t.key).count, 0);
    assert.deepEqual(t.m.exportTriggeredEvents(), {});
    gv().armed = true;
    t.fire();
    assert.deepEqual(t.bs.shown, ['Stand clear.'], 'heard on the next event');
    assert.deepEqual(t.m.exportTriggeredEvents(), { [t.key]: 1 });
});

test('maxTriggers: a dropped bark gives back one count only', () => {
    const t = setup({ ...once, onceOnly: false, maxTriggers: 2 }, { globals: armed });
    t.fire();                           // shown, count 1
    t.bs.held = true;
    t.fire();                           // held, count 2
    gv().armed = false;
    t.bs.release();
    assert.equal(t.m.triggeredEvents.get(t.key).count, 1);
    gv().armed = true;
    t.fire();
    assert.equal(t.bs.shown.length, 2);
    t.fire();
    assert.equal(t.bs.shown.length, 2, 'cap of two heard lines');
});

test('capped / in-thread drops count as delivered, silenced does neither', () => {
    for (const [reason, count] of [['capped', 1], ['in thread', 1], ['silenced', 1], ['not shown', 0]]) {
        const t = setup(once, { held: true, globals: armed });
        t.fire();
        const p = t.bs.queue[0];
        t.bs._settleReaction(p, reason);
        assert.equal(t.m.triggeredEvents.get(t.key).count, count, reason);
        if (reason === 'capped') assert.deepEqual(t.m.exportTriggeredEvents(), { [t.key]: 1 });
        if (reason === 'silenced') continue;   // neither: no outcome is recorded
        // whichever came first stands: a later opposite outcome changes nothing
        t.bs._settleReaction(p, 'stale');
        t.bs._lifeEnd(p, 'shown');
        assert.equal(t.m.triggeredEvents.get(t.key).count, count, `${reason} then stale`);
    }
});

test('a continuation copy carries no lifecycle', () => {
    const bs = Object.create(NPCBarkSystem.prototype);
    let calls = 0;
    const p = { continuation: true, onShown: () => calls++, onDropped: () => calls++ };
    bs._takeLifecycle(p);
    assert.equal(p.onShown, undefined);
    assert.equal(calls, 0);
});

test('mixed mapping: the other effects stay run once, the dropped bark alone is owed', () => {
    const mixed = { ...once, setGlobal: { sawGuard: true }, cooldown: 0 };
    const t = setup(mixed, { held: true, globals: armed });
    t.fire();
    assert.equal(gv().sawGuard, true);
    delete gv().sawGuard;               // would be set again if the mapping ran whole
    gv().armed = false;
    t.bs.release();                     // dropped stale
    assert.equal(t.m.triggeredEvents.get(t.key).count, 1, 'count kept: the actions already ran');
    gv().armed = false;
    t.fire();                           // condition still false: still owed, nothing runs
    assert.deepEqual(t.bs.shown, []);
    gv().armed = true;
    t.fire();
    assert.deepEqual(t.bs.shown, ['Stand clear.'], 'the bark alone runs again');
    assert.equal(gv().sawGuard, undefined, 'setGlobal not repeated');
    t.fire();
    assert.equal(t.bs.shown.length, 1, 'then spent for good');
});

test('isBarkOnly: effects other than the bark make a mapping mixed', () => {
    const cfg = (o) => new NPCManager(makeDispatcher(), null)._buildMappingConfig({ eventPattern: 'x', bark: 'hi', ...o }, 0);
    assert.equal(NPCManager.isBarkOnly(cfg({})), true);
    assert.equal(NPCManager.isBarkOnly(cfg({ knot: 'k' })), true);
    assert.equal(NPCManager.isBarkOnly(cfg({ setGlobal: { a: 1 } })), false);
    assert.equal(NPCManager.isBarkOnly(cfg({ completeTask: 't' })), false);
    assert.equal(NPCManager.isBarkOnly(cfg({ actions: [{ type: 'x' }] })), false);
    assert.equal(NPCManager.isBarkOnly(cfg({ askCue: true })), false);
});

test('npc-barks.js commits in _renderBark and wraps stillValid for every payload', () => {
    const s = readFileSync(join(sys, 'npc-barks.js'), 'utf8');
    assert.match(s, /this\._lifeEnd\(payload, 'shown'\);[^\n]*\n\s*const playSound/);
    assert.match(s, /this\._takeLifecycle\(payload\);/);
});
