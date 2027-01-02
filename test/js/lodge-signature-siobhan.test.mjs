// Signature tricks slice 7 (eh_lodge): Siobhan's badge, copied with the card copier from the start kit.
// (a) ink gate, grant, failure, cancel and price lines; (b) the start cloner, globals, synced vars, roll and triggers in the
// rendered template; (c) [check] the door log tap emits object_interacted and nothing else in the office does;
// (d) the route fixtures exist. The scenario is the rendered eh_lodge template (plain ruby ERB, no database).
// Run with: bin/test-js test/js/lodge-signature-siobhan.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const inkDir = join(root, 'scenarios/eh_lodge/ink');
const routesDir = join(root, 'scripts/ink_runtime_check/eh_lodge_routes');
const ink = (f) => readFileSync(join(inkDir, f), 'utf8');
const erb = readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');
const rendered = rubySync(['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'], { input: erb, encoding: 'utf8', maxBuffer: 1 << 28 });
assert.equal(rendered.status, 0, rendered.stderr);
const J = JSON.parse(rendered.stdout);
const { matchesWhere } = await import(pathToFileURL(join(root, 'public/break_escape/js/systems/scenario-triggers.js')).href);

test('(a) ink: the option needs the door log tried, the hook heard and no closer; the ink never writes se_intel', () => {
    const s = ink('ded_l_secretary.ink');
    const line = s.split('\n').find((l) => l.startsWith('+') && l.endsWith('-> siobhan_trick'));
    assert.ok(line, 'the option line');
    for (const c of ['lodge_door_log_tried', 'not lodge_door_log_done', 'lodge_card_copier_held', 'siobhan_night_heard', 'not lodge_siobhan_clone_done', 'not siobhan_clone_shown', 'not ded_l_secretary_cold', 'not siobhan_went_cold']) assert.ok(line.includes(c), c);
    assert.ok(/=== siobhan_talk_night ===[\s\S]*~ siobhan_night_heard = true/.test(s), 'the hook sets an NPC-local flag');
    assert.ok(/My badge stays on its lanyard all night\. It's what opens the door log in the office\./.test(s), 'the hook line names what the badge opens');
    assert.ok(!/The office reader wants it/.test(s), 'the hook does not say the badge opens the office door');
    assert.ok(/#clone_keycard:lodge_secretary_card/.test(s));
    assert.ok(/I'd rather keep that on me\. #set_global:siobhan_trick_done:true #set_global:lodge_siobhan_clone_done:true/.test(s));
    assert.ok(/She clips the badge inside her cardigan\./.test(s), 'the failure is seen');
    assert.ok(/siobhan_trick_done or ded_l_secretary_cascade_heard|or siobhan_trick_done or/.test(s), 'a failed try is not a catch');
    const knots = [...s.matchAll(/^=== (siobhan_trick\w*) ===\n([\s\S]*?)(?=^===|^\/\/ What a push)/gm)].map((m) => m[2]).join('\n');
    assert.ok(!/se_intel_/.test(knots), 'no se_intel write beside a grant tag');
});

test('(a) a saved copy charges a granted push; a cancelled one resets the hub flag and costs nothing', () => {
    const s = ink('ded_l_secretary.ink');
    assert.ok(/=== hub ===\n~ siobhan_clone_shown = false/.test(s), 'reset at hub entry');
    const after = s.match(/=== siobhan_trick_after ===\n([\s\S]*?)(?=^===|^\/\/ What a push)/m)[1];
    assert.ok(/lodge_siobhan_clone_done:[\s\S]*lodge_siobhan_push_owed:[\s\S]*-> siobhan_trick_charge ->[\s\S]*-> siobhan_push_close/.test(after));
    assert.ok(/~ siobhan_clone_shown = false\n~ lodge_siobhan_push_owed = false/.test(after));
    const push = s.match(/=== siobhan_trick_push_ok ===\n([\s\S]*?)(?=^===)/m)[1];
    assert.ok(!/se_influence/.test(push), 'the cost waits for a saved copy');
    assert.ok(/=== hub ===[\s\S]*?\{ lodge_siobhan_push_owed:\n\s+\{ lodge_siobhan_clone_done:\n\s+-> siobhan_trick_charge ->/.test(s), 'a reload in the resume gap charges at the next hub entry');
    assert.ok(/=== hub ===[\s\S]*?-> siobhan_trick_charge ->\n\s+- else:\n(?:\s+\/\/.*\n)?\s+~ lodge_siobhan_push_owed = false/.test(s), 'a reload before the save clears the debt, so a later world clone is not charged');
    assert.ok(/=== siobhan_trick_charge ===[\s\S]*?se_influence\(-10, "push_granted"\)/.test(s));
    assert.ok(!/She goes back to her screen/.test(s), 'no throwaway line before a cancelled copy speaks');
});

test('(a) every ink line the slice adds is at most 30 words', () => {
    const s = ink('ded_l_secretary.ink');
    const knots = [...s.matchAll(/^=== (siobhan_trick\w*) ===\n([\s\S]*?)(?=^===|^\/\/ What a push)/gm)].map((m) => m[2]).join('\n');
    const lines = [...knots.matchAll(/^(?:Siobhan Doyle|Narrator): (.*?)(?: #.*)?$/gm)].map((m) => m[1]).concat(['My badge stays on its lanyard all night. It\'s what opens the door log in the office.']);
    assert.ok(lines.length >= 6, String(lines.length));
    for (const l of lines) assert.ok(l.split(/\s+/).length <= 30, l);
    const h = ink('ded_l_handler.ink');
    const hl = h.split('\n').map((l) => l.trim()).find((l) => l.startsWith('The card copier in your kit'));
    assert.ok(hl && hl.split(/\s+/).length <= 30);
    assert.ok(!/office|reader|door|Siobhan/i.test(hl), 'the handler line describes the tool, not where to use it');
});

test('(b) rendered scenario: the start cloner, globals, synced vars, roll and triggers', () => {
    // The copier is in the con artist's kit and at its find spot, not in everyone's start items.
    const cloners = (o, out = []) => {
        if (Array.isArray(o)) o.forEach((x) => cloners(x, out));
        else if (o && typeof o === 'object') { if (o.type === 'rfid_cloner') out.push(o); Object.values(o).forEach((x) => cloners(x, out)); }
        return out;
    };
    const kit = cloners(J.playerRoles), spot = cloners(J.rooms);
    assert.equal(kit.length, 1, 'one role kit holds the copier');
    // Two places outside the kit: the key safe, and Ravi Menon's favour reward. onePerType on both, so never two held.
    assert.deepEqual(spot.map((c) => c.id).sort(), ['card_copier', 'lodge_copier_menon'], 'the key safe and the favour, no other');
    for (const c of [...kit, ...spot]) assert.ok(c.takeable && Array.isArray(c.saved_cards) && c.saved_cards.length === 0);
    for (const c of spot) {
        assert.equal(c.onPickup?.setVariable?.lodge_card_copier_held, true, `${c.id} sets the held flag`);
        assert.equal(c.onePerType, true, `${c.id}: only one of its type can be held`);
    }
    for (const k of ['lodge_door_log_tried', 'lodge_siobhan_clone_done', 'siobhan_trick_done', 'lodge_siobhan_push_owed', 'lodge_door_log_done']) assert.equal(J.globalVariables[k], false, k);
    assert.equal(J.globalVariables.lodge_card_copier_held, false, 'nobody holds the copier until the kit or the find spot says so');
    const r = J.globalVariables.lodge_push_secretary_trick;
    assert.ok(Number.isInteger(r) && r >= 1 && r <= 100);
    const sec = Object.values(J.rooms).flatMap((x) => x.npcs || []).find((n) => n.id === 'ded_l_secretary');
    const sv = J.social.characters.ded_l_secretary.syncedVars;
    for (const k of ['lodge_siobhan_clone_done', 'siobhan_trick_done', 'lodge_siobhan_push_owed', 'lodge_card_copier_held', 'lodge_door_log_done']) assert.ok(sv.includes(k), k);
    assert.equal(sec.rfidCard.card_id, 'lodge_secretary_card');
    const ids = J.triggers.map((t) => t.id);
    const a = J.triggers.find((t) => t.id === 't_lodge_doorlog_tried');
    const b = J.triggers.find((t) => t.id === 't_lodge_siobhan_cloned');
    assert.ok(a && b && ids.filter((i) => i === a.id).length === 1 && ids.filter((i) => i === b.id).length === 1 && a.once && b.once);
    assert.deepEqual(a.actions, [{ type: 'set_global', key: 'lodge_door_log_tried', value: true }]);
    assert.deepEqual(b.actions, [{ type: 'set_global', key: 'lodge_siobhan_clone_done', value: true }]);
});

test('(c) [check] the door log tap fires the trigger and no other office object does', () => {
    const a = J.triggers.find((t) => t.id === 't_lodge_doorlog_tried');
    assert.equal(a.on, 'object_interacted');
    const office = J.rooms.lodge_office;
    const top = office.objects.filter((o) => o.type === 'ops_log_terminal');
    assert.deepEqual(top.map((o) => o.id || o.name).length, 1, 'one top-level ops_log_terminal in the office');
    const door = top[0];
    assert.equal(door.locked, true);
    assert.ok(!door.interactionWarning && !door.blocksSprite, 'no early return before the emit');
    assert.equal(matchesWhere(a.where, { objectType: 'ops_log_terminal', objectName: door.name, roomId: 'lodge_office' }), true);
    for (const o of office.objects.filter((x) => x !== door)) assert.equal(matchesWhere(a.where, { objectType: o.type, objectName: o.name, roomId: 'lodge_office' }), false, `${o.type} does not fire`);
    assert.equal(matchesWhere(a.where, { objectType: 'ops_log_terminal', roomId: 'lodge_server_room' }), false);
    // nested log terminals sit inside PC contents and open through the PC minigame, never through object_interacted
    const nested = office.objects.flatMap((o) => o.contents || []).filter((c) => c.type === 'ops_log_terminal');
    assert.ok(nested.length >= 1, 'nested terminals exist, inside PCs');
    const src = readFileSync(join(root, 'public/break_escape/js/systems/interactions.js'), 'utf8');
    const emit = src.indexOf("emit('object_interacted'");
    assert.ok(emit > 0);
    const fn = src.slice(src.indexOf('function handleObjectInteraction'), emit);
    assert.equal((fn.match(/\breturn;/g) || []).length, 7, 'only the bad-sprite guard, the firstEntry block, the walk-out meet, the high-object gate, the body-search spot, the interactionWarning gate and the repeat-tap guard return before the emit');
    // the body-search spot (body-search.js, 54b6d4d7b3) returns only for its own client-made type; the door log is not one
    assert.ok(/if \(sprite\.scenarioData\?\.type === 'body_search'\) \{ window\.bodySearch\?\.tap\?\.\(sprite\); return; \}/.test(fn) && door.type !== 'body_search', 'the body-search return never applies to the door log');
    // the walk-out meet (room-wake.js) returns only for an NPC sprite; the door log is not one
    assert.ok(/if \(sprite\._isNPC && [^{]*needsMeet[^{]*\{\s*meetThenTalk\(sprite\);\s*return;/.test(fn), 'the walk-out return never applies to the door log');
    // the high-object gate (high-objects.js) only stops an object marked high: true; the door log is not
    assert.ok(/highObjects\?\.gate\?\.\(sprite\)\) return;/.test(fn) && !door.high, 'the high-object gate never applies to the door log');
    assert.ok(/firstEntry\?\.blocksSprite\?\.\(sprite\)\) return;/.test(fn) && /maybeInteractionWarning\(sprite\)\) return;/.test(fn));
    // the repeat-tap guard (#441) only drops a second tap on the sprite whose own click started a scripted call still starting; a first tap on the door log always emits
    assert.ok(/if \(callWasStarting && callOpenedBy && callOpenedBy\.sprite === sprite[^\n]*\) return;/.test(fn), 'the last early return is the repeat-tap guard');
    const handle = src.slice(emit);
    assert.ok(handle.indexOf('lockType') > 0 || handle.indexOf('locked') > 0, 'lock handling follows the emit');
});

test('(d) the route fixtures exist', () => {
    for (const n of ['success', 'failure', 'cancel_retry', 'cold_closed', 'option_gated', 'option_needs_hook', 'price_prompt', 'push_granted', 'push_granted_cancelled', 'option_gone_after_success', 'hook_sets_flag', 'option_gone_after_log', 'option_needs_copier', 'push_reload_gap']) assert.ok(existsSync(join(routesDir, `siobhan_trick_${n}.json`)), n);
});
