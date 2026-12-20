// m10 slice 2: retired flag-1/flag-2/hall texts, and the appended door-log, sheet and gallery-jam mappings.
// Run with: node --test test/js/m10-slice2-mappings.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ERB = readFileSync(join(root, 'scenarios/m10_full_disclosure/scenario.json.erb'), 'utf8');

function npcMappings(npcId) {
    const start = ERB.indexOf(`"id": "${npcId}",`);
    const open = ERB.indexOf('"eventMappings": [', start);
    const close = ERB.indexOf('\n          ]', open);
    return ERB.slice(open, close).split('\n').filter((l) => /^\s*\{ "eventPattern"/.test(l));
}

test('flag-1 power-room and door-log texts are retired in place', () => {
    const maps = npcMappings('agent_0x99');
    const power = maps.find((l) => /Whoever's in the power room runs your lights/.test(l));
    const log = maps.find((l) => /The office keeps a door log/.test(l));
    assert.ok(power && /"condition": "false"/.test(power));
    assert.ok(log && /"condition": "false"/.test(log));
});

test('flag-2 list is framed, and the mismatched reply is retired in place', () => {
    const maps = npcMappings('agent_0x99');
    const framed = maps.find((l) => /The cells get an early copy at four: infusion pumps/.test(l));
    const enough = maps.find((l) => /That's enough of that/.test(l));
    assert.ok(framed);
    assert.ok(enough && /"condition": "false"/.test(enough));
});

test('hall sheet nudge is retired in place; exit mapping is appended last', () => {
    const maps = npcMappings('agent_0x99');
    const old = maps.find((l) => /You walked past his sheet\. It's worth the minute/.test(l));
    assert.ok(old && /"condition": "false"/.test(old));
    const exit = maps.find((l) => /room_exited/.test(l) && /workshop floor/.test(l));
    assert.ok(exit);
    assert.match(exit, /data\.roomId === 'server_hall'/);
    assert.match(exit, /!globalVars\.casualty_sheet_read/);
});

test('door-log text lands on security_office entry, and the gallery jam fallback stays before the M16 sale mappings', () => {
    const maps = npcMappings('agent_0x99');
    const desk = maps.find((l) => /security office desk keeps a door log/.test(l));
    assert.ok(desk);
    assert.match(desk, /room_entered:security_office/);
    const jam = maps.find((l) => /The gallery jams my signal\. One room on your own/.test(l));
    assert.ok(jam);
    assert.match(jam, /room_entered:gallery/);
    assert.match(jam, /!globalVars\.hax_stair_told/);
    assert.match(ERB, /"hax_stair_told": false/);
    const callFirst = maps.find((l) => /Take the call first/.test(l));
    assert.ok(callFirst);
    assert.match(callFirst, /door_unlock_attempt/);
    assert.match(callFirst, /!globalVars\.breach_go_said/);
    assert.equal(maps.find((l) => /The purge is off\. He can't seal the room now/.test(l)), undefined);
    assert.equal(maps.find((l) => /global_variable_changed:purge_disarmed/.test(l)), undefined);
    // MS2 m10-wiring: the Voltage hint stays where it was; the player_ko texts (one retired in place, then one per reinforcement) are appended after it.
    const vi = maps.findIndex((l) => /Voltage goes down against his own switchgear/.test(l));
    assert.ok(vi >= 0);
    const last = maps[vi];
    assert.match(last, /Voltage goes down against his own switchgear/);
    assert.match(last, /"onceOnly": true/);
    // m10 R4 appends later rows (console catch-up, casualty sheet, door-log twin) after these three; the three stay in place.
    const kos = maps.slice(vi + 1, vi + 4);
    assert.equal(kos.length, 3);
    assert.match(kos[0], /player_ko.*"condition": "false"/);
    assert.match(kos[1], /data\.cause\.npcId === 'reinforcement_a'/);
    assert.match(kos[2], /data\.cause\.npcId === 'reinforcement_b'/);
    for (const k of kos.slice(1)) assert.match(k, /!globalVars\.hax_ko_text_sent && !globalVars\.hax_jammed/);
    const tess = npcMappings('tesseract');
    const purgeOff = tess.find((l) => /targetKnot": "reach_purge_off"/.test(l));
    assert.ok(purgeOff);
    assert.match(purgeOff, /global_variable_changed:purge_disarmed/);
    assert.match(purgeOff, /value === true && globalVars\.ending === ''/);
    assert.match(purgeOff, /"conversationMode": "person-chat"/);
    assert.equal(tess[tess.length - 1], purgeOff);
});

test('M16: a sold traced share burns the trace; a sold live share texts that nobody followed it', () => {
    const maps = npcMappings('agent_0x99');
    const burn = maps.find((l) => /share_zero_day": "released", "trace_burnt": true/.test(l));
    const tracedText = maps.find((l) => /they've dropped the route we were tracing/.test(l));
    const liveText = maps.find((l) => /their copy went out with nobody following it/.test(l));
    assert.ok(burn);
    assert.match(burn, /victoria_sold === true && globalVars\.share_zero_day === 'traced'/);
    assert.ok(tracedText);
    assert.match(tracedText, /trace_burnt/);
    assert.match(tracedText, /!globalVars\.hax_jammed/);
    assert.ok(liveText);
    assert.match(liveText, /share_zero_day === 'released' && !globalVars\.trace_burnt && !globalVars\.hax_jammed/);
    assert.match(ERB, /"trace_burnt": false/);
});

test('M11: power_room lighting variant parses, and the camera bark stays on his_hands', () => {
    assert.match(ERB, /"variants": \[\{"condition": "globalVars\.gallery_shutter_cut === true"/);
    assert.match(ERB, /"flicker": \{"dips": 2, "dipMs": \[120, 200\], "gapMs": \[4000, 9000\], "depth": 0\.5\}/);
    const maps = npcMappings('monitor_guard');
    const cam = maps.find((l) => /Camera had you on the stair/.test(l));
    assert.ok(cam);
    assert.match(cam, /voltage_outcome === 'his_hands'/);
    assert.match(cam, /!globalVars\.gallery_camera_blinded/);
    assert.match(cam, /!globalVars\.closing_done/);
});
