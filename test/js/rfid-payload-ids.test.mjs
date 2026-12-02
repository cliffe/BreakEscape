// P10b-E4: the RFID events carry ids for deduction `where` matching. card_cloned gains cardId and
// cardOwner; every card_emulated gains targetId (the door's connectedRoom, else the object id).
// Run with: node test/js/rfid-payload-ids.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const fileUrl = (p) => pathToFileURL(join(js, p)).href;
let src = readFileSync(join(js, 'minigames/rfid/rfid-minigame.js'), 'utf8');
const map = {
    '../framework/base-minigame.js': dataUrl('export class MinigameScene { constructor(c, p) { this.params = p; } }'),
    './rfid-ui.js': dataUrl('export class RFIDUIRenderer {}\nexport const clonerNameInSentence = () => "copier";'),
    './rfid-data.js': dataUrl('export class RFIDDataManager {}'),
    './rfid-animations.js': dataUrl('export class RFIDAnimations {}'),
    './rfid-attacks.js': dataUrl('export class MIFAREAttackManager {}'),
    './rfid-protocols.js': fileUrl('minigames/rfid/rfid-protocols.js')
};
for (const [spec, url] of Object.entries(map)) src = src.split(`'${spec}'`).join(`'${url}'`);
globalThis.window = {};
const { RFIDMinigame } = await import(dataUrl(src));

let events;
function make(params, target) {
    events = [];
    Object.assign(window, {
        lockRef: () => undefined, playUISound() {}, gameAlert() {},
        eventDispatcher: { emit: (n, p) => events.push([n, p]) }
    });
    const m = new RFIDMinigame({}, { ...params, rfidLockTarget: target });
    m.animations = { showEmulationSuccess() {}, showEmulationFailure() {} };
    m.ui = { showSuccess() {}, showSavedCards() {}, showError() {} };
    m.holdSuccess = () => {};
    m._showDenial = () => {};
    return m;
}
const door = { doorProperties: { connectedRoom: 'c_garage' }, scenarioData: { id: 'door_x' } };
const card = { name: "Novak's badge", card_id: 'c_novak_badge', rfid_protocol: 'EM4100' };

test('a right card at a door names the connected room', () => {
    make({ requiredCardIds: ['c_novak_badge'] }, door).handleEmulate(card);
    assert.equal(events[0][0], 'card_emulated');
    assert.equal(events[0][1].targetId, 'c_garage');
    assert.equal(events[0][1].cardId, 'c_novak_badge');
});

test('a wrong card, a cancelled card and a UID-only card each carry targetId', () => {
    make({ requiredCardIds: ['other'] }, door).handleEmulate(card);
    assert.equal(events[0][1].targetId, 'c_garage');
    window.isCardRevoked = () => true;
    make({ requiredCardIds: ['c_novak_badge'] }, door).handleEmulate(card);
    assert.equal(events[0][1].targetId, 'c_garage');
    window.isCardRevoked = () => false;
    make({ requiredCardIds: ['c_novak_badge'] }, door).handleEmulate({ ...card, rfid_protocol: 'MIFARE', uidOnly: true, rfid_data: { uidOnly: true } });
    assert.ok(events.every(([, p]) => p.targetId === 'c_garage'));
});

test('an object with no door falls back to the object id', () => {
    make({ requiredCardIds: ['c_novak_badge'] }, { scenarioData: { id: 'safe_1' } }).handleEmulate(card);
    assert.equal(events[0][1].targetId, 'safe_1');
});

test('the access-list emit carries targetId', async () => {
    const m = make({ accessList: true, requestAccess: async () => ({ outcome: 'denied', response: null }) }, door);
    m._askAccessList('c_novak_badge', { cardName: 'N', emulated: true, back() {}, deniedTitle: 'x', deniedDetail: 'y' });
    await new Promise(r => setTimeout(r, 0));
    const e = events.find(([n]) => n === 'card_emulated');
    assert.ok(e, 'emitted');
    assert.equal(e[1].targetId, 'c_garage');
});

test('card_cloned carries cardId and cardOwner', () => {
    const m = make({ mode: 'clone', cloneSource: { npc_id: 'novak' } });
    m.dataManager = { canClone: () => ({ ok: true, success: true }), saveCardToCloner: () => ({ success: true, message: 'ok' }) };
    m.recordCloneOnServer = () => {};
    m.complete = () => {};
    m.handleSaveCard({ name: 'N', rfid_hex: 'AB', card_id: 'c_novak_badge' });
    const [n, p] = events[0];
    assert.equal(n, 'card_cloned');
    assert.equal(p.cardId, 'c_novak_badge');
    assert.equal(p.cardOwner, 'novak');
});

test('card_cloned.cardId falls back to the lock ref, as card_emulated does', () => {
    events.length = 0;
    const m = make({ mode: 'clone', cloneSource: { npc_id: 'novak' } });
    window.lockRef = () => 'ref_x';
    m.dataManager = { canClone: () => ({ ok: true, success: true }), saveCardToCloner: () => ({ success: true, message: 'ok' }) };
    m.recordCloneOnServer = () => {};
    m.complete = () => {};
    m.handleSaveCard({ name: 'N', rfid_hex: 'AB' });
    assert.equal(events[0][1].cardId, 'ref_x');
});
