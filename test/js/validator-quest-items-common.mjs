// Shared by the validator-quest-items-*.test.mjs files (DL53: every social.deduction.quests `item` must be
// obtainable by the player). Not a test file. Each test file passes its own probe folder name, so the files can
// run side by side without writing the same probe ink.
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

export const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
export const skip = spawnSync('ruby', ['--version']).status !== 0 && 'ruby not found';
export const current = readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');

// Copies the scenario folder, skipping the validator's in-flight ink output (<name>.json.tmp-<pid>-<hex>) and any
// file that disappears mid-copy. A validator run elsewhere (the train's corpus step or a sibling test) compiles the
// same eh_lodge ink at the same moment, so cpSync saw a temp file in the listing and then hit ENOENT (T1038, merge-bot VM).
function copyTree(src, dest) {
    mkdirSync(dest, { recursive: true });
    for (const e of readdirSync(src, { withFileTypes: true })) {
        if (e.name.includes('.tmp-')) continue;
        const s = join(src, e.name);
        const d = join(dest, e.name);
        try {
            if (e.isDirectory()) copyTree(s, d);
            else copyFileSync(s, d);
        } catch (err) {
            if (err.code !== 'ENOENT') throw err;
        }
    }
}

// The lodge's errands ask for a dealt relic now and name no `item`, so the rule is probed on the lodge with one
// item errand added: Wrona asks for the concertina, which sits takeable in the robing chest.
export const PROBE_ITEM = 'relic_concertina';
export const withItemQuest = (erb) => erb.replace(/("title": "Tomasz Wrona's keepsake",)/, `$1 "item": "${PROBE_ITEM}",`);

export function makeValidate(probeName) {
    return function validate(erbText, inkAppend = null) {
        const dir = mkdtempSync(join(tmpdir(), 'dl53-'));
        copyTree(join(root, 'scenarios/eh_lodge'), join(dir, 'eh_lodge'));
        const file = join(dir, 'eh_lodge', 'scenario.json.erb');
        if (inkAppend) {
            // The validator reads ink from the repo root, so the probe copy lives in gitignored tmp/ and Wrona's storyPath points at it.
            mkdirSync(join(root, 'tmp', probeName), { recursive: true });
            writeFileSync(join(root, 'tmp', probeName, 'wrona_probe.ink'), readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_wrona.ink'), 'utf8') + inkAppend);
            erbText = erbText.replace('scenarios/eh_lodge/ink/ded_l_wrona.json', `tmp/${probeName}/wrona_probe.json`);
        }
        writeFileSync(file, erbText);
        const r = spawnSync('ruby', [join(root, 'scripts/validate_scenario.rb'), file, '--no-graph'], { encoding: 'utf8', cwd: root, env: { ...process.env, LANG: 'C.UTF-8' } });
        return (r.stdout + r.stderr).split('\n').filter((l) => l.includes('DL53'));
    };
}
