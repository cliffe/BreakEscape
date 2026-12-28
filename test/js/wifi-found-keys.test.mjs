// Found Wi-Fi keys on the page (be0-wifi-keys W2): GET /capture_secrets `wifiKeys` as a
// "Wi-Fi password" row in the capture log's Sign-ins. The Wi-Fi Join screen (the password
// minigame's join mode) lists them under its Captured passwords button; it has no tiles now. The pure parts are imported from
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

// ---- the Join screen ------------------------------------------------------------------------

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
    'systems/captures.js', 'minigames/capture-log/capture-rows.js', 'ui/captured-passwords.js', 'minigames/password/password-minigame.js']) copy(rel);
const { PasswordMinigame } = await import(pathToFileURL(join(dir, 'minigames/password/password-minigame.js')));

const settle = () => new Promise((r) => setTimeout(r, 30));
let joins;
async function openJoin(answer, { flag = false } = {}) {
    joins = [];
    window.breakEscapeConfig = { gameId: 1, capturedPasswords: flag ? { text: true, pin: false } : null };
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
const capturedRows = [{ id: desk.id, value: desk.secret, source: 'wifi', where: 'Desk note' }];

// The found keys are no longer tiles under the field (owner call, be0-captured): the Join screen's
// Captured passwords button lists them (test/js/captured-passwords-screens.test.mjs has the rest)
test('Join: no tiles and no /capture_secrets; the button lists the keys and a pick fills, the player still joins', async () => {
    const paths = [];
    const mg = await openJoin(async (path) => {
        paths.push(path);
        return path.startsWith('/captured_passwords') ? { rows: capturedRows, available: false } : { secrets: {}, wifiKeys: [desk] };
    }, { flag: true });
    await mg.capturedReady;
    await settle();
    assert.equal(q('.wifi-key-tile'), null);
    assert.equal(q('#wifi-key-tiles'), null);
    assert.ok(!paths.includes('/capture_secrets'), 'Join asks only for its list');
    assert.equal(mg.getTestState().wifiTiles, undefined);
    assert.ok(!document.body.innerHTML.includes(desk.secret), 'no key in the markup');
    q('.captured-pw-btn').click();
    q('.captured-pw-row').click();
    assert.equal(q('#password-field').value, desk.secret);
    assert.equal(document.activeElement, q('#submit-password'));
    assert.equal(joins.length, 0, 'no join until Submit');
    await mg.submitPassword();
    assert.deepEqual(joins, [['guest_ap', desk.secret]]);
});

test('Join in a mission with nothing to list: no button, nothing asked', async () => {
    let asked = 0;
    const mg = await openJoin(async () => { asked++; return { secrets: {}, wifiKeys: [desk] }; });
    await mg.capturedReady;
    await settle();
    assert.equal(asked, 0);
    assert.equal(q('.captured-pw-host'), null);
    assert.equal(mg.getTestState().capturedPasswords, null);
});
