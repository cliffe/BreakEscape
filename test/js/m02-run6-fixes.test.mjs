// m02 blind run 6 (Ghost's Keys route): Reeves debrief line follows the real outcome, the accept scene
// no longer closes with the refusal's line, breaking the deal shows at the press terminal, and the
// debrief tail is route-specific on Ghost's Keys.
// Run with: node --test test/js/m02-run6-fixes.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const load = f => readFileSync(join(root, 'scenarios/m02_ransomed_trust/ink', f), 'utf8').replace(/^﻿/, '');
const debriefSrc = load('m02_closing_debrief.json');
const ghostSrc = load('m02_phone_ghost.json');
const pressSrc = load('m02_object_press_terminal.json');
const words = s => s.trim().split(/\s+/).length;

function run(src, knot, vars) {
    const s = new inkjs.Story(src);
    for (const [k, v] of Object.entries(vars || {})) s.variablesState[k] = v;
    s.ChoosePathString(knot);
    let out = '';
    for (let i = 0; i < 80 && s.canContinue; i++) out += s.Continue();
    return { out, s };
}

test('Reeves: public line only when the hospital was exposed', () => {
    const base = { insider_asset_exposed: true, insider_identified: true, insider_asset_arrested: true };
    const yes = run(debriefSrc, 'insider_rolled_up', { ...base, exposed_hospital: true }).out;
    assert.match(yes, /named him publicly alongside the board/);
    const no = run(debriefSrc, 'insider_rolled_up', { ...base, exposed_hospital: false }).out;
    assert.doesNotMatch(no, /every story that runs/);
    assert.match(no, /nothing was published/);
    const line = no.split('\n').find(l => /nothing was published/.test(l)).replace(/^Agent HaX:\s*/, '');
    assert.ok(words(line) <= 30, line);
});

test('Ghost accept scene closes differently from the refusal', () => {
    const acc = run(ghostSrc, 'act3_accept').out;
    const ref = run(ghostSrc, 'act3_deal_refused').out;
    assert.match(acc, /Connection held open/);
    assert.doesNotMatch(acc, /Ghost protocol, closed/);
    assert.match(ref, /Ghost protocol, closed/);
});

test('press terminal: breaking an accepted deal shows a Ghost message before the debrief', () => {
    const kept = run(pressSrc, 'do_stay_quiet', { ghost_deal_accepted: true }).out;
    assert.match(kept, /INCOMING, SENDER UNKNOWN: Nothing went out/);
    assert.ok(words(kept.match(/INCOMING[^\n]*/)[0].replace(/^INCOMING, SENDER UNKNOWN:\s*/, '')) <= 25);
    const none = run(pressSrc, 'do_stay_quiet', { ghost_deal_accepted: false }).out;
    assert.doesNotMatch(none, /INCOMING/);
});

test('debrief tail is route-specific on Ghost\'s Keys', () => {
    const src = readFileSync(join(root, 'scenarios/m02_ransomed_trust/ink/m02_closing_debrief.ink'), 'utf8');
    for (const l of src.split('\n').filter(l => /Ghost built that choice/.test(l)))
        assert.ok(words(l.replace(/^\s*Agent HaX:\s*/, '')) <= 30, l);
    assert.match(src, /took the free keys and kept your word/);
    assert.match(src, /took the free keys, then broke the promise/);
});
