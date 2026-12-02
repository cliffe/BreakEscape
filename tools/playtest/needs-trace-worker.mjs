// One run of one world against one copy of npc-needs.js, writing its trace to a FILE as JSON
// lines (stdout would hit Node's 1 MB maxBuffer on a multi-MB trace). Spawned by
// needs-trace-diff.mjs, one process per world and per copy, so module state cannot leak.
//   node tools/playtest/needs-trace-worker.mjs --module <npc-needs.js> --world <name> --out <file>
// The trace: every world call the system makes (moves, cancels, emits, globals) tagged with the
// tick, getState() for every NPC every 40 ticks, and the decision log at the end.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const fx = f => pathToFileURL(path.join(here, '../../test/js/fixtures', f)).href;

export const WORLDS = [
    'sims-6-default', 'sims-6-legacy', 'sims-30-default', 'sims-30-legacy',
    'copier', 'chat', 'work', 'open-plan', 'visits'
];
const SAMPLE_EVERY = 40;
const TICKS_PER_MIN = 240;

function arg(name) {
    const i = process.argv.indexOf(`--${name}`);
    return i > 0 ? process.argv[i + 1] : null;
}

/** NPCNeedsSystem subclass that records every call it makes on the world, and samples state. */
function tracedClass(Base, out) {
    return class Traced extends Base {
        constructor(world, opts) {
            super(world, opts);
            const rec = (k, d) => out.push(JSON.stringify({ k, t: this.tickCount, ...d }));
            const wrap = (name, fn) => {
                const orig = world[name];
                if (typeof orig !== 'function') return;
                world[name] = (...a) => { rec(name, fn(...a)); return orig.apply(world, a); };
            };
            wrap('moveTo', (id, x, y, speed, o = {}) => ({ id, x, y, speed, o }));
            wrap('cancelMove', id => ({ id }));
            wrap('emit', (name, data) => ({ name, data }));
            wrap('setGlobal', (name, v) => ({ name, v }));
            wrap('pickUp', (n, i) => ({ n, i }));
            wrap('consumeHeld', (n, i) => ({ n, i }));
            wrap('dropHeld', (n, i) => ({ n, i }));
            this._out = out;
        }
        tick() {
            super.tick();
            if (this.tickCount % SAMPLE_EVERY === 0) {
                for (const id of [...this.world.npcIds()].sort()) {
                    this._out.push(JSON.stringify({ k: 'state', t: this.tickCount, id, s: this.getState(id) }));
                }
            }
        }
    };
}

const simsScript = (sys, w, minutes) => {
    const at = (tick, fn) => { while (sys.tickCount < tick) sys.tick(); fn(); };
    at(360, () => { w.loadRoom(sys, 'kitchen'); w.loadRoom(sys, 'lounge'); });
    at(450, () => w.drop('parcel', 'post', 200, 200));
    at(470, () => w.drop('player_mugs', 'dirty_mugs', 150, 230));
    while (sys.tickCount < minutes * TICKS_PER_MIN) sys.tick();
};

async function run(world, Base, requiredGlobalsHold, out) {
    const T = tracedClass(Base, out);
    const sims = await import(fx('needs-sims-world.mjs'));
    const LEGACY = { tickCache: false, selectBackoff: false };
    let sys;
    if (world.startsWith('sims-')) {
        const [, min, kind] = world.split('-');
        ({ sys } = sims.runSimsDay(T, { minutes: Number(min), opts: kind === 'legacy' ? LEGACY : {} }));
    } else if (world === 'copier') {
        const w = sims.makeSimsWorld();
        sims.addCopierBeat(w);
        sys = new T(w.world, { seed: sims.SIMS_SEED, manualClock: true });
        w.attach(sys); sys.registerAll();
        simsScript(sys, w, 12);
    } else if (world === 'chat') {
        // a 30 s (120 tick) player chat started on tick 300 with an NPC mid-use, and on tick 520
        // with one mid-walk; the NPC is picked by state, which is itself part of the trace
        const w = sims.makeSimsWorld();
        sys = new T(w.world, { seed: sims.SIMS_SEED, manualClock: true });
        w.attach(sys); sys.registerAll();
        const pick = phase => {
            const ids = [...w.world.npcIds()].sort();
            return ids.find(id => sys.getState(id)?.job?.phase === phase) || ids.find(id => sys.getState(id)?.job) || ids[0];
        };
        const at = (tick, fn) => { while (sys.tickCount < tick) sys.tick(); fn(); };
        let chatNpc = null;
        const mid = (tick, phase) => {
            at(tick, () => { chatNpc = pick(phase); out.push(JSON.stringify({ k: 'chat', t: tick, npc: chatNpc, on: true })); w.setChat(chatNpc); });
            at(tick + 120, () => { out.push(JSON.stringify({ k: 'chat', t: tick + 120, npc: chatNpc, on: false })); w.setChat(null); });
        };
        at(200, () => { w.loadRoom(sys, 'kitchen'); w.loadRoom(sys, 'lounge'); });
        mid(300, 'using');
        mid(520, 'goto_target');
        at(5 * TICKS_PER_MIN, () => {});
    } else if (world === 'work') {
        const ww = await import(fx('needs-work-world.mjs'));
        const r = ww.workWorld({ System: T, requiredGlobalsHold, globals: { share_down: true } });
        sys = r.sys;
        sys.registerAll();
        const at = (tick, fn) => { while (sys.tickCount < tick) sys.tick(); fn(); };
        at(600, () => r.set('share_down', false));
        at(900, () => r.set('dana_pc_off', true));
        at(1200, () => r.set('dana_pc_off', false));
        at(1400, () => r.set('printer_jammed', true));
        at(1700, () => r.set('printer_jammed', false));
        at(1900, () => r.set('share_down', true));
        at(2100, () => r.set('share_down', false));
        while (sys.tickCount < 10 * TICKS_PER_MIN) sys.tick();
    } else if (world === 'visits') {
        // stage 2a-1 fix round (review m4): visits through the generic arrival and dwell, a holdVisit
        // on one, and a visit_dropped (the NPC becomes unavailable mid-walk). The work world has no
        // visits, so a slip in these paths would not diff there.
        const ww = await import(fx('needs-work-world.mjs'));
        const dana = ww.dana();
        const npcs = { dana: { pos: { x: 100, y: 100 }, rec: dana }, omar: { pos: { x: 400, y: 100 }, rec: { id: 'omar' } } };
        const r = ww.workWorld({ System: T, requiredGlobalsHold, npcs });
        sys = r.sys;
        r.w.world.cellBeside = id => (id === 'omar' ? { x: 432, y: 100 } : null);
        sys.registerAll();
        const at = (tick, fn) => { while (sys.tickCount < tick) sys.tick(); fn(); };
        const note = (tick, what) => out.push(JSON.stringify({ k: 'script', t: tick, what }));
        at(200, () => { note(200, 'check'); sys.enqueueVisit('dana', { kind: 'check', at: { objectId: 'office_printer' }, useSeconds: 4 }); });
        at(500, () => { note(500, 'visit+hold'); sys.enqueueVisit('dana', { kind: 'workaround', at: { npcId: 'omar' }, useSeconds: 6 }); });
        // hold the visit once it is dwelling (the result is part of the trace)
        let held = false;
        while (sys.tickCount < 900 && !held) {
            sys.tick();
            if (sys.getState('dana').job?.phase === 'using' && sys.getState('dana').visiting) { held = true; note(sys.tickCount, `hold=${sys.holdVisit('dana', 3000)}`); }
        }
        at(1000, () => { note(1000, 'visit, then unavailable'); sys.enqueueVisit('dana', { kind: 'check', at: { objectId: 'office_printer' }, useSeconds: 4 }); });
        at(1004, () => { note(1004, 'unavailable'); sys.isAvailable = id => id !== 'dana'; });
        at(1100, () => { note(1100, 'available'); sys.isAvailable = () => true; });
        at(1300, () => { sys.enqueueVisit('dana', { kind: 'visit', at: { npcId: 'omar' }, useSeconds: 2 }); });
        while (sys.tickCount < 6 * TICKS_PER_MIN) sys.tick();
    } else if (world === 'open-plan') {
        // stage 2a-1: feature OFF (no needsKnownRooms). The snack machine is switched off at tick
        // 100, so base and branch must both park with no_source and never ask for a door.
        const ow = await import(fx('needs-open-room-world.mjs'));
        const w = ow.makeOpenRoomWorld({ knownRooms: null, snackOff: false });
        sys = w.start(T);
        w.at(100, () => w.setGlobal(sys, 'snack_off', true));
        w.step(sys, 30 * TICKS_PER_MIN);
    } else {
        throw new Error(`unknown world ${world}`);
    }
    for (const e of sys.getLog()) out.push(JSON.stringify({ k: 'log', e }));
}

async function main() {
    const mod = arg('module'), world = arg('world'), outFile = arg('out');
    if (!mod || !world || !outFile) { console.error('usage: --module <path> --world <name> --out <file>'); process.exit(64); }
    const m = await import(pathToFileURL(path.resolve(mod)).href);
    const out = [];
    await run(world, m.NPCNeedsSystem, m.requiredGlobalsHold, out);
    fs.writeFileSync(outFile, out.join('\n') + '\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    main().catch(e => { console.error(e); process.exit(1); });
}
