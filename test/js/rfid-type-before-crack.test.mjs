// The RFID card type does not give the key type away before the keys are cracked:
// a MIFARE Classic card reads "MIFARE Classic 1K" until a sector key is recovered, then
// "(Default Keys)" or "(Custom Keys)". rfid-data.js runs for real, with browser-only
// imports stubbed.
// Run with: node --test test/js/rfid-type-before-crack.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const fileUrl = (p) => pathToFileURL(join(js, p)).href;

let src = readFileSync(join(js, 'minigames/rfid/rfid-data.js'), 'utf8');
for (const [spec, url] of Object.entries({
    './rfid-protocols.js': fileUrl('minigames/rfid/rfid-protocols.js'),
    '../../api-client.js': dataUrl('export const ApiClient = {};')
})) {
    assert.ok(src.includes(`'${spec}'`), `rfid-data.js imports ${spec}`);
    src = src.split(`'${spec}'`).join(`'${url}'`);
}
const { RFIDDataManager } = await import(dataUrl(src));
const dm = new RFIDDataManager();

const card = (protocol, sectors) => ({
    card_id: 'badge', name: 'Staff Badge', rfid_protocol: protocol,
    rfid_data: { uid: 'AABBCCDD', ...(sectors ? { sectors } : {}) }
});

test('default-keys card shows the plain type before the crack', () => {
    const d = dm.getCardDisplayData(card('MIFARE_Classic_Weak_Defaults'));
    assert.equal(d.protocolName, 'MIFARE Classic 1K');
    assert.ok(!/default|custom/i.test(d.description), d.description);
    assert.ok(!/default|custom/i.test(d.securityNote), d.securityNote);
});

test('custom-keys card shows the same plain type before the crack', () => {
    const d = dm.getCardDisplayData(card('MIFARE_Classic_Custom_Keys'));
    assert.equal(d.protocolName, 'MIFARE Classic 1K');
    assert.ok(!/default|custom/i.test(d.description), d.description);
});

test('after the crack the key type shows', () => {
    const sectors = { 0: { keyA: 'x' } };
    assert.equal(dm.getCardDisplayData(card('MIFARE_Classic_Weak_Defaults', sectors)).protocolName,
        'MIFARE Classic 1K (Default Keys)');
    assert.equal(dm.getCardDisplayData(card('MIFARE_Classic_Custom_Keys', sectors)).protocolName,
        'MIFARE Classic 1K (Custom Keys)');
    assert.match(dm.getCardDisplayData(card('MIFARE_Classic_Weak_Defaults', sectors)).securityNote, /default keys/);
});

test('other protocols are unchanged', () => {
    assert.equal(dm.getCardDisplayData({ card_id: 'e', rfid_protocol: 'EM4100' }).protocolName, 'EM-Micro EM4100');
    assert.equal(dm.getCardDisplayData({ card_id: 'd', rfid_protocol: 'MIFARE_DESFire', rfid_data: { uid: 'AA' } }).protocolName,
        'MIFARE DESFire EV2');
});
