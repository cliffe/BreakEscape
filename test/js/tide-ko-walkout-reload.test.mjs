// A KO the server kept whose globalVarOnKO never synced, then a reload: in a scenario with a talkClosed block the
// global is repaired before the game_loaded / room_entered repair mappings read it, so the body is not walked out
// (or back in). Real NPCManager, NPCEventDispatcher and npc-hostile.js over the rendered test_tide_run_out mappings.
// Run with: node test/js/tide-ko-walkout-reload.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';
import { renderScenario, npcsOf, root } from './helpers/mapping-sim.mjs';
import { engineModuleUrl } from './helpers/engine-module-url.mjs';
import { rubySync } from './helpers/ruby-preload.mjs';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.requestAnimationFrame = (f) => setTimeout(f, 0);
window.requestAnimationFrame = globalThis.requestAnimationFrame;
const anyConst = () => new Proxy(function () {}, { get: () => anyConst() });
globalThis.Phaser = new Proxy({ Math: { Distance: { Between: () => 0 }, Angle: { Between: () => 0 } } },
    { get: (t, k) => (k in t ? t[k] : anyConst()) });

const js = join(root, 'public/break_escape/js');
const load = (p) => import(pathToFileURL(join(js, p)).href);
const { default: NPCManager } = await load('systems/npc-manager.js');
const { default: NPCEventDispatcher } = await load('systems/npc-events.js');
let loads = 0; // a fresh npc-hostile.js per page load: its hostility record is module state
const hostileUrl = () => engineModuleUrl('systems/npc-hostile.js', { stubs: { 'systems/npc-sprites.js': 'export const getNPCDirection = () => "down";' },
    transform: (rel, src) => (rel === 'systems/npc-hostile.js' ? `${src}\n// load ${++loads}` : src) });

const skip = rubySync(['--version']).status !== 0 && 'ruby not found';
const { scenario, error } = skip ? {} : renderScenario('test_tide_run_out');
if (!skip) assert.ok(scenario, `test_tide_run_out renders: ${error}`);

const BODY = 'tro_ben';
const OTHER = 'tro_ann';

// One page load: the KO record restored, `<id>_down` still false, then the NPCs register and the repair event fires.
async function reload({ talkClosed, event, clear }) {
    const hostile = await import(hostileUrl());
    const dispatcher = new NPCEventDispatcher();
    const walks = [];
    const move = (how) => (id) => { walks.push([how, id]); };
    window.eventDispatcher = dispatcher;
    window.gameScenario = talkClosed ? { ...scenario, talkClosed: { whenGlobal: 'tide_deep_in' } } : scenario;
    window.gameState = { globalVariables: { ...scenario.globalVariables, tide_deep_in: true, tide_deep_clear: clear,
        [`${BODY}_fled`]: clear, [`${OTHER}_fled`]: clear } };
    window.npcBehaviorManager = { getBehavior: () => null, walkNPCIn: move('in'), walkNPCOut: move('out'),
        setNPCVisible: (id, v) => walks.push([v ? 'show' : 'hide', id]) };
    // game.js order: the hostile system and its restore first, then the NPCs load
    window.npcHostileSystem = hostile.initNPCHostileSystem();
    window.npcHostileSystem.restoreHostility({ [BODY]: { ko: true, hostile: false } });
    const manager = new NPCManager(dispatcher, { showBark() {} });
    window.npcManager = manager;
    for (const npc of npcsOf(scenario).filter((n) => [BODY, OTHER].includes(n.id))) {
        manager.registerNPC(structuredClone(npc));
    }
    dispatcher.emit(event.split(':')[0], {});
    if (event.includes(':')) dispatcher.emit(event, {});   // rooms.js: room_entered, then room_entered:<room>
    await new Promise((r) => setTimeout(r, 20));
    return { down: window.gameState.globalVariables[`${BODY}_down`], walks: walks.filter(([, id]) => id === BODY),
        others: walks.filter(([, id]) => id === OTHER) };
}

for (const event of ['game_loaded', 'room_entered:tro_hall']) {
    for (const [when, clear, how] of [['the creature up', false, 'out'], ['the creature cleared', true, 'in']]) {
        test(`talkClosed scenario, ${event}, ${when}: the knocked-out person is not moved or hidden`, { skip }, async () => {
            const r = await reload({ talkClosed: true, event, clear });
            assert.equal(r.down, true);
            assert.deepEqual(r.walks, []);
            assert.deepEqual(r.others, [[how, OTHER]], 'the repair mappings did run');
        });
        test(`no talkClosed block, ${event}, ${when}: unchanged, the global is left alone`, { skip }, async () => {
            const r = await reload({ talkClosed: false, event, clear });
            assert.equal(r.down, false);
            assert.deepEqual(r.walks, [[how, BODY]]);
        });
    }
}

test('game.js starts the hostile system and restores KOs before any NPC registers and before game_loaded', () => {
    const src = readFileSync(join(js, 'core/game.js'), 'utf8');
    const at = (s) => { const i = src.indexOf(s); assert.ok(i > 0, s); return i; };
    const init = at('window.npcHostileSystem = initNPCHostileSystem()');
    const restore = at('window.npcHostileSystem.restoreHostility(');
    assert.ok(init < restore);
    assert.ok(restore < at('window.npcLazyLoader.loadNPCsForRoom('));
    assert.ok(restore < at("window.eventDispatcher.emit('game_loaded'"));
});
