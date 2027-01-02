// m05 office delta (4.1): the "QDC STAFF: struck, on your account" credits line, and the two
// "Nobody (else) on staff hurt" lines it displaces, for every staff-harm route.
// Run through the repo's own credits code: closing-sequence.js (imported as is) with the music-events
// evaluator (evaluateCondition, cut out of scenario-music-events.js by source text, not retyped). The
// scenario is rendered by the validator's ERB renderer (no rails runner: the CI node job has no DB).
// Run with: node --test test/js/m05-office-delta-credits.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const quiet = (fn) => { const s = [console.log, console.warn, console.error]; console.log = console.warn = console.error = () => {}; try { return fn(); } finally { [console.log, console.warn, console.error] = s; } };

const script = `$stdout = File.open(File::NULL, 'w'); $stderr = File.open(File::NULL, 'w')
  require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
  json, = render_erb_to_json(File.join(${JSON.stringify(root)}, 'scenarios/m05_insider_trading/scenario.json.erb'))
  STDOUT.puts JSON.generate(json)`;
const out = rubySync(['-e', script], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const sc = JSON.parse(out.stdout.slice(out.stdout.indexOf('{')));

globalThis.window = { gameState: { globalVariables: {} } };
const ev = readFileSync(join(js, 'music/scenario-music-events.js'), 'utf8');
const from = ev.indexOf('function evaluateCondition(');
assert.ok(from >= 0, 'evaluateCondition not found in scenario-music-events.js: update the extraction');
const open = ev.indexOf('{', ev.indexOf(')', from));
let depth = 0, to = -1;
for (let i = open; i < ev.length; i++) {
    if (ev[i] === '{') depth++;
    else if (ev[i] === '}' && --depth === 0) { to = i + 1; break; }
}
assert.ok(open > from && to > open, 'could not find the closing brace of evaluateCondition: update the extraction');
const fnSrc = ev.slice(from, to);
assert.ok(/\breturn\b/.test(fnSrc) && fnSrc.trimEnd().endsWith('}'), 'extracted evaluateCondition looks wrong: update the extraction');
const { evaluateCondition } = await import(dataUrl("const TAG = '[test]';\n" + fnSrc + '\nexport { evaluateCondition };'));
const { replayEndingEntry } = await import(dataUrl(readFileSync(join(js, 'music/closing-sequence.js'), 'utf8')));

const rows = (g) => {
    const globals = { ...sc.globalVariables, ...g };
    window.gameState.globalVariables = globals;
    const found = quiet(() => replayEndingEntry(sc.music.events, globals, (c, d) => evaluateCondition(c, d)));
    assert.ok(found, 'an ending entry holds');
    return found.sequence.map((l) => l.text);
};

const STRUCK = 'QDC STAFF: struck, on your account';
const NOBODY = 'Nobody on staff hurt';
const NOBODY_ELSE = 'Nobody else on staff hurt';
const KO_LINES = {
    patricia_ko: 'PATRICIA MORGAN: A&E, on your account',
    owen_ko: 'OWEN GALLAGHER: concussion, on your account',
    lisa_ko: 'LISA PARK: off work with a head injury',
    thandiwe_ko: 'A MEMBER OF STAFF: hurt, on your account',
    niamh_ko: 'A MEMBER OF STAFF: hurt, on your account',
    bernadette_ko: 'A MEMBER OF STAFF: hurt, on your account',
    // Halloran's line depends on the fate; END is turn_double_agent.
    halloran_ko: 'DR RUTH HALLORAN: off work, her division one short',
};
// The debrief has ended: a settled fate, so the credits entry holds.
const END = { final_choice: 'turn_double_agent' };

test('qdc_staff_struck is declared false', () => {
    assert.equal(sc.globalVariables.qdc_staff_struck, false);
});

test('nobody touched: "Nobody on staff hurt", no struck line', () => {
    const r = rows(END);
    assert.ok(r.includes(NOBODY));
    assert.ok(!r.includes(STRUCK));
});

test('a hit, no knock-out: the struck line, and "Nobody on staff hurt" is gone', () => {
    const r = rows({ ...END, qdc_staff_struck: true });
    assert.equal(r.filter((t) => t === STRUCK).length, 1);
    assert.ok(!r.includes(NOBODY) && !r.includes(NOBODY_ELSE));
});

test('a hit then a knock-out: the knock-out line only, no struck line', () => {
    for (const [ko, line] of Object.entries(KO_LINES)) {
        const r = rows({ ...END, qdc_staff_struck: true, [ko]: true });
        assert.ok(r.includes(line), `${ko}: its own line`);
        assert.ok(!r.includes(STRUCK), `${ko}: struck line hidden`);
        assert.ok(!r.includes(NOBODY) && !r.includes(NOBODY_ELSE), `${ko}: no "Nobody" line`);
    }
});

test('after a fight with Torres and a hit on staff: the struck line, neither "Nobody" line', () => {
    const r = rows({ ...END, qdc_staff_struck: true, torres_fought: true });
    assert.ok(r.includes(STRUCK));
    assert.ok(!r.includes(NOBODY) && !r.includes(NOBODY_ELSE));
});

test('after a fight with Torres and no hit on staff: "Nobody else on staff hurt" as before', () => {
    const r = rows({ ...END, torres_fought: true });
    assert.ok(r.includes(NOBODY_ELSE));
    assert.ok(!r.includes(STRUCK) && !r.includes(NOBODY));
});

test('every route prints exactly one staff line from the set', () => {
    const routes = [{}, { qdc_staff_struck: true }, { qdc_staff_struck: true, owen_ko: true }, { torres_fought: true }, { torres_fought: true, qdc_staff_struck: true }];
    const set = [NOBODY, NOBODY_ELSE, STRUCK, ...Object.values(KO_LINES)];
    for (const route of routes) {
        const r = rows({ ...END, ...route });
        assert.equal(r.filter((t) => set.includes(t)).length, 1, JSON.stringify(route));
    }
});

const npcs = Object.values(sc.rooms).flatMap((r) => r.npcs || []);
const npc = (id) => npcs.find((n) => n.id === id);

test('HaX: the five struck mappings are its last five entries before the W leaflet tick, in plan order', () => {
    const all = npc('agent_0x99_handler').eventMappings;
    const leaflet = all.findIndex((x) => x.completeTask === 'find_entropy_pamphlet' && x.eventPattern === 'global_variable_changed:found_pamphlet' && !x.sendTimedMessage);
    assert.ok(leaflet > 0, 'bare leaflet tick still present');
    const m = all.slice(0, leaflet);
    assert.deepEqual(m.slice(-5).map((x) => x.eventPattern), [
        'npc_attacked:owen_gallagher', 'npc_attacked:patricia_morgan', 'npc_attacked:dr_halloran',
        'global_variable_changed:qdc_staff_upset', 'global_variable_changed:qdc_staff_struck']);
    assert.ok(m.slice(-5).every((x) => x.onceOnly === true));
    assert.equal(m[m.length - 1].sendTimedMessage.message, "Leave QDC's staff alone. They've done nothing to you. Walk out of the room and they'll stop swinging.");
});

test('the five chatter pools are gated on qdc_staff_upset false, lines unchanged in count', () => {
    for (const [id, pools] of [['thandiwe_moyo', ['coffee', 'cooler']], ['niamh_doherty', ['coffee', 'cooler']], ['bernadette_lyons', ['coffee']]]) {
        for (const p of pools) {
            const pool = npc(id).chatter[p];
            assert.equal(pool.lines.length, 4, `${id}.${p}`);
            assert.deepEqual(pool.requireGlobal, { qdc_staff_upset: false }, `${id}.${p}`);
        }
    }
});

test('Owen mugs at his post and the four story NPCs are leashed', () => {
    const o = npc('owen_gallagher');
    assert.equal(o.needsHome, 'owen_mug');
    assert.deepEqual(o.needsRooms, ['open_office_area']);
    for (const id of ['owen_gallagher', 'patricia_morgan', 'dr_halloran', 'lisa_park']) assert.equal(npc(id).behavior.hostile.leash, true, id);
    const mug = sc.rooms.open_office_area.objects.find((x) => x.id === 'owen_mug');
    assert.equal(mug.position.elevation, 32);
    assert.equal(mug.offWhen, 'qdc_staff_struck');
    assert.deepEqual(mug.owner, ['owen_gallagher']);
});

test('room tone maps the four rooms', () => {
    assert.equal(sc.roomTone, true);
    // room_qdc_servers_art: the server room's painted map (Jan 2027 rooms pass) keeps the server hum
    assert.deepEqual(sc.roomToneTypes, { room_qdc_break: 'kitchen', room_qdc_open: 'quiet_office', room_qdc_servers: 'server', room_qdc_servers_art: 'server', room_qdc_vault: 'server' });
});
