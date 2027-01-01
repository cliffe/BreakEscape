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

test('the staff rota hangs on clear wall by the front desk, not on the north door', () => {
    // Owner, 29 Dec: it hung where the foyer's north door is drawn (doors.js placeNorthDoorSingle: a single north door
    // sits 1.5 tiles in from the left, one tile wide). Positions are tiles, top-left of the picture (rooms.js setOrigin(0, 0)).
    const rota = object('lodge_foyer', 'lodge_staff_rota');
    const doorRight = 1.5 + 0.5;
    assert.ok(rota.position.x >= doorRight + 1, `the rota starts at least a tile past the door frame (x ${rota.position.x})`);
    const widthTiles = 30 / 32; // rota_board1 is 30 px wide
    const wall = sc.rooms.lodge_foyer.objects.filter((o) => o.id !== rota.id && o.position && Math.abs(o.position.y - rota.position.y) < 0.5);
    for (const o of wall) {
        assert.ok(o.position.x >= rota.position.x + widthTiles || o.position.x + 0.6 <= rota.position.x, `clear of ${o.id}`);
    }
    // Above the front desk, where the staff work
    const desk = object('lodge_foyer', 'front_desk_pc');
    assert.ok(Math.abs(rota.position.x - desk.position.x) <= 1, 'over the front desk');
});

test('new files, contents and held items are with their holders, with preloaded pictures', () => {
    const items = [
        ['lodge_desk_signins', inside('lodge_foyer', 'front_desk_pc', 'lodge_desk_signins')],
        ['lockpick', inside('lodge_foyer', 'lodge_gwen_drawer', 'lockpick')],
        ['fingerprint_kit', inside('lodge_cloakroom', 'lodge_unclaimed_box', 'fingerprint_kit')],
        // The pocket access point replaced the travel router: every role can find one here
        ['lodge_rogue_ap', inside('lodge_cloakroom', 'lodge_unclaimed_box', 'lodge_rogue_ap')],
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

// onePerType: the engine says "Already in inventory" and adds nothing when any item of that type is held.
test('a tool the player already has is not handed out a second time', () => {
    const found = [...sc.rooms.lodge_foyer.objects, ...sc.rooms.lodge_cloakroom.objects].flatMap((o) => o.contents || []);
    for (const id of ['lockpick', 'fingerprint_kit', 'card_copier', 'lodge_rogue_ap']) {
        assert.ok(found.find((i) => i.id === id)?.onePerType === true, `${id}: only one of its type can be held`);
    }
});

// Slice 3b: the ten techniques. The printer's update page is not built yet, so card_fixed's read global has
// no setter; that one is listed here until the page sets it.
const NOT_BUILT_YET = new Set(['lodge_read_update_page']);
const TEN = {
    default_logins: 'card_default', missing_updates: 'card_fixed', guessable_passwords: 'card_guessable',
    shared_accounts: 'card_shared', leftover_accounts: 'card_leftover', read_in_clear: 'card_cleartext',
    urgency: 'card_urgency', cover_story: 'card_cover_story', borrowed_authority: 'card_authority',
    fake_page: 'card_fake_page'
};

function onReadGlobals(node, out = new Set()) {
    if (Array.isArray(node)) node.forEach((n) => onReadGlobals(n, out));
    else if (node && typeof node === 'object') {
        Object.keys(node.onRead?.setVariable || {}).forEach((k) => out.add(k));
        Object.values(node).forEach((n) => onReadGlobals(n, out));
    }
    return out;
}

function cardSources() {
    const found = [];
    const add = (item, source) => { if (item?.type === 'technique_card') found.push({ item, source }); };
    const readSet = onReadGlobals(sc.rooms);
    for (const room of Object.values(sc.rooms)) {
        for (const npc of room.npcs || []) (npc.itemsHeld || []).forEach((i) => add(i, 'held'));
        for (const o of room.objects || []) { add(o, 'found'); (o.contents || []).forEach((i) => add(i, 'found')); }
    }
    for (const t of sc.timers || []) {
        for (const a of t.actions || []) {
            if (a.type !== 'give_item' || a.item?.type !== 'technique_card') continue;
            assert.ok(t.startOnGlobal in sc.globalVariables, `${t.id}: its global is declared`);
            assert.ok(readSet.has(t.startOnGlobal) || NOT_BUILT_YET.has(t.startOnGlobal), `${t.id}: something read sets it`);
            add(a.item, 'read');
        }
    }
    for (const d of sc.techniqueDeductions || []) add(d.item, 'deduced');
    return found;
}

test('ten techniques, each with a described family, one card and a source', () => {
    const found = cardSources();
    for (const [technique, card] of Object.entries(TEN)) {
        const def = sc.techniques?.[technique];
        assert.ok(def, `${technique} is declared`);
        const families = def.worksOn?.families || [];
        assert.ok(families.length && families.every((f) => sc.techniqueFamilies?.[f]?.about), `${technique}: its family has an about`);
        const mine = found.filter((f) => f.item.technique_card === technique);
        assert.equal(mine.length, 1, `${technique}: exactly one card item with a source`);
        assert.equal(mine[0].item.id, card, `${technique}: card id`);
        assertPicture(mine[0].item);
    }
});

test('each technique deduction answers every option and can be met', () => {
    const captured = (sc.triggers || []).flatMap((t) => t.actions || [])
        .filter((a) => a.type === 'add_capture').map((a) => a.capture?.targetId);
    assert.equal((sc.techniqueDeductions || []).length, 3, 'three deductions');
    for (const d of sc.techniqueDeductions) {
        assert.ok(d.lookAgain, `${d.id}: lookAgain`);
        assert.ok(d.options.every((o) => o.reply), `${d.id}: every option has a reply`);
        const right = d.options.find((o) => o.id === d.answer);
        assert.ok(right, `${d.id}: the answer is an option`);
        const hints = d.options.filter((o) => o !== right).map((o) => o.reply).concat(d.lookAgain);
        assert.ok(hints.every((t) => !t.includes(right.label.replace(/\.$/, ''))), `${d.id}: no hint states the answer`);
        for (const e of d.evidence.filter((x) => x.kind === 'capture')) assert.ok(captured.includes(e.id), `${d.id}: ${e.id} is captured`);
    }
});

test('the raffle printer: a way in for each role\'s starting family, one red herring, and its two pages', () => {
    const printer = object('lodge_foyer', 'lodge_raffle_printer');
    assert.ok(printer, 'lodge_raffle_printer is in lodge_foyer');
    assert.equal(printer.locked, false, 'lodge_raffle_printer: unlocked');
    assertPicture(printer);
    const host = sc.hosts?.raffle01;
    assert.equal(host?.network, printer.network, 'raffle01: on the printer\'s network');
    const service = host.services[0];
    // Examiner, technician, con artist
    for (const family of ['leftover', 'default', 'shared']) {
        const mine = service.weaknesses.filter((w) => w.family === family);
        assert.equal(mine.length, 1, `raffle01: one weakness for ${family}`);
        assert.ok(mine[0].grants?.record === true, `${mine[0].id}: grants a record`);
        const cards = Object.values(sc.techniques).filter((t) => t.worksOn.class === mine[0].class && t.worksOn.families?.includes(family));
        assert.equal(cards.length, 1, `${mine[0].id}: a technique fits it`);
    }
    assert.deepEqual(service.decoys.map((d) => d.family), ['fixed'], 'raffle01: the red herring');
    assert.ok(service.decoys[0].falseBecause, 'raffle01: the red herring says why');
    for (const f of [...service.weaknesses, ...service.decoys]) assert.ok(f.unconfirmed && f.summary, `${f.id}: both texts`);
    const update = inside('lodge_foyer', 'lodge_raffle_printer', 'lodge_printer_update');
    assert.ok(inside('lodge_foyer', 'lodge_raffle_printer', 'lodge_printer_jobs'), 'raffle01: job list');
    assert.ok(update?.onRead?.setVariable?.lodge_read_update_page === true, 'update page: read sets the timer global');
    assert.ok((sc.timers || []).some((t) => t.startOnGlobal === 'lodge_read_update_page'), 'a timer waits for it');
    assert.ok((sc.triggers || []).some((t) => t.where?.objectId === printer.id), 'first-open line');
});

// A recheck of a proven target can emit capture_confirmed:<target> again, so what listens must run once or only set flags.
test('every capture_confirmed listener is safe to fire twice', () => {
    const unsafe = [];
    let found = 0;
    const walk = (node, path) => {
        if (!node || typeof node !== 'object') return;
        if ([node.eventPattern, node.event].flat().some((e) => typeof e === 'string' && e.startsWith('capture_confirmed'))) {
            found += 1;
            const flagsOnly = Object.keys(node).every((k) => ['eventPattern', 'event', 'setGlobal', 'condition', '_comment'].includes(k));
            if (!(node.onceOnly === true || node.once === true || flagsOnly)) unsafe.push(path);
        }
        for (const [k, v] of Object.entries(node)) walk(v, `${path}.${k}`);
    };
    walk(sc, 'sc');
    console.log(`capture_confirmed listeners: ${found}`);
    assert.deepEqual(unsafe, []);
});
