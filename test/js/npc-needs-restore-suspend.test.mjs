// CA kit follow-up 11 (reworked after review R1, M1 + M2): a reload while a mapping held an NPC
// (needs: "suspend") holds it again. The saved state is the held flag itself, the engine-owned global
// needs_hold_<id> (a keyed globals delta), written by NPCNeedsSystem.control; nothing is inferred from the
// order a scenario lists its mappings in. Driven through the real path: the real NPCManager registers a
// scenario NPC's mappings on a dispatcher, events are emitted, the real NPCNeedsSystem is the controller,
// and a reload is a fresh manager and needs system over the saved triggers + globals.
// Run with: bin/test-js test/js/npc-needs-restore-suspend.test.mjs
import './helpers/phaser-alive-fs.mjs';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';
import { NPCNeedsSystem, needsHoldGlobal, createEngineWorld } from '../../public/break_escape/js/systems/npc-needs.js';
import { makeOpenRoomWorld } from './fixtures/needs-open-room-world.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const sysDir = join(here, '../../public/break_escape/js/systems');
const dir = mkdtempSync(join(tmpdir(), 'npc-needs-restore-'));
writeFileSync(join(dir, 'npc-los.mjs'), readFileSync(join(sysDir, 'npc-los.js'), 'utf8'));
writeFileSync(join(dir, 'talk-busy.mjs'), readFileSync(join(sysDir, 'talk-busy.js'), 'utf8'));
writeFileSync(join(dir, 'timed-text-hold.mjs'), readFileSync(join(sysDir, 'timed-text-hold.js'), 'utf8'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'),
    readFileSync(join(sysDir, '../minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(dir, 'npc-manager.mjs'),
    readFileSync(join(sysDir, 'npc-manager.js'), 'utf8').replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
        .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'")
        .replace("'../utils/parse-literal.js'", JSON.stringify(new URL('../../public/break_escape/js/utils/parse-literal.js', import.meta.url).href)));
import { mock } from 'node:test';
globalThis.window = { gameState: { globalVariables: {} } };
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);
const quiet = (fn) => { const s = [console.log, console.warn]; console.log = console.warn = () => {}; try { return fn(); } finally { [console.log, console.warn] = s; } };

// Julian (ca12_visitor_tailgater), mapping order as the scenario file has it: [0] kit_ca12_out suspend,
// [2] kit_ca12_done resume, [3] ca12d_desk_started suspend, [5] kit_defend_done resume. The story runs
// desk (3) -> defend_done (5) -> out (0) -> done (2).
const T = 'value === true';
const JULIAN = [
    { eventPattern: 'global_variable_changed:kit_ca12_out', condition: T, onceOnly: true, needs: 'suspend' },
    { eventPattern: 'global_variable_changed:kit_ca12_out', condition: `${T} && globalVars.kit_key_caught === true`, onceOnly: true, delayMs: 500, patrolOverride: { targetTile: { x: 7, y: 5.5 }, speed: 90 } },
    { eventPattern: 'global_variable_changed:kit_ca12_done', condition: T, onceOnly: true, needs: 'resume' },
    { eventPattern: 'global_variable_changed:ca12d_desk_started', condition: T, onceOnly: true, needs: 'suspend' },
    { eventPattern: 'global_variable_changed:ca12d_desk_started', condition: T, onceOnly: true, delayMs: 500, patrolOverride: { targetTile: { x: 6, y: 8 }, speed: 90 } },
    { eventPattern: 'global_variable_changed:kit_defend_done', condition: T, onceOnly: true, needs: 'resume' }
];
// Sofia (ca16_insider_risk): the suspend starts a walk; its only resume waits for the arrival plus 4 s.
const SOFIA = [
    { eventPattern: 'global_variable_changed:ca16_list_sofia', condition: T, onceOnly: true, needs: 'suspend', patrolOverride: { targetTile: { x: 17, y: 8 }, speed: 90 } },
    { eventPattern: 'npc_arrived:ben', condition: 'globalVars.ca16_list_sofia === true', onceOnly: true, delayMs: 4000, needs: 'resume' },
    { eventPattern: 'global_variable_changed:ca16_w1_done', condition: T, onceOnly: true, needs: 'resume' }
];
// A kit shell: suspended by `out`, resumed 2 s after the `_there` arrival, and by `done`.
const KIT = [
    { eventPattern: 'global_variable_changed:kit_x_out', condition: T, onceOnly: true, needs: 'suspend' },
    { eventPattern: 'global_variable_changed:kit_x_there', condition: T, onceOnly: true, delayMs: 2000, needs: 'resume' },
    { eventPattern: 'global_variable_changed:kit_x_done', condition: T, onceOnly: true, needs: 'resume' }
];
const NPCS = { ana: JULIAN, ben: SOFIA, cara: KIT };

function makeDispatcher() {
    const listeners = new Map();
    return {
        on(n, cb) { listeners.set(n, [...(listeners.get(n) || []), cb]); },
        off(n, cb) { listeners.set(n, (listeners.get(n) || []).filter(f => f !== cb)); },
        emit(n, d) { (listeners.get(n) || []).slice().forEach(cb => cb(d)); }
    };
}

/** A session: a real manager with the scenario NPCs, a real needs system, globals as the server holds them. */
function session(saved = { triggers: {}, globals: {} }) {
    const gs = { globalVariables: JSON.parse(JSON.stringify(saved.globals)) };
    window.gameState = gs;
    window.npcBehaviorManager = { goToAndStay() {} };
    const disp = makeDispatcher();
    const m = new NPCManager(disp, null);
    for (const [id, maps] of Object.entries(NPCS)) {
        const npc = { id, npcType: 'person', currentKnot: 'start', eventMappings: JSON.parse(JSON.stringify(maps)) };
        m.npcs.set(id, npc);
        quiet(() => m._setupEventMappings(id, npc.eventMappings));
    }
    m.restoreTriggeredEvents(JSON.parse(JSON.stringify(saved.triggers)));
    const w = makeOpenRoomWorld();
    w.world.getGlobal = name => gs.globalVariables[name];
    w.world.setGlobal = (name, v) => { gs.globalVariables[name] = v; };
    const sys = w.start(NPCNeedsSystem);
    window.npcNeedsSystem = sys;
    return {
        m, sys, disp,
        /** Make this session the live one again (a later session replaced the window globals). */
        activate() { window.gameState = gs; window.npcNeedsSystem = sys; },
        say(name, value = true) { this.activate(); gs.globalVariables[name] = value; quiet(() => disp.emit(`global_variable_changed:${name}`, { name, value })); },
        arrive(id) { this.activate(); quiet(() => disp.emit(`npc_arrived:${id}`, { owner: 'walk' })); },
        held: id => sys.getState(id).scriptSuspended,
        /** What state-sync would have on the server: fired triggers and the globals. */
        save: () => ({ triggers: m.exportTriggeredEvents(), globals: JSON.parse(JSON.stringify(gs.globalVariables)) })
    };
}
const reload = (s) => session(s.save());

test('ca12 mid-desk reload: Julian holds again', () => {
    const a = session();
    a.say('ca12d_desk_started');
    assert.equal(a.held('ana'), true);
    const b = reload(a);
    assert.equal(b.held('ana'), true);
    assert.equal(b.held('ben'), false, 'only the held NPC');
});

test('ca12 after the desk (defend_done resumed him): free', () => {
    const a = session();
    a.say('ca12d_desk_started');
    a.say('kit_defend_done');
    assert.equal(a.held('ana'), false);
    assert.equal(reload(a).held('ana'), false);
});

test('ca12 step-away (desk -> defend_done -> out): a reload holds him again (review M1)', () => {
    const a = session();
    a.say('ca12d_desk_started');
    a.say('kit_defend_done');
    a.say('kit_ca12_out');
    assert.equal(a.held('ana'), true);
    const saved = a.save();
    // the order-inference this replaced: the last fired mapping in file order is [5] resume
    const fired = Object.keys(saved.triggers).filter(k => k.startsWith('ana:needs') || k.startsWith('ana:global')).map(k => Number(k.split(':').pop()));
    assert.ok(fired.includes(5) && fired.includes(0), 'the fixture reproduces the file-order trap');
    assert.equal(session(saved).held('ana'), true);
});

test('ca12 after kit_ca12_done: free', () => {
    const a = session();
    a.say('ca12d_desk_started'); a.say('kit_defend_done'); a.say('kit_ca12_out'); a.say('kit_ca12_done');
    assert.equal(a.held('ana'), false);
    assert.equal(reload(a).held('ana'), false);
});

test('ca12 reloads in a row keep the hold until the resume; each load logs "restored"', () => {
    const a = session();
    a.say('ca12d_desk_started');
    const b = reload(a), c = reload(b);
    assert.equal(c.held('ana'), true);
    assert.ok(c.sys.getLog().some(e => e.npc === 'ana' && e.ev === 'suspended' && e.reason === 'restored'), 'logged as restored');
    assert.ok(!a.sys.getLog().some(e => e.reason === 'restored'), 'a live suspend is logged as mapping');
    c.say('kit_defend_done');
    assert.equal(reload(c).held('ana'), false);
});

test('ca16 Sofia: a reload during her walk to the copier leaves her free (review M2)', () => {
    const a = session();
    a.say('ca16_list_sofia');
    assert.equal(a.held('ben'), true, 'held live during the walk');
    assert.notEqual(a.save().globals[needsHoldGlobal('ben')], true, 'a walking suspend is not saved as held');
    assert.equal(reload(a).held('ben'), false);
});

test('ca16 Sofia: a reload in the 4 s after she arrives (resume pending) leaves her free', () => {
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        const a = session();
        a.say('ca16_list_sofia');
        a.arrive('ben');                                    // the delayed resume is scheduled
        assert.equal(a.held('ben'), true, 'still held live until the 4 s are up');
        assert.equal(reload(a).held('ben'), false, 'a reload now drops the timer, so the hold must not be saved');
        a.activate();
        quiet(() => mock.timers.tick(4000));
        assert.equal(a.held('ben'), false, 'the live resume ran');
    } finally { mock.timers.reset(); }
});

test('kit _there resume: a reload inside its delay leaves him free; a reload before it keeps the hold', () => {
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        const a = session();
        a.say('kit_x_out');
        assert.equal(reload(a).held('cara'), true, 'out, no resume pending yet: held');
        a.say('kit_x_there');                                // resume scheduled, 2 s
        assert.equal(a.held('cara'), true);
        assert.equal(reload(a).held('cara'), false, 'resume pending at save: not saved as held');
        a.activate();
        quiet(() => mock.timers.tick(2000));
        assert.equal(a.held('cara'), false);
        assert.equal(a.save().globals[needsHoldGlobal('cara')], false);
    } finally { mock.timers.reset(); }
});

test('nothing fired: free; the held flag is one boolean per NPC, written only on change', () => {
    const a = session();
    assert.equal(a.held('ana'), false);
    assert.deepEqual(Object.keys(a.save().globals), []);
    a.say('ca12d_desk_started');
    assert.equal(a.save().globals[needsHoldGlobal('ana')], true);
    a.say('kit_defend_done');
    assert.equal(a.save().globals[needsHoldGlobal('ana')], false);
});

test('createEngineWorld (real): getGlobal/setGlobal round-trip the saved flag', () => {
    window.gameState = { globalVariables: {} };
    const world = createEngineWorld();
    assert.equal(typeof world.getGlobal, 'function');
    assert.equal(world.restoredNeedsControl, undefined, 'the order-based hook is gone');
    world.setGlobal(needsHoldGlobal('ana'), true);
    assert.equal(world.getGlobal(needsHoldGlobal('ana')), true);
    assert.equal(window.gameState.globalVariables.needs_hold_ana, true);
});
