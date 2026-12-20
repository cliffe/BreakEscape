// m02 blind run 4: Ghost's "No deal" reply is in the story, the debrief ties back the refusal,
// the staff line names Val and Reeves, and the Combined/arrest route's credits show the outcome lines.
// Run with: node --test test/js/m02-run4-fixes.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import { playDebrief } from './m02-debrief-helper.mjs';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));

test('Ghost: "No deal" gives Ghost\'s reply and sets ghost_deal_refused', () => {
    const src = readFileSync(join(root, 'scenarios/m02_ransomed_trust/ink/m02_phone_ghost.json'), 'utf8').replace(/^﻿/, '');
    const s = new inkjs.Story(src);
    s.allowExternalFunctionFallbacks = true;
    s.ChoosePathString('on_recovery_console');
    const lines = [];
    for (let i = 0; i < 6; i++) {
        while (s.canContinue) { const t = s.Continue().trim(); if (t) lines.push(t); }
        if (!s.currentChoices.length) break;
        const k = s.currentChoices.findIndex(c => /No deal/.test(c.text));
        s.ChooseChoiceIndex(k >= 0 ? k : 0);
    }
    const tail = lines.slice(lines.indexOf('Noted.'));
    assert.ok(tail.length >= 3, `reply after Noted: ${tail}`);
    assert.match(tail[1], /pay me, or you'll do it slowly/);
    assert.equal(s.variablesState.ghost_deal_refused, true);
});

test('debrief: the Ghost refusal is tied back on both press paths, only when refused', () => {
    for (const exposed_hospital of [true, false]) {
        const yes = playDebrief({ ghost_deal_refused: true, exposed_hospital }, { prefer: ['St. Catherine'] }).text;
        const no = playDebrief({ ghost_deal_refused: false, exposed_hospital }, { prefer: ['St. Catherine'] }).text;
        assert.match(yes, /Ghost offered you the keys/);
        assert.doesNotMatch(no, /Ghost offered you the keys/);
        const line = yes.split('\n').find(l => l.includes('Ghost offered you the keys'));
        assert.ok(line.replace('Agent HaX: ', '').split(/\s+/).length <= 30, 'voiced line <= 30 words');
    }
});

test('debrief: the Val staff line names Val and Reeves', () => {
    const t = playDebrief({ insider_identified: true, guard_knocked_out: false }, { prefer: ['staff who stood up'] }).text;
    {
        assert.match(t, /Val's night log is now the spine of the case against Reeves/);
        assert.doesNotMatch(t, /Her log is now/);
    }
    const src = readFileSync(join(root, 'scenarios/m02_ransomed_trust/ink/m02_closing_debrief.ink'), 'utf8');
    assert.match(src, /Val's night log is now the spine of the case against Reeves/);
    assert.doesNotMatch(src, /Her log is now/);
});

test('credits on the run-4 route (Combined, Reeves arrested, exposed) show route, deaths and arrest', () => {
    const script = `$stdout = File.open(File::NULL, 'w'); $stderr = File.open(File::NULL, 'w')
      require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      json, = render_erb_to_json(${JSON.stringify(join(root, 'scenarios/m02_ransomed_trust/scenario.json.erb'))})
      STDOUT.puts JSON.generate(json)`;
    const r = rubySync(['-e', script], { encoding: 'utf8', maxBuffer: 1 << 26 });
    assert.equal(r.status, 0, r.stderr);
    const SC = JSON.parse(r.stdout.trim().split('\n').pop());
    const ev = SC.music.events.find(e => e.credits);
    const G = { ...SC.globalVariables, ward_recovering: true, offline_keys_recovered: true, exposed_hospital: true,
        insider_asset_arrested: true, insider_identified: true, ghost_deal_refused: true };
    const shown = ev.credits.filter(c => !c.condition || new Function('globalVars', `return (${c.condition});`)(G)).map(c => c.text);
    assert.ok(shown.some(t => t.startsWith('PATIENT DEATHS: 2')), shown.join('|'));
    assert.ok(shown.some(t => t.startsWith('RANSOM REFUSED: Combined restore')));
    assert.ok(shown.some(t => t.startsWith('GRAHAM REEVES (badge SC-4471): Identified and detained')));
    assert.ok(shown.some(t => t.startsWith('EVIDENCE SENT')));
});
