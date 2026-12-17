// Shared by the validator-quest-items-*.test.mjs files (DL53: every social.deduction.quests `item` must be
// obtainable by the player). Not a test file. Each test file passes its own probe folder name, so the files can
// run side by side without writing the same probe ink.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

export const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
export const skip = spawnSync('ruby', ['--version']).status !== 0 && 'ruby not found';
export const current = readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');

export function makeValidate(probeName) {
    return function validate(erbText, inkAppend = null) {
        const dir = mkdtempSync(join(tmpdir(), 'dl53-'));
        cpSync(join(root, 'scenarios/eh_lodge'), join(dir, 'eh_lodge'), { recursive: true });
        const file = join(dir, 'eh_lodge', 'scenario.json.erb');
        if (inkAppend) {
            // The validator reads ink from the repo root, so the probe copy lives in gitignored tmp/ and Wrona's storyPath points at it.
            mkdirSync(join(root, 'tmp', probeName), { recursive: true });
            writeFileSync(join(root, 'tmp', probeName, 'wrona_probe.ink'), readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_wrona.ink'), 'utf8') + inkAppend);
            erbText = erbText.replace('scenarios/eh_lodge/ink/ded_l_wrona.json', `tmp/${probeName}/wrona_probe.json`);
        }
        writeFileSync(file, erbText);
        const r = spawnSync('ruby', [join(root, 'scripts/validate_scenario.rb'), file], { encoding: 'utf8', cwd: root, env: { ...process.env, LANG: 'C.UTF-8' } });
        return (r.stdout + r.stderr).split('\n').filter((l) => l.includes('DL53'));
    };
}
