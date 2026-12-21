// A walk to a person that stops short (npcWalkStoppedShort in core/game.js): walk once to a stand on another
// side when one is reachable, else say so with a hint. game.js cannot be imported in node, so the real
// functions are cut out of the source text (as tap-pick-handler.test.mjs does) and run over a plain grid with
// the real npcStandPointAllSides; only the engine edges are stubs.
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isGone } from '../../public/break_escape/js/utils/phaser-alive.js';
import { npcStandPointAllSides } from '../../public/break_escape/js/systems/interaction-reach.js';
import { createPendingTapUse } from '../../public/break_escape/js/systems/tap-pick.js';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const src = readFileSync(join(js, 'core/game.js'), 'utf8');

function blockEnd(text, open) {
    let depth = 0;
    for (let i = open; i < text.length; i++) {
        const c = text[i], n = text[i + 1];
        if (c === '/' && n === '/') { i = text.indexOf('\n', i); continue; }
        if (c === '/' && n === '*') { i = text.indexOf('*/', i) + 1; continue; }
        if (c === '"' || c === "'") { for (i++; text[i] !== c; i++) if (text[i] === '\\') i++; continue; }
        if (c === '`') { for (i++; text[i] !== '`'; i++) if (text[i] === '\\') i++; continue; }
        if (c === '{') depth++;
        if (c === '}') { depth--; if (depth === 0) return i + 1; }
    }
    throw new Error('unbalanced block');
}
function fnSource(name) {
    const at = src.indexOf(`\nfunction ${name}(`);
    assert.ok(at >= 0, `game.js has function ${name}`);
    return src.slice(at + 1, blockEnd(src, src.indexOf('{', src.indexOf(')', at))));
}
const body = [
    'allNpcSprites', 'npcBesidePlayer', 'npcReachCentre', 'npcStandAllSides', 'npcWalkStoppedShort'].map(fnSource).concat([
    'let npcRetry = { used: false, stepAt: 0, sawMove: false, altUsed: false };',
    'return { npcWalkStoppedShort, setRetry: (r) => { npcRetry = r; }, getRetry: () => npcRetry };'
]).join('\n\n');
const NAMES = ['window', 'isGone', 'playerFeet', 'sameRoomFrom', 'wallClearFrom', 'inReachFrom', 'lineClearFromFeet',
    'movePlayerToPoint', 'pendingNpcTalk', 'npcStandPointAllSides', 'TILE_SIZE', 'INTERACTION_RANGE', 'ARRIVAL_THRESHOLD'];
const factory = new Function('deps', `const { ${NAMES.join(', ')} } = deps;\n${body}`);

const COLS = 60, ROWS = 60, STEP = 8;
// ben stands at (164,160); the player has stopped short south of him
function build({ blocked = [], others = [], feet = { x: 164, y: 300 }, hostile = false, otherRoom = false, real = false } = {}) {
    const grid = Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
    for (const [x0, y0, x1, y1] of blocked) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) grid[y][x] = 1;
    const ben = { npcId: 'ben', x: 164, y: 160, visible: true, active: true };
    const log = [];
    const win = {
        player: { x: feet.x, y: feet.y },
        rooms: { r1: { npcSprites: [ben, ...others] } },
        npcManager: { getNPC: () => ({ displayName: 'Ben Barman' }) },
        gameAlert: (m) => log.push(`alert:${m}`),
        npcHostileSystem: { isNPCHostile: () => hostile, isNPCKO: () => false },
        pathfindingManager: {
            worldGrid: grid, worldGridBounds: { minX: 0, minY: 0, cols: COLS, rows: ROWS, step: STEP },
            _npcBerthBoxes: () => [], findNearestWalkableStartCell: (x, y) => ({ x, y }), seatedCellKeys: () => new Set()
        }
    };
    const deps = {
        window: win, isGone, npcStandPointAllSides, TILE_SIZE: 32, INTERACTION_RANGE: 32, ARRIVAL_THRESHOLD: 8,
        playerFeet: (p) => ({ x: p.x, y: p.y }), sameRoomFrom: () => !otherRoom, wallClearFrom: () => true,
        inReachFrom: (c, n, margin = 12) => Math.hypot(c.x - n.x, c.y - n.y) <= 32 - margin,
        lineClearFromFeet: () => true,
        movePlayerToPoint: (x, y, o) => { log.push(`walk:${Math.round(x)},${Math.round(y)}`); win.lastOpts = o; },
        pendingNpcTalk: { arm: (n) => log.push(`arm:${n.npcId}`) }
    };
    // real: the genuine pending-tap record (tap-pick.js), its stopped-short callback wired to the cut-out function
    let api = null;
    if (real) {
        deps.pendingNpcTalk = createPendingTapUse({
            inReach: () => false, isMoving: () => false, use: (n) => log.push(`use:${n.npcId}`),
            alive: (n) => !!n && !isGone(n), feet: () => ({ x: win.player.x, y: win.player.y }),
            onStoppedShort: (n) => api.npcWalkStoppedShort(n)
        });
    }
    api = factory(deps);
    return { ben, log, win, pending: deps.pendingNpcTalk, ...api };
}
const BAR = [[5, 21, 40, 25]];          // a counter south of ben, open at col 41 and beyond
const SEALED = [[8, 8, 35, 35]];        // no cell in talk range of him can be reached
const walks = (log) => log.filter((l) => l.startsWith('walk:'));

test('reach hint: stopped short behind a counter, a stand on the other side is walked to once, then talk is armed', () => {
    const t = build({ blocked: BAR });
    t.npcWalkStoppedShort(t.ben);
    assert.equal(walks(t.log).length, 1, t.log.join());
    const [x, y] = walks(t.log)[0].slice(5).split(',').map(Number);
    assert.ok(y < 168, `north of the counter, not behind it: ${x},${y}`);
    assert.ok(Math.hypot(x - 164, y - 160) <= 32, 'in talk range of him');
    assert.deepEqual(t.log.filter((l) => l.startsWith('arm:')), ['arm:ben'], 'the talk is armed for the arrival');
    assert.ok(!t.log.some((l) => l.startsWith('alert:')), 'no "can\'t reach" line while a stand exists');
});

test('reach hint: no reachable stand keeps the plain line (no false "other side" hint), no walk', () => {
    const t = build({ blocked: SEALED });
    t.npcWalkStoppedShort(t.ben);
    assert.deepEqual(t.log, ["alert:Can't reach Ben Barman from here."]);
});

test('reach hint: someone in the way keeps its own line and takes no retry', () => {
    const t = build({ blocked: BAR, others: [{ npcId: 'guard', x: 170, y: 300, visible: true, active: true }] });
    t.npcWalkStoppedShort(t.ben);
    assert.deepEqual(t.log, ["alert:Someone's in the way."]);
});

test('reach hint: one retry per tap; a second stop short says the plain line', () => {
    const t = build({ blocked: BAR });
    t.npcWalkStoppedShort(t.ben);
    t.log.length = 0;
    t.npcWalkStoppedShort(t.ben);
    assert.equal(walks(t.log).length, 0, 'no second walk');
    assert.deepEqual(t.log, ["alert:Can't reach Ben Barman from here."]);
});

test('reach hint: walkTowardNpc starts every tap with the retry unspent', () => {
    assert.match(src, /npcRetry = \{ used: false, stepAt: 0, sawMove: false, altUsed: false \};\s*\n\s*window\.__npcTalkVia = null/);
});

test('reach hint: the real pending record: first walk stops short, the alt walk stops short too, no third walk, one message, nothing left armed', () => {
    const realNow = Date.now;
    let clock = 1000;
    Date.now = () => clock;
    try {
        const t = build({ blocked: BAR, real: true });
        t.pending.arm(t.ben, clock);               // the first walk's talk, as walkTowardNpc arms it
        clock += 500; t.pending.update(clock);     // it ended out of reach: the alt walk starts
        assert.equal(walks(t.log).length, 1, t.log.join());
        assert.ok(t.pending.get(), 'the talk is re-armed for the alt walk');
        assert.ok(!t.log.some((l) => l.startsWith('alert:')), 'no message while the alt walk is pending');
        clock += 500; t.pending.update(clock);     // the alt walk stopped short as well
        assert.equal(walks(t.log).length, 1, `no third walk: ${t.log.join()}`);
        assert.deepEqual(t.log.filter((l) => l.startsWith('alert:')), ["alert:Can't reach Ben Barman from here."]);
        assert.equal(t.pending.get(), null, 'the pending talk is not left armed');
        for (let i = 0; i < 5; i++) { clock += 500; t.pending.update(clock); }
        assert.equal(walks(t.log).length, 1, 'later updates start nothing');
        assert.equal(t.log.filter((l) => l.startsWith('alert:')).length, 1, 'the message shows once');
        assert.ok(!t.log.some((l) => l.startsWith('use:')), 'no talk opened');
    } finally { Date.now = realNow; }
});

test('reach hint: a hostile NPC gets the plain line and no walk', () => {
    const t = build({ blocked: BAR, hostile: true });
    t.npcWalkStoppedShort(t.ben);
    assert.equal(walks(t.log).length, 0, t.log.join());
    assert.deepEqual(t.log, ["alert:Can't reach Ben Barman from here."]);
});

test('reach hint: an NPC in another room gets the plain line and no walk', () => {
    const t = build({ blocked: BAR, otherRoom: true });
    t.npcWalkStoppedShort(t.ben);
    assert.equal(walks(t.log).length, 0, t.log.join());
    assert.deepEqual(t.log, ["alert:Can't reach Ben Barman from here."]);
});
