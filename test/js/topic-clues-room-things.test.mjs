// Live faults 12 and 15 (LIVEFIX1_BRIEF.md) and the diving mask drawn as a plain box, in test_topic_clues:
// the display case opened as a computer desktop ("display" is one of the computer words searched for in its name and
// picture), and Cole stood a few pixels from a desk's collision box ("[cole] Failed to escape wall").
// Run with: node test/js/topic-clues-room-things.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { isBagType, mentionsComputer } from '../../public/break_escape/js/utils/computer-keywords.js';
import { atlasBodyMetrics, TILE_SIZE } from '../../public/break_escape/js/utils/constants.js';
import { legacyTableBox } from '../../public/break_escape/js/systems/desk-footprints.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const sc = JSON.parse(readFileSync(join(root, 'scenarios/test_topic_clues/scenario.json.erb'), 'utf8').replace(/<%#[\s\S]*?%>/g, ''));
const objects = Object.values(sc.rooms).flatMap((r) => r.objects || []);

test('only computers open as a computer desktop', () => {
    // container-minigame.js shouldUseDesktopMode: a bag never does; else a computer word in the name, type or picture
    const desktops = objects.filter((o) => o.contents && !(isBagType(o.type) && o.lockType !== 'login')
        && mentionsComputer(`${o.name || ''} ${o.type} ${o.sprite || ''}`)).map((o) => o.id);
    assert.deepEqual(desktops.filter((id) => !['cole_pc'].includes(id)), []);
});

test('every relic is drawn with its own picture, and named for what the picture shows', () => {
    const relics = Object.values(sc.social.deduction.topicClues.relics).flatMap((r) => r.items);
    const items = objects.flatMap((o) => o.contents || []).filter((i) => relics.includes(i.id));
    const drawn = Object.fromEntries(items.map((i) => [i.sprite, i.name]));
    assert.deepEqual(drawn, {
        relic_bell: 'Small brass bell', relic_chart: 'Old sea chart', relic_helmet: 'Diving helmet',
        relic_concertina: 'Concertina', relic_village: 'Model village', relic_amphora: 'Clay pot',
        relic_bottle_ship: 'Ship in a bottle', relic_lighthouse: 'Model lighthouse'
    });
    for (const sprite of Object.keys(drawn)) assert.ok(existsSync(join(root, `public/break_escape/assets/objects/${sprite}.png`)), sprite);
});

test('Cole stands clear of the desks and walls', () => {
    const room = sc.rooms.tc_lounge;
    const cole = room.npcs.find((n) => n.id === 'cole');
    const map = JSON.parse(readFileSync(join(root, `public/break_escape/assets/rooms/${room.type}.json`), 'utf8'));
    const m = atlasBodyMetrics(80, 80);
    const body = { x: cole.position.x * TILE_SIZE - 40 + m.offsetX, y: cole.position.y * TILE_SIZE - 40 + m.offsetY, w: m.bodyW, h: m.bodyH };
    const margin = 24;
    const near = map.layers.find((l) => l.name === 'tables').objects.filter((t) => {
        const b = legacyTableBox(t);
        const x = t.x + b.x, y = t.y - t.height + b.y;
        return body.x < x + b.w + margin && body.x + body.w > x - margin && body.y < y + b.h + margin && body.y + body.h > y - margin;
    });
    assert.deepEqual(near.map((t) => `${t.x},${t.y}`), [], 'desks within a nudge of him');
    assert.ok(body.x > TILE_SIZE + margin && body.x + body.w < (map.width - 1) * TILE_SIZE - margin, 'side walls');
    assert.ok(body.y > 2 * TILE_SIZE + margin && body.y + body.h < (map.height - 1) * TILE_SIZE - margin, 'end walls');
});

test("Bram's note lies clear of every person, so a tap on it cannot open a chat", () => {
    for (const room of Object.values(sc.rooms)) {
        const note = (room.objects || []).find((o) => o.id === 'bram_note');
        if (!note) continue;
        // A person is drawn about two tiles tall above the feet and takes taps a tile to each side.
        const under = (room.npcs || []).filter((n) => Math.abs(n.position.x - note.position.x) < 2
            && note.position.y - n.position.y > -3 && note.position.y - n.position.y < 2);
        assert.deepEqual(under.map((n) => n.id), []);
    }
});
