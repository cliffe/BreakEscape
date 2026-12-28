// EH early fights, fight B (eh_lodge): a Deep One already standing at the cloakroom's far wall on the first entry,
// and the gating of the lines that follow both fights (Gwen's two asides, Wrona's Eddie exchange, the handler's two
// texts, the debrief credit). Triggers run through the real scenario-triggers and apply-actions; the ink runs in inkjs.
// Assertion messages carry ids and counts only, never scenario text.
// Run with: bin/test-js test/js/eh-lodge-early-deep-b.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, cpSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const template = readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');
function render(seed) {
    const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', `srand(${seed}); puts ERB.new(STDIN.read).result(binding)`],
        { input: template, encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 1 << 28 });
    assert.equal(r.status, 0, r.stderr.slice(0, 500));
    return JSON.parse(r.stdout);
}
const sc = render(1);

const DEEP_B = 'ded_l_early_deep_b';
const roomNpcs = (s) => Object.entries(s.rooms).flatMap(([room, r]) => (r.npcs || []).map((n) => ({ ...n, roomId: room })));
const npcById = (id) => roomNpcs(sc).find((n) => n.id === id);
const deepB = npcById(DEEP_B);
const OURS = /^t_lodge_(early_deep_b|deep_b_)/;
const triggers = sc.triggers.filter((t) => OURS.test(t.id));
const goBelowAction = sc.social.deduction.accusation.onGoBelow.always.find((a) => a.key === 'lodge_gone_below');

// ── engine modules, copied so their relative imports resolve ─────────────────────────────────────────────────────────
const dir = mkdtempSync(join(tmpdir(), 'eh-lodge-early-deep-b-'));
cpSync(join(root, 'public/break_escape/js'), dir, { recursive: true });
writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
globalThis.window = { gameState: { globalVariables: {} }, eventDispatcher: { on() {}, off() {}, emit() {} } };
const load = (p) => import(pathToFileURL(join(dir, p)).href);
const out = { log: console.log, info: console.info, warn: console.warn, error: console.error, debug: console.debug };
console.log = console.info = console.warn = console.debug = console.error = () => {};
test.after(() => Object.assign(console, out));

const { installScenarioTriggers } = await load('systems/scenario-triggers.js');
const { applyActions } = await load('systems/apply-actions.js');
const { writeGlobal } = await load('systems/global-writer.js');

function makeDispatcher() {
    const listeners = new Map();
    return {
        on(name, cb) { listeners.set(name, [...(listeners.get(name) || []), cb]); },
        off(name, cb) { listeners.set(name, (listeners.get(name) || []).filter((f) => f !== cb)); },
        emit(name, data) { (listeners.get(name) || []).slice().forEach((cb) => cb(data, name)); }
    };
}

/** One page load. `save` (globals from an earlier world) makes it a reload. */
function makeWorld(save = null) {
    const g = structuredClone(save ? save.globals : sc.globalVariables);
    const bus = makeDispatcher();
    const w = { g, reveals: 0, hints: 0, influence: 0, visible: save ? save.visible : false };
    window.gameState = { globalVariables: g };
    window.eventDispatcher = bus;
    window.gameScenario = sc;
    delete window.scenarioTriggers;
    window.npcManager = { getNPC: () => null };
    window.npcBehaviorManager = {
        setNPCVisible(id, v) {
            if (id !== DEEP_B) return;
            if (v && !w.visible) w.reveals++;
            w.visible = v;
        }
    };
    window.socialInfluence = { applyAction() { w.influence++; return null; }, getCharacterConfig: () => null };
    window.gameAlert = (message, tone, title) => { w.hints++; w.title = title; };
    window.hintToastMs = () => 3000;
    installScenarioTriggers({ scenario: { ...sc, triggers }, dispatcher: bus, applyActions });
    bus.emit('game_loaded', {});
    w.set = (k, v = true) => writeGlobal(k, v);
    w.enter = (id) => {
        bus.emit('room_entered', { roomId: id });
        bus.emit(`room_entered:${id}`, { roomId: id });
    };
    w.goBelow = () => applyActions([goBelowAction], { source: 'test:go-below' });
    w.save = () => structuredClone({ globals: g, visible: w.visible });
    return w;
}

// ── fight B ──────────────────────────────────────────────────────────────────────────────────────────────────────────
test('1. the record: cloakroom far wall, hidden, hostile, leashed, the agreed numbers', () => {
    assert.ok(deepB, 'record exists');
    assert.equal(deepB.roomId, 'lodge_cloakroom');
    assert.deepEqual([deepB.position.x, deepB.position.y], [9.0, 3.0]);
    assert.equal(deepB.globalVarOnKO, 'lodge_ko_deep_b');
    assert.equal(deepB.behavior.initiallyHidden, true);
    const h = deepB.behavior.hostile;
    assert.deepEqual([h.maxHP, h.attackDamage, h.attackCooldown, h.chaseSpeed, h.aggroDistance, h.revealGraceMs],
        [30, 6, 4200, 90, 192, 1200]);
    assert.equal(h.startHostile, true);
    assert.equal(h.leash, true);
    const a = npcById('ded_l_early_deep_a');
    assert.equal(deepB.spriteSheet, a.spriteSheet);
    assert.equal(deepB.displayName, a.displayName);
});

test('2. the player sees it before it can reach them: the west door is outside its aggro range', () => {
    const door = { x: 0.5, y: 2.5 };
    const px = Math.hypot(deepB.position.x - door.x, deepB.position.y - door.y) * 32;
    assert.ok(px >= 8 * 32, `${Math.round(px)} px from the door`);
    assert.ok(deepB.behavior.hostile.aggroDistance < px, 'idle at its post while the player stands in the doorway');
    assert.equal(sc.rooms.lodge_cloakroom.connections.west, 'lodge_foyer', 'the way out is the foyer');
});

test('3. revealed on the first cloakroom entry only, never twice, and not across a reload', () => {
    const w = makeWorld();
    w.enter('lodge_foyer');
    assert.equal(w.reveals, 0, 'nothing in the foyer');
    w.enter('lodge_cloakroom');
    assert.equal(w.reveals, 1, 'first entry');
    assert.equal(w.g.lodge_deep_b_seen, true);
    w.enter('lodge_foyer');
    w.enter('lodge_cloakroom');
    assert.equal(w.reveals, 1, 'second entry');
    const r = makeWorld(w.save());
    r.enter('lodge_cloakroom');
    assert.equal(r.reveals, 0, 'reload');
    assert.equal(r.visible, true, 'still there after the reload');
});

test('4. never below ground, never after the deduction closes, never after its knock-out', () => {
    const below = makeWorld();
    below.goBelow();
    assert.equal(below.g.lodge_gone_below, true, 'go-below action sets the global');
    below.enter('lodge_cloakroom');
    assert.equal(below.reveals, 0, 'below');
    const closed = makeWorld();
    closed.set('deduction_closed');
    closed.enter('lodge_cloakroom');
    assert.equal(closed.reveals, 0, 'closed');
    const ko = makeWorld();
    ko.set('lodge_ko_deep_b');
    ko.enter('lodge_cloakroom');
    assert.equal(ko.reveals, 0, 'knocked out');
});

test('5. its knock-out gives one lore toast and costs nobody any influence', () => {
    const w = makeWorld();
    w.enter('lodge_cloakroom');
    w.set('lodge_ko_deep_b');
    w.set('lodge_ko_deep_b', false);
    w.set('lodge_ko_deep_b');
    assert.equal(w.hints, 1, 'one toast');
    assert.equal(w.title, '', 'a flavour line has no toast heading');
    assert.equal(w.influence, 0, 'no influence change');
    const lore = triggers.find((t) => t.id === 't_lodge_deep_b_lore');
    assert.ok(lore.actions.every((a) => a.type === 'hint'), 'hint only');
    assert.ok(lore.actions[0].message.split(/\s+/).length <= 14, 'short');
});

test('6. Gwen never "catches" the player over it: no catch or influence is tied to the cloakroom fight', () => {
    const text = (o) => JSON.stringify(o);
    const touching = [...sc.triggers, ...roomNpcs(sc).flatMap((n) => n.eventMappings || [])]
        .filter((t) => /ded_l_early_deep_b|lodge_ko_deep_b|lodge_deep_b_seen|room_entered:lodge_cloakroom/.test(text(t)));
    assert.ok(touching.length >= 2, 'our triggers found');
    for (const t of touching) {
        assert.ok(!/"influence"|"reason":"caught"|ded_l_steward_caught/.test(text(t)), `${t.id || t.eventPattern} carries no catch`);
    }
    assert.ok(!sc.triggers.some((t) => /npc_caught_at_post:ded_l_steward/.test(text(t))), 'Gwen has no post-catch trigger');
});

test('7. a knock-out of the player leaves it at its post: nothing moves or hides it, and it is leashed', () => {
    const refs = [...sc.triggers, ...(sc.timers || []), ...roomNpcs(sc).filter((n) => n.id !== DEEP_B)]
        .filter((t) => JSON.stringify(t).includes(DEEP_B));
    assert.deepEqual(refs.map((t) => t.id), ['t_lodge_early_deep_b'], 'only its own reveal names it');
    assert.equal(deepB.behavior.hostile.leash, true);
    // Its one mapping clears the body, and only once the player has beaten it
    assert.equal(deepB.eventMappings.length, 1);
    assert.match(deepB.eventMappings[0].condition, /^globalVars\.lodge_ko_deep_b === true && /, 'nothing moves or hides it before it is beaten');
});

test('8. no clue: no claim, route, mark or quest names it, in any deal', () => {
    const NAMES = /ded_l_early_deep_b|lodge_ko_deep_b|lodge_deep_b_seen/;
    for (const key of ['social', 'doom', 'objectives', 'logSources', 'accountProfiles', 'credentials']) {
        assert.ok(!NAMES.test(JSON.stringify(sc[key] ?? null)), `${key} names none of them`);
    }
});

// ── the lines after the fights ───────────────────────────────────────────────────────────────────────────────────────
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const compiled = (name) => readFileSync(join(root, `scenarios/eh_lodge/ink/${name}.json`), 'utf8');
function visit(name, vars) {
    const s = new Story(compiled(name));
    s.BindExternalFunction('se_influence', () => 0, false);
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    s.ChoosePathString('start');
    const text = s.ContinueMaximally();
    return { s, text, choices: s.currentChoices.map((c) => c.text) };
}
const pick = (v, re) => {
    const i = v.choices.findIndex((c) => re.test(c));
    assert.ok(i >= 0, `choice ${re.source.slice(0, 12)} present`);
    v.s.ChooseChoiceIndex(i);
    v.text += v.s.ContinueMaximally();
    v.choices = v.s.currentChoices.map((c) => c.text);
    return v;
};
const EDDIE_ASIDE = /Have you seen Eddie/;
const NOISE_ASIDE = /noise in the cloakroom/;
const TICKET = /Mei Lin's bag/; // the claim ticket is Mei Lin's since topic mode
const GWEN = { gwen_met: true, lodge_cloak_ticket_found: true, gwen_night_heard: true };

test('9. Gwen: the noise aside only after fight B is won, once', () => {
    assert.ok(!NOISE_ASIDE.test(visit('ded_l_steward', GWEN).text), 'not before');
    const v = visit('ded_l_steward', { ...GWEN, lodge_ko_deep_b: true });
    assert.ok(NOISE_ASIDE.test(v.text), 'after');
    assert.equal(v.choices.length, 2, 'tell her or not');
    assert.ok(!NOISE_ASIDE.test(visit('ded_l_steward', { ...GWEN, lodge_ko_deep_b: true, gwen_deep_b_noted: true }).text), 'once');
});

test('10. Gwen: one aside per visit, Eddie first, and never with her claim-ticket exchange', () => {
    const both = { ...GWEN, lodge_ko_deep_b: true, lodge_deep_a_turned: true };
    const v = visit('ded_l_steward', both);
    assert.ok(EDDIE_ASIDE.test(v.text) && !NOISE_ASIDE.test(v.text), 'Eddie aside alone');
    pick(v, /gone into the sea/);
    assert.ok(!v.choices.some((c) => TICKET.test(c)), 'no ticket topic after the aside');
    assert.ok(!NOISE_ASIDE.test(v.text), 'no noise aside in the same visit');
    const next = visit('ded_l_steward', { ...both, gwen_eddie_noted: true });
    assert.ok(NOISE_ASIDE.test(next.text), 'noise aside on the next visit');
    pick(next, /dealt with/);
    assert.ok(!next.choices.some((c) => TICKET.test(c)), 'no ticket topic after the noise aside');
    const plain = visit('ded_l_steward', { ...both, gwen_eddie_noted: true, gwen_deep_b_noted: true });
    assert.ok(plain.choices.some((c) => TICKET.test(c)), 'ticket topic back once the asides are done');
});

test('11. Gwen: no Eddie aside unless the scene happened, and none while she is cold', () => {
    assert.ok(!EDDIE_ASIDE.test(visit('ded_l_steward', GWEN).text), 'no scene');
    const cold = visit('ded_l_steward', { ...GWEN, lodge_deep_a_turned: true, lodge_ko_deep_b: true, ded_l_steward_cold: true });
    assert.ok(!EDDIE_ASIDE.test(cold.text) && !NOISE_ASIDE.test(cold.text), 'cold');
});

test('12. Wrona: the Eddie exchange only after the scene, once', () => {
    const W = { wrona_met: true };
    const EX = /Eddie Tarrant turned/;
    assert.ok(!visit('ded_l_wrona', W).choices.some((c) => EX.test(c)), 'not before the scene');
    const v = pick(visit('ded_l_wrona', { ...W, lodge_deep_a_turned: true }), EX);
    assert.ok(/stove/.test(v.text), 'his answer');
    assert.ok(!v.choices.some((c) => EX.test(c)), 'once');
});

// The handler's conditions are plain JS on data and globalVars (eventMappings' condition form)
const handler = roomNpcs(sc).find((n) => n.id === 'ded_l_handler');
const holds = (m, g, value = true) => new Function('data', 'globalVars', `return (${m.condition});`)({ value }, g);
const fam = (handler.eventMappings || []).filter((m) => m.setGlobal?.lodge_eddie_family_told === true);
const after = (handler.eventMappings || []).find((m) => m.eventPattern === 'global_variable_changed:lodge_ko_deep_a');

test('13. handler: the after-fight text needs fight A won above ground; the family text needs badge, notice and the win', () => {
    assert.ok(after?.sendTimedMessage?.waitUntilIdle && after.onceOnly, 'idle, once');
    const g0 = structuredClone(sc.globalVariables);
    assert.equal(holds(after, { ...g0, lodge_ko_deep_a: true }), true);
    assert.equal(holds(after, { ...g0, lodge_ko_deep_a: true, lodge_gone_below: true }), false, 'below');
    assert.equal(holds(after, g0, false), false, 'false value');
    assert.deepEqual(fam.map((m) => m.eventPattern).sort(),
        ['global_variable_changed:lodge_eddie_badge_read', 'global_variable_changed:lodge_eddie_notice_read']);
    const full = { ...g0, lodge_eddie_badge_read: true, lodge_eddie_notice_read: true, lodge_ko_deep_a: true };
    for (const m of fam) {
        assert.equal(holds(m, full), true, 'all three');
        assert.equal(holds(m, { ...full, lodge_ko_deep_a: false }), false, 'no win');
        assert.equal(holds(m, { ...full, lodge_eddie_notice_read: false }), false, 'notice unread');
        assert.equal(holds(m, { ...full, lodge_eddie_family_told: true }), false, 'once');
        assert.ok(m.sendTimedMessage.delay > after.sendTimedMessage.delay, 'later than the first text');
    }
});

test('14. debrief: the Eddie line is in both credit lists, only when the scene happened', () => {
    const lists = [];
    (function walk(o) {
        if (!o || typeof o !== 'object') return;
        if (Array.isArray(o.credits)) lists.push(o.credits);
        Object.values(o).forEach(walk);
    })(sc);
    const hits = lists.map((l) => l.filter((c) => /Eddie Tarrant was never in the circle/.test(c.text || '')));
    assert.equal(hits.filter((h) => h.length === 1).length, 2, 'two lists carry it once');
    for (const h of hits.flat()) assert.equal(h.condition, 'globalVars.lodge_deep_a_turned === true');
});

// ── the body afterwards, and the nudge towards Eddie ─────────────────────────────────────────────────────────────────
const { safeEvaluateCondition } = await load('systems/npc-manager.js');
const mappingHolds = (mapping, globals, data = {}) => {
    window.gameState = { globalVariables: { ...structuredClone(sc.globalVariables), ...globals } };
    return !!safeEvaluateCondition(mapping.condition, data);
};

test('the knocked-out Deep One is cleared only once the player is out of sight of the cloakroom', () => {
    const hides = (deepB.eventMappings || []).filter((m) => m.setVisible === false);
    assert.equal(hides.length, 1);
    const [m] = hides;
    assert.equal(m.eventPattern, 'room_entered');
    const away = Object.keys(sc.rooms).find((r) => !['lodge_cloakroom', 'lodge_foyer'].includes(r));
    assert.equal(mappingHolds(m, { lodge_ko_deep_b: true }, { roomId: away }), true, 'gone once elsewhere');
    assert.equal(mappingHolds(m, { lodge_ko_deep_b: true }, { roomId: 'lodge_foyer' }), false, 'stays in view from the foyer');
    assert.equal(mappingHolds(m, { lodge_ko_deep_b: true }, { roomId: 'lodge_cloakroom' }), false, 'never in the room');
    assert.equal(mappingHolds(m, { lodge_ko_deep_b: false }, { roomId: away }), false, 'a standing one stays');
});

test('opening the tablet case before meeting Eddie brings one text pointing to him', () => {
    const all = npcById('ded_l_handler').eventMappings;
    const nudges = all.filter((m) => m.eventPattern === 'global_variable_changed:lodge_wrona_case_opened' && m.sendTimedMessage);
    assert.equal(nudges.length, 1);
    const [m] = nudges;
    // Order is pinned up to the Deep One's warning text; later work appends after it (older indexes still hold)
    const later = all.slice(all.indexOf(m) + 1, all.findIndex((x) => x.eventPattern === 'global_variable_changed:tide_deep_warned') + 1);
    const told = (x) => /^global_variable_changed:lodge_public_(mail|prints|coats)$/.test(x.eventPattern);
    // 1be186da8e: the laptop text's pair (the desktop opened, then the nudge), appended last
    const laptop = (x) => x.eventPattern === 'laptop_desktop_opened' || x.eventPattern === 'global_variable_changed:lodge_laptop_nudge';
    assert.deepEqual(later.filter(laptop).map((x) => x.eventPattern), ['laptop_desktop_opened', 'global_variable_changed:lodge_laptop_nudge']);
    // The gun warning's two texts (pickup, first draw), appended last
    const gun = (x) => x.eventPattern === 'item_picked_up:revolver' || x.eventPattern === 'global_variable_changed:lodge_gun_warned';
    // The Deep One's warning text (tide slice 5), appended last, once
    const tide = (x) => x.eventPattern === 'global_variable_changed:tide_deep_warned';
    assert.deepEqual(later.slice(-1).map((x) => x.eventPattern), ['global_variable_changed:tide_deep_warned']);
    assert.equal(later.filter(tide).length, 1);
    // rows retired with topicClues keep their slot under a pattern nothing emits
    const retired = (x) => /_retired$/.test(x.eventPattern);
    assert.ok(later.every((x) => (x.completeTask || x.skipTask) === 'lodge_ready_below' || retired(x) || told(x) || laptop(x) || gun(x) || tide(x)), 'only the go-below task entries, the public-clues text, the laptop text, the gun warning and the tide warning were appended after it, so older mapping indexes hold');
    assert.equal(m.onceOnly, true);
    assert.equal(mappingHolds(m, { lodge_wrona_case_opened: true }), true, 'not met');
    assert.equal(mappingHolds(m, { lodge_wrona_case_opened: true, lodge_eddie_met: true }), false, 'met: the scene comes instead');
    assert.equal(mappingHolds(m, { lodge_wrona_case_opened: true, lodge_gone_below: true }), false, 'too late');
});

test('every deep one met above ground is marked a creature, so fighting it is never "seen fighting"', () => {
    const above = roomNpcs(sc).filter((n) => /^deep_one/.test(n.spriteSheet || '') && n.behavior?.hostile && !/undercroft/.test(n.roomId));
    assert.ok(above.some((n) => n.id === DEEP_B) && above.some((n) => n.id === 'ded_l_early_deep_a'), 'both early ones are covered');
    for (const n of above) assert.equal(n.tideCreature, true, n.id);
});
