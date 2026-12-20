// ca20 E1 (client): an access point with wifiLinkItem: false opens no network view on join
// (open and keyed calls both go through join(apId, key)) and restoreHandles never grows a tray
// item for it; a lab-shaped foothold is unchanged. Run with: node test/js/network-links-wifi-link-item.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync, mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'nl-wifi-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
mkdirSync(join(dir, 'systems')); mkdirSync(join(dir, 'utils'));
for (const f of ['utils/conditional-text.js', 'utils/parse-literal.js','systems/global-writer.js', 'utils/sync-before-fetch.js',
    'utils/remote-host-text.js', 'systems/network-links.js']) {
    writeFileSync(join(dir, f), readFileSync(join(js, f), 'utf8'));
}
globalThis.window = { gameState: { globalVariables: {} }, rooms: {} };
const { NetworkLinks } = await import(pathToFileURL(join(dir, 'systems/network-links.js')).href);

function setup({ apData, answer }) {
    const links = new NetworkLinks();
    const opened = [];
    links.open = (id) => { opened.push(id); };
    window.rooms = { cafe: { objects: { ap: { scenarioData: apData } } } };
    window.ApiClient = { networkJoin: async () => answer };
    window.applyInventoryDelta = () => {};
    return { links, opened };
}
const venueFoothold = { id: 'wifi_cafe', via: 'wifi', name: 'Wi-Fi: Cafe', sourceId: 'cafe_ap',
    network: { id: 'cafe', name: 'Cafe' }, wifiLinkItem: false };
const labFoothold = { id: 'wifi_lab', via: 'wifi', name: 'Wi-Fi: Lab', itemId: 'netlink_wifi_lab', sourceId: 'lab_ap',
    network: { id: 'lab', name: 'Lab' } };

test('join opens no view for a wifiLinkItem:false access point, on a keyed call too', async () => {
    for (const key of [null, 'secret']) {
        const { links, opened } = setup({ apData: { id: 'cafe_ap', wifiAp: true, wifiLinkItem: false },
            answer: { success: true, first: true, foothold: venueFoothold } });
        const r = await links.join('cafe_ap', key);
        assert.equal(r.action, 'joined');
        assert.deepEqual(opened, []);
    }
});

test('join looks the flag up on the object when the foothold lacks it', async () => {
    const { links, opened } = setup({ apData: { id: 'cafe_ap', wifiAp: true, wifiLinkItem: false },
        answer: { success: true, first: true, foothold: { ...venueFoothold, wifiLinkItem: undefined } } });
    await links.join('cafe_ap');
    assert.deepEqual(opened, []);
});

test('an access point without the flag still opens the view', async () => {
    const { links, opened } = setup({ apData: { id: 'lab_ap', wifiAp: true },
        answer: { success: true, first: true, foothold: labFoothold } });
    await links.join('lab_ap');
    assert.deepEqual(opened, ['wifi_lab']);
});

test('cleanFoothold keeps the flag and still fills itemId by the fallback', () => {
    const links = new NetworkLinks();
    links.load([venueFoothold, labFoothold]);
    assert.equal(links.get('wifi_cafe').wifiLinkItem, false);
    assert.equal(links.get('wifi_cafe').itemId, 'netlink_wifi_cafe');
    assert.equal('wifiLinkItem' in links.get('wifi_lab'), false);
});

test('restoreHandles grows no tray item for a venue foothold, and restores a lab one as before', () => {
    const shown = [];
    window.showServerItem = (item) => { shown.push(item.id); return true; };
    const links = new NetworkLinks();
    links._trayItem = () => null;
    links.load([venueFoothold, labFoothold]);
    assert.equal(links.restoreHandles(), 1);
    assert.deepEqual(shown, ['netlink_wifi_lab']);
});

test('restoreHandles reads the flag from the source AP when the foothold lacks it', () => {
    const shown = [];
    window.showServerItem = (item) => { shown.push(item.id); return true; };
    window.rooms = { cafe: { objects: { ap: { scenarioData: { id: 'cafe_ap', wifiLinkItem: false } } } } };
    const links = new NetworkLinks();
    links._trayItem = () => null;
    links.load([{ ...venueFoothold, wifiLinkItem: undefined }]);
    assert.equal(links.restoreHandles(), 0);
    assert.deepEqual(shown, []);
});
