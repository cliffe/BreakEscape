// Stub world for the "NPCs open a closed room to reach a need source" tests (needsKnownRooms).
// Shaped like the lab's open plan: room `open_plan` holds three NPCs and a snack machine whose
// `offWhen` is the global `snack_off`; room `P2` holds a fridge (capacity 1) and does not exist
// until it is loaded. Built on makeWorld (needs-stub-world.mjs): moves complete at once.
//
// What the world adds to makeWorld, as createEngineWorld will (stage 2b):
//   roomIds(), knownRoomDoor(npcId, roomId), openRoomForNpc(door, npcId) -> handle, gridSeq().
// Handles stay `pending` until the test settles them on a named tick (w.settle / w.at), so the
// decision log stays deterministic. The fridge is reachable only once the door is open AND the
// grid has moved (w.bumpGrid) after it opened, as the live path grid is. A fake workstation
// listener turns npc_returned_post into `workstation_owner_returned:<id>`.
//
// Run order of a test: const w = makeOpenRoomWorld({...}); const sys = w.start(NPCNeedsSystem, opts);
// then w.step(sys, n) ticks n times, running scheduled actions (w.at(tick, fn)) first.
import { makeWorld } from './needs-stub-world.mjs';

export const OPEN_ROOM_SEED = 'open_room';
const TICKS_PER_S = 4;
export const secs = s => s * TICKS_PER_S;

const DOOR = { fromRoom: 'open_plan', roomId: 'P2', x: 300, y: 100 };
const DOOR_CELL = { x: 300, y: 132 };

export function makeOpenRoomWorld({
    hunger = { ana: 40, ben: 80, cara: 80 },       // initial hunger level per NPC (urgentAt is 50)
    knownRooms = { P2: ['hunger'] },               // needsKnownRooms on every NPC; null: absent
    snackOff = true,                               // the snack machine starts switched off
    p2Loaded = false,                              // P2's objects exist from the start (door still shut)
    doorAnswer = true,                             // false: knownRoomDoor answers null (locked, stepped, gated)
    loadOnOpen = true,                             // the handshake loads P2, as the live one does
    deferMin = 0.25,
    windupMs = 0,                                  // wind-up before an NPC leaves its post (live: 700)
    leash = {}                                     // { ana: { needsAvoidRooms: ['P2'] } }
} = {}) {
    const mk = (id, x) => ({
        pos: { x, y: 200 },
        room: 'open_plan',
        rec: {
            id, needsHome: `${id}_desk`, needsSpeed: 80, needsDeferMin: deferMin,
            needs: { hunger: { decayPerMin: 10, urgentAt: 50, initial: hunger[id] ?? 80, jitterPct: 0 } },
            ...(knownRooms ? { needsKnownRooms: JSON.parse(JSON.stringify(knownRooms)) } : {}),
            ...(leash[id] || {})
        }
    });
    const npcs = { ana: mk('ana', 100), ben: mk('ben', 140), cara: mk('cara', 180) };
    const objects = [
        { id: 'ana_desk', roomId: 'open_plan', x: 100, y: 168, pickable: false },
        { id: 'ben_desk', roomId: 'open_plan', x: 140, y: 168, pickable: false },
        { id: 'cara_desk', roomId: 'open_plan', x: 180, y: 168, pickable: false },
        { id: 'snack_machine', roomId: 'open_plan', x: 220, y: 60, pickable: false, offWhen: 'snack_off',
            affordance: { satisfies: 'hunger', restores: 30, useSeconds: 4 } },
        { id: 'p2_fridge', roomId: null, room: 'P2', x: 420, y: 100, pickable: false,
            affordance: { satisfies: 'hunger', restores: 80, useSeconds: 10, capacity: 1 } }
    ].map(o => ({ ...o, roomId: o.roomId === null ? null : o.roomId }));
    const w = makeWorld({ npcs, objects });
    const globals = { snack_off: !!snackOff };
    const loaded = new Set(['open_plan']);
    const door = { open: false, answer: !!doorAnswer, gridAtOpen: null };
    let grid = 0;
    let sysRef = null;
    const scheduled = [];
    const handles = [];
    const opens = [];                       // every openRoomForNpc call: { tick, npcId, roomId }
    const workstation = [];                 // fake listener: 'workstation_owner_returned:<id>', 'left:<id>'
    const approach = w.world.approachCell;

    w.world.approachCell = o => (o.id === 'p2_fridge' ? { x: 420, y: 132 } : approach(o));
    w.world.roomIds = () => [...loaded];
    w.world.globalHolds = cond => (typeof cond === 'string' ? !!globals[cond] : false);
    w.world.getGlobal = name => globals[name];
    w.world.reachable = (id, o) => {
        if (o.roomId === 'P2') return door.open && grid > door.gridAtOpen;
        return true;
    };
    w.world.knownRoomDoor = (npcId, roomId) => {
        if (roomId !== 'P2' || !door.answer || door.open) return null;
        return { ...DOOR, cell: { ...DOOR_CELL } };
    };
    w.world.openRoomForNpc = (d, npcId) => {
        const h = { state: 'pending', why: null, seqAtOpen: null, openedAt: null, npcId };
        handles.push(h);
        opens.push({ tick: sysRef.tickCount, npcId, roomId: d?.roomId });
        if (loadOnOpen) api.loadP2();
        return h;
    };
    w.world.gridSeq = () => grid;
    w.world.windupMs = () => windupMs;

    // Fake workstation listener
    const emit = w.world.emit;
    w.world.emit = (name, data) => {
        if (name.startsWith('npc_returned_post:')) workstation.push(`workstation_owner_returned:${name.split(':')[1]}`);
        if (name.startsWith('npc_left_post:')) workstation.push(`left:${name.split(':')[1]}`);
        return emit(name, data);
    };

    const api = {
        ...w, globals, door, handles, opens, workstation, scheduled,
        grid: () => grid,
        loaded: () => [...loaded],
        loadP2() {
            if (loaded.has('P2')) return;
            loaded.add('P2');
            for (const o of w.objs) if (o.room === 'P2') o.roomId = 'P2';
        },
        /** Settle a handle: 'opened' (door opens; the grid has not moved), or a refusal reason. */
        settle(h, result, why) {
            if (h.state !== 'pending') return;
            if (result === 'opened') {
                door.open = true;
                door.gridAtOpen = grid;
                h.state = 'opened';
                h.why = why || 'opened';
                h.seqAtOpen = grid;
                h.openedAt = sysRef.clockMs;
                if (loadOnOpen) api.loadP2();
            } else {
                h.state = 'refused';
                h.why = result;
            }
        },
        bumpGrid() { grid++; },
        setGlobal(sys, name, v) { globals[name] = v; sys.onGlobalChanged(name); },
        at(tick, fn) { scheduled.push({ tick, fn }); },
        start(System, opts = {}) {
            sysRef = new System(w.world, { seed: OPEN_ROOM_SEED, manualClock: true, ...opts });
            w.attach(sysRef);
            sysRef.registerAll();
            return sysRef;
        },
        /** Tick n times; scheduled actions for the coming tick run first. Asserts the mode/job invariant. */
        step(sys, n = 1) {
            for (let i = 0; i < n; i++) {
                const next = sys.tickCount + 1;
                for (const a of scheduled.filter(x => x.tick === next)) a.fn();
                sys.tick();
                for (const id of w.world.npcIds()) {
                    const st = sys.getState(id);
                    if (st.mode === 'job' && !st.job) throw new Error(`invariant: ${id} is in job mode with no job at tick ${sys.tickCount}`);
                }
            }
        },
        /** Tick until fn() is true, at most max ticks; returns the ticks used. */
        until(sys, fn, max = 4000) {
            let n = 0;
            while (!fn() && n < max) { api.step(sys, 1); n++; }
            return n;
        },
        log(sys, npc, ev) { return sys.getLog().filter(e => (!npc || e.npc === npc) && (!ev || e.ev === ev)); },
        events(sys, npc) { return sys.getLog().filter(e => !npc || e.npc === npc).map(e => e.ev); }
    };
    return api;
}
