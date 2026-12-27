// verdicts.knockouts "fight" on the real punch path (m08 case-board slice 1, R1 m4): the real deduction runtime
// and player-combat.js's checkForHits together. A punch at a calm suspect lands at once (hostile, npc_attacked, damage):
// no confirm, no first-punch warning, no verdict, no popup, no request. Without the key the same punch is held for the
// fight confirm. Run with: node test/js/deduction-knockouts-fight-combat.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { engineModuleUrl, STUB_KNOCKBACK, STUB_OVERHEAD, STUB_NPC_SPRITES } from './helpers/engine-module-url.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (p) => readFileSync(join(js, p), 'utf8');
const FIX = JSON.parse(readFileSync(join(here, 'fixtures/social_deduction/runtime-core.json'), 'utf8'));

const writerUrl = dataUrl(read('systems/global-writer.js'));
const evalUrl = dataUrl(read('systems/social-deduction.js'));
const stringsUrl = dataUrl(read('systems/deduction-strings.js'));
const idleUrl = dataUrl(read('systems/player-idle.js'));
const intelUrl = dataUrl(read('systems/social-intel.js').split("'./global-writer.js'").join(`'${writerUrl}'`));
const RT = await import(dataUrl(read('systems/deduction-runtime.js')
    .split("'./body-search.js'").join(`'${dataUrl(read('systems/body-search.js'))}'`)
    .split("'./social-deduction.js'").join(`'${evalUrl}'`)
    .split("'./deduction-strings.js'").join(`'${stringsUrl}'`)
    .split("'./player-idle.js'").join(`'${idleUrl}'`)
    .split("'./global-writer.js'").join(`'${writerUrl}'`)
    .split("'./social-intel.js'").join(`'${intelUrl}'`)));
const { default: Dispatcher } = await import(dataUrl(read('systems/npc-events.js')));

const emitted = [];
const dispatcher = new Dispatcher();
const origEmit = dispatcher.emit.bind(dispatcher);
dispatcher.emit = (type, data) => { emitted.push({ type, data }); return origEmit(type, data); };
const npcs = new Map([['ded_x', { id: 'ded_x' }], ['ded_y', { id: 'ded_y' }]]);
const toasts = [];
const confirms = [];
globalThis.document = { body: { appendChild() {} }, createElement: () => ({ attrs: {}, style: {}, textContent: '', setAttribute() {}, remove() {} }) };
globalThis.window = {
    eventDispatcher: dispatcher,
    gameState: { globalVariables: {}, unlockedRooms: [] },
    npcManager: { getNPC: (id) => npcs.get(id) || null },
    npcBehaviorManager: { getBehavior: () => null },
    gameAlert: (...a) => toasts.push(a),
    gameConfirm: (...a) => { confirms.push(a); return Promise.resolve(false); },
    MinigameFramework: { currentMinigame: null },
    addEventListener() {}, removeEventListener() {},
    stateSync: { nextClientTs: () => 1, applyServerWrites() {}, sync() {}, async syncConfirmed() { return true; } },
    async applyActions() {}
};
const { initNPCHostileSystem } = await import(engineModuleUrl('systems/npc-hostile.js', { stubs: { 'utils/constants.js': STUB_OVERHEAD, 'systems/npc-sprites.js': STUB_NPC_SPRITES } }));
const sys = initNPCHostileSystem();
window.npcHostileSystem = sys;
const { PlayerCombat } = await import(engineModuleUrl('systems/player-combat.js', { stubs: { 'utils/constants.js': STUB_OVERHEAD, 'utils/knockback.js': STUB_KNOCKBACK } }));

const quiet = (fn) => { const l = console.log; console.log = () => {}; try { return fn(); } finally { console.log = l; } };
const tick = () => new Promise((r) => setTimeout(r, 0));
const settle = async (n = 10) => { for (let i = 0; i < n; i++) await tick(); };
const clone = (v) => JSON.parse(JSON.stringify(v));

let damaged = [];
function punch(id) {
    window.player = { x: 0, y: 0, lastDirection: 'down', isAtlas: true };
    window.rooms = { hall: { npcSprites: [{ npcId: id, x: 10, y: -31, visible: true, body: {} }] } };
    damaged = [];
    const fake = {
        getCurrentModeConfig: () => ({ damage: 10 }),
        bodyOverlapsCone: () => true,
        nearestHostile: PlayerCombat.prototype.nearestHostile, stillInReach: PlayerCombat.prototype.stillInReach, classifyHits: PlayerCombat.prototype.classifyHits,
        applyDamage: (npcId, dmg) => { damaged.push(npcId); sys.damageNPC(npcId, dmg); },
        hitboxGraphics: null
    };
    quiet(() => PlayerCombat.prototype.checkForHits.call(fake));
}

function install(knockouts) {
    const scenario = clone({ social: FIX.social });
    Object.assign(scenario.social.deduction, { slots: [{ id: 'access', label: 'Access' }],
        verdicts: { allowed: ['report'], when: 'final', reveal: 'end', ...(knockouts === undefined ? {} : { knockouts }) } });
    window.gameScenario = scenario;
    const posts = [];
    const api = { async post(endpoint, body) { posts.push({ route: endpoint.split('/').pop(), body: clone(body) }); return { ok: true }; } };
    const rt = RT.installDeductionRuntime({ scenario, dispatcher, api, verdictLimitMs: 200 });
    return { rt, posts };
}
const reset = () => { emitted.length = 0; toasts.length = 0; confirms.length = 0; sys.setNPCHostile('ded_x', false); sys.setNPCHostile('ded_y', false); };

test('knockouts "fight": a punch at a calm suspect lands at once, with no confirm, no warning, no verdict, no request', async () => {
    reset();
    const t = install('fight');
    punch('ded_x');
    await settle();
    assert.deepEqual(damaged, ['ded_x'], 'the punch landed');
    assert.equal(sys.isNPCHostile('ded_x'), true);
    assert.ok(emitted.some((e) => e.type === 'npc_attacked:ded_x' && e.data.wasFriendly === true));
    assert.equal(confirms.length, 0, 'no fight confirm popup');
    assert.equal(toasts.length, 0, 'no first-punch warning');
    assert.equal(window.gameState.globalVariables['ded_kow:ded_x'], undefined);
    assert.equal(window.gameState.globalVariables['ded_pv:ded_x'], undefined, 'no pending verdict');
    assert.deepEqual(t.posts, [], 'no verdict, accuse or other request');
    assert.equal(t.rt.case.verdicts?.ded_x, undefined);
    // keep punching until the KO: still no verdict
    for (let i = 0; i < 12 && !sys.isNPCKO('ded_x'); i++) punch('ded_x');
    await settle();
    assert.equal(sys.isNPCKO('ded_x'), true, 'knocked out');
    assert.deepEqual(t.posts, [], 'a KO records no verdict');
    assert.equal(t.rt.case.verdicts?.ded_x, undefined);
    t.rt.uninstall();
});

test('no key: the same punch is held for the fight confirm (nothing lands until the player says Fight)', async () => {
    reset();
    sys.setNPCHostile('ded_y', false);
    const t = install(undefined);
    punch('ded_y');
    await settle();
    assert.deepEqual(damaged, [], 'held whole');
    assert.equal(confirms.length, 1, 'the fight confirm was asked');
    assert.equal(sys.isNPCHostile('ded_y'), false);
    t.rt.uninstall();
});
