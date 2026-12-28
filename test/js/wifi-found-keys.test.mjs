// Found Wi-Fi keys on the page (be0-wifi-keys W2): GET /capture_secrets `wifiKeys` as a
// "Wi-Fi password" row in the capture log's Sign-ins, and as tiles on the Wi-Fi Join screen
// (the password minigame's join mode) that fill the key field. The pure parts are imported from
// the source tree; the Join screen runs the real password-minigame.js against jsdom, with
// capture-rows.js and captures.js copied beside it and a stub api-client.js.
// Run with: node test/js/wifi-found-keys.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;

const { cleanWifiKeys, rememberWifiKeys, knownWifiKeys, MAX_WIFI_KEYS } = await import(pathToFileURL(join(js, 'systems/captures.js')));
const { buildSignInRows, buildSignInRow } = await import(pathToFileURL(join(js, 'minigames/capture-log/signin-rows.js')));
const { buildSections, newKeys, readSeen } = await import(pathToFileURL(join(js, 'minigames/capture-log/capture-log-model.js')));
const { loadWifiKeys } = await import(pathToFileURL(join(js, 'minigames/capture-log/capture-rows.js')));

const desk = { id: 'wk_aaaaaaaaaaaa', secret: 'Kettle-Orbit-42', where: 'Desk note', network: 'HB-Staff' };
const decoy = { id: 'wk_bbbbbbbbbbbb', secret: 'garden-gnome-7', where: 'Sticky note' };
const harvested = { id: 'wk_cccccccccccc', secret: 'rogue-caught-9', where: 'Capture', harvested: true };

// ---- cleanWifiKeys --------------------------------------------------------------------------

test('cleanWifiKeys keeps whole entries and drops broken and repeated ones', () => {
    const out = cleanWifiKeys([
        desk, decoy, harvested,
        null, 'x', [], { id: 'wk_1', secret: '', where: 'a' }, { id: 'wk_2', secret: 's' }, { secret: 's', where: 'w' },
        { ...desk, where: 'Again' },                       // same id
        { id: 'wk_other', secret: desk.secret, where: 'Two networks, one key' }, // same secret
        { id: 'wk_long', secret: 'x'.repeat(5000), where: 'Huge' },
        { id: 'wk_obj', secret: { toString: () => 'boom' }, where: 'Object' }
    ]);
    assert.deepEqual(out.map((e) => e.id), [desk.id, decoy.id, harvested.id]);
    assert.equal(out[0].network, 'HB-Staff');
    assert.equal(out[1].network, null);
    assert.equal(out[2].harvested, true);
    assert.equal(out[0].harvested, false);
    assert.deepEqual(cleanWifiKeys(undefined), []);
    assert.deepEqual(cleanWifiKeys({ a: desk }), []);
});

test('cleanWifiKeys caps a hostile answer', () => {
    const many = Array.from({ length: 10000 }, (_, i) => ({ id: `wk_${i}`, secret: `k${i}`, where: 'Note' }));
    assert.equal(cleanWifiKeys(many).length, MAX_WIFI_KEYS);
});

test('rememberWifiKeys holds a copy that callers cannot change', () => {
    rememberWifiKeys([desk]);
    const a = knownWifiKeys();
    a[0].secret = 'changed';
    a.push({});
    assert.deepEqual(knownWifiKeys().map((e) => e.secret), [desk.secret]);
    rememberWifiKeys('not a list');
    assert.deepEqual(knownWifiKeys(), []);
});

// ---- the capture log row --------------------------------------------------------------------

test('a found key is a Wi-Fi password row under Sign-ins, after the others', () => {
    const { signins, captures } = buildSignInRows({
        captures: { ian_page: { targetId: 'ian_page', kind: 'credential', at: 5, roleLabel: 'Finance' } },
        wifiKeys: cleanWifiKeys([desk, decoy])
    });
    assert.equal(captures.length, 0);
    assert.deepEqual(signins.map((r) => r.key), ['capture:ian_page', `wifi:${desk.id}`, `wifi:${decoy.id}`]);
    const row = signins[1];
    assert.equal(row.type, 'credential');
    assert.deepEqual(row.kinds, ['wifi_key']);
    assert.deepEqual(row.sources, ['Found']);
    assert.equal(row.title, 'HB-Staff');
    assert.equal(row.value, desk.secret);
    assert.equal(row.use, desk.secret);
    assert.deepEqual(row.lines, ['Found in: Desk note']);
    assert.deepEqual(row.seenKeys, [`wifi:${desk.id}`]);
    assert.equal(signins[2].title, null, 'no network name unless the server sent one');
});

test('a harvested key draws no second row; no keys, no rows', () => {
    const { signins } = buildSignInRows({ captures: {}, wifiKeys: cleanWifiKeys([harvested]) });
    assert.equal(signins.length, 0);
    assert.equal(buildSignInRows({ captures: {} }).signins.length, 0);
    assert.equal(buildSignInRows({ captures: {}, wifiKeys: [] }).signins.length, 0);
});

test('the rows keep the server order whatever the ids', () => {
    const z = { id: 'wk_zzzz', secret: 'z1', where: 'First' };
    const a = { id: 'wk_aaaa', secret: 'a1', where: 'Second' };
    const { signins } = buildSignInRows({ captures: {}, wifiKeys: cleanWifiKeys([z, a]) });
    assert.deepEqual(signins.map((r) => r.lines[0]), ['Found in: First', 'Found in: Second']);
});

test('the row draws as text: Wi-Fi password tag, Found, the key and where', () => {
    const { signins } = buildSignInRows({ captures: {}, wifiKeys: cleanWifiKeys([{ ...desk, where: '<img src=x onerror=alert(1)>' }]) });
    const { row, secretNode } = buildSignInRow(signins[0]);
    assert.equal(row.querySelector('.signin-row-tag-kind').textContent, 'Wi-Fi password');
    assert.equal(row.querySelector('.signin-row-tag-source').textContent, 'Found');
    assert.equal(row.querySelector('.signin-row-title').textContent, 'HB-Staff');
    assert.equal(secretNode.textContent, desk.secret);
    assert.equal(row.querySelector('.signin-line').textContent, 'Found in: <img src=x onerror=alert(1)>');
    assert.equal(row.querySelector('img'), null, 'nothing parsed as markup');
});

test('the capture log sections hold the row and count it new, with no capture log no row', () => {
    rememberWifiKeys([desk]);
    const holder = { scenarioData: { id: 'log', type: 'capture_log', holds: { captures: true, items: true } } };
    const sections = buildSections({ holder, items: [holder], globals: {} });
    assert.deepEqual(sections.signins.map((r) => r.key), [`wifi:${desk.id}`]);
    assert.deepEqual(newKeys(sections, readSeen({})), [`wifi:${desk.id}`]);
    const seen = { [`__capture_log_seen:wifi:${desk.id}`]: true };
    assert.deepEqual(newKeys(sections, readSeen(seen)), [], 'seen once, never New again');
    const noCaptures = { scenarioData: { id: 'bag', holds: { items: true } } };
    assert.equal(buildSections({ holder: noCaptures, items: [noCaptures], globals: {} }).signins.length, 0);
    rememberWifiKeys([]);
});

// ---- the loader -----------------------------------------------------------------------------

test('loadWifiKeys waits for the sync, reads wifiKeys, and is null on failure', async () => {
    const order = [];
    const stateSync = { syncConfirmed: async () => { order.push('sync'); } };
    const api = (answer) => ({ get: async (path) => { order.push(path); if (answer instanceof Error) throw answer; return answer; } });
    assert.deepEqual((await loadWifiKeys({ stateSync, ApiClient: api({ secrets: {}, wifiKeys: [desk] }) })).map((e) => e.id), [desk.id]);
    assert.deepEqual(order, ['sync', '/capture_secrets']);
    assert.deepEqual(knownWifiKeys().map((e) => e.id), [desk.id]);
    assert.deepEqual(await loadWifiKeys({ stateSync: null, ApiClient: api({ secrets: {} }) }), [], 'no wifiKeys: an empty list');
    assert.equal(await loadWifiKeys({ stateSync: null, ApiClient: api(new Error('500')) }), null);
});

// ---- the Join screen tiles ------------------------------------------------------------------

const dir = mkdtempSync(join(tmpdir(), 'wifi-found-keys-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const put = (rel, text) => { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); };
const copy = (rel) => put(rel, readFileSync(join(js, rel), 'utf8'));
put('config.js', 'export const ASSETS_PATH = "/break_escape/assets";\n');
put('utils/helpers.js', 'export function makeDraggable() {}\n');
put('api-client.js', 'export const ApiClient = { get: async (path) => globalThis.__wifiAnswer(path) };\n');
for (const rel of ['utils/escape-html.js', 'utils/scroll-cue.js', 'utils/more-below.js', 'utils/lock-scope-refusal.js', 'utils/dispense-on-unlock.js',
    'minigames/container/container-item-image.js', 'utils/computer-keywords.js', 'utils/pc-monitor.js', 'utils/npc-headshot.js',
    'utils/display-dashes.js', 'minigames/framework/base-minigame.js', 'utils/remote-host-text.js',
    'systems/captures.js', 'minigames/capture-log/capture-rows.js', 'minigames/password/password-minigame.js']) copy(rel);
const { PasswordMinigame } = await import(pathToFileURL(join(dir, 'minigames/password/password-minigame.js')));

const settle = () => new Promise((r) => setTimeout(r, 30));
let joins;
async function openJoin(answer) {
    joins = [];
    globalThis.__wifiAnswer = typeof answer === 'function' ? answer : async () => answer;
    document.body.innerHTML = '<div id="mg"></div>';
    window.stateSync = undefined;
    window.MinigameFramework = { currentMinigame: null, endMinigame: () => {} };
    window.gameAlert = () => {};
    window.playUISound = () => {};
    window.networkLinks = { join: async (apId, key) => { joins.push([apId, key]); return { action: 'wrong_key' }; } };
    const mg = new PasswordMinigame(document.getElementById('mg'), {
        title: 'Guest access point', lockable: null, requiresKeyboardInput: true, join: { apId: 'guest_ap', apName: 'Guest access point' }
    });
    window.MinigameFramework.currentMinigame = mg;
    mg.init();
    mg.start();
    await settle();
    return mg;
}
const q = (sel) => document.querySelector(sel);
const tiles = () => [...document.querySelectorAll('.wifi-key-tile')];

test('found keys show as tiles labelled by where, every key, none marked', async () => {
    const mg = await openJoin({ secrets: {}, wifiKeys: [desk, decoy, harvested] });
    const box = q('#wifi-key-tiles');
    assert.ok(box, 'a tiles block');
    assert.equal(box.getAttribute('role'), 'group');
    assert.deepEqual(tiles().map((t) => t.textContent), ['Desk note', 'Sticky note', 'Capture']);
    assert.deepEqual(tiles().map((t) => t.getAttribute('aria-label')), [
        'Fill in the Wi-Fi password found in Desk note', 'Fill in the Wi-Fi password found in Sticky note', 'Fill in the Wi-Fi password found in Capture']);
    assert.equal(q('.wifi-key-tiles-heading').textContent, 'Wi-Fi passwords you found');
    assert.equal(box.getAttribute('aria-label'), 'Wi-Fi passwords you found');
    assert.ok(tiles().every((t) => t.type === 'button'));
    assert.ok(!box.innerHTML.includes(desk.secret) && !box.innerHTML.includes('HB-Staff'), 'no key or network in the markup');
    assert.equal(box.compareDocumentPosition(q('#submit-password')) & 4, 4, 'the tiles come before Submit (tab order)');
    assert.deepEqual(mg.getTestState().wifiTiles, [
        { id: desk.id, where: 'Desk note' }, { id: decoy.id, where: 'Sticky note' }, { id: harvested.id, where: 'Capture' }]);
});

test('a tap fills the field and moves to Submit; the player still joins', async () => {
    const mg = await openJoin({ secrets: {}, wifiKeys: [desk, decoy] });
    q('#password-field').value = 'typed';
    tiles()[1].click();
    assert.equal(q('#password-field').value, decoy.secret);
    assert.equal(document.activeElement, q('#submit-password'));
    assert.equal(joins.length, 0, 'no join until Submit');
    tiles()[0].click();
    assert.equal(q('#password-field').value, desk.secret);
    await mg.submitPassword();
    assert.deepEqual(joins, [['guest_ap', desk.secret]]);
});

test('no found keys, no block; a failed answer, no block', async () => {
    await openJoin({ secrets: {}, wifiKeys: [] });
    assert.equal(q('#wifi-key-tiles'), null);
    await openJoin({ secrets: {} });
    assert.equal(q('#wifi-key-tiles'), null);
    await openJoin(async () => { throw new Error('offline'); });
    assert.equal(q('#wifi-key-tiles'), null);
    const mg = await openJoin({ secrets: {}, wifiKeys: [{ id: 'wk_bad', secret: '', where: 'x' }] });
    assert.equal(q('#wifi-key-tiles'), null);
    assert.deepEqual(mg.getTestState().wifiTiles, []);
});

test('two keys from one place get told apart; hostile where text stays text', async () => {
    await openJoin({ secrets: {}, wifiKeys: [
        { id: 'wk_1', secret: 'one', where: '<b>Desk</b>' }, { id: 'wk_2', secret: 'two', where: '<b>Desk</b>' }] });
    assert.deepEqual(tiles().map((t) => t.textContent), ['<b>Desk</b>', '<b>Desk</b> (2)']);
    assert.equal(q('#wifi-key-tiles b'), null);
});

test('an answer that lands after the screen closed draws nothing', async () => {
    let release;
    const gate = new Promise((r) => { release = r; });
    const mg = await openJoin(async () => { await gate; return { secrets: {}, wifiKeys: [desk] }; });
    mg.gameState.isActive = false;
    release();
    await settle();
    assert.equal(q('#wifi-key-tiles'), null);
});

test('a sign-in or a plain password screen asks for no Wi-Fi keys', async () => {
    let asked = 0;
    globalThis.__wifiAnswer = async () => { asked++; return { secrets: {}, wifiKeys: [desk] }; };
    document.body.innerHTML = '<div id="mg"></div>';
    window.MinigameFramework = { currentMinigame: null, endMinigame: () => {} };
    const mg = new PasswordMinigame(document.getElementById('mg'), { title: 'Safe', lockable: null, password: 'x', requiresKeyboardInput: true });
    mg.init();
    mg.start();
    await settle();
    assert.equal(asked, 0);
    assert.equal(q('#wifi-key-tiles'), null);
});
