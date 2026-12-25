// Eldritch Hacker lodge, laptop slices 1 and 2: the things to read and the places a role can find a tool it lacks.
// Checks each new object is in its room and draws with a preloaded picture, and each held item is with its holder.
// Reachability and table placement are covered for every object by lodge-art-walkability.test.mjs and
// tools/eh_art/tabletop_audit.py. Messages name ids only: scenario values are never printed.
//
// Run with: node test/js/eh-lodge-find-spots.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'], {
    cwd: root, input: readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'),
    encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 64 * 1024 * 1024
});
assert.ok(r.status === 0, 'the lodge scenario renders');
let sc;
try { sc = JSON.parse(r.stdout); } catch { assert.fail('the rendered lodge scenario is JSON'); }
const gameJs = readFileSync(join(root, 'public/break_escape/js/core/game.js'), 'utf8');

const object = (room, id) => (sc.rooms[room].objects || []).find((o) => o.id === id);
const inside = (room, holder, id) => (object(room, holder)?.contents || []).find((i) => i.id === id);
const held = (room, npc, id) => (sc.rooms[room].npcs.find((n) => n.id === npc)?.itemsHeld || []).find((i) => i.id === id);

function assertPicture(item) {
    const key = item.sprite || item.type;
    assert.ok(gameJs.includes(`this.load.image('${key}',`), `${item.id}: picture is preloaded`);
    assert.ok(existsSync(join(root, 'public/break_escape/assets/objects', `${key}.png`)), `${item.id}: picture exists`);
}

test('new room objects are in their rooms, placed, with preloaded pictures', () => {
    for (const [room, id] of [
        ['lodge_hall', 'lodge_av_quickstart'], ['lodge_foyer', 'lodge_invoice_notice'], ['lodge_foyer', 'lodge_staff_rota'],
        ['lodge_foyer', 'lodge_gwen_drawer'], ['lodge_cloakroom', 'lodge_unclaimed_box']
    ]) {
        const o = object(room, id);
        assert.ok(o, `${id} is in ${room}`);
        assert.ok(Number.isFinite(o.position?.x) && Number.isFinite(o.position?.y), `${id} has a position`);
        assertPicture(o);
    }
    for (const id of ['lodge_av_quickstart', 'lodge_invoice_notice', 'lodge_staff_rota']) {
        const o = [...sc.rooms.lodge_hall.objects, ...sc.rooms.lodge_foyer.objects].find((x) => x.id === id);
        assert.ok(o.readable === true && typeof o.text === 'string' && o.text.length > 20, `${id} can be read`);
    }
});

test('new files, contents and held items are with their holders, with preloaded pictures', () => {
    const items = [
        ['lodge_desk_signins', inside('lodge_foyer', 'front_desk_pc', 'lodge_desk_signins')],
        ['lockpick', inside('lodge_foyer', 'lodge_gwen_drawer', 'lockpick')],
        ['fingerprint_kit', inside('lodge_cloakroom', 'lodge_unclaimed_box', 'fingerprint_kit')],
        ['lodge_travel_router', inside('lodge_cloakroom', 'lodge_unclaimed_box', 'lodge_travel_router')],
        ['card_copier', inside('lodge_foyer', 'lodge_key_safe', 'card_copier')],
        ['lodge_kwame_keylogger', held('lodge_bar', 'ded_l_barman', 'lodge_kwame_keylogger')],
        ['lodge_spare_card_gwen', held('lodge_foyer', 'ded_l_steward', 'lodge_spare_card_gwen')]
    ];
    for (const [id, item] of items) {
        assert.ok(item, `${id} is where it should be`);
        if (item.type !== 'text_file') assertPicture(item);
    }
    assert.ok(held('lodge_foyer', 'ded_l_steward', 'lodge_spare_card_gwen').giveRequires, "Gwen's spare card is gated");
});

// The engine says "Already in inventory" (and adds nothing) when type and id match what is held.
test('a tool the player starts with is not handed out a second time under another id', () => {
    for (const [type, id] of [['lockpick', 'lockpick'], ['fingerprint_kit', 'fingerprint_kit'], ['rfid_cloner', 'card_copier']]) {
        const starts = (sc.startItemsInInventory || []).filter((i) => i.type === type);
        assert.ok(starts.every((i) => i.id === id), `${type}: the found one is the same item as the starting one`);
    }
});
