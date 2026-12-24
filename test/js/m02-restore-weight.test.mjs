// m02 S8: the weight of the restore choice (PLAN_R5 2.4.2, 2.4.4). Reads the rendered recovery
// console and the Ward 3 ops board through the real BackupRecoveryMinigame variant logic
// (computeView) and the engine's condition grammar: each route's text with and without a Bed 2
// arrest, the Ward 3 strings shared with the ERB table, and the aftermath board per route.
// The strike-driven checks (the confirm block across the crisis, the Bed 2 death on escrow)
// sit with the strike world in m02-ghost-strike.test.mjs.
// Run with: node --test test/js/m02-restore-weight.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
import { rubySync } from './helpers/ruby-preload.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const ERB = join(root, 'scenarios/m02_ransomed_trust/scenario.json.erb');

function renderedScenario() {
    const script = `$stdout = File.open(File::NULL, 'w'); $stderr = File.open(File::NULL, 'w')
      require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      json, = render_erb_to_json(${JSON.stringify(ERB)})
      STDOUT.puts JSON.generate(json)`;
    const r = rubySync(['-e', script], { encoding: 'utf8', maxBuffer: 1 << 26 });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.trim().split('\n').pop();
}
const RAW = renderedScenario();
const SC = JSON.parse(RAW);
const findAll = (node, pred, out = []) => {
    if (Array.isArray(node)) node.forEach(x => findAll(x, pred, out));
    else if (node && typeof node === 'object') { if (pred(node)) out.push(node); Object.values(node).forEach(x => findAll(x, pred, out)); }
    return out;
};
const one = (pred, what) => { const r = findAll(SC, pred); assert.equal(r.length, 1, `exactly one ${what}`); return r[0]; };
const CONSOLE = one(n => n.id === 'hospital_recovery_console', 'recovery console').minigameData;
const BOARD = one(n => n.name === 'Emergency Ops Board' && Array.isArray(n.textVariants), 'Emergency Ops Board');

// ---------------------------------------------------------------- engine modules

globalThis.window = { gameState: { globalVariables: {} } };
const dataUrl = src => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const globalCondition = readFileSync(join(js, 'utils/global-condition.js'), 'utf8')
    .replace("'./parse-literal.js'", `'${pathToFileURL(join(js, 'utils/parse-literal.js')).href}'`);
let src = readFileSync(join(js, 'minigames/backup-recovery/backup-recovery-minigame.js'), 'utf8');
src = src.split("'../framework/base-minigame.js'").join(`'${dataUrl('export class MinigameScene {}')}'`);
src = src.split("'../../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`);
src = src.split("'../../utils/global-condition.js'").join(`'${dataUrl(globalCondition)}'`);
// scroll-cue.js has no imports of its own, so its file URL resolves from a data: module
const { BackupRecoveryMinigame } = await import(dataUrl(src.split("'../../utils/scroll-cue.js'").join(`'${pathToFileURL(join(js, 'utils/scroll-cue.js')).href}'`)));
const { evaluateGlobalCondition } = await import(dataUrl(globalCondition));

// What the console draws at these globals: the real computeView over the rendered minigameData.
function consoleView(globals) {
    const c = Object.create(BackupRecoveryMinigame.prototype);
    c.getMinigameData = () => CONSOLE;
    c.baseSources = CONSOLE.backupRecoverySources;
    const saved = window.gameState;
    window.gameState = { globalVariables: { ...SC.globalVariables, ...globals } };
    try { return c.computeView(); } finally { window.gameState = saved; }
}
const src_ = (view, id) => { const s = view.sources.find(x => x.id === id); assert.ok(s, `source ${id}`); return s; };
// The board text at these globals: first textVariant whose condition holds, else the base text.
const boardText = globals => {
    const G = { ...SC.globalVariables, ...globals };
    const v = BOARD.textVariants.find(x => evaluateGlobalCondition(x.condition, G));
    return v ? v.value : BOARD.text;
};

// ---------------------------------------------------------------- the console, per route

const esc_ = t => new RegExp(`^${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`);
const ROUTES = {
    ransom_payment: { status: 'WARDS BACK ~07:00 · ½ HOUR MORE ON PAPER',
        atRisk: esc_("At risk -- Bay B: 2 critical since before the attack. Decryption runs host by host and their monitors come back last. Expected deaths: 1."),
        note: "Dr Kim pays on emergency authority. Bay B's monitors come back last.", arrestBullet: null },
    ghost_keys: { status: 'WARDS BACK ~07:30 · 1 HOUR MORE ON PAPER',
        atRisk: esc_("At risk -- the attacker's keys are used as sent and cannot be checked against the offline keys. Bay B: 2 critical; one is not expected to last the hour. Expected deaths: 1."),
        note: 'These keys come from the attacker. Treat every system they unlock as still open to the attacker.', arrestBullet: null },
    combined_recovery: { status: 'WARDS BACK ~10:30 · 4 HOURS MORE ON PAPER',
        atRisk: esc_("At risk -- Bay B: 2 critical since before the attack. Every host's key is checked against the offline keys before it decrypts: four more hours on paper, longer than either is expected to last. Expected deaths: 2."),
        note: "Four more hours on paper obs. Bay B's two patients are not expected to last that long. Expected deaths: 2.", arrestBullet: 'Ward 3 (Sister Doyle): Bed 2 should hold for four hours.' },
    offline_keys_only: { status: 'WARDS BACK ~14:30 · 8 HOURS MORE ON PAPER',
        atRisk: esc_('At risk -- Bay B: 2 critical. Renal: 12 on dialysis with paper obs. Bed 4: ventilator, no alarm relay, will fail unwatched. Expected deaths: 3 to 5.'),
        arrestAtRisk: 'At risk -- Bay B: 2 critical. Renal: 12 on dialysis with paper obs. Bed 4: ventilator, no alarm relay, will fail unwatched. Expected deaths: 4 to 5.',
        note: "Eight more hours on paper obs across 47 patients. Expect deaths in Bay B and Renal. Bed 4's ventilator has no alarm relay and will fail unwatched. Expected deaths: 3 to 5.",
        arrestBullet: "Ward 3 (Sister Doyle): Bed 2 won't last eight hours on paper.",
        arrestNote: "Eight more hours on paper obs across 47 patients. Expect deaths in Bay B and Renal. Bed 4's ventilator has no alarm relay and will fail unwatched, and Bed 2 won't last eight hours on paper. Expected deaths: 4 to 5." }
};

test('console: each route leads with wards-back time and hours on paper, then who is at risk; no stale risk bullets', () => {
    const v = consoleView({});
    for (const [id, r] of Object.entries(ROUTES)) {
        const s = src_(v, id);
        // S5-53: with no keys offered the Ghost card shows the neutral status; the wards-back status sits in whenAvailable
        assert.equal(s.status, id === 'ghost_keys' ? 'NO KEYS OFFERED' : r.status, `${id} status`);
        assert.match(s.bullets[0], r.atRisk, `${id} leads with the at-risk bullet`);
        assert.equal(s.confirmNote, r.note, `${id} confirm note`);
        assert.equal(s.variantIndex, -1, `${id} shows its base text with no arrest`);
        assert.ok(!s.bullets.some(b => /^(Recovery time|Patient risk):/.test(b)), `${id} drops the old Recovery time / Patient risk bullets`);
        assert.ok(s.bullets.some(b => /^Cost:/.test(b)) && s.bullets.some(b => /^Prerequisite:/.test(b)), `${id} keeps cost and prerequisite`);
    }
    const ghostAvail = src_(v, 'ghost_keys').whenAvailable.bullets;
    assert.match(ghostAvail[0], ROUTES.ghost_keys.atRisk, "Ghost's offered list leads with the same at-risk bullet");
    assert.ok(!ghostAvail.some(b => /^(Recovery time|Patient risk):/.test(b)));
    // escrow alone is the danger route
    const esc = src_(v, 'offline_keys_only');
    assert.equal(esc.statusTone, 'danger');
    assert.equal(esc.bannerTone, 'danger');
    assert.equal(esc.bannerText, 'CAUTION: EIGHT MORE HOURS ON PAPER OBS');
    assert.ok(!esc.variantSetsGlobal, 'no warning flag without an arrest');
});

test('console: after a Bed 2 arrest, escrow and combined add Doyle\'s line; only escrow sets bed2_warning_seen', () => {
    const plain = consoleView({});
    for (const G of [{ bed2_arrested: true }, { bed2_arrested: true, bed2_back: true }]) {
        const v = consoleView(G);
        for (const [id, r] of Object.entries(ROUTES)) {
            const s = src_(v, id), base = src_(plain, id);
            if (!r.arrestBullet) {
                assert.equal(s.variantIndex, -1, `${id} has no Bed 2 variant`);
                assert.deepEqual(s.bullets, base.bullets);
                continue;
            }
            assert.equal(s.variantIndex, 0, `${id} shows its Bed 2 variant`);
            if (r.arrestAtRisk) assert.deepEqual(s.bullets, [r.arrestAtRisk, base.bullets[1], base.bullets[2], r.arrestBullet], `${id} shows one figure, then Doyle's line`);
            else assert.deepEqual(s.bullets, [...base.bullets, r.arrestBullet], `${id} appends Doyle's line`);
            assert.equal(s.status, r.status, `${id} keeps its status`);
        }
        const esc = src_(v, 'offline_keys_only');
        assert.equal(esc.confirmNote, ROUTES.offline_keys_only.arrestNote);
        assert.deepEqual(esc.variantSetsGlobal, { bed2_warning_seen: true });
        assert.equal(src_(v, 'combined_recovery').variantSetsGlobal, null, 'combined sets no warning flag');
        assert.equal(src_(v, 'combined_recovery').confirmNote, ROUTES.combined_recovery.note);
        // the escrow outcome keeps its list and adds Doyle's warning before the Bed 4 line
        const out = esc.outcomeBullets, baseOut = src_(plain, 'offline_keys_only').outcomeBullets;
        assert.equal(out.length, baseOut.length + 1);
        assert.deepEqual(out.slice(0, -2), baseOut.slice(0, -1));
        assert.equal(out.at(-2), "Sister Doyle's warning stands: Bed 2 won't last eight hours on paper.");
        assert.equal(out.at(-1), baseOut.at(-1));
        assert.match(out.at(-1), /^Bed 4's countdown has started/);
    }
});

test('console: the header strip, the Ward 3 lines and the confirm block follow the strike globals', () => {
    const fuel = 'BOARD VOTE 08:00 · GENERATOR FUEL OUT 14:47 · 47 PATIENTS ON PAPER OBS';
    const texts = G => consoleView(G).headerLines.map(l => l.text);
    assert.deepEqual(texts({}), [fuel]);
    assert.equal(consoleView({}).block, null);
    const crisis = { bed2_crisis_live: true, bed2_ward_busy: true };
    assert.deepEqual(texts(crisis), [fuel, CONSOLE.headerLines[1].text]);
    assert.equal(consoleView(crisis).block.message, CONSOLE.confirmBlockedWhen.message);
    const arrest = { bed2_arrested: true, bed2_ward_busy: true };
    assert.deepEqual(texts(arrest), [fuel, CONSOLE.headerLines[2].text]);
    assert.ok(consoleView(arrest).block);
    const back = { bed2_arrested: true, bed2_back: true, bed2_crisis_over: true };
    assert.deepEqual(texts(back), [fuel]);
    assert.equal(consoleView(back).block, null);
    assert.equal(CONSOLE.headerLines[1].tone, 'danger');
    assert.equal(CONSOLE.headerLines[2].tone, 'danger');
});

test('console: confirm re-checks the routes when the Bed 2 arrest lands after the console was drawn', () => {
    const c = Object.create(BackupRecoveryMinigame.prototype);
    c.getMinigameData = () => CONSOLE;
    c.baseSources = CONSOLE.backupRecoverySources;
    window.gameState = { globalVariables: { ...SC.globalVariables } };
    assert.equal(c.refreshView(), false, 'first draw');
    assert.equal(c.refreshView(), false, 'nothing moved');
    window.gameState.globalVariables.bed2_arrested = true;
    window.gameState.globalVariables.bed2_ward_busy = true;
    assert.equal(c.refreshView(), true, 'the arrest changes the routes: confirm warns before it commits');
    window.gameState.globalVariables.bed2_ward_busy = false;
    window.gameState.globalVariables.bed2_back = true;
    assert.equal(c.refreshView(), true, 'the revive drops the arrest header line: confirm warns again');
    assert.equal(c.refreshView(), false);
    assert.equal(CONSOLE.changedMessage, 'Ward 3 has changed. Read the routes again, then confirm.');
});

test('console: the Ward 3 strings come from the ERB table, match the plan, and appear once', () => {
    const erb = readFileSync(ERB, 'utf8');
    const block = erb.match(/console_ward3 = \{([\s\S]*?)\n\}/);
    assert.ok(block, 'console_ward3 table in the ERB');
    const table = Object.fromEntries([...block[1].matchAll(/^\s*(\w+):\s*"((?:[^"\\]|\\.)*)"/gm)].map(m => [m[1], JSON.parse(`"${m[2]}"`)]));
    const plan = {
        strike_header: 'WARD 3: A PUMP IS UNDER REMOTE CONTROL. Restore waits until it is safe.',
        arrest_header: 'WARD 3: A PATIENT HAS ARRESTED. Restore waits until the team has finished.',
        save_header: 'WARD 3 BED 2: pump reset, patient stable.',
        confirm_block: 'Restore is on hold until Ward 3 is safe. The pump is on Ward 3, Bed 2.',
        changed: 'Ward 3 has changed. Read the routes again, then confirm.'
    };
    assert.deepEqual(table, plan);
    assert.equal(CONSOLE.headerLines[1].text, table.strike_header);
    assert.equal(CONSOLE.headerLines[2].text, table.arrest_header);
    // M4 (coherence R2): the save path shows Bed 2's state, so the strike reaches the restore screen
    assert.equal(CONSOLE.headerLines[3].text, table.save_header);
    assert.equal(CONSOLE.headerLines[3].condition, 'globalVars.bed2_crisis_over && !globalVars.bed2_back');
    assert.equal(CONSOLE.confirmBlockedWhen.message, table.confirm_block);
    assert.equal(CONSOLE.changedMessage, table.changed);
    for (const s of Object.values(table)) assert.equal(RAW.split(JSON.stringify(s)).length - 1, 1, `"${s}" appears once in the rendered scenario`);
});

// ---------------------------------------------------------------- the ops board after the choice

test('ops board: before the aftermath it is unchanged; then one board per route, escrow by Bed 4 and Bed 2 state', () => {
    const before = boardText({ ransom_decision_made: true, ward_recovering: true, paid_ransom: true });
    assert.match(before, /^EMERGENCY OPERATIONS -- RECOVERING/, 'the old recovering board until restore_aftermath_shown');
    assert.equal(boardText({ ransom_decision_made: true, slow_path_window_open: true }), BOARD.text);
    const A = { ransom_decision_made: true, restore_aftermath_shown: true };
    const ghost = boardText({ ...A, ward_recovering: true, ghost_keys_used: true });
    assert.match(ghost, /^EMERGENCY OPERATIONS -- RESTORE RUNNING\n\nAttacker's free keys: wards back ~07:30/);
    assert.match(ghost, /WARD STATUS\n {2}- Bay B: 1 died before monitoring returned, family present\n {2}- Bay B: 1 stable on returned monitoring$/);
    const paid = boardText({ ...A, ward_recovering: true, paid_ransom: true });
    assert.match(paid, /Ransom paid: wards back ~07:00\n\nWARD STATUS\n {2}- Bay B: 1 died before monitoring returned, family present\n {2}- Bay B: 1 stable on returned monitoring$/);
    const both = boardText({ ...A, ward_recovering: true });
    assert.match(both, /Both key sets: wards back ~10:30\n\nWARD STATUS\n {2}- Bay B: 2 deteriorating, families called$/);
    for (const t of [ghost, paid, both]) assert.doesNotMatch(t, /Renal|Bed 4|Bed 2/);
    const E = { ...A, slow_path_window_open: true };
    const cases = [
        [{}, 'Ward 3 Bed 4: ventilator out of sync, nurse needed', null],
        [{ bed4_manually_stabilised: true }, 'Ward 3 Bed 4: on manual ventilation', null],
        [{ patient_bed4_deceased: true }, 'Ward 3 Bed 4: died', null],
        [{ bed2_arrest_known_at_decision: true }, 'Ward 3 Bed 4: ventilator out of sync, nurse needed', null],
        // C2: arrested before the choice (or without the warning), she is holding, as the relay says
        [{ bed2_arrested: true }, 'Ward 3 Bed 4: ventilator out of sync, nurse needed', 'Ward 3 Bed 2: post-arrest, holding'],
        [{ bed2_arrested: true, bed4_manually_stabilised: true }, 'Ward 3 Bed 4: on manual ventilation', 'Ward 3 Bed 2: post-arrest, holding'],
        [{ bed2_arrested: true, bed2_back: true, bed2_arrest_known_at_decision: true }, 'Ward 3 Bed 4: ventilator out of sync, nurse needed', 'Ward 3 Bed 2: post-arrest, holding'],
        [{ bed2_arrested: true, patient_bed2_deceased: true }, 'Ward 3 Bed 4: ventilator out of sync, nurse needed', 'Ward 3 Bed 2: died'],
        [{ bed2_arrested: true, bed2_arrest_known_at_decision: true, bed2_warning_seen: true }, 'Ward 3 Bed 4: ventilator out of sync, nurse needed', 'Ward 3 Bed 2: post-arrest, failing on paper obs'],
        [{ bed2_arrest_known_at_decision: true, bed2_warning_seen: true }, 'Ward 3 Bed 4: ventilator out of sync, nurse needed', 'Ward 3 Bed 2: post-arrest, failing on paper obs'],
        [{ bed2_arrest_known_at_decision: true, bed2_warning_seen: true, bed4_manually_stabilised: true }, 'Ward 3 Bed 4: on manual ventilation', 'Ward 3 Bed 2: post-arrest, failing on paper obs'],
        [{ bed2_arrest_known_at_decision: true, bed2_warning_seen: true, bed4_manually_stabilised: true, patient_bed2_deceased: true }, 'Ward 3 Bed 4: on manual ventilation', 'Ward 3 Bed 2: died'],
        [{ bed2_arrest_known_at_decision: true, bed2_warning_seen: true, patient_bed4_deceased: true, patient_bed2_deceased: true }, 'Ward 3 Bed 4: died', 'Ward 3 Bed 2: died']
    ];
    for (const [g, bed4, bed2] of cases) {
        const t = boardText({ ...E, ...g });
        const want = ['Bay B: 2 deteriorating, families called', 'Renal: one dialysis line failing, renal team called', bed4, bed2].filter(Boolean);
        assert.equal(t, `EMERGENCY OPERATIONS -- RESTORE RUNNING\n\nOffline keys: wards back ~14:30\n\nWARD STATUS\n${want.map(l => `  - ${l}`).join('\n')}`, JSON.stringify(g));
    }
    // no condition uses || (the board's grammar is the timers' one)
    for (const v of BOARD.textVariants) assert.doesNotMatch(v.condition, /\|\|/);
});

// ---------------------------------------------------------------- HaX's route texts

test("HaX: one route text per decision mapping at 20 s, after Kim's 18 s texts; the press pointer waits 70 s, past the relay's 60 s hold", () => {
    const hax = one(n => n.id === 'agent_0x99' && Array.isArray(n.eventMappings), 'HaX').eventMappings;
    const want = {
        ransom_payment: "Ransom's paid. Wards back by seven. Bay B's monitors come back last, and one of the two might not hold on till then.",
        offline_keys_only: "Offline keys are running. The console shows when the wards are back. Bay B stays on paper until then.",
        combined_recovery: "Both key sets are in. Four more hours on paper. Bay B's still the worry.",
        ghost_keys: "Ghost's keys are in. Ward monitoring back by half seven, and whatever they decrypt, Ghost can reach again."
    };
    for (const [id, msg] of Object.entries(want)) {
        const m = hax.filter(x => x.eventPattern === 'global_variable_changed:backup_recovery_source' && x.condition === `value === '${id}'`);
        assert.equal(m.length, 1, `one decision mapping for ${id}`);
        assert.deepEqual(m[0].sendTimedMessage, { delay: 20000, message: msg });
    }
    const kim = hax.filter(x => x.eventPattern === 'objective_task_completed:make_ransom_decision' && /advised_board/.test(x.condition || ''));
    assert.ok(kim.length >= 4 && kim.every(x => x.sendTimedMessage.delay < 20000), "Kim's advice texts land first");
    const pointer = hax.filter(x => /boardroom's comms relay(,| is) the last thing you do here/.test(x.sendTimedMessage?.message || ''));
    assert.equal(pointer.length, 2, 'the lockbox-first pointer and its named twin');
    const hold = SC.timers.find(t => t.id === 'restore_aftermath')?.delayMs;
    assert.ok(hold > 0, 'the relay hold timer exists');
    for (const p of pointer) {
        assert.ok(p.sendTimedMessage.delay > hold, "pointer lands after the relay's 60 s hold");
    }
    // S5-52: silent once the relay is opened or the pointer was answered in the phone/press ink. The lockbox-first
    // text is silent once the box is open (the relay refuses before that, so it can't have been opened).
    assert.deepEqual(pointer.map(p => p.sendTimedMessage.skipIfGlobal).sort(), ['log_pointer_moot', 'relay_pointer_moot']);
    const phoneInk = readFileSync(join(root, 'scenarios/m02_ransomed_trust/ink/m02_phone_agent0x99.ink'), 'utf8');
    const pressInk = readFileSync(join(root, 'scenarios/m02_ransomed_trust/ink/m02_object_press_terminal.ink'), 'utf8');
    assert.match(phoneInk, /#set_global:relay_pointer_moot:true/);
    assert.match(pressInk, /#set_global:relay_pointer_moot:true/);
});
