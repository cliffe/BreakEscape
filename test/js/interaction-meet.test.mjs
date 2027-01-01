// Talking to somebody from an area not yet opened (interactions.js, room-wake.js meet): the server is asked
// first, then the talk opens. The real handleObjectInteraction and createFirstEntry; only the send is faked.
// Run with: node test/js/interaction-meet.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'meet-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');

function dataUrl(src) { return 'data:text/javascript,' + encodeURIComponent(src).replace(/'/g, '%27'); }

// ---------------------------------------------------------------------------
// interactions.js with ALL its static imports stubbed (data: URLs, so nothing is
// resolved relative to the temp file). applyActions records every call so the test
// can see onProceed/onDecline and the re-entrant normal interaction (triggerOnInteract).
// ---------------------------------------------------------------------------
const stubs = {
  '../utils/constants.js': 'export const INTERACTION_RANGE=64, INTERACTION_RANGE_SQ=4096, INTERACTION_CHECK_INTERVAL=0, DOOR_INTERACTION_RANGE_SQ=0; export function overlayDepth(){return 0;} export function overheadLift(){return 0;}',
  '../core/rooms.js': 'export const rooms={};',
  '../core/player.js': 'export function facePlayerToward(){}',
  './unlock-system.js': 'export function handleUnlock(){}',
  './doors.js': 'export function handleDoorInteraction(){}',
  './biometrics.js': 'export function collectFingerprint(){} export function handleBiometricScan(){}',
  './inventory.js': 'export function addToInventory(){return true;} export function createItemIdentifier(){return "";}',
  './ui-sounds.js': 'export function playUISound(){} export function playGameSound(){}',
  './apply-actions.js': 'export function applyActions(actions, opts){ (globalThis.__applied ||= []).push({ actions, opts }); }',
  '../utils/conditional-text.js': 'export function resolveObjectField(obj,key){ return obj ? obj[key] : undefined; }',
  '../utils/flag-lock.js': 'export function isRemoteFlagLock(){return false;} export function remoteFlagLockMessage(){return "";}',
  './npc-reach.js': 'export function npcReachDistSq(p,s,d){return d;}',
  './examine.js': 'export function shouldExamine(){return false;} export function startExamine(){return false;}',
  './combat-input.js': 'export function showPastTalkingToast(){}',
  './consumables.js': 'export function shouldConsumeOnInteract(){return false;} export function useConsumable(){}',
  './talk-closed.js': 'export * from "' + new URL('../../public/break_escape/js/systems/talk-closed.js', import.meta.url).href + '";',
  './interaction-walls.js': 'export function interactionLineClear(){return true;}',
  '../utils/locked-hint.js': 'export function hintToastMs(){ return 6000; }',
  './requires-item-hint.js': 'export function requiresItemHint(data){ return (data && data.requiresItemHint) || ""; }',
  './pc-policy.js': readFileSync(join(js, 'systems/pc-policy.js'), 'utf8'),
  './interaction-reach.js': 'export * from "' + new URL('../../public/break_escape/js/systems/interaction-reach.js', import.meta.url).href + '"; export function reachX(s){return s.x;} export function reachYSeated(s){return s.y;} export function aimX(){return 0;} export function aimY(){return 0;} export function aimDiff(p,t,x,y){return {diff:0,x:x,y:y,fromX:p.x,fromY:p.y};} export function npcWalkingAway(){return false;} export function npcGivesWay(){return false;} export function seatOccupant(){return null;} export function objectIdOf(o){return o?.scenarioData?.id ?? o?.objectId ?? null;}',
  './minigame-registry.js': 'export function hasMinigameStarter(){return false;} export function startRegisteredMinigame(){}',
  '../utils/display-dashes.js': 'export function displayDashes(s){ return s; }',
  '../utils/escape-html.js': 'export function escapeHtml(s){ return String(s ?? ""); }',
  './inventory-menu.js': 'export function hasTriggerOnInteract(d){return Array.isArray(d && d.triggerOnInteract);} export function isDroppableInventoryItem(){return false;} export function dropInventoryItem(){} export function inventoryMenuFor(){return null;}',
};
let interactionsSrc = readFileSync(join(js, 'systems/interactions.js'), 'utf8');
// utils/read-action.js is on some branches only until #762 lands; it imports nothing, so the real one will do.
if (interactionsSrc.includes("'../utils/read-action.js'")) stubs['../utils/read-action.js'] = readFileSync(join(js, 'utils/read-action.js'), 'utf8');
for (const [spec, body] of Object.entries(stubs)) {
  const before = interactionsSrc;
  interactionsSrc = interactionsSrc.split(`'${spec}'`).join(`'${dataUrl(body)}'`);
  if (interactionsSrc === before) throw new Error(`import specifier not found to stub: ${spec}`);
}
writeFileSync(join(dir, 'interactions.mjs'), interactionsSrc);

globalThis.window = {};
const { handleObjectInteraction } = await import(pathToFileURL(join(dir, 'interactions.mjs')).href);
const { createFirstEntry } = await import(pathToFileURL(join(js, 'systems/room-wake.js')).href);

const flush = async () => { for (let i = 0; i < 40; i++) await Promise.resolve(); };

// The player in `yard`; Sam, whose home is the unopened `shed`, has walked out to them
function setup() {
    const alerts = [], talks = [], sends = [], events = [];
    let answer;
    const sprite = { _isNPC: true, npcId: 'sam', name: 'sam', x: 20, y: 0, active: true, visible: true };
    globalThis.window = {
        player: { x: 0, y: 0, direction: 'right' },
        currentPlayerRoom: 'yard',
        rooms: { yard: {}, shed: { unpromoted: true } },
        roomPreload: { enabled: () => true, isUnpromoted: () => false, clearUnpromoted() {}, noteHandshake() {} },
        npcManager: { getNPC: () => ({ roomId: 'shed', displayName: 'Sam' }), scriptedConversationActive: () => false },
        npcBehaviorManager: { scenarioRoomOf: () => 'shed', getBehavior: () => ({ roomId: 'yard' }), isWalkingOut: () => false },
        MinigameFramework: { currentMinigame: null, startMinigame: (type, _c, opts) => talks.push([type, opts.npcId]) },
        eventDispatcher: { emit: (name) => events.push(name) },
        gameAlert: (...a) => alerts.push(a)
    };
    const timers = [];
    window.firstEntry = createFirstEntry({
        win: window,
        send: (roomId) => { sends.push(roomId); return new Promise((resolve, reject) => { answer = { resolve, reject }; }); },
        setT: (fn) => { timers.push(fn); return fn; }, clearT() {}
    });
    const tap = async () => { handleObjectInteraction(sprite); await flush(); };
    return { sprite, alerts, talks, sends, events, timers, tap, answer: () => answer };
}

const TALK = [['person-chat', 'sam']];
const no = (status) => Object.assign(new Error('no'), { status });

test('the talk opens once, after the server has met them', async () => {
    const w = setup();
    await w.tap(); await w.tap(); await w.tap();
    assert.deepEqual(w.talks, [], 'nothing opens while waiting');
    assert.deepEqual(w.events, []);
    assert.deepEqual(w.sends, ['shed']);
    w.answer().resolve({ success: true });
    await flush();
    assert.deepEqual(w.talks, TALK);
    assert.deepEqual(w.alerts, []);
});

test('a refusal still opens the talk, once, and is not asked again', async () => {
    const w = setup();
    await w.tap(); await w.tap();
    w.answer().reject(no(422));
    await flush();
    assert.deepEqual(w.talks, TALK);
    await w.tap();
    assert.equal(w.talks.length, 2, 'the next talk opens at once');
    assert.deepEqual(w.sends, ['shed']);
    assert.deepEqual(w.alerts, []);
});

for (const [name, fail] of [['a network error', (w) => w.answer().reject(new TypeError('offline'))],
    ['a server error', (w) => w.answer().reject(no(500))], ['no answer in time', (w) => w.timers[0]()]]) {
    test(`${name}: no talk, one message, and the next tap tries again`, async () => {
        const w = setup();
        await w.tap(); await w.tap();
        fail(w);
        await flush();
        assert.deepEqual(w.talks, []);
        assert.deepEqual(w.alerts, [["Couldn't reach them just now. Try again.", 'error', 'Talk', 3000]]);
        await w.tap();
        assert.equal(w.sends.length, 2);
        w.answer().resolve({ success: true });
        await flush();
        assert.deepEqual(w.talks, TALK);
    });
}

for (const [name, change] of [
    ['the person has gone', (w) => { w.sprite.active = false; }],
    ['the person is out of reach', (w) => { w.sprite.x = 500; }],
    ['another screen is open', () => { window.MinigameFramework.currentMinigame = {}; }],
    ['a conversation is on its way', () => { window.npcManager.scriptedConversationActive = () => true; }],
    ['the player is knocked out', () => { window.playerHealth = { isKO: () => true }; }]]) {
    test(`${name} by the time of the answer: nothing happens`, async () => {
        const w = setup();
        await w.tap();
        change(w);
        w.answer().resolve({ success: true });
        await flush();
        assert.deepEqual(w.talks, []);
        assert.deepEqual(w.alerts, []);
    });
}

test('somebody in their own area talks at once, with no request', async () => {
    const w = setup();
    window.npcBehaviorManager.scenarioRoomOf = () => 'yard';
    await w.tap();
    assert.deepEqual(w.talks, TALK);
    assert.deepEqual(w.sends, []);
});

const npcIs = (w, record) => { window.npcManager.getNPC = () => ({ roomId: 'shed', displayName: 'Sam', ...record }); };
const pretext = (locked, record = { npcType: 'person', callId: 'c1' }) => (w) => {
    npcIs(w, record);
    window.gameScenario = { social: { pretextNpcs: [{ callId: 'c1', character: 'sam_c' }] } };
    window.socialInfluence = { isLockedOut: (id) => id === locked, getCharacterConfig: () => ({}) };
};

// Nothing would open for these, so the server is not asked and nobody waits
for (const [name, arrange] of [
    ['somebody with only barks', (w) => npcIs(w, { npcType: 'person', chatter: { idle: ['Morning.'] } })],
    ['somebody who has locked the player out', () => { window.socialInfluence = { isLockedOut: () => true }; }],
    ['a pretext call whose character has locked the player out', pretext('sam_c')],
    ['somebody while a scene closes talk', () => {
        window.gameScenario = { talkClosed: { whenGlobal: 'deep' } };
        window.gameState = { globalVariables: { deep: true } };
    }],
    ['a hostile person', () => { window.npcHostileSystem = { isNPCHostile: () => true, isNPCKO: () => false }; }],
    ['a knocked-out person', () => { window.npcHostileSystem = { isNPCHostile: () => false, isNPCKO: () => true }; }],
    ['somebody walking out', () => { window.npcBehaviorManager.isWalkingOut = () => true; }]]) {
    test(`${name}: no request and no message about reaching them`, async () => {
        const w = setup();
        arrange(w);
        await w.tap();
        assert.deepEqual(w.sends, []);
        assert.deepEqual(w.alerts.filter(a => /reach/.test(a[0])), []);
    });
}

test('a pretext call that would open is still asked about', async () => {
    const w = setup();
    pretext('nobody')(w);
    await w.tap();
    assert.deepEqual(w.sends, ['shed']);
});

test('the person tapped last is the one talked to', async () => {
    const w = setup();
    const other = { ...w.sprite, npcId: 'jo', name: 'jo' };
    await w.tap();
    handleObjectInteraction(other); await flush();
    w.answer().resolve({ success: true });
    await flush();
    assert.deepEqual(w.talks, [['person-chat', 'jo']]);
});
