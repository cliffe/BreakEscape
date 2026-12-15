// An NPC turning hostile asks StateSync for a sync soon (requestSoon, debounced there),
// as a KO does, so a quit or reload inside the 30 s timer cannot undo a fight the player
// started. A repeat set asks for nothing. Delta only: npcHostility rides the existing
// delta body (and the pagehide flush); no new full-state payload.
// Run with: node --test test/js/npc-hostile-sync-soon.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const fileUrl = (rel) => dataUrl(readFileSync(join(js, rel), 'utf8'));

const listeners = {};
globalThis.window = {
    listeners,
    addEventListener(t, f) { (listeners[t] ||= []).push(f); },
    removeEventListener(t, f) { listeners[t] = (listeners[t] || []).filter(x => x !== f); },
    fire(t) { for (const f of [...(listeners[t] || [])]) f({ type: t }); },
    breakEscapeConfig: { gameId: 1, apiBasePath: '/games/1', csrfToken: 't' },
    eventDispatcher: { emit: () => {} },
    gameState: { globalVariables: {}, notes: [] },
    npcManager: { getNPC: () => null },
    npcBehaviorManager: { getBehavior: () => null }
};
globalThis.document = { addEventListener() {}, removeEventListener() {}, querySelector: () => null, visibilityState: 'visible' };

const hostileSrc = readFileSync(join(js, 'systems/npc-hostile.js'), 'utf8')
    .split("'../config/combat-config.js'").join(`'${fileUrl('config/combat-config.js')}'`)
    .split("'../events/combat-events.js'").join(`'${fileUrl('events/combat-events.js')}'`)
    .split("'../utils/global-condition.js'").join(`'${fileUrl('utils/global-condition.js')}'`)
    .split("'./hostile-config.js'").join(`'${fileUrl('systems/hostile-config.js')}'`)
    .split("'./glancing-hits.js'").join(`'${fileUrl('systems/glancing-hits.js')}'`)
    .split("'./hostile-phases.js'").join(`'${fileUrl('systems/hostile-phases.js')}'`)
    .split("'./npc-sprites.js'").join(`'${dataUrl('export const getNPCDirection = () => "down";')}'`)
    .split("'./interaction-walls.js'").join(`'${fileUrl('systems/interaction-walls.js')}'`);
const { initNPCHostileSystem } = await import(dataUrl(hostileSrc));

const dir = mkdtempSync(join(tmpdir(), 'hostile-sync-soon-'));
const copy = (src, name, fix = s => s) => writeFileSync(join(dir, name), fix(readFileSync(join(js, src), 'utf8')));
const toMjs = s => s.replace(/'\.\/(api-client|config)\.js'/g, "'./$1.mjs'");
copy('config.js', 'config.mjs');
copy('api-client.js', 'api-client.mjs', toMjs);
copy('state-sync.js', 'state-sync.mjs', toMjs);
const { StateSync } = await import(pathToFileURL(join(dir, 'state-sync.mjs')).href);

let requests = [];
globalThis.fetch = async (url, init) => {
    requests.push({ url, init, body: JSON.parse(init.body) });
    return { ok: true, status: 200, statusText: '', json: async () => ({ success: true }) };
};
const settle = () => new Promise(r => setTimeout(r, 0));
const quiet = (fn) => { const l = console.log; console.log = () => {}; try { return fn(); } finally { console.log = l; } };

let soon = 0;
window.stateSync = { requestSoon: () => { soon++; } };
const sys = initNPCHostileSystem();
window.npcHostileSystem = sys;

test('turning hostile asks for a sync soon, once; a repeat asks for nothing', () => {
    soon = 0;
    quiet(() => sys.setNPCHostile('tran', true));
    assert.equal(soon, 1);
    quiet(() => sys.setNPCHostile('tran', true));
    assert.equal(soon, 1, 'no change, no request');
    quiet(() => sys.setNPCHostile('tran', false));
    assert.equal(soon, 2, 'calming is a change too');
});

test('no stateSync (tests, demos) is fine', () => {
    const saved = window.stateSync;
    delete window.stateSync;
    try { assert.equal(quiet(() => sys.setNPCHostile('demo', true)), true); } finally { window.stateSync = saved; }
});

test('a KO still asks for exactly one sync soon', () => {
    soon = 0;
    window.npcManager = { getNPC: (id) => ({ id }) };
    quiet(() => sys.setNPCHostile('boxer', true));
    assert.equal(soon, 1, 'the turn');
    quiet(() => sys.damageNPC('boxer', 10000));
    assert.equal(soon, 2, 'one more for the KO');
    quiet(() => sys.damageNPC('boxer', 10000));
    assert.equal(soon, 2, 'already down asks nothing');
    window.npcManager = { getNPC: () => null };
});

test('hostile turn, then a reload inside 30 s: the delta body carries npcHostility and a new page restores it', async () => {
    window.stateSync = new StateSync(60 * 60 * 1000);
    const real = window.stateSync;
    real.start();
    await real.sync();
    requests = [];
    quiet(() => sys.setNPCHostile('jesse_tran', true));
    // Page goes away well before the 30 s tick: the pagehide flush sends the delta
    window.fire('pagehide');
    await settle();
    real.stop();
    assert.equal(requests.length, 1);
    const body = requests[0].body;
    assert.deepEqual(body.npcHostility?.jesse_tran, { hostile: true, ko: false });
    assert.equal(body.npcHostility.tran, undefined, 'only the change goes up, not earlier calm NPCs already confirmed');

    // The new page: a fresh system restores what the server returned
    const fresh = initNPCHostileSystem();
    fresh.restoreHostility(body.npcHostility);
    assert.equal(fresh.isNPCHostile('jesse_tran'), true);
});
