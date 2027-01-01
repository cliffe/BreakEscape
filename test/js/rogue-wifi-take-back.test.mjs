// Rogue WiFi: taking a hidden device back (systems/plant-hiding.js retrieve, roomGlobal, the
// state after a reload) and the console's take-back answer (the button itself is pressed in rogue-ap.test.mjs).
// Run with: node test/js/rogue-wifi-take-back.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'rogue-wifi-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, 'plant-hiding.mjs'), readFileSync(join(js, 'systems/plant-hiding.js'), 'utf8'));
globalThis.window = globalThis;
const { PlantHiding, TAKE_BACK_LABEL } = await import(pathToFileURL(join(dir, 'plant-hiding.mjs')).href);

const KIT = 'kit_rogue_ap';
const SPOT = 'lounge_fern';
const def = (over = {}) => ({
    [KIT]: {
        rooms: ['lounge', 'cafe'], spots: 'plants', exclude: [], device: 'planted_rogue_ap',
        deviceData: { id: 'planted_rogue_ap', name: 'pocket rogue AP', wifiTwin: true },
        overlay: { sprite: 'rogue_ap_tucked' }, spotAt: {}, confirm: 'Hide it?',
        retrievable: true, roomGlobal: 'ap_room', ...over
    }
});

function sprite(over = {}) {
    return {
        x: 100, y: 200, depth: 10, active: true, visible: true, interactable: false,
        displayWidth: 40, displayHeight: 50, originX: 0, originY: 0,
        setOrigin(x, y) { this.originX = x; this.originY = y; return this; },
        setDepth(d) { this.depth = d; return this; },
        setVisible(v) { this.visible = v; return this; },
        setActive(v) { this.active = v; return this; },
        destroy() { this.destroyed = true; },
        getTopLeft() { return { x: this.x, y: this.y }; },
        ...over
    };
}

function world({ hideables = def(), hidden = [{ item: KIT, on: SPOT, room: 'lounge' }], wifiTwin = true } = {}) {
    const made = [];
    const scene = { textures: { exists: () => true }, add: { sprite(x, y, key) { const s = sprite({ x, y, key }); made.push(s); return s; } } };
    const fern = sprite({ scene, roomId: 'lounge', scenarioData: { id: SPOT, type: 'plant', sprite: 'planter_fig1', name: 'Fern' } });
    const rooms = { lounge: { objects: { [SPOT]: fern } } };
    const toasts = []; const actions = []; const shown = []; const emitted = [];
    if (!wifiTwin) hideables[KIT].deviceData = { id: 'planted_rogue_ap', name: 'pocket rogue AP' };
    Object.assign(globalThis, {
        rooms,
        inventory: { items: [] },
        gameState: { globalVariables: { ap_room: 'lounge' } },
        eventDispatcher: { on() {}, emit: (n, d) => emitted.push([n, d]) },
        gameAlert: (...a) => toasts.push(a),
        applyActions: (list) => { actions.push(list); for (const a of list) globalThis.gameState.globalVariables[a.key] = a.value; },
        showServerItem: (item) => { shown.push(item); globalThis.inventory.items.push({ scenarioData: { id: item.id } }); },
        breakEscapeConfig: { gameId: 9 },
        gameConfirm: async () => true
    });
    const ph = new PlantHiding();
    ph.load(hideables, hidden);
    ph.syncRoom('lounge');
    return { ph, fern, rooms, made, toasts, actions, shown, emitted };
}

const jsonResp = (status, body) => ({ status, json: async () => body });
function stubFetch(handler) {
    const calls = [];
    globalThis.fetch = async (url, opts) => { calls.push({ url, body: JSON.parse(opts.body) }); return handler(calls.length); };
    return calls;
}

test('after a reload the hidden device is drawn and its console can be taken back', () => {
    const w = world();
    assert.equal(w.made.length, 1);
    assert.equal(w.ph.retrievableItemForDevice('planted_rogue_ap'), KIT);
    assert.equal(w.ph.retrievableItemForDevice('other'), null);
    const off = world({ hideables: def({ retrievable: false }) });
    assert.equal(off.ph.retrievableItemForDevice('planted_rogue_ap'), null, 'off by default');
});

test('a take-back posts retrieve once, removes the overlay, shows the item and clears the room global', async () => {
    const w = world();
    const calls = stubFetch(() => jsonResp(200, { success: true, retrieved: { item: KIT, room: 'lounge' }, item: { id: KIT, type: 'rogue_ap' } }));
    const r = await w.ph.retrieveDevice('planted_rogue_ap');
    assert.deepEqual(r, { action: 'retrieved', roomId: 'lounge' });
    assert.equal(calls.length, 1);
    assert.deepEqual(calls[0].body, { action_type: 'retrieve', item: { id: KIT } });
    assert.equal(w.made[0].destroyed, true);
    assert.equal(w.rooms.lounge.objects.planted_rogue_ap, undefined);
    assert.deepEqual(w.shown.map(i => i.id), [KIT]);
    assert.equal(gameState.globalVariables.ap_room, '');
    assert.equal(w.ph.hidden.size, 0);
    assert.ok(w.emitted.some(e => e[0] === `device_retrieved:${KIT}`));
    assert.deepEqual(w.ph.heldHideable(), [KIT], 'the kit can be hidden again');
});

test('a hide writes the room global', async () => {
    const w = world({ hidden: [] });
    globalThis.gameState.globalVariables.ap_room = '';
    globalThis.inventory.items.push({ scenarioData: { id: KIT, name: 'pocket rogue AP' } });
    w.ph.onInventoryChanged();
    stubFetch(() => jsonResp(200, { success: true, hidden: { item: KIT, on: SPOT, room: 'lounge' } }));
    const r = await w.ph.interact(w.fern);
    assert.equal(r.action, 'hidden');
    assert.equal(gameState.globalVariables.ap_room, 'lounge');
});

test('a refusal keeps the device; not_hidden drops the stale entry; a 5xx toasts a retry', async () => {
    let w = world();
    stubFetch(() => jsonResp(422, { success: false, reason: 'room_locked', message: 'You cannot reach that room.' }));
    assert.deepEqual(await w.ph.retrieve(KIT), { action: 'refused', reason: 'room_locked' });
    assert.equal(w.ph.hidden.size, 1);
    assert.equal(w.shown.length, 0);

    w = world();
    stubFetch(() => jsonResp(422, { success: false, reason: 'not_hidden', message: 'That is not hidden anywhere.' }));
    assert.equal((await w.ph.retrieve(KIT)).reason, 'not_hidden');
    assert.equal(w.ph.hidden.size, 0);
    assert.equal(w.shown.length, 0, 'nothing added on a refusal');

    w = world();
    const calls = stubFetch(() => jsonResp(503, null));
    assert.equal((await w.ph.retrieve(KIT)).action, 'error');
    assert.equal(calls.length, 2, 'one retry');
    assert.equal(w.ph.hidden.size, 1);
});

test('a second take-back while the first is in flight sends nothing', async () => {
    const w = world();
    let release;
    const calls = stubFetch(() => new Promise(r => { release = () => r(jsonResp(200, { success: true, item: { id: KIT } })); }));
    const first = w.ph.retrieve(KIT);
    assert.deepEqual(await w.ph.retrieve(KIT), { action: 'busy' });
    await new Promise(r => setTimeout(r, 0));
    release();
    assert.equal((await first).action, 'retrieved');
    assert.equal(calls.length, 1);
});

test('a retrievable device with no console offers the take-back on the plant', async () => {
    const w = world({ wifiTwin: false });
    const asked = [];
    globalThis.gameConfirm = async (text, yes) => { asked.push([text, yes]); return true; };
    stubFetch(() => jsonResp(200, { success: true, item: { id: KIT } }));
    const r = await w.ph.interact(w.fern);
    assert.equal(r.action, 'retrieved');
    assert.equal(asked[0][1], TAKE_BACK_LABEL);
});

test('a retry answered not_hidden with the held item puts it in the tray once', async () => {
    const w = world();
    const lost = () => jsonResp(422, { success: false, reason: 'not_hidden', message: 'x', item: { id: KIT } });
    const calls = stubFetch((n) => { if (n === 1) throw new Error('connection lost'); return lost(); });
    assert.equal((await w.ph.retrieve(KIT)).action, 'retrieved');
    assert.equal(calls.length, 2);
    assert.deepEqual(w.shown.map(i => i.id), [KIT]);
    w.ph.hidden.set(KIT, { item: KIT, on: SPOT, room: 'lounge' });
    stubFetch(lost);
    await w.ph.retrieve(KIT);
    assert.equal(w.shown.length, 1, 'never two');
});

test('after a reload the room global says where the server has the device', () => {
    const planted = world({ hidden: [{ item: KIT, on: SPOT, room: 'cafe' }] });
    assert.equal(gameState.globalVariables.ap_room, 'cafe');
    assert.equal(planted.actions.length, 1);
    planted.ph.syncRoom('lounge');
    assert.equal(planted.actions.length, 1, 'once');
    world({ hidden: [] });
    assert.equal(gameState.globalVariables.ap_room, '', 'nothing planted clears a stale room');
});
