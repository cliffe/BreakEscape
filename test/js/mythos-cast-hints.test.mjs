// systems/mythos-cast.js, hints at locks (section 5 of tmp/handover/hack1/MYTHOS_HINTS.md): a tap or E on
// a locked object or door that is not a machine asks api.mythosHint; a people-only role at a networked
// lock gets the hint; machines and people cast as before; corner brackets go on the current room's
// locks only, never on a hidden or opened one; a second press while one is under way does nothing.
// Run with: node test/js/mythos-cast-hints.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { mythosTmp, thing } from './mythos-harness.mjs';

const { imp } = await mythosTmp();
const C = await imp('systems/mythos-cast.js');
const flush = () => new Promise((r) => setTimeout(r, 0));

/** The strength each glow was added with, kept on the thing. */
function glowing(o) {
    o.strengths = [];
    const add = o.postFX.addGlow;
    o.postFX.addGlow = (colour, strength, ...rest) => { o.strengths.push(strength); return add(colour, strength, ...rest); };
    return o;
}
const door = (room, props = {}) => glowing(thing(`door_${room}`, {}, {
    scenarioData: undefined,
    doorProperties: { locked: true, open: false, connectedRoom: room, lockType: 'key', ...props }
}));

/** A scene that only draws graphics, recording each one. */
function drawingScene() {
    const made = [];
    const scene = { add: { graphics: () => {
        const g = { lines: [], destroyed: false, depth: 0, colour: null, width: 0,
            clear() { this.lines = []; }, lineStyle(wide, colour) { this.width = wide; this.colour = colour; },
            lineBetween(...p) { this.lines.push(p); }, setDepth(d) { this.depth = d; }, destroy() { this.destroyed = true; } };
        made.push(g);
        return g;
    } } };
    return { scene, made, live: () => made.filter(g => !g.destroyed) };
}
const boxed = (o, left, top, width, height) => {
    o.box = { left, top, right: left + width, bottom: top + height };
    o.getBounds = () => o.box;
    return o;
};

function setup({ hints = true, uses = null, hold = false, scene = null } = {}) {
    const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/' });
    const w = dom.window;
    const s = { hints: [], reached: [], lines: [], opened: [] };
    const o = {
        pc: thing('pc1', { lockType: 'login', locked: true }),
        printer: thing('printer', { networkHost: 'ops-printer' }),
        reader: thing('reader', { networkHost: 'ops-reader', locked: true, lockType: 'rfid' }),
        safe: thing('safe', { locked: true, lockType: 'pin', name: 'Wall safe' }),
        opened: thing('cab', { locked: false, lockType: 'key' }),
        hiddenSafe: thing('safe2', { locked: true, lockType: 'key' }, { visible: false }),
        tucked: thing('box', { locked: true, lockType: 'key', hidden: true }),
        quiet: thing('quiet', { locked: true, lockType: 'key', mythosHint: false }),
        mug: thing('mug')
    };
    Object.values(o).forEach(glowing);
    const d = { shut: door('archive'), open: door('yard', { open: true }), unlocked: door('lobby', { locked: false }), gone: door('loft') };
    d.gone.visible = false;
    const far = glowing(thing('farsafe', { locked: true, lockType: 'key' }));
    const farDoor = door('vault');
    w.rooms = {
        office: { objects: { ...o }, doorSprites: Object.values(d) },
        hall: { objects: { far }, doorSprites: [farDoor] }
    };
    w.currentPlayerRoom = 'office';
    w.player = { x: 90, y: 100 };
    w.setInterval = (fn) => { s.tick = fn; return 1; };
    w.clearInterval = () => {};
    w.matchMedia = () => ({ matches: true });
    w.gameAlert = (text) => s.lines.push(text);
    w.soundManager = { play: () => {} };
    w.pcSessions = { has: () => false };
    let release = () => {};
    const api = {
        mythosConfig: () => ({ name: 'Mythos', cry: 'Mythos!', tokens: 900 }),
        mythosReach: async (id) => { s.reached.push(id); return { ok: true, footholdId: 'wifi' }; },
        mythosOpen: async (x) => { s.opened.push(x); },
        ...(uses ? { mythosUses: () => uses, mythosPersonLine: (key) => `person:${key}`, mythosPersonGlance: () => null } : {}),
        ...(hints ? {
            mythosHint: (t) => {
                s.hints.push(t);
                return hold ? new Promise((r) => { release = () => r({ status: 'bought' }); }) : Promise.resolve({ status: 'free' });
            }
        } : {})
    };
    const fx = { later: () => {}, showCry: () => () => {}, playSignal: async (sc, f, t, opts) => !opts.abort() };
    const cast = C.installMythosCast({ api, scene, w, doc: w.document, fx });
    const tap = (obj) => cast.handleTap({ objects: obj ? [obj] : [], inReach: () => true, walk: () => true });
    const tapDoor = (dr) => cast.tapAt({ objects: [], npcs: [], onPixels: (x) => x === dr, inReach: () => true, walk: () => true });
    return { w, s, cast, o, d, far, farDoor, tap, tapDoor, release: () => release() };
}

test('armed: locks of this room are outlined, machines keep their glow (no graphics: locks glow too); hidden, opened, opted-out, other rooms never', () => {
    const t = setup();
    t.cast.arm();
    assert.deepEqual(t.o.pc.strengths, [3]);
    assert.deepEqual(t.o.printer.strengths, [3]);
    assert.deepEqual(t.o.reader.strengths, [3], 'a networked reader is a machine to this role');
    assert.deepEqual(t.o.safe.strengths, [3]);
    assert.deepEqual(t.d.shut.strengths, [3]);
    for (const x of [t.o.opened, t.o.hiddenSafe, t.o.tucked, t.o.quiet, t.o.mug, t.d.open, t.d.unlocked, t.d.gone, t.far, t.farDoor]) {
        assert.equal(x.strengths.length, 0, x.scenarioData?.id || x.doorProperties.connectedRoom);
    }
    // Opened while armed: gone on the next tick
    t.o.safe.scenarioData.locked = false;
    t.d.shut.doorProperties.open = true;
    t.s.tick();
    assert.equal(t.o.safe.glows.length + t.d.shut.glows.length, 0);
    t.cast.disarm();
    assert.equal(t.o.pc.glows.length, 0);
});

test('with graphics, a hint lock gets four purple corner brackets, never a glow; they follow it and go', () => {
    const drawn = drawingScene();
    const t = setup({ scene: drawn.scene });
    for (const o of [...Object.values(t.o), ...Object.values(t.d)]) boxed(o, 500, 500, 10, 10);
    boxed(t.o.safe, 103, 203, 34, 18);
    t.o.safe.depth = 7;
    t.cast.arm();
    assert.equal(drawn.live().length, 2, 'the safe and the shut door, nothing else');
    assert.equal(t.o.safe.strengths.length + t.d.shut.strengths.length, 0);
    assert.deepEqual(t.o.pc.strengths, [3], 'a machine keeps its glow');
    const g = drawn.live().find(x => x.depth === 8);
    assert.equal(g.width, 2);
    assert.equal(g.colour, C.GLOW_COLOUR);
    // 3px outside 103,203..137,221 is 100,200..140,224: sides of 10 and 6
    assert.equal(g.lines.length, 8);
    assert.deepEqual(g.lines.slice(0, 2), [[100, 200, 110, 200], [100, 200, 100, 206]]);
    assert.deepEqual(g.lines.slice(-2), [[140, 224, 130, 224], [140, 224, 140, 218]]);
    boxed(t.o.safe, 203, 203, 34, 18);
    t.s.tick();
    assert.deepEqual(g.lines[0], [200, 200, 210, 200], 'followed the object');
    t.o.safe.scenarioData.locked = false;
    t.s.tick();
    assert.equal(g.destroyed, true, 'removed once opened');
    t.cast.disarm();
    assert.equal(drawn.live().length, 0, 'removed on disarm');
    t.cast.arm();
    t.cast.destroy();
    assert.equal(drawn.live().length, 0, 'removed on destroy');
});

test('a mission without hints: no outline on locks, and a lock tap says "nothing there" as before', () => {
    const t = setup({ hints: false });
    t.cast.arm();
    assert.equal(t.o.safe.strengths.length + t.d.shut.strengths.length, 0);
    assert.equal(t.tap(t.o.safe), true);
    assert.deepEqual(t.s.lines, ['Nothing there for Mythos to talk to.']);
    assert.equal(t.tapDoor(t.d.shut), false, 'a door tap goes on as today');
});

test('a tap on a locked object asks for a hint, then Mythos goes back in the hand', async () => {
    const t = setup();
    t.cast.arm();
    assert.equal(t.tap(t.o.safe), true);
    await flush();
    assert.equal(t.s.hints.length, 1);
    const h = t.s.hints[0];
    assert.deepEqual({ kind: h.kind, id: h.id, thing: h.thing }, { kind: 'object', id: 'safe', thing: 'the Wall safe' });
    assert.equal(h.here(), true);
    t.w.currentPlayerRoom = 'hall';
    assert.equal(h.here(), false, 'leaving the room ends it');
    assert.deepEqual(t.s.lines, []);
    await flush();
    assert.equal(t.cast.armed(), false);
});

test('a tap on something plain that is not locked still says "nothing there"', () => {
    const t = setup();
    t.cast.arm();
    t.tap(t.o.mug);
    t.tap(t.o.opened);
    assert.equal(t.s.hints.length, 0);
    assert.equal(t.s.lines.length, 2);
});

test('a tap on a locked door asks about the room behind it; open, unlocked or unseen doors go on as today', async () => {
    const t = setup();
    t.cast.arm();
    assert.equal(t.tapDoor(t.d.open), false);
    assert.equal(t.tapDoor(t.d.unlocked), false);
    assert.equal(t.tapDoor(t.d.gone), false);
    assert.equal(t.tapDoor(t.d.shut), true);
    await flush();
    assert.deepEqual(t.s.hints.map(h => [h.kind, h.id, h.thing]), [['door', 'archive', 'this door']]);
});

test('E on a locked door or lock asks for the hint; E on an open door is as before', async () => {
    const t = setup();
    t.cast.arm();
    assert.equal(t.cast.interact({ kind: 'door', target: t.d.open }, { inReach: () => false }), false);
    assert.equal(t.cast.interact({ kind: 'door', target: t.d.shut }, { inReach: () => false }), true);
    await flush();
    t.cast.arm();
    assert.equal(t.cast.interact({ kind: 'object', target: t.o.safe }, { inReach: () => false }), true);
    await flush();
    assert.deepEqual(t.s.hints.map(h => h.id), ['archive', 'safe']);
});

test('a second press while a hint is under way does nothing', async () => {
    const t = setup({ hold: true });
    t.cast.arm();
    t.tap(t.o.safe);
    await flush();
    assert.equal(t.tap(t.o.safe), true);
    assert.equal(t.tapDoor(t.d.shut), true);
    assert.equal(t.cast.interact({ kind: 'door', target: t.d.shut }, { inReach: () => true }), true);
    assert.equal(t.tap(t.o.pc), true, 'not even a machine');
    await flush();
    assert.equal(t.s.hints.length, 1);
    assert.deepEqual(t.s.reached, []);
    t.release();
    await flush();
    t.cast.arm();
    t.tap(t.o.safe);
    await flush();
    assert.equal(t.s.hints.length, 2, 'free to ask again after');
});

test('machines and networked readers cast as today for a role that works on machines', async () => {
    const t = setup();
    t.cast.arm();
    t.tap(t.o.pc);
    await flush();
    t.cast.arm();
    t.tap(t.o.reader);
    await flush();
    assert.deepEqual(t.s.reached, ['pc1', 'ops-reader']);
    assert.equal(t.s.hints.length, 0);
});

test('a people-only role: a networked lock gets the hint, a machine the usual line', async () => {
    const t = setup({ uses: ['people'] });
    t.cast.arm();
    assert.deepEqual(t.o.reader.strengths, [3], 'outlined as a lock');
    assert.equal(t.o.printer.strengths.length, 0);
    t.tap(t.o.printer);
    assert.deepEqual(t.s.lines, ['person:onlyPeople']);
    t.tap(t.o.reader);
    await flush();
    assert.deepEqual(t.s.hints.map(h => h.id), ['reader']);
    assert.deepEqual(t.s.reached, []);
    assert.deepEqual(t.s.lines, ['person:onlyPeople']);
    // A sign-in PC is a machine, never a lock hint
    t.cast.arm();
    t.tap(t.o.pc);
    assert.deepEqual(t.s.lines, ['person:onlyPeople', 'person:onlyPeople']);
});

test('a people-only role without hints: the networked lock says onlyPeople as before', () => {
    const t = setup({ uses: ['people'], hints: false });
    t.cast.arm();
    t.tap(t.o.reader);
    assert.deepEqual(t.s.lines, ['person:onlyPeople']);
});

test('only the lock kinds a hint speaks to are outlined; a tap on another kind still asks', async () => {
    const t = setup();
    const odd = glowing(thing('bio', { locked: true, lockType: 'biometric', name: 'Hand scanner' }));
    const bare = glowing(thing('plain', { locked: true, name: 'Plain box' }));
    const bioDoor = door('lab', { lockType: 'bluetooth' });
    t.w.rooms.office.objects.odd = odd;
    t.w.rooms.office.objects.bare = bare;
    t.w.rooms.office.doorSprites.push(bioDoor);
    t.cast.arm();
    assert.equal(odd.strengths.length + bioDoor.strengths.length, 0);
    assert.deepEqual(bare.strengths, [3], 'no lockType is a key lock');
    assert.equal(t.tap(odd), true);
    await flush();
    assert.deepEqual(t.s.hints.map(h => h.id), ['bio']);
});

test("the page's list of hint lock kinds matches the server's LOCK_KINDS", async () => {
    const { readFileSync } = await import('node:fs');
    const { fileURLToPath } = await import('node:url');
    const rb = readFileSync(fileURLToPath(new URL('../../app/models/break_escape/mythos_hints.rb', import.meta.url)), 'utf8');
    const body = rb.match(/LOCK_KINDS = \{([^}]*)\}/)[1];
    const server = [...body.matchAll(/'([a-z_]+)' =>/g)].map(m => m[1]).sort();
    assert.deepEqual([...C.HINT_LOCK_TYPES].sort(), server);
});

// A near miss is not on the thing's pixels, so handleTap passes it on and the tap's own pick reaches
// the ordinary use (game.js useObjectInReach, doors.js handleDoorInteraction), which asks takeUse.
test('a near miss that reaches the ordinary use asks instead of opening: PIN safe, locked door', async () => {
    const t = setup();
    t.cast.arm();
    t.cast.newTap();
    assert.equal(t.tap(null), false, 'the tap itself is on nothing');
    assert.equal(t.cast.takeUse(t.o.safe), true);
    await flush();
    t.cast.arm();
    t.cast.newTap();
    assert.equal(t.cast.takeUse(t.d.shut), true);
    await flush();
    assert.deepEqual(t.s.hints.map(h => [h.kind, h.id]), [['object', 'safe'], ['door', 'archive']]);
});

test('a near miss on a hint-off, opened or plain thing, or an open door, is used as today', () => {
    const t = setup();
    t.cast.arm();
    t.cast.newTap();
    for (const x of [t.o.quiet, t.o.opened, t.o.mug, t.d.open, t.d.unlocked]) assert.equal(t.cast.takeUse(x), false);
    assert.equal(t.s.hints.length, 0);
});

test('Mythos not ready: every use is as today', () => {
    const t = setup();
    t.cast.newTap();
    assert.equal(t.cast.takeUse(t.o.safe), false, 'not armed');
    t.cast.arm();
    assert.equal(t.cast.takeUse(t.o.safe), false, 'tapped before arming');
    const off = setup({ hints: false });
    off.cast.arm();
    off.cast.newTap();
    assert.equal(off.cast.takeUse(off.o.safe), false);
    assert.equal(off.cast.takeUse(off.d.shut), false);
    assert.equal(t.s.hints.length, 0);
});

test('both ordinary uses ask takeUse first', async () => {
    const { readFileSync } = await import('node:fs');
    const js = (f) => readFileSync(new URL(`../../public/break_escape/js/${f}`, import.meta.url), 'utf8');
    const door = js('systems/doors.js');
    const body = door.slice(door.indexOf('async function handleDoorInteraction('));
    assert.ok(body.indexOf('mythosCast?.takeUse?.(doorSprite)) return;') < body.indexOf('handleUnlock('));
    assert.match(js('core/game.js'), /function useObjectInReach\(obj\) \{.{0,200}?mythosCast\?\.takeUse\?\.\(obj\)\) return;/s);
});

test('a door is named by what the player has been shown, and two doors do not read the same', () => {
    const at = (dr, x, y) => Object.assign(dr, { x, y });
    const props = (more) => ({ roomId: 'office', direction: 'north', ...more });
    const a = at(door('archive', props()), 10, 0);
    const b = at(door('vault', props()), 90, 0);
    const c = at(door('store', props({ direction: 'east' })), 0, 0);
    const w = {
        discoveredRooms: new Set(['office']),
        rooms: { office: { doorSprites: [b, c, a] } },
        gameScenario: { rooms: { office: { name: 'Office' }, archive: { name: 'Archive' }, vault: { name: 'Vault' }, store: {} } }
    };
    // Rooms not yet seen are never named
    assert.equal(C.hintDoorLabel(a, w), 'the left-hand north door of the Office');
    assert.equal(C.hintDoorLabel(b, w), 'the right-hand north door of the Office');
    assert.equal(C.hintDoorLabel(c, w), 'the east door of the Office');
    w.discoveredRooms.add('archive');
    assert.equal(C.hintDoorLabel(a, w), 'the Archive door');
    // A sign is used as shown; one that two rooms share says which side it is on
    c.doorProperties.door_sign = 'The Store';
    assert.equal(C.hintDoorLabel(c, w), 'the Store door');
    c.doorProperties.door_sign = 'Staff only';
    w.gameScenario.rooms.store.door_sign = 'Staff only';
    w.gameScenario.rooms.vault.door_sign = 'Staff only';
    assert.equal(C.hintDoorLabel(c, w), 'the Staff only door off the Office');
});
