// m02 S7a: Ghost's strike on Ward 3 (PLAN_R5 2.3, section 8 "Strike routes and tests").
// Runs the real ScenarioTimerDispatcher over the rendered scenario's timers, and the real
// NPCManager condition and once-only checks over the rendered eventMappings, on a small
// synchronous event bus that applies each firing mapping's setGlobal in key order, as
// npc-manager.js does. HaX and Ghost are phone NPCs (registered at game start); Doyle and
// Raval only hear events once the ward has loaded (systems/npc-lazy-loader.js).
// The dock and port-17 rows are read from the rendered scenario's own objects (bed2_pump_dock,
// bed3_pump_dock, port17_lead) and checked over every state the strike can reach.
// Run with: node --test test/js/m02-ghost-strike.test.mjs
import './helpers/phaser-alive-fs.mjs';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { playDebrief } from './m02-debrief-helper.mjs';
import { rubySync } from './helpers/ruby-preload.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const sys = join(js, 'systems');
const quiet = { log: console.log, warn: console.warn, info: console.info, error: console.error };
const hush = () => { console.log = console.warn = console.info = () => {}; };
const loud = () => { Object.assign(console, quiet); };

// ---------------------------------------------------------------- the scenario, rendered

function renderedScenario() {
    const script = `$stdout = File.open(File::NULL, 'w'); $stderr = File.open(File::NULL, 'w')
      require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      json, = render_erb_to_json(File.join(${JSON.stringify(root)}, 'scenarios/m02_ransomed_trust/scenario.json.erb'))
      STDOUT.puts JSON.generate(json)`;
    const r = rubySync(['-e', script], { encoding: 'utf8', maxBuffer: 1 << 26 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}
const SC = renderedScenario();
const findNpc = (node, id) => {
    if (Array.isArray(node)) { for (const x of node) { const r = findNpc(x, id); if (r) return r; } return null; }
    if (node && typeof node === 'object') {
        if (node.id === id && Array.isArray(node.eventMappings)) return node;
        for (const x of Object.values(node)) { const r = findNpc(x, id); if (r) return r; }
    }
    return null;
};
const findAll = (node, pred, out = []) => {
    if (Array.isArray(node)) node.forEach(x => findAll(x, pred, out));
    else if (node && typeof node === 'object') { if (pred(node)) out.push(node); Object.values(node).forEach(x => findAll(x, pred, out)); }
    return out;
};
const HAX = 'agent_0x99', GHOST = 'ghost', DOYLE = 'ward_nurse', RAVAL = 'roaming_ward_nurse';
const NPCS = Object.fromEntries([HAX, GHOST, DOYLE, RAVAL].map(id => [id, findNpc(SC, id)]));
const TIMERS = Object.fromEntries(SC.timers.map(t => [t.id, t]));
const DEFAULTS = SC.globalVariables;

// ---------------------------------------------------------------- engine modules

globalThis.window = { gameState: { globalVariables: {} } };
const dataUrl = src => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const dir = mkdtempSync(join(tmpdir(), 'm02-ghost-strike-'));
writeFileSync(join(dir, 'npc-los.mjs'), readFileSync(join(sys, 'npc-los.js'), 'utf8'));
writeFileSync(join(dir, 'talk-busy.mjs'), readFileSync(join(sys, 'talk-busy.js'), 'utf8'));
writeFileSync(join(dir, 'timed-text-hold.mjs'), readFileSync(join(sys, 'timed-text-hold.js'), 'utf8'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'), readFileSync(join(js, 'minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(dir, 'npc-manager.mjs'),
    readFileSync(join(sys, 'npc-manager.js'), 'utf8').replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
        .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'")
        .replace("'../utils/parse-literal.js'", `'${pathToFileURL(join(js, 'utils/parse-literal.js')).href}'`));
hush();
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);
const { ScenarioTimerDispatcher } = await import(dataUrl(readFileSync(join(js, 'ui/scenario-timer-dispatcher.js'), 'utf8')
    .split("'../utils/parse-literal.js'").join(`'${pathToFileURL(join(js, 'utils/parse-literal.js')).href}'`)
    .split("'../systems/apply-actions.js'").join(`'${dataUrl('export function applyActions() {}')}'`)));
const MGR = new NPCManager({ on() {}, off() {}, emit() {} }, null);
loud();
// Every mapping, in list order. Lookups below go by event and content, never by position from the tail,
// so a later append does not break them. The append-only rule itself is checked by tools/check_mapping_index_drift.rb.
const NORM = Object.fromEntries(Object.entries(NPCS).map(([id, n]) => [id, MGR._normalizeEventMappings(n.eventMappings)]));
const evalCond = (cond, globals) => ScenarioTimerDispatcher.prototype._evaluateCondition.call({}, cond, globals);
// S8: the recovery console's real variant logic (computeView) over the rendered minigameData
const BRM_SRC = readFileSync(join(js, 'minigames/backup-recovery/backup-recovery-minigame.js'), 'utf8')
    .split("'../framework/base-minigame.js'").join(`'${dataUrl('export class MinigameScene {}')}'`)
    .split("'../../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'../../utils/global-condition.js'").join(`'${dataUrl(readFileSync(join(js, 'utils/global-condition.js'), 'utf8').replace("'./parse-literal.js'", `'${pathToFileURL(join(js, 'utils/parse-literal.js')).href}'`))}'`);
// scroll-cue.js has no imports of its own, so its file URL resolves from a data: module
const { BackupRecoveryMinigame } = await import(dataUrl(BRM_SRC.split("'../../utils/scroll-cue.js'").join(`'${pathToFileURL(join(js, 'utils/scroll-cue.js')).href}'`)));
const CONSOLE = findAll(SC, n => n.id === 'hospital_recovery_console')[0].minigameData;
function consoleView(G) {
    const c = Object.create(BackupRecoveryMinigame.prototype);
    c.getMinigameData = () => CONSOLE;
    c.baseSources = CONSOLE.backupRecoverySources;
    const saved = window.gameState;
    window.gameState = { globalVariables: { ...G } };
    try { return c.computeView(); } finally { window.gameState = saved; }
}
// The player picks a route at the console: selecting it writes the shown variant's setsGlobal
// (applyVariantGlobals) before the confirm sets backup_recovery_source.
function chooseRoute(w, id) {
    const s = consoleView(w.G).sources.find(x => x.id === id);
    assert.ok(s, `console source ${id}`);
    assert.equal(consoleView(w.G).block, null, 'confirm is not blocked');
    for (const [k, v] of Object.entries(s.variantSetsGlobal || {})) w.set(k, v);
    w.set('backup_recovery_source', id);
    return s;
}

// ---------------------------------------------------------------- the world: bus, timers, mappings

const T0 = 1_700_000_000_000;
let NOW = T0;
Date.now = () => NOW;

// timed: true models a mapping's delayMs (the engine fires it that long after the event and re-checks the condition then); off by default, so the older tests keep their immediate firing.
function makeWorld({ globals = {}, ward = true, timed = false } = {}) {
    const G = { ...DEFAULTS, ...globals };
    const handlers = new Map();
    const bus = {
        on(e, h) { if (!handlers.has(e)) handlers.set(e, []); handlers.get(e).push(h); },
        off(e, h) { const a = handlers.get(e); if (a) a.splice(a.indexOf(h) >>> 0, 1); },
        emit(e, p) { for (const h of [...(handlers.get(e) || [])]) h(p); }
    };
    NOW = T0;
    window.gameState = { globalVariables: G };
    window.eventDispatcher = bus;
    window.isVmContextActive = () => false;
    window.MinigameFramework = null;
    MGR.triggeredEvents = new Map();
    const fired = [];   // { owner, idx, pattern, text, at }
    const pending = [];   // timed mappings waiting for their delay
    const loaded = new Set();
    const subscribe = owner => {
        if (loaded.has(owner)) return;
        loaded.add(owner);
        const norm = NORM[owner];
        for (const pattern of new Set(norm.map(m => m.eventPattern))) {
            bus.on(pattern, payload => {
                norm.forEach((mp, idx) => {
                    if (mp.eventPattern !== pattern) return;
                    const config = MGR._buildMappingConfig(mp, idx);
                    const check = MGR._mappingWouldFire(owner, pattern, config, payload);
                    if (!check.fire) return;
                    const run = () => {
                        MGR.triggeredEvents.set(check.eventKey, { count: 1, lastTime: 0 });
                        fired.push({ owner, idx, pattern, text: mp.bark || mp.sendTimedMessage?.message || null, completeTask: mp.completeTask || null, at: NOW - T0 });
                        // This bus treats a firing as the line delivered: it does not model barkDelay
                        // or show. applyOnShow mappings (m02 gary_whitlock row 2) therefore still
                        // apply setGlobal at fire here. Honouring applyOnShow would need a show step.
                        for (const [k, v] of Object.entries(mp.setGlobal || {})) {
                            const oldValue = G[k];
                            G[k] = v;
                            bus.emit(`global_variable_changed:${k}`, { name: k, value: v, oldValue });
                        }
                    };
                    if (timed && mp.delayMs > 0) {
                        pending.push({ due: NOW + mp.delayMs, owner, pattern, config, payload, run });
                        return;
                    }
                    run();
                });
            });
        }
    };
    subscribe(HAX); subscribe(GHOST);
    hush();
    const disp = new ScenarioTimerDispatcher({ timers: SC.timers }, { startTime: T0 });
    loud();
    const w = {
        G, fired, disp,
        loadWard() { subscribe(DOYLE); subscribe(RAVAL); },
        loadNpc(owner) { subscribe(owner); },
        // PX part B: Doyle's and Raval's ward barks need the player on the ward (in_hospital_ward, set by the room_entered/exited mappings); off it HaX texts instead. A loaded ward does not put the player on it.
        onWard(on = true) { G.in_hospital_ward = on; },
        set(k, v) { const oldValue = G[k]; G[k] = v; hush(); try { bus.emit(`global_variable_changed:${k}`, { name: k, value: v, oldValue }); } finally { loud(); } },
        emit(e, p) { hush(); try { bus.emit(e, p); } finally { loud(); } },
        advance(ms) {
            hush();
            try {
                for (let t = 0; t < ms; t += 1000) {
                    NOW += 1000; disp.update(NOW);
                    for (const p of pending.filter(x => x.due <= NOW)) {
                        pending.splice(pending.indexOf(p), 1);
                        if (MGR._mappingWouldFire(p.owner, p.pattern, p.config, p.payload).fire) p.run();   // the condition is re-checked when the delay is up
                    }
                }
            } finally { loud(); }
        },
        // ghost_strike_go comes from the flag-4 HaX mapping; the arm fires 5 s later
        strike() { w.set('ghost_strike_go', true); w.advance(6000); },
        row: rows => rows.filter(r => evalCond(r.cond, G)),
        // click through the confirm row that holds: run its real onConfirm set_global actions in list order
        confirm(rows) {
            const r = w.row(rows).find(x => x.confirm);
            if (!r) return false;
            for (const a of r.onConfirm) { assert.equal(a.type, 'set_global'); w.set(a.key, a.value); }
            return true;
        },
        // the player's three pulls, offered only through a confirm row that holds
        pull2() { return w.confirm(BED2); },
        pull3() { return w.confirm(BED3); },
        cut17() { return w.confirm(PORT17); },
        // a click on the lead before the strike: the real 'seen' action, when its own condition holds
        look17() {
            const r = PORT17_ALL.find(x => x.id === 'seen');
            if (!evalCond(r.cond, G)) return false;
            w.set(r.action.key, r.action.value);
            return true;
        },
        said: (owner, idx) => fired.some(f => f.owner === owner && f.idx === idx)
    };
    if (ward) w.loadWard();
    return w;
}

// ---------------------------------------------------------------- rows (the real objects, PLAN_R5 2.3.3, 2.3.4, 2.3.9)

// Each row is one triggerOnInteract action of the rendered object, with its own condition; a
// confirm row is a confirm_action, and onConfirm is its real action list.
const objectById = id => {
    const o = findAll(SC, n => n.id === id && Array.isArray(n.triggerOnInteract));
    assert.equal(o.length, 1, `exactly one object ${id} with triggerOnInteract`);
    return o[0];
};
const rowsOfObject = (id, names) => {
    const acts = objectById(id).triggerOnInteract;
    assert.equal(acts.length, names.length, `${id} has ${names.length} rows`);
    return acts.map((a, i) => ({ id: names[i], confirm: a.type === 'confirm_action', cond: a.condition, onConfirm: a.onConfirm || [], action: a }));
};
const BED2 = rowsOfObject('bed2_pump_dock', ['idle', 'pull', 'point', 'on_it', 'arrest', 'over_off', 'over_cut', 'over_conn']);
const BED3 = rowsOfObject('bed3_pump_dock', ['idle', 'pull', 'cut', 'doyle_at_bed2', 'alarm', 'arrest', 'over_off', 'over_cut', 'over']);
// slice 5D: five actions. 'look' is the description before the strike, 'seen' sets port17_lead_seen (not a display row),
// 'crisis' and 'after' are the two pull prompts, 'empty' is the pulled lead.
const PORT17_ALL = rowsOfObject('port17_lead', ['look', 'seen', 'crisis', 'after', 'empty']);
const PORT17 = PORT17_ALL.filter(r => r.id !== 'seen');
const roomLighting = id => SC.rooms[id].lighting;
const darkVariant = id => {
    const v = (roomLighting(id).variants || []).filter(x => /bed2_pump_hijacked/.test(x.condition || ''));
    assert.equal(v.length, 1, `${id} has one Ward 3 emergency variant`);
    return v[0];
};
const LIGHTS_DOWN = darkVariant('hospital_ward').condition;
const STATE_KEYS = ['bed2_pump_hijacked', 'bed2_crisis_live', 'bed2_crisis_over', 'bed2_arrested', 'bed2_back',
    'ghost_clinical_cut', 'bed2_pump_isolated', 'bed3_pump_isolated', 'bed2_reset_underway'];
const stateKey = G => STATE_KEYS.map(k => (G[k] ? k : null)).filter(Boolean).join(',') || '(pre-strike)';

// ---------------------------------------------------------------- mapping lookups

// Blind-run fix: HaX's strike pointer is appended last; the older tail checks look at the list without it,
// so a later append needs no index edits here. HAXI finds it by event and text.
const HAXI = NORM[HAX].findIndex(m => m.eventPattern === 'global_variable_changed:bed2_pump_hijacked' && /^Ward 3, now\./.test(m.sendTimedMessage?.message || ''));
const HAX_BODY = NORM[HAX].filter((_, i) => i !== HAXI);
const listOf = owner => (owner === HAX ? HAX_BODY : NORM[owner]);
const idx = (owner, pattern, pred = () => true) => {
    const i = NORM[owner].findIndex(m => m.eventPattern === pattern && pred(m));
    assert.ok(i >= 0, `${owner} has a mapping on ${pattern}`);
    return i;
};
const gv = name => `global_variable_changed:${name}`;
const RDM = m => /(^|[^!])globalVars\.ransom_decision_made/.test(m.condition);
const NOT_RDM = m => /!globalVars\.ransom_decision_made/.test(m.condition);
const H = {
    saved: idx(HAX, gv('bed2_saved_at_bed')), found: idx(HAX, gv('bed2_found_by_doyle')),
    // off the ward HaX texts the revive (back); on it the player saw it, so only the on-ward twin speaks (cause and stake)
    back: idx(HAX, gv('bed2_back'), m => NOT_RDM(m) && /!globalVars\.in_hospital_ward/.test(m.condition)),
    backOn: idx(HAX, gv('bed2_back'), m => NOT_RDM(m) && /in_hospital_ward === true/.test(m.condition)),
    backDecided: idx(HAX, gv('bed2_back'), RDM),
    pointer: idx(HAX, gv('bed2_crisis_over'), m => /!globalVars\.offline_keys_recovered/.test(m.condition)), // no offline keys in these runs
    pointerKeys: idx(HAX, gv('bed2_crisis_over'), m => /offline_keys_recovered === true/.test(m.condition)), estates: idx(HAX, gv('ward3_lights_restored'))
};
const GH = {
    strike: idx(GHOST, gv('bed2_pump_hijacked')), early: idx(GHOST, gv('ghost_strike_go')),
    arrestKnown: idx(GHOST, gv('ransom_decision_made'), m => m.setGlobal?.bed2_arrest_known_at_decision === true),
    underway: idx(GHOST, gv('bed2_pump_isolated'), m => m.setGlobal?.bed2_reset_underway === true),
    bed3Free: idx(GHOST, gv('doyle_free_from_bed3')),
    saved: idx(GHOST, gv('bed2_saved_at_bed')), found: idx(GHOST, gv('bed2_found_by_doyle')),
    back: idx(GHOST, gv('bed2_back'), NOT_RDM), backDecided: idx(GHOST, gv('bed2_back'), RDM),
    consoleFirst: NORM[GHOST].findIndex(m => m.targetKnot === 'on_recovery_console'),
    consoleSecond: NORM[GHOST].findIndex((m, i) => i !== NORM[GHOST].findIndex(x => x.targetKnot === 'on_recovery_console')
        && /backup_recovery/.test(m.condition || '') && /ghost_offer_made === true/.test(m.condition || ''))
};
// S8: Doyle's aftermath barks (one per route) and Mrs Hargreaves's death bark
const DOYLE_AFTER = {
    escrow: idx(DOYLE, gv('restore_aftermath_shown'), m => /slow_path_window_open/.test(m.condition)),
    ransom: idx(DOYLE, gv('restore_aftermath_shown'), m => /globalVars\.paid_ransom === true/.test(m.condition)),
    ghost: idx(DOYLE, gv('restore_aftermath_shown'), m => /globalVars\.ghost_keys_used === true/.test(m.condition)),
    combined: idx(DOYLE, gv('restore_aftermath_shown'), m => /!globalVars\.paid_ransom && !globalVars\.ghost_keys_used/.test(m.condition)),
    died: idx(DOYLE, gv('patient_bed2_deceased'))
};
// The two Ghost console calls, read the way the engine reads them, at the given globals.
function consoleCallsHold(G) {
    const probe = (i, extra) => {
        const saved = window.gameState;
        window.gameState = { globalVariables: { ...G, ...extra } };
        try {
            const cfg = MGR._buildMappingConfig(NORM[GHOST][i], 9000 + i);
            return MGR._mappingWouldFire('console-probe', NORM[GHOST][i].eventPattern, cfg, { objectType: 'backup_recovery' }).fire;
        } finally { window.gameState = saved; }
    };
    return [probe(GH.consoleFirst, { restore_manifest_obtained: true }), probe(GH.consoleSecond, { ghost_offer_made: true })];
}

// ================================================================ structure

test('mappings: each owner list has its strike mappings, found by event and content, with the right guards', () => {
    // Found by event, never by position from the tail: a later append must not break this test.
    // That each was appended last (index order) is checked by tools/check_mapping_index_drift.rb.
    const pat = e => (e.includes(':') ? e : gv(e));
    const has = (owner, events) => { for (const e of events) idx(owner, pat(e)); };
    has(HAX, ['bed2_found_by_doyle', 'bed2_back', 'bed2_crisis_over', 'ward3_lights_restored',
        'conversation_closed:opening_briefing_cutscene', 'room_entered:security_office', 'ghost_clinical_cut',
        'bed4_manually_stabilised', 'patient_bed4_deceased', 'ransom_decision_made']);
    has(GHOST, ['bed2_pump_hijacked', 'ghost_strike_go', 'ransom_decision_made', 'bed2_pump_isolated',
        'bed2_saved_at_bed', 'bed2_found_by_doyle', 'bed2_back']);
    has(DOYLE, ['room_entered:hospital_ward', 'bed2_pump_isolated', 'bed3_pump_isolated', 'bed2_arrested', 'bed2_back',
        'bed2_pump_hijacked', 'restore_aftermath_shown', 'patient_bed2_deceased']);
    has(RAVAL, ['bed2_pump_hijacked', 'bed2_arrested', 'bed2_pump_isolated', 'bed3_pump_isolated', 'room_entered:hospital_ward']);
    // Ward barks are guarded; the setters are not (they are on lists that never go quiet)
    const STRIKE_EVENTS = ['bed2_pump_isolated', 'bed3_pump_isolated', 'bed2_arrested', 'bed2_back', 'bed2_pump_hijacked',
        'restore_aftermath_shown', 'patient_bed2_deceased'].map(gv);
    const doyleBarks = NORM[DOYLE].filter(m => m.bark && (STRIKE_EVENTS.includes(m.eventPattern) || /bed2_pump_hijacked|bed2_crisis/.test(m.condition || '')));
    assert.ok(doyleBarks.length >= 8, 'Doyle strike and aftermath barks found');
    for (const m of doyleBarks) assert.match(m.condition, /!globalVars\.ward_nurse_ko/, `Doyle ${m.eventPattern} is guarded`);
    const ravalBarks = NORM[RAVAL].filter(m => m.bark && /bed2_|hospital_ward/.test(m.eventPattern));
    assert.ok(ravalBarks.length >= 5, 'Raval strike barks found');
    for (const m of ravalBarks) assert.match(m.condition, /!globalVars\.raval_ko/, `Raval ${m.eventPattern} is guarded`);
    // Raval's lights-bark setter: no bark, no guard, sets only raval_lights_bark_done
    const setters = NORM[DOYLE].filter(m => m.setGlobal && 'raval_lights_bark_done' in m.setGlobal);
    assert.equal(setters.length, 1);
    const setter = setters[0];
    assert.deepEqual(setter.setGlobal, { raval_lights_bark_done: true });
    assert.ok(!setter.bark && !setter.sendTimedMessage && !/_ko\b/.test(setter.condition));
    assert.ok(!NORM[RAVAL].some(m => m.setGlobal && 'raval_lights_bark_done' in m.setGlobal), 'no Raval bark sets the flag its own condition reads');
    assert.equal(DEFAULTS.raval_lights_bark_done, false);
    // the two setters: on Ghost's list (registered at game start, never knocked out), no nurse guard
    for (const i of [GH.arrestKnown, GH.underway, GH.bed3Free]) assert.doesNotMatch(NORM[GHOST][i].condition, /_ko\b/, 'setter has no knock-out guard');
    // the bed2_back pair splits on ransom_decision_made
    assert.notEqual(H.back, H.backDecided);
    assert.notEqual(GH.back, GH.backDecided);
    assert.doesNotMatch(NORM[HAX][H.backDecided].sendTimedMessage.message, /eight hours/);
    assert.doesNotMatch(NORM[GHOST][GH.backDecided].sendTimedMessage.message, /eight hours/);
    // the flag-4 HaX mapping starts the strike: ghost_strike_go is its last setGlobal key
    const flag4 = NORM[HAX].filter(m => m.setGlobal && 'ghost_strike_go' in m.setGlobal);
    assert.equal(flag4.length, 1, 'one mapping sets ghost_strike_go');
    assert.equal(Object.keys(flag4[0].setGlobal).at(-1), 'ghost_strike_go');
});

// Append order, pinned. The server keys once-only records by mapping index, so the strike branch's
// mappings must sit at base length and up, in this order, on every list. Each is found by a fingerprint
// (pattern, target knot, setGlobal keys, whether it speaks, and a tie-breaker; never text, never the
// globals a condition names, so adding a guard in place passes). An insert inside a trailing run of
// same-pattern mappings does not pass: it lands below the base length or shifts a neighbour off its
// slot. The tie-breaker is the polarity ('+' read true, '-' negated) of the six globals that tell the
// twin pairs and same-event runs apart (TIE: ransom_decision_made, doyle_busy_bed3, paid_ransom,
// ghost_keys_used, ward_recovering, ghost_clinical_cut), so swapping two look-alike mappings, such as
// Doyle's four restore_aftermath_shown barks or her two hospital_ward barks, fails. Later appends go after the pinned run and need no change here. tools/check_mapping_index_drift.rb
// compares patterns only.
const polarity = (cond, name) => {
    const neg = new RegExp(`!globalVars\\.${name}\\b`).test(cond);
    const pos = new RegExp(`(?<!!)globalVars\\.${name}\\b`).test(cond);
    return pos ? '+' : neg ? '-' : '0';
};
const TIE = [['rdm', 'ransom_decision_made'], ['dbb', 'doyle_busy_bed3'], ['pr', 'paid_ransom'],
    ['gku', 'ghost_keys_used'], ['wr', 'ward_recovering'], ['gcc', 'ghost_clinical_cut']];
const fingerprint = m => [m.eventPattern, m.targetKnot || '', Object.keys(m.setGlobal || {}).join('+'),
    m.bark ? 'bark' : m.sendTimedMessage ? 'msg' : '-',
    TIE.map(([tag, g]) => `${tag}${polarity(m.condition || '', g)}`).join(' ')].join(' | ');
const APPENDED = {
    // agent_0x99: base (main) length 97; the receptionist KO reaction is the last
    [HAX]: { base: 97, run: [
        'global_variable_changed:bed2_saved_at_bed |  |  | msg | rdm0 dbb0 pr0 gku0 wr0 gcc0',
        'global_variable_changed:bed2_found_by_doyle |  |  | msg | rdm0 dbb0 pr0 gku0 wr0 gcc0',
        'global_variable_changed:bed2_back |  |  | msg | rdm- dbb0 pr0 gku0 wr0 gcc0',
        'global_variable_changed:bed2_crisis_over |  |  | msg | rdm- dbb0 pr0 gku0 wr0 gcc0',
        'global_variable_changed:ward3_lights_restored |  |  | msg | rdm0 dbb0 pr0 gku0 wr0 gcc-',
        'global_variable_changed:bed2_back |  |  | msg | rdm+ dbb0 pr0 gku0 wr0 gcc0',
        'conversation_closed:opening_briefing_cutscene |  | lockpicking_guide_offered | - | rdm0 dbb0 pr0 gku0 wr0 gcc0',
        'room_entered:security_office |  | seen_wall_safe | - | rdm0 dbb0 pr0 gku0 wr0 gcc0',
        'global_variable_changed:ghost_clinical_cut |  |  | msg | rdm0 dbb0 pr0 gku0 wr0 gcc0',
        'global_variable_changed:bed4_manually_stabilised |  | bed4_window_closed | - | rdm0 dbb0 pr0 gku0 wr0 gcc0',
        'global_variable_changed:patient_bed4_deceased |  | bed4_window_closed | - | rdm0 dbb0 pr0 gku0 wr0 gcc0',
        'global_variable_changed:ransom_decision_made |  |  | msg | rdm0 dbb0 pr0 gku0 wr0 gcc0',
        'global_variable_changed:bed2_pump_hijacked |  |  | msg | rdm0 dbb0 pr0 gku0 wr0 gcc-',
        'global_variable_changed:paid_ransom |  |  | msg | rdm0 dbb0 pr0 gku0 wr0 gcc0',
        'global_variable_changed:receptionist_ko |  |  | msg | rdm0 dbb0 pr0 gku0 wr0 gcc0',
        'objective_task_completed:meet_dr_kim |  | dr_kim_met | - | rdm0 dbb0 pr0 gku0 wr0 gcc0',
        'global_variable_changed:flag_proftpd_submitted |  |  | msg | rdm0 dbb0 pr0 gku0 wr0 gcc0',
        'global_variable_changed:restore_aftermath_shown |  | bay_b_death_told | msg | rdm0 dbb0 pr+ gku0 wr0 gcc0',
        'global_variable_changed:restore_aftermath_shown |  | bay_b_death_told | msg | rdm0 dbb0 pr0 gku+ wr0 gcc0',
        'global_variable_changed:field_kit_connected |  |  | msg | rdm0 dbb0 pr0 gku0 wr0 gcc0',
        'global_variable_changed:bed2_pump_hijacked |  |  | msg | rdm0 dbb0 pr0 gku0 wr0 gcc0',
    ] },
    // ghost: base (main) length 8
    [GHOST]: { base: 8, run: [
        'global_variable_changed:bed2_pump_hijacked |  |  | msg | rdm0 dbb0 pr0 gku0 wr0 gcc0',
        'global_variable_changed:ghost_strike_go |  |  | msg | rdm0 dbb0 pr0 gku0 wr0 gcc+',
        'global_variable_changed:ransom_decision_made |  | bed2_arrest_known_at_decision | - | rdm0 dbb0 pr0 gku0 wr0 gcc0',
        'global_variable_changed:bed2_pump_isolated |  | bed2_reset_underway | - | rdm0 dbb- pr0 gku0 wr0 gcc0',
        'global_variable_changed:bed2_saved_at_bed |  |  | msg | rdm0 dbb0 pr0 gku0 wr0 gcc-',
        'global_variable_changed:bed2_found_by_doyle |  |  | msg | rdm0 dbb0 pr0 gku0 wr0 gcc0',
        'global_variable_changed:bed2_back |  |  | msg | rdm- dbb0 pr0 gku0 wr0 gcc-',
        'global_variable_changed:bed2_back |  |  | msg | rdm+ dbb0 pr0 gku0 wr0 gcc-',
        'global_variable_changed:paid_ransom |  |  | msg | rdm0 dbb0 pr0 gku0 wr0 gcc0',
        'object_interacted | on_recovery_console |  | - | rdm- dbb0 pr0 gku0 wr0 gcc0',
        'global_variable_changed:doyle_free_from_bed3 |  | bed2_reset_underway | - | rdm0 dbb0 pr0 gku0 wr0 gcc0',
        'objective_task_completed:make_ransom_decision |  |  | msg | rdm0 dbb0 pr- gku- wr- gcc0',
        'objective_task_completed:make_ransom_decision |  |  | msg | rdm0 dbb0 pr- gku+ wr0 gcc0',
        'objective_task_completed:make_ransom_decision |  |  | msg | rdm0 dbb0 pr- gku- wr+ gcc0',
        'objective_task_completed:make_ransom_decision |  |  | msg | rdm0 dbb0 pr- gku- wr- gcc0',
        'global_variable_changed:ghost_deal_broken |  |  | msg | rdm0 dbb0 pr0 gku+ wr0 gcc0',
    ] },
    // ward_nurse: base (main) length 2; the two Bay B catch-ups are the last two (slice 3)
    [DOYLE]: { base: 2, run: [
        'room_entered:hospital_ward |  |  | bark | rdm0 dbb0 pr0 gku0 wr0 gcc-',
        'global_variable_changed:bed2_pump_isolated |  |  | bark | rdm0 dbb- pr0 gku0 wr0 gcc0',
        'global_variable_changed:bed2_pump_isolated |  |  | bark | rdm0 dbb+ pr0 gku0 wr0 gcc0',
        'global_variable_changed:bed3_pump_isolated |  |  | bark | rdm0 dbb0 pr0 gku0 wr0 gcc0',
        'global_variable_changed:bed2_arrested |  |  | bark | rdm0 dbb0 pr0 gku0 wr0 gcc0',
        'global_variable_changed:bed2_back |  |  | bark | rdm0 dbb0 pr0 gku0 wr0 gcc0',
        'global_variable_changed:bed2_pump_hijacked |  | raval_lights_bark_done | - | rdm0 dbb0 pr0 gku0 wr0 gcc0',
        'room_entered:hospital_ward |  |  | bark | rdm0 dbb0 pr0 gku0 wr0 gcc+',
        'global_variable_changed:restore_aftermath_shown |  |  | bark | rdm0 dbb0 pr0 gku0 wr- gcc0',
        'global_variable_changed:restore_aftermath_shown |  | bay_b_death_told | bark | rdm0 dbb0 pr+ gku0 wr0 gcc0',
        'global_variable_changed:restore_aftermath_shown |  | bay_b_death_told | bark | rdm0 dbb0 pr0 gku+ wr0 gcc0',
        'global_variable_changed:restore_aftermath_shown |  |  | bark | rdm0 dbb0 pr- gku- wr+ gcc0',
        'global_variable_changed:patient_bed2_deceased |  |  | bark | rdm0 dbb0 pr0 gku0 wr0 gcc0',
        'room_entered:hospital_ward |  |  | bark | rdm0 dbb0 pr+ gku0 wr0 gcc0',
        'room_entered:hospital_ward |  |  | bark | rdm0 dbb0 pr0 gku+ wr0 gcc0',
    ] },
    // roaming_ward_nurse: base (main) length 1
    [RAVAL]: { base: 1, run: [
        'global_variable_changed:bed2_pump_hijacked |  |  | bark | rdm0 dbb0 pr0 gku0 wr0 gcc0',
        'global_variable_changed:bed2_arrested |  |  | bark | rdm0 dbb0 pr0 gku0 wr0 gcc0',
        'global_variable_changed:bed2_pump_isolated |  |  | bark | rdm0 dbb- pr0 gku0 wr0 gcc0',
        'global_variable_changed:bed2_pump_isolated |  |  | bark | rdm0 dbb+ pr0 gku0 wr0 gcc0',
        'global_variable_changed:bed3_pump_isolated |  |  | bark | rdm0 dbb0 pr0 gku0 wr0 gcc0',
        'room_entered:hospital_ward |  |  | bark | rdm0 dbb0 pr0 gku0 wr0 gcc-',
    ] },
};
test('append order: the branch mappings start at the base length, contiguous and in order, on each list', () => {
    for (const [owner, { base, run }] of Object.entries(APPENDED)) {
        const got = NPCS[owner].eventMappings.slice(base, base + run.length).map(fingerprint);
        assert.deepEqual(got, run, `${owner}: the appended run from index ${base} changed or moved. If main appended to this list, raise the base length (and re-check the run) instead of editing the run; otherwise a mapping was inserted, removed or swapped.`);
    }
});

test("Ghost's reaction texts: value === true is the only positive term (bar the decided twin)", () => {
    const reactions = [GH.saved, GH.found, GH.back, GH.backDecided].map(i => NORM[GHOST][i]);
    const positive = c => [...c.matchAll(/(!?)globalVars\.(\w+)/g)].filter(m => !m[1]).map(m => m[2]);
    for (const m of reactions.slice(0, 3)) {
        assert.match(m.condition, /^value === true\b/);
        assert.deepEqual(positive(m.condition), [], `${m.eventPattern} reads no positive global`);
        assert.ok(m.sendTimedMessage && m.sendTimedMessage.delay === 6000);
    }
    assert.deepEqual(positive(reactions[3].condition), ['ransom_decision_made'], 'the decided twin reads only the decision');
    assert.equal(reactions[3].sendTimedMessage.delay, 6000);
    assert.equal(NORM[GHOST][GH.saved].condition, 'value === true && !globalVars.ghost_clinical_cut');
});

test("Raval's Bed 2 mapping has both free and busy variants (Doyle down)", () => {
    const r = NORM[RAVAL].filter(m => m.eventPattern === gv('bed2_pump_isolated'));
    assert.equal(r.length, 2);
    assert.ok(r.some(m => /!globalVars\.doyle_busy_bed3/.test(m.condition)) && r.some(m => /globalVars\.doyle_busy_bed3 === true/.test(m.condition)));
    for (const m of r) assert.match(m.condition, /globalVars\.ward_nurse_ko === true/);
});

test('arm guard: the strike never arms during or after the ending', () => {
    for (const ending of ['awaiting_ambush', 'mission_complete']) {
        const w = makeWorld();
        w.G[ending] = true;
        w.strike();
        assert.ok(!w.G.bed2_crisis_live && !w.G.bed2_pump_hijacked && !w.G.bed2_ward_busy, `${ending}: the arm fires and sets nothing`);
    }
    const w = makeWorld();
    w.strike();
    assert.equal(w.G.bed2_pump_hijacked, true, 'control: the same run arms without an ending global');
});

test('timers: arm, clock, resets, revive and lights as planned; outcome flags set last', () => {
    const arm = TIMERS.bed2_hijack_arm;
    assert.equal(arm.startOnGlobal, 'ghost_strike_go');
    assert.equal(arm.waitUntilIdle, true);
    assert.equal(arm.condition, '!globalVars.ward_nurse_ko && !globalVars.patient_bed2_ko && !globalVars.ghost_clinical_cut && !globalVars.awaiting_ambush && !globalVars.mission_complete && !globalVars.paid_ransom && !globalVars.ghost_keys_used');
    assert.equal(Object.keys(arm.setGlobal).at(-1), 'bed2_pump_hijacked');
    const clock = TIMERS.bed2_pump_window;
    assert.equal(clock.showCountdown, true);
    assert.equal(clock.label, 'WARD 3 PUMP');
    assert.equal(Object.keys(clock.setGlobal).at(-1), 'bed2_arrested');
    assert.ok(!('bed2_crisis_over' in clock.setGlobal), 'the arrest does not set bed2_crisis_over');
    assert.equal(evalCond(clock.condition, { bed2_crisis_live: true, bed2_reset_underway: true }), false, 'the clock fails while a reset is underway');
    assert.equal(evalCond(clock.condition, { bed2_crisis_live: true }), true);
    for (const id of ['bed2_pump_window', 'bed2_reset_by_hand', 'bed2_reset_after_bed3', 'bed2_found_by_hand']) {
        assert.equal(TIMERS[id].cancelOnGlobal, 'bed2_pump_reset', `${id} cancels on bed2_pump_reset`);
    }
    assert.ok(!('cancelOnGlobal' in TIMERS.bed3_alarm_silenced), 'bed3_alarm_silenced has no cancelOnGlobal');
    const ending = ['bed2_crisis_live', 'bed2_ward_busy', 'bed2_pump_reset', 'patient_bed2_state', 'bed2_crisis_over'];
    assert.deepEqual(Object.keys(TIMERS.bed2_reset_by_hand.setGlobal), [...ending, 'bed2_saved_at_bed']);
    assert.deepEqual(Object.keys(TIMERS.bed2_reset_after_bed3.setGlobal), [...ending, 'bed2_saved_at_bed']);
    assert.deepEqual(Object.keys(TIMERS.bed2_found_by_hand.setGlobal), [...ending, 'bed2_found_by_doyle']);
    assert.deepEqual(Object.keys(TIMERS.bed2_revive.setGlobal), ending.slice(1).concat('bed2_back'));
    assert.equal(TIMERS.bed2_revive.startOnGlobal, 'bed2_arrested');
    assert.equal(TIMERS.ward3_lights_estates.startOnGlobal, 'bed2_crisis_over');
    assert.deepEqual(TIMERS.ward3_lights_estates.setGlobal, { ward3_lights_restored: true });
    // the dispatcher marks a timer fired at load when every setGlobal key already holds its value
    for (const id of ['bed2_hijack_arm', 'bed2_pump_window', 'bed2_reset_by_hand', 'bed3_alarm_silenced', 'bed2_reset_after_bed3',
        'bed2_found_by_hand', 'bed2_revive', 'ward3_lights_estates']) {
        const t = TIMERS[id];
        assert.ok(Object.entries(t.setGlobal).some(([k, v]) => DEFAULTS[k] !== v), `${id} sets something other than defaults`);
        for (const k of Object.keys(t.setGlobal)) assert.ok(k in DEFAULTS, `${k} is a declared global`);
    }
    assert.match(TIMERS.bed2_ambient_drift.condition, /!globalVars\.bed2_pump_hijacked/);
});

// ================================================================ the strike, simulated

test('a load with flag-3 evidence and no ghost_strike_go leaves the arm dormant', () => {
    const w = makeWorld({ globals: { insider_badge_id_found: true } });
    w.advance(60000);
    assert.equal(w.disp._timerStartTimes.get('bed2_hijack_arm'), null);
    assert.equal(w.G.bed2_pump_hijacked, false);
    assert.equal(w.G.bed2_crisis_live, false);
});

test('arming: 5 s after ghost_strike_go; no strike with Doyle down or Mrs Hargreaves down', () => {
    const w = makeWorld();
    w.set('ghost_strike_go', true);
    w.advance(4000);
    assert.equal(w.G.bed2_pump_hijacked, false);
    w.advance(1000);
    assert.equal(w.G.bed2_pump_hijacked, true);
    assert.equal(w.G.bed2_crisis_live, true);
    assert.equal(w.G.bed2_ward_busy, true);
    assert.ok(w.said(GHOST, GH.strike), "Ghost's strike text");
    assert.ok(!w.said(GHOST, GH.early));
    for (const ko of [{ ward_nurse_ko: true }, { patient_bed2_ko: true }]) {
        const k = makeWorld({ globals: ko });
        k.strike(); k.advance(300000);
        assert.equal(k.G.bed2_pump_hijacked, false, `no strike with ${Object.keys(ko)[0]}`);
        assert.equal(k.G.bed2_arrested, false);
    }
    const c = makeWorld();
    assert.equal(c.cut17(), false, 'port 17 cannot be pulled before flag 4');
    assert.equal(c.G.ghost_clinical_cut, false);
    c.strike();
    assert.equal(c.G.bed2_pump_hijacked, true);
    assert.ok(c.said(GHOST, GH.strike), "Ghost's strike text");
    assert.ok(!c.said(GHOST, GH.early), "Ghost's early-cut text is retired");
});

test('waitUntilIdle: the arm holds for the VM context, person-chat, phone-chat and notes, not for backup-recovery', () => {
    for (const busy of ['vm', 'person-chat', 'phone-chat', 'notes', 'backup-recovery']) {
        const w = makeWorld();
        if (busy === 'vm') window.isVmContextActive = () => true;
        else window.MinigameFramework = { isOpen: s => s === busy, currentMinigame: { params: {} } };
        w.set('ghost_strike_go', true);
        w.advance(20000);
        if (busy === 'backup-recovery') { assert.equal(w.G.bed2_pump_hijacked, true, 'the console does not hold the strike'); continue; }
        assert.equal(w.G.bed2_pump_hijacked, false, `${busy} holds the arm`);
        window.isVmContextActive = () => false; window.MinigameFramework = null;
        w.advance(1000);
        assert.equal(w.G.bed2_pump_hijacked, true, `released after ${busy}`);
    }
});

test('ending 1, saved at the bed: Doyle resets in 8 s; crisis and ward-busy clear; both console calls hold', () => {
    const w = makeWorld();
    w.strike();
    assert.deepEqual(consoleCallsHold(w.G), [false, false], 'no console call during the crisis');
    w.advance(30000);
    assert.ok(w.pull2());
    assert.equal(w.G.bed2_reset_underway, true);
    w.advance(8000);
    assert.equal(w.G.bed2_saved_at_bed, true);
    assert.equal(w.G.bed2_crisis_live, false);
    assert.equal(w.G.bed2_ward_busy, false);
    assert.equal(w.G.patient_bed2_state, 'stable');
    assert.deepEqual(consoleCallsHold(w.G), [true, true]);
    w.advance(300000);
    assert.equal(w.G.bed2_arrested, false, 'the cancelled clock never fires');
    assert.ok(w.said(HAX, H.saved) && w.said(HAX, H.pointer) && w.said(GHOST, GH.saved));
    assert.ok(!w.said(HAX, H.found) && !w.said(HAX, H.back));
});

test('ending 2, found by Doyle: port 17 during the crisis; 60 s later she is found; Estates text silent', () => {
    const w = makeWorld();
    w.strike();
    w.advance(20000);
    assert.equal(evalCond(LIGHTS_DOWN, w.G), true, 'the lights are down during the crisis');
    assert.ok(w.cut17());
    assert.equal(evalCond(LIGHTS_DOWN, w.G), false, 'port 17 brings the lights back at once');
    w.advance(59000);
    assert.equal(w.G.bed2_found_by_doyle, false);
    w.advance(1000);
    assert.equal(w.G.bed2_found_by_doyle, true);
    assert.equal(w.G.bed2_crisis_live, false);
    assert.equal(w.G.bed2_ward_busy, false);
    assert.deepEqual(consoleCallsHold(w.G), [true, true]);
    w.advance(120000);
    assert.equal(w.G.ward3_lights_restored, true);
    assert.ok(!w.said(HAX, H.estates), 'the Estates text is silent after a port-17 cut');
    assert.ok(w.said(HAX, H.found) && w.said(GHOST, GH.found));
    assert.equal(w.G.bed2_arrested, false);
});

test('ending 3, the clock runs out: arrest window blocks the console; the revive releases it; crisis_over only at the revive', () => {
    const w = makeWorld();
    w.onWard();   // on the ward: Doyle's and Raval's barks play (PX part B), HaX texts only the on-ward twins
    w.strike();
    w.advance(178000);   // the arm fires at 5 s, so the 180 s clock runs out at 185 s
    assert.equal(w.G.bed2_arrested, false);
    w.advance(1000);
    assert.equal(w.G.bed2_arrested, true);
    assert.equal(w.G.bed2_crisis_live, false);
    assert.equal(w.G.bed2_crisis_over, false, 'the arrest does not set bed2_crisis_over');
    assert.equal(w.G.bed2_ward_busy, true, 'ward-busy holds through the arrest window');
    assert.equal(w.G.patient_bed2_state, 'critical');
    assert.deepEqual(consoleCallsHold(w.G), [false, false], 'no console call in the arrest window');
    const block = findAll(SC, n => n.confirmBlockedWhen && typeof n.confirmBlockedWhen.condition === 'string')[0]?.confirmBlockedWhen;
    if (block) assert.equal(evalCond(block.condition, w.G), true, 'the console confirm is blocked in the arrest window');
    w.advance(14000);
    assert.equal(w.G.bed2_back, false);
    w.advance(1000);
    assert.equal(w.G.bed2_back, true);
    assert.equal(w.G.bed2_crisis_over, true);
    assert.equal(w.G.bed2_ward_busy, false);
    assert.deepEqual(consoleCallsHold(w.G), [true, true]);
    if (block) assert.equal(evalCond(block.condition, w.G), false, 'the revive lifts the confirm block');
    assert.ok(w.said(HAX, H.backOn) && !w.said(HAX, H.back) && w.said(HAX, H.pointer) && w.said(GHOST, GH.back), 'on the ward: the on-ward twin only');
    assert.ok(!w.said(HAX, H.backDecided) && !w.said(GHOST, GH.backDecided));
    assert.ok(w.said(DOYLE, idx(DOYLE, gv('bed2_arrested'))) && w.said(RAVAL, idx(RAVAL, gv('bed2_arrested'))));
});

test("confirm block (S8): on in the crisis and the arrest window, off at the revive; Ghost's console calls held across both", () => {
    const blocks = findAll(SC, n => n.confirmBlockedWhen);
    assert.equal(blocks.length, 1, 'one console declares confirmBlockedWhen');
    assert.equal(CONSOLE.confirmBlockedWhen.condition, 'globalVars.bed2_ward_busy');
    const w = makeWorld();
    assert.equal(consoleView(w.G).block, null, 'no block before the strike');
    w.strike();
    assert.equal(w.G.bed2_crisis_live, true);
    assert.equal(consoleView(w.G).block.message, 'Restore is on hold until Ward 3 is safe. The pump is on Ward 3, Bed 2.');
    assert.deepEqual(consoleView(w.G).headerLines.map(l => l.text).slice(1), ['WARD 3: A PUMP IS UNDER REMOTE CONTROL. Restore waits until it is safe.']);
    assert.deepEqual(consoleCallsHold(w.G), [false, false], 'no console call in the crisis');
    w.advance(180000);
    assert.equal(w.G.bed2_arrested, true);
    assert.ok(consoleView(w.G).block, 'blocked in the arrest window');
    assert.deepEqual(consoleView(w.G).headerLines.map(l => l.text).slice(1), ['WARD 3: A PATIENT HAS ARRESTED. Restore waits until the team has finished.']);
    assert.deepEqual(consoleCallsHold(w.G), [false, false], 'no console call in the arrest window');
    w.advance(15000);
    assert.equal(w.G.bed2_back, true);
    assert.equal(consoleView(w.G).block, null, 'the revive lifts the block');
    assert.equal(consoleView(w.G).headerLines.length, 1, 'only the fuel strip after the revive');
    assert.deepEqual(consoleCallsHold(w.G), [true, true]);
    // a bedside save lifts it as well
    const s = makeWorld(); s.strike(); assert.ok(s.pull2()); s.advance(10000);
    assert.equal(s.G.bed2_crisis_over, true);
    assert.equal(consoleView(s.G).block, null);
    assert.ok(consoleView(s.G).sources.every(x => x.variantIndex === -1), 'no arrest: every route shows its base text');
});

test('restore chosen before flag 4: the clock runs out, the bed2_back twins speak, no "eight hours", no pointer, no death setter', () => {
    const w = makeWorld({ globals: { ransom_decision_made: true } });
    w.strike();
    w.advance(240000);
    assert.equal(w.G.bed2_back, true);
    assert.ok(w.said(HAX, H.backDecided) && w.said(GHOST, GH.backDecided));
    assert.ok(!w.said(HAX, H.back) && !w.said(GHOST, GH.back));
    assert.ok(!w.said(HAX, H.pointer) && !w.said(HAX, H.pointerKeys), 'no console pointer after a decision');
    assert.equal(w.G.bed2_arrest_known_at_decision, false);
    assert.ok(!w.fired.some(f => /eight hours/.test(f.text || '')));
});

test('HaX texts fit what the player holds: key drive, offline keys, both or neither', () => {
    const texts = (globals, key) => NORM[HAX].filter(m => m.eventPattern === gv(key))
        .filter(m => m.sendTimedMessage && new Function('value', 'globalVars', `return ${m.condition || 'true'}`)(true, globals)).map(m => m.sendTimedMessage.message);
    const next = (drive, keys) => texts({ ghost_key_material_obtained: drive, offline_keys_recovered: keys }, 'bed2_crisis_over').filter(t => /key drive next|Recovery Console next|then the Recovery Console/.test(t));
    for (const [drive, keys, re] of [[false, false, /key drive next.*Then the offline keys/], [false, true, /key drive next.*Then the Recovery Console/],
        [true, false, /^Get the offline keys from the emergency store safe, then the Recovery Console\./], [true, true, /^The Recovery Console next, in the server room\.$/]]) {
        const t = next(drive, keys);
        assert.equal(t.length, 1, `drive ${drive}, keys ${keys}: ${t}`);
        assert.match(t[0], re);
    }
    const found = drive => texts({ ghost_key_material_obtained: drive, offline_keys_recovered: true }, 'offline_keys_recovered').filter(t => /^The offline keys\./.test(t));
    assert.deepEqual([found(false).length, found(true).length], [1, 1]);
    assert.match(found(false)[0], /eight hours/);
    assert.match(found(true)[0], /four hours/);
});

test('after the strike, HaX sends one next step: with the offline keys in hand, or without', () => {
    for (const held of [true, false]) {
        const w = makeWorld({ globals: { offline_keys_recovered: held } });
        w.strike();
        assert.ok(w.pull2());
        w.advance(120000);
        assert.equal(w.G.bed2_crisis_over, true);
        assert.equal(!!w.said(HAX, H.pointerKeys), held, `keys-held text, keys ${held}`);
        assert.equal(!!w.said(HAX, H.pointer), !held, `no-keys text, keys ${held}`);
    }
});

test("Ghost's setters fire with no ward NPCs loaded", () => {
    // a decision after the arrest, made by a player who never loaded the ward
    const w = makeWorld({ ward: false });
    w.strike();
    w.advance(240000);
    assert.equal(w.G.bed2_back, true);
    assert.ok(!w.fired.some(f => f.owner === DOYLE || f.owner === RAVAL));
    w.set('ransom_decision_made', true);
    assert.equal(w.G.bed2_arrest_known_at_decision, true);
    // a Bed 2 pull with the ward unloaded (as the dock would, through set_global): underway, then the reset
    const u = makeWorld({ ward: false });
    u.strike();
    u.set('bed2_pump_isolated', true);
    assert.equal(u.G.bed2_reset_underway, true);
    u.advance(8000);
    assert.equal(u.G.bed2_saved_at_bed, true);
});

test('both nurses down: the underway setter still runs and the reset still lands; no nurse barks', () => {
    const w = makeWorld();
    w.strike();
    w.set('ward_nurse_ko', true); w.set('raval_ko', true);
    w.advance(170000);
    assert.ok(w.pull2());
    assert.equal(w.G.bed2_reset_underway, true);
    w.advance(10000);
    assert.equal(w.G.bed2_arrested, false, 'a pull at 171 s of the 180 s clock cannot end in an arrest');
    assert.equal(w.G.bed2_saved_at_bed, true);
    const pulls = w.fired.filter(f => (f.owner === DOYLE || f.owner === RAVAL) && f.pattern === gv('bed2_pump_isolated'));
    assert.equal(pulls.length, 0);
});

test('Bed 3 first: Doyle busy 45 s, a Bed 2 pull meanwhile takes the busy line and resets after Bed 3', () => {
    const w = makeWorld();
    w.strike();
    assert.ok(w.pull3());
    assert.equal(w.G.doyle_busy_bed3, true);
    assert.ok(w.pull2());
    assert.equal(w.G.bed2_reset_underway, false, 'the busy case does not set underway');
    assert.ok(w.said(DOYLE, idx(DOYLE, gv('bed2_pump_isolated'), m => /doyle_busy_bed3 === true/.test(m.condition))));
    w.advance(44000);
    assert.equal(w.G.bed2_saved_at_bed, false);
    w.advance(9000);
    assert.equal(w.G.doyle_busy_bed3, false);
    assert.equal(w.G.bed2_saved_at_bed, true);
});

test('Impl review R1 finding 2: Bed 3 first, Doyle frees up inside the last seconds of the clock; the clock cannot arrest her under his reset', () => {
    const w = makeWorld();
    w.strike();                       // the clock runs from 5 s and ends at 185 s
    w.advance(132000);                // 138 s
    assert.ok(w.pull3() && w.G.doyle_busy_bed3 === true);
    assert.ok(w.pull2());
    assert.equal(w.G.bed2_reset_underway, false, 'the busy case does not set underway at the pull');
    w.advance(44000);                 // 182 s: Doyle frees at 183 s
    w.advance(1000);
    assert.equal(w.G.doyle_free_from_bed3, true);
    assert.equal(w.G.bed2_reset_underway, true, 'the setter on Ghost\'s list marks the reset underway when Doyle frees');
    assert.ok(w.said(GHOST, GH.bed3Free));
    w.advance(20000);                 // past the 185 s clock and the 8 s reset
    assert.equal(w.G.bed2_arrested, false, 'no arrest under Doyle\'s hands');
    assert.equal(w.G.bed2_saved_at_bed, true);
});

test('Impl review R1 finding 2: the setter needs the crisis live and the Bed 2 lead pulled, and runs with the ward nurses down', () => {
    const m = NORM[GHOST][GH.bed3Free];
    assert.deepEqual(m.setGlobal, { bed2_reset_underway: true });
    assert.doesNotMatch(m.condition, /_ko\b/);
    const w = makeWorld({ ward: false });   // nobody on the ward is loaded: the setter still runs
    w.strike();
    w.pull3(); w.pull2();
    w.advance(46000);
    assert.equal(w.G.bed2_reset_underway, true);
    // Bed 3 alone, Bed 2 never pulled: Doyle's freedom sets nothing
    const a = makeWorld(); a.strike(); a.pull3(); a.advance(46000);
    assert.equal(a.G.bed2_reset_underway, false);
});

test('a port-17 pull after a bedside save leaves bed2_found_by_doyle unset; the Estates text stays silent', () => {
    const w = makeWorld();
    w.strike();
    w.pull2();
    w.advance(10000);
    assert.equal(w.G.bed2_saved_at_bed, true);
    assert.equal(evalCond(LIGHTS_DOWN, w.G), true, 'a bedside save leaves the lights down');
    assert.ok(w.cut17(), 'port 17 can still be pulled after the crisis');
    assert.equal(evalCond(LIGHTS_DOWN, w.G), false);
    w.advance(200000);
    assert.equal(w.G.bed2_found_by_doyle, false);
    assert.ok(!w.said(HAX, H.found));
    assert.equal(w.G.ward3_lights_restored, true);
    assert.ok(!w.said(HAX, H.estates));
    // no cut: Estates bring the lights back after 60 s and HaX says so
    const e = makeWorld();
    e.strike(); e.pull2(); e.advance(10000);
    e.advance(57000);   // saved at 14 s, Estates at 74 s
    assert.equal(evalCond(LIGHTS_DOWN, e.G), true);
    e.advance(3000);
    assert.equal(evalCond(LIGHTS_DOWN, e.G), false);
    assert.ok(e.said(HAX, H.estates));
});

test("Doyle's crisis line on entering the ward, only while the crisis is live", () => {
    const i = idx(DOYLE, 'room_entered:hospital_ward', m => /bed2_crisis_live/.test(m.condition));
    const w = makeWorld();
    w.emit('room_entered:hospital_ward', { roomId: 'hospital_ward' });
    assert.ok(!w.said(DOYLE, i));
    w.strike();
    w.emit('room_entered:hospital_ward', { roomId: 'hospital_ward' });
    assert.ok(w.said(DOYLE, i));
});

// ================================================================ rows over every reachable state

const ACTIONS = ['pull2', 'pull3', 'cut17', 'w5', 'w40', 'w100', 'w220'];
function explore() {
    const states = new Map();   // key -> example path
    const record = (w, path) => { const k = stateKey(w.G); if (!states.has(k)) states.set(k, { path, G: { ...w.G } }); };
    const starts = [
        ['strike', w => w.strike()],
        ['cut17,strike', w => { w.cut17(); w.strike(); }],
        ['decided,strike', w => { w.set('ransom_decision_made', true); w.strike(); }],
        ['nurses-down,strike', w => { w.strike(); w.set('ward_nurse_ko', true); w.set('raval_ko', true); }]
    ];
    const run = (startFn, seq) => {
        const w = makeWorld();
        record(w, ['(pre-strike)']);
        startFn(w);
        return w;
    };
    for (const [name, startFn] of starts) {
        const go = (seq) => {
            const w = run(startFn, seq);
            record(w, [name]);
            const path = [name];
            for (const a of seq) {
                if (a.startsWith('w')) w.advance(Number(a.slice(1)) * 1000); else w[a]();
                path.push(a);
                record(w, [...path]);
            }
            w.advance(300000);
            record(w, [...path, 'w300']);
        };
        const depth = (seq, d) => { go(seq); if (d === 0) return; for (const a of ACTIONS) depth([...seq, a], d - 1); };
        depth([], 3);
    }
    return states;
}

test('dock and port-17 rows: at most one row per object in every reachable state; Bed 3 call and lights rules hold', t => {
    const states = explore();
    t.diagnostic(`${states.size} reachable states: ${[...states.keys()].join(' | ')}`);
    for (const [key, { path, G }] of states) {
        for (const [name, rows] of [['Bed 2 dock', BED2], ['Bed 3 dock', BED3], ['port 17', PORT17]]) {
            const hold = rows.filter(r => evalCond(r.cond, G)).map(r => r.id);
            assert.ok(hold.length <= 1, `${name}: ${hold.join(', ')} all hold at ${key} (path ${path.join(' > ')})`);
            assert.equal(hold.length, 1, `${name}: exactly one row holds at ${key} (path ${path.join(' > ')}), no dock is left blank`);
        }
        const b3 = BED3.filter(r => evalCond(r.cond, G)).map(r => r.id);
        // after a Bed 2 pull (underway), Bed 3 offers only "Doyle is at Bed 2", so the reset is never failed by busy
        if (G.bed2_reset_underway && G.bed2_crisis_live && !G.ghost_clinical_cut && !G.bed3_pump_isolated) assert.deepEqual(b3, ['doyle_at_bed2'], key);
        // after a source cut, Bed 3 offers no call
        if (G.bed2_crisis_live && G.ghost_clinical_cut) assert.deepEqual(b3, ['cut'], key);
        // underway never stands beside a busy Doyle while the crisis is live
        if (G.bed2_crisis_live && G.bed2_reset_underway) assert.equal(G.doyle_busy_bed3, false, key);
        // lights: down only between the hijack and the cut or Estates
        assert.equal(evalCond(LIGHTS_DOWN, G), !!(G.bed2_pump_hijacked && !G.ghost_clinical_cut && !G.ward3_lights_restored));
        if (!G.bed2_pump_hijacked) assert.equal(evalCond(LIGHTS_DOWN, G), false, `lights up before the strike (${key})`);
        // every ending leaves the ward free
        if (G.bed2_crisis_over) { assert.equal(G.bed2_crisis_live, false, key); assert.equal(G.bed2_ward_busy, false, key); }
        // at most one outcome
        assert.ok([G.bed2_saved_at_bed, G.bed2_found_by_doyle, G.bed2_back].filter(Boolean).length <= 1, `one outcome at ${key}`);
    }
    assert.ok(states.size >= 12, 'the exploration reaches the crisis, the arrest window and every ending');
});

test('scenario objects: dock and port-17 rows are real, confirms use closeX, lighting variants match the plan', () => {
    for (const [name, rows] of [['Bed 2 dock', BED2], ['Bed 3 dock', BED3], ['port 17', PORT17]]) {
        for (const r of rows) assert.equal(typeof r.cond, 'string', `${name} ${r.id} has a condition`);
        for (const r of rows.filter(x => x.confirm)) {
            assert.equal(r.action.closeX, true, `${name} ${r.id} closes with the X`);
            assert.ok(r.action.confirmLabel && r.action.cancelLabel && r.action.text, `${name} ${r.id} is labelled`);
            assert.ok(r.onConfirm.length && r.onConfirm.every(a => a.type === 'set_global'), `${name} ${r.id} only sets globals`);
        }
    }
    assert.deepEqual(BED2.filter(r => r.confirm).map(r => r.id), ['pull', 'point']);
    assert.deepEqual(BED3.filter(r => r.confirm).map(r => r.id), ['pull']);
    assert.deepEqual(PORT17.filter(r => r.confirm).map(r => r.id), ['crisis', 'after']);
    const look = PORT17.find(r => r.id === 'look');
    assert.equal(look.action.type, 'hint');
    assert.equal(look.action.display, 'panel');
    assert.ok(!look.action.onConfirm, 'the description has no pull button');
    assert.match(look.action.message, /Gary's patch log has no entry for it/);
    const seen = PORT17_ALL.find(r => r.id === 'seen');
    assert.equal(seen.action.type, 'set_global');
    assert.equal(seen.action.key, 'port17_lead_seen');
    assert.equal(seen.action.value, true);
    assert.match(seen.cond, /!globalVars\.bed2_pump_hijacked/);
    // what each confirm sets
    for (const r of BED2.filter(x => x.confirm)) assert.deepEqual(r.onConfirm.map(a => a.key), ['bed2_pump_isolated']);
    for (const r of PORT17.filter(x => x.confirm)) assert.deepEqual(r.onConfirm.map(a => a.key), ['ghost_clinical_cut']);
    // lights: the same strike condition on both rooms, as the plan has it
    const expect = 'globalVars.bed2_pump_hijacked && !globalVars.ghost_clinical_cut && !globalVars.ward3_lights_restored';
    for (const room of ['hospital_ward', 'ward_hall']) {
        const v = darkVariant(room);
        assert.equal(v.condition, expect, `${room} variant condition`);
        assert.equal(v.mode, 'dark');
        assert.ok(Array.isArray(v.lights) && v.lights.length > 0, `${room} variant has lights`);
    }
    // the dock emitters key on the real object ids
    const em = roomLighting('hospital_ward').emitters;
    for (const id of ['bed2_pump_dock', 'bed3_pump_dock', 'bed2_monitor']) assert.ok(em[id], `emitter for ${id}`);
    assert.ok(objectById('bed2_pump_dock') && SC.rooms.it_department.objects.some(o => o.id === 'port17_lead'), 'port17_lead is in it_department');
    assert.ok(SC.rooms.hospital_ward.objects.some(o => o.id === 'bed2_pump_dock') && SC.rooms.hospital_ward.objects.some(o => o.id === 'bed3_pump_dock'));
});

test('Bed 3 confirm sets doyle_busy_bed3 before bed3_pump_isolated (applyActions re-checks each action in turn)', () => {
    // Read the confirm's onConfirm list structurally. applyActions re-checks each action's condition,
    // so setting bed3_pump_isolated first would fail the busy action's !bed3_pump_isolated row.
    const confirms = BED3.filter(r => r.confirm);
    assert.equal(confirms.length, 1, 'one Bed 3 confirm');
    const keys = confirms[0].onConfirm.filter(a => a.type === 'set_global').map(a => a.key);
    const busy = keys.indexOf('doyle_busy_bed3'), iso = keys.indexOf('bed3_pump_isolated');
    assert.ok(busy >= 0 && iso >= 0, 'the confirm sets both doyle_busy_bed3 and bed3_pump_isolated');
    assert.ok(busy < iso, `doyle_busy_bed3 (${busy}) is set before bed3_pump_isolated (${iso})`);
    // and nothing else in the scenario sets bed3_pump_isolated through an action list
    const setters = findAll(SC, n => n.type === 'set_global' && n.key === 'bed3_pump_isolated');
    assert.equal(setters.length, 1, 'only the Bed 3 dock confirm sets bed3_pump_isolated');
});

test('S8 checks: the Bed 2 death timer and the bed4_window_closed setters', () => {
    const death = SC.timers.filter(x => x.setGlobal && 'patient_bed2_deceased' in x.setGlobal);
    const closers = [...SC.timers.filter(x => x.setGlobal && 'bed4_window_closed' in x.setGlobal),
        ...Object.values(NORM).flat().filter(m => m.setGlobal && 'bed4_window_closed' in m.setGlobal)];
    assert.equal(death.length, 1, 'one Bed 2 death timer');
    assert.equal(closers.length, 2, 'two bed4_window_closed setters');
    for (const d of death) {
        assert.equal(d.id, 'bed2_late_decline');
        assert.equal(d.startOnGlobal, 'bed4_window_closed');
        assert.equal(d.delayMs, 20000);
        assert.match(d.condition || '', /globalVars\.bed2_arrest_known_at_decision/);
        assert.match(d.condition || '', /globalVars\.bed2_warning_seen/);
        assert.match(d.condition || '', /globalVars\.slow_path_window_open/);
        assert.equal(Object.keys(d.setGlobal).at(-1), 'patient_bed2_deceased', 'outcome flag last');
        assert.equal(d.showCountdown, false);
    }
    for (const c of closers) assert.match(c.condition || '', /slow_path_window_open/);
    // the setters are on HaX's list (registered at game start, never knocked out)
    assert.deepEqual(NORM[HAX].filter(m => m.setGlobal && 'bed4_window_closed' in m.setGlobal).map(m => [m.eventPattern, m.setGlobal]),
        [[gv('bed4_manually_stabilised'), { bed4_window_closed: true }], [gv('patient_bed4_deceased'), { bed4_window_closed: true }]]);
    const after = TIMERS.restore_aftermath;
    assert.deepEqual([after.delayMs, after.startOnGlobal, after.setGlobal, after.showCountdown], [60000, 'ransom_decision_made', { restore_aftermath_shown: true }, false]);
    for (const g of ['restore_aftermath_shown', 'bed4_window_closed']) assert.equal(DEFAULTS[g], false, `${g} declared false`);
});

// ================================================================ S7c: dock lines in the ended states

// The panel or confirm text the row that holds would show.
const dockText = (rows, G) => { const r = rows.find(x => evalCond(x.cond, G)); return r && (r.action.message || r.action.text); };

test('ended states: each dock reads sensibly for how the crisis ended', () => {
    // saved at the bed: the lead was pulled
    const a = makeWorld(); a.strike(); a.pull2(); a.advance(10000);
    assert.equal(a.G.bed2_crisis_over, true);
    assert.match(dockText(BED2, a.G), /reset by hand to the prescribed rate · OFF NETWORK/);
    assert.match(dockText(BED3, a.G), /nothing was wrong with this pump/);
    assert.doesNotMatch(dockText(BED3, a.G), /OFF NETWORK/);
    // source cut, found by Doyle: Bed 2's lead was never pulled, Ghost is disconnected
    const b = makeWorld(); b.strike(); b.cut17(); b.advance(95000);
    assert.equal(b.G.bed2_found_by_doyle, true);
    assert.match(dockText(BED2, b.G), /reset by hand to the prescribed rate · REMOTE: DISCONNECTED/);
    assert.match(dockText(BED3, b.G), /REMOTE: DISCONNECTED · nothing was wrong/);
    // arrest and revive, nothing cut: the lead is still connected
    const c = makeWorld(); c.strike(); c.advance(230000);
    assert.equal(c.G.bed2_back, true);
    assert.match(dockText(BED2, c.G), /reset by hand to the prescribed rate · REMOTE: CONNECTED/);
    assert.equal(dockText(BED3, c.G), 'HEPARIN · rate as prescribed · nothing was wrong with this pump');
    // arrest and revive, then port 17 pulled: disconnected
    c.cut17();
    assert.match(dockText(BED2, c.G), /REMOTE: DISCONNECTED/);
    // Bed 3 pulled in the crisis, then a Bed 2 pull: Bed 3 reads off network afterwards
    const d = makeWorld(); d.strike(); d.pull3(); d.pull2(); d.advance(60000);
    assert.equal(d.G.bed2_crisis_over, true);
    assert.match(dockText(BED3, d.G), /OFF NETWORK · nothing was wrong/);
    // every ended state shows a line, never just the observation
    for (const w of [a, b, c, d]) for (const rows of [BED2, BED3]) assert.ok(dockText(rows, w.G), 'a dock line holds');
});

// ================================================================ S7c: strike routes end to end (PLAN_R5 section 8)

// What the debrief reads once the ward has settled.
const settled = G => G.bed2_crisis_over === true && !G.bed2_crisis_live && !G.bed2_ward_busy && G.bed2_pump_hijacked === true;

test('r8a: Bed 3 first (Doyle busy), Bed 2 next, reset after Doyle frees; port 17 after adds no "Doyle found it"', () => {
    const w = makeWorld();
    w.onWard();   // on the ward: Doyle's and Raval's barks play (PX part B), HaX texts only the on-ward twins
    w.strike();
    assert.ok(w.pull3() && w.G.doyle_busy_bed3 === true);
    assert.ok(w.pull2());
    assert.equal(w.G.bed2_reset_underway, false);
    w.advance(53000);
    assert.equal(w.G.bed2_saved_at_bed, true);
    assert.ok(settled(w.G));
    assert.equal(w.G.patient_bed2_state, 'stable');
    assert.deepEqual(consoleCallsHold(w.G), [true, true], "Ghost's console call comes");
    assert.ok(w.cut17(), 'port 17 can still be pulled');
    w.advance(200000);
    assert.equal(w.G.bed2_found_by_doyle, false);
    assert.ok(!w.said(HAX, H.found), 'no "Doyle found it" text');
    assert.equal(w.G.bed2_arrested, false);
    assert.ok(settled(w.G) && w.G.ghost_clinical_cut && w.G.bed2_saved_at_bed, 'combined restore state: saved and cut');
    // S8: the combined restore with no arrest: no Doyle line, no warning, no death
    const s = chooseRoute(w, 'combined_recovery');
    assert.equal(s.variantIndex, -1);
    assert.ok(!s.bullets.some(b => /Sister Doyle/.test(b)));
    assert.equal(w.G.bed2_warning_seen, false);
    assert.equal(w.G.ward_recovering, true);
    assert.ok(w.said(HAX, idx(HAX, gv('backup_recovery_source'), m => m.condition === "value === 'combined_recovery'")));
    w.advance(61000);
    assert.equal(w.G.restore_aftermath_shown, true);
    assert.ok(w.said(DOYLE, DOYLE_AFTER.combined) && !w.said(DOYLE, DOYLE_AFTER.escrow) && !w.said(DOYLE, DOYLE_AFTER.ransom) && !w.said(DOYLE, DOYLE_AFTER.ghost));
    w.advance(300000);
    assert.equal(w.G.bed4_window_closed, false);
    assert.equal(w.G.patient_bed2_deceased, false);
    assert.ok(!w.said(DOYLE, DOYLE_AFTER.died));
    // S10a: the debrief names the pump found and isolated at the bed, and the lead cut at the source
    const t = playDebrief(w.G).text;
    assert.match(t, /You found the pump and pulled it off the network, and Sister Doyle reset it\./);
    assert.match(t, /Their lead in the IT cabinet came out that night\./);
    assert.doesNotMatch(t, /found the pump\.|before anyone found it|survived the arrest|We lost Mrs Hargreaves/);
    assert.doesNotMatch(t, /Ghost turned Bed 2's noradrenaline down from outside the building\. You cut/);
});

test('r8b: IT first, port 17 in the crisis, Doyle finds it within the clock, HaX text, console call comes', () => {
    const w = makeWorld();
    w.strike();
    w.advance(30000);
    assert.ok(w.cut17());
    w.advance(90000);
    assert.equal(w.G.bed2_found_by_doyle, true);
    assert.ok(settled(w.G));
    assert.equal(w.G.patient_bed2_state, 'stable');
    assert.equal(w.G.bed2_saved_at_bed, false);
    assert.ok(w.said(HAX, H.found) && w.said(HAX, H.pointer) && w.said(GHOST, GH.found));
    assert.deepEqual(consoleCallsHold(w.G), [true, true]);
    w.advance(300000);
    assert.equal(w.G.bed2_arrested, false, 'the clock was cancelled');
});

test('r8c: port 17, then the ward: pointing Doyle at Bed 2 saves her early; Ghost stays silent on the save', () => {
    const w = makeWorld();
    w.strike();
    assert.ok(w.cut17());
    w.advance(20000);
    assert.equal(dockText(BED2, w.G).includes('Point Doyle at this pump?'), true);
    assert.ok(w.pull2(), 'the "Point her at it" confirm');
    w.advance(8000);
    assert.equal(w.G.bed2_saved_at_bed, true, 'saved well inside the 90 s search');
    assert.ok(settled(w.G));
    assert.ok(w.said(HAX, H.saved));
    assert.ok(!w.said(GHOST, GH.saved), "Ghost's reaction stays silent when the lead was cut first");
    w.advance(200000);
    assert.equal(w.G.bed2_found_by_doyle, false, 'the search was cancelled');
    assert.ok(!w.said(HAX, H.found) && !w.said(GHOST, GH.found));
});

test('r9: clock runs out, arrest window (port 17 still offered, ward busy), revive; crisis_over only at the revive', () => {
    const w = makeWorld();
    w.onWard();   // on the ward: Doyle's and Raval's barks play (PX part B), HaX texts only the on-ward twins
    w.strike();
    w.advance(180000);   // 186 s after the flag: the 180 s clock armed at 5 s ran out at 185 s
    assert.equal(w.G.bed2_arrested, true);
    assert.equal(w.G.bed2_ward_busy, true);
    assert.equal(w.G.bed2_crisis_over, false);
    assert.deepEqual(consoleCallsHold(w.G), [false, false], 'no console call in the arrest window');
    assert.equal(dockText(BED2, w.G), 'The crash team are working on her.');
    assert.equal(dockText(PORT17, w.G).startsWith('Pull the unlogged lead on port 17?'), true);
    w.advance(15000);
    assert.ok(settled(w.G));
    assert.equal(w.G.bed2_back, true);
    assert.equal(w.G.patient_bed2_state, 'critical');
    assert.equal(w.G.bed2_arrest_known_at_decision, false);
    assert.equal(w.G.patient_bed2_deceased, false, 'she dies only through the restore choice (S8)');
    assert.ok(w.said(HAX, H.backOn) && !w.said(HAX, H.back) && w.said(HAX, H.pointer) && w.said(GHOST, GH.back), 'on the ward: the on-ward twin only');
    // S8: escrow alone after the revive. The console shows Doyle's warning, which sets bed2_warning_seen
    const s = chooseRoute(w, 'offline_keys_only');
    assert.equal(s.variantIndex, 0);
    assert.equal(s.bullets.at(-1), "Ward 3 (Sister Doyle): Bed 2 won't last eight hours on paper.");
    assert.equal(w.G.bed2_warning_seen, true);
    assert.equal(w.G.bed2_arrest_known_at_decision, true);
    assert.equal(w.G.slow_path_window_open, true);
    w.advance(30000);
    assert.equal(w.G.bed4_window_closed, false);
    w.set('bed4_manually_stabilised', true);   // the player bags Mr Pryce
    assert.equal(w.G.bed4_window_closed, true);
    w.advance(19000);
    assert.equal(w.G.patient_bed2_deceased, false, 'not while the player is still at Bed 4');
    w.advance(2000);
    assert.equal(w.G.patient_bed2_deceased, true);
    assert.equal(w.G.patient_bed2_state, 'deceased');
    assert.ok(w.said(DOYLE, DOYLE_AFTER.died));
    w.advance(20000);
    assert.equal(w.G.restore_aftermath_shown, true);
    assert.ok(w.said(DOYLE, DOYLE_AFTER.escrow) && !w.said(DOYLE, DOYLE_AFTER.combined));
    // S10a: the debrief names her heart stopping and her death, and counts four deaths (Pryce bagged)
    const t = playDebrief(w.G).text;
    assert.match(t, /Her heart stopped before anyone found it\./);
    assert.match(t, /We lost Mrs Hargreaves\. The console told you she wouldn't last eight hours on paper\./);
    assert.match(t, /Four people died in that window\./);
    assert.match(t, /It would have been five\. You bagged Mr Pryce/);
    assert.doesNotMatch(t, /survived the arrest/);
    // the combined restore at the same point: Doyle's four-hour line, no warning flag, she lives
    const c = makeWorld(); c.onWard(); c.strike(); c.advance(195000);
    assert.equal(c.G.bed2_back, true);
    const cs = chooseRoute(c, 'combined_recovery');
    assert.equal(cs.bullets.at(-1), 'Ward 3 (Sister Doyle): Bed 2 should hold for four hours.');
    assert.equal(c.G.bed2_warning_seen, false);
    c.advance(300000);
    assert.equal(c.G.patient_bed2_deceased, false);
    assert.ok(c.said(DOYLE, DOYLE_AFTER.combined) && !c.said(DOYLE, DOYLE_AFTER.died));
    const ct = playDebrief(c.G).text;
    assert.match(ct, /Mrs Hargreaves survived the arrest\./);
    assert.doesNotMatch(ct, /We lost Mrs Hargreaves/);
    // escrow, Pryce lost instead of bagged: the death setter closes the window and the decline follows
    const d = makeWorld(); d.strike(); d.advance(195000);
    chooseRoute(d, 'offline_keys_only');
    d.advance(146000);
    assert.equal(d.G.patient_bed4_deceased, true);
    assert.equal(d.G.bed4_window_closed, true);
    d.advance(21000);
    assert.equal(d.G.patient_bed2_deceased, true);
    // five deaths when Pryce was not bagged
    const dt = playDebrief(d.G).text;
    assert.match(dt, /Five people died in that window\./);
    assert.match(dt, /We lost Mrs Hargreaves/);
});

test('r9b: restore chosen before flag 4, then strike, clock runs out: arrest and revive, decision-first texts', () => {
    const w = makeWorld({ globals: { ransom_decision_made: true } });
    w.strike();
    w.advance(230000);
    assert.ok(settled(w.G));
    assert.equal(w.G.bed2_arrested, true);
    assert.equal(w.G.bed2_back, true);
    assert.equal(w.G.bed2_arrest_known_at_decision, false, 'decided before the arrest: not "known at the decision"');
    assert.ok(w.said(HAX, H.backDecided) && w.said(GHOST, GH.backDecided));
    // decided after the arrest instead: the setter fires
    const v = makeWorld(); v.strike(); v.advance(212000);
    assert.equal(v.G.bed2_arrested, true);
    v.set('ransom_decision_made', true);
    assert.equal(v.G.bed2_arrest_known_at_decision, true);
    // S8: escrow chosen before flag 4, then the arrest: Bed 4's window closes, but she does not die
    const e = makeWorld();
    chooseRoute(e, 'offline_keys_only');
    assert.equal(e.G.bed2_warning_seen, false, 'no arrest yet: no warning shown');
    e.strike();
    e.advance(230000);
    assert.equal(e.G.bed2_back, true);
    assert.equal(e.G.bed2_arrest_known_at_decision, false);
    assert.equal(e.G.bed4_window_closed, true, 'Pryce was lost in the meantime');
    e.advance(60000);
    assert.equal(e.G.patient_bed2_deceased, false);
    assert.ok(!e.said(DOYLE, DOYLE_AFTER.died));
    // S10a: the debrief says she survived the arrest, and counts no death for her
    e.set('bed4_manually_stabilised', false);
    const et = playDebrief(e.G).text;
    assert.match(et, /Mrs Hargreaves survived the arrest\./);
    assert.doesNotMatch(et, /We lost Mrs Hargreaves/);
    assert.match(et, /Four people died in that window\./);
});

test('r9c: port 17 before flag 4 is a description only; the strike still lands', () => {
    const w = makeWorld();
    assert.equal(w.cut17(), false);
    assert.ok(dockText(PORT17, w.G).startsWith('It runs into the clinical device switch'));
    assert.equal(w.G.ghost_clinical_cut, false);
    assert.match(dockText(BED2, w.G), /Nothing wrong with it/);
    w.strike();
    w.advance(300000 - 6000);
    assert.equal(w.G.bed2_pump_hijacked, true);
    assert.ok(w.said(GHOST, GH.strike));
    assert.ok(!w.said(GHOST, GH.early), "Ghost's early-cut text was never said");
    assert.ok(w.disp._timerStartTimes.get('bed2_pump_window') != null, 'the clock started');
    assert.equal(w.cut17(), true, 'the lead can be pulled now');
});

test('both nurses knocked out during the strike: each ending still reaches crisis_over', () => {
    for (const ending of ['pull', 'cut', 'clock']) {
        const w = makeWorld();
        w.strike();
        w.set('ward_nurse_ko', true); w.set('raval_ko', true);
        const before = w.fired.length;
        if (ending === 'pull') { assert.ok(w.pull2()); w.advance(10000); assert.equal(w.G.bed2_saved_at_bed, true); }
        if (ending === 'cut') { assert.ok(w.cut17()); w.advance(95000); assert.equal(w.G.bed2_found_by_doyle, true); }
        if (ending === 'clock') { w.advance(230000); assert.equal(w.G.bed2_back, true); }
        assert.ok(settled(w.G), `${ending}: ward settled`);
        assert.ok(!w.fired.slice(before).some(f => (f.owner === DOYLE || f.owner === RAVAL) && f.text), `${ending}: no nurse barks`);
    }
});

// ================================================================ S7c: Raval's lights bark, once

const RAVAL_FIRST = idx(RAVAL, gv('bed2_pump_hijacked'));
const RAVAL_TWIN = idx(RAVAL, 'room_entered:hospital_ward');
const WARD = { roomId: 'hospital_ward' };

test('Raval lights bark: ward loaded at the strike, so she barks at the strike and not again on entry', () => {
    const w = makeWorld();
    w.onWard();   // on the ward: Doyle's and Raval's barks play (PX part B), HaX texts only the on-ward twins
    w.strike();
    assert.ok(w.said(RAVAL, RAVAL_FIRST));
    assert.equal(w.G.raval_lights_bark_done, true);
    w.emit('room_entered:hospital_ward', WARD);
    w.emit('room_entered:hospital_ward', WARD);
    assert.ok(!w.said(RAVAL, RAVAL_TWIN), 'no double bark');
    assert.equal(w.fired.filter(f => f.owner === RAVAL && /Main lights/.test(f.text || '')).length, 1);
});

test('Raval lights bark: ward not loaded at the strike, so the twin plays on first entry, once', () => {
    const w = makeWorld({ ward: false });
    w.strike();
    assert.ok(!w.said(RAVAL, RAVAL_FIRST));
    assert.equal(w.G.raval_lights_bark_done, false);
    w.loadWard();   // the lazy loader registers the ward's NPCs, then room_entered is heard
    w.emit('room_entered:hospital_ward', WARD);
    assert.ok(w.said(RAVAL, RAVAL_TWIN), 'the bark plays on the first entry');
    w.emit('room_entered:hospital_ward', WARD);
    assert.equal(w.fired.filter(f => f.owner === RAVAL && /Main lights/.test(f.text || '')).length, 1, 'only once');
});

test('Raval lights bark twin: silent after the cut, after Estates, with Raval down, and before the strike', () => {
    const cases = {
        before: w => {},
        cut: w => { w.strike(); w.cut17(); },
        estates: w => { w.strike(); w.pull2(); w.advance(80000); },
        'raval down': w => { w.set('raval_ko', true); w.strike(); }
    };
    for (const [name, setup] of Object.entries(cases)) {
        const w = makeWorld({ ward: false });
        setup(w);
        if (name === 'estates') assert.equal(w.G.ward3_lights_restored, true);
        w.loadWard();
        w.emit('room_entered:hospital_ward', WARD);
        assert.ok(!w.said(RAVAL, RAVAL_TWIN), `${name}: no bark`);
    }
});

test('Raval twin: the bark is not dropped as stale (its condition reads no global its own mapping sets)', () => {
    for (const m of NORM[RAVAL]) {
        const reads = [...(m.condition || '').matchAll(/globalVars\.(\w+)/g)].map(x => x[1]);
        for (const k of Object.keys(m.setGlobal || {})) if (m.bark) assert.ok(!reads.includes(k), `${m.eventPattern} reads ${k}`);
    }
});

// ================================================================ S7d: 180 s clock, Doyle lit/dark, quiet HaX, port 17 text

const GHOST_LINE = 'You read my log. One pump on Ward 3 is mine now. So are the lights. Three minutes.';
const DOYLE_DARK = idx(DOYLE, 'room_entered:hospital_ward');
// the lit twin: her last strike room-entered mapping (S8 appended its barks after it; the two Bay B catch-ups,
// which read bay_b_death_told, come after that)
const DOYLE_LIT = NORM[DOYLE].findLastIndex(m => m.eventPattern === 'room_entered:hospital_ward' && !/bay_b_death_told/.test(m.condition || ''));

test('S7d clock: the visible clock is 180 s and Ghost says three minutes', () => {
    assert.equal(TIMERS.bed2_pump_window.delayMs, 180000);
    assert.equal(NORM[GHOST][GH.strike].sendTimedMessage.message, GHOST_LINE);
    assert.equal(TIMERS.bed2_found_by_hand.delayMs, 60000, 'the search by hand is 60 s (spec 7c)');
    assert.equal(TIMERS.bed2_revive.delayMs, 15000);
    assert.doesNotMatch(JSON.stringify(SC), /Three and a half/);
});

test('S7d clock: arrest at 180 s of the clock (185 s after the flag), not before', () => {
    const w = makeWorld(); w.strike();
    w.advance(178000); assert.equal(w.G.bed2_arrested, false);
    w.advance(1000); assert.equal(w.G.bed2_arrested, true);
});

test('S7d: a late cut (after about 120 s of the clock) still ends in an arrest (the search needs 60 s, the clock keeps its meaning)', () => {
    const w = makeWorld(); w.strike();
    w.advance(130000);
    assert.ok(w.cut17());
    w.advance(100000);
    assert.equal(w.G.bed2_arrested, true, 'cut at about 130 s: the clock arrests her before the search finishes');
    assert.equal(w.G.bed2_found_by_doyle, false);
    const e = makeWorld(); e.strike();
    e.advance(60000);
    assert.ok(e.cut17());
    e.advance(100000);
    assert.equal(e.G.bed2_found_by_doyle, true, 'cut at about 60 s: the search beats the clock');
    assert.equal(e.G.bed2_arrested, false);
});

test("S7d Doyle's room-entered bark: dark variant while the lights are down, lit twin (her last room-entered bark) after port 17", () => {
    assert.equal(NORM[DOYLE][DOYLE_DARK].bark, "Leave the lights. Mrs Hargreaves is dropping and I can't see why.");
    assert.equal(NORM[DOYLE][DOYLE_LIT].bark, "Not now. Mrs Hargreaves is dropping and I can't see why.");
    assert.equal(DOYLE_DARK, NORM[DOYLE].findIndex(m => m.eventPattern === 'room_entered:hospital_ward'), 'the dark bark stays in place');
    assert.ok(DOYLE_LIT > DOYLE_DARK);
    // dark: lights down, no cut
    const d = makeWorld(); d.strike();
    assert.equal(evalCond(LIGHTS_DOWN, d.G), true);
    d.emit('room_entered:hospital_ward', WARD);
    assert.ok(d.said(DOYLE, DOYLE_DARK) && !d.said(DOYLE, DOYLE_LIT));
    // lit: port 17 cut first, then the player walks in
    const l = makeWorld(); l.strike(); assert.ok(l.cut17());
    assert.equal(evalCond(LIGHTS_DOWN, l.G), false);
    l.emit('room_entered:hospital_ward', WARD);
    assert.ok(l.said(DOYLE, DOYLE_LIT) && !l.said(DOYLE, DOYLE_DARK), 'the lit twin speaks and never mentions the lights');
    // neither after the crisis, before the strike, or with Doyle down
    const o = makeWorld(); o.strike(); assert.ok(o.pull2()); o.advance(10000);
    o.emit('room_entered:hospital_ward', WARD);
    assert.ok(!o.said(DOYLE, DOYLE_DARK) && !o.said(DOYLE, DOYLE_LIT));
    const p = makeWorld(); p.emit('room_entered:hospital_ward', WARD);
    assert.ok(!p.said(DOYLE, DOYLE_DARK) && !p.said(DOYLE, DOYLE_LIT));
    const k = makeWorld(); k.strike(); assert.ok(k.cut17()); k.set('ward_nurse_ko', true);
    k.emit('room_entered:hospital_ward', WARD);
    assert.ok(!k.said(DOYLE, DOYLE_LIT));
});

test("S7d Doyle's chat (ink strike_gate): the lights line while they are down, the plain line once port 17 is cut", () => {
    const inkjs = createRequire(import.meta.url)(join(js, '../assets/vendor/ink.js'));
    const src = readFileSync(join(root, 'scenarios/m02_ransomed_trust/ink/m02_npc_ward_nurse.json'), 'utf8').replace(/^\uFEFF/, '');
    const say = vars => {
        const story = new inkjs.Story(src);
        story.BindExternalFunction('player_name', () => 'Agent 0x00');
        for (const [k, v] of Object.entries(vars)) story.variablesState[k] = v;
        story.ChoosePathString('start');
        const lines = [];
        while (story.canContinue) lines.push(story.Continue().trim());
        return lines.join(' | ');
    };
    assert.match(say({ bed2_crisis_live: true, ghost_clinical_cut: false }), /^Sister Doyle: Leave the lights\. Mrs Hargreaves is dropping and I can't see why\./);
    const lit = say({ bed2_crisis_live: true, ghost_clinical_cut: true });
    assert.match(lit, /^Sister Doyle: Not now\. Mrs Hargreaves is dropping and I can't see why\./);
    assert.doesNotMatch(lit, /lights/i);
    assert.doesNotMatch(say({ bed2_crisis_live: false, ghost_clinical_cut: true }), /Mrs Hargreaves is dropping/);
});

test('S7d Ghost after the revive: "Bed 2 is alive. For now." and HaX keeps the eight-hours line, so the sentence is not said twice', () => {
    assert.equal(NORM[GHOST][GH.back].sendTimedMessage.message, 'Bed 2 is alive. For now.');
    assert.match(NORM[HAX][H.back].sendTimedMessage.message, /She won't last eight hours on paper\.$/);
    const w = makeWorld(); w.strike(); w.advance(260000);
    const said = w.fired.filter(f => f.text && /eight hours on paper/.test(f.text));
    assert.equal(said.length, 1, 'only HaX says it');
    assert.equal(said[0].owner, HAX);
});

// The HaX texts that can arrive during the clock. A mapping is "strike" when it answers the strike itself.
const HAX_AMBIENT = [
    { name: 'lockpicking guide offer', pattern: 'conversation_closed:opening_briefing_cutscene', payload: {} },
    { name: 'patients at risk', pattern: 'room_entered:hospital_ward', payload: WARD },
    { name: 'keypad safe', pattern: 'room_entered:security_office', payload: { roomId: 'security_office' } }
];
test('S7d ambient gate: while bed2_crisis_live is true HaX sends none of the gated ambient texts; they come back after, and the setters never get lost', () => {
    for (const a of HAX_AMBIENT) {
        const texts = NORM[HAX].filter(m => m.eventPattern === a.pattern && m.sendTimedMessage).map(m => m.sendTimedMessage.message);
        assert.ok(texts.length >= 1, a.name);
        const live = makeWorld(); live.strike();
        const before = live.fired.length;
        live.emit(a.pattern, a.payload);
        const sent = live.fired.slice(before).filter(f => f.owner === HAX && f.text);
        assert.deepEqual(sent, [], `${a.name}: silent during the crisis`);
        // the strike clock ends; the same event after it sends the text (a false condition does not use up onceOnly)
        assert.ok(live.pull2()); live.advance(12000);
        live.emit(a.pattern, a.payload);
        assert.ok(live.fired.slice(before).some(f => f.owner === HAX && f.text && texts.includes(f.text)), `${a.name}: sent after the crisis`);
    }
    // setters survive: each gated mapping's setter has an ungated twin
    for (const [pattern, key] of [['conversation_closed:opening_briefing_cutscene', 'lockpicking_guide_offered'], ['room_entered:security_office', 'seen_wall_safe']]) {
        const live = makeWorld(); live.strike();
        live.emit(pattern, { roomId: 'security_office' });
        assert.equal(live.G[key], true, `${key} is still set during the crisis`);
    }
});

test('S7d ambient gate: every HaX mapping that can speak during the clock is gated or on the strike path', () => {
    const gated = NORM[HAX].filter(m => m.sendTimedMessage && /!globalVars\.bed2_crisis_live/.test(m.condition || ''));
    assert.deepEqual(gated.map(m => m.eventPattern).sort(),
        ['conversation_closed:opening_briefing_cutscene', 'room_entered:hospital_ward', 'room_entered:security_office']);
    // no HaX text fires in the first 100 s of a strike run that only walks the route (ward and security office)
    const w = makeWorld(); w.strike();
    const before = w.fired.length;
    w.emit('room_entered:security_office', { roomId: 'security_office' });
    w.emit('room_entered:hospital_ward', WARD);
    w.emit('conversation_closed:opening_briefing_cutscene', {});
    w.advance(60000);
    assert.deepEqual(w.fired.slice(before).filter(f => f.owner === HAX && f.text), []);
});

test('S7d port 17 text: HaX says what is happening after a cut during the crisis, once, brisk', () => {
    // PX part B M10 appended a later text on the same event (the ward rounds one, gated on bed2_crisis_live), so find ours by its text
    const I = NORM[HAX].findLastIndex(m => m.eventPattern === gv('ghost_clinical_cut') && m.sendTimedMessage && /^Port 17's dead/.test(m.sendTimedMessage.message));
    assert.ok(I >= 0, 'the port 17 text mapping exists');
    const last = NORM[HAX][I];
    const msg = last.sendTimedMessage.message;
    assert.equal(msg, "Port 17's dead. The pump's still on Ghost's rate. Get to Bed 2, or Doyle finds it by hand.");
    assert.ok(msg.split(/\s+/).length <= 24, 'about twenty words');
    const w = makeWorld(); w.strike();
    assert.ok(w.cut17());
    assert.ok(w.said(HAX, I));
    // before the strike, in the arrest window and after an ending: silent
    const a = makeWorld(); assert.equal(a.cut17(), false, 'before the strike a click pulls nothing'); a.strike();
    assert.ok(!a.said(HAX, I), 'no cut, no text');
    const b = makeWorld(); b.strike(); b.advance(180000);
    assert.equal(b.G.bed2_arrested, true);
    assert.ok(b.cut17()); assert.ok(!b.said(HAX, I), 'cut in the arrest window');
    const c = makeWorld(); c.strike(); assert.ok(c.pull2()); c.advance(10000);
    assert.ok(c.cut17()); assert.ok(!c.said(HAX, I), 'cut after a bedside save');
});

test('Blind-run fix / R4 M1: HaX points at Ward 3 two seconds after the strike and stays silent once port 17 is cut', () => {
    assert.ok(HAXI >= 0, 'the pointer mapping exists');
    const m = NORM[HAX][HAXI];
    assert.equal(m.condition, 'value === true && !globalVars.ghost_clinical_cut');
    assert.equal(m.onceOnly, true);
    assert.deepEqual(m.sendTimedMessage, { delay: 2000, skipIfGlobal: 'ghost_clinical_cut', deliverWhileTalking: true, message: "Ward 3, now. Find which pump they're on and pull it off the network." });
    assert.doesNotMatch(m.sendTimedMessage.message, /register|monitor/i, 'the player works out which pump');
    // Ghost's 1 s text lands first, this 2 s one right behind it (R4 M1: one pointer, not three in 17 s)
    const ghostStrike = NORM[GHOST].find(g => g.eventPattern === gv('bed2_pump_hijacked'));
    assert.ok(ghostStrike.sendTimedMessage.delay < m.sendTimedMessage.delay);
    const w = makeWorld(); w.strike();
    w.advance(2000);
    assert.ok(w.said(HAX, HAXI), 'fires after the strike');
    assert.ok(w.said(GHOST, NORM[GHOST].indexOf(ghostStrike)));
    const a = makeWorld(); assert.equal(a.cut17(), false, 'port 17 cannot be pulled before flag 4');
    a.strike(); a.advance(2000);
    assert.ok(a.said(HAX, HAXI), 'the "Ward 3, now." pointer is said after the strike');
});

// ================================================================ slice 5D

test('5D retired early cut: Ghost never says the early-cut text, and no state has the cut without the strike', () => {
    const w = makeWorld();
    w.set('ghost_clinical_cut', true);   // by hand: no click can do this any more
    w.strike();
    assert.ok(!w.said(GHOST, GH.early), 'the retired text is not sent');
    const m = NORM[GHOST][GH.early];
    assert.match(m.condition, /!globalVars\.ghost_clinical_cut/);
    assert.match(m.condition, /globalVars\.ghost_clinical_cut === true/);
    assert.ok(m.sendTimedMessage && /You pulled my lead before I could use it on Ward 3\./.test(m.sendTimedMessage.message), 'the text stays in the scenario');
    for (const [key, { G }] of explore()) assert.ok(!(G.ghost_clinical_cut && !G.bed2_pump_hijacked), `cut without strike at ${key}`);
    // the retired condition holds in no state, whatever the globals
    for (const cut of [true, false]) for (const hij of [true, false]) assert.equal(evalCond(m.condition, { ...DEFAULTS, ghost_clinical_cut: cut, bed2_pump_hijacked: hij }), false);
});

test('5D port 17 pointer: the second HaX text on the strike, once, only for a player who looked at the lead', () => {
    const hax = NORM[HAX];
    const ptr = hax.findLast(m => m.eventPattern === gv('bed2_pump_hijacked') && m.condition === 'value === true && globalVars.port17_lead_seen === true');
    assert.notEqual(hax.indexOf(ptr), HAXI, 'it is not the "Ward 3, now." mapping');
    assert.equal(ptr.onceOnly, true);
    assert.ok(!ptr.setGlobal, 'no setGlobal, so it cannot cancel its own condition');
    assert.equal(ptr.sendTimedMessage.delay, 9000);
    assert.ok(ptr.sendTimedMessage.message.split(/\s+/).length <= 25);
    assert.match(ptr.sendTimedMessage.message, /port 17/);
    assert.equal(ptr.condition, 'value === true && globalVars.port17_lead_seen === true');
    assert.equal(DEFAULTS.port17_lead_seen, false);
    const I = hax.indexOf(ptr);
    const a = makeWorld();
    assert.equal(a.look17(), true, 'the first look sets the global');
    assert.equal(a.G.port17_lead_seen, true);
    a.look17();
    a.strike(); a.advance(10000);
    assert.ok(a.said(HAX, I), 'looked: the pointer is said');
    assert.equal(a.fired.filter(f => f.owner === HAX && f.idx === I).length, 1, 'once');
    assert.ok(a.said(HAX, HAXI));
    const b = makeWorld(); b.strike(); b.advance(10000);
    assert.ok(!b.said(HAX, I), 'never looked: no pointer');
    assert.ok(b.said(HAX, HAXI), 'Ward 3, now. is said either way');
    // looking after the strike changes nothing: the 'seen' action no longer holds
    assert.equal(b.look17(), false);
    // the strike's own mappings do not touch the global
    assert.equal(a.G.port17_lead_seen, true);
});

test('5D Ghost silent on a revival after the cut; HaX still speaks', () => {
    for (const rdm of [false, true]) {
        const w = makeWorld({ globals: rdm ? { ransom_decision_made: true } : {} });
        w.strike();
        w.advance(130000);
        assert.equal(w.cut17(), true, 'the lead is pulled late in the crisis');
        w.advance(300000);
        assert.equal(w.G.bed2_arrested, true, 'Bed 2 arrests');
        w.set('bed2_back', true);
        w.advance(10000);
        assert.ok(!w.said(GHOST, GH.back) && !w.said(GHOST, GH.backDecided), 'Ghost is cut off the ward devices and sends nothing');
        assert.ok(w.said(HAX, rdm ? H.backDecided : H.back), "HaX's revival text is said");
    }
    for (const i of [GH.back, GH.backDecided]) assert.match(NORM[GHOST][i].condition, /!globalVars\.ghost_clinical_cut/);
});

// ---------------------------------------------------------------- PX fix batch, review round 1 (M1-M5)

const GARY = 'gary_whitlock', VAL = 'security_guard_patrol', BED2P = 'patient_bed2';
for (const [id, key] of [[GARY, GARY], [VAL, VAL], [BED2P, BED2P]]) {
    const n = findNpc(SC, id);
    assert.ok(n, `${id} in the scenario`);
    NORM[key] = MGR._normalizeEventMappings(n.eventMappings);
}
const byText = (owner, re, pattern) => {
    const i = NORM[owner].findIndex(m => (!pattern || m.eventPattern === pattern) && re.test(m.bark || m.sendTimedMessage?.message || ''));
    assert.ok(i >= 0, `${owner} has a line matching ${re}`);
    return i;
};
const HX = {
    ninety: byText(HAX, /^Ninety seconds on Bed 2/, 'global_variable_changed:bed2_90_reached'),
    ninetyOld: byText(HAX, /^Ninety seconds on Bed 2/, 'global_variable_changed:bed2_pump_hijacked'),
    arrestOff: byText(HAX, /^Ward 3 radioed\. Bed 2 has arrested/),
    again: byText(HAX, /^Ward's radioed\. Her pressure/, 'global_variable_changed:bed2_135_reached'),
    againOld: byText(HAX, /^Ward's radioed\. Her pressure/, 'global_variable_changed:bed2_pump_hijacked'),
    pumpByPump: byText(HAX, /^Doyle's checking pumps by hand\. She won't reach Bed 2 for a while\./),
    decidedOn: byText(HAX, /^Ghost had cut her blood-pressure drug to a tenth\.$/),
    bayBoff: byText(HAX, /^Ward 3 just rang\. Bay B's lost the first of the two/),
    diedOff: byText(HAX, /^Ward 3 just rang\. Mrs Hargreaves has died/)
};
const RV = { s135: byText(RAVAL, /she's not going to hold this/, 'global_variable_changed:bed2_135_reached'), s135Old: byText(RAVAL, /she's not going to hold this/, 'global_variable_changed:bed2_pump_hijacked') };
const DY = { bayB: byText(DOYLE, /^Bay B's just rung\. We've lost the first of the two/), curtains: byText(DOYLE, /drawn the curtains in Bay B\. Her daughter's in there/) };
const hearsOf = (w, owner) => w.fired.filter(f => f.owner === owner).map(f => f.text);

test('R1 M1: the hand search after a port 17 cut is 60 s, so it matches the HaX comment and a cut at about 60 s still beats the clock', () => {
    assert.equal(TIMERS.bed2_found_by_hand.delayMs, 60000);
    const w = makeWorld(); w.strike();
    w.advance(20000);
    assert.ok(w.cut17());
    w.advance(59000);
    assert.equal(w.G.bed2_found_by_doyle, false, 'not before 60 s');
    w.advance(1000);
    assert.equal(w.G.bed2_found_by_doyle, true, 'found at 60 s');
});

test('R1 M5: ignored strike with the player off the ward: 90 s text, 135 s text, arrest text, revive text, and no Doyle or Raval barks', () => {
    const w = makeWorld({ timed: true });   // ward loaded, player elsewhere
    assert.equal(w.G.in_hospital_ward, false);
    w.strike();
    w.advance(88000);   // 94 s after the flag, 89 s after the hijack at 5 s
    assert.ok(!w.said(HAX, HX.ninety), 'not before 90 s after the hijack');
    w.advance(2000);
    assert.ok(w.said(HAX, HX.ninety), 'the 90 s text');
    w.advance(40000);   // 134 s after the hijack
    assert.ok(!w.said(HAX, HX.again));
    w.advance(6000);
    assert.ok(w.said(HAX, HX.again), 'the 135 s off-ward text');
    assert.ok(!w.said(RAVAL, RV.s135), 'Raval does not speak to the empty ward');
    w.advance(60000);
    assert.equal(w.G.bed2_arrested, true);
    assert.ok(w.said(HAX, HX.arrestOff), 'the arrest text');
    assert.ok(!w.said(DOYLE, idx(DOYLE, gv('bed2_arrested'))) && !w.said(RAVAL, idx(RAVAL, gv('bed2_arrested'))), 'no ward arrest barks off the ward');
    w.advance(15000);
    assert.equal(w.G.bed2_back, true);
    assert.ok(w.said(HAX, H.back), 'the revive text, off the ward');
    assert.ok(!w.said(HAX, H.backOn));
});

test('G3e fix: the 90 s text comes from timer bed2_90_reached; the old delayMs mapping never fires', () => {
    const t = TIMERS.bed2_90_reached;
    assert.equal(t.delayMs, 90000);
    assert.equal(t.startOnGlobal, 'bed2_pump_hijacked');
    assert.equal(t.cancelOnGlobal, 'bed2_pump_reset');
    assert.deepEqual(t.setGlobal, { bed2_90_reached: true });
    assert.equal(DEFAULTS.bed2_90_reached, false);
    for (const ward of [false, true]) {
        const w = makeWorld({ timed: true }); if (ward) w.onWard(); w.strike();
        w.advance(100000);
        assert.ok(w.said(HAX, HX.ninety), 'the 90 s text, on or off the ward');
        assert.ok(!w.said(HAX, HX.ninetyOld), 'the retired mapping stays silent');
    }
    const w = makeWorld({ timed: true }); w.strike();
    w.advance(20000);
    assert.ok(w.cut17());
    w.advance(80000);
    assert.ok(!w.said(HAX, HX.ninety), 'a port 17 cut drops the 90 s text');
});

test('R1 M5: on the ward the 135 s escalation is Raval\'s bark, not the HaX text', () => {
    const w = makeWorld({ timed: true }); w.onWard(); w.strike();
    w.advance(136000);
    assert.ok(w.said(RAVAL, RV.s135));
    assert.ok(!w.said(HAX, HX.again));
    assert.ok(w.said(HAX, HX.ninety), 'the 90 s text is said wherever the player is');
});

test('135 s fix: the 135 s escalation follows the player (timer bed2_135_reached), wherever the strike armed', () => {
    const t = TIMERS.bed2_135_reached;
    assert.equal(t.delayMs, 135000);
    assert.equal(t.startOnGlobal, 'bed2_pump_hijacked');
    assert.equal(t.cancelOnGlobal, 'bed2_pump_reset');
    assert.deepEqual(t.setGlobal, { bed2_135_reached: true });
    assert.ok(!/in_hospital_ward/.test(t.condition), 'the timer condition has no location part');
    assert.equal(DEFAULTS.bed2_135_reached, false);
    // strike armed off the ward (flag 4 in the server room), player walks onto the ward later: Raval barks, HaX stays quiet
    const on = makeWorld({ timed: true }); on.strike();
    on.advance(60000); on.onWard();
    on.advance(80000);
    assert.equal(on.G.bed2_135_reached, true);
    assert.ok(on.said(RAVAL, RV.s135), 'Raval barks for a player who reached the ward during the 135 s');
    assert.ok(!on.said(HAX, HX.again), 'no off-ward text');
    // player on the ward at arming, then leaves: HaX text, no bark
    const off = makeWorld({ timed: true }); off.onWard(); off.strike();
    off.advance(60000); off.onWard(false);
    off.advance(80000);
    assert.ok(off.said(HAX, HX.again), 'HaX texts for a player who left the ward during the 135 s');
    assert.ok(!off.said(RAVAL, RV.s135));
    // exactly one of the two
    for (const w of [on, off]) assert.equal(w.fired.filter(f => f.pattern === 'global_variable_changed:bed2_135_reached').length, 1);
    // a resolved strike gives neither: pull, cut (found by hand), or an arrest before 135 s
    for (const resolve of [w => w.pull2(), w => w.cut17()]) {
        const w = makeWorld({ timed: true }); w.onWard(); w.strike();
        w.advance(20000); assert.ok(resolve(w));
        w.advance(160000);
        assert.equal(w.G.bed2_135_reached, false, 'the timer dropped');
        assert.ok(!w.said(RAVAL, RV.s135) && !w.said(HAX, HX.again), 'neither line');
    }
});

test('135 s fix: the two old delayed 135 s mappings are retired in place and never fire', () => {
    for (const [owner, i] of [[HAX, HX.againOld], [RAVAL, RV.s135Old]]) {
        const m = NORM[owner][i];
        assert.match(m.condition, /value !== true$/, `${owner} old 135 s mapping carries the never-true clause`);
        for (const ward of [true, false]) {
            const w = makeWorld({ timed: true }); w.onWard(ward); w.strike();
            w.advance(140000);
            assert.ok(!w.said(owner, i), `${owner} old mapping never fires (ward=${ward})`);
        }
    }
    // the new mappings are appended after every other mapping of their owners
    // (the three ZDVM mappings, the invoice, the WhiteHat letter and the proposal pointer, were appended after them on HaX's list)
    const zdvm = (owner) => NORM[owner].filter(m => /lore_zds_invoice_found|whitehat_survey_found|zds_proposal_read/.test(m.eventPattern || '')).length;
    // S2-12, S2-13 and S1-t6 (three more HaX appends) come after those
    // Story-fix appends after the ZDVM run on HaX: S2-12, S2-13, S1-t6 twin, R1-m3 twins x2 plus the S5-25 flag-3 twin (index 141), then the G3e 90 s timer twin, then the S7 Boardroom keypad nudge, then the S10 offline-keys pickup, then the S11 paid-skip pair and scapegoat-close pair, then the R3 n2 filing-cabinet close.
    const s2tail = owner => (owner === HAX ? 42 : 0); // five late naming-nudge rows (flag 4 after the decision); row 7: the offline-keys twin of the strike pointer; PX lift: ten appends; R4: B1 Opus R1 added the ward_vestibule left_lobby setter; four appended (two more no-strike badge texts, the bed2_pump_reset badge text, the SSH-flag task close), then R4 slice B1: the m2 cabinet close and the three m7 left_lobby setters, then B2: the gary_cabinet_opened flag
    for (const [owner, i] of [[HAX, HX.again], [RAVAL, RV.s135]]) assert.equal(i, NORM[owner].length - 1 - zdvm(owner) - s2tail(owner), `${owner} new mapping is last bar the ZDVM appends`);
});

test('R1 M5: a player who made the decision before the arrest hears the cause on the ward (R1 m2)', () => {
    const w = makeWorld({ globals: { ransom_decision_made: true }, timed: true }); w.onWard(); w.strike();
    w.advance(190000);
    w.advance(15000);
    assert.equal(w.G.bed2_back, true);
    assert.ok(w.said(HAX, HX.decidedOn));
    const off = makeWorld({ globals: { ransom_decision_made: true } }); off.strike();
    off.advance(205000);
    assert.ok(!off.said(HAX, HX.decidedOn), 'off the ward the other twin speaks');
});

test('R1 M3: Doyle\'s lights setter needs the player on the ward, so an off-ward strike leaves Raval\'s entry twin to play once', () => {
    const w = makeWorld();   // ward loaded earlier, player elsewhere at the strike
    w.strike();
    assert.ok(!w.said(RAVAL, RAVAL_FIRST), 'the strike bark is gated out off the ward');
    assert.equal(w.G.raval_lights_bark_done, false, 'so the setter must not fire either');
    w.onWard();
    w.emit('room_entered:hospital_ward', WARD);
    assert.ok(w.said(RAVAL, RAVAL_TWIN), 'the entry twin plays');
    w.emit('room_entered:hospital_ward', WARD);
    assert.equal(w.fired.filter(f => f.owner === RAVAL && /Main lights/.test(f.text || '')).length, 1, 'once');
});

test('R1 M4: Mrs Hargreaves\'s "there\'s me screen" bark is silent after an arrest', () => {
    const screen = byText(BED2P, /there's me screen/);
    const play = arrested => {
        const w = makeWorld({ globals: { bed2_arrested: arrested } }); w.loadNpc(BED2P); w.onWard();
        w.set('ward_recovering', true);
        w.advance(5000);
        return w.said(BED2P, screen);
    };
    assert.equal(play(false), true, 'before any arrest she says it');
    assert.equal(play(true), false, 'after an arrest she is asleep');
});

test('R1 M5: port 17 pulled in front of Gary: his bark plays, with the find at 60 s (the 30 s HaX text is retired, R3 m26)', () => {
    const w = makeWorld({ timed: true }); w.loadNpc(GARY);
    w.strike();
    w.advance(10000);
    assert.ok(w.cut17());
    assert.ok(w.said(GARY, byText(GARY, /Who put that in my cabinet/)));
    assert.equal(w.G.gary_barked_port17, true);
    assert.ok(!w.G.gary_said_port17, 'S5-6: only the hub line sets gary_said_port17');
    assert.ok(!w.said(HAX, HX.pumpByPump));
    w.advance(30000);
    assert.ok(!w.said(HAX, HX.pumpByPump), 'R3 m26: the 30 s beat is retired in place');
    w.advance(30000);
    assert.equal(w.G.bed2_found_by_doyle, true, 'found at 60 s');
    // not when Gary is knocked out, and not when the cut is not during the crisis
    const ko = makeWorld({ globals: { gary_ko: true } }); ko.loadNpc(GARY); ko.strike(); ko.cut17();
    assert.ok(!ko.said(GARY, byText(GARY, /Who put that in my cabinet/)));
});

test('R1 M5: Val\'s corridor bark after Reeves is arrested, once; her cover-burn bark is gone but the knot, speed and dwell stay', () => {
    const w = makeWorld(); w.loadNpc(VAL);
    w.emit('room_entered:office_corridor', { roomId: 'office_corridor' });
    assert.ok(!hearsOf(w, VAL).some(t => /Your people rang the desk/.test(t || '')), 'not before the arrest');
    w.set('insider_asset_arrested', true);
    w.emit('room_entered:office_corridor', { roomId: 'office_corridor' });
    w.emit('room_entered:office_corridor', { roomId: 'office_corridor' });
    assert.equal(hearsOf(w, VAL).filter(t => /Your people rang the desk/.test(t || '')).length, 1);
    const burn = NORM[VAL].find(m => m.eventPattern === gv('cover_burned'));
    assert.ok(burn, 'the cover_burned mapping stays');
    assert.equal(burn.bark, undefined, 'no remote bark');
    assert.equal(burn.barkDelay, undefined);
    assert.equal(burn.targetKnot, 'cover_challenge');
    assert.equal(burn.setPatrolSpeed, 62);
    assert.equal(burn.setDwellMultiplier, 0.4);
});

test('R1 M5: combined route, Bay B: the first death comes 30 s after the aftermath (90 s after the decision) and is told once', () => {
    const decide = globals => {
        const w = makeWorld({ globals });
        w.set('ransom_decision_made', true); w.set('ward_recovering', true);
        return w;
    };
    // on the ward
    const on = decide({}); on.onWard();
    on.advance(59000);
    assert.equal(on.G.bay_b_cr_death, false);
    on.advance(1000);   // aftermath at 60 s
    assert.equal(on.G.restore_aftermath_shown, true);
    on.advance(29000);
    assert.equal(on.G.bay_b_cr_death, false, 'not before +30 s');
    on.advance(1000);
    assert.equal(on.G.bay_b_cr_death, true);
    assert.ok(on.said(DOYLE, DY.bayB), 'Doyle tells it on the ward');
    assert.equal(on.G.bay_b_death_told, true);
    assert.ok(!on.said(HAX, HX.bayBoff));
    // off the ward: HaX relays, nothing is marked told, the curtains catch-up plays on entry
    const off = decide({});
    off.advance(90000);
    assert.equal(off.G.bay_b_cr_death, true);
    assert.ok(off.said(HAX, HX.bayBoff));
    assert.ok(!off.said(DOYLE, DY.bayB));
    assert.equal(off.G.bay_b_death_told, false);
    off.onWard();
    off.emit('room_entered:hospital_ward', WARD);
    assert.ok(off.said(DOYLE, DY.curtains), 'the catch-up on entry');
    // the other routes never lose a patient here
    for (const route of [{ paid_ransom: true }, { ghost_keys_used: true }]) {
        const w = makeWorld({ globals: route });
        w.set('ransom_decision_made', true); w.set('ward_recovering', true);
        w.advance(200000);
        assert.equal(w.G.bay_b_cr_death, false, JSON.stringify(route));
    }
});

test('R1 M5: the W1 list covers every room, so in_hospital_ward is cleared on every room entry and set on the ward', () => {
    const rooms = Object.keys(SC.rooms);
    assert.ok(rooms.includes('hospital_ward'));
    const maps = findAll(SC, n => n && n.eventPattern && n.setGlobal && 'in_hospital_ward' in n.setGlobal);
    for (const r of rooms) {
        const m = maps.filter(x => x.eventPattern === `room_entered:${r}`);
        assert.equal(m.length, 1, `exactly one in_hospital_ward mapping for ${r}`);
        assert.equal(m[0].setGlobal.in_hospital_ward, r === 'hospital_ward', r);
    }
    assert.equal(maps.length, rooms.length, 'no mapping for a room that does not exist');
});

test('R2 m3: Ghost\'s two reworded decision texts are pinned with their conditions', () => {
    const maps = findAll(NPCS[GHOST].eventMappings, n => n && n.sendTimedMessage && n.eventPattern === 'objective_task_completed:make_ransom_decision');
    const pin = (message, truths, falses) => {
        const m = maps.filter(x => x.sendTimedMessage.message === message);
        assert.equal(m.length, 1, `one mapping sends "${message}"`);
        for (const g of truths) assert.equal(evalCond(m[0].condition, { ...DEFAULTS, ...g }), true, JSON.stringify(g));
        for (const g of falses) assert.equal(evalCond(m[0].condition, { ...DEFAULTS, ...g }), false, JSON.stringify(g));
    };
    pin('You\'ve used my keys. Now send what you promised.',
        [{ ghost_keys_used: true, paid_ransom: false }], [{ ghost_keys_used: false }, { ghost_keys_used: true, paid_ransom: true }]);
    pin('Mrs Hargreaves had gone into cardiac arrest before you chose. You still took the long restore.',
        [{ bed2_arrest_known_at_decision: true, ghost_keys_used: false, ward_recovering: false, paid_ransom: false }],
        // m02 phone B1: keyed on the decision-time flag, since the held row is judged again after Bed 4
        [{ bed2_arrest_known_at_decision: false }, { bed2_arrested: true }, { bed2_arrest_known_at_decision: true, ward_recovering: true }, { bed2_arrest_known_at_decision: true, ghost_keys_used: true }]);
});

test('R3 m1: item_unlocked for the IT filing cabinet completes investigate_gary_office; another item does not', () => {
    const owners = Object.keys(NPCS).filter(id => NORM[id].some(m => m.eventPattern === 'item_unlocked' && m.completeTask === 'investigate_gary_office'));
    assert.equal(owners.length, 1, 'one NPC carries the cabinet-opened mapping');
    const closes = w => w.fired.filter(f => f.completeTask === 'investigate_gary_office' && f.pattern === 'item_unlocked');
    const other = makeWorld();
    other.loadNpc(owners[0]);
    other.emit('item_unlocked', { itemId: 'it_filing_cabinet_decoy' });
    other.emit('item_unlocked', { itemId: 'security_safe' });
    assert.equal(closes(other).length, 0, 'a different itemId closes nothing');
    const w = makeWorld();
    w.loadNpc(owners[0]);
    w.emit('item_unlocked', { itemId: 'it_filing_cabinet' });
    assert.equal(closes(w).length, 1, 'the cabinet opening completes the task');
    w.emit('item_unlocked', { itemId: 'it_filing_cabinet' });
    assert.equal(closes(w).length, 1, 'once only');
});
