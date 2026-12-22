// m02 predeploy R1 (M1/M2): the player ends with ONE contractor pass whichever of the two is taken
// second and however Gary's came to them. Drives the RENDERED m02 scenario's eventMappings through the
// real NPCManager and a real event dispatcher: emits item_picked_up:id_badge as inventory.js does, runs
// the real apply-actions.js remove_item, and reads the tray. Gary's pass is added to the tray by the
// gift, theft and floor routes alike (each is an addToInventory ending in the same emit), so the three
// are one path here.
// Run with: node --test test/js/m02-lanyard-dedupe-real-path.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { renderScenario, npcsOf } from './helpers/mapping-sim.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const sys = join(here, '../../public/break_escape/js/systems');
const dir = mkdtempSync(join(tmpdir(), 'm02-lanyard-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
mkdirSync(join(dir, 'systems'), { recursive: true });
mkdirSync(join(dir, 'minigames'), { recursive: true });
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

writeFileSync(join(dir, 'systems', 'npc-los.js'), readFileSync(join(sys, 'npc-los.js'), 'utf8'));
writeFileSync(join(dir, 'systems', 'talk-busy.js'), readFileSync(join(sys, 'talk-busy.js'), 'utf8'));
writeFileSync(join(dir, 'systems', 'timed-text-hold.js'), readFileSync(join(sys, 'timed-text-hold.js'), 'utf8'));
writeFileSync(join(dir, 'minigames', 'phone-chat-speaker.js'), readFileSync(join(sys, '../minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(dir, 'systems', 'npc-manager.js'), readFileSync(join(sys, 'npc-manager.js'), 'utf8')
    .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'../minigames/phone-chat-speaker.js'"));
writeFileSync(join(dir, 'systems', 'apply-actions.js'), readFileSync(join(sys, 'apply-actions.js'), 'utf8')
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'../utils/escape-html.js'").join(`'${dataUrl('export const escapeHtml = (s) => String(s == null ? "" : s);')}'`)
    .split("'../utils/author-html.js'").join(`'${dataUrl('export const authorHtml = (s) => String(s == null ? "" : s);')}'`)
    .split("'../utils/conditional-text.js'").join(`'${dataUrl('export const resolveObjectField = (o, k) => o && o[k];')}'`)
    .split("'./global-writer.js'").join(`'${dataUrl('export function writeGlobal(){}')}'`)
    .split("'./social-intel.js'").join(`'${dataUrl('export function grantFact(){return{granted:false};} export function readyToastText(){return "";} export function readyToastTitle(){return "";}')}'`));

const hints = [];
const fetchCalls = [];
globalThis.window = { gameState: { globalVariables: {} }, breakEscapeConfig: { gameId: 42 }, showHint: undefined };
globalThis.document = { querySelector: () => ({ content: 'tok' }) };
globalThis.fetch = (url, opts) => { fetchCalls.push(JSON.parse(opts.body)); return Promise.resolve({ ok: true }); };
const real = { log: console.log, warn: console.warn, info: console.info, debug: console.debug };
const hush = () => { for (const k of Object.keys(real)) console[k] = () => {}; };
hush();
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'systems', 'npc-manager.js')).href);
await import(pathToFileURL(join(dir, 'systems', 'apply-actions.js')).href);   // sets window.applyActions

const { scenario, error } = renderScenario('m02_ransomed_trust');
const skip = error || false;

function dispatcher() {
    const l = new Map();
    return {
        on(n, cb) { l.set(n, [...(l.get(n) || []), cb]); },
        off() {},
        emit(n, d) { (l.get(n) || []).slice().forEach((cb) => cb(d)); }
    };
}

// Every NPC in the rendered scenario that carries an item_picked_up:id_badge mapping is registered,
// as the room loader does, so the pickup latches and the dedupe run together.
function world() {
    const d = dispatcher();
    const m = new NPCManager(d, null);
    for (const n of npcsOf(scenario)) {
        if (!(n.eventMappings || []).some((e) => e.eventPattern === 'item_picked_up:id_badge')) continue;
        m.npcs.set(n.id, { id: n.id, npcType: n.npcType || 'phone', currentKnot: 'start', displayName: n.displayName || n.id });
        m._setupEventMappings(n.id, n.eventMappings);
    }
    window.gameState.globalVariables = {};
    window.inventory = { items: [], };
    window.removeFromInventory = (it) => { const i = window.inventory.items.indexOf(it); if (i >= 0) window.inventory.items.splice(i, 1); };
    hints.length = 0; fetchCalls.length = 0;
    window.showHint = undefined;
    return {
        // What inventory.js does for a pickup: put it in the tray, then emit item_picked_up:<type>.
        pick(id, name) {
            const sd = { id, type: 'id_badge', name };
            window.inventory.items.push({ scenarioData: sd });
            d.emit('item_picked_up:id_badge', { itemType: 'id_badge', itemName: name, itemId: id, roomId: 'staff_room' });
        },
        held: () => window.inventory.items.map((i) => i.scenarioData.id),
        g: () => window.gameState.globalVariables
    };
}
const GARY = ['gary_contractor_lanyard', 'Spare Contractor Lanyard'];
const WRAPPED = ['contractor_lanyard', 'Wrapped Contractor Lanyard'];

test('wrapped taken after Gary\'s pass: the wrapped one is taken back, Gary\'s stays', { skip }, () => {
    const w = world();
    w.pick(...GARY);
    assert.equal(w.g().gary_lanyard_taken, true, 'Gary pickup latches');
    w.pick(...WRAPPED);
    assert.deepEqual(w.held(), ['gary_contractor_lanyard']);
    assert.equal(fetchCalls.filter((c) => c.action_type === 'remove').length, 1, 'one server remove');
    assert.equal(fetchCalls.find((c) => c.action_type === 'remove').item.id, 'contractor_lanyard');
    assert.equal(w.g().holds_contractor_pass, true);
    assert.notEqual(w.g().wrapped_lanyard_taken, true, 'the HaX pickup mapping did not run for the pass that vanished');
});

test('Gary\'s pass taken after the wrapped one (theft, floor after a KO, or the gift): Gary\'s is taken back', { skip }, () => {
    const w = world();
    w.pick(...WRAPPED);
    assert.equal(w.g().wrapped_lanyard_taken, true);
    w.pick(...GARY);
    assert.deepEqual(w.held(), ['contractor_lanyard']);
    assert.equal(fetchCalls.find((c) => c.action_type === 'remove').item.id, 'gary_contractor_lanyard');
    assert.equal(w.g().holds_contractor_pass, true);
});

test('either pass alone is kept, and the pickup globals still set', { skip }, () => {
    for (const [pass, id] of [[GARY, 'gary_contractor_lanyard'], [WRAPPED, 'contractor_lanyard']]) {
        const w = world();
        w.pick(...pass);
        assert.deepEqual(w.held(), [id]);
        assert.equal(fetchCalls.filter((c) => c.action_type === 'remove').length, 0);
        assert.equal(w.g().staff_lanyard_obtained, true);
        assert.equal(w.g().holds_contractor_pass, true);
    }
});

test('the agency lanyard is never touched', { skip }, () => {
    const w = world();
    w.pick(...GARY);
    w.pick('bank_staff_lanyard', 'Agency Lanyard');
    assert.deepEqual(w.held(), ['gary_contractor_lanyard', 'bank_staff_lanyard']);
});

test('the two latches are declared globals, and the dedupes are the last two mappings of closing_debrief_trigger', { skip }, () => {
    assert.equal(scenario.globalVariables.gary_lanyard_taken, false);
    assert.equal(scenario.globalVariables.wrapped_lanyard_taken, false);
    const ms = npcsOf(scenario).find((n) => n.id === 'closing_debrief_trigger').eventMappings;
    const removes = ms.map((m, i) => [m, i]).filter(([m]) => (m.actions || []).some((a) => a.type === 'remove_item'));
    assert.deepEqual(removes.map(([, i]) => i), [ms.length - 2, ms.length - 1]);
    assert.deepEqual(removes.map(([m]) => m.actions[0].item), ['contractor_lanyard', 'gary_contractor_lanyard']);
});
