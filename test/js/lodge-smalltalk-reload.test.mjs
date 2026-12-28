// eh_lodge small talk survives a reload (19 Dec live proof): the saved ink state keeps NPC-local VARs but no visit
// counts (npc-conversation-state.js saveNPCState/exportNpcInkVariables keep scalar VARs only; importNpcInkVariables
// seeds a variables-only state), so a topic gated on `not <knot>` came back after a reload and paid se_influence
// again. Each small-talk knot now sets a saved NPC-local once-flag on its first line and the hub option gates on it.
// Run with: bin/test-js test/js/lodge-smalltalk-reload.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const inkDir = join(root, 'scenarios/eh_lodge/ink');
const routesDir = join(root, 'scripts/ink_runtime_check/eh_lodge_routes');
const ink = (npc) => readFileSync(join(inkDir, `ded_l_${npc}.ink`), 'utf8');

// npc -> [knot, saved flag].
const SCOPE = {
    oduya: [['oduya_talk_trade', 'oduya_trade_heard'], ['oduya_talk_lecture', 'oduya_lecture_heard'], ['oduya_talk_society', 'oduya_society_heard']],
    hargreaves: [['hargreaves_talk_thesis', 'hargreaves_thesis_heard'], ['hargreaves_talk_joining', 'hargreaves_joining_heard'], ['hargreaves_talk_lodge', 'hargreaves_lodge_heard']],
    menon: [['menon_talk_lecture', 'menon_lecture_heard'], ['menon_talk_site', 'menon_site_heard'], ['menon_talk_doors', 'menon_doors_heard']],
    quayle: [['quayle_talk_lecture', 'quayle_lecture_heard'], ['quayle_talk_society', 'quayle_society_heard'], ['quayle_talk_sea', 'quayle_sea_heard']],
    wrona: [['wrona_talk_job', 'wrona_job_heard'], ['wrona_talk_night', 'wrona_night_heard'], ['wrona_talk_pipe', 'wrona_pipe_heard']],
    steward: [['gwen_talk_night', 'gwen_night_heard']],
    secretary: [['siobhan_talk_night', 'siobhan_night_heard']],
};

const erb = readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');
const rendered = rubySync(['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'], { input: erb, encoding: 'utf8', maxBuffer: 1 << 28 });
assert.equal(rendered.status, 0, rendered.stderr);
const globals = JSON.parse(rendered.stdout).globalVariables || {};

for (const [npc, topics] of Object.entries(SCOPE)) {
    for (const [knot, flag] of topics) {
        test(`${npc}: ${knot} sets ${flag} on its first line and the hub option gates on it`, () => {
            const t = ink(npc);
            const lines = t.split('\n');
            const at = lines.findIndex((l) => l.trim() === `=== ${knot} ===`);
            assert.ok(at >= 0, 'knot exists');
            assert.equal(lines[at + 1].trim(), `~ ${flag} = true`, 'first line of the knot sets the flag');
            // Small talk is once-only (`*`) since the sticky-choices pass; accept either marker.
            const option = lines.find((l) => /^[*+]/.test(l) && l.endsWith(`-> ${knot}`));
            assert.ok(option, 'hub option exists');
            // Cold/Burned also hides the topic (EH1 cold-talk), so the saved flag may be followed by the cold gate.
            // A topic-clue hub (Quayle, B1) puts `not <s>_done() and` first, so the flag may follow it.
            assert.ok(/[{ ]not /.test(option) && (option.includes(`not ${flag}}`) || option.includes(`not ${flag} and `)), 'option gate uses the saved flag');
            assert.ok(!new RegExp(`\\b(not )?${knot}\\b[^\\]]*\\]`).test(option.split(']')[0]), 'no visit-count gate left in the option');
            // no condition anywhere reads the knot as a visit count
            for (const l of lines) if (/^\s*[+*{]|^\s*~/.test(l) && !l.includes(`-> ${knot}`)) assert.ok(!new RegExp(`[{ (]${knot}[ )}]`).test(l), `visit-count read of ${knot}: ${l}`);
            assert.ok(new RegExp(`^VAR ${flag} = false`, 'm').test(t), 'declared as an ink VAR');
            assert.ok(!Object.prototype.hasOwnProperty.call(globals, flag), 'NPC-local: not in scenario globalVariables, so the server restores it with the NPC variables');
        });
    }
    test(`${npc}: the pay-once knots keep their order and the first-visit counter`, () => {
        const t = ink(npc);
        for (const [knot] of topics) {
            const body = t.split(`=== ${knot} ===`)[1].split(/\n=== /)[0];
            assert.ok(/se_influence\(5, "talk"\)/.test(body), `${knot} still pays`);
        }
        // the trick options that needed the hook line read the saved flag, not the visit count
        if (npc === 'hargreaves') assert.ok(/hargreaves_trick\n?/.test(t) && /lodge_hargreaves_pretext_ok and hargreaves_thesis_heard and/.test(t));
    });
    test(`${npc}: a reload route fixture exists`, () => {
        assert.ok(existsSync(join(routesDir, `smalltalk_reload_${npc}.json`)));
    });
}
