// m02 story rework slice 1: one plain term per thing, the 85,000 pound documents, and the dates agree.
// Run with: node --test test/js/m02-terms-r2.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
import { rubySync } from './helpers/ruby-preload.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const DIR = join(root, 'scenarios/m02_ransomed_trust');
const script = `$stdout = File.open(File::NULL, 'w'); $stderr = File.open(File::NULL, 'w')
  require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
  json, = render_erb_to_json(${JSON.stringify(join(DIR, 'scenario.json.erb'))})
  STDOUT.puts JSON.generate(json)`;
const r = rubySync(['-e', script], { encoding: 'utf8', maxBuffer: 1 << 26 });
assert.equal(r.status, 0, r.stderr);
const SC = JSON.parse(r.stdout.trim().split('\n').pop());
const RAW = JSON.stringify(SC);
const ERB = readFileSync(join(DIR, 'scenario.json.erb'), 'utf8');
const findAll = (n, pred, out = []) => { if (Array.isArray(n)) n.forEach(x => findAll(x, pred, out)); else if (n && typeof n === 'object') { if (pred(n)) out.push(n); Object.values(n).forEach(x => findAll(x, pred, out)); } return out; };
const ink = f => readFileSync(join(DIR, 'ink', f), 'utf8');
const textStarting = (s) => findAll(SC.rooms, n => typeof n.text === 'string' && n.text.startsWith(s))[0];
const console_ = findAll(SC.rooms, n => Array.isArray(n.backupRecoverySources))[0];

test('1: the rack note decodes to the offline keys, key drive and lockbox', () => {
    const m = ERB.match(/rot13\("([^"]*)"\)/);
    assert.ok(m, 'rot13 note present');
    for (const w of ['OFFLINE KEYS', 'KEY DRIVE', 'LOCKBOX']) assert.ok(m[1].includes(w), w);
    for (const w of ['ESCROW', 'KEY MATERIAL', 'CACHE']) assert.ok(!m[1].includes(w), w);
});

test('2: the recovery console names no Ghost, ENTROPY or SAFETYNET and no old terms', () => {
    const bad = /escrow|key material|staging cache|unwrap|Ghost|ENTROPY|SAFETYNET/i;
    const slots = findAll(console_, n => typeof n.label === 'string' && typeof n.blockedText === 'string');
    assert.ok(slots.length >= 3);
    for (const s of slots) for (const k of ['label', 'loadedText', 'missingText', 'blockedText']) {
        if (typeof s[k] === 'string') assert.doesNotMatch(s[k], bad, `${s.id}.${k}`);
    }
    assert.ok(console_.backupRecoverySources.length >= 4);
    for (const route of console_.backupRecoverySources) assert.doesNotMatch(route.name, bad, route.name);
});

test('3: key items, safe and ops board use the plain terms', () => {
    const bad = /escrow|key material|unwrap|air-gapped/i;
    const drive = findAll(SC.rooms, n => n.id === 'entropy_key_material' && n.text)[0];
    const keys = findAll(SC.rooms, n => n.id === 'offline_backup_encryption_keys' && n.text)[0];
    for (const it of [drive, keys]) for (const k of ['name', 'text', 'observations']) {
        if (typeof it[k] === 'string') assert.doesNotMatch(it[k], bad, `${it.id}.${k}`);
    }
    assert.match(drive.text, /checked against/);
    assert.match(drive.text, /decrypt in place/);
    for (const s of findAll(SC.rooms, n => typeof n.emptyText === 'string')) assert.doesNotMatch(s.emptyText, bad);
    const boards = findAll(SC, n => [n.text, n.value].some(v => typeof v === 'string' && v.startsWith('EMERGENCY OPERATIONS')));
    assert.ok(boards.length > 0);
    for (const b of boards) assert.doesNotMatch(b.text || b.value, bad);
});

test('4: the rack note is not named a handwritten note', () => {
    // The plan says no object at all; the Nurse's Handwritten Note (a different object) exists, so this checks the rack note only.
    assert.equal(findAll(SC.rooms, n => typeof n.name === 'string' && /handwritten note, taped/i.test(n.name)).length, 0);
    assert.equal(findAll(SC.rooms, n => n.name === 'Printed Note, Taped Inside the Rack').length, 1);
});

test('5: the 85,000 pound email itemises to its total', () => {
    const e = textStarting('From: Gary Whitlock');
    for (const a of ['£52,000', '£14,000', '£19,000', '£85,000']) assert.ok(e.text.includes(a), a);
    const m = e.text.match(/Costed at £([\d,]+): [^£]*£([\d,]+), [^£]*£([\d,]+), [^£]*£([\d,]+)\./);
    assert.ok(m, 'costing line present');
    const [total, a, b, c] = m.slice(1).map(x => Number(x.replace(/,/g, '')));
    assert.equal(a + b + c, total);
    assert.equal(total, 85000);
});

test('6: the deferral is dated 12 November everywhere and the board gives one reason', () => {
    const reply = textStarting('From: Dr. Sarah Kim');
    const report = findAll(SC.rooms, n => typeof n.text === 'string' && n.text.startsWith('FY2024 BUDGET REPORT'))[0];
    for (const d of [reply, report]) {
        assert.match(d.text, /not internet-facing/i);
        assert.doesNotMatch(d.text, /FY25|fiscal/);
    }
    assert.doesNotMatch(report.text, /shiny technology/);
    assert.ok(!/MARCH 2024/.test(RAW));
    assert.ok(!/fiscal/.test(RAW));
    const minutes = textStarting('BOARD MEETING MINUTES');
    assert.ok(minutes.text.includes('12 NOVEMBER 2024'));
    assert.ok(minutes.text.includes('Backup appliance replacement'));
    const wb = findAll(SC.rooms, n => typeof n.text === 'string' && n.text.startsWith('FY2024 BUDGET ALLOCATION'))[0];
    assert.ok(wb.text.includes('Backup appliance replacement'));
    assert.ok(!wb.text.includes('IT Security upgrade'));
    const log = textStarting('RI // DEPLOYMENT LOG');
    assert.ok(log.text.includes('fire drill'));
    assert.ok(log.text.includes('Friday 15 November'));
    assert.ok(!log.text.includes('evacuation drill'));
    assert.ok(!/unpatched since 2010/.test(RAW));
    assert.ok(!/Unpatched systems confirmed/.test(RAW));
});

test('7: Ghost\'s statement forecasts the 146 and uses the agreed fatality range', () => {
    const g = textStarting('OPERATION TRIAGE');
    assert.ok(g.text.includes('3 to 5 on a slow one'));
    assert.ok(g.text.includes('146 left on the list'));
    for (const w of ['4 to 6', 'in March', 'asking to be forgiven']) assert.ok(!g.text.includes(w), w);
});

test('8: Gary, Kim and HaX speech agrees with the sealed-appliance story', () => {
    const gary = ink('m02_npc_gary_whitlock.ink');
    const kim = ink('m02_npc_sarah_kim.ink');
    const hax = ink('m02_phone_agent0x99.ink');
    const bad = /patchable|immediate patching|twenty twenty-one|close the hole|in March|since March/;
    assert.doesNotMatch(gary, bad);
    assert.doesNotMatch(kim, bad);
    assert.ok(gary.includes("I can't patch it"));
    assert.ok(kim.includes('stopped supporting years ago'));
    assert.ok(kim.includes('since May'));
    assert.ok(hax.includes('He asked seven times'));
    assert.ok(!hax.includes('this exact weakness'));
});

test('8b: the Ward 3 store room has one name, the emergency store', () => {
    assert.ok(findAll(SC.rooms, n => n.door_sign === 'Emergency Store').length >= 1);
    assert.ok(findAll(SC, n => n.title === 'Find the PIN safe in the emergency store').length >= 1);
    assert.equal(findAll(SC, n => /Emergency Storage|emergency equipment storage/i.test(`${n.door_sign || ''} ${n.title || ''}`)).length, 0);
});

test('9: no old term anywhere in player-facing text', () => {
    const skipKeys = new Set(['id', 'global', 'globalVariable', 'condition', 'eventPattern', 'targetKnot', '_comment', 'needs']);
    const strings = [];
    const walk = (n, key) => {
        if (key === 'globalVariables') return;
        if (typeof n === 'string') { if (!skipKeys.has(key)) strings.push(n); }
        else if (Array.isArray(n)) n.forEach(x => walk(x, key));
        else if (n && typeof n === 'object') for (const [k, v] of Object.entries(n)) walk(v, k);
    };
    walk(SC, '');
    for (const s of strings) assert.doesNotMatch(s, /escrow|key material|staging cache|press terminal|conference room|unwrap|offline set/i, s.slice(0, 80));
});

test('10: slice 1 review fixes: the old wording is gone and the new is in', () => {
    const gary = ink('m02_npc_gary_whitlock.ink');
    const notes = findAll(SC.rooms, n => n.name === 'Backup Server SSH Notes')[0];
    assert.ok(notes, 'SSH notes object');
    assert.doesNotMatch(notes.text, /keep meaning to rotate/);
    assert.match(notes.text, /Same password since the vendor set the box up/);
    const reward = findAll(SC.rooms, n => typeof n.observations === 'string' && n.observations.startsWith('Lifted from Gary'))[0];
    assert.ok(reward, 'crib sheet reward');
    assert.doesNotMatch(reward.observations, /nobody ever acted on|reused admin password/);
    assert.match(reward.observations, /admin login the vendor told him never to change/);
    const panel = findAll(SC.rooms, n => typeof n.value === 'string' && n.value.startsWith('EMERGENCY POWER STATUS') && n.value.includes('changeover still locked out'));
    assert.ok(panel.length >= 1, 'recovery variant present');
    for (const p of panel) {
        assert.doesNotMatch(p.value, /returning to mains|Backup load easing/);
        assert.match(p.value, /Critical systems coming back online:/);
        assert.match(p.value, /Still on generator until the changeover is released\./);
    }
    assert.ok(!/left the backup server unpatched/.test(RAW));
    assert.ok(RAW.includes('left the old backup appliance in service'));
    assert.ok(!/Never rotated/.test(gary));
    assert.ok(!gary.includes("I can't change it."));
    assert.ok(gary.includes("The vendor said never change it."));
    assert.ok(!RAW.includes('their inside man'));
    assert.ok(RAW.includes('their inside contact --'));
    const directory = textStarting("ST. CATHERINE'S -- CORRIDOR DIRECTORY");
    assert.ok(directory.text.includes('Emergency Store\nfar end of Ward 3'));
    const snags = textStarting('ESTATES -- INTERNAL AUDIT, OUTSTANDING SNAGS');
    assert.ok(snags.text.includes('Emergency store, keypad safe'));
    assert.ok(!/emergency equipment stor/i.test(`${directory.text} ${snags.text}`));
});
