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
const { WitnessTracker, watchers, installFightWitness, FIGHT_GAP_MS, WITNESS_RANGE, ENGAGE_RANGE } = await import(join(dir, 'systems/fight-witness.js'));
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

function world({ witness = { source: 'seen_fight', line: 'Someone saw that.' }, bar = true, told = false } = {}) {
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
    window.gameState = { globalVariables: told ? { doom_witness_told: true } : {} };
    delete window.playerInFight;
    delete window.playerIsKnockedOut;
    delete window.roomDormancy;
    window.gameScenario = { doom: witness ? { witness } : {}, social: { deduction: { suspects: ['suspect'] } } };
    window.doomBar = bar ? {
        addSource: (src) => { s.sent.push(src); return true; },
        onSourceAnswer: (src, fn) => { s.hook = [src, fn]; return () => { s.hook = null; }; },
        saveGlobal: (name, value) => { window.gameState.globalVariables[name] = value; }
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

test('the line shows on the first applied answer, once, and is recorded; refusals never show it', () => {
    const { s } = world();
    const [src, fn] = s.hook;
    assert.equal(src, 'seen_fight');
    for (const reason of ['finale', 'used', 'unknown']) fn({ applied: false, reason });
    assert.deepEqual(s.alerts, []);
    assert.equal(window.gameState.globalVariables.doom_witness_told, undefined);
    fn({ applied: true });
    assert.deepEqual(s.alerts, ['Someone saw that.']);
    assert.equal(window.gameState.globalVariables.doom_witness_told, true);
    fn({ applied: true });
    fn({ applied: false, reason: 'done' });
    assert.equal(s.alerts.length, 1);
});

test('first answer dropped then re-sent: done shows the line', () => {
    const { s } = world();
    s.hook[1]({ applied: false, reason: 'done' });
    assert.deepEqual(s.alerts, ['Someone saw that.']);
});

test('reload with the global set: no line again', () => {
    const { s } = world({ told: true });
    s.hook[1]({ applied: true });
    s.hook[1]({ applied: false, reason: 'done' });
    assert.deepEqual(s.alerts, []);
});

test('first answer lost for good: the line shows when the second charge is answered', () => {
    const { s, h, yard } = world();
    h.shot(yard.npcSprites[0]); // the answer never arrives
    const reloaded = world(); // nothing to re-send, the global unset
    reloaded.s.clock += FIGHT_GAP_MS + 1;
    assert.equal(reloaded.h.shot(reloaded.yard.npcSprites[0]), true);
    reloaded.s.hook[1]({ applied: true });
    assert.deepEqual(reloaded.s.alerts, ['Someone saw that.']);
});

test('a knocked-out or asleep hostile alone is not a fight', () => {
    for (const down of ['ko', 'held']) {
        const { s, h } = world();
        s.hostile.add('brawler');
        s[down].add('brawler');
        assert.ok(h.witnessIds().includes('clerk'), 'someone is there to see');
        h.poll();
        assert.equal(h.tracker.episode, null, down);
        assert.deepEqual(s.sent, [], down);
    }
});

test('a hidden or invisible bystander is not a witness', () => {
    const { s, h, yard } = world();
    s.hostile.add('brawler');
    window.npcManager.isHiddenByMapping = (id) => id === 'clerk';
    assert.deepEqual(h.witnessIds(), []);
    window.npcManager.isHiddenByMapping = () => false;
    yard.npcSprites[1].visible = false;
    assert.deepEqual(h.witnessIds(), []);
    h.poll();
    assert.deepEqual(s.sent, []);
});

test('people in a dormant preview room are not witnesses', () => {
    const { s, h } = world();
    s.ko.add('clerk');
    s.hostile.add('brawler');
    doorOpen(s, true);
    window.roomDormancy = { isAwake: (r) => r !== 'shed' };
    assert.deepEqual(h.witnessIds(), []);
    h.poll();
    assert.deepEqual(s.sent, []);
    window.roomDormancy = { isAwake: () => true };
    assert.deepEqual(h.witnessIds(), ['watcher']);
});

test('a witness must be within WITNESS_RANGE of the player', () => {
    assert.equal(WITNESS_RANGE, 320);
    const { s, h, yard } = world();
    s.hostile.add('brawler');
    const clerk = yard.npcSprites[1];
    window.npcSightOcclusion = { isClearBetween: () => true };
    clerk.body.center = { x: 100 + WITNESS_RANGE, y: 112 };
    assert.ok(h.witnessIds().includes('clerk'));
    clerk.body.center = { x: 101 + WITNESS_RANGE, y: 112 };
    assert.ok(!h.witnessIds().includes('clerk'));
});

test('an idle hostile is no fight; without playerInFight the hostile alone is one', () => {
    const { s, h } = world();
    s.hostile.add('brawler');
    window.playerInFight = () => false;
    h.poll();
    assert.equal(h.tracker.episode, null);
    assert.deepEqual(s.sent, []);
    delete window.playerInFight;
    h.poll();
    assert.deepEqual(s.sent, ['seen_fight']);
});

test('an attacker in the doorway, listed in the other room, is a fight', () => {
    const { s, h, yard, shed } = world();
    window.npcManager.getNPC = (id) => ({ id, roomId: id === 'brawler' ? 'shed' : 'yard' });
    shed.npcSprites.push(yard.npcSprites.shift());
    s.hostile.add('brawler');
    window.playerInFight = () => true;
    h.poll();
    assert.deepEqual(s.sent, ['seen_fight']);
});

test('an attacker who follows the player next door keeps the same fight going', () => {
    const { s, h, yard } = world();
    s.hostile.add('brawler');
    window.playerInFight = () => true;
    h.poll();
    const brawler = yard.npcSprites[0]; // stays in the yard's list
    window.currentPlayerRoom = 'shed';
    window.player.body.center = { x: 500, y: 112 };
    brawler.body.center = { x: 470, y: 112 };
    for (let i = 0; i < 30; i++) { s.clock += 500; h.poll(); }
    window.currentPlayerRoom = 'yard';
    window.player.body.center = { x: 100, y: 112 };
    brawler.body.center = { x: 130, y: 112 };
    h.poll();
    assert.deepEqual(s.sent, ['seen_fight']);
});

test('a hostile person beyond ENGAGE_RANGE is not the fight', () => {
    const { s, h, yard } = world();
    s.hostile.add('brawler');
    window.playerInFight = () => true;
    yard.npcSprites[0].body.center = { x: 101 + ENGAGE_RANGE, y: 112 };
    h.poll();
    assert.equal(h.tracker.episode, null);
});

test('chased out of range: the fight does not end before the gap', () => {
    const { s, h } = world();
    s.hostile.add('brawler');
    let fighting = true;
    window.playerInFight = () => fighting;
    h.poll();
    fighting = false;
    for (let i = 0; i < 10; i++) { s.clock += 500; h.poll(); }
    fighting = true;
    s.clock = FIGHT_GAP_MS;
    h.poll();
    assert.deepEqual(s.sent, ['seen_fight']);
});

test('no polls while the player is knocked out', () => {
    const { s, h } = world();
    s.hostile.add('brawler');
    window.playerIsKnockedOut = () => true;
    h.poll();
    assert.equal(h.tracker.episode, null);
    assert.deepEqual(s.sent, []);
});

test('reload mid-fight: told, a fight begun within the gap is already charged; a later one charges', () => {
    const { s, h } = world({ told: true });
    s.hostile.add('brawler');
    s.clock = FIGHT_GAP_MS;
    h.poll();
    s.clock += 500;
    h.poll();
    assert.deepEqual(s.sent, []);
    s.clock += FIGHT_GAP_MS + 1;
    h.poll();
    assert.deepEqual(s.sent, ['seen_fight']);
});

test('not told: a fight just after a load charges', () => {
    const { s, h } = world();
    s.hostile.add('brawler');
    h.poll();
    assert.deepEqual(s.sent, ['seen_fight']);
});

test('witnesses are not worked out again once the fight is charged, and the search stops at the first', () => {
    const { s, h } = world();
    s.hostile.add('brawler');
    let looks = 0;
    window.npcSightOcclusion = { isClearBetween: () => { looks += 1; return true; } };
    h.poll();
    assert.equal(looks, 1, 'two could see; one look is enough');
    h.poll();
    h.shot(window.rooms.yard.npcSprites[0]);
    assert.equal(looks, 1);
});

// R1 m7: the engine drops an old watcher before the opt-in test, so it cannot outlive its scenario
test('game.js uninstalls any old watcher, then installs only for a doom bar with doom.witness', () => {
    const game = readFileSync(join(root, 'core/game.js'), 'utf8');
    const off = game.indexOf('window.fightWitness?.uninstall?.()');
    const gate = game.indexOf('if (doomBar && gameScenario?.doom?.witness)');
    assert.ok(off > 0 && gate > off);
    assert.match(game.slice(gate, gate + 250), /import\('\.\.\/systems\/fight-witness\.js'\)\.then\(\(m\) => m\.installFightWitness\(\)\)/);
});
