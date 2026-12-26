// Shared by npc-needs-suspend-at-post and eh-lodge-tide-runners: a needs session in the open-room world, where
// ana carries an eventMappings list on the real NPCManager (copied with its imports rewritten) and the real
// NPCNeedsSystem is the controller. ben and cara carry nothing. manual(): walks wait for finish(id).
// A reload is a fresh session over save(). Moved out of npc-needs-suspend-at-post.test.mjs (TIDE-S5G).
import '../helpers/phaser-alive-fs.mjs';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';
import { NPCNeedsSystem, needsHoldGlobal } from '../../../public/break_escape/js/systems/npc-needs.js';
import { makeOpenRoomWorld, secs } from './needs-open-room-world.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const sysDir = join(here, '../../../public/break_escape/js/systems');
const dir = mkdtempSync(join(tmpdir(), 'npc-needs-hold-post-'));
writeFileSync(join(dir, 'npc-los.mjs'), readFileSync(join(sysDir, 'npc-los.js'), 'utf8'));
writeFileSync(join(dir, 'talk-busy.mjs'), readFileSync(join(sysDir, 'talk-busy.js'), 'utf8'));
writeFileSync(join(dir, 'timed-text-hold.mjs'), readFileSync(join(sysDir, 'timed-text-hold.js'), 'utf8'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'),
    readFileSync(join(sysDir, '../minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(dir, 'npc-manager.mjs'),
    readFileSync(join(sysDir, 'npc-manager.js'), 'utf8').replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
        .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'")
        .replace("'../utils/parse-literal.js'", JSON.stringify(new URL('../../../public/break_escape/js/utils/parse-literal.js', import.meta.url).href)));
globalThis.window = { gameState: { globalVariables: {} } };
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);
export const quiet = (fn) => { const s = [console.log, console.warn]; console.log = console.warn = () => {}; try { return fn(); } finally { [console.log, console.warn] = s; } };
export { NPCNeedsSystem, needsHoldGlobal, secs };

export function makeDispatcher() {
    const listeners = new Map();
    return {
        on(n, cb) { listeners.set(n, [...(listeners.get(n) || []), cb]); },
        off(n, cb) { listeners.set(n, (listeners.get(n) || []).filter(f => f !== cb)); },
        emit(n, d) { (listeners.get(n) || []).slice().forEach(cb => cb(d)); }
    };
}

/**
 * A session: ana carries `wiring` (ben and cara carry nothing). Hunger is urgent for ana (40 < 50) and the
 * snack machine is on, so she leaves for it. manual: walks wait for finish(id).
 */
export function session({ wiring, saved = { triggers: {}, globals: {} }, hunger } = {}) {
    const gs = { globalVariables: JSON.parse(JSON.stringify(saved.globals)) };
    window.gameState = gs;
    window.npcBehaviorManager = { goToAndStay() {} };
    const disp = makeDispatcher();
    const m = new NPCManager(disp, null);
    const npc = { id: 'ana', npcType: 'person', currentKnot: 'start', eventMappings: JSON.parse(JSON.stringify(wiring)) };
    m.npcs.set('ana', npc);
    quiet(() => m._setupEventMappings('ana', npc.eventMappings));
    m.restoreTriggeredEvents(JSON.parse(JSON.stringify(saved.triggers)));
    const w = makeOpenRoomWorld({ snackOff: false, ...(hunger ? { hunger } : {}) });
    w.world.getGlobal = name => gs.globalVariables[name];
    w.world.setGlobal = (name, v) => { gs.globalVariables[name] = v; };
    const status = {};
    w.world.npcStatus = id => status[id] || {};
    const pendingMove = {};
    let manual = false;
    const moveTo = w.world.moveTo;
    w.world.moveTo = (id, x, y, speed, opts) => {
        if (!manual) return moveTo(id, x, y, speed, opts);
        w.calls.moves.push({ id, x, y, moveId: opts.moveId });
        pendingMove[id] = { x, y, moveId: opts.moveId };
        return {};
    };
    const emit = w.world.emit;
    w.world.emit = (name, data) => { const r = emit(name, data); quiet(() => disp.emit(name, data)); return r; };
    const sys = w.start(NPCNeedsSystem);
    window.npcNeedsSystem = sys;
    const api = {
        m, sys, w, disp, status, gs,
        activate() { window.gameState = gs; window.npcNeedsSystem = sys; },
        manual(v = true) { manual = v; },
        say(name, value = true) { api.activate(); gs.globalVariables[name] = value; quiet(() => disp.emit(`global_variable_changed:${name}`, { name, value })); },
        event(name, data = {}) { api.activate(); quiet(() => disp.emit(name, data)); },
        /** The walk issued last for id arrives. */
        finish(id) {
            const p = pendingMove[id];
            assert.ok(p, `a walk is pending for ${id}`);
            delete pendingMove[id];
            w.pos[id].x = p.x; w.pos[id].y = p.y;
            sys.onArrived(id, 'needs', { x: p.x, y: p.y, moveId: p.moveId });
        },
        hasWalk: id => !!pendingMove[id],
        step(n = 1) { api.activate(); quiet(() => w.step(sys, n)); },
        st: id => sys.getState(id),
        held: id => sys.getState(id).scriptSuspended,
        saved: id => gs.globalVariables[needsHoldGlobal(id)] === true,
        evs: (id, from = 0) => sys.getLog().slice(from).filter(e => e.npc === id).map(e => e.ev),
        logLen: () => sys.getLog().length,
        save: () => ({ triggers: m.exportTriggeredEvents(), globals: JSON.parse(JSON.stringify(gs.globalVariables)) })
    };
    return api;
}

/** ana leaves her desk for the snack machine and is using it; walks from now on wait for finish(). */
export function awayAtMachine(a) {
    a.step(secs(3));
    const s = a.st('ana');
    assert.equal(s.atPost, false, 'away from her desk');
    assert.equal(s.mode, 'job');
    assert.equal(s.job?.targetId, 'snack_machine');
    a.manual();
}
