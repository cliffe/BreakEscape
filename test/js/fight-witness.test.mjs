// Seen fight (systems/fight-witness.js): one charge per fight, a shot outside a fight, who counts as a witness
// (KO, asleep, member, creature, hostile, target, closed and open doors through the real npc-sight-occlusion grid),
// the finale, no config, and the first-time line. Run with: node test/js/fight-witness.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'fight-witness-'));
mkdirSync(join(dir, 'systems'));
mkdirSync(join(dir, 'utils'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
for (const f of ['systems/fight-witness.js', 'systems/npc-sight-occlusion.js', 'utils/phaser-alive.js']) {
    writeFileSync(join(dir, f), readFileSync(join(root, f), 'utf8'));
}
globalThis.window = {};
const { WitnessTracker, watchers, installFightWitness, FIGHT_GAP_MS } = await import(join(dir, 'systems/fight-witness.js'));
const { SightOcclusion } = await import(join(dir, 'systems/npc-sight-occlusion.js'));

// ---- the tracker (pure) ------------------------------------------------------------------------------------
function tracker() {
    const t = new WitnessTracker({ charge: () => { t.charges += 1; } });
    t.charges = 0;
    return t;
}

test('one charge per fight, however many ticks and shots', () => {
    const t = tracker();
    for (let ms = 0; ms <= 6000; ms += 500) t.tick(ms, { engaged: true, witnesses: 2 });
    t.shot(3000, { witnesses: 2 });
    t.shot(4000, { witnesses: 1 });
    assert.equal(t.charges, 1);
});

test('a fight seen only later counts once, at the moment it is seen', () => {
    const t = tracker();
    t.tick(0, { engaged: true, witnesses: 0 });
    t.tick(500, { engaged: true, witnesses: 0 });
    assert.equal(t.charges, 0);
    t.tick(1000, { engaged: true, witnesses: 1 });
    t.tick(1500, { engaged: true, witnesses: 1 });
    assert.equal(t.charges, 1);
});

test('retreat and return inside the gap is the same fight; after the gap it is a new one', () => {
    const t = tracker();
    for (let ms = 0; ms <= 4000; ms += 500) t.tick(ms, { engaged: true, witnesses: 1 });
    t.tick(4500, { engaged: false, witnesses: 1 }); // stepped out
    t.tick(4000 + FIGHT_GAP_MS - 1, { engaged: true, witnesses: 1 });
    assert.equal(t.charges, 1, 'back within the gap');
    const last = 4000 + FIGHT_GAP_MS - 1;
    t.tick(last + FIGHT_GAP_MS + 1, { engaged: true, witnesses: 1 });
    assert.equal(t.charges, 2, 'a new fight after a quiet gap');
});

test('a shot outside a fight: seen counts, unseen does not; a fight the shot starts is the same fight', () => {
    const t = tracker();
    t.shot(0, { witnesses: 0 });
    assert.equal(t.charges, 0);
    t.shot(20000, { witnesses: 1 });
    assert.equal(t.charges, 1);
    t.tick(20500, { engaged: true, witnesses: 1 }); // the target turned and fights back
    assert.equal(t.charges, 1);
    t.shot(40000, { witnesses: 1 });
    assert.equal(t.charges, 2, 'a later shot outside any fight');
});

test('a tide-creature shot never counts', () => {
    const t = tracker();
    t.shot(0, { witnesses: 3, creature: true });
    assert.equal(t.charges, 0);
    assert.equal(t.episode, null);
});

test('watchers: dedupes, skips excluded, needs a clear line when a sight helper exists', () => {
    const sprites = [{ npcId: 'a', x: 1, y: 1 }, { npcId: 'a', x: 1, y: 1 }, { npcId: 'b', x: 2, y: 2 }, { npcId: 'c', x: 3, y: 3 }, {}];
    const sight = { isClearBetween: (p) => p.x !== 3 };
    const feet = (n) => ({ x: n.x, y: n.y });
    assert.deepEqual(watchers(sprites, { from: { x: 0, y: 0 }, sight, feet, exclude: (n) => n.npcId === 'b' }), ['a']);
    assert.deepEqual(watchers(sprites, { from: { x: 0, y: 0 }, feet }), ['a', 'b', 'c']);
});

// ---- the browser install, against the real sight grid -------------------------------------------------------
// Yard (0..320) and shed (320..640), joined by a gap in row 3 (y 96..128), with a door sprite in the gap.
function wallLayer(holes) {
    const data = [];
    for (let y = 0; y < 6; y++) {
        data.push([]);
        for (let x = 0; x < 10; x++) {
            const wall = y < 2 || y === 5 || x === 0 || x === 9;
            data[y].push({ index: wall && !holes.some(([a, b]) => a === x && b === y) ? 1 : -1 });
        }
    }
    return { layer: { data } };
}
const room = (x, holes, extra = {}) => ({ position: { x, y: 0 }, map: { width: 10, height: 6, tileWidth: 32, tileHeight: 32 },
    wallsLayers: [wallLayer(holes)], objects: {}, doorSprites: [], collisionBodies: [], npcSprites: [], ...extra });
const npc = (npcId, x, y, roomId) => ({ npcId, x, y, roomId, visible: true, active: true, body: { center: { x, y } } });

function world({ witness = { source: 'seen_fight', line: 'Someone saw that.' }, bar = true } = {}) {
    const door = { texture: { key: 'door_side' }, x: 288, y: 96, width: 32, height: 32, displayWidth: 32, displayHeight: 32,
        originX: 0, originY: 0, active: true, body: { enable: true, x: 288, y: 96, width: 32, height: 32 } };
    const yard = room(0, [[9, 3]], { doorSprites: [door] });
    const shed = room(320, [[0, 3]]);
    const s = {
        hostile: new Set(), ko: new Set(), held: new Set(), records: {}, sent: [], alerts: [], timers: 0, cleared: 0,
        clock: 0, finale: false, hook: null, door
    };
    yard.npcSprites = [npc('brawler', 200, 112, 'yard'), npc('clerk', 120, 150, 'yard')];
    shed.npcSprites = [npc('watcher', 420, 112, 'shed')];
    window.rooms = { yard, shed };
    window.currentPlayerRoom = 'yard';
    window.player = { x: 100, y: 112, body: { center: { x: 100, y: 112 } } };
    window.npcSightOcclusion = new SightOcclusion();
    window.npcHostileSystem = {
        isNPCHostile: (id) => s.hostile.has(id), isNPCKO: (id) => s.ko.has(id), isNPCWakeHeld: (id) => s.held.has(id)
    };
    window.npcManager = { getNPC: (id) => s.records[id] || { id }, isHiddenByMapping: () => false };
    window.deductionRuntime = { inFinale: () => s.finale };
    window.gameScenario = { doom: witness ? { witness } : {}, social: { deduction: { suspects: ['suspect'] } } };
    window.doomBar = bar ? {
        addSource: (src) => { s.sent.push(src); return true; },
        onSourceAnswer: (src, fn) => { s.hook = [src, fn]; return () => { s.hook = null; }; }
    } : undefined;
    delete window.fightWitness;
    const h = installFightWitness({
        now: () => s.clock, setInterval: () => { s.timers += 1; return 7; }, clearInterval: () => { s.cleared += 1; },
        alert: (t) => s.alerts.push(t)
    });
    return { s, h, yard, shed };
}
// A fresh grid: the real one revalidates a room at most every VALIDATE_MS
const doorOpen = (s, open) => { s.door.body.enable = !open; window.npcSightOcclusion = new SightOcclusion(); };

test('no witness key, or no doom bar: null, no timer, no handle', () => {
    for (const opts of [{ witness: null }, { witness: { line: 'x' } }, { bar: false }]) {
        const { s, h } = world(opts);
        assert.equal(h, null);
        assert.equal(s.timers, 0);
        assert.equal(window.fightWitness, undefined);
    }
});

test('a seen fight charges once over many polls and shots, with two attackers', () => {
    const { s, h, yard } = world();
    yard.npcSprites.push(npc('brawler2', 220, 140, 'yard'));
    s.hostile.add('brawler').add('brawler2');
    for (let i = 0; i < 10; i++) { s.clock += 500; h.poll(); h.shot(yard.npcSprites[0]); }
    assert.deepEqual(s.sent, ['seen_fight']);
    assert.equal(s.timers, 1);
    h.uninstall();
    assert.equal(s.cleared, 1);
    assert.equal(s.hook, null);
});

test('no fight, no charge; a fight nobody sees, no charge', () => {
    const { s, h } = world();
    h.poll();
    assert.deepEqual(s.sent, []);
    s.hostile.add('brawler');
    s.ko.add('clerk');
    h.poll();
    assert.deepEqual(s.sent, [], 'the closed door hides the shed and the clerk is down');
});

test('witness filters: KO, asleep, member, creature and hostile people never see; the target never sees its own shot', () => {
    const { s, h } = world();
    assert.deepEqual(h.witnessIds(), ['brawler', 'clerk'], 'a calm brawler is a bystander too');
    s.hostile.add('brawler');
    assert.deepEqual(h.witnessIds(), ['clerk']);
    s.ko.add('clerk');
    assert.deepEqual(h.witnessIds(), []);
    s.ko.clear(); s.held.add('clerk');
    assert.deepEqual(h.witnessIds(), []);
    s.held.clear(); window.gameScenario.social.deduction.suspects = ['clerk'];
    assert.deepEqual(h.witnessIds(), []);
    window.gameScenario.social.deduction.suspects = []; s.records.clerk = { tideCreature: true };
    assert.deepEqual(h.witnessIds(), []);
    delete s.records.clerk; s.hostile.add('clerk');
    assert.deepEqual(h.witnessIds(), []);
    s.hostile.clear();
    assert.deepEqual(h.witnessIds('clerk'), ['brawler']);
    assert.deepEqual(h.witnessIds('brawler'), ['clerk'], 'the target never counts');
});

test('a closed door hides the next room; an open door lets its people see', () => {
    const { s, h } = world();
    s.ko.add('clerk');
    s.hostile.add('brawler');
    assert.deepEqual(h.witnessIds(), []);
    doorOpen(s, true);
    assert.deepEqual(h.witnessIds(), ['watcher']);
    h.poll();
    assert.deepEqual(s.sent, ['seen_fight']);
});

test('a hostile person in the next room is not this fight; a creature fight is not a fight', () => {
    const { s, h, shed } = world();
    shed.npcSprites.push(npc('brawler2', 500, 140, 'shed'));
    s.hostile.add('brawler2');
    h.poll();
    assert.deepEqual(s.sent, []);
    s.hostile.add('brawler');
    s.records.brawler = { tideCreature: true };
    h.poll();
    assert.deepEqual(s.sent, []);
    assert.equal(h.shot(window.rooms.yard.npcSprites[0]), false);
    assert.deepEqual(s.sent, []);
});

test('a shot outside a fight that is seen charges; a second one later charges again', () => {
    const { s, h, yard } = world();
    assert.equal(h.shot(yard.npcSprites[0]), true);
    s.clock += FIGHT_GAP_MS + 1;
    assert.equal(h.shot(yard.npcSprites[0]), true);
    assert.deepEqual(s.sent, ['seen_fight', 'seen_fight']);
});

test('nothing runs once the finale has begun', () => {
    const { s, h, yard } = world();
    s.finale = true;
    s.hostile.add('brawler');
    h.poll();
    h.shot(yard.npcSprites[0]);
    assert.deepEqual(s.sent, []);
});

test('the line shows only when the server applied the first charge (count 1); never again, after a reload too', () => {
    const { s } = world();
    const [src, fn] = s.hook;
    assert.equal(src, 'seen_fight');
    fn({ applied: false, reason: 'finale' });
    fn({ applied: true });
    assert.deepEqual(s.alerts, []);
    fn({ applied: true, count: 1 });
    assert.deepEqual(s.alerts, ['Someone saw that.']);
    fn({ applied: true, count: 2 });
    assert.equal(s.alerts.length, 1);
    const reloaded = world();
    reloaded.s.hook[1]({ applied: true, count: 2 });
    assert.deepEqual(reloaded.s.alerts, []);
});
