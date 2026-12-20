// ca20 E1 validator rules: ssid mismatch, wifiOpen over a keyed network, portal shape.
// Run with: bin/test-js test/js/validator-wifi-panel.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';

const PASSWORD = 'Biscuit2019';
function issues(scenario) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_network.rb'))}
      puts JSON.generate(check_network_model(JSON.parse(STDIN.read)))`;
    const r = rubySync(['-e', script], {
        input: JSON.stringify(scenario), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }
    });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}
const errors = list => list.filter(s => s.startsWith('❌'));
const warnings = list => list.filter(s => s.startsWith('⚠️'));
const infos = list => list.filter(s => s.startsWith('ℹ️'));
const has = (list, frag) => list.some(s => s.includes(frag));
const assertHas = (list, frag) => assert.ok(has(list, frag), `expected "${frag}" in:\n${list.join('\n')}`);
const assertNot = (list, frag) => assert.ok(!has(list, frag), `did not expect "${frag}" in:\n${list.join('\n')}`);

// Lena (finance, an account) owns lena_pc in the locked finance office; Ian (it) has an
// account. The comms room has a jack; the lobby has the drop box. The store holds a
// headless door controller. Both shares and the printer are on the office LAN.
function clean() {
    return {
        startRoom: 'lobby',
        policies: { open_remote: { remote: 'allowed' }, hardened: { remote: 'blocked' } },
        networks: { office_lan: { name: 'Harbour office LAN' } },
        resources: {
            ledger_archive: {
                kind: 'file_share', name: 'Ledger-Archive', host: 'HB-FS01', network: 'office_lan',
                access: { roles: ['finance'] },
                contents: [{ id: 'ledger_2024', type: 'text_file', name: 'ledger_2024.xlsx', takeable: true, text: 'x' }]
            },
            scanned_inbox: {
                kind: 'file_share', name: 'Scanned-Inbox', host: 'HB-FS01', network: 'office_lan',
                contents: [{ id: 'scan_0412', type: 'text_file', name: 'scan_0412.pdf', takeable: true, text: 'y' }]
            },
            print_queue: { kind: 'printer', name: 'Office print queue', host: 'HB-PRN-01', network: 'office_lan', observations: 'A queue.' }
        },
        rooms: {
            lobby: {
                type: 'room_office', connections: { north: 'comms_room', east: 'finance_office', west: 'store' },
                objects: [
                    { id: 'kit_dropbox', type: 'pc', name: 'Network drop box', takeable: true, rogueDevice: true }
                ],
                npcs: [
                    { id: 'lena', displayName: 'Lena Hart', npcType: 'person', role: 'finance', needsHome: 'lena_pc',
                      needs: { thirst: { decayPerMin: 10, urgentAt: 40 } },
                      creds: { username: 'lhart', password: PASSWORD } },
                    { id: 'ian', displayName: 'Ian Cole', npcType: 'person', role: 'it', creds: { username: 'icole', password: 'Tulip!88' } }
                ]
            },
            comms_room: {
                type: 'room_office', network: 'office_lan', connections: { south: 'lobby' },
                objects: [{ id: 'comms_port', type: 'pc', name: 'Spare wall port', networkJack: true, plantedSprite: 'pi_cluster1' }]
            },
            finance_office: {
                type: 'room_office', network: 'office_lan', connections: { west: 'lobby' },
                locked: true, lockType: 'key', requires: 'fin_key',
                objects: [
                    { id: 'lena_pc', type: 'pc', name: "Lena's PC", host: 'HB-FIN-02', policy: 'open_remote',
                      locked: true, lockType: 'login', owner: 'lena', access: { roles: ['finance'] } }
                ]
            },
            store: {
                type: 'room_office', connections: { east: 'lobby' },
                objects: [
                    { id: 'door_box', type: 'pc', name: 'Door controller', host: 'HB-DOOR-01', network: 'office_lan',
                      locked: true, lockType: 'login', headless: true, access: { roles: ['it'] }, observations: 'No screen.' }
                ]
            }
        }
    };
}
const room = (sc, id) => sc.rooms[id];

// clean() with a guest_wifi network, an access point on it, and a readable note that
// names the key, so a clean Wi-Fi scenario raises nothing.
function wifiClean() {
    const sc = clean();
    sc.networks.guest_wifi = { name: 'Guest Wi-Fi', wifi: { ssid: 'Harbour-Guest', psk: 'seabreeze-2025' } };
    room(sc, 'lobby').objects.push({ id: 'guest_ap', type: 'pc', sprite: 'wifi_ap1', name: 'Guest AP', wifiAp: true, network: 'guest_wifi' });
    room(sc, 'lobby').objects.push({ id: 'wifi_note', type: 'postit_note', name: 'Reception note',
        text: 'Guest Wi-Fi key: seabreeze-2025', takeable: false });
    return sc;
}


const apOf = (sc) => room(sc, 'lobby').objects.find(o => o.id === 'guest_ap');

test('an ssid that differs from the network block is an error, and the message names no ssid', { skip }, () => {
    const sc = wifiClean();
    apOf(sc).ssid = 'Other-Name';
    const errs = errors(issues(sc));
    assertHas(errs, "'ssid' that differs from 'networks/guest_wifi/wifi'");
    assertNot(errs, 'Other-Name');
    assertNot(errs, 'Harbour-Guest');
    const ok = wifiClean();
    apOf(ok).ssid = 'Harbour-Guest';
    assertNot(errors(issues(ok)), "'ssid' that differs");
});

test('wifiOpen on an access point whose network has a key is an error; open networks are fine', { skip }, () => {
    const sc = wifiClean();
    apOf(sc).wifiOpen = true;
    const errs = errors(issues(sc));
    assertHas(errs, "is 'wifiOpen' but 'networks/guest_wifi/wifi' has a key");
    assertNot(errs, 'seabreeze');
    const open = wifiClean();
    open.networks.guest_wifi.wifi.psk = '';
    apOf(open).wifiOpen = true;
    assertNot(errors(issues(open)), "is 'wifiOpen'");
});

test('a portal needs a wifiAp and its page, button and an answer map', { skip }, () => {
    const sc = wifiClean();
    apOf(sc).portal = { page: { pageType: 'x' }, button: 'Sign in', submitGlobals: { g: true } };
    assertNot(errors(issues(sc)), "'portal'");
    apOf(sc).portal = { page: { pageType: 'x' }, button: 'Sign in' };
    assertHas(errors(issues(sc)), "'portal' without");
    const off = wifiClean();
    room(off, 'lobby').objects.push({ id: 'plain', type: 'pc', name: 'Plain', portal: { page: {}, button: 'x', submitGlobals: { g: true } } });
    assertHas(errors(issues(off)), "has a 'portal' but is not a 'wifiAp'");
});
