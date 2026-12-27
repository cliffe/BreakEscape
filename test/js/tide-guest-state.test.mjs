// scenarios/test_tide_guest: Mrs Penrose's quay record and her foyer record are never both there. The talk-down sends
// the quay record inside; the foyer record walks in only once npc_left:tg_penrose says it has gone. The scenario is
// rendered by the validator's ERB path and its eventMappings are replayed here: globals, recorded visibility, walkIn,
// walkOut (recorded hidden at the start; npc_left when the test ends the walk) and a reload, which drops the walk.
// A delayMs mapping is replayed at once.
// Run with: node test/js/tide-guest-state.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { renderScenario, holds } from './helpers/mapping-sim.mjs';

globalThis.window = {};
await import(join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js/utils/global-condition.js'));

const rendered = renderScenario('test_tide_guest');
assert.ok(rendered.scenario, rendered.error);
const scenario = rendered.scenario;
const npcIn = (room, id) => scenario.rooms[room].npcs.find((n) => n.id === id);
const handler = npcIn('tg_foyer', 'tg_handler');
const quay = npcIn('tg_quay', 'tg_penrose');
const inside = npcIn('tg_foyer', 'tg_penrose_in');

/** A game: what a save keeps (globals, recorded visibility) and one page load on top (rooms, the walk). */
function game() {
    const globals = structuredClone(scenario.globalVariables);
    const vis = new Map();
    const loaded = new Set();
    let leaving = false;
    const log = { walkIns: 0 };
    const shown = (npc) => vis.get(npc.id) ?? npc.behavior?.initiallyHidden !== true;
    function set(key, value) {
        if (globals[key] === value) return;
        globals[key] = value;
        fire(`global_variable_changed:${key}`, { name: key, value });
    }
    function fire(pattern, data = {}) {
        const npcs = [handler, ...(loaded.has('tg_quay') ? [quay] : []), ...(loaded.has('tg_foyer') ? [inside] : [])];
        for (const npc of npcs) {
            for (const m of npc.eventMappings) {
                if (m.eventPattern !== pattern || !holds(m.condition, { data, globals })) continue;
                if (m.setVisible !== undefined) vis.set(npc.id, m.setVisible);
                if (m.walkIn && !shown(npc)) { vis.set(npc.id, true); log.walkIns++; }
                if (m.walkOut && shown(npc)) { vis.set(npc.id, false); leaving = true; }
                for (const [k, v] of Object.entries(m.setGlobal || {})) set(k, v);
            }
        }
    }
    const g = {
        globals, log, set,
        enter(room) { loaded.add(room); fire(`room_entered:${room}`); },
        /** The quay record's walk ends, as npc-walk.js hideAndHome reports it. */
        endWalk() { if (!leaving) return; leaving = false; fire('npc_left:tg_penrose', { npcId: 'tg_penrose' }); },
        reload() { loaded.clear(); leaving = false; loaded.add('tg_foyer'); fire('game_loaded'); },
        onQuay: () => shown(quay),
        inFoyer: () => shown(inside),
        walking: () => leaving
    };
    g.enter('tg_foyer');
    return g;
}
/** Warned, on the quay with her, then talked down. */
function talkedDown() {
    const g = game();
    g.set('tg_guest_warned', true);
    g.enter('tg_quay');
    assert.deepEqual([g.onQuay(), g.inFoyer()], [true, false]);
    g.set('tg_guest_safe', true);
    return g;
}

test('safe alone does not bring her in: the foyer record waits for npc_left', () => {
    const g = talkedDown();
    assert.deepEqual([g.walking(), g.inFoyer(), g.globals.tg_guest_indoors, g.log.walkIns], [true, false, false, 0]);
    g.endWalk();
    assert.deepEqual([g.onQuay(), g.inFoyer(), g.globals.tg_guest_indoors, g.log.walkIns], [false, true, true, 1]);
});

test('running into the foyer ahead of her brings no second copy', () => {
    const g = talkedDown();
    g.enter('tg_foyer');
    assert.deepEqual([g.walking(), g.inFoyer()], [true, false]);
    g.endWalk();
    assert.deepEqual([g.inFoyer(), g.log.walkIns], [true, 1]);
});

test('a reload mid-walk ends with exactly one copy, and stays so', () => {
    const g = talkedDown();
    for (let i = 0; i < 2; i++) {
        g.reload();
        g.enter('tg_quay');
        g.enter('tg_foyer');
        assert.deepEqual([g.onQuay(), g.inFoyer(), g.walking(), g.log.walkIns], [false, true, false, 1], `reload ${i + 1}`);
    }
});

test('walking off for any other reason does not bring her in', () => {
    for (const key of ['tg_guest_left', 'tg_guest_cost']) {
        const g = game();
        g.set('tg_guest_warned', true);
        g.enter('tg_quay');
        g.set(key, true);
        g.endWalk();
        assert.deepEqual([g.onQuay(), g.inFoyer(), g.globals.tg_guest_indoors], [false, false, false], key);
    }
});
