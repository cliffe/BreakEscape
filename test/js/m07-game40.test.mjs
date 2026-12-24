// m07 game 40: the credits' site cards, the debrief task's words once asked for, and the flag-2 texts.
// Run with: node test/js/m07-game40.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { renderScenario, makeSim, npcsOf, root } from './helpers/mapping-sim.mjs';
import { shimAim } from './helpers/aim-shim.mjs';

// The music modules read window and build an AudioContext as they load.
globalThis.window = { gameState: { globalVariables: {} } };
const node = () => new Proxy(function () {}, { get: (t, k) => (k === 'value' ? 0 : node()), apply: () => node() });
globalThis.AudioContext = class { constructor() { return new Proxy(this, { get: () => node() }); } };
const { endingReplayOptions } = await import('../../public/break_escape/js/music/scenario-music-events.js');

const js = join(root, 'public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
globalThis.document = { querySelector: () => null };
await import(join(js, 'utils/global-condition.js'));
const panelSrc = shimAim(readFileSync(join(js, 'ui/objectives-panel.js'), 'utf8'))
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'./modal-stack.js'").join(`'${dataUrl('export const openModalCount = () => 0;')}'`)
    .split("'./hud-lanes.js'").join(`'${dataUrl(readFileSync(join(js, 'ui/hud-lanes.js'), 'utf8'))}'`);
const { ObjectivesPanel } = await import(dataUrl(panelSrc));

const { scenario, error } = renderScenario('m07_architects_gambit');
const skip = error || false;

// ---- credits ----
const credits = (over) => {
    const entry = scenario.music.events.find((e) => e.credits?.some((r) => r.text === 'MISSION COMPLETE'));
    const globals = { ...scenario.globalVariables, [entry.trigger.split(':')[1]]: true, ...over };
    window.gameState = { globalVariables: globals };
    return endingReplayOptions(scenario, globals, null).credits.map((r) => r.text).filter(Boolean);
};
// The ON SITE card, then every card under the RECOVERED heading (up to the next heading).
const site = (rows) => {
    const from = rows.indexOf('── RECOVERED ──');
    const end = rows.findIndex((t, i) => i > from && t.startsWith('──'));
    return [...rows.filter((t) => t.startsWith('ON SITE')), ...rows.slice(from + 1, end < 0 ? rows.length : end)];
};
const OLD = [/ON SITE: Went for the grid/, /behind the vault splice/, /the rest left as it was/i, /rest of the site left as it was/i, /site's other papers/i, /THOMAS PARK: Talked,/, /NOTHING FURTHER RECOVERED/];

const SEARCHED_ONE = 'ON SITE: The cable vault searched, one of its two printouts left unread';
const PAPERS = 'SITE PAPERS: Bagged and logged for the evidence team';
const TOMB = "TOMB GAMMA: Dossier recovered, the Architect's workshop, no coordinates on file";
const MOLE = 'MOLE INTERCEPT: Evidence recovered, SAFETYNET tasking read before it was sent';
const CARDS = {
    neither: [PAPERS, 'CABLE VAULT: Its two printouts went to the evidence team unread'],
    dossier: [SEARCHED_ONE, PAPERS, TOMB],
    intercept: [SEARCHED_ONE, PAPERS, MOLE],
    both: ['ON SITE: Searched room by room', PAPERS, TOMB, MOLE]
};
const READ = { neither: [false, false], dossier: [true, false], intercept: [false, true], both: [true, true] };

for (const [name, [tomb, mole]] of Object.entries(READ)) {
    test(`credits: ${name} printout(s) read`, { skip }, () => {
        for (const vault_entered of [false, true]) {
            const rows = credits({ found_tomb_gamma: tomb, found_mole_evidence: mole, vault_entered });
            assert.deepEqual(site(rows), CARDS[name], `vault_entered ${vault_entered}`);
            for (const old of OLD) assert.deepEqual(rows.filter((t) => old.test(t)), [], String(old));
        }
    });
}

test('credits: the Park talked card says "Talked round"', { skip }, () => {
    const rows = credits({ park_resolved: 'talked', vault_entered: true });
    assert.deepEqual(rows.filter((t) => t.startsWith('THOMAS PARK')), ['THOMAS PARK: Talked round, the transfer switch was left intact']);
    for (const old of OLD) assert.deepEqual(rows.filter((t) => old.test(t)), [], String(old));
});

// ---- the debrief task ----
const WORDS = "Finish what's left. HaX will bring you in.";
test("the debrief task and pill read 'Finish what's left' only once asked, the pill only until the debrief starts", { skip }, () => {
    const aims = JSON.parse(JSON.stringify(scenario.objectives)).map((a) => ({ ...a, status: 'active', tasks: a.tasks.map((t) => ({ ...t, status: 'active' })) }));
    const aim = aims.find((a) => a.tasks.some((t) => t.taskId === 'take_the_debrief'));
    const task = aim.tasks.find((t) => t.taskId === 'take_the_debrief');
    const view = (over) => {
        const globals = { ...scenario.globalVariables, grid_saved: true, ...over };
        window.gameState = { globalVariables: globals };
        const focus = ObjectivesPanel.focusRule(scenario.objectivesFocus, aims, globals);
        const panel = Object.create(ObjectivesPanel.prototype);
        Object.assign(panel, { content: { innerHTML: '', querySelector: () => null }, aimCollapsed: {}, aimStatus: {},
            manager: { getActiveAims: () => [{ ...aim, tasks: [task] }] } });
        panel.escapeHtml = (s) => String(s);
        panel.render([{ ...aim, tasks: [task] }]);
        return {
            pill: ObjectivesPanel.nextTaskTitle(aims, { focus }) || ObjectivesPanel.pillSummary(aims, { focus })?.title,
            row: panel.content.innerHTML
        };
    };
    const before = view({});
    assert.notEqual(before.pill, WORDS, 'before asking: pill');
    assert.ok(before.row.includes(task.title) && !before.row.includes(WORDS), 'before asking: row');

    const flags = { flag1_submitted: true, flag2_submitted: true, flag3_submitted: true, flag4_submitted: true };
    for (const missing of Object.keys(flags)) {
        const v = view({ ...flags, [missing]: false, debrief_requested: true });
        assert.notEqual(v.pill, WORDS, `${missing} out: pill`);
        assert.ok(v.row.includes(WORDS), `${missing} out: row`);
    }

    const asked = view({ ...flags, debrief_requested: true });
    assert.equal(asked.pill, WORDS, 'after asking: pill');
    assert.ok(asked.row.includes(WORDS) && !asked.row.includes(task.title), 'after asking: row');

    const started = view({ ...flags, debrief_requested: true, debrief_played: true });
    assert.notEqual(started.pill, WORDS, 'debrief started: pill');
    assert.ok(started.row.includes(WORDS), 'debrief started: the row keeps the new words');

    assert.notEqual(view({ ...flags, debrief_requested: true, grid_saved: false }).pill, WORDS, 'grid not saved: pill');
});

// ---- the SSH guide ----
test('the SSH guide closes once flag 3 or flag 4 is in', () => {
    const inkjs = createRequire(import.meta.url)(join(js, '../assets/vendor/ink.js'));
    const src = readFileSync(join(root, 'scenarios/m07_architects_gambit/ink/m07_phone_agent_0x99.json'), 'utf8').replace(/^\uFEFF/, '');
    const open = (over) => {
        const story = new inkjs.Story(src);
        for (const [k, v] of Object.entries({ ssh_guide_offered: true, ...over })) story.variablesState[k] = v;
        return !!story.EvaluateFunction('ssh_guide_open');
    };
    assert.equal(open({}), true);
    assert.equal(open({ flag3_submitted: true }), false, 'flag 3');
    assert.equal(open({ flag4_submitted: true }), false, 'flag 4 alone');
});

// ---- the flag-2 texts ----
const ELENA = "Their listener gives out the operator's password in clear: it's Elena's door code, so she told the truth.";
const DOOR = "Their listener gives out the operator's password in clear, and it opens the control room door too.";
test('flag 2 in: exactly one password text, with the SSH offer only while flag 3 is out', { skip }, async () => {
    const mappings = Object.fromEntries(npcsOf(scenario).flatMap((n) => (n.eventMappings || []).map((m, i) => [`${n.id}#${i}`, m])));
    for (const scada_password_found of [false, true]) {
        for (const flag3_submitted of [false, true]) {
            const state = `scada_password_found ${scada_password_found}, flag3 ${flag3_submitted}`;
            const sim = await makeSim(scenario);
            Object.assign(sim.globals, { scada_password_found, flag3_submitted });
            await sim.set('flag2_submitted', true);
            const texts = sim.fired.map((id) => mappings[id].sendTimedMessage?.message).filter((t) => t?.startsWith("Their listener gives out"));
            assert.equal(texts.length, 1, state);
            const plain = scada_password_found ? ELENA : DOOR;
            if (flag3_submitted) assert.equal(texts[0], plain, state);
            else assert.ok(texts[0].startsWith(plain) && texts[0].endsWith('SSH guide?'), state);
            assert.equal(sim.globals.ssh_guide_offered, !flag3_submitted, state);
            assert.equal(sim.globals.scada_password_found, true, state);
        }
    }
});
