// scripts/generate_dungeon_graph.rb draws NPC habits (ACCESS_MODEL_SLICE_9_1_PLAN.md, 7.3): a
// "sticky note" edge from the room of a writesDown owner's sign-in PC to the account, an
// "unlocked screen" edge from a never or sometimes owner's PC room to the PC where the server
// would allow a claim, "same password" and "shared with" edges for a reused password, and
// "clue" edges for a backed guessable one.
// Run with: node test/js/dungeon-graph-habits.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

function graph(scenario) {
    const dir = mkdtempSync(join(tmpdir(), 'graph-habits-'));
    try {
        writeFileSync(join(dir, 'scenario.json.erb'), JSON.stringify(scenario));
        const r = rubySync([join(root, 'scripts/generate_dungeon_graph.rb'), join(dir, 'scenario.json.erb')],
            { encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
        assert.equal(r.status, 0, r.stderr);
        const g = JSON.parse(readFileSync(join(dir, 'dungeon_graph.json'), 'utf8'));
        return { nodes: Object.fromEntries(g.nodes.map(n => [n.id, n])), edges: g.edges };
    } finally {
        rmSync(dir, { recursive: true, force: true });
    }
}
const labelled = (g, label) => g.edges.filter(e => (e.label || '').startsWith(label));
const edge = (g, from, to, label) => g.edges.some(e => e.from === from && e.to === to && (label === undefined || e.label === label));

const needs = { coffee: { decayPerMin: 30, urgentAt: 40 } };
const person = (id, extra = {}) => ({ id, displayName: id, npcType: 'person', needs, creds: { username: id, password: `${id}-Pw-9` }, ...extra });
const loginPc = (id, extra = {}) => ({ id, type: 'pc', name: id, locked: true, lockType: 'login', ...extra });
function scenario(rooms, extra = {}) {
    return { scenario_brief: 'habits graph fixture', startRoom: Object.keys(rooms)[0], rooms, ...extra };
}
const room = (objects, npcs, extra = {}) => ({ type: 'room_office', connections: {}, objects, npcs, ...extra });

test('writesDown: a sticky note edge from the PC room to the account, none from the PC itself', () => {
    const g = graph(scenario({ office: room([loginPc('omar_pc', { owner: 'omar' })], [person('omar', { needsHome: 'omar_pc', habits: { writesDown: true } })]) }));
    assert.ok(edge(g, 'office', 'signin_omar', 'sticky note at omar_pc'), JSON.stringify(g.edges));
    assert.ok(!g.edges.some(e => e.from === 'lock_omar_pc' && e.to === 'signin_omar'));
});

test('locksScreen: unlocked screen at never, (roll) at sometimes, none where the screen always locks or no claim', () => {
    const g = graph(scenario({
        office: room([
            loginPc('dana_pc', { owner: 'dana' }), loginPc('lena_pc', { owner: 'lena' }), loginPc('ian_pc', { owner: 'ian' }), loginPc('kai_pc', { owner: 'kai', policy: 'instant' }),
            loginPc('priya_pc', { owner: 'priya', locksScreenOnLeave: true }), loginPc('tom_pc', { owner: 'tom' })
        ], [
            person('dana', { needsHome: 'dana_pc', awareness: 'low' }),
            person('lena', { needsHome: 'lena_pc', awareness: 'medium' }),
            person('ian', { needsHome: 'ian_pc', awareness: 'high' }),
            person('kai', { needsHome: 'kai_pc', awareness: 'low' }),
            person('priya', { needsHome: 'priya_pc', awareness: 'low' }),
            { ...person('tom', { needsHome: 'tom_pc', awareness: 'low' }), needs: undefined }
        ])
    }, { policies: { instant: { autoLockMin: 0 } } }));
    assert.ok(edge(g, 'office', 'lock_dana_pc', 'unlocked screen'), JSON.stringify(labelled(g, 'unlocked')));
    assert.ok(edge(g, 'office', 'lock_lena_pc', 'unlocked screen (roll)'));
    for (const pc of ['ian_pc', 'kai_pc', 'priya_pc', 'tom_pc']) {
        assert.ok(!labelled(g, 'unlocked screen').some(e => e.to === `lock_${pc}`), pc);
    }
});

test('reused: same password from a lock, shared with from another account', () => {
    const tom = person('tom', { needsHome: 'tom_pc', habits: { password: 'reused' } });
    tom.creds.password = 'Locker-Pw-1';
    const sam = person('sam');
    sam.creds.password = 'Locker-Pw-1';
    const g = graph(scenario({ office: room([loginPc('tom_pc'),
        { id: 'tom_locker', type: 'safe', name: 'Locker', locked: true, lockType: 'password', requires: 'Locker-Pw-1' }], [tom, sam]) }));
    assert.ok(edge(g, 'lock_tom_locker', 'signin_tom', 'same password'), JSON.stringify(g.edges));
    assert.ok(edge(g, 'signin_sam', 'signin_tom', 'shared with sam'));
});

test('guessable: clue edges from each source and the pattern clue when backed, none when not', () => {
    const mei = (photoText) => {
        const npc = person('mei', { needsHome: 'mei_pc', habits: { password: 'guessable', passwordPattern: 'memo' } });
        npc.creds.password = 'Rex2019!';
        return graph(scenario({ office: room([loginPc('mei_pc'),
            { id: 'photo', type: 'notes', name: 'Photo', text: photoText },
            { id: 'calendar', type: 'notes', name: 'Calendar', text: 'May 2019' },
            { id: 'memo', type: 'notes', name: 'Memo', text: 'Pet name with a capital, then the year, end with !' }], [npc]) }));
    };
    let g = mei('Rex on the beach');
    for (const id of ['photo', 'calendar', 'memo']) assert.ok(edge(g, `clue_${id}`, 'signin_mei', 'clue'), id);
    assert.ok(edge(g, 'office', 'clue_photo'));
    g = mei('A dog on the beach');
    assert.equal(labelled(g, 'clue').length, 0);
});

test('a scenario with no habits draws none of these edges', () => {
    const g = graph(scenario({ office: room([loginPc('dana_pc')], [person('dana', { needsHome: 'dana_pc' })]) }));
    for (const label of ['sticky note', 'unlocked screen', 'same password', 'shared with', 'clue']) {
        assert.equal(labelled(g, label).length, 0, label);
    }
});

test('guessable: a clue behind a container lock the walk did not draw hangs from that lock, added from the room', () => {
    const npc = person('mei', { needsHome: 'mei_pc', habits: { password: 'guessable', passwordPattern: 'memo' } });
    npc.creds.password = 'Rex2019!';
    const keeper = { id: 'rowan', displayName: 'Rowan', npcType: 'person',
        itemsHeld: [{ id: 'tin', type: 'safe', name: 'Biscuit tin', locked: true, lockType: 'key', requires: 'tin_key',
            contents: [{ id: 'photo', type: 'notes', name: 'Photo', text: 'Rex on the beach' }] }] };
    const g = graph(scenario({ office: room([loginPc('mei_pc'),
        { id: 'calendar', type: 'notes', name: 'Calendar', text: 'May 2019' },
        { id: 'memo', type: 'notes', name: 'Memo', text: 'Pet name with a capital, then the year, end with !' }], [npc, keeper]) }));
    assert.ok(g.nodes.lock_tin, JSON.stringify(Object.keys(g.nodes)));
    assert.ok(edge(g, 'office', 'lock_tin'), JSON.stringify(g.edges));
    assert.ok(edge(g, 'lock_tin', 'clue_photo'));
    assert.ok(edge(g, 'clue_photo', 'signin_mei', 'clue'));
});

test('holdsDoors: a gate with noHold gets no new node; its door label says who holds it and who does not', () => {
    const guard = (id, extra = {}) => ({ id, displayName: id, npcType: 'person', ...extra });
    const g = graph(scenario({
        hall: {
            type: 'room_office', connections: { north: 'store_a', south: 'store_b' }, objects: [],
            npcs: [guard('gary', { awareness: 'low' }), guard('sara', { awareness: 'high' }), guard('len', { awareness: 'low' })],
            doors: [{ connectedRoom: 'store_a', direction: 'north', gate: { openFor: ['gary'] } },
                { connectedRoom: 'store_b', direction: 'south', gate: { openFor: ['sara', 'len'] } }]
        },
        store_a: { type: 'room_office', connections: { south: 'hall' }, locked: true, lockType: 'rfid', objects: [], npcs: [] },
        store_b: { type: 'room_office', connections: { north: 'hall' }, locked: true, lockType: 'rfid', objects: [], npcs: [] }
    }));
    assert.ok(g.nodes.door_store_b.label.endsWith('<br/>gate: held by len; not held by sara'), g.nodes.door_store_b.label);
    assert.ok(!g.nodes.door_store_a.label.includes('gate:'), 'every guard holds: no label');
    assert.ok(!Object.keys(g.nodes).some(id => /gate/.test(id) && !/andgate/.test(id)), Object.keys(g.nodes).join(','));
});

// Review R4 nit 2: the label reads a gate as the client does
test('holdsDoors: no gate label for a disabled gate or one with playerMayPassIf, authored noHold or not', () => {
    const guard = (id, extra = {}) => ({ id, displayName: id, npcType: 'person', ...extra });
    const g = graph(scenario({
        hall: {
            type: 'room_office', connections: { north: 'store_a', south: 'store_b' }, objects: [],
            npcs: [guard('sara', { awareness: 'high' }), guard('len', { awareness: 'low' })],
            doors: [{ connectedRoom: 'store_a', direction: 'north', gate: { enabled: false, openFor: ['sara', 'len'], noHold: ['sara'] } },
                { connectedRoom: 'store_b', direction: 'south', gate: { openFor: ['sara', 'len'], noHold: ['sara'], playerMayPassIf: 'visitor_pass' } }]
        },
        store_a: { type: 'room_office', connections: { south: 'hall' }, locked: true, lockType: 'rfid', objects: [], npcs: [] },
        store_b: { type: 'room_office', connections: { north: 'hall' }, locked: true, lockType: 'rfid', objects: [], npcs: [] }
    }));
    assert.ok(!g.nodes.door_store_a.label.includes('gate:'), g.nodes.door_store_a.label);
    assert.ok(!g.nodes.door_store_b.label.includes('gate:'), g.nodes.door_store_b.label);
    // mirror: the same gate with playerMayPassIf empty is labelled (the client reads it as none)
    const h = graph(scenario({
        hall: {
            type: 'room_office', connections: { south: 'store_b' }, objects: [],
            npcs: [guard('sara', { awareness: 'high' }), guard('len', { awareness: 'low' })],
            doors: [{ connectedRoom: 'store_b', direction: 'south', gate: { openFor: ['sara', 'len'], noHold: ['sara'], playerMayPassIf: '' } }]
        },
        store_b: { type: 'room_office', connections: { north: 'hall' }, locked: true, lockType: 'rfid', objects: [], npcs: [] }
    }));
    assert.ok(h.nodes.door_store_b.label.endsWith('<br/>gate: held by len; not held by sara'), h.nodes.door_store_b.label);
});

// Habits validator gaps review R2 minor 3: a gate on an entry no doorway reads (here, no
// direction) is never registered, so even an authored noHold draws no gate label
test('holdsDoors: no gate label for a gate on an entry doors.js never reads', () => {
    const guard = (id, extra = {}) => ({ id, displayName: id, npcType: 'person', ...extra });
    const build = (door) => graph(scenario({
        hall: {
            type: 'room_office', connections: { north: 'store_a' }, objects: [],
            npcs: [guard('sara', { awareness: 'high' }), guard('len', { awareness: 'low' })],
            doors: [{ connectedRoom: 'store_a', gate: { openFor: ['sara', 'len'], noHold: ['sara'] }, ...door }]
        },
        store_a: { type: 'room_office', connections: { south: 'hall' }, locked: true, lockType: 'rfid', objects: [], npcs: [] }
    }));
    const dead = build({});
    assert.ok(!dead.nodes.door_store_a.label.includes('gate:'), dead.nodes.door_store_a.label);
    // mirror: with its direction the gate is read and labelled again
    const live = build({ direction: 'north' });
    assert.ok(live.nodes.door_store_a.label.endsWith('<br/>gate: held by len; not held by sara'), live.nodes.door_store_a.label);
});
