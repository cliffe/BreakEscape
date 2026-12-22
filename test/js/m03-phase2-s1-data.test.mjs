// m03 Phase 2 slice 1 (data): the new globals, the timers and HUD, the market board and the lighting
// entries, read through the real evaluators (timer dispatcher, HUD, conditional text, lighting's
// condition evaluator). Also: a game with none of the new flags set shows no clock and no board change.
// Run with: node --test test/js/m03-phase2-s1-data.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const quiet = (fn) => { const s = [console.log, console.warn]; console.log = console.warn = () => {}; try { return fn(); } finally { [console.log, console.warn] = s; } };

const script = `$stdout = File.open(File::NULL, 'w'); $stderr = File.open(File::NULL, 'w')
  require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
  json, = render_erb_to_json(File.join(${JSON.stringify(root)}, 'scenarios/m03_ghost_in_the_machine/scenario.json.erb'))
  STDOUT.puts JSON.generate(json)`;
const out = rubySync(['-e', script], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const sc = JSON.parse(out.stdout.slice(out.stdout.indexOf('{')));

globalThis.window = { gameState: { globalVariables: {} }, eventDispatcher: { on() {}, off() {}, emit() {} } };
const applyUrl = dataUrl('export function applyActions() { return []; }');
const { ScenarioTimerDispatcher } = await import(dataUrl(readFileSync(join(js, 'ui/scenario-timer-dispatcher.js'), 'utf8').split("'../utils/parse-literal.js'").join(`'${pathToFileURL(join(js, 'utils/parse-literal.js')).href}'`).split("'../systems/apply-actions.js'").join(`'${applyUrl}'`)));
const { ScenarioTimerUI } = await import(dataUrl(readFileSync(join(js, 'ui/scenario-timer.js'), 'utf8').split("'../utils/parse-literal.js'").join(`'${pathToFileURL(join(js, 'utils/parse-literal.js')).href}'`).split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)));
const { evaluateGlobalCondition, resolveConditionalText } = await import(join(js, 'utils/conditional-text.js'));

const NEW = ['terry_to_sterling', 'terry_walk_started', 'sterling_alerted', 'sterling_clock_armed', 'sterling_gone', 'next_site_sold', 'sites_phoned', 'bag_seen'];
const timer = (id) => sc.timers.find(t => t.id === id);
const fakeDom = () => {
    globalThis.document = { getElementById: () => null, body: { appendChild() {} },
        createElement: () => ({ style: {}, textContent: '', classList: { add() {}, remove() {} }, appendChild() {} }) };
};
const hud = (globals, started = {}) => {
    fakeDom();
    window.scenarioTimerDispatcher = undefined;
    window.gameState.globalVariables = { ...baseGlobals(), ...globals };
    const ui = quiet(() => new ScenarioTimerUI(null, sc));
    clearInterval(ui.tickInterval);
    for (const [id, ago] of Object.entries(started)) ui._timerStartTimes.set(id, Date.now() - ago);
    quiet(() => ui._tick());
    return ui;
};
const baseGlobals = () => ({ ...sc.globalVariables });

test('the new globals are declared, boolean and false', () => {
    for (const g of NEW) assert.strictEqual(sc.globalVariables[g], false, g);
});

test('timers and HUD: the planned timers and maxClocks 2', () => {
    assert.deepEqual(sc.timers.map(t => t.id), ['next_site_sale', 'sterling_leaves', 'terry_reaches_sterling', 'sterling_warning']);
    assert.deepEqual(sc.timerHud, { maxClocks: 2 });
    const sale = timer('next_site_sale'), leave = timer('sterling_leaves'), terry = timer('terry_reaches_sterling');
    assert.equal(sale.startOnGlobal, 'flag_ftp_submitted'); assert.equal(sale.cancelOnGlobal, 'danny_named_sites');
    assert.equal(sale.delayMs, 1200000); assert.equal(sale.showCountdown, true); assert.deepEqual(sale.setGlobal, { next_site_sold: true });
    assert.equal(leave.startOnGlobal, 'sterling_clock_armed'); assert.equal(leave.cancelOnGlobal, 'victoria_fate');
    assert.equal(leave.delayMs, 480000); assert.deepEqual(leave.setGlobal, { sterling_gone: true });
    assert.equal(terry.startOnGlobal, 'terry_walk_started'); assert.equal(terry.delayMs, 20000);
    assert.equal(terry.showCountdown, false); assert.equal(terry.condition, "globalVars.guard_knocked_out !== true && globalVars.guard_attacking !== true && globalVars.victoria_fate === ''"); assert.deepEqual(terry.setGlobal, { sterling_alerted: true });
    for (const t of [sale, leave, terry]) assert.equal(t.waitUntilIdle, true);
    // every start/cancel/set global is declared
    for (const t of sc.timers) for (const g of [t.startOnGlobal, t.cancelOnGlobal, ...Object.keys(t.setGlobal || {})].filter(Boolean)) assert.ok(g in sc.globalVariables, `${t.id}: ${g}`);
});

test('timer conditions use only forms the HUD evaluator supports (no || , no !(...), no value)', () => {
    for (const t of sc.timers.filter(t => t.condition)) {
        assert.doesNotMatch(t.condition, /\|\||!\s*\(|\bvalue\b|\(/, t.id);
    }
});

test('dispatcher evaluator: sale and Sterling conditions', () => {
    const d = quiet(() => new ScenarioTimerDispatcher(sc, {}));
    const sale = timer('next_site_sale').condition, leave = timer('sterling_leaves').condition;
    const g = baseGlobals();
    assert.equal(d._evaluateCondition(sale, g), true);
    // Slice 3 (R2 m1): the sale goes ahead after a Danny KO, so danny_ko no longer hides the clock.
    assert.equal(d._evaluateCondition(sale, { ...g, danny_ko: true }), true);
    assert.equal(d._evaluateCondition(sale, { ...g, danny_fate: 'protected' }), false);
    assert.equal(d._evaluateCondition(sale, { ...g, danny_fate: 'exposed' }), true);
    assert.equal(d._evaluateCondition(sale, { ...g, danny_named_sites: true }), false);
    assert.equal(d._evaluateCondition(sale, { ...g, debrief_played: true }), false);
    assert.equal(d._evaluateCondition(sale, { ...g, sale_offer_closed: true }), false);
    assert.equal(d._evaluateCondition(leave, g), true);
    for (const fate of ['recruited', 'arrested', 'escaped', 'ko']) assert.equal(d._evaluateCondition(leave, { ...g, victoria_fate: fate }), false, fate);
    assert.equal(d._evaluateCondition(leave, { ...g, debrief_played: true }), false);
});

test('HUD evaluator agrees with the dispatcher on every sale and Sterling case', () => {
    const d = quiet(() => new ScenarioTimerDispatcher(sc, {}));
    const cases = [{}, { danny_ko: true }, { danny_fate: 'protected' }, { danny_fate: 'exposed' }, { danny_named_sites: true }, { debrief_played: true }, { sale_offer_closed: true },
        { victoria_fate: 'arrested' }, { victoria_fate: 'ko' }];
    for (const c of cases) {
        const g = { ...baseGlobals(), ...c };
        const ui = hud({ ...c, flag_ftp_submitted: true, sterling_clock_armed: true }, { next_site_sale: 1000, sterling_leaves: 1000 });
        const saleShown = [ui.labelElement.textContent, ui.label2Element.textContent].includes('NEXT HOSPITAL SALE');
        const leaveShown = [ui.labelElement.textContent, ui.label2Element.textContent].includes('STERLING LEAVING');
        assert.equal(saleShown, d._evaluateCondition(timer('next_site_sale').condition, g), 'sale ' + JSON.stringify(c));
        assert.equal(leaveShown, d._evaluateCondition(timer('sterling_leaves').condition, g), 'leave ' + JSON.stringify(c));
    }
    delete globalThis.document;
});

// After an arrest next_site_sold is still false, so a reload restarts the sale timer. It must
// stay off the HUD and set nothing when it runs out.
test('reload after the arrest: the sale timer is hidden and sets nothing', () => {
    const globals = { ...baseGlobals(), flag_ftp_submitted: true, victoria_fate: 'arrested', sale_offer_closed: true };
    const ui = hud(globals, { next_site_sale: 1000 });
    assert.notEqual(ui.labelElement.textContent, 'NEXT HOSPITAL SALE');
    delete globalThis.document;
    window.gameState.globalVariables = globals;
    const t0 = Date.now();
    const d = quiet(() => new ScenarioTimerDispatcher(sc, { startTime: t0 }));
    quiet(() => { d.update(t0 + 1000); d.update(t0 + 1200000 * 3); });
    assert.equal(window.gameState.globalVariables.next_site_sold, false);
});

test('HUD: both clocks show together, soonest first, each with its own time', () => {
    const ui = hud({ flag_ftp_submitted: true, sterling_clock_armed: true }, { next_site_sale: 1000, sterling_leaves: 1000 });
    assert.equal(ui.labelElement.textContent, 'STERLING LEAVING');
    assert.equal(ui.label2Element.textContent, 'NEXT HOSPITAL SALE');
    assert.match(ui.clockElement.textContent, /^0[78]:\d\d$/);
    assert.match(ui.clock2Element.textContent, /^(19|20):\d\d$/);
    delete globalThis.document;
});

test('a game with none of the new flags: no clock on the HUD, the hidden Terry timer never shows', () => {
    const ui = hud({}, {});
    assert.equal(ui.clockElement.textContent, '');
    assert.equal(ui.labelElement.textContent, '');
    // even with Terry's trigger on, its timer has showCountdown false: no clock
    const ui2 = hud({ terry_walk_started: true }, { terry_reaches_sterling: 1000 });
    assert.equal(ui2.clockElement.textContent, '');
    delete globalThis.document;
});

const board = () => sc.rooms.server_room.objects.find(o => o.id === 'market_board_screen');
const lightEmitter = (list, g) => (Array.isArray(list) ? list : [list]).find(v => !v.condition || evaluateGlobalCondition(v.condition, g));

test('market board: readable, as-type claim, text variants first match wins', () => {
    const b = board();
    assert.equal(b.position, 'as-type:market_board'); assert.equal(b.readable, true); assert.equal(b.takeable, false);
    // m3: a live display, read in place, never filed as a stale Notepad copy
    assert.equal(b.readDisplay, 'gameDisplay'); assert.equal(b.addToNotes, false);
    const text = (g) => resolveConditionalText(b.text, b.textVariants, { ...baseGlobals(), ...g });
    assert.match(text({}), /^Zero Day marketplace\. Next lot: healthcare package, FTP build matched\. Reserve met soon\.$/);
    assert.match(text({ next_site_sold: true }), /^SOLD\./);
    assert.match(text({ danny_named_sites: true }), /^LOT WITHDRAWN\./);
    assert.match(text({ next_site_sold: true, danny_named_sites: true }), /^SOLD\./, 'sold then named still reads SOLD');
    assert.match(text({ sale_offer_closed: true }), /^LOT WITHDRAWN\./, 'phone seized with the offer unanswered');
    assert.match(text({ sale_offer_closed: true, next_site_sold: true }), /^SOLD\./, 'accepted in the room reads SOLD');
    assert.doesNotMatch(JSON.stringify(b), /Sable|Sterling|buyer's name/i, 'no gated names');
});

test('server room emitter: prefix key only, green by default, red once sold, full definitions', () => {
    const em = sc.rooms.server_room.lighting.emitters;
    assert.ok(Array.isArray(em.market_board));
    assert.equal(em.market_board_screen, undefined, 'no id key beside the prefix key');
    assert.deepEqual(lightEmitter(em.market_board, baseGlobals()), { color: '#a8f0c8', radius: 56, intensity: 1.0, offsetY: 4, effect: 'screen' }, 'unchanged with no new flag');
    const red = lightEmitter(em.market_board, { ...baseGlobals(), next_site_sold: true });
    assert.equal(red.color, '#ff5050'); assert.equal(red.effect, 'pulse');
    for (const v of em.market_board) assert.ok(v.color && v.radius && v.effect, 'each entry is complete');
    assert.equal(em.market_board.at(-1).condition, undefined, 'unconditioned entry last');
});

test('Danny office lamp: dim for a left Danny at night, otherwise as before', () => {
    const lamp = sc.rooms.danny_office.lighting.emitters['office-misc-lamp'];
    const at = (g) => lightEmitter(lamp, { ...baseGlobals(), ...g });
    assert.equal(at({}).intensity, 0, 'day, no fate: lamp off as before');
    assert.equal(at({ clone_call_done: true }).intensity, 0.6, 'night, no fate: as before');
    assert.equal(at({ clone_call_done: true, danny_fate: 'exposed' }).intensity, 0.6);
    const left = at({ clone_call_done: true, danny_fate: 'left' });
    assert.equal(left.intensity, 0.15); assert.equal(left.color, '#ffc880'); assert.equal(left.radius, 64);
    assert.equal(at({ danny_fate: 'left' }).intensity, 0, 'by day a left Danny changes nothing');
    assert.equal(lamp.length, 3);
});

test('bag in the executive office: existing sprite, readable, sets bag_seen, not takeable', () => {
    const bag = sc.rooms.executive_office.objects.find(o => o.id === 'sterling_packed_bag');
    assert.equal(bag.type, 'bag'); assert.match(bag.sprite, /^bag([1-9]|1\d|2[0-5])$/);
    assert.equal(bag.takeable, false); assert.equal(bag.readable, true);
    assert.deepEqual(bag.onRead, { setVariable: { bag_seen: true } });
    assert.match(bag.text, /Friday circled/);
    assert.ok(Number.isFinite(bag.position.x) && Number.isFinite(bag.position.y));
});

// m03 PX lift C2: Danny's workstation shows Sterling's request once the sale has run.
const dannyPc = () => { for (const r of Object.values(sc.rooms)) for (const o of r.objects || []) if (o.type === 'pc' && o.name === "Danny's Workstation") return o; };
test('PX C2: Danny\'s Inbox is a third, untakeable file; its mail shows only after the sale and names no site', () => {
    const pc = dannyPc();
    assert.equal(pc.contents.length, 3);
    const inbox = pc.contents[2];
    assert.equal(inbox.name, 'Inbox'); assert.equal(inbox.type, 'text_file');
    assert.equal(inbox.takeable, false); assert.equal(inbox.readable, true);
    assert.equal(inbox.text, 'No new messages.');
    const text = (g) => resolveConditionalText(inbox.text, inbox.textVariants, { ...baseGlobals(), ...g });
    assert.equal(text({}), 'No new messages.');
    assert.equal(text({ next_site_sold: false }), 'No new messages.');
    const mail = text({ next_site_sold: true });
    assert.match(mail, /^From: V\. Sterling\nThe client wants your network notes for the next site\. Send them\.$/);
    assert.doesNotMatch(mail, /\d|sold|St\. Catherine|Regional|hospital/i, 'the mail names no hospital, number or sale');
});
test('PX C2: the workstation header points at the flagged inbox only after the sale', () => {
    const pc = dannyPc();
    const head = (g) => resolveConditionalText(pc.observations, pc.observationVariants, { ...baseGlobals(), ...g });
    assert.equal(head({}), "Danny's computer, unlocked. Open on his own files. Click a file to read it.");
    assert.equal(head({ next_site_sold: true }), "Danny's computer, unlocked. Open on his own files, with the inbox flagged. Click a file to read it.");
    assert.match(head({ next_site_sold: true }), /Click a file to read it\./);
});
