// Signature tricks slice 9 (eh_lodge): Kwame's card on Ravi.
// (a) the route is an npc route on Menon B closed by barman_trick_done; (b) the grant sits after the give in the success knot only;
// (c) the slip triggers: the slip sets its flag, the card takes the slip back and grants nothing, Kwame keeps the slip on a failed try;
// (d) the card is gated on the slip and dealt; (e) the failure triggers Menon's warning: -10 once, one stage, skipped when Cold or Burned;
// (f) the once-guards on every influence write in the barman ink.
// The scenario is the rendered eh_lodge template (plain ruby ERB, no database); the influence side runs on the real
// social-influence and scenario-triggers modules. No static import is added, so the harness copy lists do not change.
// Run with: bin/test-js test/js/lodge-signature-kwame.test.mjs
import './helpers/phaser-alive-fs.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const rendered = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
    { input: readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 1 << 28 });
assert.equal(rendered.status, 0, rendered.stderr);
const J = JSON.parse(rendered.stdout);
const ink = readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_barman.ink'), 'utf8');
const menonInk = readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_menon.ink'), 'utf8');
const knot = (src, name) => {
    const i = src.indexOf(`=== ${name} ===`);
    assert.ok(i >= 0, name);
    const j = src.indexOf('\n===', i + 5);
    return src.slice(i, j < 0 ? undefined : j);
};
const braceBlock = (src, from) => {
    const start = src.indexOf('{', from);
    assert.ok(start >= 0, 'guard opening');
    let depth = 0;
    for (let j = start; j < src.length; j++) {
        if (src[j] === '{') depth++;
        else if (src[j] === '}') {
            depth--;
            if (depth === 0) return { start, end: j + 1, text: src.slice(start, j + 1) };
        }
    }
    assert.fail('unclosed guard');
};
const guardBlocks = (src, marker) => {
    const blocks = [];
    let from = 0;
    while (from < src.length) {
        const i = src.indexOf(marker, from);
        if (i < 0) break;
        const b = braceBlock(src, i);
        blocks.push(b);
        from = b.end;
    }
    return blocks;
};
const withoutBlocks = (src, blocks) => {
    let out = src;
    for (const b of [...blocks].reverse()) out = out.slice(0, b.start) + out.slice(b.end);
    return out;
};
const allNpcs = Object.values(J.rooms).flatMap((r) => r.npcs || []);
const kwame = allNpcs.find((n) => n.id === 'ded_l_barman');
const trig = (id) => J.triggers.find((x) => x.id === id);

test('Menon B has a barman npc route closed by a failed try, beside its two others', () => {
    const routes = J.social.intelFacts.lodge_menon_b.deduction.routes;
    assert.equal(routes.length, 3);
    const r = routes.find((x) => x.via === 'npc' && x.id === 'ded_l_barman');
    assert.ok(r, 'barman route');
    assert.deepEqual(r.closedBy, ['barman_trick_done', 'ded_l_barman_reported']);
    assert.equal(r.room, 'lodge_bar');
    assert.equal(r.place, "Bar: Kwame's card on Ravi");
    assert.ok(!Object.values(J.social.intelFacts).some((f) => (f.deduction?.routes || []).some((x) => x.id === 'ded_l_barman' && f !== J.social.intelFacts.lodge_menon_b)), 'no other cell');
});

test('the fact is granted after the give, in the success knot only', () => {
    const tags = ink.match(/#grant_fact:lodge_menon_b/g) || [];
    assert.equal(tags.length, 1);
    const k = knot(ink, 'kwame_trick_grant');
    assert.ok(k.indexOf('#give_item:notes:lodge_kwame_menon_card') >= 0);
    assert.ok(k.indexOf('#give_item:notes:lodge_kwame_menon_card') < k.indexOf('#grant_fact:lodge_menon_b'));
    for (const n of ['kwame_trick', 'kwame_trick_price', 'kwame_trick_push', 'kwame_trick_push_ok']) {
        assert.ok(!knot(ink, n).includes('grant_fact'), `${n} grants nothing`);
    }
});

test('a lost roll sets the done flag and never reaches the grant knot; the option is gated', () => {
    const lost = knot(ink, 'kwame_trick_push');
    assert.match(lost, /barman_trick_done = true/);
    const lossStart = lost.indexOf('barman_trick_done = true');
    assert.ok(!lost.slice(lossStart).includes('-> kwame_trick_grant'), 'loss branch does not divert to the grant');
    // The option sits in a sub-choice under the glasses topic, not small talk (the hub would crowd), gated on the slip and a first meeting with Ravi.
    assert.ok(knot(ink, 'kwame_glasses_more').includes('[Ravi carries nothing in that laptop bag but cables. #kind:trick]'), 'option present');
    assert.ok(!knot(ink, 'hub').includes('Ravi carries nothing'), 'not on the hub');
    assert.ok(knot(ink, 'kwame_glasses').includes('-> kwame_glasses_offers'), 'glasses topic leads to the offers');
    assert.ok(knot(ink, 'kwame_glasses_offers').includes('-> kwame_glasses_more'), 'gate sits with the offers');
    assert.ok(!knot(ink, 'kwame_talk_bar').includes('kwame_glasses_more'), 'small talk does not open the trick');
    const gateBlock = knot(ink, 'kwame_glasses_offers');
    assert.ok(gateBlock.includes('lodge_bar_tabs_read and (lodge_topic_mode or pq_ded_l_menon_taken)'), 'gate line present');
    for (const g of ['lodge_bar_tabs_read', 'pq_ded_l_menon_taken', 'not barman_trick_done', 'not barman_trick_won', 'not ded_l_barman_reported', 'ded_l_barman_influence > -40', 'not se_intel_lodge_menon_b']) {
        assert.ok(gateBlock.includes(g), `option gate has ${g}`);
    }
});

test('Kwame has no bark mapping for the failure; his eventMappings are unchanged', () => {
    assert.ok(!kwame.eventMappings.some((m) => /barman_trick|kwame_trick/.test(m.eventPattern || '')), 'no failure bark');
    // His one older mapping (the S8d staff bark) is unchanged and first; the rest are tide slice 5's run-out set, by name.
    assert.deepEqual(kwame.eventMappings[0], {
        _comment: "S8d: staff are not members and cannot be accused. First punch gets a plain bark saying so (same mechanism as the members' S7d first-punch bark). Appended last.",
        eventPattern: 'npc_shrugged_off:ded_l_barman',
        onceOnly: true,
        bark: 'I pour the drinks. Staff, not a member.',
    });
    const runOut = [
        'global_variable_changed:tide_deep_in', 'global_variable_changed:tide_deep_in',
        'global_variable_changed:tide_deep_clear', 'global_variable_changed:tide_deep_clear',
        'npc_arrived:ded_l_barman',
        'game_loaded', 'game_loaded', 'game_loaded', 'game_loaded',
        'room_entered:lodge_bar', 'room_entered:lodge_bar', 'room_entered:lodge_bar', 'room_entered:lodge_bar',
    ];
    // Later work may append after them
    assert.deepEqual(kwame.eventMappings.slice(1, 1 + runOut.length).map((m) => m.eventPattern), runOut);
});

test('the slip is a takeable counter checklist object (a notes item cannot be removed); picking it up sets its flag; the card takes it back and grants nothing', () => {
    const slip = J.rooms.lodge_bar.objects.find((o) => o.id === 'lodge_bar_tab_slip');
    assert.ok(slip && slip.takeable && slip.type === 'checklist');
    assert.match(slip.observations, /R\. Menon, AV desk: coffee, black, never spirits/);
    const f = trig('t_lodge_bar_tab_slip_found');
    assert.equal(f.on, 'item_picked_up:checklist');
    assert.equal(f.where.itemId, 'lodge_bar_tab_slip');
    assert.equal(f.once, true);
    assert.deepEqual(f.actions, [{ type: 'set_global', key: 'lodge_bar_tabs_read', value: true }]);
    const back = trig('t_lodge_kwame_slip_back');
    assert.deepEqual(back.actions.map((a) => a.type), ['remove_item']);
    assert.equal(back.actions[0].item, 'lodge_bar_tab_slip');
    assert.equal(back.where.itemId, 'lodge_kwame_menon_card');
    assert.equal(back.condition, '!globalVars.barman_trick_done');
    assert.equal(back.once, true);
    const keeps = trig('t_lodge_kwame_keeps_slip');
    assert.deepEqual(keeps.actions.map((a) => a.type), ['remove_item']);
    assert.equal(keeps.on, 'global_variable_changed:barman_trick_done');
    assert.deepEqual(keeps.where, { value: true });
    assert.equal(keeps.once, true);
});

test('the card is gated on the slip and dealt with exactly the hip-flask clean variant', () => {
    const c = kwame.itemsHeld.find((i) => i.id === 'lodge_kwame_menon_card');
    assert.deepEqual(c.giveRequires, { holding: 'lodge_bar_tab_slip' });
    const e = J.social.deduction.roleSets.texts.find((x) => x.id === 'lodge_kwame_menon_card');
    assert.equal(e.member, 'ded_l_menon');
    assert.equal(e.slot, 'B');
    assert.deepEqual(Object.keys(e.clean), ['hip_flask']);
    assert.match(e.mark, /laptop bag/);
    assert.match(e.clean.hip_flask, /laptop bag/);
    assert.ok(!/flight case|duffel|sleeve|forearm/.test(e.mark + e.clean.hip_flask), 'names only the laptop bag');
    const sv = J.social.characters.ded_l_barman.syncedVars;
    assert.ok(sv.includes('barman_trick_done') && sv.includes('barman_trick_won'), 'synced vars');
    for (const k of ['lodge_bar_tabs_read', 'barman_trick_done', 'barman_trick_won', 'lodge_menon_warned_kwame', 'lodge_push_barman_trick']) assert.ok(k in J.globalVariables, `global ${k}`);
});

// ── the warning: the real trigger through the real influence and trigger systems ──
const dir = mkdtempSync(join(tmpdir(), 'lodge-sig-kwame-'));
const copy = (src, name, fix = (s) => s) => writeFileSync(join(dir, name), fix(readFileSync(join(js, src), 'utf8')));
copy('systems/npc-conversation-state.js', 'npc-conversation-state.mjs');
copy('systems/global-writer.js', 'global-writer.mjs');
copy('systems/social-influence.js', 'social-influence.mjs', (s) => s.replace("'./global-writer.js'", "'./global-writer.mjs'"));
copy('utils/parse-literal.js', 'parse-literal.mjs');
copy('utils/global-condition.js', 'global-condition.mjs', (s) => s.replace("'./parse-literal.js'", "'./parse-literal.mjs'"));
copy('systems/scenario-triggers.js', 'scenario-triggers.mjs',
    (s) => s.replace("'../utils/global-condition.js'", "'./global-condition.mjs'").replace("'./global-writer.js'", "'./global-writer.mjs'"));
const quiet = (fn) => {
    const l = console.log, w = console.warn, e = console.error;
    console.log = () => {}; console.warn = () => {}; console.error = () => {};
    try { return fn(); } finally { console.log = l; console.warn = w; console.error = e; }
};
globalThis.window = { gameState: { globalVariables: {} }, lockRef: (i) => i?.opens_lock, eventDispatcher: { on() {}, off() {}, emit() {} } };
const { default: stateSingleton } = await import(pathToFileURL(join(dir, 'npc-conversation-state.mjs')).href);
const StateManager = stateSingleton.constructor;
const { installSocialInfluence } = await import(pathToFileURL(join(dir, 'social-influence.mjs')).href);
const { installScenarioTriggers } = await import(pathToFileURL(join(dir, 'scenario-triggers.mjs')).href);

function makeDispatcher() {
    const listeners = new Map();
    return {
        on(name, cb) { listeners.set(name, [...(listeners.get(name) || []), cb]); },
        off(name, cb) { listeners.set(name, (listeners.get(name) || []).filter((f) => f !== cb)); },
        emit(name, data) { (listeners.get(name) || []).slice().forEach((cb) => cb(data)); }
    };
}
const menon = J.social.characters.ded_l_menon;
const warns = trig('t_lodge_kwame_warns_menon');
function setup({ influence = 0, cold = false, burned = false } = {}) {
    const sc = { globalVariables: {}, triggers: [warns], social: { characters: { ded_l_menon: menon } } };
    for (const [k, v] of Object.entries(J.globalVariables)) if (/^(ded_l_menon_|barman_trick_done|lodge_menon_warned_kwame)/.test(k)) sc.globalVariables[k] = v;
    const dispatcher = makeDispatcher();
    const manager = new StateManager();
    const g = { ...sc.globalVariables, ded_l_menon_influence: influence, ded_l_menon_cold: cold, ded_l_menon_burned: burned };
    globalThis.window = {
        gameScenario: sc, gameState: { globalVariables: g }, eventDispatcher: dispatcher, npcConversationStateManager: manager,
        npcManager: { inkEngineCache: new Map() }, stateSync: { sync() {} }, lockRef: (i) => i?.opens_lock
    };
    manager.setDeclaredGlobals(Object.keys(sc.globalVariables));
    const hooks = { now: () => 1000, wallSeconds: () => 1_700_000_000, toast() {}, endConversation() {}, setHostile() {} };
    const service = quiet(() => installSocialInfluence({ scenario: sc, dispatcher, hooks }));
    const applyActions = (actions) => actions.forEach((a) => quiet(() => service.applyAction(a, {})));
    installScenarioTriggers({ scenario: sc, dispatcher, applyActions });
    dispatcher.emit('game_loaded', {});
    return { service, g, dispatcher };
}
const fail = (s, value = true) => quiet(() => s.dispatcher.emit('global_variable_changed:barman_trick_done', { name: 'barman_trick_done', value, oldValue: !value }));

test('the warning trigger is -10, one stage, once, and reads the Cold and Burned flags', () => {
    const a = warns.actions[0];
    assert.deepEqual({ type: a.type, npc: a.npc, delta: a.delta, oneStage: a.oneStage, once: a.once }, { type: 'influence', npc: 'ded_l_menon', delta: -10, oneStage: true, once: 'lodge_menon_warned_kwame' });
    assert.equal(warns.on, 'global_variable_changed:barman_trick_done');
    assert.deepEqual(warns.where, { value: true });
    assert.equal(warns.condition, 'globalVars.ded_l_menon_cold !== true && globalVars.ded_l_menon_burned !== true');
});

test('a failed try costs Menon 10 once; a second fire applies nothing; a value of false applies nothing', () => {
    const s = setup();
    fail(s, false);
    assert.equal(s.service.getInfluence('ded_l_menon'), 0, 'value false');
    fail(s);
    assert.equal(s.service.getInfluence('ded_l_menon'), -10);
    fail(s);
    assert.equal(s.service.getInfluence('ded_l_menon'), -10, 'second fire applies nothing');
});

test('Cold or Burned Menon is skipped, and the once flag is not spent', () => {
    let s = setup({ influence: -45, cold: true });
    quiet(() => s.service.setInfluence('ded_l_menon', -45, 'test'));
    s.g.ded_l_menon_cold = true;
    fail(s);
    assert.equal(s.service.getInfluence('ded_l_menon'), -45);
    assert.equal(s.g.lodge_menon_warned_kwame, false);
    s = setup({ influence: -70, cold: true, burned: true });
    quiet(() => s.service.setInfluence('ded_l_menon', -70, 'test'));
    s.g.ded_l_menon_cold = true; s.g.ded_l_menon_burned = true;
    fail(s);
    assert.equal(s.service.getInfluence('ded_l_menon'), -70);
});

test('oneStage holds a -30 test delta to one boundary', () => {
    const s = setup();
    quiet(() => s.service.setInfluence('ded_l_menon', -15, 'test'));
    quiet(() => s.service.applyAction({ ...JSON.parse(JSON.stringify(warns.actions[0])), delta: -30, once: undefined }, {}));
    assert.ok(s.service.getInfluence('ded_l_menon') > -40, `stays above Cold, got ${s.service.getInfluence('ded_l_menon')}`);
    assert.equal(s.g.ded_l_menon_cold, false);
});

test("Menon's warned line is said once, ahead of the heard line, and sets his heard and cool flags", () => {
    const hub = knot(menonInk, 'hub');
    const a = hub.indexOf('lodge_menon_warned_kwame and not menon_kwame_noted');
    const b = hub.indexOf('ded_l_menon_heard and not menon_heard_noted');
    const c = hub.indexOf('ded_l_menon_wary and ded_l_menon_influence < -10');
    assert.ok(a > 0 && a < b && b < c, 'warned branch sits before the heard and wary branches');
    const branch = hub.slice(a, b);
    for (const s of ['menon_kwame_noted = true', 'menon_heard_noted = true', 'menon_cool_noted = true', 'lodge_nar_cool = true']) assert.ok(branch.includes(s), s);
    assert.match(knot(menonInk, 'start'), /lodge_menon_warned_kwame and not menon_kwame_noted and not ded_l_menon_burned: -> hub/);
});

test('every influence write in the barman ink sits behind a once-guard flag', () => {
    const lines = ink.split('\n');
    lines.forEach((l, i) => {
        if (!/~[^\n]*se_influence\(/.test(l) || /^=== function/.test(l)) return;
        const above = lines.slice(Math.max(0, i - 3), i).join('\n');
        assert.match(above, /\{ not kwame_\w+_counted:|\{ not kwame_\w+_counted and/, `line ${i + 1} is guarded: ${l.trim()}`);
    });
});

test('FIX1: the slip sits on the bar counter clear of Wrona and the other items, with a paper sprite; the ticket text names a real place', () => {
    const bar = J.rooms.lodge_bar.objects;
    const slip = bar.find((o) => o.id === 'lodge_bar_tab_slip');
    assert.equal(slip.sprite, 'notes1');
    assert.ok(slip.position.y >= 3.44 && slip.position.y <= 4.38, 'on the counter rows');
    const wrona = Object.values(J.rooms).flatMap((r) => r.npcs || []).find((n) => n.id === 'ded_l_wrona');
    const px = (a, b) => Math.hypot((a.x - b.x) * 32, (a.y - b.y) * 32);
    assert.ok(px(slip.position, wrona.position) >= 24, 'a tap on the slip cannot hit Wrona');
    for (const o of bar) {
        if (o === slip || typeof o.position?.x !== 'number') continue;
        assert.ok(px(slip.position, o.position) > 32, `${o.id} is outside the slip's interaction range`);
    }
    const ticket = J.rooms.lodge_foyer.objects.find((o) => o.id === 'lodge_cloak_ticket');
    assert.equal(ticket.sprite, 'notes1');
    assert.ok(!/bench/.test(ticket.observations), 'no bench in the foyer');
});

test('FIX1: Menon\'s warning is checked before his Cold greeting; Gwen\'s trick influence writes are once-guarded (PUSH-COLD: the granted -10 is marked due inside the guard and charged after the clue)', () => {
    const hub = knot(menonInk, 'hub');
    assert.ok(hub.indexOf('- lodge_menon_warned_kwame and not menon_kwame_noted:') < hub.indexOf('- ded_l_menon_cold:'));
    const gwen = readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_steward.ink'), 'utf8');
    const lost = knot(gwen, 'gwen_trick_push');
    const freshBlocks = guardBlocks(lost, '{ fresh:');
    assert.ok(freshBlocks.length >= 1, 'fresh guard present');
    assert.ok(freshBlocks.some((b) => b.text.includes('se_influence(-20')), 'failure influence sits inside a fresh guard');
    assert.ok(freshBlocks.some((b) => b.text.includes('-> gwen_stage_after(before - 20)')), 'stage-after sits inside a fresh guard');
    const lostOutside = withoutBlocks(lost, freshBlocks);
    assert.ok(!lostOutside.includes('gwen_stage_after'), 'stage-after is not outside the fresh guards');
    assert.ok(!lostOutside.includes('se_influence(-20'), 'failure influence is not outside the fresh guards');
    const granted = knot(gwen, 'gwen_trick_push_ok');
    const counted = guardBlocks(granted, '{ not gwen_trick_push_counted:');
    assert.equal(counted.length, 1, 'push_granted once-guard');
    assert.ok(counted[0].text.includes('lodge_gwen_push_due = true'), 'the push_granted charge is marked due inside the counted guard');
    assert.ok(!withoutBlocks(granted, counted).includes('lodge_gwen_push_due'), 'the due mark is not outside the counted guard');
    assert.ok(!granted.includes('se_influence('), 'no charge before the clue line');
});
