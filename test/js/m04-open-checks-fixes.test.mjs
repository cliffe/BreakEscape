// m04 open-check fixes (playthrough Parts 4 and 4c):
//   P4-1  the HUD keeps a countdown to the vent after the hydrogen alarm.
//   P4c-1 "safehouse located" and "decodes to Calder Wharf" need the card decoded, not picked up.
//   P4c-2 "Cipher walked off" is set only by telling him about the night crew (gate checked).
//   P4c-3 the optional "meet Vance" task completes from the hub as well as the first meeting.
// Run with: node --test test/js/m04-open-checks-fixes.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const require = createRequire(import.meta.url);
const inkjs = require(join(root, 'public/break_escape/assets/vendor/ink.js'));
const Story = inkjs.Story || (inkjs.default && inkjs.default.Story);
const dir = join(root, 'scenarios/m04_critical_failure');
const erb = readFileSync(join(dir, 'scenario.json.erb'), 'utf8');
const stripErb = (t) => t.replace(/<%#[\s\S]*?%>/g, '');
const ink = (n) => readFileSync(join(dir, 'ink', n + '.json'), 'utf8').replace(/^﻿/, '');

function balanced(open, at) {
    const close = open === '[' ? ']' : '}';
    let depth = 0, inStr = false;
    for (let i = at; i < erb.length; i++) {
        const c = erb[i];
        if (inStr) { if (c === '\\') i++; else if (c === '"') inStr = false; continue; }
        if (c === '"') inStr = true;
        else if (c === open) depth++;
        else if (c === close && !--depth) return erb.slice(at, i + 1);
    }
    throw new Error('unbalanced');
}
const TIMERS = JSON.parse(stripErb(balanced('[', erb.indexOf('[', erb.indexOf('"timers": ['))))
    .replace(/<%[\s\S]*?%>/g, '""'));

// ---- the real HUD widget ----
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
globalThis.window = { gameState: { globalVariables: {} } };
let src = readFileSync(join(js, 'ui/scenario-timer.js'), 'utf8');
src = src.split("'../utils/parse-literal.js'").join(`'${pathToFileURL(join(js, 'utils/parse-literal.js')).href}'`)
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`);
const { ScenarioTimerUI } = await import(dataUrl(src));

// The HUD shows what? `started` lists timer ids that have started; `done` the fired ones.
function hudShows(globals, started, done = []) {
    globalThis.document = {
        getElementById: () => null,
        createElement: () => ({ style: {}, textContent: '', classList: { add() {}, remove() {} }, appendChild() {} }),
        body: { appendChild() {} }
    };
    window.gameState = { globalVariables: { ...globals } };
    window.scenarioTimerDispatcher = null;
    const ui = new ScenarioTimerUI(null, { timers: TIMERS });
    clearInterval(ui.tickInterval);
    for (const t of TIMERS) if (t.startOnGlobal) ui._timerStartTimes.set(t.id, started.includes(t.id) ? Date.now() : null);
    for (const id of done) ui.firedTimers.add(id);
    const shown = ui._getPendingTimers(1)[0];
    delete globalThis.document;
    return shown ? shown.id : null;
}

test('P4-1: after the hydrogen alarm the HUD counts down to the vent (mapping clock)', () => {
    const g = { attack_mechanism_known: true, hydrogen_alarm: true };
    assert.equal(hudShows({ attack_mechanism_known: true }, ['h2_advisory', 'racks_vent']), 'h2_advisory', 'before the alarm: the alarm clock');
    assert.equal(hudShows(g, ['h2_advisory', 'racks_vent'], ['h2_advisory']), 'racks_vent');
});

test('P4-1: the vent clock reads "Bank B vents in"', () => {
    const v = TIMERS.find((t) => t.id === 'racks_vent');
    assert.equal(v.showCountdown, true);
    assert.match(v.label, /^Bank B vents in$/);
});

test('P4-1: early alarm with no mapping yet: after the 24-minute alarm the 30-minute vent shows', () => {
    const g = { crew_warned_early: true, hydrogen_alarm: true };
    assert.equal(hudShows(g, ['h2_advisory_alarm', 'racks_vent_alarm'], ['h2_advisory_alarm']), 'racks_vent_alarm');
});

test('P4-1: early alarm then a quick mapping: the nearer mapping + 14 vent wins the HUD', () => {
    const g = { crew_warned_early: true, attack_mechanism_known: true, hydrogen_alarm: true };
    assert.equal(hudShows(g, ['h2_advisory_alarm', 'racks_vent_alarm', 'h2_advisory', 'racks_vent'], ['h2_advisory']), 'racks_vent');
});

test('P4-1: nothing shows once the vent has gone or the shutdown is done', () => {
    assert.equal(hudShows({ racks_vented: true, hydrogen_alarm: true, attack_mechanism_known: true }, ['racks_vent'], ['h2_advisory', 'racks_vent']), null);
    assert.equal(hudShows({ attack_prevented: true, attack_mechanism_known: true }, ['racks_vent']), null);
});

// ---- P4c-1 ----
const credits = JSON.parse(stripErb(balanced('[', erb.indexOf('[', erb.indexOf('"ALBION ENERGY') - 400 > 0 ? erb.lastIndexOf('"credits"', erb.indexOf('SOCIAL FABRIC SAFEHOUSE')) : 0))));
const cond = (c, G) => !!(new Function('globalVars', `return (${c});`))(G);
const bannerFor = (G) => credits.filter((l) => /SAFEHOUSE/.test(l.text || '') && (!l.condition || cond(l.condition, G))).map((l) => l.text);

test('P4c-1: the credits say "located" only for a decoded card', () => {
    assert.deepEqual(bannerFor({ lore_safehouse_address_found: true }), ['SOCIAL FABRIC SAFEHOUSE: card taken, still encoded']);
    assert.deepEqual(bannerFor({ lore_safehouse_address_found: true, safehouse_card_decoded: true }), ['SOCIAL FABRIC SAFEHOUSE: located']);
    assert.deepEqual(bannerFor({}), []);
});

function debriefLines(vars) {
    const s = new Story(ink('m04_closing_debrief'));
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    s.ChoosePathString('debrief_intelligence_gathered');
    const lines = [];
    while (s.canContinue) lines.push(s.Continue().trim());
    return lines;
}

test('P4c-1: the debrief names Calder Wharf only after a decode', () => {
    const base = { lore_safehouse_address_found: true };
    assert.ok(!debriefLines(base).some((l) => /Calder Wharf/.test(l)), 'picked up, not decoded');
    assert.ok(debriefLines({ ...base, safehouse_card_decoded: true }).some((l) => /Calder Wharf/.test(l)), 'decoded');
});

test('P4c-1: the workstation watches the decoded card text, which the encoded form does not contain', async () => {
    const m = erb.match(/"id": "cyberchef_workstation",[\s\S]*?"decodeWatch": (\[[\s\S]*?\])/);
    assert.ok(m, 'cyberchef_workstation carries decodeWatch');
    const watches = JSON.parse(m[1]);
    assert.equal(watches[0].setVariable, 'safehouse_card_decoded');
    const plain = erb.match(/base64_encode\("(SOCIAL FABRIC[^)]*?)"\) %>/)[1].replace(/\\n/g, '\n').replace(/\\"/g, '"');
    const { matchDecodeWatches } = await import(join(js, 'utils/crypto-workstation.js')).catch(() => ({}));
    const match = matchDecodeWatches || ((t, w) => w.filter((x) => t.toLowerCase().replace(/\s+/g, ' ').includes(x.contains.toLowerCase())));
    assert.equal(match(plain, watches).length, 1, 'plaintext matches');
    assert.equal(match(Buffer.from(plain).toString('base64'), watches).length, 0, 'the encoded card does not');
    assert.match(erb, /"safehouse_card_decoded": false/);
});

// ---- P4c-2 ----
test('P4c-2: cipher_walked is set only by telling him about the night crew', () => {
    const sets = (erb.match(/"cipher_walked": true/g) || []).length;
    assert.equal(sets, 0, 'no scenario mapping writes cipher_walked');
    const s = new Story(ink('m04_npc_operative_cipher'));
    s.variablesState.cipher_walked = false;
    s.ChoosePathString('cipher_doubt');
    while (s.canContinue) s.Continue();
    const pick = s.currentChoices.find((c) => /Ask Voltage yourself/.test(c.text));
    s.ChooseChoiceIndex(pick.index);
    while (s.canContinue) s.Continue();
    assert.equal(s.variablesState.cipher_walked, false, 'telling him to ask Vance is not telling him about the crew');
    const t = new Story(ink('m04_npc_operative_cipher'));
    t.variablesState.crew_hint_texted = true;
    t.ChoosePathString('cipher_doubt');
    while (t.canContinue) t.Continue();
    t.ChooseChoiceIndex(t.currentChoices.find((c) => /night crew/.test(c.text)).index);
    while (t.canContinue) t.Continue();
    assert.equal(t.variablesState.cipher_walked, true);
});

// ---- P4c-3 ----
test('P4c-3: entering the hub with vance_met already true completes meet_robert_vance', () => {
    for (const vars of [{ vance_met: true }, { vance_met: true, vance_is_ally: true }, { vance_met: true, vance_quiet: true }]) {
        const s = new Story(ink('m04_npc_robert_vance'));
        for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
        s.ChoosePathString('initial_meeting');
        const tags = [];
        while (s.canContinue) { s.Continue(); tags.push(...(s.currentTags || [])); }
        tags.push(...(s.currentTags || []));
        assert.ok(tags.some((t) => /complete_task:meet_robert_vance/.test(t)), JSON.stringify(vars) + ' tags: ' + tags.join(','));
    }
});
