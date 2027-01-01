// test_mythos: every networkHost in a room names a host in the mission, and every host has a machine
// (or a saved sign-in) pointing at it. Reads only this mission; the file is plain JSON with no ERB tags.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const mission = JSON.parse(readFileSync(new URL('../../scenarios/test_mythos/scenario.json.erb', import.meta.url), 'utf8'));

function* objects(node) {
    if (!node || typeof node !== 'object') return;
    if (!Array.isArray(node)) yield node;
    for (const child of Object.values(node)) yield* objects(child);
}

const all = [...objects(mission.rooms)];
const ids = new Set(all.map((o) => o.id).filter(Boolean));
const networkHosts = all.filter((o) => o.networkHost);

test('the printer is a networkHost and can be interacted with', () => {
    assert.ok(networkHosts.length > 0);
    for (const o of networkHosts) assert.equal(o.interactable, true, `${o.id} needs interactable: true`);
});

test('every networkHost names a hosts entry or a sign-in PC', () => {
    const pcs = new Set(all.filter((o) => o.services && o.host).map((o) => o.id));
    for (const o of networkHosts) {
        assert.ok(mission.hosts[o.networkHost] || pcs.has(o.networkHost), `${o.id}: unknown host ${o.networkHost}`);
    }
});

test('every hosts entry is in the room, on a network the mission has', () => {
    const named = new Set(networkHosts.map((o) => o.networkHost));
    for (const [id, host] of Object.entries(mission.hosts)) {
        assert.ok(named.has(id), `no room object names host ${id}`);
        assert.ok(mission.networks[host.network], `${id}: unknown network ${host.network}`);
    }
});

test('saved sign-ins lead to a PC in the mission', () => {
    for (const [id, cred] of Object.entries(mission.credentials)) {
        if (cred.connectsTo) assert.ok(ids.has(cred.connectsTo), `${id}: unknown PC ${cred.connectsTo}`);
    }
});

// In tiles, from room_servers: the server racks, and the desk in front of them
const inside = (p, [x0, x1, y0, y1]) => p.x >= x0 && p.x < x1 && p.y >= y0 && p.y < y1;
const RACKS = [2.2, 9.1, 2.8, 5.3];
const DESK = [4.4, 5.4, 5.1, 6.3];

test('the Lab PC stands clear of the server racks, and the memory stick lies on the desk', () => {
    assert.ok(!inside(all.find((o) => o.id === 'tm_pc_lab').position, RACKS), 'Lab PC behind the racks');
    const side = JSON.parse(readFileSync(new URL('../../scenarios/test_side_quests/scenario.json.erb', import.meta.url), 'utf8'));
    const stick = [...objects(side.rooms)].find((o) => o.id === 'sq_memory_stick');
    assert.ok(inside(stick.position, DESK), 'memory stick not on the desk');
});
